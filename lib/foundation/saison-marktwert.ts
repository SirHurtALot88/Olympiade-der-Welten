/**
 * MARKTWERT EINER ABGESCHLOSSENEN SAISON (nur Anzeige, `docs/regeln/marktwert.md`).
 *
 * Die Schnappschuss-Felder `marketValue`, Bank und Ausland halten den LEISTUNGSWERT (Awards, Rekorde, Ablösen lesen sie weiter).
 * Unter „Marktwert“ darf im Marktwert-Modell nur der echte Marktwert stehen: er steht seit dem 31.12. zusätzlich in
 * `karriereArchiv.marktwerte` (im Browser an der Spielerzeile, `marktwertGezeigt`). Fehlt er, ist er unbekannt (`null`).
 * Ohne Marktwert-Modell ist Leistungswert = Marktwert, dort gilt der bisherige Wert.
 */
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";

export function gespeicherterSaisonMarktwert(snapshot: SeasonSnapshotRecord | null | undefined, playerId: string): number | null {
  const wert = snapshot?.karriereArchiv?.marktwerte?.[playerId] ?? snapshot?.playerPerformances?.find((z) => z.playerId === playerId)?.marktwertGezeigt;
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

/** `leistungswert` = was die Seite bisher zeigte; er gilt nur ohne Marktwert-Modell. */
export function saisonMarktwertFuer(
  gameState: GameState,
  snapshot: SeasonSnapshotRecord | null | undefined,
  playerId: string,
  leistungswert: number | null,
): number | null {
  return marktwertModellAktivFuer(gameState) ? gespeicherterSaisonMarktwert(snapshot, playerId) : leistungswert;
}
