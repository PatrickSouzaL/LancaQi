"use client";

import { ErrorState } from "@/components/ErrorState";

/** Telas fora das áreas restritas: landing, login, onboarding, convite. */
export default function RaizError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main className="flex flex-1 items-center justify-center">
      <ErrorState error={error} tentar={retry} />
    </main>
  );
}
