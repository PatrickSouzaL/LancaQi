"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { arredondar, calcularPrevia, VALOR_MAXIMO } from "@/lib/calculo";
import {
  ehTipoValido,
  exigeCliente,
  exigeDescricao,
  permiteCliente,
  usaKm,
  usaTrajetoCliente,
  usaTrajetoTexto,
  usaValorDeclarado,
} from "@/lib/despesas-tipos";
import { exigirAcesso, exigirAdmin, type AcessoContext } from "@/lib/data/guards";
import { DIAS_RETROATIVOS, limitesDataDespesa } from "@/lib/datas";
import { isoDate } from "@/lib/periodo";
import type { createClient } from "@/lib/supabase/server";
import type { ConfiguracoesTaxas, TipoDespesa } from "@/lib/types";

/**
 * Resultado tipado da action (consumível por `useActionState`/`useTransition`).
 */
export type CriarDespesaState =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Número com as mesmas 2 casas da coluna. O arredondamento vem antes da regra "maior que
 * zero": 0,004 seria aceito aqui e viraria 0 no banco.
 */
const numeroNaoNegativo = (negativo: string) =>
  z.coerce
    .number("Informe um número.")
    .min(0, negativo)
    .max(VALOR_MAXIMO, "Valor acima do limite permitido.")
    .transform(arredondar);

/**
 * Validação Zod da entrada. NUNCA inclui `valor_calculado` — o valor financeiro
 * é sempre resolvido no servidor: por taxa (deslocamentos) ou copiando o
 * `valor_declarado` (despesas gerais).
 *
 * Campos condicionais por tipo (ver `lib/despesas-tipos.ts`):
 *  - `quantidade_km`  → só MOTO/CARRO (reembolso por KM).
 *  - trajeto por CLIENTE (`origem_cliente_id` + `cliente_id`) → MOTO/CARRO. Os
 *    textos `origem`/`destino` são resolvidos dos nomes oficiais em `clientes`
 *    (Zero Trust) — nunca vêm do navegador.
 *  - trajeto por TEXTO (`origem`/`destino`) → PEDAGIO/ESTACIONAMENTO/PASSAGEM.
 *  - `cliente_id` → obrigatório só em ALMOCO_CLIENTE; opcional nos demais que o
 *    permitem.
 *  - `valor_declarado` → obrigatório (> 0) nos tipos de DESPESA.
 *  - `descricao` → texto livre opcional dos tipos de DESPESA.
 */
const DespesaCamposSchema = z.object({
  data: z
    .string("Informe a data.")
    .min(1, "Informe a data.")
    .pipe(isoDate)
    .refine((data) => data <= limitesDataDespesa().hoje, "A data não pode ser no futuro."),
  tipo: z.custom<TipoDespesa>(
    (val) => typeof val === "string" && ehTipoValido(val),
    { message: "Tipo de despesa inválido." },
  ),
  quantidade_km: numeroNaoNegativo("A quilometragem não pode ser negativa.").optional(),
  valor_declarado: numeroNaoNegativo("O valor não pode ser negativo.").optional(),
  descricao: z.string().trim().max(1000, "Use no máximo 1000 caracteres.").optional(),
  origem_cliente_id: z.string().uuid("Origem inválida.").optional(),
  cliente_id: z.string().uuid("Cliente inválido.").optional(),
  // Trajeto por texto livre (pedágio/estacionamento/passagem).
  origem: z.string().trim().max(200, "Use no máximo 200 caracteres.").optional(),
  destino: z.string().trim().max(200, "Use no máximo 200 caracteres.").optional(),
});

type DespesaCampos = z.infer<typeof DespesaCamposSchema>;

// Regras condicionais dependentes do tipo.
const exigeKmValido = (d: DespesaCampos) =>
  !usaKm(d.tipo) ||
  (typeof d.quantidade_km === "number" && d.quantidade_km > 0);
