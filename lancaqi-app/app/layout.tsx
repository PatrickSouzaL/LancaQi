import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getURLPublica } from "@/lib/url";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRICAO =
  "Reembolso de despesas e deslocamentos: lançamento em segundos, aprovação do gestor e fechamento por quinzena, sem planilha.";

export const metadata: Metadata = {
  metadataBase: getURLPublica(),
  title: {
    default: "LançaQi: reembolso de despesas e deslocamentos",
    template: "%s — LançaQi",
  },
  description: DESCRICAO,
  applicationName: "LançaQi",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "LançaQi",
    title: "LançaQi: reembolso de despesas e deslocamentos",
    description: DESCRICAO,
    url: "/",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Torna toda página dinâmica: uma página estática sai do build sem o nonce da CSP, e o
  // navegador bloquearia os scripts dela.
  await connection();

  return (
    <html
      lang="pt-BR"
      data-scroll-behavior="smooth"
      className={`light motion-safe:scroll-smooth ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans antialiased">
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster />
      </body>
    </html>
  );
}
