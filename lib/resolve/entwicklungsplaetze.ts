/**
 * REGEL ENTWICKLUNGSPLAETZE (20.12.). ANLASS, Chris am 20.12. (sinngemaess): Die Welt soll etwa 2.800 vergebene Spieler haben (200 Klubs, Schnitt 14, schon nach dem Draft);
 * uebrig bleiben nur sehr guenstige oder unpassende Freie. Dazu das Maximum von 16 auf 18 anheben, die letzten zwei Plaetze sind Entwicklungsplaetze:
 * nur junge Spieler (bis 23), eher guenstig, die ein Team zusaetzlich halten kann. „Das ist eine Regel, kein Deckel“ (Grundsatz keine Hardcaps).
 *
 *   "neu"  zu den normalen Plaetzen (16 mit Kader-Regel) kommen zwei Entwicklungsplaetze fuer Spieler bis 23 (Stand am Saisonwechsel); Kader-Maximum 18.
 *          Das Gehalt der Entwicklungsspieler zaehlt NICHT in die Apron-Summe, fuers Vorstands-Gehaltsbudget und alles andere voll. KI-Klubs fuellen die
 *          Plaetze nach Teamcharakter und Kasse (Vormerklauf `lib/ai/ki-vormerken.ts`, Auswahl `lib/ai/ki-entwicklungsplaetze.ts`).
 *   "alt"  wie vorher: hoechstens 16, Apron zaehlt alle.
 *
 * Wer auf einem Entwicklungsplatz steht, wird aus dem Kader abgeleitet (`lib/foundation/entwicklungsplaetze-kader.ts`, nie gespeichert): die
 * Spieler ueber dem normalen Maximum, immer junge. Rechnung und Anzeige fragen dieselbe Funktion (gezeigt = gebucht).
 *
 * AB WANN: neues Spiel ab Saison 1, laufender Spielstand ab dem NAECHSTEN Saisonwechsel (`neuErstAbSaisonwechsel`); gebuchte Spieltage behalten ihre Regel.
 * Nur Battle-Spielstaende. Die Regel steht IM SPIELSTAND als Wechselliste (`seasonState.entwicklungsplaetze`), nie in einer Prozessvariable.
 *
 * SCHALTER `OLY_ENTWICKLUNGSPLAETZE` (nur Server, compose + `deploy/hetzner/.env`):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     neue Saisons wieder ohne Entwicklungsplaetze (gestempelte Saisons behalten ihre Regel)
 * Modell und Zahlen: `scripts/wirtschafts-benchmark/entwicklungsplaetze.ts`, Bericht `/mnt/project-files/wirtschafts-benchmark/entwicklungsplaetze-20-12/`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Entwicklungsplaetze = "alt" | "neu";

export type EntwicklungsplaetzeWechsel = RegelWechsel<Entwicklungsplaetze>;

export type EntwicklungsplaetzeStempel = RegelStempel<Entwicklungsplaetze>;

export const ENTWICKLUNGSPLAETZE_VORGABE: Entwicklungsplaetze = "neu";

const kern = definiereRegelStempel<Entwicklungsplaetze>({
  feld: "entwicklungsplaetze",
  envName: "OLY_ENTWICKLUNGSPLAETZE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ENTWICKLUNGSPLAETZE_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const entwicklungsplaetzeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function entwicklungsplaetzeStempelNachLaden(gameState: RegelStempelQuelle, schalter: Entwicklungsplaetze = entwicklungsplaetzeSchalter()): EntwicklungsplaetzeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.entwicklungsplaetze`. Rein und idempotent. */
export function stempleEntwicklungsplaetze<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function entwicklungsplaetzeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): Entwicklungsplaetze {
  return kern.fuer(gameState, matchdayId);
}