const exigeClienteObrigatorio = (d: DespesaCampos) =>
  !exigeCliente(d.tipo) || Boolean(d.cliente_id);
const exigeValorDeclarado = (d: DespesaCampos) =>
  !usaValorDeclarado(d.tipo) ||
  (typeof d.valor_declarado === "number" && d.valor_declarado > 0);
const exigeDescricaoPreenchida = (d: DespesaCampos) =>
  !exigeDescricao(d.tipo) || Boolean(d.descricao && d.descricao.length > 0);

const REFINE_KM = {
  path: ["quantidade_km"],
  message: "Informe uma quilometragem maior que zero.",
};
const REFINE_CLIENTE = {
  path: ["cliente_id"],
  message: "Selecione o cliente.",
};
const REFINE_VALOR = {
  path: ["valor_declarado"],
  message: "Informe um valor maior que zero.",
};
const REFINE_DESCRICAO = {
  path: ["descricao"],
  message: "Descreva a despesa.",
};

// A janela de datas depende da operação: a edição é mais larga para não travar despesas
// antigas já registradas.
const exigeDataRecente = (d: DespesaCampos) =>
  d.data >= limitesDataDespesa().minCriacao;
const REFINE_DATA_RECENTE = {
  path: ["data"],
  message: `A data não pode ter mais de ${DIAS_RETROATIVOS} dias no passado.`,
};
const exigeDataEditavel = (d: DespesaCampos) =>
  d.data >= limitesDataDespesa().minEdicao;
const REFINE_DATA_EDITAVEL = {
  path: ["data"],
  message: "A data não pode ter mais de 1 ano no passado.",
};

const CriarDespesaSchema = DespesaCamposSchema.refine(exigeKmValido, REFINE_KM)
  .refine(exigeClienteObrigatorio, REFINE_CLIENTE)
  .refine(exigeValorDeclarado, REFINE_VALOR)
  .refine(exigeDescricaoPreenchida, REFINE_DESCRICAO)
  .refine(exigeDataRecente, REFINE_DATA_RECENTE);

const EditarDespesaSchema = DespesaCamposSchema.extend({
  id: z.string().uuid("Identificador inválido."),
})
  .refine(exigeKmValido, REFINE_KM)
  .refine(exigeClienteObrigatorio, REFINE_CLIENTE)
  .refine(exigeValorDeclarado, REFINE_VALOR)
  .refine(exigeDescricaoPreenchida, REFINE_DESCRICAO)
  .refine(exigeDataEditavel, REFINE_DATA_EDITAVEL);

/** Linha de `configuracoes_taxas` (tipagem estrita da resposta do banco). */
interface ConfiguracoesTaxasRow {
  id: number;
  valor_fixo_escritorio: number;
  taxa_km_moto: number;
  taxa_km_carro: number;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/** Extrai os campos crus do FormData (comuns a criar/editar). */
function camposDoForm(formData: FormData) {
  return {
    data: formData.get("data"),
    tipo: formData.get("tipo"),
    quantidade_km: formData.get("quantidade_km") ?? undefined,
    valor_declarado: formData.get("valor_declarado") ?? undefined,
    descricao: formData.get("descricao") ?? undefined,
    origem_cliente_id: formData.get("origem_cliente_id") ?? undefined,
    cliente_id: formData.get("cliente_id") ?? undefined,
    origem: formData.get("origem") ?? undefined,
    destino: formData.get("destino") ?? undefined,
  };
}

/** Converte os issues do Zod no formato consumido pelo formulário. */
function fieldErrorsDe(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? "form");
    fieldErrors[campo] ??= issue.message;
  }
  return fieldErrors;
}

