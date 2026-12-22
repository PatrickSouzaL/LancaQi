-- Fase 2.5: multi-tenant (empresas, membros e convites). Idempotente e atômica.
-- Depende das quatro migrations da Fase 2. Requer PostgreSQL 15 ou superior.
-- Decisão: docs/01-arquitetura/adrs/ADR-003-multi-tenant.md
BEGIN;

-- 1. TABELAS ------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  criado_por uuid REFERENCES public.usuarios (id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organizacoes_nome_check CHECK (nome = btrim(nome) AND length(nome) BETWEEN 2 AND 120)
);

CREATE TABLE IF NOT EXISTS public.membros_organizacao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES public.organizacoes (id) ON DELETE RESTRICT,
  usuario_id uuid NOT NULL REFERENCES public.usuarios (id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'ANALISTA',
  ativo boolean NOT NULL DEFAULT true,
  -- A empresa ativa da pessoa é o vínculo ativo escolhido por último. Fica aqui, e não
  -- em `usuarios`, para um gestor não descobrir as outras empresas de um membro.
  selecionada_em timestamptz NOT NULL DEFAULT now(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT membros_organizacao_role_check CHECK (role IN ('OWNER', 'ADMIN', 'ANALISTA')),
  CONSTRAINT membros_organizacao_unico UNIQUE (organizacao_id, usuario_id)
);
CREATE INDEX IF NOT EXISTS idx_membros_usuario ON public.membros_organizacao (usuario_id);

-- O token nunca é gravado: só o SHA-256 dele, em hexadecimal.
CREATE TABLE IF NOT EXISTS public.convites_organizacao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES public.organizacoes (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  email text NOT NULL,
  role text NOT NULL,
  criado_por uuid REFERENCES public.usuarios (id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  expira_em timestamptz NOT NULL DEFAULT now() + interval '7 days',
  aceito_em timestamptz,
  aceito_por uuid REFERENCES public.usuarios (id) ON DELETE SET NULL,
  revogado_em timestamptz,
  CONSTRAINT convites_role_check CHECK (role IN ('ADMIN', 'ANALISTA')),
  CONSTRAINT convites_token_hash_check CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT convites_email_check CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254)
);
-- No máximo um convite em aberto por e-mail em cada empresa.
CREATE UNIQUE INDEX IF NOT EXISTS idx_convites_em_aberto
  ON public.convites_organizacao (organizacao_id, email)
  WHERE aceito_em IS NULL AND revogado_em IS NULL;

ALTER TABLE public.organizacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membros_organizacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.convites_organizacao ENABLE ROW LEVEL SECURITY;

-- 2. FUNÇÕES DE AUTORIZAÇÃO -----------------------------------------------------------
-- Vínculo desativado e conta suspensa (`status_acesso = 'BLOQUEADO'`) não contam.
-- As duas que devolvem conjuntos são usadas nas policies, em `IN (SELECT ...)`: o
-- PostgreSQL as avalia uma vez por consulta, e não uma vez por linha.
CREATE OR REPLACE FUNCTION public.minhas_organizacoes()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.organizacao_id
  FROM public.membros_organizacao m
  JOIN public.usuarios u ON u.id = m.usuario_id
  WHERE m.usuario_id = auth.uid() AND m.ativo AND u.status_acesso <> 'BLOQUEADO';
$$;

CREATE OR REPLACE FUNCTION public.organizacoes_geridas()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.organizacao_id
  FROM public.membros_organizacao m
  JOIN public.usuarios u ON u.id = m.usuario_id
  WHERE m.usuario_id = auth.uid() AND m.ativo AND u.status_acesso <> 'BLOQUEADO'
    AND m.role IN ('OWNER', 'ADMIN');
$$;

-- Papel de quem chama em uma empresa; NULL para quem não é membro ativo.
CREATE OR REPLACE FUNCTION public.papel_na_organizacao(p_organizacao_id uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.role
  FROM public.membros_organizacao m
  JOIN public.usuarios u ON u.id = m.usuario_id
  WHERE m.organizacao_id = p_organizacao_id
    AND m.usuario_id = auth.uid() AND m.ativo AND u.status_acesso <> 'BLOQUEADO';
$$;

-- Empresa ativa de quem chama. Mesma ordem de `lib/auth/perfil.ts`: mudou lá, mude aqui.
-- É o DEFAULT de `organizacao_id`: um INSERT sem a coluna cai na empresa ativa, o que
-- mantém o código anterior funcionando entre a migration e o deploy.
CREATE OR REPLACE FUNCTION public.organizacao_ativa()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.organizacao_id
  FROM public.membros_organizacao m
  JOIN public.usuarios u ON u.id = m.usuario_id
  WHERE m.usuario_id = auth.uid() AND m.ativo AND u.status_acesso <> 'BLOQUEADO'
  ORDER BY m.selecionada_em DESC, m.organizacao_id
  LIMIT 1;
$$;

-- 3. COLUNA DE TENANT E DADOS LEGADOS ---------------------------------------------------
-- Roda uma única vez, na criação da coluna: reexecutar não vincula contas novas à
-- empresa inicial.
DO $$
DECLARE
  v_org uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'despesas' AND column_name = 'organizacao_id'
  ) THEN
    RETURN;
  END IF;

  ALTER TABLE public.clientes ADD COLUMN organizacao_id uuid;
  ALTER TABLE public.configuracoes_taxas ADD COLUMN organizacao_id uuid;
  ALTER TABLE public.despesas ADD COLUMN organizacao_id uuid;
  ALTER TABLE public.despesas_aprovacoes ADD COLUMN organizacao_id uuid;

  IF EXISTS (SELECT 1 FROM public.usuarios)
     OR EXISTS (SELECT 1 FROM public.clientes)
     OR EXISTS (SELECT 1 FROM public.configuracoes_taxas) THEN

    -- Escolher por conta própria qual taxa vale seria mexer em dinheiro no escuro.
    IF (SELECT count(*) FROM public.configuracoes_taxas) > 1 THEN
      RAISE EXCEPTION 'configuracoes_taxas tem mais de uma linha. Mantenha só a vigente e rode de novo.';
    END IF;

    INSERT INTO public.organizacoes (nome, criado_por)
    VALUES ('Empresa inicial',
            (SELECT id FROM public.usuarios WHERE is_admin AND status_acesso <> 'BLOQUEADO'
             ORDER BY criado_em, id LIMIT 1))
    RETURNING id INTO v_org;

    UPDATE public.clientes SET organizacao_id = v_org;
    UPDATE public.configuracoes_taxas SET organizacao_id = v_org;
    UPDATE public.despesas SET organizacao_id = v_org;
    UPDATE public.despesas_aprovacoes SET organizacao_id = v_org;

    INSERT INTO public.configuracoes_taxas
      (organizacao_id, valor_fixo_escritorio, taxa_km_moto, taxa_km_carro)
    SELECT v_org, 30.00, 0.50, 1.00
    WHERE NOT EXISTS (SELECT 1 FROM public.configuracoes_taxas);

    -- Admins eram pares, e nenhum podia bloquear o outro: todos viram OWNER. Quem estava
    -- pendente ou bloqueado entra desativado, sem ganhar um acesso que não tinha; um
    -- gestor pode reativar em /admin/equipe.
    INSERT INTO public.membros_organizacao (organizacao_id, usuario_id, role, ativo, criado_em)
    SELECT v_org, id,
           CASE WHEN is_admin THEN 'OWNER' ELSE 'ANALISTA' END,
           status_acesso = 'APROVADO' OR (is_admin AND status_acesso <> 'BLOQUEADO'),
           criado_em
    FROM public.usuarios;
  END IF;

  -- A liberação de contas deixou de existir: o acesso vem do vínculo com uma empresa.
  UPDATE public.usuarios SET status_acesso = 'APROVADO' WHERE status_acesso = 'PENDENTE';
END $$;

ALTER TABLE public.clientes
  ALTER COLUMN organizacao_id SET DEFAULT public.organizacao_ativa(),
  ALTER COLUMN organizacao_id SET NOT NULL;
ALTER TABLE public.configuracoes_taxas
  ALTER COLUMN organizacao_id SET DEFAULT public.organizacao_ativa(),
  ALTER COLUMN organizacao_id SET NOT NULL;
ALTER TABLE public.despesas
  ALTER COLUMN organizacao_id SET DEFAULT public.organizacao_ativa(),
  ALTER COLUMN organizacao_id SET NOT NULL;
ALTER TABLE public.despesas_aprovacoes
  ALTER COLUMN organizacao_id SET DEFAULT public.organizacao_ativa(),
  ALTER COLUMN organizacao_id SET NOT NULL;

-- 4. INTEGRIDADE ENTRE TENANTS -------------------------------------------------------------
-- FKs compostas: a despesa só aponta para cliente da mesma empresa, e a trilha só para
-- despesa da mesma empresa, mesmo em SQL administrativo.
ALTER TABLE public.despesas DROP CONSTRAINT IF EXISTS despesas_cliente_id_fkey;
ALTER TABLE public.despesas_aprovacoes DROP CONSTRAINT IF EXISTS despesas_aprovacoes_despesa_id_fkey;
ALTER TABLE public.clientes DROP CONSTRAINT IF EXISTS clientes_organizacao_id_key;
ALTER TABLE public.despesas DROP CONSTRAINT IF EXISTS despesas_organizacao_id_key;
ALTER TABLE public.configuracoes_taxas DROP CONSTRAINT IF EXISTS configuracoes_taxas_organizacao_key;

ALTER TABLE public.clientes
  ADD CONSTRAINT clientes_organizacao_id_key UNIQUE (organizacao_id, id);
ALTER TABLE public.despesas
  ADD CONSTRAINT despesas_organizacao_id_key UNIQUE (organizacao_id, id);
ALTER TABLE public.configuracoes_taxas
  ADD CONSTRAINT configuracoes_taxas_organizacao_key UNIQUE (organizacao_id);

ALTER TABLE public.despesas ADD CONSTRAINT despesas_cliente_id_fkey
  FOREIGN KEY (organizacao_id, cliente_id) REFERENCES public.clientes (organizacao_id, id)
  ON DELETE SET NULL (cliente_id);
ALTER TABLE public.despesas_aprovacoes ADD CONSTRAINT despesas_aprovacoes_despesa_id_fkey
  FOREIGN KEY (organizacao_id, despesa_id) REFERENCES public.despesas (organizacao_id, id)
  ON DELETE CASCADE;

ALTER TABLE public.clientes DROP CONSTRAINT IF EXISTS clientes_organizacao_fkey;
ALTER TABLE public.clientes ADD CONSTRAINT clientes_organizacao_fkey
  FOREIGN KEY (organizacao_id) REFERENCES public.organizacoes (id) ON DELETE RESTRICT;
ALTER TABLE public.configuracoes_taxas DROP CONSTRAINT IF EXISTS configuracoes_taxas_organizacao_fkey;
ALTER TABLE public.configuracoes_taxas ADD CONSTRAINT configuracoes_taxas_organizacao_fkey
  FOREIGN KEY (organizacao_id) REFERENCES public.organizacoes (id) ON DELETE RESTRICT;
ALTER TABLE public.despesas DROP CONSTRAINT IF EXISTS despesas_organizacao_fkey;
ALTER TABLE public.despesas ADD CONSTRAINT despesas_organizacao_fkey
  FOREIGN KEY (organizacao_id) REFERENCES public.organizacoes (id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_despesas_organizacao_data ON public.despesas (organizacao_id, data);

-- Mesma função da Fase 2, com duas mudanças: a empresa é imutável e a taxa é a da
-- empresa da despesa. O cálculo espelha lib/calculo.ts e lib/despesas-tipos.ts.
CREATE OR REPLACE FUNCTION public.despesas_garantir_integridade()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_taxas public.configuracoes_taxas%ROWTYPE;
  v_recalcular boolean := true;
BEGIN
  -- Sem usuário autenticado: SQL administrativo ou service_role. `anon` é barrado
  -- pela RLS. Mantém possível a correção manual de dados.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.criado_em := now();
  ELSE
    IF (NEW.id, NEW.usuario_id, NEW.organizacao_id, NEW.criado_em)
       IS DISTINCT FROM (OLD.id, OLD.usuario_id, OLD.organizacao_id, OLD.criado_em) THEN
      RAISE EXCEPTION 'Identificação da despesa é imutável.' USING ERRCODE = '23514';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status
       AND (OLD.status, NEW.status) NOT IN (
         ('PENDENTE', 'APROVADO'),
         ('PENDENTE', 'NEGADO'),
         ('APROVADO', 'PENDENTE'),
         ('APROVADO', 'PAGO')
       ) THEN
      RAISE EXCEPTION 'Transição de status inválida: % para %.', OLD.status, NEW.status
        USING ERRCODE = '23514';
    END IF;

    v_recalcular :=
      (NEW.tipo, NEW.quantidade_km, NEW.valor_declarado, NEW.valor_calculado)
      IS DISTINCT FROM
      (OLD.tipo, OLD.quantidade_km, OLD.valor_declarado, OLD.valor_calculado);

    -- Conteúdo só muda enquanto a despesa está e permanece pendente.
    IF (v_recalcular
        OR (NEW.data, NEW.origem, NEW.destino, NEW.descricao)
           IS DISTINCT FROM (OLD.data, OLD.origem, OLD.destino, OLD.descricao))
       AND NOT (OLD.status = 'PENDENTE' AND NEW.status = 'PENDENTE') THEN
      RAISE EXCEPTION 'Despesa já decidida não pode ser alterada.' USING ERRCODE = '23514';
    END IF;

    -- A decisão é carimbada pelo banco, não pelo que foi enviado.
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('APROVADO', 'NEGADO') THEN
      NEW.aprovador_id := auth.uid();
      NEW.decidido_em := now();
    ELSIF NEW.status = 'PENDENTE' THEN
      NEW.aprovador_id := NULL;
      NEW.decidido_em := NULL;
    ELSE
      NEW.aprovador_id := OLD.aprovador_id;
      NEW.decidido_em := OLD.decidido_em;
      NEW.motivo_negacao := OLD.motivo_negacao;
    END IF;
  END IF;

  IF NOT v_recalcular THEN
    RETURN NEW;
  END IF;

  IF NEW.tipo IN ('ESCRITORIO', 'MOTO', 'CARRO') THEN
    SELECT * INTO v_taxas FROM public.configuracoes_taxas
    WHERE organizacao_id = NEW.organizacao_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Taxas de reembolso não configuradas.' USING ERRCODE = '23514';
    END IF;
    NEW.valor_declarado := NULL;

    IF NEW.tipo = 'ESCRITORIO' THEN
      NEW.quantidade_km := NULL;
      NEW.valor_calculado := v_taxas.valor_fixo_escritorio;
    ELSE
      IF COALESCE(NEW.quantidade_km, 0) <= 0 THEN
        RAISE EXCEPTION 'Quilometragem obrigatória.' USING ERRCODE = '23514';
      END IF;
      NEW.valor_calculado := round(
        NEW.quantidade_km * CASE NEW.tipo
          WHEN 'MOTO' THEN v_taxas.taxa_km_moto
          ELSE v_taxas.taxa_km_carro
        END, 2);
    END IF;
  ELSE
    IF COALESCE(NEW.valor_declarado, 0) <= 0 THEN
      RAISE EXCEPTION 'Valor declarado obrigatório.' USING ERRCODE = '23514';
    END IF;
    NEW.quantidade_km := NULL;
    NEW.valor_calculado := NEW.valor_declarado;
  END IF;

  RETURN NEW;
END;
$$;

-- 5. PERFIL DE CONTA NOVA --------------------------------------------------------------------
-- Só o perfil básico: nenhuma empresa é vinculada. Metadados do provedor são controlados
-- por quem se cadastra e alimentam apenas o nome.
ALTER TABLE public.usuarios ALTER COLUMN status_acesso SET DEFAULT 'APROVADO';
COMMENT ON COLUMN public.usuarios.is_admin IS
  'Obsoleta desde o multi-tenant. Não autoriza nada: o papel vem de membros_organizacao.role.';
COMMENT ON COLUMN public.usuarios.status_acesso IS
  'BLOQUEADO suspende a conta em todas as empresas; só por SQL administrativo.';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.usuarios (id, email, nome)
  VALUES (
    NEW.id,
    NEW.email,
    left(COALESCE(
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'user_name'), ''),
      split_part(NEW.email, '@', 1)
    ), 120)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- 6. OPERAÇÕES DE EMPRESA, EQUIPE E CONVITE ------------------------------------------------------
-- Não há policy de escrita nas três tabelas novas: estas funções são o único caminho pela
-- API. Erro com código P0001 (padrão do RAISE) traz texto próprio para a tela.

-- Uso interno: id de quem chama, se a conta existe e não está suspensa.
CREATE OR REPLACE FUNCTION public.exigir_conta_ativa()
RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios WHERE id = auth.uid() AND status_acesso <> 'BLOQUEADO'
  ) THEN
    RAISE EXCEPTION 'Conta sem permissão para esta ação.' USING ERRCODE = '42501';
  END IF;
  RETURN auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.criar_organizacao(p_nome text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario uuid := public.exigir_conta_ativa();
  v_org uuid;
BEGIN
  IF length(btrim(COALESCE(p_nome, ''))) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'Informe um nome de empresa entre 2 e 120 caracteres.';
  END IF;
  -- Freio de abuso: o cadastro é público.
  IF (SELECT count(*) FROM public.membros_organizacao
      WHERE usuario_id = v_usuario AND role = 'OWNER') >= 5 THEN
    RAISE EXCEPTION 'Você atingiu o limite de 5 empresas por conta.';
  END IF;

  INSERT INTO public.organizacoes (nome, criado_por)
  VALUES (btrim(p_nome), v_usuario) RETURNING id INTO v_org;
  INSERT INTO public.membros_organizacao (organizacao_id, usuario_id, role)
  VALUES (v_org, v_usuario, 'OWNER');
  INSERT INTO public.configuracoes_taxas
    (organizacao_id, valor_fixo_escritorio, taxa_km_moto, taxa_km_carro)
  VALUES (v_org, 30.00, 0.50, 1.00);
  RETURN v_org;
END;
$$;

CREATE OR REPLACE FUNCTION public.definir_organizacao_ativa(p_organizacao_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.membros_organizacao SET selecionada_em = now()
  WHERE organizacao_id = p_organizacao_id
    AND usuario_id = public.exigir_conta_ativa() AND ativo;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Você não faz parte desta empresa.';
  END IF;
END;
$$;

-- OWNER convida ADMIN e ANALISTA; ADMIN convida só ANALISTA. Um convite novo substitui o
-- que estiver em aberto para o mesmo e-mail.
CREATE OR REPLACE FUNCTION public.criar_convite(
  p_organizacao_id uuid, p_email text, p_role text, p_token_hash text
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_papel text := public.papel_na_organizacao(p_organizacao_id);
  v_email text := lower(btrim(p_email));
  v_id uuid;
BEGIN
  IF v_papel IS NULL OR v_papel NOT IN ('OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Ação restrita a gestores da empresa.' USING ERRCODE = '42501';
  END IF;
  IF p_role IS NULL OR p_role NOT IN ('ADMIN', 'ANALISTA') THEN
    RAISE EXCEPTION 'Papel inválido.' USING ERRCODE = '22023';
  END IF;
  IF v_papel <> 'OWNER' AND (p_role = 'ADMIN' OR EXISTS (
    SELECT 1 FROM public.convites_organizacao
    WHERE organizacao_id = p_organizacao_id AND email = v_email AND role = 'ADMIN'
      AND aceito_em IS NULL AND revogado_em IS NULL
  )) THEN
    RAISE EXCEPTION 'Só o proprietário da empresa convida administradores.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.membros_organizacao m
    JOIN auth.users a ON a.id = m.usuario_id
    WHERE m.organizacao_id = p_organizacao_id AND m.ativo AND lower(a.email) = v_email
  ) THEN
    RAISE EXCEPTION 'Esta pessoa já faz parte da equipe.';
  END IF;

  UPDATE public.convites_organizacao SET revogado_em = now()
  WHERE organizacao_id = p_organizacao_id AND email = v_email
    AND aceito_em IS NULL AND revogado_em IS NULL;
  INSERT INTO public.convites_organizacao (organizacao_id, token_hash, email, role, criado_por)
  VALUES (p_organizacao_id, p_token_hash, v_email, p_role, auth.uid())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.revogar_convite(p_convite_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.convites_organizacao c SET revogado_em = now()
  WHERE c.id = p_convite_id AND c.aceito_em IS NULL AND c.revogado_em IS NULL
    AND (public.papel_na_organizacao(c.organizacao_id) = 'OWNER'
         OR (public.papel_na_organizacao(c.organizacao_id) = 'ADMIN' AND c.role = 'ANALISTA'));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite inexistente, já encerrado ou fora do seu alcance.';
  END IF;
END;
$$;

-- As funções de convite recebem o token, e não o hash: quem lesse a tabela não
-- conseguiria usar o que está gravado nela. Situações: VALIDO, OUTRO_EMAIL, JA_MEMBRO.
-- Convite inválido, vencido, usado ou revogado não devolve linha.
CREATE OR REPLACE FUNCTION public.consultar_convite(p_token text)
RETURNS TABLE (situacao text, organizacao_nome text, papel text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.situacao,
         CASE WHEN s.situacao <> 'OUTRO_EMAIL' THEN o.nome END,
         CASE WHEN s.situacao <> 'OUTRO_EMAIL' THEN c.role END
  FROM public.convites_organizacao c
  JOIN public.organizacoes o ON o.id = c.organizacao_id
  JOIN auth.users a ON a.id = public.exigir_conta_ativa()
  CROSS JOIN LATERAL (
    SELECT CASE
      WHEN lower(a.email) IS DISTINCT FROM c.email OR a.email_confirmed_at IS NULL THEN 'OUTRO_EMAIL'
      WHEN public.papel_na_organizacao(c.organizacao_id) IS NOT NULL THEN 'JA_MEMBRO'
      ELSE 'VALIDO'
    END AS situacao
  ) s
  WHERE c.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    AND c.aceito_em IS NULL AND c.revogado_em IS NULL AND c.expira_em > now();
$$;

CREATE OR REPLACE FUNCTION public.aceitar_convite(p_token text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario uuid := public.exigir_conta_ativa();
  v_convite public.convites_organizacao%ROWTYPE;
BEGIN
  -- FOR UPDATE: dois aceites simultâneos do mesmo link não passam juntos.
  SELECT * INTO v_convite FROM public.convites_organizacao
  WHERE token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    AND aceito_em IS NULL AND revogado_em IS NULL AND expira_em > now()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite inválido, expirado ou já utilizado.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = v_usuario AND lower(email) = v_convite.email AND email_confirmed_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Este convite foi feito para outro e-mail. Entre com a conta convidada.';
  END IF;

  -- Só reativa vínculo desativado: convite não muda o papel de quem já está ativo.
  INSERT INTO public.membros_organizacao AS m (organizacao_id, usuario_id, role)
  VALUES (v_convite.organizacao_id, v_usuario, v_convite.role)
  ON CONFLICT (organizacao_id, usuario_id) DO UPDATE
    SET role = EXCLUDED.role, ativo = true, selecionada_em = now()
    WHERE NOT m.ativo;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Você já faz parte desta empresa.';
  END IF;

  UPDATE public.convites_organizacao SET aceito_em = now(), aceito_por = v_usuario
  WHERE id = v_convite.id;
  RETURN v_convite.role;
END;
$$;

-- Desativa ou reativa um membro. OWNER não é alterável; ADMIN só pelo OWNER. Desativar
-- revoga os convites em aberto que a pessoa criou ou recebeu: serviriam para ela voltar.
CREATE OR REPLACE FUNCTION public.definir_membro_ativo(p_membro_id uuid, p_ativo boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_membro public.membros_organizacao%ROWTYPE;
  v_papel text;
BEGIN
  SELECT * INTO v_membro FROM public.membros_organizacao WHERE id = p_membro_id FOR UPDATE;
  v_papel := public.papel_na_organizacao(v_membro.organizacao_id);

  -- Mesma resposta para membro inexistente e de outra empresa.
  IF p_ativo IS NULL OR v_papel IS NULL OR v_papel NOT IN ('OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Membro inexistente ou fora da sua empresa.' USING ERRCODE = '42501';
  END IF;
  IF v_membro.usuario_id = auth.uid() THEN
    RAISE EXCEPTION 'Você não pode alterar o próprio acesso.';
  END IF;
  IF v_membro.role = 'OWNER' THEN
    RAISE EXCEPTION 'O acesso do proprietário não pode ser alterado.';
  END IF;
  IF v_membro.role = 'ADMIN' AND v_papel <> 'OWNER' THEN
    RAISE EXCEPTION 'Só o proprietário altera o acesso de administradores.';
  END IF;

  UPDATE public.membros_organizacao SET ativo = p_ativo WHERE id = p_membro_id;
  IF NOT p_ativo THEN
    UPDATE public.convites_organizacao SET revogado_em = now()
    WHERE organizacao_id = v_membro.organizacao_id
      AND aceito_em IS NULL AND revogado_em IS NULL
      AND (criado_por = v_membro.usuario_id
           OR email = (SELECT lower(email) FROM auth.users WHERE id = v_membro.usuario_id));
  END IF;
END;
$$;

-- 7. PRIVILÉGIOS -------------------------------------------------------------------------------
-- Os privilégios padrão do projeto dão tudo a `anon` e `authenticated`. Aqui sobra só o
-- que o app usa; a RLS filtra o resto. Nas colunas, `organizacao_id` não é alterável.
REVOKE ALL ON public.usuarios, public.clientes, public.configuracoes_taxas, public.despesas,
  public.despesas_aprovacoes, public.organizacoes, public.membros_organizacao,
  public.convites_organizacao FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.usuarios, public.organizacoes, public.membros_organizacao TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.clientes TO authenticated;
GRANT UPDATE (nome, endereco, cnpj, telefone, interno) ON public.clientes TO authenticated;
GRANT SELECT ON public.configuracoes_taxas TO authenticated;
GRANT UPDATE (valor_fixo_escritorio, taxa_km_moto, taxa_km_carro)
  ON public.configuracoes_taxas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.despesas TO authenticated;
GRANT SELECT, INSERT ON public.despesas_aprovacoes TO authenticated;
-- `token_hash` fica de fora.
GRANT SELECT (id, organizacao_id, email, role, criado_por, criado_em, expira_em, aceito_em,
              aceito_por, revogado_em) ON public.convites_organizacao TO authenticated;
GRANT ALL ON public.organizacoes, public.membros_organizacao, public.convites_organizacao
  TO service_role;

REVOKE EXECUTE ON FUNCTION
  public.minhas_organizacoes(), public.organizacoes_geridas(),
  public.papel_na_organizacao(uuid), public.organizacao_ativa(), public.exigir_conta_ativa(),
  public.criar_organizacao(text), public.definir_organizacao_ativa(uuid),
  public.criar_convite(uuid, text, text, text), public.revogar_convite(uuid),
  public.consultar_convite(text), public.aceitar_convite(text),
  public.definir_membro_ativo(uuid, boolean),
  public.handle_new_user(), public.despesas_garantir_integridade()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.minhas_organizacoes(), public.organizacoes_geridas(),
  public.papel_na_organizacao(uuid), public.organizacao_ativa(),
  public.criar_organizacao(text), public.definir_organizacao_ativa(uuid),
  public.criar_convite(uuid, text, text, text), public.revogar_convite(uuid),
  public.consultar_convite(text), public.aceitar_convite(text),
  public.definir_membro_ativo(uuid, boolean)
  TO authenticated;

-- 8. POLICIES ------------------------------------------------------------------------------------
-- Recriadas do zero: policies permissivas se somam, e uma antiga anularia o isolamento.
DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname, tablename FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('usuarios', 'clientes', 'configuracoes_taxas', 'despesas',
                        'despesas_aprovacoes', 'organizacoes', 'membros_organizacao',
                        'convites_organizacao')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

CREATE POLICY "organizacoes_select" ON public.organizacoes
  FOR SELECT TO authenticated
  USING (id IN (SELECT public.minhas_organizacoes()));

CREATE POLICY "membros_select" ON public.membros_organizacao
  FOR SELECT TO authenticated
  USING (
    usuario_id = (SELECT auth.uid())
    OR organizacao_id IN (SELECT public.organizacoes_geridas())
  );

CREATE POLICY "convites_select" ON public.convites_organizacao
  FOR SELECT TO authenticated
  USING (organizacao_id IN (SELECT public.organizacoes_geridas()));

-- Inclui membros desativados: o nome deles continua no histórico da empresa.
CREATE POLICY "usuarios_select" ON public.usuarios
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR id IN (
      SELECT m.usuario_id FROM public.membros_organizacao m
      WHERE m.organizacao_id IN (SELECT public.organizacoes_geridas())
    )
  );

CREATE POLICY "clientes_select" ON public.clientes
  FOR SELECT TO authenticated
  USING (organizacao_id IN (SELECT public.minhas_organizacoes()));
CREATE POLICY "clientes_insert" ON public.clientes
  FOR INSERT TO authenticated
  WITH CHECK (organizacao_id IN (SELECT public.organizacoes_geridas()));
CREATE POLICY "clientes_update" ON public.clientes
  FOR UPDATE TO authenticated
  USING (organizacao_id IN (SELECT public.organizacoes_geridas()))
  WITH CHECK (organizacao_id IN (SELECT public.organizacoes_geridas()));
CREATE POLICY "clientes_delete" ON public.clientes
  FOR DELETE TO authenticated
  USING (organizacao_id IN (SELECT public.organizacoes_geridas()));

-- Uma linha por empresa, criada por criar_organizacao(): sem INSERT nem DELETE pela API.
CREATE POLICY "taxas_select" ON public.configuracoes_taxas
  FOR SELECT TO authenticated
  USING (organizacao_id IN (SELECT public.minhas_organizacoes()));
CREATE POLICY "taxas_update" ON public.configuracoes_taxas
  FOR UPDATE TO authenticated
  USING (organizacao_id IN (SELECT public.organizacoes_geridas()))
  WITH CHECK (organizacao_id IN (SELECT public.organizacoes_geridas()));

-- Toda despesa nasce pendente e sem decisão, inclusive a do gestor.
CREATE POLICY "despesas_select" ON public.despesas
  FOR SELECT TO authenticated
  USING (
    (usuario_id = (SELECT auth.uid()) AND organizacao_id IN (SELECT public.minhas_organizacoes()))
    OR organizacao_id IN (SELECT public.organizacoes_geridas())
  );
CREATE POLICY "despesas_insert" ON public.despesas
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario_id = (SELECT auth.uid())
    AND organizacao_id IN (SELECT public.minhas_organizacoes())
    AND status = 'PENDENTE'
    AND aprovador_id IS NULL
    AND decidido_em IS NULL
    AND motivo_negacao IS NULL
  );
CREATE POLICY "despesas_update" ON public.despesas
  FOR UPDATE TO authenticated
  USING (
    (usuario_id = (SELECT auth.uid()) AND status = 'PENDENTE'
     AND organizacao_id IN (SELECT public.minhas_organizacoes()))
    OR organizacao_id IN (SELECT public.organizacoes_geridas())
  )
  WITH CHECK (
    (
      usuario_id = (SELECT auth.uid())
      AND organizacao_id IN (SELECT public.minhas_organizacoes())
      AND status = 'PENDENTE'
      AND aprovador_id IS NULL
      AND decidido_em IS NULL
      AND motivo_negacao IS NULL
    )
    OR organizacao_id IN (SELECT public.organizacoes_geridas())
  );
CREATE POLICY "despesas_delete" ON public.despesas
  FOR DELETE TO authenticated
  USING (
    (usuario_id = (SELECT auth.uid()) AND status = 'PENDENTE'
     AND organizacao_id IN (SELECT public.minhas_organizacoes()))
    OR organizacao_id IN (SELECT public.organizacoes_geridas())
  );

-- Trilha: só inserção, assinada pelo próprio gestor.
CREATE POLICY "aprovacoes_select" ON public.despesas_aprovacoes
  FOR SELECT TO authenticated
  USING (
    organizacao_id IN (SELECT public.organizacoes_geridas())
    OR (
      organizacao_id IN (SELECT public.minhas_organizacoes())
      AND EXISTS (
        SELECT 1 FROM public.despesas d
        WHERE d.id = despesa_id AND d.usuario_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY "aprovacoes_insert" ON public.despesas_aprovacoes
  FOR INSERT TO authenticated
  WITH CHECK (
    organizacao_id IN (SELECT public.organizacoes_geridas())
    AND aprovador_id = (SELECT auth.uid())
  );

-- 9. FIM DO ADMIN GLOBAL ----------------------------------------------------------------------------
-- Sem CASCADE de propósito: se algo fora do repositório ainda depender delas, a migration
-- falha inteira em vez de derrubar esse objeto em silêncio.
DROP FUNCTION IF EXISTS public.definir_acesso_usuario(uuid, text);
DROP FUNCTION IF EXISTS public.tem_acesso();
DROP FUNCTION IF EXISTS public.is_admin();

COMMIT;
