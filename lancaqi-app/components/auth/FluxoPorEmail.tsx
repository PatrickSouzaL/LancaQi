"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mail } from "lucide-react";
import Link from "next/link";

import {
  reenviarConfirmacao,
  solicitarRecuperacao,
  type AuthState,
} from "@/app/actions/auth-actions";
import { AuthForm, type AuthFormProps } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { executarAcao } from "@/lib/acao-cliente";
import { rotaComConvite } from "@/lib/auth/destino";

type Tipo = "cadastro" | "recuperacao";

/**
 * Nada aqui afirma que um e-mail foi enviado nem que a conta é nova ou já existe: a tela
 * é a mesma em todos os casos.
 */
const TEXTOS = {
  cadastro: {
    descricao: "Se o e-mail puder ser usado, você receberá um link para confirmar a conta.",
    reenviar: reenviarConfirmacao,
  },
  recuperacao: {
    descricao:
      "Se houver uma conta com este e-mail, você receberá um link para criar uma nova senha.",
    reenviar: solicitarRecuperacao,
  },
} satisfies Record<Tipo, { descricao: string; reenviar: AuthFormProps["acao"] }>;

/**
 * Cadastro e recuperação de senha: o formulário e, depois do pedido, os próximos passos no
 * lugar da tela inteira. `children` fica acima do formulário (provedores OAuth).
 */
export function FluxoPorEmail({
  tipo,
  titulo,
  descricao,
  rodape,
  children,
  ...formulario
}: Omit<AuthFormProps, "aoConcluir" | "focarAoAbrir"> & {
  tipo: Tipo;
  titulo: string;
  descricao: string;
  rodape: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [email, setEmail] = useState<string | null>(null);
  const [voltou, setVoltou] = useState(false);

  if (email) {
    return (
      <ProximosPassos
        tipo={tipo}
        email={email}
        next={formulario.next}
        aoTrocarEmail={() => {
          setVoltou(true);
          setEmail(null);
        }}
      />
    );
  }

  return (
    <AuthShell titulo={titulo} descricao={descricao} rodape={rodape}>
      {children}
      <AuthForm {...formulario} focarAoAbrir={voltou} aoConcluir={setEmail} />
    </AuthShell>
  );
}

function ProximosPassos({
  tipo,
  email,
  next,
  aoTrocarEmail,
}: {
  tipo: Tipo;
  email: string;
  next?: string;
  aoTrocarEmail: () => void;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const { descricao, reenviar } = TEXTOS[tipo];
  const link = "font-medium text-primary underline underline-offset-4";

  // O formulário que tinha o foco saiu da tela.
  useEffect(() => titulo.current?.focus(), []);

  return (
    <AuthShell
      titulo="Confira seu e-mail"
      tituloRef={titulo}
      descricao={descricao}
      rodape={
        tipo === "cadastro" ? (
          <p>
            Já tem conta?{" "}
            <Link href={rotaComConvite("/login", next)} className={link}>
              Entrar
            </Link>{" "}
            ou{" "}
            <Link href={rotaComConvite("/esqueci-senha", next)} className={link}>
              recuperar a senha
            </Link>
          </p>
        ) : (
          <p>
            Lembrou a senha?{" "}
            <Link href={rotaComConvite("/login", next)} className={link}>
              Entrar
            </Link>
          </p>
        )
      }
    >
      <p className="flex items-center gap-3 rounded-lg bg-accent px-3 py-2 text-sm">
        <Mail className="size-4 shrink-0 text-primary" aria-hidden />
        <span>
          <span className="sr-only">E-mail informado: </span>
          <strong className="font-medium">{email}</strong>
        </span>
      </p>
      <ol className="list-decimal space-y-1.5 pl-5 text-sm">
        <li>Confira se o endereço acima está certo.</li>
        <li>Abra a mensagem do LançaQi e siga o link. Se não a encontrar, veja o spam.</li>
        <li>Não demore: o link vale por tempo limitado e só funciona uma vez.</li>
        {next && <li>Use este mesmo navegador para voltar ao convite.</li>}
      </ol>
      <div className="grid gap-2">
        <Reenviar acao={reenviar} email={email} next={next} />
        <Button type="button" variant="outline" className="h-11 w-full" onClick={aoTrocarEmail}>
          Usar outro e-mail
        </Button>
      </div>
    </AuthShell>
  );
}

/** Intervalo mínimo entre dois e-mails para o mesmo endereço no Supabase Auth. */
const INTERVALO_REENVIO_MS = 60_000;

/**
 * Pede outro link. O Supabase ignora pedidos seguidos para o mesmo endereço, e a tela não
 * pode contar isso (revelaria a conta); por isso o botão espera o intervalo.
 */
function Reenviar({
  acao,
  email,
  next,
}: {
  acao: AuthFormProps["acao"];
  email: string;
  next?: string;
}) {
  const [aguardando, setAguardando] = useState(true);
  const [pendente, setPendente] = useState(false);
  const [resposta, setResposta] = useState<AuthState>(null);
  const bloqueado = aguardando || pendente;

  useEffect(() => {
    if (!aguardando) return;
    const id = setTimeout(() => setAguardando(false), INTERVALO_REENVIO_MS);
    return () => clearTimeout(id);
  }, [aguardando]);

  async function pedir() {
    if (bloqueado) return;
    setPendente(true);
    setResposta(null);
    const dados = new FormData();
    dados.set("email", email);
    if (next) dados.set("next", next);
    const nova = await executarAcao(
      () => acao(null, dados) as Promise<NonNullable<AuthState>>,
    );
    setResposta(nova);
    setAguardando(nova.ok);
    setPendente(false);
  }

  return (
    <>
      {/* `aria-disabled` em vez de `disabled`: o botão não perde o foco ao ser usado. */}
      <Button
        type="button"
        variant="outline"
        aria-disabled={bloqueado}
        aria-describedby="reenvio-situacao"
        onClick={pedir}
        className="h-11 w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        {pendente ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Pedindo...
          </>
        ) : (
          "Pedir outro link"
        )}
      </Button>
      <p
        id="reenvio-situacao"
        role="status"
        className="text-center text-xs text-muted-foreground empty:sr-only"
      >
        {resposta?.ok === false
          ? resposta.error
          : resposta?.ok
            ? "Pedido refeito. Vale o link mais recente."
            : aguardando && "Não chegou? Peça outro link em 1 minuto."}
      </p>
    </>
  );
}
