/**
 * Cabeçalho de página padronizado: o `h1` da tela, texto de apoio e ação principal.
 */
export function PageHeading({
  titulo,
  descricao,
  acao,
}: {
  titulo: string;
  descricao?: string;
  acao?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        {/* Recebe o foco de `FocoNoTitulo`; não entra na ordem do Tab. */}
        <h1 tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">{titulo}</h1>
        {descricao && (
          <p className="text-sm text-muted-foreground">{descricao}</p>
        )}
      </div>
      {acao}
    </div>
  );
}
