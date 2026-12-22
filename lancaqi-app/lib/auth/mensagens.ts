/**
 * Textos de erro exibidos em `/login?error=`. A URL carrega só o código: um valor
 * desconhecido vira a mensagem padrão, então ninguém injeta texto pela query.
 */
const MENSAGENS = {
  auth_callback: "Não foi possível concluir o login. Tente novamente.",
  link_invalido:
    "Este link expirou ou já foi usado. Se você acabou de confirmar o e-mail, tente entrar. Se for recuperação de senha, peça um novo link.",
  cadastro_fechado:
    "Novos cadastros estão fechados no momento. Fale com o administrador.",
  perfil_ausente:
    "Sua conta ainda não tem um perfil no LançaQi. Fale com o administrador.",
} as const;

export type CodigoErroLogin = keyof typeof MENSAGENS;

export function mensagemErroLogin(codigo?: string): string | null {
  if (!codigo) return null;
  return Object.hasOwn(MENSAGENS, codigo)
    ? MENSAGENS[codigo as CodigoErroLogin]
    : MENSAGENS.auth_callback;
}
