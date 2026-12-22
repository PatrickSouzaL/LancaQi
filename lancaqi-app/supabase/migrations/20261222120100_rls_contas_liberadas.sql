-- Fase 2 (2/4): RLS para um app com cadastro público. Idempotente.
-- Depende de 20261222120000 (is_admin, tem_acesso).
BEGIN;

-- Policies permissivas se somam: uma antiga e frouxa, com qualquer nome, anularia
-- as novas. Por isso todas as policies destas tabelas são recriadas do zero.
DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname, tablename FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('usuarios', 'clientes', 'configuracoes_taxas',
                        'despesas', 'despesas_aprovacoes')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracoes_taxas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.despesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.despesas_aprovacoes ENABLE ROW LEVEL SECURITY;

-- USUARIOS: sem INSERT/UPDATE/DELETE pela API. A conta pendente lê só o próprio perfil.
CREATE POLICY "usuarios_select" ON public.usuarios
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT public.is_admin()));

-- CLIENTES
CREATE POLICY "clientes_select" ON public.clientes
  FOR SELECT TO authenticated
  USING ((SELECT public.tem_acesso()));
CREATE POLICY "clientes_insert" ON public.clientes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "clientes_update" ON public.clientes
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "clientes_delete" ON public.clientes
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- TAXAS: linha única, sem INSERT/DELETE pela API.
CREATE POLICY "taxas_select" ON public.configuracoes_taxas
  FOR SELECT TO authenticated
  USING ((SELECT public.tem_acesso()));
CREATE POLICY "taxas_update" ON public.configuracoes_taxas
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- DESPESAS: toda despesa nasce pendente e sem decisão, inclusive a do admin.
CREATE POLICY "despesas_select" ON public.despesas
  FOR SELECT TO authenticated
  USING (
    (usuario_id = (SELECT auth.uid()) AND (SELECT public.tem_acesso()))
    OR (SELECT public.is_admin())
  );
CREATE POLICY "despesas_insert" ON public.despesas
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario_id = (SELECT auth.uid())
    AND (SELECT public.tem_acesso())
    AND status = 'PENDENTE'
    AND aprovador_id IS NULL
    AND decidido_em IS NULL
    AND motivo_negacao IS NULL
  );
CREATE POLICY "despesas_update" ON public.despesas
  FOR UPDATE TO authenticated
  USING (
    (usuario_id = (SELECT auth.uid()) AND status = 'PENDENTE' AND (SELECT public.tem_acesso()))
    OR (SELECT public.is_admin())
  )
  WITH CHECK (
    (
      usuario_id = (SELECT auth.uid())
      AND (SELECT public.tem_acesso())
      AND status = 'PENDENTE'
      AND aprovador_id IS NULL
      AND decidido_em IS NULL
      AND motivo_negacao IS NULL
    )
    OR (SELECT public.is_admin())
  );
CREATE POLICY "despesas_delete" ON public.despesas
  FOR DELETE TO authenticated
  USING (
    (usuario_id = (SELECT auth.uid()) AND status = 'PENDENTE' AND (SELECT public.tem_acesso()))
    OR (SELECT public.is_admin())
  );

-- TRILHA: só inserção, assinada pelo próprio admin.
CREATE POLICY "aprovacoes_select" ON public.despesas_aprovacoes
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin())
    OR (
      (SELECT public.tem_acesso())
      AND EXISTS (
        SELECT 1 FROM public.despesas d
        WHERE d.id = despesa_id AND d.usuario_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY "aprovacoes_insert" ON public.despesas_aprovacoes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()) AND aprovador_id = (SELECT auth.uid()));

COMMIT;
