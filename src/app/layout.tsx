import type { Metadata } from "next";
import "./globals.css";
import { ThemeController } from "@/components/providers/Theme";

export const metadata: Metadata = {
  title: "Santu Space",
  description: "La plateforme pour apprendre, partager et grandir ensemble.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning data-scroll-behavior="smooth">
      <body><ThemeController />{children}</body>
    </html>
  );
}
