import type { Metadata } from "next";

import { PageHeading } from "@/components/PageHeading";
import { FormularioDespesa } from "@/components/analista/FormularioDespesa";
import { Card, CardContent } from "@/components/ui/card";
import { getUsuarioPerfil } from "@/lib/data/auth";
import { getClientes } from "@/lib/data/clientes";
import { getConfiguracoesTaxas } from "@/lib/data/configuracoes";

export const metadata: Metadata = { title: "Novo Lançamento" };

export default async function LancamentoPage() {
  // Taxas alimentam a prévia; clientes populam os comboboxes de origem/cliente.
  // O cálculo e a resolução dos nomes são server-side.
  const [perfil, taxas, clientes] = await Promise.all([
    getUsuarioPerfil(),
    getConfiguracoesTaxas(),
    getClientes(),
  ]);

  return (
    <>
      <PageHeading
        titulo="Novo Lançamento"
        descricao="Registre um deslocamento ou uma despesa. Não é preciso anexar comprovantes."
      />
      <Card className="max-w-2xl shadow-sm">
        <CardContent className="pt-6">
          <FormularioDespesa
            taxas={taxas}
            clientes={clientes}
            mostrarEmpresa={perfil.organizacoes.length > 1}
          />
        </CardContent>
      </Card>
    </>
  );
}
