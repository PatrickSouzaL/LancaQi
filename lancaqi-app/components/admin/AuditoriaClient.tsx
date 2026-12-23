"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Loader2, Search, X } from "lucide-react";

import { AnalistaCell } from "@/components/admin/AnalistaCell";
import { AuditoriaAcoes } from "@/components/admin/AuditoriaAcoes";
import {
  CabecalhoOrdenavel,
  useDespesasOrdenadas,
} from "@/components/admin/OrdenacaoDespesas";
import { StatusBadge, TipoBadge } from "@/components/admin/StatusBadges";
import {
  ClienteCombobox,
  type OpcaoCliente,
} from "@/components/ClienteCombobox";
import { DateRangePicker } from "@/components/DateRangePicker";
import { useEmpresaExibida } from "@/components/EmpresaAtiva";
import { FocoNoTitulo, focarTitulo } from "@/components/FocoNoTitulo";
import { MostrarMais, useLinhasVisiveis } from "@/components/LinhasVisiveis";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  COLUNA_EXTRA,
  COLUNA_LARGA,
  COLUNA_MEDIA,
  SO_ESTREITA,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TODOS_TIPOS } from "@/lib/despesas-tipos";
import { formatarBRL, formatarData, formatarKm, labelTipo } from "@/lib/format";
import type { ConfiguracoesTaxas, Despesa, TipoDespesa } from "@/lib/types";
import { cn } from "@/lib/utils";

const TIPOS = TODOS_TIPOS;
const TODOS = "TODOS";
/** Mesmo limite de `lerFiltrosAuditoria`. */
const TERMO_MAXIMO = 120;

/**
 * Relatório de Auditoria. Filtros combináveis (analista, cliente, tipo, período) são
 * SERVER-SIDE via URL (`?q=&cliente=&tipo=&de=&ate=`): a busca textual entra com debounce
 * e as seleções refletem imediatamente. A exportação CSV usa exatamente os
 * mesmos filtros (mesma query string). Ações por linha: editar (só PENDENTE) e
 * excluir — restritas a admin pela RLS.
 */
