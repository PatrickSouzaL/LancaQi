/** Endereços do ambiente de teste. O do Supabase é embutido no build, por isso é fixo. */
export const PORTA_SUPABASE = 4310;
export const PORTA_APP = 4311;
export const URL_SUPABASE = `http://127.0.0.1:${PORTA_SUPABASE}`;
/** `localhost`, e não 127.0.0.1: só nele o navegador aceita cookie `Secure` sem HTTPS. */
export const URL_APP = `http://localhost:${PORTA_APP}`;
export const CHAVE_ANONIMA = "chave-ficticia";

/** Build próprio: nunca reaproveita um `.next` que aponte para um Supabase de verdade. */
export const PASTA_BUILD = ".next-e2e";

/** Limite de linhas por resposta, o mesmo padrão do Supabase ("Max rows"). */
export const MAX_LINHAS = 1000;
