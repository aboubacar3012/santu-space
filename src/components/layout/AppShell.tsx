"use client";

import { useEffect, useState, type ReactNode } from "react";
import { WifiOff } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { ToastProvider } from "@/components/shared/Toast";
import { fr } from "@/i18n/fr";
import { CommunityProvider } from "@/components/community/CommunityContext";
import { SessionActivity } from "@/components/account/SessionActivity";
import { QueryProvider } from "@/components/providers/QueryProvider";

export function AppShell({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <QueryProvider>
      <ToastProvider>
        <SessionActivity />
        {!online ? (
          <div className="offline-banner" role="status">
            <WifiOff size={16} />
            {fr.community.offline}
          </div>
        ) : null}
        <CommunityProvider>
          <AppHeader />
          <main className="page-shell">{children}</main>
        </CommunityProvider>
      </ToastProvider>
    </QueryProvider>
  );
}
