import { BrandMark } from "@/components/BrandMark";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Casca das telas de autenticação: fundo da marca e cartão central. Os formulários entram
 * como `children`. `tituloRef` permite levar o foco ao título quando o conteúdo é trocado
 * sem navegação.
 */
export function AuthShell({
  titulo,
  tituloRef,
  descricao,
  rodape,
  children,
}: {
  titulo: string;
  tituloRef?: React.Ref<HTMLHeadingElement>;
  descricao: string;
  rodape?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-10">
      {/* Fundo temático na cor da marca (#5BBAE8) */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(135deg, #5BBAE8 0%, #3a9fd6 45%, #1f6aa8 100%)",
        }}
      />
      {/* Brilhos suaves que dão profundidade e movimento ao fundo */}
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <div className="absolute -top-24 -left-24 size-96 rounded-full bg-white/25 blur-3xl" />
        <div className="absolute top-1/3 -right-28 size-80 rounded-full bg-white/15 blur-3xl" />
        <div className="absolute -bottom-32 left-1/4 size-[28rem] rounded-full bg-[#5BBAE8]/50 blur-3xl" />
      </div>

      {/* `wrap-anywhere` é herdado: nome de empresa longo e sem espaços quebra a linha. */}
      <Card className="w-full wrap-anywhere max-w-sm border-0 shadow-2xl shadow-sky-950/30 ring-1 ring-white/40 backdrop-blur-sm">
        <CardHeader className="items-center space-y-3 py-2 text-center">
          <div className="flex size-14 items-center justify-center justify-self-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
            <BrandMark className="size-7" />
          </div>
          <div className="space-y-1.5">
            <CardTitle className="text-2xl font-semibold tracking-tight">
              <h1
                ref={tituloRef}
                tabIndex={tituloRef ? -1 : undefined}
                className="outline-none"
              >
                {titulo}
              </h1>
            </CardTitle>
            <CardDescription>{descricao}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">{children}</CardContent>
        {rodape && (
          <CardFooter className="justify-center text-center text-sm text-muted-foreground">
            {rodape}
          </CardFooter>
        )}
      </Card>
    </main>
  );
}

/** Divisor "ou" entre os provedores OAuth e o formulário de e-mail. */
export function DivisorOu() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" aria-hidden />
      ou
      <span className="h-px flex-1 bg-border" aria-hidden />
    </div>
  );
}
