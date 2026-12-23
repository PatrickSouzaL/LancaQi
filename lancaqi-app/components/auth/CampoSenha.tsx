"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Circle, Eye, EyeOff, X } from "lucide-react";

import { Campo, idDoErro } from "@/components/auth/Campo";
import { Input } from "@/components/ui/input";
import { ERRO_SENHA_LONGA, REGRAS_SENHA, senhaLonga } from "@/lib/auth/senha";
import { cn } from "@/lib/utils";

/**
 * Campo de senha com botão de mostrar. Em `senha` com `requisitos`, marca as regras
 * atendidas enquanto a pessoa digita; em `confirmacao`, compara com o campo `senha` do
 * mesmo formulário. É só orientação: quem decide é o servidor.
 */
export function CampoSenha({
  nome,
  label,
  autoComplete,
  extra,
  requisitos = false,
  erro,
  vez,
  autoFocus,
}: {
  nome: "senha" | "confirmacao";
  label: string;
  autoComplete: string;
  extra?: React.ReactNode;
  requisitos?: boolean;
  erro?: string;
  vez: number;
  autoFocus?: boolean;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [valor, setValor] = useState("");
  const [original, setOriginal] = useState("");
  const [visivel, setVisivel] = useState(false);
  const confirma = nome === "confirmacao";

  useEffect(() => {
    const input = campo.current;
    const form = input?.form;
    if (!form) return;

    // Ouve o formulário inteiro: a confirmação também muda quando a senha é corrigida.
    const ler = () => {
      setValor(input.value);
      if (!confirma) return;
      const senha = form.elements.namedItem("senha");
      setOriginal(senha instanceof HTMLInputElement ? senha.value : "");
    };
    // Volta a ser senha antes do envio, para o navegador não a guardar como texto comum.
    const ocultar = () => setVisivel(false);
    // O React esvazia os campos depois de cada resposta, sem disparar `input`.
    const zerar = () => {
      setValor("");
      setOriginal("");
      setVisivel(false);
    };

    // O que foi digitado ou preenchido antes da hidratação não gerou evento aqui.
    const quadro = requestAnimationFrame(ler);
    form.addEventListener("input", ler);
    form.addEventListener("submit", ocultar);
    form.addEventListener("reset", zerar);
    return () => {
      cancelAnimationFrame(quadro);
      form.removeEventListener("input", ler);
      form.removeEventListener("submit", ocultar);
      form.removeEventListener("reset", zerar);
    };
  }, [confirma]);

  const idRequisitos = `${nome}-requisitos`;
  const descricao = [erro && idDoErro(nome), requisitos && idRequisitos]
    .filter(Boolean)
    .join(" ");

  return (
    <Campo id={nome} label={label} extra={extra} erro={erro} vez={vez}>
      <div className="relative">
        <Input
          ref={campo}
          id={nome}
          name={nome}
          type={visivel ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          required
          className="h-11 pr-11"
          aria-invalid={Boolean(erro)}
          aria-describedby={descricao || undefined}
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={confirma ? "Mostrar confirmação da senha" : "Mostrar senha"}
          aria-pressed={visivel}
          aria-controls={nome}
          className="absolute inset-y-0 right-0 flex size-11 items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/75"
        >
          {visivel ? (
            <EyeOff className="size-4" aria-hidden />
          ) : (
            <Eye className="size-4" aria-hidden />
          )}
        </button>
      </div>
      {requisitos && <Requisitos id={idRequisitos} senha={valor} />}
      {confirma && <Coincide senha={original} confirmacao={valor} />}
    </Campo>
  );
}

function Requisitos({ id, senha }: { id: string; senha: string }) {
  const atendidos = REGRAS_SENHA.filter((r) => r.testa(senha)).length;
  return (
    <>
      <ul id={id} className="grid gap-1 text-xs">
        {REGRAS_SENHA.map((regra) => {
          const atendida = regra.testa(senha);
          const Icone = atendida ? Check : Circle;
          return (
            <li
              key={regra.id}
              className={cn(
                "flex items-center gap-2",
                atendida ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <Icone
                className={cn("size-3.5 shrink-0", atendida && "text-primary")}
                aria-hidden
              />
              {regra.rotulo}
              <span className="sr-only">{atendida ? ": atendido;" : ": pendente;"}</span>
            </li>
          );
        })}
      </ul>
      {/* Só a contagem é anunciada: a lista inteira a cada tecla seria ruído. */}
      <p aria-live="polite" className="sr-only">
        {senha && `${atendidos} de ${REGRAS_SENHA.length} requisitos atendidos`}
      </p>
      {senhaLonga(senha) && (
        <p role="status" className="text-xs text-destructive">
          {ERRO_SENHA_LONGA}
        </p>
      )}
    </>
  );
}

/** Calado enquanto o que foi digitado ainda é o começo da senha. */
function Coincide({ senha, confirmacao }: { senha: string; confirmacao: string }) {
  const igual = confirmacao !== "" && confirmacao === senha;
  const diferente = !senha.startsWith(confirmacao);
  return (
    <p role="status" className="text-xs empty:sr-only">
      {(igual || diferente) && (
        <span className="flex items-center gap-2">
          {igual ? (
            <Check className="size-3.5 shrink-0 text-primary" aria-hidden />
          ) : (
            <X className="size-3.5 shrink-0 text-destructive" aria-hidden />
          )}
          {igual ? "As senhas coincidem" : "As senhas não coincidem"}
        </span>
      )}
    </p>
  );
}
