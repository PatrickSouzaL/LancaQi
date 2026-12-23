"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { criarCliente, editarCliente } from "@/app/actions/clientes-actions";
import { useEmpresaExibida } from "@/components/EmpresaAtiva";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";
import type { Cliente } from "@/lib/types";

type Campo = "nome" | "endereco" | "cnpj" | "telefone";
type Valores = Record<Campo, string>;
type Erros = Partial<Record<Campo, string>>;

/** Na ordem da tela. Os limites são os do Zod em `clientes-actions.ts`. */
const CAMPOS: {
  campo: Campo;
  label: string;
  limite: number;
  tipo?: "tel";
  placeholder: string;
}[] = [
  { campo: "nome", label: "Nome", limite: 255, placeholder: "Ex.: Acme Ltda." },
  { campo: "cnpj", label: "CNPJ", limite: 20, placeholder: "Opcional" },
  { campo: "endereco", label: "Endereço", limite: 500, placeholder: "Opcional" },
  { campo: "telefone", label: "Telefone", limite: 30, tipo: "tel", placeholder: "Opcional" },
];

const VAZIO: Valores = { nome: "", endereco: "", cnpj: "", telefone: "" };

function valoresDe(cliente?: Cliente): Valores {
  if (!cliente) return VAZIO;
  return {
    nome: cliente.nome,
    endereco: cliente.endereco ?? "",
    cnpj: cliente.cnpj ?? "",
    telefone: cliente.telefone ?? "",
  };
}

/**
 * Formulário de criação/edição de cliente em um Sheet lateral. Reutilizável:
 * sem `cliente` → modo criação; com `cliente` → modo edição (pré-preenchido).
 * O `children` é o gatilho (botão) renderizado via `SheetTrigger asChild`.
 *
 * Validação no cliente é a 1ª camada (UX); o servidor revalida com Zod e
 * papel, e a RLS é a barreira final.
 */
export function ClienteFormSheet({
  cliente,
  children,
}: {
  cliente?: Cliente;
  children: React.ReactNode;
}) {
  const editando = cliente !== undefined;
  const empresa = useEmpresaExibida();

  const [aberto, setAberto] = useState(false);
  const [valores, setValores] = useState<Valores>(valoresDe(cliente));
  const [interno, setInterno] = useState(cliente?.interno ?? false);
  const [erros, setErros] = useState<Erros>({});
  const [salvando, startTransition] = useTransition();

  function onOpenChange(next: boolean) {
    // Fechar durante o envio descartaria o que foi digitado se a action falhar.
    if (!next && salvando) return;
    // Reset ao abrir (evita estado residual) — feito no handler, não em efeito.
    if (next) {
      setValores(valoresDe(cliente));
      setInterno(cliente?.interno ?? false);
      setErros({});
    }
    setAberto(next);
  }

  function onChange(campo: Campo, valor: string) {
    setValores((prev) => ({ ...prev, [campo]: valor }));
    if (erros[campo]) setErros((prev) => ({ ...prev, [campo]: undefined }));
  }

  function validar(): Erros {
    const e: Erros = {};
    if (!valores.nome.trim()) e.nome = "Informe o nome.";
    return e;
  }

  function mostrarErros(novosErros: Erros) {
    setErros(novosErros);
    const primeiro = CAMPOS.find(({ campo }) => novosErros[campo]);
    if (primeiro) document.getElementById(primeiro.campo)?.focus();
  }

  function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (salvando) return;

    const novosErros = validar();
    mostrarErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    const fd = new FormData();
    fd.set("empresa", empresa.id);
    if (editando) fd.set("id", cliente.id);
    fd.set("nome", valores.nome.trim());
    fd.set("endereco", valores.endereco.trim());
    fd.set("cnpj", valores.cnpj.trim());
    fd.set("telefone", valores.telefone.trim());
    fd.set("interno", String(interno));

    startTransition(async () => {
      const resultado = await executarAcao(() =>
        editando ? editarCliente(fd) : criarCliente(fd),
      );

      if (resultado.ok) {
        toast.success(editando ? "Cliente atualizado." : "Cliente cadastrado.");
        setAberto(false);
        return;
      }

      avisarErro(resultado.error);
      if (resultado.fieldErrors) mostrarErros(resultado.fieldErrors);
    });
  }

  return (
    <Sheet open={aberto} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent
        className="flex flex-col sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{editando ? "Editar cliente" : "Novo cliente"}</SheetTitle>
          <SheetDescription>
            {editando
              ? "Atualize os dados do cliente."
              : "Cadastre um novo cliente. Apenas o nome é obrigatório."}
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4"
        >
          {CAMPOS.map(({ campo, label, limite, tipo, placeholder }) => (
            <div key={campo} className="grid gap-2">
              <Label htmlFor={campo}>
                {label}
                {campo === "nome" && (
                  <span className="text-destructive" aria-hidden>
                    *
                  </span>
                )}
              </Label>
              <Input
                id={campo}
                type={tipo}
                value={valores[campo]}
                onChange={(e) => onChange(campo, e.target.value)}
                placeholder={placeholder}
                maxLength={limite}
                className="h-11"
                autoFocus={campo === "nome"}
                aria-required={campo === "nome"}
                aria-invalid={Boolean(erros[campo])}
                aria-describedby={erros[campo] ? `${campo}-erro` : undefined}
              />
              {erros[campo] && (
                <p
                  id={`${campo}-erro`}
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {erros[campo]}
                </p>
              )}
            </div>
          ))}

          <div className="flex items-start gap-3">
            <Checkbox
              id="interno"
              checked={interno}
              onCheckedChange={(estado) => setInterno(estado === true)}
              aria-describedby="interno-ajuda"
              className="mt-0.5"
            />
            <div className="grid gap-1.5">
              <Label htmlFor="interno">Cliente interno</Label>
              <p id="interno-ajuda" className="text-xs text-muted-foreground">
                Fica oculto por padrão no resumo por cliente e nos relatórios do
                fechamento.
              </p>
            </div>
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="submit" disabled={salvando} className="h-11">
              {salvando ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Salvando...
                </>
              ) : editando ? (
                "Salvar Alterações"
              ) : (
                "Cadastrar Cliente"
              )}
            </Button>
            <SheetClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={salvando}
                className="h-11"
              >
                Cancelar
              </Button>
            </SheetClose>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
