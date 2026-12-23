import { AnalistaCell } from "@/components/admin/AnalistaCell";
import { TipoBadge } from "@/components/admin/StatusBadges";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  COLUNA_LARGA,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatarBRL, formatarData } from "@/lib/format";
import type { Despesa } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RecentMovements({ despesas }: { despesas: Despesa[] }) {
  // Exibe pela DATA da despesa (mais nova primeiro), não pela ordem de criação
  // do banco. `data` é ISO (YYYY-MM-DD) — comparável lexicograficamente; o sort
  // é estável, então despesas do mesmo dia preservam a ordem recebida.
  const ordenadas = [...despesas].sort((a, b) => b.data.localeCompare(a.data));

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle>Últimas Movimentações</CardTitle>
        <CardDescription>
          Lançamentos mais recentes, de qualquer período e situação
        </CardDescription>
      </CardHeader>
      <CardContent>
        {despesas.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhum lançamento ainda. Os primeiros aparecem aqui assim que alguém da
            equipe registrar uma despesa.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Analista</TableHead>
                <TableHead className={COLUNA_LARGA}>Data</TableHead>
                <TableHead className={COLUNA_LARGA}>Tipo</TableHead>
                <TableHead className={COLUNA_LARGA}>Destino</TableHead>
                <TableHead className="text-right">Valor (R$)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordenadas.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <AnalistaCell nome={d.usuario_nome}>
                      {formatarData(d.data)}
                      <TipoBadge tipo={d.tipo} />
                    </AnalistaCell>
                  </TableCell>
                  <TableCell
                    className={cn("text-muted-foreground tabular-nums", COLUNA_LARGA)}
                  >
                    {formatarData(d.data)}
                  </TableCell>
                  <TableCell className={COLUNA_LARGA}>
                    <TipoBadge tipo={d.tipo} />
                  </TableCell>
                  <TableCell className={cn("text-muted-foreground", COLUNA_LARGA)}>
                    <span className="block max-w-56 truncate" title={d.destino}>
                      {d.destino}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatarBRL(d.valor_calculado)}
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
