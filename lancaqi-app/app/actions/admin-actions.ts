"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { arredondar, VALOR_MAXIMO } from "@/lib/calculo";
import { exigirAdmin, type AcessoContext } from "@/lib/data/guards";
import { isoDate } from "@/lib/periodo";

/**
 * Server Actions administrativas. Mesma disciplina de `criarDespesa`:
 * `getUser()` → papel na empresa ativa → Zod → operação tipada →
 * `revalidatePath`. São endpoints POST públicos: NUNCA confiar no cliente.
 *
 * Toda operação filtra ou grava `ctx.organizacaoId`: um id de outra empresa não
 * encontra linha. A RLS é a barreira final; `exigirAdmin` é defesa em profundidade e dá
 * feedback claro em vez de um erro de RLS opaco.
 */

export type ActionState =
  /** `aviso`: a operação foi gravada, mas algo pede atenção. */
  | { ok: true; message?: string; aviso?: string }
  | { ok: false; error: string };

type GestorContext = Extract<AcessoContext, { ok: true }>;

/** Revalida todas as telas afetadas por uma mudança de status de despesa. */
function revalidarDespesas() {
  revalidatePath("/admin/aprovacoes");
  revalidatePath("/admin/auditoria");
  revalidatePath("/admin/fechamento");
  revalidatePath("/admin/dashboard");
  revalidatePath("/analista/historico");
  revalidatePath("/analista/dashboard");
}

// ---------------------------------------------------------------------------
// 1. Gate de aprovação: aprovar (→ APROVADO) ou negar (→ NEGADO)
// ---------------------------------------------------------------------------
// O Admin decide antes do Fechamento: APROVADO entra na fila de pagamento;
// NEGADO é terminal e sai do fechamento (com motivo registrado). Cada decisão
// grava um registro imutável em `despesas_aprovacoes` (trilha de auditoria).
// Ver `docs/04-guia-do-projeto/01-fluxo-reembolsos.md`.

const IdSchema = z.string().uuid("Identificador inválido.");

/**
 * Despesa a aprovar, com o valor e a data que o gestor viu na tela: a data decide em qual
 * quinzena ela será paga.
 */
const ItemAprovacaoSchema = z.object({
  id: z.uuid(),
  data: isoDate,
  valor: z.number().min(0).max(VALOR_MAXIMO),
});

export type ItemAprovacao = z.infer<typeof ItemAprovacaoSchema>;

const NegarSchema = z.object({
  id: z.string().uuid("Identificador inválido."),
  motivo: z
    .string()
    .trim()
    .min(1, "Informe o motivo da negação.")
    .max(1000, "O motivo deve ter no máximo 1000 caracteres."),
});

const AVISO_TRILHA =
  "A decisão foi gravada, mas o registro na trilha de auditoria falhou.";

/**
 * Registra a decisão na trilha (a RLS restringe o INSERT à gestão da empresa). A despesa
 * já mudou de status quando isto roda: se falhar duas vezes, resta avisar quem decidiu.
 */
async function registrarNaTrilha(
  ctx: GestorContext,
  acao: "APROVADA" | "NEGADA" | "REVERTIDA",
  ids: string[],
  motivo?: string,
): Promise<boolean> {
  const registros = ids.map((id) => ({
    id: randomUUID(),
    despesa_id: id,
    organizacao_id: ctx.organizacaoId,
    aprovador_id: ctx.userId,
    acao,
    motivo: motivo ?? null,
  }));

  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const { error } = await ctx.supabase.from("despesas_aprovacoes").insert(registros);
    // Os ids se repetem de propósito: chave duplicada na segunda tentativa significa que
    // a primeira gravou e só a resposta se perdeu.
    if (!error || (tentativa === 2 && error.code === "23505")) return true;
    console.error(
      `registrarNaTrilha: falha no INSERT (${acao}, tentativa ${tentativa}).`,
      error.message,
    );
  }
  return false;
}

