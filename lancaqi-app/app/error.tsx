"use client";

import { ErrorState } from "@/components/ErrorState";

/** Rotas fora das áreas restritas (onboarding, convite, raiz). */
export default function RaizError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <main className="flex flex-1 items-center justify-center">
      <ErrorState error={error} tentar={unstable_retry} />
    </main>
  );
}
