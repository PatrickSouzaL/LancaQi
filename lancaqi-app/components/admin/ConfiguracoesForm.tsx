"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { salvarTaxas } from "@/app/actions/admin-actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";
import { passaDeDuasCasas, VALOR_MAXIMO } from "@/lib/calculo";
import { formatarBRL } from "@/lib/format";
import type { ConfiguracoesTaxas } from "@/lib/types";

/**
 * Formulário das taxas que governam o recálculo dos reembolsos. Edita a LINHA
 * da empresa em `configuracoes_taxas` (sempre UPDATE, nunca INSERT).
 *
 * ESCRITORIO é valor FIXO por dia; MOTO/CARRO são R$/km. A validação aqui é só
 * a primeira camada (UX): a Server Action revalida com Zod e confere o papel antes de
 * gravar, e todo `valor_calculado` é recalculado no servidor a partir destes parâmetros.
 *
 * Com `type="number"` o separador decimal segue o idioma do navegador (vírgula em pt-BR)
 * e `value` sempre vem com ponto. Texto que ele não entende chega como vazio, que aqui é
 * erro e nunca zero.
 */
type CampoTaxa = "valor_fixo_escritorio" | "taxa_km_moto" | "taxa_km_carro";

const CAMPOS: { campo: CampoTaxa; label: string; ajuda: string }[] = [
  {
    campo: "valor_fixo_escritorio",
    label: "Valor Fixo Escritório (R$)",
    ajuda: "Pago por dia presencial",
  },
  {
    campo: "taxa_km_moto",
    label: "Taxa KM Moto (R$/km)",
    ajuda: "Multiplicado pela distância",
  },
  {
    campo: "taxa_km_carro",
    label: "Taxa KM Carro (R$/km)",
    ajuda: "Multiplicado pela distância",
  },
];

export function ConfiguracoesForm({
  empresaId,
  configuracoes,
}: {
  /**
   * Empresa de onde vieram as taxas. Vem da página, e não do contexto do layout: este não
   * é refeito ao navegar, e gravar taxa não tem outro id que denuncie a troca.
   */
  empresaId: string;
  configuracoes: ConfiguracoesTaxas;
}) {
  const [valores, setValores] = useState<Record<CampoTaxa, string>>({
    valor_fixo_escritorio: String(configuracoes.valor_fixo_escritorio),
    taxa_km_moto: String(configuracoes.taxa_km_moto),
    taxa_km_carro: String(configuracoes.taxa_km_carro),
  });
  const [erros, setErros] = useState<Partial<Record<CampoTaxa, string>>>({});
  const [salvando, startTransition] = useTransition();

  function validar(valor: string): string | undefined {
    const numero = Number(valor);
    if (valor.trim() === "" || Number.isNaN(numero)) return "Informe um número.";
    if (numero < 0) return "O valor não pode ser negativo.";
    if (numero > VALOR_MAXIMO) return `O valor máximo é ${formatarBRL(VALOR_MAXIMO)}.`;
    if (passaDeDuasCasas(valor)) return "Use no máximo duas casas decimais, sem ponto de milhar.";
    return undefined;
  }

  function onChange(campo: CampoTaxa, valor: string) {
    setValores((prev) => ({ ...prev, [campo]: valor }));
    // Campo sem erro só é conferido no envio: apagar para redigitar não é engano, e o
    // leitor de tela anunciaria "Informe um número." a cada troca de valor.
    if (erros[campo]) setErros((prev) => ({ ...prev, [campo]: validar(valor) }));
  }

  function mostrarErros(novosErros: Partial<Record<CampoTaxa, string>>) {
    setErros(novosErros);
    const primeiro = CAMPOS.find(({ campo }) => novosErros[campo]);
    if (primeiro) document.getElementById(primeiro.campo)?.focus();
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (salvando) return;

    const novosErros: Partial<Record<CampoTaxa, string>> = {};
    for (const { campo } of CAMPOS) {
      const erro = validar(valores[campo]);
      if (erro) novosErros[campo] = erro;
    }
    mostrarErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    const fd = new FormData();
    fd.set("empresa", empresaId);
    fd.set("valor_fixo_escritorio", valores.valor_fixo_escritorio);
    fd.set("taxa_km_moto", valores.taxa_km_moto);
    fd.set("taxa_km_carro", valores.taxa_km_carro);

    startTransition(async () => {
      const resultado = await executarAcao(() => salvarTaxas(fd));
      if (resultado.ok) {
        toast.success("Taxas atualizadas com sucesso.");
        return;
      }
      avisarErro(resultado.error);
      if (resultado.fieldErrors) mostrarErros(resultado.fieldErrors);
    });
  }

  return (
    <Card className="max-w-2xl shadow-sm">
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col gap-(--card-spacing)"
      >
        <CardHeader>
          <CardTitle>Taxas de Reembolso</CardTitle>
          <CardDescription>
            Parâmetros usados no cálculo automático de todas as despesas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {CAMPOS.map(({ campo, label, ajuda }) => (
            <div key={campo} className="grid gap-2">
              <Label htmlFor={campo}>{label}</Label>
              <Input
                id={campo}
                type="number"
                step="0.01"
                min="0"
                max={VALOR_MAXIMO}
                inputMode="decimal"
                className="h-11"
                value={valores[campo]}
                onChange={(e) => onChange(campo, e.target.value)}
                aria-invalid={Boolean(erros[campo])}
                aria-describedby={`${campo}-${erros[campo] ? "erro" : "ajuda"}`}
              />
              {erros[campo] ? (
                <p
                  id={`${campo}-erro`}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {erros[campo]}
                </p>
              ) : (
                <p id={`${campo}-ajuda`} className="text-xs text-muted-foreground">
                  {ajuda}
                </p>
              )}
            </div>
          ))}
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={salvando} className="h-11">
            {salvando ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Salvando...
              </>
            ) : (
              "Salvar Configurações"
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