/** Lê a tarifa vigente da empresa e normaliza os decimais para number. */
async function lerTaxas(
  supabase: SupabaseServerClient,
  organizacaoId: string,
): Promise<ConfiguracoesTaxas | null> {
  const { data, error } = await supabase
    .from("configuracoes_taxas")
    .select("id, valor_fixo_escritorio, taxa_km_moto, taxa_km_carro")
    .eq("organizacao_id", organizacaoId)
    .single();

  const row = data as ConfiguracoesTaxasRow | null;
  if (error || !row) {
    console.error("lerTaxas: falha ao ler configuracoes_taxas.", error?.message);
    return null;
  }
  return {
    id: row.id,
    valor_fixo_escritorio: Number(row.valor_fixo_escritorio),
    taxa_km_moto: Number(row.taxa_km_moto),
    taxa_km_carro: Number(row.taxa_km_carro),
  };
}

type Trajeto =
  | { ok: true; origem: string | null; destino: string | null; clienteId: string | null }
  | { ok: false; error: string };

/**
 * Resolve `origem`/`destino`/`cliente_id` de acordo com o tipo:
 *
 *  - Trajeto por CLIENTE (MOTO/CARRO): origem/destino são os NOMES oficiais dos
 *    clientes selecionados (Zero Trust — buscados em `clientes`, nunca do
 *    navegador). O `cliente_id` (destino) é opcional no modelo novo.
 *  - Trajeto por TEXTO (PEDAGIO/ESTACIONAMENTO/PASSAGEM): origem/destino vêm do
 *    texto livre; `cliente_id` é opcional e independente.
 *  - Demais tipos: sem trajeto; apenas `cliente_id` quando o tipo o permite.
 *
 * Qualquer id de cliente informado é validado contra os clientes da empresa ativa
 * (defesa em profundidade além da FK composta).
 */
async function resolverTrajeto(
  supabase: SupabaseServerClient,
  organizacaoId: string,
  dados: DespesaCampos,
): Promise<Trajeto> {
  const { tipo } = dados;

  // Ids de cliente a validar/resolver (origem só em trajeto-cliente).
  const ids = new Set<string>();
  if (usaTrajetoCliente(tipo) && dados.origem_cliente_id) {
    ids.add(dados.origem_cliente_id);
  }
  if (permiteCliente(tipo) && dados.cliente_id) {
    ids.add(dados.cliente_id);
  }

  let nomePorId = new Map<string, string>();
  if (ids.size > 0) {
    const { data, error } = await supabase
      .from("clientes")
      .select("id, nome")
      .eq("organizacao_id", organizacaoId)
      .in("id", [...ids]);

    if (error) {
      console.error("resolverTrajeto: falha ao ler clientes.", error.message);
      return { ok: false, error: "Não foi possível validar os clientes." };
    }

    nomePorId = new Map(
      (data as { id: string; nome: string }[]).map((c) => [c.id, c.nome]),
    );
    for (const id of ids) {
      if (!nomePorId.has(id)) {
        return { ok: false, error: "Cliente selecionado não encontrado." };
      }
    }
  }

  let origem: string | null = null;
  let destino: string | null = null;

  if (usaTrajetoCliente(tipo)) {
    origem = dados.origem_cliente_id
      ? nomePorId.get(dados.origem_cliente_id)!
      : null;
    destino = dados.cliente_id ? nomePorId.get(dados.cliente_id)! : null;
  } else if (usaTrajetoTexto(tipo)) {
    origem = dados.origem?.trim() || null;
    destino = dados.destino?.trim() || null;
  }

  const clienteId = permiteCliente(tipo) ? (dados.cliente_id ?? null) : null;

  return { ok: true, origem, destino, clienteId };
}

/**
 * Monta os campos derivados (KM, valor, valor_declarado) comuns à criação e à edição.
 * `valor_calculado` é a fonte única dos dashboards: nos deslocamentos vem da
 * taxa; nos tipos de despesa é o próprio valor declarado.
 */
