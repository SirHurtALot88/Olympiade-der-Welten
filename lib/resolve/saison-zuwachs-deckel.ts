/**
 * REGEL SAISON_ZUWACHS_DECKEL (13.12.): kein Spieler verbessert sich in einer Saison um mehr als 30.
 *
 * Chris, 13.12., wörtlich: „die anzeigen beim training sind auch immernoch falsch -> kein spieler verbesssert sich >30 in einer season!“
 * Anlass: Vision (Hart, Potenzial x2,02) stand mit „Netto Saison +33,0“ in der Kaderliste, und die Buchung lag mit +13,7 nach sechs
 * Spieltagen (ein Attribut +11,2) auf demselben Kurs; die Prognose war also richtig gerechnet, die Entwicklung selbst zu gross.
 * Die Regel: Netto seit Saisonbeginn (Training + Leistung - Abbau, Summe der zwoelf Attribute) und je Attribut hoechstens
 * `SAISON_ZUWACHS_MAX` (30, `lib/training/saison-zuwachs-deckel.ts`). Ein Deckel, der nur die obersten Zuwaechse trifft (rund 10 % der Spieler lagen ueber 30, Median und untere Haelfte bleiben);
 * gebuchte Spieltage bleiben, der Deckel bremst nur die kommenden. Die Wertung (PP, Arena) bleibt unberuehrt.
 * Doku: `docs/design/entwicklung-balance-22-11.md`, Abschnitt 11.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.saisonZuwachsDeckel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SAISON_ZUWACHS_DECKEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel (ohne Deckel)
 *
 * Laufender Spielstand: der Stempel wird beim Laden nachgetragen und gilt ab dem naechsten gebuchten Spieltag.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SaisonZuwachsDeckel = "alt" | "neu";

export type SaisonZuwachsDeckelWechsel = RegelWechsel<SaisonZuwachsDeckel>;

export type SaisonZuwachsDeckelStempel = RegelStempel<SaisonZuwachsDeckel>;

export const SAISON_ZUWACHS_DECKEL_VORGABE: SaisonZuwachsDeckel = "neu";

const kern = definiereRegelStempel<SaisonZuwachsDeckel>({
  feld: "saisonZuwachsDeckel",
  envName: "OLY_SAISON_ZUWACHS_DECKEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SAISON_ZUWACHS_DECKEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const saisonZuwachsDeckelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function saisonZuwachsDeckelStempelNachLaden(gameState: RegelStempelQuelle, schalter: SaisonZuwachsDeckel = saisonZuwachsDeckelSchalter()): SaisonZuwachsDeckelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.saisonZuwachsDeckel`. Rein und idempotent. */
export function stempleSaisonZuwachsDeckel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function saisonZuwachsDeckelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SaisonZuwachsDeckel {
  return kern.fuer(gameState, matchdayId);
}
