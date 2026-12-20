/**
 * REGEL NOT_RESERVE (20.12.): kleine Notreserve statt Cash-Horten. Doku `docs/regeln/not-reserve.md`.
 *
 * Anlass (Chris, 20.12., sinngemäß): Teams horten fast eine Saison Gehälter (60 bis 130 C). Ein Mensch, der sein Geld ausgibt, hat 50 bis 60 C
 * Vorsprung; die KI muss genauso investieren. „Die Cash-Reserve muss niedriger sein, nur eine kleine Notreserve, die man mit dem Vorstand
 * anzapfen kann. Die Schwellen niedriger, und der Abschlag nur auf Verkaufserlöse.“ Freigabe 17:17: „weniger Cash-Reserve ist abgesegnet“.
 *
 * Was die Regel ändert (alles hinter `notReserveFuer(gameState) === "neu"`):
 *  1. Rücklage des Vorstands: 0,75 × Rücklage nach Finanzwert (`NOT_RESERVE_RUECKLAGE_FAKTOR`); der Gehaltspuffer (0,35 × Gehaltsbudget) fällt weg.
 *  2. Quote nach Vertrauen: 100 % ab 5, 90 % ab 3, 80 % ab 1,5, darunter 70 % (`VORSTAND_STUFEN_NEU`); die 50 % entfallen.
 *  3. Verkaufserlöse im Fenster zu 90 % frei (`NOT_RESERVE_ERLOES_FREI`), nur dort gibt es den Abschlag.
 *  4. KI: eigener Puffer (Liquiditätspuffer, Runway-Reserve) ein Drittel bis die Hälfte kleiner, und der Überhang über der Reserve geht früher ins Kaufen
 *     (Schwellen des Nach-Opt-Mandats × `NOT_RESERVE_UEBERHANG_FAKTOR`).
 *  5. Gehaltsforderungen folgen der Konjunktur (Mittel des Weltfaktors von dieser und der nächsten Saison, Elastizität 1): im Boom steigen sie, in der Krise sinken sie.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.notReserve`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_NOT_RESERVE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg: alte Ruecklage, Quote und Erloese, ab dem naechsten gewerteten Spieltag
 * Neues Spiel: ab Saison 1; laufender Spielstand: ab dem naechsten Saisonwechsel (`neuErstAbSaisonwechsel`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type NotReserve = "alt" | "neu";

export type NotReserveWechsel = RegelWechsel<NotReserve>;

export type NotReserveStempel = RegelStempel<NotReserve>;

export const NOT_RESERVE_VORGABE: NotReserve = "neu";

/** Rücklage nach Finanzwert (3,8 % bis 19 % des Gehalts statt 5 bis 25 %). */
export const NOT_RESERVE_RUECKLAGE_FAKTOR = 0.75;
/** Anteil der Verkaufserlöse im gemeinsamen Fenster, der für Käufe frei ist (Chris: 85 bis 90 %). */
export const NOT_RESERVE_ERLOES_FREI = 0.9;
/** Hortfaktor der KI-Runway-Reserve (`resolveHoardMultiplier`, 0,25 bis 0,7 des Jahresgehalts) wird mit diesem Faktor kleiner. */
export const NOT_RESERVE_HORT_FAKTOR = 0.35;
/** Liquiditätspuffer der KI (Kasse ÷ Gehalt 0,18 bis 1,0 plus Liga-Anker 0,35 × Median-Gehalt): wird mit diesem Faktor kleiner, im Schnitt auf etwa 0,15 bis 0,2 Jahresgehälter. */
export const NOT_RESERVE_PUFFER_FAKTOR = 0.3;
/** Nach-Opt-Mandat: die Schwellen „Kasse ÷ Gehalt“ (1,1 / 1,15 / 1,25 / 1,5) werden mit diesem Faktor kleiner, der Überhang geht früher in den Kauf. */
export const NOT_RESERVE_UEBERHANG_FAKTOR = 0.55;

const kern = definiereRegelStempel<NotReserve>({
  feld: "notReserve",
  envName: "OLY_NOT_RESERVE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: NOT_RESERVE_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const notReserveSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function notReserveStempelNachLaden(gameState: RegelStempelQuelle, schalter: NotReserve = notReserveSchalter()): NotReserveStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.notReserve`. Rein und idempotent. */
export function stempleNotReserve<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function notReserveFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): NotReserve {
  return kern.fuer(gameState, matchdayId);
}

/** Ist die neue Regel für diesen Spielstand gestempelt? (Standard der Abfragen im Rechenweg; nie `process.env` direkt.) */
export function notReserveAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  return !!gameState && notReserveFuer(gameState, matchdayId) === "neu";
}

/** Faktor auf die Rücklage nach Finanzwert (1 mit der alten Regel). */
export function notReserveRuecklageFaktorFuer(gameState: RegelStempelQuelle | null | undefined): number {
  return notReserveAktivFuer(gameState) ? NOT_RESERVE_RUECKLAGE_FAKTOR : 1;
}

/** Anteil der Verkaufserlöse, der im gemeinsamen Fenster frei ist (1 mit der alten Regel). */
export function notReserveErloesFreiFuer(gameState: RegelStempelQuelle | null | undefined): number {
  return notReserveAktivFuer(gameState) ? NOT_RESERVE_ERLOES_FREI : 1;
}
