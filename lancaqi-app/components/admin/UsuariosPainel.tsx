import { AcessoUsuarioButton } from "@/components/admin/AcessoUsuarioButton";
import { Badge } from "@/components/ui/badge";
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
import { formatarData } from "@/lib/format";
import type { StatusAcesso, UsuarioGestao } from "@/lib/types";

const STATUS: Record<
  StatusAcesso,
  { label: string; variante: "default" | "secondary" | "destructive" }
> = {
  PENDENTE: { label: "Pendente", variante: "default" },
  APROVADO: { label: "Liberado", variante: "secondary" },
  BLOQUEADO: { label: "Bloqueado", variante: "destructive" },
};

/** Data do cadastro no fuso da operação, como `YYYY-MM-DD`. */
const diaDe = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(iso),
  );

/**
 * Contas e status de acesso (Server Component). Administradores aparecem sem ação:
 * o papel só muda por SQL administrativo.
 */
export function UsuariosPainel({ usuarios }: { usuarios: UsuarioGestao[] }) {
  const pendentes = usuarios.filter(
    (u) => u.status_acesso === "PENDENTE" && !u.is_admin,
  ).length;

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle>Contas</CardTitle>
        <CardDescription>
          {pendentes === 0
            ? "Nenhuma conta aguardando liberação"
            : pendentes === 1
              ? "1 conta aguardando liberação"
              : `${pendentes} contas aguardando liberação`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Cadastro</TableHead>
              <TableHead>Acesso</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.nome}</TableCell>
                <TableCell className="text-muted-foreground">{u.email}</TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {formatarData(diaDe(u.criado_em))}
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Badge variant={STATUS[u.status_acesso].variante}>
                      {STATUS[u.status_acesso].label}
                    </Badge>
                    {u.is_admin && <Badge variant="outline">Admin</Badge>}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  {!u.is_admin && (
                    <div className="flex justify-end gap-2">
                      {u.status_acesso !== "APROVADO" && (
                        <AcessoUsuarioButton id={u.id} nome={u.nome} status="APROVADO" />
                      )}
                      {u.status_acesso !== "BLOQUEADO" && (
                        <AcessoUsuarioButton id={u.id} nome={u.nome} status="BLOQUEADO" />
                      )}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
