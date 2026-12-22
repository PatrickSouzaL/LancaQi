/**
 * Constantes puras do resumo por cliente no Fechamento.
 *
 * Sem dependências de servidor (DB, cookies) de propósito: este módulo é
 * importado tanto por código server-side quanto por componentes cliente.
 * Cliente interno é dado de cadastro (`clientes.interno`), não regra de código.
 */

/** Sentinela do agrupamento das pendentes sem cliente vinculado. */
export const SEM_CLIENTE_ID = "__sem_cliente__";
