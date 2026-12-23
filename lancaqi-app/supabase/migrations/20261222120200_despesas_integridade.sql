-- Fase 2 (3/4): integridade financeira de `despesas` no próprio banco. Idempotente.
-- A API do Supabase é acessível sem passar pelas Server Actions, então valor, autoria
-- e ciclo de vida precisam valer também para gravação direta.
BEGIN;

-- 1. HISTÓRICO -------------------------------------------------------------------
-- Antes: excluir a conta no Auth apagava as despesas em cascata. Agora a exclusão
-- falha enquanto houver despesas; para cortar o acesso, bloquear a conta.
ALTER TABLE public.despesas DROP CONSTRAINT IF EXISTS despesas_usuario_id_fkey;
ALTER TABLE public.despesas ADD CONSTRAINT despesas_usuario_id_fkey
  FOREIGN KEY (usuario_id) REFERENCES public.usuarios (id) ON DELETE RESTRICT;

-- 2. VALOR E CICLO DE VIDA ---------------------------------------------------------
-- O cálculo espelha lib/calculo.ts e as regras de campo de lib/despesas-tipos.ts.
-- Mudou lá, mude aqui.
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
    IF (NEW.id, NEW.usuario_id, NEW.criado_em)
       IS DISTINCT FROM (OLD.id, OLD.usuario_id, OLD.criado_em) THEN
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
    SELECT * INTO v_taxas FROM public.configuracoes_taxas ORDER BY id LIMIT 1;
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

REVOKE EXECUTE ON FUNCTION public.despesas_garantir_integridade() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS despesas_integridade ON public.despesas;
CREATE TRIGGER despesas_integridade
  BEFORE INSERT OR UPDATE ON public.despesas
  FOR EACH ROW EXECUTE FUNCTION public.despesas_garantir_integridade();

COMMIT;