export function AuditoriaClient({
  despesas,
  clientes,
  taxas,
  termoInicial,
  clienteInicial,
  tipoInicial,
  dataInicioInicial,
  dataFimInicial,
}: {
  despesas: Despesa[];
  clientes: OpcaoCliente[];
  taxas: ConfiguracoesTaxas;
  termoInicial: string;
  clienteInicial: string | null;
  tipoInicial: TipoDespesa | null;
  dataInicioInicial: string | null;
  dataFimInicial: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const empresa = useEmpresaExibida();

  const [filtro, setFiltro] = useState(termoInicial);
  // Último termo em comum entre o campo e a URL.
  const [termoEnviado, setTermoEnviado] = useState(termoInicial);
  const [atualizando, startTransition] = useTransition();

  // `searchParams` só muda quando a navegação termina. O próximo filtro parte da última
  // intenção, senão descartaria o que ainda está a caminho.
  const consulta = useRef(searchParams.toString());
  useEffect(() => {
    if (!atualizando) consulta.current = searchParams.toString();
  }, [searchParams, atualizando]);

  // A URL mudou por fora do campo (menu lateral, voltar do navegador): o campo acompanha.
  // Termo repetido ou longo demais é descartado no servidor: aqui conta como vazio.
  const [q = "", repetido] = searchParams.getAll("q").map((v) => v.trim());
  const termoDaUrl = repetido === undefined && q.length <= TERMO_MAXIMO ? q : "";
  if (!atualizando && termoDaUrl !== termoEnviado) {
    setTermoEnviado(termoDaUrl);
    setFiltro(termoDaUrl);
  }

  // Ordenação client-side (headers clicáveis). Padrão: data desc.
  const { ordenadas, ordenacao, alternar } = useDespesasOrdenadas(despesas);
  const { visiveis, mostrarMais } = useLinhasVisiveis(ordenadas);

  /** Aplica mudanças de filtro na URL (preservando os demais params). */
  const aplicarFiltro = useCallback(
    (mudancas: Record<string, string | null>) => {
      const params = new URLSearchParams(consulta.current);
      for (const [chave, valor] of Object.entries(mudancas)) {
        if (valor) params.set(chave, valor);
        else params.delete(chave);
      }
      const qs = params.toString();
      consulta.current = qs;
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [pathname, router],
  );

  // Debounce do texto do analista (350ms) → ?q=.
  useEffect(() => {
    const termo = filtro.trim();
    if (termo === termoEnviado) return;

    const t = setTimeout(() => {
      setTermoEnviado(termo);
      aplicarFiltro({ q: termo || null });
    }, 350);

    return () => clearTimeout(t);
  }, [filtro, termoEnviado, aplicarFiltro]);

  /** Limpa todos os filtros (texto, cliente, tipo, período) de uma vez. */
  function limparFiltros() {
    setFiltro("");
    setTermoEnviado("");
    focarTitulo();
    aplicarFiltro({ q: null, cliente: null, tipo: null, de: null, ate: null });
  }

  const temFiltro =
    Boolean(termoInicial) ||
    clienteInicial !== null ||
    tipoInicial !== null ||
    dataInicioInicial !== null ||
    dataFimInicial !== null;
  const paramsExport = new URLSearchParams(searchParams.toString());
  paramsExport.set("empresa", empresa.id);
  const exportHref = `/admin/auditoria/export?${paramsExport}`;

  // Excluir tira a linha; reverter tira só o botão, porque a despesa deixa de ser aprovada.
  const acoesDisponiveis =
    despesas.length + despesas.filter((d) => d.status === "APROVADO").length;

  return (
    <Card className="shadow-sm">
      <FocoNoTitulo itens={acoesDisponiveis} />
      <CardHeader className="gap-4">
        <div className="flex items-center justify-between gap-4">
          <CardTitle>Relatório de Despesas</CardTitle>
          <Button variant="outline" asChild className="h-11 sm:h-8">
            {/* Export server-side: respeita os filtros atuais (mesma query). */}
            <a href={exportHref}>
              <Download className="size-4" />
              Exportar CSV
            </a>
          </Button>
        </div>

        {/* Filtros: analista (texto), cliente (combobox), tipo (select),
            período (range picker). Cada controle tem largura mínima e divide a
            sobra da linha, então a barra quebra em vez de estourar. */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-auto sm:min-w-0 sm:flex-1 sm:basis-48">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              maxLength={TERMO_MAXIMO}
              placeholder="Buscar por analista..."
              className="h-11 pl-8 pr-8 sm:h-10"
              aria-label="Buscar por analista"
            />
            {atualizando && (
              <Loader2 className="absolute right-2.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>

          <div className="w-full sm:w-auto sm:min-w-0 sm:flex-1 sm:basis-48">
            <ClienteCombobox
              clientes={clientes}
              value={clienteInicial}
              onChange={(id) => aplicarFiltro({ cliente: id })}
              placeholder="Todos os clientes"
              incluirTodos
              ariaLabel="Filtrar por cliente"
              triggerClassName="h-11 sm:h-10"
            />
          </div>

          <Select
            value={tipoInicial ?? TODOS}
            onValueChange={(v) =>
              aplicarFiltro({ tipo: v === TODOS ? null : v })
            }
          >
            <SelectTrigger
              className="h-11! w-full sm:h-10! sm:w-auto sm:min-w-0 sm:flex-1 sm:basis-48"
              aria-label="Filtrar por tipo"
            >
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos os tipos</SelectItem>
              {TIPOS.map((t) => (
                <SelectItem key={t} value={t}>
                  {labelTipo(t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Período: intervalo inclusivo [de, até] sobre a coluna `data`. */}
          <DateRangePicker
            de={dataInicioInicial}
            ate={dataFimInicial}
            onChange={({ de, ate }) => aplicarFiltro({ de, ate })}
            className="h-11 w-full sm:h-10 sm:w-auto sm:min-w-0 sm:flex-1 sm:basis-64"
          />

          {temFiltro && (
            <Button
              variant="ghost"
              onClick={limparFiltros}
              className="h-11 text-muted-foreground sm:h-10"
            >
              <X className="size-4" />
              Limpar filtros
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {despesas.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {temFiltro
              ? "Nenhuma despesa encontrada para os filtros aplicados. Ajuste ou limpe os filtros."
              : "Nenhuma despesa lançada ainda. Os lançamentos da equipe aparecem aqui."}
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <CabecalhoOrdenavel
                    chave="usuario_nome"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                  >
                    Analista
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="data"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    className={COLUNA_LARGA}
                  >
                    Data
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="tipo"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    className={COLUNA_LARGA}
                  >
                    Tipo
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="destino"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    className={COLUNA_MEDIA}
                  >
                    Destino
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="quantidade_km"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    align="right"
                    className={COLUNA_EXTRA}
                  >
                    KM
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="valor_calculado"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    align="right"
                    className={COLUNA_LARGA}
                  >
                    Valor (R$)
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="status"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    className={COLUNA_LARGA}
                  >
                    Status
                  </CabecalhoOrdenavel>
                  <TableHead className="text-right">
                    <span className={SO_ESTREITA}>Valor e ações</span>
                    <span className="hidden @4xl/tabela:inline">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <AnalistaCell nome={d.usuario_nome}>
                        {formatarData(d.data)}
                        <TipoBadge tipo={d.tipo} />
                        <StatusBadge status={d.status} />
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
                    <TableCell className={cn("text-muted-foreground", COLUNA_MEDIA)}>
                      <span className="block max-w-44 truncate" title={d.destino}>
                        {d.destino}
                      </span>
                    </TableCell>
                    <TableCell className={cn("text-right tabular-nums", COLUNA_EXTRA)}>
                      {formatarKm(d.quantidade_km)}
                    </TableCell>
                    <TableCell
                      className={cn("text-right font-medium tabular-nums", COLUNA_LARGA)}
                    >
                      {formatarBRL(d.valor_calculado)}
                    </TableCell>
                    <TableCell className={COLUNA_LARGA}>
                      <StatusBadge status={d.status} />
                    </TableCell>
                    <TableCell className="max-sm:pl-0">
                      <p className={cn("text-right font-medium tabular-nums", SO_ESTREITA)}>
                        {formatarBRL(d.valor_calculado)}
                      </p>
                      <AuditoriaAcoes
                        despesa={d}
                        taxas={taxas}
                        clientes={clientes}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <MostrarMais
              visiveis={visiveis.length}
              total={ordenadas.length}
              onMostrar={mostrarMais}
              nota="O arquivo exportado traz todas."
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
