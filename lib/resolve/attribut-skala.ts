/**
 * REGEL ATTRIBUT_SKALA (21.12., Doku `docs/regeln/attribut-skala.md`, reine Mathematik `lib/alter/attribut-streckung.ts`, Bau `lib/alter/attribut-skala-neues-spiel.ts`).
 *
 * Anlass, Chris 21.12.: „ja streckung so dass die gesamtstaerke eines spielers auch 1 oder 100 erreichen kann“. Der Schnitt der zwoelf Attribute lag im echten Spiel nur zwischen 15 und 75
 * (p10 40, p90 60). Mit dem Stempel `gestreckt` wird die Skala beim Anlegen des Spiels gestreckt (Schwaechster etwa 4, Bester etwa 96, p10 34, p90 68; rangtreu), samt Obergrenzen.
 * Entwicklung, Altersabbau, Wiedergeburt und Marktwert rechnen mit der Skala mit (Faktor und Abbildung stehen im Anker `seasonState.attributSkalaAnker`).
 *
 * STANDARD SEIT 22.12. IST `alt` (Chris, Entscheidungskarte „Attribute echt lassen“): neue Spiele behalten die Attribute aus der Datenbank (bester Schnitt etwa 75); auf 1 bis 100
 * gestreckt wird nur die angezeigte Staerke (`lib/resolve/staerke-anker.ts`). Die Streckung der Attribute gibt es nur noch mit ausdruecklich gesetztem Schalter.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleAttributSkalaNeuesSpiel` ruft den Bau) stempelt `gestreckt`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE
 * von `alt` auf `gestreckt` (die Attribute eines laufenden Spiels bleiben, wie sie sind). Der Schalter `OLY_ATTRIBUT_SKALA` gilt deshalb nur fuer NEUE Spiele;
 * ein Spiel, das gestreckt angelegt wurde, bleibt gestreckt, denn seine Zahlen sind schon gestreckt (zurueckrechnen waere ein zweiter Eingriff in die Werte).
 * Abfrage nur `attributSkalaAktivFuer(gameState)` (nie `process.env` in einem Rechenweg), Zahlen nur ueber `attributSkalaAnkerFuer`.
 *
 * SCHALTER `OLY_ATTRIBUT_SKALA` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   neue Spiele behalten die echten Attribute (Standard)
 *   "neu" | "an" | "gestreckt"                        Rueckweg zur Streckung: neue Spiele bekommen gestreckte Attribute
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { knotenAbbildung, knotenGueltig, knotenSteigung } from "@/lib/alter/attribut-streckung";

export type AttributSkala = "alt" | "gestreckt";

export type AttributSkalaWechsel = RegelWechsel<AttributSkala>;

/** `ursprung: "gestreckt"` = das Spiel wurde mit gestreckten Attributen angelegt (einzige Marke, die es von der Dauerregel `alt` unterscheidet). */
export type AttributSkalaStempel = RegelStempel<AttributSkala> & { ursprung?: "gestreckt" };

export const ATTRIBUT_SKALA_VORGABE: AttributSkala = "alt";

/** Der Anker der Streckung: gemessen EINMAL beim Anlegen, bleibt fuer das ganze Spiel (wie `staerkeAnker`). */
export type AttributSkalaAnker = NonNullable<NonNullable<GameState["seasonState"]>["attributSkalaAnker"]>;

const kern = definiereRegelStempel<AttributSkala>({
  feld: "attributSkala",
  envName: "OLY_ATTRIBUT_SKALA",
  altWert: "alt",
  neuWert: "gestreckt",
  vorgabe: ATTRIBUT_SKALA_VORGABE,
});

/** Der Wert, den der Schalter fuer NEUE Spiele verlangt. */
export const attributSkalaSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { attributSkala?: AttributSkalaStempel | null; attributSkalaAnker?: AttributSkalaAnker | null } | null };

