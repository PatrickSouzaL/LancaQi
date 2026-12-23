---
title: "ADR-004: Trilha de decisões gravada pelo banco"
type: adr
status: proposto
updated: 2026-12-23
tags: [lancaqi, adr, auditoria, banco, migration]
---

# ADR-004: Trilha de decisões gravada pelo banco

**Proposta, não aplicada.** Depende de migration em produção: HITL-003. O SQL abaixo está pronto e testado em memória.

## Contexto

Hoje quem grava a trilha é a aplicação, depois de mudar o status. Isso deixa três lacunas:

- pagar um lote não gera registro;
- excluir uma despesa apaga a trilha dela;
- se a resposta do banco se perde entre a decisão e o registro, a decisão fica sem trilha.

Há uma quarta, menor: pela API, um gestor pode trocar o `cliente_id` de uma despesa já decidida (T6 do
[[02-seguranca/threat-model|threat model]]).

## Decisão

1. Um trigger grava a trilha na mesma transação da mudança de status, inclusive no pagamento (`PAGA`).
2. A linha que o app atual ainda insere é descartada sem erro. Por isso a migration pode ir antes do deploy, sem duplicar.
3. Excluir guarda a despesa e a trilha em `despesas_excluidas`, visível só para gestores. O app segue usando `DELETE`. Rascunho
   apagado por quem o lançou não deixa cópia.
4. O cliente de uma despesa decidida não muda. A exceção é a exclusão do próprio cliente, que já zera o vínculo.

## Alternativas

| Opção | Por que não |
| --- | --- |
| Gravar o pagamento pela aplicação | O `CHECK` de `acao` não aceita um valor novo, e a janela de falha continua |
| Exclusão lógica com `excluida_em` | Toda consulta e toda policy precisariam filtrar a coluna; esquecer uma reexibe o que foi excluído |
| Proibir a exclusão pelo gestor | Muda a regra de negócio atual |

## Como aplicar

1. Criar `supabase/migrations/<AAAAMMDDHHMMSS>_trilha_no_banco.sql` com o SQL abaixo e
   `supabase/tests/trilha.test.mjs` com os testes.
2. Rodar `npm run test:db`. Na avaliação, os 26 testes de RLS e isolamento passaram sem mudança, com 3 novos.
3. Backup e aplicação em produção (HITL-003). O app publicado continua funcionando sem deploy.
4. Depois, em outro commit: remover `registrarNaTrilha` de `app/actions/admin-actions.ts` e mostrar pagamentos e exclusões
   na Auditoria.

