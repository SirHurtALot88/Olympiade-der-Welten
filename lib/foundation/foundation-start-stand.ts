/**
 * STARTSTAND NACHLADEN (Ladezeit 31.12.): die Seite `/foundation` bringt den Spielstand nicht mehr mit, der Browser holt ihn über
 * `GET /api/singleplayer-state?compact=foundation-initial` (derselbe kompakte, je Betrachter gefilterte Stand, derselbe
 * Zwischenspeicher). Erst mit dem vollständigen Stand wird die App aufgebaut, nie mit einem Platzhalter: so kann nichts
 * Halbes zurückgespeichert werden.
 */
import { foundationFetchWithRetry } from "@/lib/foundation/foundation-fetch-with-retry";
import type { FoundationPageClientProps } from "@/lib/foundation/tabs/foundation-page-types";
import { standLader } from "@/lib/persistence/stand-delta/client";

export type StartStand = NonNullable<FoundationPageClientProps["initialPersistenceState"]>;

export type StartStandErgebnis =
  | { art: "stand"; stand: StartStand }
  /** Es gibt keinen Spielstand (404): die App startet wie ohne Stand und meldet das selbst. */
  | { art: "kein-spielstand" }
  | { art: "fehler" };

export function startStandPfad(seite: { initialSaveId?: string | null; initialSaveMode?: string | null }): string {
  const params = new URLSearchParams({ source: "sqlite", compact: "foundation-initial" });
  if (seite.initialSaveId) params.set("saveId", seite.initialSaveId);
  if (seite.initialSaveMode) params.set("saveMode", seite.initialSaveMode);
  return `/api/singleplayer-state?${params.toString()}`;
}

export async function holeStartStand(
  seite: { initialSaveId?: string | null; initialSaveMode?: string | null },
  lader: typeof standLader = standLader,
): Promise<StartStandErgebnis> {
  // Mehr Versuche als üblich (zusammen rund 20 s): nach einem Neustart braucht der Server einen Moment.
  const hole = (pfad: string) => foundationFetchWithRetry<StartStand>(pfad, {}, { timeoutMs: 90_000, retries: 6, retryDelayMs: 1_000 });
  // Über den Änderungs-Lader: er merkt sich die Kennung, spätere Nachladen holen nur die Änderung.
  const { ergebnis } = await lader.lade<StartStand, Awaited<ReturnType<typeof hole>>>(
    startStandPfad(seite),
    seite.initialSaveId ?? undefined,
    hole,
  );
  if (!ergebnis.ok) return ergebnis.response?.status === 404 ? { art: "kein-spielstand" } : { art: "fehler" };
  return ergebnis.data.save?.gameState ? { art: "stand", stand: ergebnis.data } : { art: "kein-spielstand" };
}
