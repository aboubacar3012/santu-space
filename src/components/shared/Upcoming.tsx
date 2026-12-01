import type { ReactNode } from "react";

export function Upcoming({ children }: { children: ReactNode }) {
  return process.env.NODE_ENV === "production" ? null : children;
}
