"use client";

import { definirMembroAtivo, revogarConvite } from "@/app/actions/equipe-actions";
import { ConfirmarAcaoButton } from "@/components/ConfirmarAcaoButton";
import { useEmpresaExibida } from "@/components/EmpresaAtiva";

/** Ações por linha da tela de equipe. */

export function RevogarConviteButton({ id, email }: { id: string; email: string }) {
  const empresa = useEmpresaExibida();
  return (
    <ConfirmarAcaoButton
      acao={() => revogarConvite(id, empresa.id)}
      rotulo="Revogar"
      alvo={email}
      titulo="Revogar convite?"
      descricao="não poderá mais usar o link enviado."
      sucesso="Convite revogado."
      destrutiva
    />
  );
}

export function AcessoMembroButton({
  id,
  nome,
  ativo,
}: {
  id: string;
  nome: string;
  ativo: boolean;
}) {
  const empresa = useEmpresaExibida();
  return ativo ? (
    <ConfirmarAcaoButton
      acao={() => definirMembroAtivo(id, false, empresa.id)}
      rotulo="Desativar"
      alvo={nome}
      titulo="Desativar acesso?"
      descricao="deixará de acessar esta empresa. O histórico de despesas é mantido."
      sucesso="Acesso desativado."
      destrutiva
    />
  ) : (
    <ConfirmarAcaoButton
      acao={() => definirMembroAtivo(id, true, empresa.id)}
      rotulo="Reativar"
      alvo={nome}
      titulo="Reativar acesso?"
      descricao="voltará a acessar esta empresa com o mesmo papel."
      sucesso="Acesso reativado."
    />
  );
}
