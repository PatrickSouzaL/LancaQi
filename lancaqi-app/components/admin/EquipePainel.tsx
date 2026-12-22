import { AcessoMembroButton, RevogarConviteButton } from "@/components/admin/AcoesEquipe";
import { ConvidarForm } from "@/components/admin/ConvidarForm";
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
import { ROTULO_PAPEL } from "@/lib/auth/papeis";
import { formatarDiaDe } from "@/lib/format";
import type { ConvitePendente, Membro, PapelOrganizacao, Usuario } from "@/lib/types";

/** Espelha as funções do banco: OWNER gerencia todos; ADMIN, só analistas. */
const podeGerenciar = (quem: PapelOrganizacao, alvo: PapelOrganizacao) =>
  alvo !== "OWNER" && (quem === "OWNER" || alvo === "ANALISTA");

/** Convidar, convites em aberto e membros da empresa ativa (Server Component). */
export function EquipePainel({
  usuario,
  membros,
  convites,
}: {
  usuario: Usuario;
  membros: Membro[];
  convites: ConvitePendente[];
}) {
  const { papel } = usuario.organizacao;
  const ativos = membros.filter((m) => m.ativo).length;

  return (
    <>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Convidar pessoa</CardTitle>
          <CardDescription>
            Gere um link pessoal e envie pelo canal que preferir.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ConvidarForm podeConvidarAdmin={papel === "OWNER"} />
        </CardContent>
      </Card>

      {convites.length > 0 && (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Convites pendentes</CardTitle>
            <CardDescription>
              Perdeu o link? Gere outro para o mesmo e-mail: o anterior deixa de valer.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Válido até</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {convites.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.email}</TableCell>
                    <TableCell>{ROTULO_PAPEL[c.papel]}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {formatarDiaDe(c.expira_em)}
                    </TableCell>
                    <TableCell className="text-right">
                      {podeGerenciar(papel, c.papel) && (
                        <RevogarConviteButton id={c.id} email={c.email} />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Membros</CardTitle>
          <CardDescription>
            {ativos === 1 ? "1 membro ativo" : `${ativos} membros ativos`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Papel</TableHead>
                <TableHead>Desde</TableHead>
                <TableHead>Acesso</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {membros.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">
                    {m.nome}
                    {m.usuario_id === usuario.id && (
                      <span className="font-normal text-muted-foreground"> (você)</span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{m.email}</TableCell>
                  <TableCell>{ROTULO_PAPEL[m.papel]}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {formatarDiaDe(m.criado_em)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.ativo ? "secondary" : "outline"}>
                      {m.ativo ? "Ativo" : "Desativado"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {m.usuario_id !== usuario.id &&
                      podeGerenciar(papel, m.papel) && (
                        <AcessoMembroButton id={m.id} nome={m.nome} ativo={m.ativo} />
                      )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
