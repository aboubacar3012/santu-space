import type { Metadata } from "next";
import "./globals.css";
import { ThemeController } from "@/components/providers/Theme";
import { ServiceWorker } from "@/components/providers/ServiceWorker";

export const metadata: Metadata = {
  title: "Santu Space",
  description: "La plateforme pour apprendre, partager et grandir ensemble.",
  appleWebApp: { capable: true, title: "Santu Space", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning data-scroll-behavior="smooth">
      <body><ThemeController /><ServiceWorker />{children}</body>
    </html>
  );
}
