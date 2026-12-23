"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { toast } from "sonner";

interface EmpresaExibida {
  id: string;
  nome: string;
}

const Contexto = createContext<EmpresaExibida | null>(null);

const CHAVE = "lq:empresa-ativa";
const AVISO = "empresa-mudou";

/**
 * Diz às telas em qual empresa elas foram montadas e avisa quando a ativa muda em outra
 * aba. O aviso não recarrega sozinho: pode haver um lançamento pela metade.
 */
export function EmpresaAtivaProvider({
  empresa: { id, nome },
  children,
}: {
  empresa: EmpresaExibida;
  children: React.ReactNode;
}) {
  useEffect(() => {
    toast.dismiss(AVISO);
    // Sem armazenamento (modo restrito), resta a conferência do servidor.
    try {
      localStorage.setItem(CHAVE, id);
    } catch {
      return;
    }
    function aoMudar(evento: StorageEvent) {
      if (evento.key !== CHAVE || !evento.newValue) return;
      if (evento.newValue === id) {
        toast.dismiss(AVISO);
        return;
      }
      toast.warning("A empresa ativa mudou em outra aba.", {
        id: AVISO,
        description: `Esta tela ainda mostra dados de ${nome}.`,
        duration: Infinity,
        action: { label: "Recarregar", onClick: () => window.location.reload() },
      });
    }
    window.addEventListener("storage", aoMudar);
    return () => window.removeEventListener("storage", aoMudar);
  }, [id, nome]);

  return <Contexto value={{ id, nome }}>{children}</Contexto>;
}

/**
 * Empresa em que a tela atual foi montada, para enviar às actions. Fica presa à
 * montagem: um formulário preenchido na empresa A não pode passar a dizer B só porque o
 * layout foi renderizado de novo.
 */
export function useEmpresaExibida(): EmpresaExibida {
  const empresa = useContext(Contexto);
  if (!empresa) throw new Error("useEmpresaExibida exige EmpresaAtivaProvider.");
  const [exibida] = useState(empresa);
  return exibida;
}
