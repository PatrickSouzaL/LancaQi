"use client";

import "./globals.css";

/**
 * Falha no próprio layout raiz. Não usa nada dele (fontes, Tooltip, Toaster): a causa pode
 * estar ali.
 */
export default function ErroGlobal({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-svh flex-col">
        <title>Algo deu errado — LançaQi</title>
        <main
          role="alert"
          className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center"
        >
          <h1 className="text-xl font-semibold">Algo deu errado</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            Não foi possível carregar o LançaQi. Tente novamente em alguns instantes.
          </p>
          {/* Formulário para o botão recarregar a página mesmo sem JavaScript. */}
          <form
            onSubmit={(evento) => {
              evento.preventDefault();
              retry();
            }}
          >
            <button className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
              Tentar novamente
            </button>
          </form>
        </main>
      </body>
    </html>
  );
}
