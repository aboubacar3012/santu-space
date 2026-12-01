"use client";

import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.state.data !== undefined) console.error("Erreur d'actualisation des données.", error);
      },
    }),
  }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
