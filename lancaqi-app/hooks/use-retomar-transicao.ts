"use client";

import { useEffect, useReducer } from "react";

const INTERVALO_MS = 300;

/**
 * Contorna um defeito do React com Next 16.2: em build de produção, a transição de uma
 * Server Action que revalida a rota às vezes fica suspensa sem ser retomada, e o
 * resultado só aparece na próxima renderização. Enquanto houver pendência, renderiza de
 * novo em intervalos curtos; termina sozinho quando a transição conclui.
 *
 * Use onde o resultado precisa aparecer sem outra atualização por perto. Telas que
 * disparam toast ou fecham um diálogo já causam essa renderização.
 */
export function useRetomarTransicao(pendente: boolean) {
  const [, renderizar] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (!pendente) return;
    const id = setInterval(renderizar, INTERVALO_MS);
    return () => clearInterval(id);
  }, [pendente]);
}
