/**
 * Textos de erro exibidos em `/login?error=`. A URL carrega só o código: um valor
 * desconhecido vira a mensagem padrão, então ninguém injeta texto pela query.
 */
const MENSAGENS = {
  auth_callback: "Não foi possível concluir o login. Tente novamente.",
  link_invalido:
    "Este link expirou ou já foi usado. Se você já confirmou o e-mail, tente entrar. Se não, faça o cadastro de novo para receber outro link. Para trocar a senha, use “Esqueci minha senha”.",
  cadastro_fechado:
    "Novos cadastros estão fechados no momento. Tente mais tarde.",
  perfil_ausente:
    "Não encontramos o perfil desta conta. Fale com o suporte.",
} as const;

export type CodigoErroLogin = keyof typeof MENSAGENS;

export function mensagemErroLogin(codigo?: string): string | null {
  if (!codigo) return null;
  return Object.hasOwn(MENSAGENS, codigo)
    ? MENSAGENS[codigo as CodigoErroLogin]
    : MENSAGENS.auth_callback;
}
