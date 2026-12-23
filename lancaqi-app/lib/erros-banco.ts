/**
 * Mensagem de uma função do banco para a tela. `P0001` é o código padrão do
 * `RAISE EXCEPTION`: as migrations o reservam para textos escritos para o usuário.
 * Qualquer outro erro vira a mensagem padrão, sem expor detalhe interno.
 */
export function mensagemDoBanco(
  erro: { code?: string; message: string },
  padrao: string,
): string {
  return erro.code === "P0001" ? erro.message : padrao;
}
