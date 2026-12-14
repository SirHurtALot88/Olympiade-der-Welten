/**
 * REGEL KI_VORSTAND_VERHANDLUNG (14.12.): die KI-Teams verhandeln beim Vorstand wie der Mensch.
 *
 * ANLASS, Chris am 14.12.: „Sollen die KI-Teams die neue Vorstandsverhandlung auch nutzen?“ - „ja“. Heute buchen KI-Teams
 * „Alles auf eine Karte“ und „Ruecklage anzapfen“ direkt, ohne Preis und ohne Gewicht (`entscheideKiVorstandMassnahmen`); das
 * Sonderbudget Gehalt und „Freigabe anheben“ nutzen sie gar nicht. Bau `docs/design/ki-vorstand-verhandlung-14-12.md`.
 *
 * WAS „neu“ SCHALTET (nur `lib/finance/ki-vorstand-bitten.ts`, gilt nur zusammen mit `vorstandGespraechRegel` UND `vorstandVerhandlung`
 * auf „neu“): die KI stellt je Fenster hoechstens EINE Bitte ueber dieselbe Pruefung (`beurteileGespraech`) und dieselbe Buchung
 * (`stelleGespraechAntrag`) wie der Mensch: gleiche Preise je Vorstands-Typ, gleiches Gewicht, ein Gespraech verbraucht. Keine Sonderboni.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiVorstandVerhandlung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem naechsten Saisonwechsel.
 *
 * SCHALTER `OLY_KI_VORSTAND_VERHANDLUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die direkte Buchung der KI (bit-gleich)
 *   "alt-sofort"                      NOTBREMSE: sofort und fuer jeden Spielstand die direkte Buchung (ohne Stempel)
 * Jeder Rechenweg fragt `kiVorstandVerhandlungNeuFuer(gameState)`, nie die Variable.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiVorstandVerhandlung = "alt" | "neu";

export type KiVorstandVerhandlungWechsel = RegelWechsel<KiVorstandVerhandlung>;

export type KiVorstandVerhandlungStempel = RegelStempel<KiVorstandVerhandlung>;

export const KI_VORSTAND_VERHANDLUNG_VORGABE: KiVorstandVerhandlung = "neu";

const kern = definiereRegelStempel<KiVorstandVerhandlung>({
  feld: "kiVorstandVerhandlung",
  envName: "OLY_KI_VORSTAND_VERHANDLUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_VORSTAND_VERHANDLUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiVorstandVerhandlungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiVorstandVerhandlungStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiVorstandVerhandlung = kiVorstandVerhandlungSchalter()): KiVorstandVerhandlungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiVorstandVerhandlung`. Rein und idempotent. */
export function stempleKiVorstandVerhandlung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiVorstandVerhandlungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiVorstandVerhandlung {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_KI_VORSTAND_VERHANDLUNG=alt-sofort` (die einzige Stelle, die den Prozess fragt; kein Normalbetrieb). */
export function kiVorstandVerhandlungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_VORSTAND_VERHANDLUNG"] ?? process.env["OLY_KI_VORSTAND_VERHANDLUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort";
}

/** Gilt die neue Verhandlung? EINE Frage fuer Berechnung, Wirkung und Anzeige. Sie gilt nur zusammen mit dem neuen Gespraech. */
export function kiVorstandVerhandlungNeuFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (kiVorstandVerhandlungNotbremse()) return false;
  return kiVorstandVerhandlungFuer(gameState, matchdayId) === "neu";
}