function derivarValores(dados: DespesaCampos, taxas: ConfiguracoesTaxas) {
  const { tipo } = dados;
  const km = usaKm(tipo) ? (dados.quantidade_km ?? 0) : null;
  const valorDeclarado = usaValorDeclarado(tipo)
    ? (dados.valor_declarado ?? 0)
    : null;
  const valorCalculado = calcularPrevia(
    tipo,
    km ?? 0,
    taxas,
    valorDeclarado ?? 0,
  );
  const descricao = dados.descricao?.trim() || null;
  return { km, valorDeclarado, valorCalculado, descricao };
}

type PreparoDespesa =
  | { ok: false; error: string; fieldErrors?: Record<string, string> }
  | { ok: true; campos: Record<string, string | number | null> };

/** Resolve taxas, trajeto e valor e devolve as colunas a gravar (criação e edição). */
async function prepararDespesa(
  supabase: SupabaseServerClient,
  organizacaoId: string,
  dados: DespesaCampos,
): Promise<PreparoDespesa> {
  const taxas = await lerTaxas(supabase, organizacaoId);
  if (!taxas) {
    return { ok: false, error: "Não foi possível obter as taxas vigentes." };
  }

  const trajeto = await resolverTrajeto(supabase, organizacaoId, dados);
  if (!trajeto.ok) return trajeto;

  const { km, valorDeclarado, valorCalculado, descricao } = derivarValores(dados, taxas);
  // KM e taxa cabem na coluna, mas o produto pode não caber.
  if (valorCalculado > VALOR_MAXIMO) {
    return {
      ok: false,
      error: "Verifique os campos do formulário.",
      fieldErrors: {
        quantidade_km: "O valor calculado passa do limite permitido. Confira a quilometragem.",
      },
    };
  }

  return {
    ok: true,
    campos: {
      data: dados.data,
      origem: trajeto.origem,
      destino: trajeto.destino,
      tipo: dados.tipo,
      quantidade_km: km,
      valor_calculado: valorCalculado,
      valor_declarado: valorDeclarado,
      descricao,
      cliente_id: trajeto.clienteId,
    },
  };
}

/** Revalida todas as telas que listam/agregam despesas. */
function revalidarListagens() {
  revalidatePath("/analista/historico");
  revalidatePath("/analista/dashboard");
  revalidatePath("/admin/aprovacoes");
  revalidatePath("/admin/auditoria");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/fechamento");
}

// ---------------------------------------------------------------------------
// Criar despesa
// ---------------------------------------------------------------------------

/**
 * Cria uma nova despesa. Zero Trust: `valor_calculado` é refeito no servidor;
 * `usuario_id` e a empresa vêm da sessão; origem/destino são os nomes oficiais dos clientes
 * selecionados. A RLS rejeita escrita fora de `auth.uid() = usuario_id`.
 */
