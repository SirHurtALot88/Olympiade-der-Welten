/**
 * EINE Zaehlung des Spieltags fuer alle Anzeigen (Fehlerklasse 4, 20.12.).
 *
 * Vorher las jede Seite den Stand anders (Kopf: laufender Tag, Finanzen/Form-Bilanz: abgeschlossene Tage, Home/Ausruestung:
 * Tage mit angewendeter Vorschau + 1). Jetzt gilt:
 * - `abgeschlossen`: Tage, die fertig gewertet sind (Tag laeuft noch = currentMatchday - 1, Tag ist gewertet = currentMatchday).
 * - `laeuft`: der Tag, der gerade laeuft (sonst null: gewertet, Saisonende oder noch nicht begonnen).
 * Nur Anzeige, keine Wertung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

export type SpieltagStand = {
  abgeschlossen: number;
  laeuft: number | null;
  gesamt: number;
};

export function spieltagStand(gameState: Pick<GameState, "season" | "matchdayState">): SpieltagStand {
  const gesamt = Math.max(1, gameState.season.totalMatchdays ?? gameState.season.matchdayIds?.length ?? 20);
  const aktuell = gameState.season.currentMatchday ?? 1;
  const gewertet = gameState.matchdayState?.status === "resolved";
  const abgeschlossen = Math.max(0, Math.min(gesamt, aktuell - (gewertet ? 0 : 1)));
  const laeuft = !gewertet && abgeschlossen < gesamt ? abgeschlossen + 1 : null;
  return { abgeschlossen, laeuft, gesamt };
}

/** Kurzform fuer Kopfzeilen: „Spieltag 4“, „nach Spieltag 3“, „vor Spieltag 1“, „Saisonende“. */
export function spieltagKurz(s: SpieltagStand): string {
  if (s.laeuft != null) return s.abgeschlossen === 0 ? `vor Spieltag 1 von ${s.gesamt}` : `Spieltag ${s.laeuft} von ${s.gesamt}`;
  if (s.abgeschlossen >= s.gesamt) return `nach Spieltag ${s.gesamt} von ${s.gesamt}`;
  return `nach Spieltag ${s.abgeschlossen} von ${s.gesamt}`;
}

/** Fuer Seiten, die abgeschlossene Tage rechnen: „nach Spieltag 3 · Tag 4 läuft“. */
export function spieltagMitLaufendem(s: SpieltagStand): string {
  if (s.abgeschlossen <= 0) return `vor Spieltag 1 von ${s.gesamt}`;
  const basis = `nach Spieltag ${s.abgeschlossen} von ${s.gesamt}`;
  return s.laeuft != null ? `${basis} · Tag ${s.laeuft} läuft` : basis;
}