export async function aprovarDespesa(
  item: ItemAprovacao,
  empresa: string,
): Promise<ActionState> {
  const ctx = await exigirAdmin(empresa);
  if (!ctx.ok) return ctx;

  const parsed = ItemAprovacaoSchema.safeParse(item);
  if (!parsed.success) {
    return { ok: false, error: "Dados inválidos." };
  }

  // Só transiciona PENDENTE → APROVADO (idempotente; não "reabre" nada), e só com o
  // valor e a data que o gestor viu: o analista pode editar a despesa enquanto está na fila.
  // O `select("id")` confirma se a linha realmente mudou antes de logar a decisão.
  const { data, error } = await ctx.supabase
    .from("despesas")
    .update({
      status: "APROVADO",
      aprovador_id: ctx.userId,
      decidido_em: new Date().toISOString(),
    })
    .eq("id", parsed.data.id)
    .eq("organizacao_id", ctx.organizacaoId)
    .eq("status", "PENDENTE")
    .eq("valor_calculado", parsed.data.valor.toFixed(2))
    .eq("data", parsed.data.data)
    .select("id");

  if (error) {
    console.error("aprovarDespesa: falha no UPDATE.", error.message);
    return { ok: false, error: "Não foi possível aprovar a despesa." };
  }

  const alterou = (data as { id: string }[] | null)?.length ?? 0;
  if (alterou === 0) {
    revalidarDespesas();
    return {
      ok: false,
      error: "A despesa mudou ou já foi decidida. Confira os dados atualizados.",
    };
  }

  const naTrilha = await registrarNaTrilha(ctx, "APROVADA", [parsed.data.id]);
  revalidarDespesas();
  return naTrilha
    ? { ok: true, message: "Despesa aprovada." }
    : { ok: true, aviso: AVISO_TRILHA };
}

export async function negarDespesa(
  id: string,
  motivo: string,
  empresa: string,
): Promise<ActionState> {
  const ctx = await exigirAdmin(empresa);
  if (!ctx.ok) return ctx;

  const parsed = NegarSchema.safeParse({ id, motivo });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dados inválidos.",
    };
  }

  // Só transiciona PENDENTE → NEGADO. O motivo é gravado como texto puro
  // (parametrizado pelo PostgREST — sem concatenação de SQL). A renderização no
  // histórico usa escape do React (sem HTML), fechando o vetor de XSS.
  const { data, error } = await ctx.supabase
    .from("despesas")
    .update({
      status: "NEGADO",
      motivo_negacao: parsed.data.motivo,
      aprovador_id: ctx.userId,
      decidido_em: new Date().toISOString(),
    })
    .eq("id", parsed.data.id)
    .eq("organizacao_id", ctx.organizacaoId)
    .eq("status", "PENDENTE")
    .select("id");

  if (error) {
    console.error("negarDespesa: falha no UPDATE.", error.message);
    return { ok: false, error: "Não foi possível negar a despesa." };
  }

  const alterou = (data as { id: string }[] | null)?.length ?? 0;
  if (alterou === 0) {
    revalidarDespesas();
    return { ok: false, error: "A despesa não está mais pendente." };
  }

  const naTrilha = await registrarNaTrilha(
    ctx,
    "NEGADA",
    [parsed.data.id],
    parsed.data.motivo,
  );
  revalidarDespesas();
  return naTrilha
    ? { ok: true, message: "Despesa negada." }
    : { ok: true, aviso: AVISO_TRILHA };
}

export async function reverterAprovacao(
  id: string,
  empresa: string,
): Promise<ActionState> {
  const ctx = await exigirAdmin(empresa);
  if (!ctx.ok) return ctx;

  const parsed = IdSchema.safeParse(id);
  if (!parsed.success) {
    return { ok: false, error: "Identificador inválido." };
  }

  // Desfaz uma aprovação acidental: só APROVADO → PENDENTE (volta à fila e
  // sai do fechamento). Não toca em PAGO/NEGADO. Limpa a decisão anterior.
  const { data, error } = await ctx.supabase
    .from("despesas")
    .update({ status: "PENDENTE", aprovador_id: null, decidido_em: null })
    .eq("id", parsed.data)
    .eq("organizacao_id", ctx.organizacaoId)
    .eq("status", "APROVADO")
    .select("id");

  if (error) {
    console.error("reverterAprovacao: falha no UPDATE.", error.message);
    return { ok: false, error: "Não foi possível reverter a aprovação." };
  }

  const alterou = (data as { id: string }[] | null)?.length ?? 0;
  if (alterou === 0) {
    revalidarDespesas();
    return { ok: false, error: "A despesa não está mais aprovada." };
  }

  const naTrilha = await registrarNaTrilha(ctx, "REVERTIDA", [parsed.data]);
  revalidarDespesas();
  return naTrilha
    ? { ok: true, message: "Aprovação revertida." }
    : { ok: true, aviso: AVISO_TRILHA };
}

// ---------------------------------------------------------------------------
// 2. Operações em lote
// ---------------------------------------------------------------------------

// Os filtros vão na URL, que não pode passar de cerca de 8000 caracteres. Por isso o
// lote é gravado em blocos, e deixa de ser atômico: um bloco pode falhar depois de outros.
const BLOCO_PAGAMENTO = 100;
const BLOCO_APROVACAO = 65;

