import type { Metadata } from "next";
import Link from "next/link";
import { PlusCircle, ReceiptText } from "lucide-react";

import { FocoNoTitulo } from "@/components/FocoNoTitulo";
import { PageHeading } from "@/components/PageHeading";
import { EmptyState } from "@/components/analista/EmptyState";
import { HistoricoTable } from "@/components/analista/HistoricoTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getDespesasDoAnalista } from "@/lib/data/analista";
import { getClientes } from "@/lib/data/clientes";
import { getConfiguracoesTaxas } from "@/lib/data/configuracoes";

export const metadata: Metadata = { title: "Histórico" };

export default async function HistoricoPage() {
  // Isolamento: apenas as despesas do próprio analista (também na RLS).
  // Taxas + clientes alimentam o formulário de edição (recálculo é server-side).
  const [despesas, taxas, clientes] = await Promise.all([
    getDespesasDoAnalista(),
    getConfiguracoesTaxas(),
    getClientes(),
  ]);

  return (
    <>
      <PageHeading
        titulo="Histórico"
        descricao="Acompanhe o status de todos os seus reembolsos."
        acao={
          <Button asChild className="h-11">
            <Link href="/analista/lancamento">
              <PlusCircle className="size-4" />
              Novo Lançamento
            </Link>
          </Button>
        }
      />
      <FocoNoTitulo itens={despesas.length} />
      <Card className="shadow-sm">
        <CardContent className="pt-6">
          {despesas.length === 0 ? (
            <EmptyState
              icone={ReceiptText}
              titulo="Nenhuma despesa lançada"
              descricao="Quando você registrar uma despesa, ela aparecerá aqui com o status do reembolso."
              acaoLabel="Fazer primeiro lançamento"
              acaoHref="/analista/lancamento"
            />
          ) : (
            <HistoricoTable
              despesas={despesas}
              taxas={taxas}
              clientes={clientes}
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}
