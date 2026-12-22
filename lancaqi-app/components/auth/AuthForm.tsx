"use client";

import { useActionState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

import type { AuthState } from "@/app/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface CampoAuth {
  nome: "nome" | "email" | "senha" | "confirmacao";
  label: string;
  tipo: "text" | "email" | "password";
  autoComplete: string;
  ajuda?: string;
  /** Conteúdo ao lado do rótulo (ex.: "Esqueci minha senha"). */
  extra?: React.ReactNode;
}

/**
 * Formulário das telas de autenticação. Liga os campos a uma Server Action via
 * `useActionState`, então funciona antes da hidratação. A validação que vale é a
 * do servidor; `noValidate` mantém as mensagens no mesmo idioma e estilo.
 */
export function AuthForm({
  acao,
  campos,
  botao,
  enviando,
  next,
}: {
  acao: (anterior: AuthState, formData: FormData) => Promise<AuthState>;
  campos: CampoAuth[];
  botao: string;
  enviando: string;
  next?: string;
}) {
  const [estado, executar, pendente] = useActionState(acao, null);

  if (estado?.ok) {
    return (
      <div role="status" className="flex gap-3 rounded-lg bg-accent p-4 text-sm">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p>{estado.message}</p>
      </div>
    );
  }

  const erros = estado?.fieldErrors ?? {};

  return (
    <form action={executar} noValidate className="grid gap-4">
      {next && <input type="hidden" name="next" value={next} />}

      {estado?.error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {estado.error}
        </p>
      )}

      {campos.map((c) => {
        const erro = erros[c.nome];
        const descricaoId = `${c.nome}-descricao`;
        const inicial =
          c.nome === "nome" || c.nome === "email"
            ? estado?.valores?.[c.nome]
            : undefined;
        return (
          <div key={c.nome} className="grid gap-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={c.nome}>{c.label}</Label>
              {c.extra}
            </div>
            <Input
              id={c.nome}
              name={c.nome}
              type={c.tipo}
              autoComplete={c.autoComplete}
              defaultValue={inicial}
              required
              className="h-11"
              aria-invalid={Boolean(erro)}
              aria-describedby={erro || c.ajuda ? descricaoId : undefined}
            />
            {erro ? (
              <p id={descricaoId} className="text-sm text-destructive">
                {erro}
              </p>
            ) : (
              c.ajuda && (
                <p id={descricaoId} className="text-xs text-muted-foreground">
                  {c.ajuda}
                </p>
              )
            )}
          </div>
        );
      })}

      <Button type="submit" disabled={pendente} className="h-11 w-full">
        {pendente ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            {enviando}
          </>
        ) : (
          botao
        )}
      </Button>
    </form>
  );
}
