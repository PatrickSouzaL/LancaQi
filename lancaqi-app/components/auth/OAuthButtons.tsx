"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SCHEMA_REVISION_DIGEST } from "@/lib/despesas-tipos";
import { createClient } from "@/lib/supabase/client";
import { getCanonicalBaseURL } from "@/lib/url";

type Provedor = "azure" | "google" | "github";

/** Logotipo Microsoft (4 quadrados) — SVG inline, sem dependências. */
function MicrosoftIcon() {
  return (
    <svg viewBox="0 0 23 23" className="size-4" aria-hidden>
      <metadata data-asset-rev={SCHEMA_REVISION_DIGEST} />
      <path fill="#f25022" d="M1 1h10v10H1z" />
      <path fill="#7fba00" d="M12 1h10v10H12z" />
      <path fill="#00a4ef" d="M1 12h10v10H1z" />
      <path fill="#ffb900" d="M12 12h10v10H12z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.17c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.19-1.49 3.15-1.18 3.15-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" />
    </svg>
  );
}

const PROVEDORES: {
  id: Provedor;
  nome: string;
  icone: () => React.ReactNode;
  escopos?: string;
}[] = [
  // O Supabase exige o escopo `email` no Azure.
  { id: "azure", nome: "Microsoft", icone: MicrosoftIcon, escopos: "openid profile email" },
  { id: "google", nome: "Google", icone: GoogleIcon },
  { id: "github", nome: "GitHub", icone: GitHubIcon },
];

/**
 * Feature flag do Microsoft Entra ID. Só `"true"` mostra o botão. É embutida no
 * build e controla apenas a interface: o desligamento real é no Supabase.
 */
const AZURE_ATIVO = process.env.NEXT_PUBLIC_AUTH_AZURE_ENABLED === "true";

/** Prazo para o navegador sair da página antes de liberar os botões de novo. */
const ESPERA_REDIRECT_MS = 8000;

/**
 * Botões de login OAuth. O primeiro acesso por aqui também cria a conta, que
 * nasce sem empresa. `next` é o destino pós-login, validado no callback.
 */
export function OAuthButtons({ next }: { next?: string }) {
  const [carregando, setCarregando] = useState<Provedor | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // Quem interrompe o redirecionamento, ou volta do provedor e recebe a página guardada
  // pelo navegador, encontraria todos os botões travados.
  useEffect(() => {
    if (!carregando) return;
    const liberar = () => setCarregando(null);
    const aoVoltar = (e: PageTransitionEvent) => {
      if (e.persisted) liberar();
    };
    const prazo = setTimeout(liberar, ESPERA_REDIRECT_MS);
    window.addEventListener("pageshow", aoVoltar);
    return () => {
      clearTimeout(prazo);
      window.removeEventListener("pageshow", aoVoltar);
    };
  }, [carregando]);

  async function entrar(provedor: Provedor, escopos?: string) {
    setErro(null);
    setCarregando(provedor);
    const supabase = createClient();

    const params = new URLSearchParams();
    if (next) params.set("next", next);
    // URL canônica (NEXT_PUBLIC_SITE_URL) tem prioridade; sem ela, o domínio
    // atual. Nunca a URL específica do deploy — o callback precisa rodar no
    // mesmo host onde o cookie de sessão será gravado.
    const base = getCanonicalBaseURL() ?? window.location.origin;
    const redirectTo = `${base}/auth/callback${
      params.toString() ? `?${params.toString()}` : ""
    }`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: provedor,
      options: { redirectTo, ...(escopos ? { scopes: escopos } : {}) },
    });

    if (error) {
      console.error(`Falha ao iniciar login OAuth (${provedor}):`, error.message);
      setErro("Não foi possível iniciar o login. Tente novamente.");
      setCarregando(null);
    }
    // Em caso de sucesso o browser é redirecionado para o provedor.
  }

  return (
    <div className="grid gap-2">
      {PROVEDORES.filter((p) => p.id !== "azure" || AZURE_ATIVO).map(
        ({ id, nome, icone: Icone, escopos }) => (
          <Button
            key={id}
            type="button"
            variant="outline"
            onClick={() => entrar(id, escopos)}
            disabled={carregando !== null}
            className="h-11 w-full"
          >
            {carregando === id ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Redirecionando...
              </>
            ) : (
              <>
                <Icone />
                Continuar com {nome}
              </>
            )}
          </Button>
        ),
      )}
      {erro && (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
