"use client";

import { useActionState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";

import type { AuthState } from "@/app/actions/auth-actions";
import { Campo, idDoErro } from "@/components/auth/Campo";
import { CampoSenha } from "@/components/auth/CampoSenha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { executarAcao } from "@/lib/acao-cliente";

type Resposta = NonNullable<AuthState>;
/** `vez` conta as respostas do servidor. */
type EstadoForm = { estado: AuthState; vez: number };

interface CampoTexto {
  nome: "nome" | "email" | "empresa" | "convite";
  tipo: "text" | "email";
  label: string;
  autoComplete: string;
  ajuda?: string;
}

interface CampoDeSenha {
  nome: "senha" | "confirmacao";
  tipo: "password";
  label: string;
  autoComplete: string;
  /** Mostra as regras da senha nova, marcadas enquanto a pessoa digita. */
  requisitos?: true;
  /** Conteúdo ao lado do rótulo (ex.: "Esqueci minha senha"). */
  extra?: React.ReactNode;
}

export interface AuthFormProps {
  acao: (anterior: AuthState, formData: FormData) => Promise<AuthState>;
  campos: (CampoTexto | CampoDeSenha)[];
  botao: string;
  enviando: string;
  next?: string;
  variante?: "default" | "outline";
  /** Conta da senha nova: campo oculto para o gerenciador de senhas salvar no lugar certo. */
  usuario?: string;
  focarAoAbrir?: boolean;
  aoConcluir?: (email: string) => void;
}

/**
 * Formulário das telas de autenticação e de entrada em uma empresa, ligado a uma Server
 * Action via `useActionState`. A validação que vale é a do servidor; `noValidate` mantém
 * as mensagens no mesmo idioma e estilo. Toda resposta com erro leva o foco ao primeiro
 * campo inválido ou, sem ele, ao alerta.
 */
export function AuthForm({
  acao,
  campos,
  botao,
  enviando,
  next,
  variante = "default",
  usuario,
  focarAoAbrir,
  aoConcluir,
}: AuthFormProps) {
  const form = useRef<HTMLFormElement>(null);
  const alerta = useRef<HTMLParagraphElement>(null);

  const [{ estado, vez }, executar, pendente] = useActionState(
    async (anterior: EstadoForm, formData: FormData): Promise<EstadoForm> => {
      const resposta: Resposta = await executarAcao(
        () => acao(anterior.estado, formData) as Promise<Resposta>,
      );
      const vez = anterior.vez + 1;
      if (resposta.ok) {
        aoConcluir?.(resposta.email);
        return { estado: resposta, vez };
      }
      // O React esvazia os campos depois de cada resposta; sem a do servidor (falha de
      // rede), o que foi digitado volta daqui. Menos a senha.
      const digitados = Object.fromEntries(
        campos
          .filter((c) => c.tipo !== "password")
          .map((c) => [c.nome, String(formData.get(c.nome) ?? "")]),
      );
      return { estado: { ...resposta, valores: resposta.valores ?? digitados }, vez };
    },
    { estado: null, vez: 0 },
  );

  useEffect(() => {
    if (!estado || estado.ok) return;
    const invalido = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (invalido ?? alerta.current)?.focus();
  }, [estado]);

  const falha = estado?.ok === false ? estado : null;

  return (
    <form ref={form} action={executar} noValidate className="grid gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      {usuario && (
        <input type="email" autoComplete="username" value={usuario} readOnly hidden />
      )}

      {falha?.error && (
        <p
          // Recriado a cada resposta: o mesmo texto de novo não seria anunciado.
          key={vez}
          ref={alerta}
          role="alert"
          tabIndex={-1}
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive outline-none"
        >
          {falha.error}
        </p>
      )}

      {campos.map((c, i) => {
        const erro = falha?.fieldErrors?.[c.nome];
        const autoFocus = focarAoAbrir && i === 0;
        if (c.tipo === "password") {
          return (
            <CampoSenha
              key={c.nome}
              nome={c.nome}
              label={c.label}
              autoComplete={c.autoComplete}
              extra={c.extra}
              requisitos={c.requisitos}
              erro={erro}
              vez={vez}
              autoFocus={autoFocus}
            />
          );
        }
        const idAjuda = `${c.nome}-ajuda`;
        return (
          <Campo key={c.nome} id={c.nome} label={c.label} erro={erro} vez={vez}>
            <Input
              id={c.nome}
              name={c.nome}
              type={c.tipo}
              autoComplete={c.autoComplete}
              defaultValue={falha?.valores?.[c.nome]}
              autoFocus={autoFocus}
              required
              className="h-11"
              aria-invalid={Boolean(erro)}
              aria-describedby={erro ? idDoErro(c.nome) : c.ajuda ? idAjuda : undefined}
            />
            {c.ajuda && !erro && (
              <p id={idAjuda} className="text-xs text-muted-foreground">
                {c.ajuda}
              </p>
            )}
          </Campo>
        );
      })}

      <Button type="submit" variant={variante} disabled={pendente} className="h-11 w-full">
        {pendente ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {enviando}
          </>
        ) : (
          botao
        )}
      </Button>
    </form>
  );
}
