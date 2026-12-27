"use client";

import type { ReactNode } from "react";

import { getGameEncyclopediaEntry, getGameTermShort, getGameTermTooltip } from "@/lib/ui/game-encyclopedia";

export { getGameTermTooltip } from "@/lib/ui/game-encyclopedia";

export function GameTerm({
  term,
  children,
  className,
}: {
  term: string;
  children?: ReactNode;
  className?: string;
}) {
  const tooltip = getGameTermTooltip(term);
  const entry = getGameEncyclopediaEntry(term);
  const openTerm = () => {
    if (!entry || typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("foundation:open-game-term", { detail: { termId: entry.id } }));
  };
  return (
    <span
      className={`game-term-help${className ? ` ${className}` : ""}`}
      role={entry ? "button" : undefined}
      tabIndex={entry ? 0 : undefined}
      data-game-term={entry?.id}
      title={tooltip ?? undefined}
      aria-label={tooltip ? `${term}: ${tooltip}` : term}
      onClick={openTerm}
      onKeyDown={(event) => {
        if (!entry || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        openTerm();
      }}
    >
      <span>{children ?? term}</span>
      {tooltip ? <span aria-hidden="true">?</span> : null}
    </span>
  );
}

/**
 * Hover-Text eines Kürzels aus dem Lexikon (Tutorial T1, 20.12.): für Spalten- und Chipköpfe, die ihr Kürzel selbst zeichnen
 * (POW, HEA, DET …). Eine Quelle für den Text: `lib/ui/game-encyclopedia.ts`. Ohne Lexikoneintrag gilt `fallback`.
 */
export function kuerzelTitel(kuerzel: string, fallback?: string): string | undefined {
  return getGameTermShort(kuerzel) ?? fallback;
}

/** Kürzel mit gepunkteter Unterlinie und Lexikon-Hover, ohne Dauer-„?“ (kompakt in Tabellenköpfen). */
export function KuerzelHover({ kuerzel, children, className }: { kuerzel: string; children?: ReactNode; className?: string }) {
  const entry = getGameEncyclopediaEntry(kuerzel);
  return (
    <span className={`kuerzel-hover${className ? ` ${className}` : ""}`} data-game-term={entry?.id} title={kuerzelTitel(kuerzel)}>
      {children ?? kuerzel}
    </span>
  );
}

/** „je ST“ mit Hinweis beim Darüberfahren (23.12.): eine Stelle für die Abkürzung „ST“ = Spieltag bei Gehältern. */
export function JeSpieltag({ lang = false }: { lang?: boolean } = {}) {
  return (
    <span className="kuerzel-hover" title="je ST = je Spieltag (ST). Der Betrag je Saison, auf die Spieltage verteilt.">
      {lang ? "je Spieltag" : "je ST"}
    </span>
  );
}
