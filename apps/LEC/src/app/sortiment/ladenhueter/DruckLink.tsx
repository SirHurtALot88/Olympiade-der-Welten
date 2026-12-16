import Link from "next/link";
import type { ReactNode } from "react";

/** Drucker-Symbol als Knopf: öffnet die Druckansicht (dort „Als PDF speichern“ oder drucken). */
export function DruckLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="bst-btn" href={href} target="_blank" title="Druckansicht öffnen" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 9V3h12v6" />
        <rect x="3" y="9" width="18" height="9" rx="2" />
        <path d="M6 14h12v7H6z" />
      </svg>
      {children}
    </Link>
  );
}