const MAXIMO_LOTE = 5000;
const LOTE_VAZIO = "Selecione ao menos uma despesa.";
const LOTE_GRANDE = `Selecione no máximo ${MAXIMO_LOTE} despesas por vez.`;

const IdsSchema = z
  .array(z.uuid("Seleção inválida."))
  .min(1, LOTE_VAZIO)
  .max(MAXIMO_LOTE, LOTE_GRANDE);

const ItensSchema = z
  .array(ItemAprovacaoSchema)
  .min(1, LOTE_VAZIO)
  .max(MAXIMO_LOTE, LOTE_GRANDE);

export type MarcarLoteState =
  | { ok: true; atualizadas: number; aviso?: string }
  | { ok: false; error: string };

interface AndamentoLote {
  enviadas: number;
  atualizadas: number;
  interrompido: boolean;
}

/**
 * Grava bloco a bloco e para no primeiro que falhar. `gravar` devolve as linhas que
 * realmente mudaram, ou `null` se a gravação falhou.
 */
async function gravarEmBlocos<T>(
  itens: T[],
  tamanho: number,
  gravar: (bloco: T[]) => Promise<{ id: string }[] | null>,
): Promise<AndamentoLote> {
  const enviadas = itens.length;
  let atualizadas = 0;
  for (let i = 0; i < enviadas; i += tamanho) {
    const linhas = await gravar(itens.slice(i, i + tamanho));
    if (!linhas) return { enviadas, atualizadas, interrompido: true };
    atualizadas += linhas.length;
  }
  return { enviadas, atualizadas, interrompido: false };
}

/** Revalida as telas e traduz o andamento do lote para a resposta da action. */
function concluirLote(
  { enviadas, atualizadas, interrompido }: AndamentoLote,
  textos: { feito: string; falha: string; nenhuma: string; motivo: string },
  avisoExtra?: string,
): MarcarLoteState {
  revalidarDespesas();
  if (atualizadas === 0) {
    return { ok: false, error: interrompido ? textos.falha : textos.nenhuma };
  }

  const avisos: string[] = [];
  if (atualizadas < enviadas) {
    avisos.push(
      `${textos.feito}: ${atualizadas} de ${enviadas} despesas.`,
      interrompido
        ? "A gravação parou no meio. Confira a lista e tente de novo com as restantes."
        : textos.motivo,
    );
  }
  if (avisoExtra) avisos.push(avisoExtra);
  return avisos.length > 0
    ? { ok: true, atualizadas, aviso: avisos.join(" ") }
    : { ok: true, atualizadas };
}

/** Marca despesas aprovadas como pagas (Fechamento). */
export async function marcarLotePago(
  ids: string[],
  empresa: string,
): Promise<MarcarLoteState> {
  const ctx = await exigirAdmin(empresa);
  if (!ctx.ok) return ctx;

  const parsed = IdsSchema.safeParse(ids);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Seleção inválida.",
    };
  }

  // Os ids do cliente NÃO são autoritativos: o filtro `status='APROVADO'`
  // garante que só despesas aprovadas (que passaram pelo gate) sejam pagas; a
  // RLS é a barreira final. `select()` devolve as linhas
  // efetivamente afetadas para contagem real.
  const andamento = await gravarEmBlocos(
    [...new Set(parsed.data)],
    BLOCO_PAGAMENTO,
    async (bloco) => {
      const { data, error } = await ctx.supabase
        .from("despesas")
        .update({ status: "PAGO" })
        .in("id", bloco)
        .eq("organizacao_id", ctx.organizacaoId)
        .eq("status", "APROVADO")
        .select("id");
      if (error) {
        console.error("marcarLotePago: falha no UPDATE em lote.", error.message);
        return null;
      }
      return data;
    },
  );

  return concluirLote(andamento, {
    feito: "Pagas",
    falha: "Não foi possível concluir o pagamento.",
    nenhuma:
      "Nenhuma das despesas selecionadas está disponível para pagamento. Recarregue a página.",
    motivo: "As outras já estavam pagas ou não estão mais aprovadas.",
  });
}

