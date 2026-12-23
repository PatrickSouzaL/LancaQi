-- Fase 2 (4/4): cliente interno vira dado de cadastro, no lugar da lista fixa no
-- código. Idempotente. Depois de aplicar, um admin marca os internos em /admin/clientes;
-- até lá eles aparecem no resumo por cliente e nos exports.
BEGIN;

ALTER TABLE public.clientes
  ADD COLUMN IF NOT EXISTS interno boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.clientes.interno IS
  'Cliente interno da operação: ocultável no resumo por cliente do fechamento.';

COMMIT;
