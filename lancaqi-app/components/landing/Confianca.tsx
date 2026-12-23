import { Reveal } from "@/components/landing/Motion";
import { Secao } from "@/components/landing/Secao";

/** Só afirmações que o código e o banco sustentam (ver docs/02-seguranca). */
const GARANTIAS = [
  {
    titulo: "Cada empresa no seu espaço",
    texto:
      "O isolamento é regra do banco de dados, não só da tela. Uma empresa não lê nem grava dados de outra.",
  },
  {
    titulo: "Valor conferido duas vezes",
    texto:
      "O servidor calcula o reembolso e o banco refaz a conta ao gravar. Editar a página no navegador não muda o valor.",
  },
  {
    titulo: "Acesso cortado na hora",
    texto:
      "O papel de cada pessoa é lido do banco a cada operação. Desativou alguém, o acesso acaba ali e o histórico fica.",
  },
  {
    titulo: "Convite que não circula",
    texto:
      "O link vale para um único e-mail, funciona uma vez e vence em sete dias. Dá para revogar antes.",
  },
];

export function Confianca() {
  return (
    <Secao
      id="seguranca"
      titulo="Dinheiro da equipe pede regra, não boa vontade"
      descricao="O que protege seus dados está no servidor e no banco, onde ninguém contorna pela tela."
    >
      <dl className="mt-12 grid gap-x-12 gap-y-10 border-t pt-10 sm:grid-cols-2">
        {GARANTIAS.map((g, i) => (
          <Reveal key={g.titulo} atraso={(i % 2) * 0.08}>
            <dt className="text-lg font-semibold tracking-tight">{g.titulo}</dt>
            <dd className="mt-2 text-base leading-relaxed text-muted-foreground">{g.texto}</dd>
          </Reveal>
        ))}
      </dl>
    </Secao>
  );
}
