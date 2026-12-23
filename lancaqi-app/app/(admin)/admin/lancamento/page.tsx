import type { Metadata } from "next";

import { PageHeading } from "@/components/PageHeading";
import { FormularioDespesa } from "@/components/analista/FormularioDespesa";
import { Card, CardContent } from "@/components/ui/card";
import { requireAdmin } from "@/lib/data/auth";
import { getClientes } from "@/lib/data/clientes";
import { getConfiguracoesTaxas } from "@/lib/data/configuracoes";

export const metadata: Metadata = { title: "Novo Lançamento" };

export default async function AdminLancamentoPage() {
  const perfil = await requireAdmin();
  // Admin também registra despesas. Prévia usa as taxas vigentes; clientes
  // populam os comboboxes. O cálculo final é server-side (Zero Trust).
  const [taxas, clientes] = await Promise.all([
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
            comoAdmin
            mostrarEmpresa={perfil.organizacoes.length > 1}
          />
        </CardContent>
      </Card>
    </>
  );
}