/** Wurde dieses Spiel gestreckt angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istGestrecktesSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.attributSkala?.ursprung === "gestreckt";
}

/** Stempel nach dem Laden (rein): fuehrt den Wert der Vorsaison fort. Ein gestreckt angelegtes Spiel bleibt `gestreckt` (egal was der Server sagt), jedes andere `alt`. */
export function attributSkalaStempelNachLaden(gameState: Quelle): AttributSkalaStempel | null {
  return kern.stempelNachLaden(gameState, istGestrecktesSpiel(gameState) ? "gestreckt" : "alt");
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AttributSkala> | null, ursprung: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AttributSkalaStempel = ursprung ? { ...stempel, ursprung: "gestreckt" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).attributSkala;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, attributSkala: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.attributSkala`, ohne je von `alt` auf `gestreckt` zu schalten. Rein und idempotent. */
export function stempleAttributSkala<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, attributSkalaStempelNachLaden(gameState as Quelle), istGestrecktesSpiel(gameState as Quelle));
}

/**
 * NUR DER STEMPEL fuer ein neues Spiel (einziger Weg nach `gestreckt`): ab Saison 1 mit dem Schalter des Servers. Die Werte selbst streckt
 * `streckeNeuesSpiel` (`lib/alter/attribut-skala-neues-spiel.ts`); dort steht auch der Anker. Rein und idempotent.
 */
export function stempleAttributSkalaNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.attributSkala) && !istGestrecktesSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "gestreckt");
}

/** Der Wert der Regel (ohne Spielstand: `alt`). */
export function attributSkalaFuer(gameState: Quelle | null | undefined): AttributSkala {
  if (!gameState) return "alt";
  return istGestrecktesSpiel(gameState) ? "gestreckt" : "alt";
}

/** Der Anker, wenn die Regel gilt UND er gueltig ist (neun streng wachsende Knoten fuer Schnitt und Gesamtwert, Faktor ueber 1); sonst `null` = alte Skala. EINE Frage fuer alle Rechenstellen. */
export function attributSkalaAnkerFuer(gameState: Quelle | null | undefined): AttributSkalaAnker | null {
  if (!gameState || attributSkalaFuer(gameState) !== "gestreckt") return null;
  const a = gameState.seasonState?.attributSkalaAnker;
  if (!a) return null;
  if (!knotenGueltig(a.mittelAlt) || !knotenGueltig(a.mittelNeu) || !knotenGueltig(a.gesamtAlt) || !knotenGueltig(a.gesamtNeu)) return null;
  return a;
}

/** Gilt die gestreckte Skala in diesem Spielstand? */
export function attributSkalaAktivFuer(gameState: Quelle | null | undefined): boolean {
  return attributSkalaAnkerFuer(gameState) != null;
}

/** Faktor auf Netto-Budgets der Entwicklung (Punkte der zwoelf Attribute): 1 bei alter Skala, sonst die mittlere Steigung der Streckung. */
export function attributSkalaFaktorFuer(gameState: Quelle | null | undefined): number {
  return attributSkalaAnkerFuer(gameState)?.faktor ?? 1;
}

/** Ein Gesamtwert (`gesamtwertAusAttributen`) der gestreckten Skala auf die ALTE Skala zurueck (Vergleich mit dem Potenzial, das auf der alten Skala steht); ohne Anker unveraendert. */
export function gesamtwertAufAlteSkala(gameState: Quelle | null | undefined, gesamtwert: number): number {
  const a = attributSkalaAnkerFuer(gameState);
  return a ? knotenAbbildung(a.gesamtNeu, a.gesamtAlt, gesamtwert) : gesamtwert;
}

/** Ein Wert der alten Skala (Potenzial, Ziel-Staerke) auf die gestreckte Skala; ohne Anker unveraendert. */
export function gesamtwertAufNeueSkala(gameState: Quelle | null | undefined, wert: number): number {
  const a = attributSkalaAnkerFuer(gameState);
  return a ? knotenAbbildung(a.gesamtAlt, a.gesamtNeu, wert) : wert;
}

/** Der schlichte Schnitt der zwoelf Attribute aus der gestreckten Skala zurueck auf die ECHTE (Datenbank-)Skala; exakt, weil die Streckung den Schnitt ueber diese Knoten setzt. */
export function schnittAufEchteSkala(gameState: Quelle | null | undefined, schnitt: number): number {
  const a = attributSkalaAnkerFuer(gameState);
  return a ? knotenAbbildung(a.mittelNeu, a.mittelAlt, schnitt) : schnitt;
}

/** Ein echter Schnitt der zwoelf Attribute auf die gespeicherte (ggf. gestreckte) Skala; ohne Anker unveraendert. */
export function schnittAufSpielSkala(gameState: Quelle | null | undefined, echt: number): number {
  const a = attributSkalaAnkerFuer(gameState);
  return a ? knotenAbbildung(a.mittelAlt, a.mittelNeu, echt) : echt;
}

/** Steigung der Skala beim Gesamtwert der ALTEN Skala (Punkte neu je Punkt alt); ohne Anker 1. */
export function skalaSteigungBei(gameState: Quelle | null | undefined, gesamtwertAlt: number): number {
  const a = attributSkalaAnkerFuer(gameState);
  return a ? knotenSteigung(a.gesamtAlt, a.gesamtNeu, gesamtwertAlt) : 1;
}
