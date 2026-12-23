import { Pencil, PlusCircle, Users } from "lucide-react";

import { ClienteFormSheet } from "@/components/admin/ClienteFormSheet";
import { ExcluirClienteButton } from "@/components/admin/ExcluirClienteButton";
import { EmptyState } from "@/components/analista/EmptyState";
import { FocoNoTitulo } from "@/components/FocoNoTitulo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Cliente } from "@/lib/types";

/**
 * Listagem de clientes (Server Component). A interatividade vive nos componentes
 * folha client-side: `ClienteFormSheet` (criar/editar) e `ExcluirClienteButton`
 * (excluir com confirmação).
 *
 * Em telas estreitas os contatos descem para baixo do nome: com cinco colunas, as ações
 * ficariam fora da tela.
 */
export function ClientesPainel({ clientes }: { clientes: Cliente[] }) {
  return (
    <Card className="shadow-sm">
      <FocoNoTitulo itens={clientes.length} />
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Clientes</CardTitle>
          <CardDescription>
            {clientes.length === 1
              ? "1 cliente cadastrado"
              : `${clientes.length} clientes cadastrados`}
          </CardDescription>
        </div>
        <ClienteFormSheet>
          <Button className="h-11 md:h-8">
            <PlusCircle className="size-4" />
            Novo Cliente
          </Button>
        </ClienteFormSheet>
      </CardHeader>
      <CardContent>
        {clientes.length === 0 ? (
          <EmptyState
            icone={Users}
            titulo="Nenhum cliente cadastrado"
            descricao="Os clientes são a origem e o destino dos lançamentos de carro e moto e agrupam os gastos no fechamento. Use o botão Novo Cliente para cadastrar o primeiro."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead className="hidden lg:table-cell">CNPJ</TableHead>
                <TableHead className="hidden lg:table-cell">Endereço</TableHead>
                <TableHead className="hidden lg:table-cell">Telefone</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clientes.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="min-w-36 font-medium wrap-anywhere whitespace-normal">
                    {c.nome}
                    {c.interno && (
                      <Badge variant="secondary" className="ml-2">
                        Interno
                      </Badge>
                    )}
                    <div className="mt-1 space-y-0.5 text-xs font-normal text-muted-foreground lg:hidden">
                      {c.cnpj && <p className="tabular-nums">CNPJ {c.cnpj}</p>}
                      {c.endereco && <p>{c.endereco}</p>}
                      {c.telefone && <p className="tabular-nums">{c.telefone}</p>}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">
                    {c.cnpj ?? "—"}
                  </TableCell>
                  <TableCell className="hidden min-w-32 wrap-anywhere whitespace-normal text-muted-foreground lg:table-cell">
                    {c.endereco ?? "—"}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">
                    {c.telefone ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <ClienteFormSheet cliente={c}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11 text-muted-foreground hover:text-foreground md:size-8"
                          aria-label={`Editar ${c.nome}`}
                        >
                          <Pencil className="size-4" />
                        </Button>
                      </ClienteFormSheet>
                      <ExcluirClienteButton id={c.id} nome={c.nome} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
