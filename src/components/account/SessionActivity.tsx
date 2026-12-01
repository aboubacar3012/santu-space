"use client";

import { useEffect, useState } from "react";
import { fr } from "@/i18n/fr";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

export function SessionActivity() {
  const router = useRouter();
  const client = useQueryClient();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let running = false;
    let pending = false;
    let lastAttempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function renew() {
      pending = false;
      running = true;
      lastAttempt = Date.now();
      try {
        const session = await client.fetchQuery({
          queryKey: ["auth", "session"], staleTime: 0, gcTime: 0, retry: false,
          queryFn: async () => {
            const response = await fetch("/api/auth/get-session", { cache: "no-store" });
            if (!response.ok) throw new Error("Session indisponible.");
            return response.json() as Promise<unknown>;
          },
        });
        if (!session && active) { client.clear(); router.replace("/auth"); router.refresh(); return; }
        if (active) setFailed(false);
      } catch {
        if (active) setFailed(true);
      } finally {
        running = false;
        if (pending && active) activity();
      }
    }

    function activity() {
      pending = true;
      if (running || timer) return;
      const delay = Math.max(0, 1000 - (Date.now() - lastAttempt));
      if (delay === 0) void renew();
      else timer = setTimeout(() => { timer = undefined; void renew(); }, delay);
    }

    const unauthorized = () => { client.clear(); router.replace("/auth"); router.refresh(); };
    window.addEventListener("pointerdown", activity);
    window.addEventListener("keydown", activity);
    window.addEventListener("wheel", activity, { passive: true });
    window.addEventListener("touchmove", activity, { passive: true });
    window.addEventListener("santu:unauthorized", unauthorized);
    activity();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      window.removeEventListener("pointerdown", activity);
      window.removeEventListener("keydown", activity);
      window.removeEventListener("wheel", activity);
      window.removeEventListener("touchmove", activity);
      window.removeEventListener("santu:unauthorized", unauthorized);
    };
  }, [client, router]);

  return failed ? <div className="offline-banner" role="alert">{fr.auth.sessionError}</div> : null;
}
