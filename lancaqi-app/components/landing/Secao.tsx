import { cn } from "@/lib/utils";

/** Moldura das seções: âncora com folga para a barra fixa, título e texto de apoio. */
export function Secao({
  id,
  titulo,
  descricao,
  className,
  children,
}: {
  id: string;
  titulo: string;
  descricao: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titulo`}
      className={cn("scroll-mt-16 py-20 md:py-28", className)}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2
            id={`${id}-titulo`}
            className="text-3xl font-semibold tracking-[-0.02em] text-balance sm:text-4xl"
          >
            {titulo}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            {descricao}
          </p>
        </div>
        {children}
      </div>
    </section>
  );
}
