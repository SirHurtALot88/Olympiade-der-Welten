import type { ReactNode } from "react";

/**
 * Eingeklappter Erklärtext (Review 13.12.2026: „Erklärtexte einklappen“). Statt absatzlanger Hilfe mitten im Blick steht ein kleines
 * „? Erklärung“; ein Klick klappt den Text auf. Ohne Zustand und ohne JavaScript (details/summary), daher auch in Server-Komponenten nutzbar.
 */
export function Erklaerung({ children, titel = "Erklärung", className }: { children: ReactNode; titel?: string; className?: string }) {
  return (
    <details className={`erkl${className ? ` ${className}` : ""}`}>
      <summary>
        <i aria-hidden="true">?</i> {titel}
      </summary>
      <div className="erkl-text">{children}</div>
    </details>
  );
}
