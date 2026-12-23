"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * Toaster global: feedback padronizado das mutações.
 *
 * O app é forçado em tema claro (ver root layout), então não dependemos de
 * `next-themes`. As cores seguem os tokens do design system via CSS vars.
 */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      position="top-right"
      richColors
      closeButton
      containerAriaLabel="Notificações"
      toastOptions={{ closeButtonAriaLabel: "Fechar notificação" }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          // Um diálogo aberto desliga o ponteiro no resto da página; sem isto, os botões
          // do aviso não responderiam ao mouse.
          pointerEvents: "auto",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}