```sql
BEGIN;

-- 1. TODA MUDANÇA DE STATUS ENTRA NA TRILHA, inclusive o pagamento.
ALTER TABLE public.despesas_aprovacoes DROP CONSTRAINT IF EXISTS despesas_aprovacoes_acao_check;
ALTER TABLE public.despesas_aprovacoes ADD CONSTRAINT despesas_aprovacoes_acao_check
  CHECK (acao IN ('APROVADA', 'NEGADA', 'REVERTIDA', 'PAGA'));

CREATE OR REPLACE FUNCTION public.despesas_registrar_decisao()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Sem usuário autenticado (SQL administrativo), registra com autor nulo.
  INSERT INTO public.despesas_aprovacoes (organizacao_id, despesa_id, aprovador_id, acao, motivo)
  VALUES (NEW.organizacao_id, NEW.id, auth.uid(),
    CASE NEW.status WHEN 'APROVADO' THEN 'APROVADA' WHEN 'NEGADO' THEN 'NEGADA'
                    WHEN 'PAGO' THEN 'PAGA' ELSE 'REVERTIDA' END,
    CASE WHEN NEW.status = 'NEGADO' THEN NEW.motivo_negacao END);
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS despesas_trilha ON public.despesas;
CREATE TRIGGER despesas_trilha AFTER UPDATE OF status ON public.despesas
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.despesas_registrar_decisao();

-- 2. O APP PUBLICADO HOJE AINDA INSERE NA TRILHA. A linha legítima dele é descartada sem
-- erro, para não duplicar; qualquer outra segue para a policy, que recusa.
CREATE OR REPLACE FUNCTION public.aprovacoes_ignorar_insercao_direta()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user = 'authenticated' AND NEW.aprovador_id = auth.uid()
     AND NEW.organizacao_id IN (SELECT public.organizacoes_geridas())
     AND EXISTS (SELECT 1 FROM public.despesas d
                 WHERE d.id = NEW.despesa_id AND d.organizacao_id = NEW.organizacao_id) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS aprovacoes_so_pelo_banco ON public.despesas_aprovacoes;
CREATE TRIGGER aprovacoes_so_pelo_banco BEFORE INSERT ON public.despesas_aprovacoes
  FOR EACH ROW EXECUTE FUNCTION public.aprovacoes_ignorar_insercao_direta();

-- 3. EXCLUIR GUARDA UMA CÓPIA da despesa e da trilha. O app continua usando DELETE.
CREATE TABLE IF NOT EXISTS public.despesas_excluidas (
  id uuid PRIMARY KEY,
  organizacao_id uuid NOT NULL REFERENCES public.organizacoes (id) ON DELETE RESTRICT,
  despesa jsonb NOT NULL,
  trilha jsonb NOT NULL,
  excluida_por uuid REFERENCES public.usuarios (id) ON DELETE SET NULL,
  excluida_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS despesas_excluidas_organizacao_idx
  ON public.despesas_excluidas (organizacao_id, excluida_em DESC);
ALTER TABLE public.despesas_excluidas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.despesas_excluidas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.despesas_excluidas TO authenticated;
DROP POLICY IF EXISTS "excluidas_select" ON public.despesas_excluidas;
CREATE POLICY "excluidas_select" ON public.despesas_excluidas FOR SELECT TO authenticated
  USING (organizacao_id IN (SELECT public.organizacoes_geridas()));

CREATE OR REPLACE FUNCTION public.despesas_guardar_exclusao()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_trilha jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.criado_em), '[]') INTO v_trilha
  FROM public.despesas_aprovacoes a WHERE a.despesa_id = OLD.id;
  -- Rascunho: pendente, nunca decidida e apagada por quem lançou.
  IF OLD.status = 'PENDENTE' AND OLD.usuario_id = auth.uid() AND v_trilha = '[]' THEN
    RETURN OLD;
  END IF;
  INSERT INTO public.despesas_excluidas (id, organizacao_id, despesa, trilha, excluida_por)
  VALUES (OLD.id, OLD.organizacao_id, to_jsonb(OLD), v_trilha, auth.uid())
  ON CONFLICT (id) DO NOTHING;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS despesas_exclusao ON public.despesas;
CREATE TRIGGER despesas_exclusao BEFORE DELETE ON public.despesas
  FOR EACH ROW EXECUTE FUNCTION public.despesas_guardar_exclusao();

-- 4. O CLIENTE DE UMA DESPESA DECIDIDA NÃO MUDA. A exceção é o vínculo que fica nulo
-- quando o próprio cliente é excluído.
CREATE OR REPLACE FUNCTION public.despesas_travar_cliente()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR (OLD.status = 'PENDENTE' AND NEW.status = 'PENDENTE') THEN
    RETURN NEW;
  END IF;
  IF NEW.cliente_id IS NULL
     AND NOT EXISTS (SELECT 1 FROM public.clientes c WHERE c.id = OLD.cliente_id) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Despesa já decidida não pode ser alterada.' USING ERRCODE = '23514';
END;
$$;
DROP TRIGGER IF EXISTS despesas_cliente_imutavel ON public.despesas;
CREATE TRIGGER despesas_cliente_imutavel BEFORE UPDATE ON public.despesas
  FOR EACH ROW WHEN (OLD.cliente_id IS DISTINCT FROM NEW.cliente_id)
  EXECUTE FUNCTION public.despesas_travar_cliente();

REVOKE ALL ON FUNCTION public.despesas_registrar_decisao(), public.despesas_guardar_exclusao(),
  public.despesas_travar_cliente(), public.aprovacoes_ignorar_insercao_direta()
  FROM PUBLIC, anon, authenticated;

COMMIT;
```

