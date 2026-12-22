-- Fase 2 (1/4): status de acesso em `usuarios`, perfil automático multi-provedor
-- e liberação de contas pelo admin. Idempotente. Ver docs/01-arquitetura/adrs/ADR-001.
BEGIN;

-- 1. COLUNAS ------------------------------------------------------------------
-- A classificação das contas existentes roda só na criação da coluna: reexecutar
-- o script não aprova quem ficou pendente depois.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'usuarios'
      AND column_name = 'status_acesso'
  ) THEN
    ALTER TABLE public.usuarios
      ADD COLUMN status_acesso text NOT NULL DEFAULT 'PENDENTE',
      ADD COLUMN acesso_decidido_por uuid,
      ADD COLUMN acesso_decidido_em timestamptz,
      ADD COLUMN criado_em timestamptz NOT NULL DEFAULT now();

    -- Até aqui o único login do app era o Microsoft. Conta criada por outro meio
    -- não passou pela tela de login e fica pendente para o admin avaliar.
    UPDATE public.usuarios u
    SET status_acesso = 'APROVADO'
    FROM auth.users a
    WHERE a.id = u.id
      AND (
        u.is_admin IS TRUE
        OR a.raw_app_meta_data ->> 'provider' = 'azure'
        OR COALESCE(a.raw_app_meta_data -> 'providers', '[]'::jsonb) @> '["azure"]'::jsonb
      );

    UPDATE public.usuarios u
    SET criado_em = a.created_at
    FROM auth.users a
    WHERE a.id = u.id AND a.created_at IS NOT NULL;
  END IF;
END $$;

ALTER TABLE public.usuarios DROP CONSTRAINT IF EXISTS usuarios_status_acesso_check;
ALTER TABLE public.usuarios ADD CONSTRAINT usuarios_status_acesso_check
  CHECK (status_acesso IN ('PENDENTE', 'APROVADO', 'BLOQUEADO'));

UPDATE public.usuarios SET is_admin = false WHERE is_admin IS NULL;
ALTER TABLE public.usuarios
  ALTER COLUMN is_admin SET DEFAULT false,
  ALTER COLUMN is_admin SET NOT NULL;

-- 2. PERFIL AUTOMÁTICO ----------------------------------------------------------
-- Metadados do provedor são controlados por quem se cadastra: só alimentam o nome.
-- `is_admin` e `status_acesso` são literais.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.usuarios (id, email, nome, is_admin, status_acesso)
  VALUES (
    NEW.id,
    NEW.email,
    left(COALESCE(
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'user_name'), ''),
      split_part(NEW.email, '@', 1)
    ), 120),
    false,
    'PENDENTE'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Cria o trigger se nenhum outro já chamar a função, seja qual for o nome.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
    WHERE tgrelid = 'auth.users'::regclass
      AND tgfoid = 'public.handle_new_user()'::regprocedure
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;

-- Contas autenticadas que ficaram sem perfil entram como pendentes.
INSERT INTO public.usuarios (id, email, nome, criado_em)
SELECT a.id, a.email, split_part(a.email, '@', 1), COALESCE(a.created_at, now())
FROM auth.users a
WHERE a.email IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.usuarios u WHERE u.id = a.id OR u.email = a.email
  );

-- 3. FUNÇÕES DE ACESSO ------------------------------------------------------------
-- Admin bloqueado perde o privilégio; ausência de perfil resulta em `false`.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE id = auth.uid() AND is_admin AND status_acesso <> 'BLOQUEADO'
  );
$$;

CREATE OR REPLACE FUNCTION public.tem_acesso()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE id = auth.uid()
      AND (status_acesso = 'APROVADO' OR (is_admin AND status_acesso <> 'BLOQUEADO'))
  );
$$;

-- 4. LIBERAÇÃO PELO ADMIN ---------------------------------------------------------
-- `usuarios` não tem policy de UPDATE (protege `is_admin`). Esta função é o único
-- caminho da API e altera somente as colunas de acesso.
CREATE OR REPLACE FUNCTION public.definir_acesso_usuario(p_usuario_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Ação restrita a administradores.' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('APROVADO', 'BLOQUEADO') THEN
    RAISE EXCEPTION 'Status de acesso inválido.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.usuarios
  SET status_acesso = p_status,
      acesso_decidido_por = auth.uid(),
      acesso_decidido_em = now()
  WHERE id = p_usuario_id AND NOT is_admin;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conta inexistente ou de administrador.' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

-- Os privilégios padrão do projeto concedem EXECUTE a `anon`: revogar explicitamente.
REVOKE EXECUTE ON FUNCTION public.tem_acesso() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.definir_acesso_usuario(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tem_acesso() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.definir_acesso_usuario(uuid, text) TO authenticated, service_role;

COMMIT;
