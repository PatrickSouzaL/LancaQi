"use client";

import { useId, useState } from "react";
import { Bike, Car } from "lucide-react";

import { TAXAS_DEMO } from "@/components/landing/dados";
import { calcularPrevia } from "@/lib/calculo";
import { formatarBRL, formatarKm } from "@/lib/format";
import { cn } from "@/lib/utils";

const VEICULOS = [
  { tipo: "CARRO", rotulo: "Carro", icone: Car, taxa: TAXAS_DEMO.taxa_km_carro },
  { tipo: "MOTO", rotulo: "Moto", icone: Bike, taxa: TAXAS_DEMO.taxa_km_moto },
] as const;

/** Mesmo cálculo do lançamento, com taxas de exemplo. */
export function CalculadoraKm() {
  const id = useId();
  const [tipo, setTipo] = useState<"CARRO" | "MOTO">("CARRO");
  const [km, setKm] = useState(36);
  const { taxa } = VEICULOS.find((v) => v.tipo === tipo)!;

  return (
    <div>
      <fieldset>
        <legend className="text-sm font-medium">Veículo</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {VEICULOS.map(({ tipo: valor, rotulo, icone: Icone }) => (
            <label
              key={valor}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors",
                "has-focus-visible:ring-3 has-focus-visible:ring-ring/75",
                tipo === valor
                  ? "border-primary bg-accent text-accent-foreground"
                  : "hover:bg-muted",
              )}
            >
              <input
                type="radio"
                name={`${id}-veiculo`}
                value={valor}
                checked={tipo === valor}
                onChange={() => setTipo(valor)}
                className="sr-only"
              />
              <Icone className="size-4" aria-hidden />
              {rotulo}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 flex items-baseline justify-between">
        <label htmlFor={`${id}-km`} className="text-sm font-medium">
          Distância
        </label>
        <span className="text-sm tabular-nums">{formatarKm(km)}</span>
      </div>
      <input
        id={`${id}-km`}
        type="range"
        min={1}
        max={200}
        value={km}
        onChange={(e) => setKm(Number(e.target.value))}
        aria-valuetext={formatarKm(km)}
        className="mt-1 h-11 w-full cursor-pointer accent-primary"
      />

      <p className="mt-3 flex items-baseline justify-between gap-4 border-t pt-4">
        <span className="text-sm text-muted-foreground tabular-nums">
          {formatarKm(km)} × {formatarBRL(taxa)}
        </span>
        <output
          htmlFor={`${id}-km`}
          className="text-3xl font-semibold tracking-tight tabular-nums"
        >
          {formatarBRL(calcularPrevia(tipo, km, TAXAS_DEMO))}
        </output>
      </p>
    </div>
  );
}
