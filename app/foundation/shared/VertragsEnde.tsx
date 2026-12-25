"use client";

import { bisEinschlText, vertragsEndeNaehe } from "@/lib/contracts/vertragsende";
import type { GameState } from "@/lib/data/olyDataTypes";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";

/** Farbe zum Vertragsende (docs/regeln/farbkonzept.md): laeuft aus rot, naechste Saison gelb, laenger ohne eigene Farbe. */
export function vertragsEndeFarbe(gameState: GameState | null | undefined, saison: number | null | undefined): string | undefined {
  const naehe = vertragsEndeNaehe(gameState, saison);
  return naehe === "diese" ? "var(--richtung-schlecht)" : naehe === "naechste" ? "var(--stufe-gelb)" : undefined;
}

/**
 * Das Ende eines Vertrags, wie es überall steht: „bis einschl. S4“ (Chris, 22.12.). Die Endsaison kommt aus `lib/contracts/vertragsende.ts`;
 * ohne Vertrag (`null`) steht `leer`. Die Farbe (rot/gelb) kommt überall von hier; `neutral` für Vergangenes (Transfer-Chronik).
 */
export default function VertragsEnde({
  saison,
  leer = "—",
  className,
  title,
  zweiteilig = false,
  neutral = false,
}: {
  saison: number | null | undefined;
  leer?: string;
  className?: string;
  title?: string;
  /** Kennzahl-Kacheln: „bis einschl.“ klein (`em`), die Saison groß. */
  zweiteilig?: boolean;
  neutral?: boolean;
}) {
  const gameState = useFoundationStateOptional()?.gameState ?? null;
  const farbe = neutral ? undefined : vertragsEndeFarbe(gameState, saison);
  return (
    <span
      className={className}
      style={{ whiteSpace: "nowrap", color: farbe }}
      title={title ?? (saison == null ? undefined : `Letzte Vertragssaison: S${saison}`)}
      data-testid="vertragsende"
    >
      {saison == null ? (
        leer
      ) : zweiteilig ? (
        <>
          <em>bis einschl.</em> S{saison}
        </>
      ) : (
        bisEinschlText(saison)
      )}
    </span>
  );
}
