import type { Metadata } from "next";

import { PageHeading } from "@/components/PageHeading";
import { ClientesPainel } from "@/components/admin/ClientesPainel";
import { requireAdmin } from "@/lib/data/auth";
import { getClientes } from "@/lib/data/clientes";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientesPage() {
  await requireAdmin();
  // Leitura via RLS (autenticados leem; só admin escreve, garantido nas actions).
  const clientes = await getClientes();

  return (
    <>
      <PageHeading
        titulo="Clientes"
        descricao="Gerencie o cadastro de clientes da operação."
      />
      <ClientesPainel clientes={clientes} />
    </>
  );
}
