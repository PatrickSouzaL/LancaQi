"use client";

import { useRef, useState } from "react";
import { CalendarRange, X } from "lucide-react";
import { format, parse } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

const ISO = "yyyy-MM-dd";

/** Converte `YYYY-MM-DD` em `Date` local (evita o shift de fuso do `new Date(iso)`). */
function paraData(iso: string | null): Date | undefined {
  if (!iso) return undefined;
  const d = parse(iso, ISO, new Date());
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function rotularData(d: Date): string {
  return format(d, "dd/MM/yyyy", { locale: ptBR });
}

function paraISO(d: Date): string {
  return format(d, ISO);
}

function rotularIntervalo(range: DateRange | undefined): string | null {
  const { from, to } = range ?? {};
  if (from && to) return `${rotularData(from)} – ${rotularData(to)}`;
  if (from) return `A partir de ${rotularData(from)}`;
  if (to) return `Até ${rotularData(to)}`;
  return null;
}

/**
 * Seletor de período (intervalo de datas) com calendário. Componente controlado:
 * `de`/`ate` são ISO (`YYYY-MM-DD`) ou null; `onChange` devolve o intervalo em ISO.
 *
 * Com o calendário aberto, os cliques ficam em um rascunho local. Nas telas filtradas
 * pela URL, `de`/`ate` só mudam quando o servidor responde: sem o rascunho, um segundo
 * clique rápido perderia a data inicial. `onChange` sai ao completar o intervalo, ao
 * limpar, ou ao fechar só com o início ("a partir de").
 */
export function DateRangePicker({
  de,
  ate,
  onChange,
  className,
  placeholder = "Período",
}: {
  de: string | null;
  ate: string | null;
  onChange: (range: { de: string | null; ate: string | null }) => void;
  className?: string;
  placeholder?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [rascunho, setRascunho] = useState<DateRange | undefined>();
  const gatilho = useRef<HTMLButtonElement>(null);
  const isMobile = useIsMobile();

  const inicio = paraData(de);
  const fim = paraData(ate);
  const aplicado: DateRange | undefined =
    inicio || fim ? { from: inicio, to: fim } : undefined;
  const rotulo = rotularIntervalo(aberto ? rascunho : aplicado);

  function onOpenChange(abrir: boolean) {
    setAberto(abrir);
    if (abrir) {
      setRascunho(aplicado);
      return;
    }
    if (!rascunho?.from || rascunho.to) return;
    const novoInicio = paraISO(rascunho.from);
    if (novoInicio !== de || ate !== null) onChange({ de: novoInicio, ate: null });
  }

  function escolherDia(dia: Date) {
    // Sem início, ou com o intervalo já completo, o clique começa um novo.
    if (!rascunho?.from || rascunho.to) {
      setRascunho({ from: dia, to: undefined });
      return;
    }
    const [from, to] =
      dia < rascunho.from ? [dia, rascunho.from] : [rascunho.from, dia];
    setAberto(false);
    onChange({ de: paraISO(from), ate: paraISO(to) });
  }

  function limpar() {
    setAberto(false);
    onChange({ de: null, ate: null });
    // O botão de limpar some junto com o período: o foco volta para o gatilho.
    gatilho.current?.focus();
  }

  return (
    <div className={cn("relative h-8 w-fit", className)}>
      <Popover open={aberto} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <Button
            ref={gatilho}
            type="button"
            variant="outline"
            className={cn(
              "size-full justify-start border-input bg-transparent px-3 font-normal",
              !rotulo && "text-muted-foreground",
              aplicado && "pr-11 sm:pr-9",
            )}
            aria-label={rotulo ? `Período: ${rotulo}` : "Filtrar por período"}
          >
            <CalendarRange className="size-4 shrink-0 opacity-60" />
            <span className="truncate">{rotulo ?? placeholder}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-auto p-0"
          align="start"
          aria-label="Escolher período"
        >
          <Calendar
            mode="range"
            selected={rascunho}
            onSelect={(_intervalo, dia) => escolherDia(dia)}
            defaultMonth={inicio ?? fim}
            numberOfMonths={isMobile ? 1 : 2}
          />
        </PopoverContent>
      </Popover>
      {aplicado && (
        <Button
          type="button"
          variant="ghost"
          onClick={limpar}
          aria-label="Limpar período"
          className="absolute inset-y-0 right-0 h-full w-11 p-0 text-muted-foreground sm:w-9"
        >
          <X className="size-4" />
        </Button>
      )}
    </div>
  );
}
