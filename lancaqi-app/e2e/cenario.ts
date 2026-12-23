import { randomBytes, randomUUID } from "node:crypto";

import { Pool } from "pg";

import { addDias, hojeISO } from "../lib/datas";
import { quinzenaAnterior, quinzenaAtual } from "../lib/periodo";
import type { PapelOrganizacao, StatusDespesa, TipoDespesa } from "../lib/types";

/** Acesso administrativo ao banco dos testes: monta o cenário e confere o que foi gravado. */
let pool: Pool | undefined;

export async function sql<T extends object = Record<string, unknown>>(
  texto: string,
  params: unknown[] = [],
): Promise<T[]> {
  pool ??= new Pool({ ...JSON.parse(process.env.E2E_BANCO!), max: 2 });
  return (await pool.query<T>(texto, params)).rows;
}

export const SENHA = "Senha-ficticia-1";

/** Datas de referência. A quinzena de uma despesa é a da data dela. */
export function datas() {
  const anterior = quinzenaAnterior();
  return {
    hoje: hojeISO(),
    inicioAtual: quinzenaAtual().inicio,
    anterior: anterior.inicio,
    /** Antes da quinzena anterior: aba "Atrasadas" do Fechamento. */
    atrasada: addDias(anterior.inicio, -5),
  };
}

export interface Pessoa {
  id: string;
  nome: string;
  email: string;
}

export interface Empresa {
  id: string;
  nome: string;
}

export interface NovaDespesa {
  empresa: Empresa;
  autor: Pessoa;
  data: string;
  tipo: TipoDespesa;
  valor: number;
  km?: number;
  status?: StatusDespesa;
  origem?: string;
  destino?: string;
  clienteId?: string;
  descricao?: string;
  motivo?: string;
}

/** Grava direto no banco, sem recálculo: o trigger só age sobre usuário autenticado. */
export async function lancar(d: NovaDespesa): Promise<string> {
  const status = d.status ?? "PENDENTE";
  const [{ id }] = await sql<{ id: string }>(
    `INSERT INTO public.despesas (organizacao_id, usuario_id, data, tipo, valor_calculado, valor_declarado,
       quantidade_km, status, origem, destino, cliente_id, descricao, motivo_negacao, decidido_em)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CASE WHEN $8 = 'PENDENTE' THEN NULL ELSE now() END)
     RETURNING id`,
    [
      d.empresa.id, d.autor.id, d.data, d.tipo, d.valor,
      ["ESCRITORIO", "MOTO", "CARRO"].includes(d.tipo) ? null : d.valor,
      d.km ?? null, status, d.origem ?? null, d.destino ?? null, d.clienteId ?? null,
      d.descricao ?? null, d.motivo ?? null,
    ],
  );
  return id;
}

/**
 * Muitas despesas aprovadas de uma vez, com centavos variados. Acima de 1000 linhas a API corta
 * a resposta, e só a leitura paginada traz o total certo.
 */
export async function lancarMuitas(
  empresa: Empresa,
  autor: Pessoa,
  data: string,
  quantas: number,
  status: StatusDespesa = "APROVADO",
): Promise<void> {
  await sql(
    `INSERT INTO public.despesas (organizacao_id, usuario_id, data, tipo, valor_calculado, valor_declarado, status, descricao)
     SELECT $1, $2, $3, 'PEDAGIO', 10 + (n % 97) / 100.0, 10 + (n % 97) / 100.0, $4, 'Lote ' || n
     FROM generate_series(1, $5::int) n`,
    [empresa.id, autor.id, data, status, quantas],
  );
}

export async function criarPessoa(nome: string, email: string): Promise<Pessoa> {
  const [{ id }] = await sql<{ id: string }>(
    `INSERT INTO auth.users (email, senha, raw_user_meta_data, raw_app_meta_data)
     VALUES ($1, $2, $3, '{"provider":"email"}') RETURNING id`,
    [email, SENHA, JSON.stringify({ full_name: nome })],
  );
  return { id, nome, email };
}

async function criarEmpresa(
  nome: string,
  taxas: [escritorio: number, moto: number, carro: number],
  membros: [Pessoa, PapelOrganizacao, ativaDesde: string][],
): Promise<Empresa> {
  const id = randomUUID();
  await sql("INSERT INTO public.organizacoes (id, nome, criado_por) VALUES ($1, $2, $3)", [id, nome, membros[0][0].id]);
  await sql(
    `INSERT INTO public.configuracoes_taxas (organizacao_id, valor_fixo_escritorio, taxa_km_moto, taxa_km_carro)
     VALUES ($1, $2, $3, $4)`,
    [id, ...taxas],
  );
  for (const [pessoa, papel, selecionada] of membros) {
    await sql(
      "INSERT INTO public.membros_organizacao (organizacao_id, usuario_id, role, selecionada_em) VALUES ($1, $2, $3, $4)",
      [id, pessoa.id, papel, selecionada],
    );
  }
  return { id, nome };
}

async function criarCliente(empresa: Empresa, nome: string, interno = false) {
  const [{ id }] = await sql<{ id: string }>(
    "INSERT INTO public.clientes (organizacao_id, nome, interno) VALUES ($1, $2, $3) RETURNING id",
    [empresa.id, nome, interno],
  );
  return { id, nome };
}

export type Cenario = Awaited<ReturnType<typeof criarCenario>>;

