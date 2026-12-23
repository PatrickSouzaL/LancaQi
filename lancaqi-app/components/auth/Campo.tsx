import { Label } from "@/components/ui/label";

export const idDoErro = (id: string) => `${id}-erro`;

/** Rótulo, campo e erro, na mesma disposição para texto e senha. */
export function Campo({
  id,
  label,
  extra,
  erro,
  vez,
  children,
}: {
  id: string;
  label: string;
  extra?: React.ReactNode;
  erro?: string;
  /** Muda a cada resposta: recria o erro para ele ser anunciado mesmo com o texto igual. */
  vez: number;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {extra}
      </div>
      {children}
      {erro && (
        <p key={vez} id={idDoErro(id)} role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