Testes que acompanham a migration:

```js
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { como, db, ID, lancar, nega, prepararBanco, sql } from "./apoio.mjs";
before(prepararBanco);
const ler = (id) => sql(`SELECT acao, motivo, aprovador_id FROM despesas_aprovacoes WHERE despesa_id='${id}' ORDER BY criado_em, acao`);
const status = (quem, id, s, extra = "") => como(quem, `UPDATE public.despesas SET status='${s}'${extra} WHERE id='${id}' RETURNING status`, { manter: true });
test("fluxo do app atual: uma linha por decisão, com pagamento", async () => {
  const { rows: [d] } = await como("ana", lancar("ana"), { manter: true });
  await status("admin", d.id, "APROVADO");
  const app = await como("admin", `INSERT INTO public.despesas_aprovacoes (organizacao_id, despesa_id, aprovador_id, acao) VALUES ('${d.organizacao_id}','${d.id}','${ID.admin}','APROVADA')`, { manter: true });
  assert.equal(app.affectedRows, 0);
  assert.equal((await ler(d.id)).length, 1);
  await status("admin", d.id, "PENDENTE"); await status("admin", d.id, "APROVADO"); await status("admin", d.id, "PAGO");
  assert.deepEqual((await ler(d.id)).map((l) => l.acao).sort(), ["APROVADA", "APROVADA", "PAGA", "REVERTIDA"]);
  assert.ok((await ler(d.id)).every((l) => l.aprovador_id === ID.admin));
  await como("admin", `DELETE FROM public.despesas WHERE id='${d.id}'`, { manter: true });
  const [c] = await sql(`SELECT * FROM despesas_excluidas WHERE id='${d.id}'`);
  assert.equal(c.trilha.length, 4); assert.equal(c.despesa.status, "PAGO"); assert.equal(c.excluida_por, ID.admin);
  assert.equal((await como("admin", "SELECT * FROM public.despesas_excluidas")).rows.length, 1);
  assert.equal((await como("ana", "SELECT * FROM public.despesas_excluidas")).rows.length, 0);
  await nega(como("admin", "DELETE FROM public.despesas_excluidas"));
});
test("negação leva o motivo; rascunho apagado pelo dono não deixa cópia", async () => {
  const { rows: [d] } = await como("ana", lancar("ana"), { manter: true });
  await status("admin", d.id, "NEGADO", ", motivo_negacao='Sem nota'");
  assert.deepEqual((await ler(d.id)).map((l) => [l.acao, l.motivo]), [["NEGADA", "Sem nota"]]);
  const { rows: [r] } = await como("ana", lancar("ana"), { manter: true });
  await como("ana", `DELETE FROM public.despesas WHERE id='${r.id}'`, { manter: true });
  assert.equal((await sql(`SELECT 1 FROM despesas_excluidas WHERE id='${r.id}'`)).length, 0);
});
test("cliente de despesa decidida não muda; exclusão do cliente segue funcionando", async () => {
  const org = (await sql(`SELECT organizacao_id FROM membros_organizacao WHERE usuario_id='${ID.admin}'`))[0].organizacao_id;
  const [a, b] = await sql(`INSERT INTO clientes (nome, organizacao_id) VALUES ('A','${org}'),('B','${org}') RETURNING id`);
  const { rows: [d] } = await como("ana", lancar("ana", { cliente_id: a.id }), { manter: true });
  await status("admin", d.id, "APROVADO");
  await assert.rejects(como("admin", `UPDATE public.despesas SET cliente_id='${b.id}' WHERE id='${d.id}'`), /já decidida/);
  await assert.rejects(como("admin", `UPDATE public.despesas SET cliente_id=NULL WHERE id='${d.id}'`), /já decidida/);
  await como("admin", `DELETE FROM public.clientes WHERE id='${a.id}'`, { manter: true });
  assert.equal((await sql(`SELECT cliente_id FROM despesas WHERE id='${d.id}'`))[0].cliente_id, null);
});
```