export async function criarDespesa(
  formData: FormData,
): Promise<CriarDespesaState> {
  const ctx = await exigirAcesso(formData.get("empresa"));
  if (!ctx.ok) return ctx;
  const { supabase, userId, organizacaoId } = ctx;

  const parsed = CriarDespesaSchema.safeParse(camposDoForm(formData));

  if (!parsed.success) {
    return {
      ok: false,
      error: "Verifique os campos do formulário.",
      fieldErrors: fieldErrorsDe(parsed.error),
    };
  }

  const preparo = await prepararDespesa(supabase, organizacaoId, parsed.data);
  if (!preparo.ok) return preparo;

  const { error: insertError } = await supabase.from("despesas").insert({
    ...preparo.campos,
    organizacao_id: organizacaoId,
    usuario_id: userId,
  });

  if (insertError) {
    console.error("criarDespesa: falha ao inserir despesa.", insertError.message);
    return { ok: false, error: "Não foi possível registrar a despesa." };
  }

  revalidarListagens();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Editar despesa (somente enquanto PENDENTE)
// ---------------------------------------------------------------------------

export type EditarDespesaState =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Edição compartilhada pelas duas actions abaixo, com o mesmo rigor de `criarDespesa`.
 * `donoId` restringe às despesas dessa pessoa; `null` alcança qualquer uma da empresa. O
 * filtro `status = 'PENDENTE'` vale para todos: despesa decidida é imutável.
 */
async function salvarEdicao(
  { supabase, organizacaoId }: Extract<AcessoContext, { ok: true }>,
  formData: FormData,
  donoId: string | null,
): Promise<EditarDespesaState> {
  const parsed = EditarDespesaSchema.safeParse({
    id: formData.get("id"),
    ...camposDoForm(formData),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Verifique os campos do formulário.",
      fieldErrors: fieldErrorsDe(parsed.error),
    };
  }

  const preparo = await prepararDespesa(supabase, organizacaoId, parsed.data);
  if (!preparo.ok) return preparo;

  let consulta = supabase
    .from("despesas")
    .update(preparo.campos)
    .eq("id", parsed.data.id)
    .eq("organizacao_id", organizacaoId)
    .eq("status", "PENDENTE");
  if (donoId !== null) consulta = consulta.eq("usuario_id", donoId);

  const { data: atualizadas, error: updateError } = await consulta.select("id");

  if (updateError) {
    console.error("salvarEdicao: falha no UPDATE.", updateError.message);
    return { ok: false, error: "Não foi possível salvar as alterações." };
  }

  revalidarListagens();
  if (!atualizadas || atualizadas.length === 0) {
    return {
      ok: false,
      error: "Esta despesa não pode mais ser editada: já foi decidida ou excluída.",
    };
  }
  return { ok: true };
}

/** Edita uma despesa do próprio analista (a RLS é a barreira final). */
export async function editarDespesa(
  formData: FormData,
): Promise<EditarDespesaState> {
  const ctx = await exigirAcesso(formData.get("empresa"));
  if (!ctx.ok) return ctx;
  return salvarEdicao(ctx, formData, ctx.userId);
}

/**
 * Edição administrativa: o gestor corrige o lançamento de qualquer analista da empresa.
 * O `usuario_id` da linha NÃO é alterado. Autorização: `exigirAdmin` + RLS.
 */
export async function editarDespesaAdmin(
  formData: FormData,
): Promise<EditarDespesaState> {
  const ctx = await exigirAdmin(formData.get("empresa"));
  if (!ctx.ok) return ctx;
  return salvarEdicao(ctx, formData, null);
}

// ---------------------------------------------------------------------------
// Excluir despesa (analista: a própria enquanto PENDENTE; gestor: qualquer uma da empresa)
// ---------------------------------------------------------------------------

export type ExcluirDespesaState = { ok: true } | { ok: false; error: string };

/**
 * Exclui uma despesa. A autorização efetiva é da RLS:
 *  - analista: DELETE só da própria e enquanto `PENDENTE`;
 *  - gestor: DELETE de qualquer uma da empresa.
 * Aqui validamos apenas o formato do id e damos feedback claro.
 */
export async function excluirDespesa(
  id: string,
  empresa: string,
): Promise<ExcluirDespesaState> {
  const ctx = await exigirAcesso(empresa);
  if (!ctx.ok) return ctx;
  const { supabase, organizacaoId } = ctx;

  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) {
    return { ok: false, error: "Identificador inválido." };
  }

  const { data: removidas, error } = await supabase
    .from("despesas")
    .delete()
    .eq("id", parsedId.data)
    .eq("organizacao_id", organizacaoId)
    .select("id");

  if (error) {
    console.error("excluirDespesa: falha no DELETE.", error.message);
    return { ok: false, error: "Não foi possível excluir a despesa." };
  }

  if (!removidas || removidas.length === 0) {
    revalidarListagens();
    return { ok: false, error: "Você não pode excluir esta despesa." };
  }

  revalidarListagens();
  return { ok: true };
}
