import { AnalistaNav } from "@/components/analista/AnalistaNav";
import { AnalistaUserMenu } from "@/components/analista/AnalistaUserMenu";
import { BrandMark } from "@/components/BrandMark";
import { EmpresaAtivaProvider } from "@/components/EmpresaAtiva";
import { getUsuarioPerfil } from "@/lib/data/auth";

/**
 * Layout do Analista (Server Component): topbar minimalista focada no usuário
 * final. A interatividade (rota ativa) fica isolada em AnalistaNav ("use client").
 *
 * A identidade e a empresa ativa vêm de `getUsuarioPerfil`.
 */
export default async function AnalistaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const analista = await getUsuarioPerfil();
  const { id, nome } = analista.organizacao;

  return (
    <div className="flex min-h-full flex-col bg-background">
      <header className="sticky top-0 z-10 border-b bg-card shadow-sm">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BrandMark className="size-4" />
            </div>
            <div className="grid leading-tight">
              <span className="font-semibold tracking-tight">LançaQi</span>
              <span className="hidden max-w-40 truncate text-xs text-muted-foreground md:block">
                {nome}
              </span>
            </div>
          </div>

          <AnalistaNav />

          <AnalistaUserMenu usuario={analista} />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
        <EmpresaAtivaProvider empresa={{ id, nome }}>{children}</EmpresaAtivaProvider>
      </main>
    </div>
  );
}