/** Aprova várias despesas de uma vez (aba Aprovações). */
export async function aprovarLote(
  itens: ItemAprovacao[],
  empresa: string,
): Promise<MarcarLoteState> {
  const ctx = await exigirAdmin(empresa);
  if (!ctx.ok) return ctx;

  const parsed = ItensSchema.safeParse(itens);
  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    // Problema em um item traz mensagem técnica do Zod; só as do lote vão para a tela.
    return {
      ok: false,
      error: issue && issue.path.length === 0 ? issue.message : "Seleção inválida.",
    };
  }

  const agora = new Date().toISOString();
  let trilhaFalhou = false;

  // Só PENDENTE → APROVADO (o filtro de estado ignora ids já decididos) e só com o valor e
  // a data que o gestor viu. O `select("id")` devolve as que realmente mudaram: base para a
  // contagem e para a trilha, gravada a cada bloco para uma interrupção não deixar
  // decisões sem registro. RLS é a barreira final.
  const andamento = await gravarEmBlocos(
    [...new Map(parsed.data.map((item) => [item.id, item])).values()],
    BLOCO_APROVACAO,
    async (bloco) => {
      const { data, error } = await ctx.supabase
        .from("despesas")
        .update({
          status: "APROVADO",
          aprovador_id: ctx.userId,
          decidido_em: agora,
        })
        .eq("organizacao_id", ctx.organizacaoId)
        .eq("status", "PENDENTE")
        // `or` recebe texto cru: aqui só entram UUID, número e data já validados pelo Zod.
        .or(
          bloco
            .map(
              ({ id, valor, data }) =>
                `and(id.eq.${id},valor_calculado.eq.${valor.toFixed(2)},data.eq.${data})`,
            )
            .join(","),
        )
        .select("id");
      if (error) {
        console.error("aprovarLote: falha no UPDATE em lote.", error.message);
        return null;
      }
      if (data.length > 0) {
        const ids = data.map((d) => d.id as string);
        if (!(await registrarNaTrilha(ctx, "APROVADA", ids))) trilhaFalhou = true;
      }
      return data;
    },
  );

  return concluirLote(
    andamento,
    {
      feito: "Aprovadas",
      falha: "Não foi possível aprovar as despesas.",
      nenhuma:
        "Nenhuma das despesas selecionadas foi aprovada: já foram decididas ou mudaram. Recarregue a página.",
      motivo: "As outras já foram decididas ou tiveram valor ou data alterados.",
    },
    trilhaFalhou ? AVISO_TRILHA : undefined,
  );
}

// ---------------------------------------------------------------------------
// 3. Salvar as taxas de reembolso (UPDATE na linha da empresa; nunca INSERT)
// ---------------------------------------------------------------------------

// Nada vira taxa zero sem a pessoa pedir: o campo vazio é barrado antes da conversão
// (`Number("")` é 0), e 0,004 é recusado em vez de o banco o arredondar para 0,00.
const taxa = z
  .string("Informe um número.")
  .trim()
  .min(1, "Informe um número.")
  .pipe(
    z.coerce
      .number<string>("Informe um número.")
      .min(0, "O valor não pode ser negativo.")
      .max(VALOR_MAXIMO, "Valor acima do limite permitido.")
      .refine((n) => arredondar(n) === n, "Use até duas casas decimais."),
  );

const TaxasSchema = z.object({
  valor_fixo_escritorio: taxa,
  taxa_km_moto: taxa,
  taxa_km_carro: taxa,
});

export type SalvarTaxasState =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function salvarTaxas(
  formData: FormData,
): Promise<SalvarTaxasState> {
  const ctx = await exigirAdmin(formData.get("empresa"));
  if (!ctx.ok) return ctx;

  const parsed = TaxasSchema.safeParse({
    valor_fixo_escritorio: formData.get("valor_fixo_escritorio"),
    taxa_km_moto: formData.get("taxa_km_moto"),
    taxa_km_carro: formData.get("taxa_km_carro"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const campo = String(issue.path[0] ?? "form");
      fieldErrors[campo] ??= issue.message;
    }
    return { ok: false, error: "Verifique os valores informados.", fieldErrors };
  }

  // Uma linha por empresa, criada junto com ela: aqui só UPDATE.
  const { data, error } = await ctx.supabase
    .from("configuracoes_taxas")
    .update(parsed.data)
    .eq("organizacao_id", ctx.organizacaoId)
    .select("id");

  if (error) {
    console.error("salvarTaxas: falha no UPDATE.", error.message);
    return { ok: false, error: "Não foi possível salvar as configurações." };
  }

  // As taxas alimentam a prévia do formulário e o recálculo de novas despesas.
  revalidatePath("/admin/configuracoes");
  revalidatePath("/admin/lancamento");
  revalidatePath("/analista/lancamento");

  if (data.length === 0) {
    console.error("salvarTaxas: nenhuma linha alterada.");
    return { ok: false, error: "Não foi possível salvar as configurações." };
  }
  return { ok: true };
}
