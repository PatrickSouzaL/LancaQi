"use client";

import { ErrorState } from "@/components/ErrorState";

export default function AdminError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="p-4 md:p-8">
      <ErrorState
        error={error}
        tentar={retry}
        descricao="Não foi possível carregar esta área administrativa. Tente novamente."
      />
    </div>
  );
}
