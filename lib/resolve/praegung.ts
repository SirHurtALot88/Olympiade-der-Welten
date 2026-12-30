/**
 * REGEL PRAEGUNG (30.12., Doku `docs/regeln/praegung.md`): die neun Persoenlichkeitswerte verschieben sich am Saisonende durch das, was
 * dem Spieler passiert ist (`lib/persoenlichkeit/praegung.ts`, Feld `player.praegung`). Persoenlichkeit ist nie Leistung, nur Verhalten.
 *
 * Chris am 16.12. (Konzept Persoenlichkeitswerte, Abschnitt 13): „Hoechstens 10 Punkte je Saison und 30 insgesamt.“
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `praegung`): nur der Weg "neues Spiel" stempelt `neu`; Laden, Saisonwechsel und Spieltag
 * fuehren den Wert fort.
 *
 * SCHALTER `OLY_PRAEGUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard fuer neue Spiele)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag keine Buchung mehr
 *   "aus-sofort" | "alt-sofort"       Notbremse: sofort keine Buchung mehr, auch fuer gestempelte Spiele
 * Schon gebuchte Praegung bleibt in jedem Fall am Spieler (wie gebuchte Strafen und Wiedergeburten).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Praegung = "alt" | "neu";

export type PraegungWechsel = RegelWechsel<Praegung>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type PraegungStempel = RegelStempel<Praegung> & { ursprung?: "neu" };

export const PRAEGUNG_VORGABE: Praegung = "neu";

const kern = definiereRegelStempel<Praegung>({
  feld: "praegung",
  envName: "OLY_PRAEGUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: PRAEGUNG_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const praegungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { praegung?: PraegungStempel | null } | null };

function istPraegungsSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.praegung?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Praegung {
  return istPraegungsSpiel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Praegung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: PraegungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).praegung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, praegung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: fuehrt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stemplePraegung<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istPraegungsSpiel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stemplePraegungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.praegung) && !istPraegungsSpiel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function praegungFuer(gameState: Quelle, matchdayId?: string | null): Praegung {
  const stempel = gameState?.seasonState?.praegung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_PRAEGUNG ?? process.env.OLY_PRAEGUNG ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Wird am Saisonende Praegung gebucht? */
export function praegungAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && praegungFuer(gameState, matchdayId) === "neu";
}
