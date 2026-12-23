import type { Metadata } from "next";

import { EquipePainel } from "@/components/admin/EquipePainel";
import { PageHeading } from "@/components/PageHeading";
import { requireAdmin } from "@/lib/data/auth";
import { getConvitesPendentes, getMembros } from "@/lib/data/equipe";

export const metadata: Metadata = { title: "Equipe" };

export default async function EquipePage() {
  const usuario = await requireAdmin();
  const [membros, convites] = await Promise.all([getMembros(), getConvitesPendentes()]);

  return (
    <>
      <PageHeading
        titulo="Equipe"
        descricao={`Quem acessa ${usuario.organizacao.nome} e com qual papel.`}
      />
      <EquipePainel usuario={usuario} membros={membros} convites={convites} />
    </>
  );
}