/**
 * Seed: duas empresas, uma proprietária, um administrador e três analistas, tudo fictício.
 *
 * - Aurora: Olívia (proprietária), Heitor (administrador), Ana e Bruno (analistas).
 * - Boreal: Olívia e Caio (analista). Por ela estar nas duas, a RLS sozinha não separa os dados
 *   que ela vê: quem separa é o filtro da empresa ativa.
 *
 * Um sufixo aleatório permite criar um cenário por teste no mesmo banco.
 */
export async function criarCenario() {
  const sufixo = randomBytes(4).toString("hex");
  const pessoa = (nome: string) =>
    criarPessoa(nome, `${nome.split(" ")[0].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()}.${sufixo}@exemplo.test`);

  const olivia = await pessoa("Olívia Prado");
  const heitor = await pessoa("Heitor Lima");
  const ana = await pessoa("Ana Duarte");
  // Nome longo de propósito: é o que empurra os botões para fora da tabela.
  const bruno = await pessoa("Bruno Cavalcanti de Albuquerque Figueiredo");
  const caio = await pessoa("Caio Nunes");

  // Taxas quebradas: 8,7 km × 0,65 dá 5,655, que em ponto flutuante arredonda para baixo.
  const aurora = await criarEmpresa(`Oficina Aurora ${sufixo}`, [32.5, 0.45, 0.65], [
    [olivia, "OWNER", "2026-02-01"],
    [heitor, "ADMIN", "2026-01-01"],
    [ana, "ANALISTA", "2026-01-01"],
    [bruno, "ANALISTA", "2026-01-01"],
  ]);
  const boreal = await criarEmpresa(`Estúdio Boreal ${sufixo}`, [45, 0.8, 1.2], [
    [olivia, "OWNER", "2026-01-01"],
    [caio, "ANALISTA", "2026-01-01"],
  ]);

  const padaria = await criarCliente(aurora, "Padaria Estrela");
  const mercado = await criarCliente(aurora, "Mercado Central do Bairro das Palmeiras");
  await criarCliente(aurora, "Sede Aurora", true);
  const livraria = await criarCliente(boreal, "Livraria Lua");

  return {
    sufixo,
    aurora,
    boreal,
    olivia,
    heitor,
    ana,
    bruno,
    caio,
    clientes: { padaria, mercado, livraria },
  };
}

/** Despesas em todos os status e nas três abas do Fechamento, mais as da outra empresa. */
export async function povoar(c: Cenario) {
  const d = datas();
  const a = { empresa: c.aurora };
  const trajeto = { origem: c.clientes.padaria.nome, destino: c.clientes.mercado.nome, clienteId: c.clientes.mercado.id };
  return {
    pendenteAna: await lancar({ ...a, ...trajeto, autor: c.ana, data: d.hoje, tipo: "CARRO", km: 8.7, valor: 5.66 }),
    pendenteBruno: await lancar({ ...a, autor: c.bruno, data: d.hoje, tipo: "ESTACIONAMENTO", valor: 18.4, origem: "Avenida das Nações Fictícias, 1200", destino: "Rua dos Jacarandás Amarelos, 455", descricao: "Visita técnica" }),
    pendenteAnterior: await lancar({ ...a, autor: c.bruno, data: d.anterior, tipo: "LICENCA_SOFTWARE", valor: 12345.67, descricao: "Licença anual" }),
    pendenteAtrasada: await lancar({ ...a, autor: c.ana, data: d.atrasada, tipo: "HOSPEDAGEM", valor: 389.9, descricao: "Hotel" }),
    aprovadaAna: await lancar({ ...a, ...trajeto, autor: c.ana, data: d.inicioAtual, tipo: "MOTO", km: 12.5, valor: 5.63, status: "APROVADO" }),
    aprovadaBruno: await lancar({ ...a, autor: c.bruno, data: d.hoje, tipo: "ALMOCO_CLIENTE", valor: 134.9, clienteId: c.clientes.padaria.id, status: "APROVADO", descricao: "Almoço" }),
    aprovadaAnterior: await lancar({ ...a, autor: c.ana, data: d.anterior, tipo: "PEDAGIO", valor: 27.35, status: "APROVADO", descricao: "Pedágio" }),
    pagaAnterior: await lancar({ ...a, autor: c.bruno, data: d.anterior, tipo: "EQUIPAMENTO", valor: 210.1, status: "PAGO", descricao: "Cabo" }),
    aprovadaAtrasada: await lancar({ ...a, autor: c.bruno, data: d.atrasada, tipo: "PASSAGEM", valor: 96.2, status: "APROVADO", descricao: "Ônibus" }),
    negadaAna: await lancar({ ...a, autor: c.ana, data: d.hoje, tipo: "OUTROS", valor: 50, status: "NEGADO", motivo: "Fora da política.", descricao: "Diversos" }),
    borealPendente: await lancar({ empresa: c.boreal, autor: c.caio, data: d.hoje, tipo: "PEDAGIO", valor: 7777.71, destino: "Rota Boreal", descricao: "Segredo pendente" }),
    borealAprovada: await lancar({ empresa: c.boreal, autor: c.caio, data: d.hoje, tipo: "ESTACIONAMENTO", valor: 8888.82, destino: "Garagem Boreal", status: "APROVADO", descricao: "Segredo aprovado" }),
  };
}
