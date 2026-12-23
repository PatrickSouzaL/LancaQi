"use client";

import { useId, useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface OpcaoCliente {
  id: string;
  nome: string;
}

/** Ref da opção ativa: roda quando ela passa a ser a ativa, inclusive ao abrir a lista. */
function rolarAteVisivel(elemento: HTMLElement | null) {
  elemento?.scrollIntoView({ block: "nearest" });
}

/**
 * Combobox de cliente com busca: digita → filtra resultados parecidos
 * (case-insensitive); o valor só pode ser definido SELECIONANDO um item da
 * lista (não aceita texto livre).
 *
 * O foco fica no campo de busca; setas, Home e End movem a opção ativa, Enter escolhe e
 * Esc fecha.
 *
 * Componente controlado: `value` é o id do cliente selecionado (ou null).
 */
export function ClienteCombobox({
  clientes,
  value,
  onChange,
  placeholder = "Selecione um cliente",
  id,
  ariaLabel,
  ariaDescribedBy,
  invalid = false,
  disabled = false,
  incluirTodos = false,
  labelTodos = "Todos os clientes",
  triggerClassName,
}: {
  clientes: OpcaoCliente[];
  value: string | null;
  onChange: (id: string | null) => void;
  placeholder?: string;
  id?: string;
  /** Nome acessível, para quando não há um `<Label htmlFor>` apontando para `id`. */
  ariaLabel?: string;
  /** `id` da mensagem de erro do campo. */
  ariaDescribedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  /** Mostra uma opção "todos" (limpa o filtro → onChange(null)). Uso em filtros. */
  incluirTodos?: boolean;
  labelTodos?: string;
  /** Sobrescreve o estilo do gatilho (ex.: padronizar altura numa barra de filtros). */
  triggerClassName?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [indiceAtivo, setIndiceAtivo] = useState(0);
  const idBase = useId();
  const idLista = `${idBase}-lista`;
  const idOpcao = (indice: number) => `${idBase}-opcao-${indice}`;

  const selecionado = clientes.find((c) => c.id === value) ?? null;

  const opcoes = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (termo) return clientes.filter((c) => c.nome.toLowerCase().includes(termo));
    return incluirTodos ? [{ id: null, nome: labelTodos }, ...clientes] : clientes;
  }, [clientes, busca, incluirTodos, labelTodos]);

  const aviso =
    clientes.length === 0
      ? "Nenhum cliente cadastrado."
      : opcoes.length === 0
        ? "Não encontrado."
        : "";

  function onOpenChange(next: boolean) {
    if (next) {
      // Reabre sem busca e com a opção escolhida em destaque.
      setBusca("");
      const escolhido = clientes.findIndex((c) => c.id === value);
      setIndiceAtivo(escolhido < 0 ? 0 : escolhido + (incluirTodos ? 1 : 0));
    }
    setAberto(next);
  }

  function escolher(novoValor: string | null) {
    onChange(novoValor);
    setAberto(false);
  }

  function onTeclaNaBusca(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || opcoes.length === 0) return;
    const ultimo = opcoes.length - 1;
    switch (e.key) {
      case "ArrowDown":
        setIndiceAtivo(indiceAtivo >= ultimo ? 0 : indiceAtivo + 1);
        break;
      case "ArrowUp":
        setIndiceAtivo(indiceAtivo <= 0 ? ultimo : indiceAtivo - 1);
        break;
      case "Home":
        setIndiceAtivo(0);
        break;
      case "End":
        setIndiceAtivo(ultimo);
        break;
      case "Enter": {
        const opcao = opcoes[indiceAtivo];
        if (opcao) escolher(opcao.id);
        break;
      }
      default:
        return;
    }
    e.preventDefault();
  }

  return (
    // `modal`: dentro de um painel lateral, o bloqueio de rolagem dele também travaria a
    // lista, que é montada fora do painel.
    <Popover modal open={aberto} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-expanded={aberto}
          aria-invalid={invalid}
          disabled={disabled}
          onKeyDown={(e) => {
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            onOpenChange(true);
          }}
          className={cn(
            "h-11 w-full min-w-0 justify-between border-input bg-transparent px-3 font-normal",
            !selecionado && "text-muted-foreground",
            triggerClassName,
          )}
        >
          <span className="truncate">
            {selecionado ? selecionado.nome : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-(--radix-popover-trigger-width) min-w-56 p-0"
        align="start"
        aria-label={ariaLabel ?? placeholder}
      >
        <div className="border-b p-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={opcoes.length > 0}
              aria-controls={idLista}
              aria-activedescendant={
                opcoes[indiceAtivo] ? idOpcao(indiceAtivo) : undefined
              }
              autoComplete="off"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setIndiceAtivo(0);
              }}
              onKeyDown={onTeclaNaBusca}
              placeholder="Pesquisar cliente..."
              className="h-11 pl-8 md:h-9"
              aria-label="Pesquisar cliente"
            />
          </div>
        </div>
        <div
          id={idLista}
          role="listbox"
          aria-label="Clientes"
          hidden={opcoes.length === 0}
          className="max-h-60 overflow-y-auto p-1"
        >
          {opcoes.map((opcao, indice) => (
            <div
              key={opcao.id ?? "todos"}
              id={idOpcao(indice)}
              ref={indice === indiceAtivo ? rolarAteVisivel : undefined}
              role="option"
              aria-selected={opcao.id === value}
              onClick={() => escolher(opcao.id)}
              onMouseMove={() => setIndiceAtivo(indice)}
              className={cn(
                "flex min-h-11 cursor-default items-center justify-between gap-2 rounded-md px-2 py-2 text-sm md:min-h-9",
                indice === indiceAtivo && "bg-accent text-accent-foreground",
              )}
            >
              <span className="truncate">{opcao.nome}</span>
              {opcao.id === value && (
                <Check className="size-4 shrink-0 text-primary" />
              )}
            </div>
          ))}
        </div>
        {/* Sempre montado: o leitor de tela só anuncia mudanças de uma região existente. */}
        <p
          role="status"
          className={
            aviso ? "py-6 text-center text-sm text-muted-foreground" : "sr-only"
          }
        >
          {aviso}
        </p>
      </PopoverContent>
    </Popover>
  );
}
