"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar as CalendarIcon, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import {
  criarDespesa,
  editarDespesa,
  editarDespesaAdmin,
} from "@/app/actions/despesas-actions";
import {
  ClienteCombobox,
  type OpcaoCliente,
} from "@/components/ClienteCombobox";
import { useEmpresaExibida } from "@/components/EmpresaAtiva";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";
import { calcularPrevia, passaDeDuasCasas, VALOR_MAXIMO } from "@/lib/calculo";
import { DIAS_RETROATIVOS, limitesDataDespesa } from "@/lib/datas";
import {
  categoriaDe,
  exigeCliente,
  exigeDescricao,
  OPCOES_CATEGORIA,
  OPCOES_POR_CATEGORIA,
  permiteCliente,
  usaClienteAvulso,
  usaKm,
  usaTrajetoCliente,
  usaTrajetoTexto,
  usaValorDeclarado,
} from "@/lib/despesas-tipos";
import { formatarBRL } from "@/lib/format";
import type {
  CategoriaDespesa,
  ConfiguracoesTaxas,
  Despesa,
  TipoDespesa,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/** Campos com erro, na ordem da tela. O nome é também o `id` do elemento. */
const CAMPOS = [
  "data",
  "categoria",
  "tipo",
  "origem",
  "cliente",
  "km",
  "valor",
  "descricao",
] as const;

type Campo = (typeof CAMPOS)[number];
type Erros = Partial<Record<Campo, string>>;

/** De/para entre os campos validados na Server Action e os do formulário. */
const CAMPO_SERVIDOR: Record<string, Campo> = {
  data: "data",
  tipo: "tipo",
  origem_cliente_id: "origem",
  cliente_id: "cliente",
  quantidade_km: "km",
  valor_declarado: "valor",
  descricao: "descricao",
};

const ERRO_LIMITE = "Valor acima do limite permitido.";

/** Erro de um campo numérico, ou `undefined` se cabe na coluna `numeric(10,2)`. */
function erroDeNumero(texto: string, mensagemVazio: string): string | undefined {
  const n = Number(texto);
  if (!(n > 0)) return mensagemVazio;
  if (n > VALOR_MAXIMO) return ERRO_LIMITE;
  if (passaDeDuasCasas(texto)) return "Use no máximo duas casas decimais, sem ponto de milhar.";
}

/** Leva o foco ao primeiro campo inválido, centralizado para não ficar sob o cabeçalho. */
function focarPrimeiroErro(erros: Erros) {
  const campo = CAMPOS.find((c) => erros[c]);
  const elemento = campo && document.getElementById(campo);
  if (!elemento) return;
  elemento.focus({ preventScroll: true });
  elemento.scrollIntoView({ block: "center" });
}

function ErroCampo({ campo, erros }: { campo: Campo; erros: Erros }) {
  if (!erros[campo]) return null;
  return (
    <p id={`${campo}-erro`} role="alert" className="text-sm text-destructive">
      {erros[campo]}
    </p>
  );
}

// Origem/destino em texto vêm mapeados como "—" quando nulos (ver mappers).
const semTraco = (v: string | undefined) => (v && v !== "—" ? v : "");

/**
 * Abre o calendário com o foco no dia escolhido, ou em hoje. O `initialFocus` dele não serve:
 * o Radix leva o foco a "Mês anterior" e, na edição, o painel lateral o toma de volta.
 */
function focarDia(evento: Event) {
  const dia = (evento.currentTarget as HTMLElement).querySelector<HTMLElement>(
    'button[name="day"][tabindex="0"]',
  );
  if (!dia) return;
  evento.preventDefault();
  dia.focus();
}

/**
 * Formulário de lançamento de deslocamentos e despesas gerais.
 *
 * Fluxo encadeado de selects:
 *   1) Categoria (Deslocamento | Despesa) — controle visual.
 *   2) Tipo — opções conforme a categoria.
 *   3) Campos finais (KM, Origem/Destino, Cliente, Descrição, Valor) aparecem
 *      conforme o tipo (regras centralizadas em `lib/despesas-tipos.ts`).
 *
 * O valor financeiro NUNCA é confiado do cliente: o back-end recalcula por taxa
 * (deslocamentos) ou copia o valor declarado (despesas). A prévia aqui é só UX.
 *
 * Reutilizável para EDIÇÃO (`despesa` preenchida) e para edição administrativa
 * (`comoAdmin`).
 */
export function FormularioDespesa({
  taxas,
  clientes,
  despesa,
  onSucesso,
  onPendente,
  comoAdmin = false,
  mostrarEmpresa = false,
}: {
  taxas: ConfiguracoesTaxas;
  clientes: OpcaoCliente[];
  despesa?: Despesa;
  onSucesso?: () => void;
  /**
   * Avisa quando um envio começa e termina, para o painel que contém o formulário não
   * fechar no meio. Passe uma função estável (um `setState`).
   */
  onPendente?: (pendente: boolean) => void;
  /** Uso pela gestão: a edição não filtra por dono e o retorno é à área de gestão. */
  comoAdmin?: boolean;
  /** Diz em qual empresa o lançamento entra. Para quem participa de mais de uma. */
  mostrarEmpresa?: boolean;
}) {
  const editando = despesa !== undefined;
  const empresa = useEmpresaExibida();

  // Na edição de MOTO/CARRO, a origem foi salva como TEXTO (nome do cliente);
  // recupera o id correspondente para pré-selecionar o combobox.
  const origemInicial =
    despesa && usaTrajetoCliente(despesa.tipo)
      ? (clientes.find((c) => c.nome === despesa.origem)?.id ?? null)
      : null;

  const [data, setData] = useState(despesa?.data ?? "");
  const [popoverAberto, setPopoverAberto] = useState(false);
  const [categoria, setCategoria] = useState<CategoriaDespesa | "">(
    despesa ? categoriaDe(despesa.tipo) : "",
  );
  const [tipo, setTipo] = useState<TipoDespesa | "">(despesa?.tipo ?? "");
  const [origemId, setOrigemId] = useState<string | null>(origemInicial);
  const [clienteId, setClienteId] = useState<string | null>(
    despesa?.cliente_id ?? null,
  );
  // Origem/destino em texto livre (pedágio/estacionamento/passagem).
  const [origemTexto, setOrigemTexto] = useState(
    despesa && usaTrajetoTexto(despesa.tipo) ? semTraco(despesa.origem) : "",
  );
  const [destinoTexto, setDestinoTexto] = useState(
    despesa && usaTrajetoTexto(despesa.tipo) ? semTraco(despesa.destino) : "",
  );
  const [km, setKm] = useState(
    despesa && despesa.quantidade_km > 0 ? String(despesa.quantidade_km) : "",
  );
  const [valorDeclarado, setValorDeclarado] = useState(
    despesa?.valor_declarado != null ? String(despesa.valor_declarado) : "",
  );
  const [descricao, setDescricao] = useState(despesa?.descricao ?? "");

  const [erros, setErros] = useState<Erros>({});
  const [enviando, startTransition] = useTransition();
  const [mostrarModalContinuar, setMostrarModalContinuar] = useState(false);
  const router = useRouter();

  useEffect(() => {
    onPendente?.(enviando);
    // No sucesso o painel fecha e desmonta o formulário ainda com o envio pendente.
    return () => onPendente?.(false);
  }, [enviando, onPendente]);

  // Janela de datas, a mesma do servidor. A edição aceita um ano para não travar
  // despesas antigas já registradas.
  const { hoje, minCriacao, minEdicao } = limitesDataDespesa();
  const dataMinima = editando ? minEdicao : minCriacao;

  // Visibilidade dos campos finais conforme o tipo escolhido.
  const temTipo = tipo !== "";
  const mostrarKm = temTipo && usaKm(tipo);
  const mostrarTrajetoCliente = temTipo && usaTrajetoCliente(tipo);
  const mostrarTrajetoTexto = temTipo && usaTrajetoTexto(tipo);
  const mostrarClienteAvulso = temTipo && usaClienteAvulso(tipo);
  const clienteObrigatorio = temTipo && exigeCliente(tipo);
  const mostrarValor = temTipo && usaValorDeclarado(tipo);
  // A descrição vale para todos os tipos, inclusive deslocamentos.
  const mostrarDescricao = temTipo;
  // Nos tipos de DESPESA a descrição é OBRIGATÓRIA (detalhar o gasto).
  const descricaoObrigatoria = temTipo && exigeDescricao(tipo);

  const faltaCadastrarClientes =
    clientes.length === 0 && (mostrarTrajetoCliente || clienteObrigatorio);

  const opcoesTipo = categoria ? OPCOES_POR_CATEGORIA[categoria] : [];

  const previa = useMemo(() => {
    if (tipo === "") return null;
    const kmNum = Number(km) || 0;
    const valorNum = Number(valorDeclarado) || 0;
    return calcularPrevia(tipo, kmNum, taxas, valorNum);
  }, [tipo, km, valorDeclarado, taxas]);

  function validar(): Erros {
    const e: Erros = {};
    if (!data) {
      e.data = "Informe a data.";
    } else if (data > hoje) {
      e.data = "A data não pode ser no futuro.";
    } else if (data < dataMinima) {
      e.data = editando
        ? "A data não pode ter mais de 1 ano no passado."
        : `A data não pode ter mais de ${DIAS_RETROATIVOS} dias no passado.`;
    }
    if (categoria === "") {
      e.categoria = "Selecione a categoria.";
      return e;
    }
    if (tipo === "") {
      e.tipo = "Selecione o tipo.";
      return e;
    }
    if (mostrarKm) {
      e.km = erroDeNumero(km, "Informe uma quilometragem maior que zero.");
      // KM e taxa cabem na coluna, mas o produto pode não caber.
      if (!e.km && previa !== null && previa > VALOR_MAXIMO) e.km = ERRO_LIMITE;
    }
    // Trajeto por cliente (Moto/Carro): origem E destino são obrigatórios.
    if (mostrarTrajetoCliente) {
      if (!origemId) e.origem = "Selecione a origem.";
      if (!clienteId) e.cliente = "Selecione o cliente (destino).";
    }
    if (clienteObrigatorio && !clienteId) {
      e.cliente = "Selecione o cliente.";
    }
    if (mostrarValor) {
      e.valor = erroDeNumero(valorDeclarado, "Informe um valor maior que zero.");
    }
    if (descricaoObrigatoria && descricao.trim() === "") {
      e.descricao = "Descreva a despesa.";
    }
    return e;
  }

  function limpar() {
    setData("");
    setCategoria("");
    setTipo("");
    setOrigemId(null);
    setClienteId(null);
    setOrigemTexto("");
    setDestinoTexto("");
    setKm("");
    setValorDeclarado("");
    setDescricao("");
  }

  // Trocar de categoria zera o tipo (o 2º select recarrega) e os campos finais.
  function onCategoriaChange(v: string) {
    setCategoria(v as CategoriaDespesa);
    setTipo("");
    setOrigemId(null);
    setClienteId(null);
    setOrigemTexto("");
    setDestinoTexto("");
    setKm("");
    setValorDeclarado("");
    manterSoErroDaData();
  }

  function onTipoChange(v: string) {
    setTipo(v as TipoDespesa);
    manterSoErroDaData();
  }

  // Outra categoria ou tipo mostra outros campos: os erros deles deixam de valer.
  function manterSoErroDaData() {
    setErros((atuais) => ({ data: atuais.data }));
  }

  function mostrarErros(novos: Erros) {
    setErros(novos);
    focarPrimeiroErro(novos);
  }

  /** Atributos de acessibilidade do controle de um campo. */
  function ariaErro(campo: Campo) {
    return {
      "aria-invalid": Boolean(erros[campo]),
      "aria-describedby": erros[campo] ? `${campo}-erro` : undefined,
    };
  }

  function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (enviando) return; // previne duplo clique

    const novosErros = validar();
    mostrarErros(novosErros);
    if (tipo === "" || CAMPOS.some((campo) => novosErros[campo])) return;

    // Monta o FormData enviado à action. O `valor_calculado` NÃO é enviado —
    // o servidor recalcula (taxa) ou copia o valor declarado.
    const fd = new FormData();
    fd.set("empresa", empresa.id);
    if (editando) fd.set("id", despesa.id);
    fd.set("data", data);
    fd.set("tipo", tipo);

    if (mostrarKm) fd.set("quantidade_km", km);
    if (mostrarTrajetoCliente) {
      if (origemId) fd.set("origem_cliente_id", origemId);
      if (clienteId) fd.set("cliente_id", clienteId);
    }
    if (mostrarTrajetoTexto) {
      if (origemTexto.trim()) fd.set("origem", origemTexto.trim());
      if (destinoTexto.trim()) fd.set("destino", destinoTexto.trim());
    }
    if (mostrarClienteAvulso && clienteId) fd.set("cliente_id", clienteId);
    if (mostrarValor) fd.set("valor_declarado", valorDeclarado);
    // Sempre enviamos `descricao` (mesmo vazia) para permitir limpar o texto na
    // edição — o servidor grava null quando vier em branco.
    if (mostrarDescricao) fd.set("descricao", descricao.trim());

    startTransition(async () => {
      const resultado = await executarAcao(() =>
        editando
          ? (comoAdmin ? editarDespesaAdmin : editarDespesa)(fd)
          : criarDespesa(fd),
      );
      if (resultado.ok) {
        if (editando) {
          toast.success("Despesa atualizada.");
          onSucesso?.();
        } else {
          toast.success("Lançamento registrado com sucesso.");
          // Antes do diálogo: fechá-lo de qualquer jeito não pode devolver o formulário
          // preenchido, pronto para registrar a mesma despesa de novo.
          limpar();
          setMostrarModalContinuar(true);
        }
        return;
      }

      const doServidor: Erros = {};
      let semCampo: string | undefined;
      for (const [campo, msg] of Object.entries(resultado.fieldErrors ?? {})) {
        const noFormulario = CAMPO_SERVIDOR[campo];
        if (noFormulario) doServidor[noFormulario] = msg;
        else semCampo ??= msg;
      }
      avisarErro(semCampo ?? resultado.error);
      mostrarErros(doServidor);
    });
  }

  const clientePermitido = temTipo && permiteCliente(tipo);

  return (
    <>
      {/* `noValidate`: a validação própria mostra a mensagem junto do campo. */}
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {mostrarEmpresa && (
          <p className="text-sm text-muted-foreground">
            Lançamento para{" "}
            <strong className="font-medium wrap-anywhere text-foreground">
              {empresa.nome}
            </strong>
          </p>
        )}

        <div className="grid gap-2">
          <Label htmlFor="data">Data</Label>
          <Popover open={popoverAberto} onOpenChange={setPopoverAberto}>
            <PopoverTrigger asChild>
              <Button
                id="data"
                variant="outline"
                type="button"
                className={cn(
                  "h-11 w-full justify-start border-input bg-transparent px-3 text-left font-normal",
                  !data && "text-muted-foreground",
                )}
                aria-invalid={Boolean(erros.data)}
                // O rótulo substitui o conteúdo do botão no nome acessível.
                aria-describedby={erros.data ? "data-valor data-erro" : "data-valor"}
              >
                <CalendarIcon className="mr-2 size-4 text-muted-foreground" />
                <span id="data-valor">
                  {data
                    ? format(parseISO(data), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                    : "Selecione a data"}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-auto p-0"
              align="start"
              onOpenAutoFocus={focarDia}
            >
              <Calendar
                mode="single"
                selected={data ? parseISO(data) : undefined}
                onSelect={(date) => {
                  if (date) {
                    setData(format(date, "yyyy-MM-dd"));
                    setPopoverAberto(false);
                  }
                }}
                fromDate={parseISO(dataMinima)}
                toDate={parseISO(hoje)}
                today={parseISO(hoje)}
                defaultMonth={parseISO(data || hoje)}
              />
            </PopoverContent>
          </Popover>
          <ErroCampo campo="data" erros={erros} />
        </div>

        {/* 1º select: Categoria (apenas controle visual do fluxo). */}
        <div className="grid gap-2">
          <Label htmlFor="categoria">Categoria</Label>
          <Select value={categoria} onValueChange={onCategoriaChange}>
            <SelectTrigger id="categoria" className="h-11!" {...ariaErro("categoria")}>
              <SelectValue placeholder="Selecione a categoria" />
            </SelectTrigger>
            <SelectContent>
              {OPCOES_CATEGORIA.map((o) => (
                <SelectItem key={o.valor} value={o.valor}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ErroCampo campo="categoria" erros={erros} />
        </div>

        {/* 2º select: Tipo — só aparece após escolher a categoria. */}
        {categoria !== "" && (
          <div className="grid gap-2">
            <Label htmlFor="tipo">Tipo</Label>
            <Select value={tipo} onValueChange={onTipoChange}>
              <SelectTrigger id="tipo" className="h-11!" {...ariaErro("tipo")}>
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                {opcoesTipo.map((o) => (
                  <SelectItem key={o.valor} value={o.valor}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ErroCampo campo="tipo" erros={erros} />
          </div>
        )}

        {faltaCadastrarClientes && (
          <p className="rounded-lg border border-border bg-muted p-3 text-sm">
            Este tipo exige um cliente, e a empresa ainda não tem nenhum cadastrado.{" "}
            {comoAdmin ? (
              <Link
                href="/admin/clientes"
                className="font-medium text-primary underline underline-offset-4"
              >
                Cadastrar cliente
              </Link>
            ) : (
              "Peça à gestão da empresa para cadastrar os clientes."
            )}
          </p>
        )}

        {/* Trajeto por CLIENTE (Moto/Carro): origem e destino são clientes. */}
        {mostrarTrajetoCliente && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="origem">Origem</Label>
              <ClienteCombobox
                id="origem"
                clientes={clientes}
                value={origemId}
                onChange={setOrigemId}
                placeholder="Selecione a origem"
                invalid={Boolean(erros.origem)}
                ariaDescribedBy={ariaErro("origem")["aria-describedby"]}
              />
              <ErroCampo campo="origem" erros={erros} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cliente">Cliente (destino)</Label>
              <ClienteCombobox
                id="cliente"
                clientes={clientes}
                value={clienteId}
                onChange={setClienteId}
                placeholder="Selecione o cliente"
                invalid={Boolean(erros.cliente)}
                ariaDescribedBy={ariaErro("cliente")["aria-describedby"]}
              />
              <ErroCampo campo="cliente" erros={erros} />
            </div>
          </div>
        )}

        {/* Trajeto por TEXTO (pedágio/estacionamento/passagem). */}
        {mostrarTrajetoTexto && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="origem-texto">Origem (opcional)</Label>
              <Input
                id="origem-texto"
                value={origemTexto}
                onChange={(e) => setOrigemTexto(e.target.value)}
                placeholder="Ex.: São Paulo"
                className="h-11"
                maxLength={200}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="destino-texto">Destino (opcional)</Label>
              <Input
                id="destino-texto"
                value={destinoTexto}
                onChange={(e) => setDestinoTexto(e.target.value)}
                placeholder="Ex.: Campinas"
                className="h-11"
                maxLength={200}
              />
            </div>
          </div>
        )}

        {/* Quilometragem (Moto/Carro). */}
        {mostrarKm && (
          <div className="grid gap-2">
            <Label htmlFor="km">Quilometragem (KM)</Label>
            <Input
              id="km"
              type="number"
              inputMode="decimal"
              min="0"
              max={VALOR_MAXIMO}
              step="0.1"
              value={km}
              onChange={(e) => setKm(e.target.value)}
              placeholder="0,0"
              className="h-11 tabular-nums"
              {...ariaErro("km")}
            />
            <ErroCampo campo="km" erros={erros} />
          </div>
        )}

        {/* Cliente avulso (tipos de despesa que aceitam cliente). */}
        {mostrarClienteAvulso && (
          <div className="grid gap-2">
            <Label htmlFor="cliente">
              Cliente{clienteObrigatorio ? "" : " (opcional)"}
            </Label>
            <ClienteCombobox
              id="cliente"
              clientes={clientes}
              value={clienteId}
              onChange={setClienteId}
              placeholder="Selecione o cliente"
              invalid={Boolean(erros.cliente)}
              ariaDescribedBy={ariaErro("cliente")["aria-describedby"]}
            />
            <ErroCampo campo="cliente" erros={erros} />
          </div>
        )}

        {/* Valor declarado (tipos de despesa). */}
        {mostrarValor && (
          <div className="grid gap-2">
            <Label htmlFor="valor">Valor (R$)</Label>
            <Input
              id="valor"
              type="number"
              inputMode="decimal"
              min="0"
              max={VALOR_MAXIMO}
              step="0.01"
              value={valorDeclarado}
              onChange={(e) => setValorDeclarado(e.target.value)}
              placeholder="0,00"
              className="h-11 tabular-nums"
              {...ariaErro("valor")}
            />
            <ErroCampo campo="valor" erros={erros} />
          </div>
        )}

        {/* Descrição (persistida, todos os tipos): detalha hotel, item, motivo,
          ou observações do deslocamento. */}
        {mostrarDescricao && (
          <div className="grid gap-2">
            <Label htmlFor="descricao">
              Descrição{descricaoObrigatoria ? "" : " (opcional)"}
            </Label>
            <Textarea
              id="descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Detalhes adicionais (hotel, item comprado, motivo do almoço…)."
              rows={3}
              maxLength={1000}
              {...ariaErro("descricao")}
            />
            <ErroCampo campo="descricao" erros={erros} />
          </div>
        )}

        {/* Prévia do reembolso em destaque, recalculada em tempo real. */}
        {previa !== null && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-primary/20 bg-accent px-5 py-4">
            <div className="flex items-center gap-2 text-sm font-medium text-accent-foreground">
              <Sparkles className="size-4" />
              {clientePermitido || mostrarValor || mostrarKm
                ? "Prévia do reembolso"
                : "Valor do reembolso"}
            </div>
            <span
              aria-live="polite"
              className="min-w-0 text-2xl font-extrabold tracking-tight wrap-anywhere tabular-nums text-primary"
            >
              {formatarBRL(previa)}
            </span>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Valor estimado: o sistema refaz o cálculo ao gravar. Não é preciso
          anexar comprovantes.
        </p>

        <Button type="submit" className="h-11 w-full sm:w-auto" disabled={enviando}>
          {enviando ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              {editando ? "Salvando..." : "Registrando..."}
            </>
          ) : editando ? (
            "Salvar Alterações"
          ) : (
            "Registrar Lançamento"
          )}
        </Button>
      </form>

      <AlertDialog open={mostrarModalContinuar} onOpenChange={setMostrarModalContinuar}>
        <AlertDialogContent
          // Sem gatilho para onde voltar, o foco cairia no início da página. O
          // formulário já está limpo: recomeça pelo primeiro campo.
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            document.getElementById("data")?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Adicionar outra despesa?</AlertDialogTitle>
            <AlertDialogDescription>
              A despesa foi registrada com sucesso. Deseja adicionar mais uma despesa ou voltar para o início?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="h-11 sm:h-8"
              onClick={() => {
                if (onSucesso) {
                  onSucesso();
                } else {
                  router.push(comoAdmin ? "/admin/dashboard" : "/analista/dashboard");
                }
              }}
            >
              Não, voltar
            </AlertDialogCancel>
            <AlertDialogAction className="h-11 sm:h-8">
              Sim, adicionar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
