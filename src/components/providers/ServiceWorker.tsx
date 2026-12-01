"use client";

import { useEffect } from "react";
import { fr } from "@/i18n/fr";

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error: unknown) => console.error(fr.pwa.registrationFailed, error));
  }, []);

  return null;
}
