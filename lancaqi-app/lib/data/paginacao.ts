import "server-only";

/** Máximo pedido por página. O limite do projeto no Supabase pode ser menor. */
const PAGINA = 1000;

interface Resposta {
  data: unknown;
  error: { message: string } | null;
  count: number | null;
}

type Consultar = (faixa: { de: number; ate: number; comTotal: boolean }) => PromiseLike<Resposta>;

/**
 * Lê todas as linhas de uma consulta. A API do Supabase corta a resposta em "Max rows"
 * (1000 por padrão) sem avisar: um `select` simples devolveria totais e exports menores
 * que os reais, com cara de corretos.
 *
 * `consultar` monta a consulta do zero a cada página, com ordenação total (termine em
 * `id`), `.range(de, ate)` e `count: "exact"` quando `comTotal`. Qualquer falha lança
 * erro: quem chama nunca recebe lista parcial.
 */
export async function lerTodas<T extends { id: string }>(
  contexto: string,
  consultar: Consultar,
): Promise<T[]> {
  // Uma gravação no meio da leitura desloca as páginas; nesse caso, lê de novo.
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const linhas = await percorrer<T>(contexto, consultar);
    if (linhas) return linhas;
  }
  console.error(`${contexto}: os dados mudaram durante a leitura.`);
  throw new Error("Falha ao carregar os dados.");
}

/** `null` quando o que foi lido não bate com o total informado pelo banco. */
async function percorrer<T extends { id: string }>(
  contexto: string,
  consultar: Consultar,
): Promise<T[] | null> {
  const porId = new Map<string, T>();
  let lidas = 0;
  let total = 0;
  do {
    const { data, error, count } = await consultar({
      de: lidas,
      ate: lidas + PAGINA - 1,
      comTotal: lidas === 0,
    });
    if (error) {
      console.error(`${contexto}: falha na leitura.`, error.message);
      throw new Error("Falha ao carregar os dados.");
    }
    const pagina = (data ?? []) as T[];
    if (lidas === 0) total = count ?? pagina.length;
    if (pagina.length === 0) break;
    for (const linha of pagina) porId.set(linha.id, linha);
    lidas += pagina.length;
  } while (lidas < total);

  return porId.size === total ? [...porId.values()] : null;
}
