import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gerador de PTD - SENAC",
  description: "Gera Plano de Trabalho Docente (PTD) a partir da UC usando IA (BYOK).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen antialiased text-slate-900">{children}</body>
    </html>
  );
}
