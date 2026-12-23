import { unstable_rethrow } from "next/navigation";
import { toast } from "sonner";

/**
 * Chama uma Server Action a partir de um evento. Sem rede, ou com a aba aberta durante um
 * deploy, a chamada rejeita; dentro de `startTransition` isso derrubaria a página inteira
 * no error boundary e apagaria o formulário. Aqui vira um resultado de erro comum.
 */
export async function executarAcao<T extends { ok: boolean }>(
  acao: () => Promise<T>,
): Promise<T | { ok: false; error: string; fieldErrors?: undefined }> {
  try {
    return await acao();
  } catch (erro) {
    unstable_rethrow(erro);
    console.error("executarAcao: a chamada falhou.", erro);
    return {
      ok: false,
      error:
        "Sem resposta do servidor. Confira se a operação foi concluída antes de tentar de novo.",
    };
  }
}

/** Aviso de erro com saída: recusas por troca de empresa pedem recarregar a página. */
export function avisarErro(mensagem: string) {
  if (!mensagem.includes("Recarregue a página")) {
    toast.error(mensagem);
    return;
  }
  toast.error(mensagem, {
    duration: Infinity,
    action: { label: "Recarregar", onClick: () => window.location.reload() },
  });
}
