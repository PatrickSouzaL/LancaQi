import { AcessoMembroButton, RevogarConviteButton } from "@/components/admin/AcoesEquipe";
import { ConvidarForm } from "@/components/admin/ConvidarForm";
import { FocoNoTitulo } from "@/components/FocoNoTitulo";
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

/**
 * Convidar, convites em aberto e membros da empresa ativa (Server Component). Em telas
 * estreitas as colunas de apoio descem para baixo do nome, e a ação continua visível.
 */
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
      <FocoNoTitulo itens={convites.length} />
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
                  <TableHead className="hidden lg:table-cell">Papel</TableHead>
                  <TableHead className="hidden lg:table-cell">Válido até</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {convites.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="min-w-36 font-medium wrap-anywhere whitespace-normal">
                      {c.email}
                      <p className="mt-1 text-xs font-normal text-muted-foreground tabular-nums lg:hidden">
                        {ROTULO_PAPEL[c.papel]}, válido até {formatarDiaDe(c.expira_em)}
                      </p>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {ROTULO_PAPEL[c.papel]}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">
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
                <TableHead className="hidden lg:table-cell">E-mail</TableHead>
                <TableHead className="hidden lg:table-cell">Papel</TableHead>
                <TableHead className="hidden lg:table-cell">Desde</TableHead>
                <TableHead className="hidden lg:table-cell">Acesso</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {membros.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="min-w-28 font-medium wrap-anywhere whitespace-normal">
                    {m.nome}
                    {m.usuario_id === usuario.id && (
                      <span className="font-normal text-muted-foreground"> (você)</span>
                    )}
                    <div className="mt-1 space-y-1 text-xs font-normal text-muted-foreground lg:hidden">
                      <p>{m.email}</p>
                      <p className="tabular-nums">
                        {ROTULO_PAPEL[m.papel]}, desde {formatarDiaDe(m.criado_em)}
                      </p>
                      <AcessoBadge ativo={m.ativo} />
                    </div>
                  </TableCell>
                  <TableCell className="hidden min-w-36 wrap-anywhere whitespace-normal text-muted-foreground lg:table-cell">
                    {m.email}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {ROTULO_PAPEL[m.papel]}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">
                    {formatarDiaDe(m.criado_em)}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <AcessoBadge ativo={m.ativo} />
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

function AcessoBadge({ ativo }: { ativo: boolean }) {
  return (
    <Badge variant={ativo ? "secondary" : "outline"}>
      {ativo ? "Ativo" : "Desativado"}
    </Badge>
  );
}
