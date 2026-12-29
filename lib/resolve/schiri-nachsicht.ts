/**
 * REGEL SCHIRI_NACHSICHT (29.12., Doku `docs/regeln/schiri-nachsicht.md`).
 *
 * Chris am 29.12. zu rund 400 Karten je Saison: "ja geh etwas runter". Der Schiri (Zeitfahren und TDM) belaesst es beim ERSTEN Vergehen
 * eines Spielers in einem Spiel bei einem Viertel der Faelle bei einer Ermahnung: Pfiff und Hinweis, keine Karte, keine Zeitstrafe.
 * Krasse Fouls (Schwere ab Rot) und Wiederholungstaeter bleiben wie bisher. Gerechnet wird mit eigenem Wurf, nie mit `rr()`.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `ispyRuhe`): nur der Weg "neues Spiel" stempelt `neu`; Laden, Saisonwechsel und Spieltag
 * fuehren den Wert fort. Umschlag `formatByDisciplineId.schiriNachsicht = "neu"` (nur TDM und Zeitfahren).
 *
 * SCHALTER `OLY_SCHIRI_NACHSICHT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard fuer neue Spiele)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort" | "alt-sofort"       Notbremse: jeder Rechenweg sofort alt, auch fuer gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SchiriNachsicht = "alt" | "neu";

export type SchiriNachsichtWechsel = RegelWechsel<SchiriNachsicht>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type SchiriNachsichtStempel = RegelStempel<SchiriNachsicht> & { ursprung?: "neu" };

export const SCHIRI_NACHSICHT_VORGABE: SchiriNachsicht = "neu";

const kern = definiereRegelStempel<SchiriNachsicht>({
  feld: "schiriNachsicht",
  envName: "OLY_SCHIRI_NACHSICHT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCHIRI_NACHSICHT_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/**
 * Anteil der ersten Vergehen eines Spielers in einem Spiel, die nur eine Ermahnung geben. EINE Zahl: der Motor fuehrt dieselbe
 * (`arena-engine/61-14` und `82-05`, `tests/schiri-nachsicht.test.ts` haelt sie gleich).
 */
export const SCHIRI_NACHSICHT_ANTEIL = 0.25;

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const schiriNachsichtSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { schiriNachsicht?: SchiriNachsichtStempel | null } | null };

function istNachsichtSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.schiriNachsicht?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SchiriNachsicht {
  return istNachsichtSpiel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SchiriNachsicht> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SchiriNachsichtStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).schiriNachsicht;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, schiriNachsicht: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: fuehrt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stempleSchiriNachsicht<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNachsichtSpiel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSchiriNachsichtNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.schiriNachsicht) && !istNachsichtSpiel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function schiriNachsichtFuer(gameState: Quelle, matchdayId?: string | null): SchiriNachsicht {
  const stempel = gameState?.seasonState?.schiriNachsicht;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_SCHIRI_NACHSICHT ?? process.env.OLY_SCHIRI_NACHSICHT ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Gilt die Nachsicht an diesem Spieltag? */
export function schiriNachsichtAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && schiriNachsichtFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.schiriNachsicht = "neu"`). */
export function schiriNachsichtUmschlag(gameState: Quelle, matchdayId?: string | null): { schiriNachsicht?: "neu" } {
  return schiriNachsichtAktivFuer(gameState, matchdayId) ? { schiriNachsicht: "neu" } : {};
}
