import type { ReactNode } from "react";
import { fr } from "@/i18n/fr";

export function Loader({ children, label = fr.state.loading, className }: {
  children?: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div className={className} role="status" aria-busy="true">
      {children ? <><span className="sr-only">{label}</span>{children}</> : label}
    </div>
  );
}
