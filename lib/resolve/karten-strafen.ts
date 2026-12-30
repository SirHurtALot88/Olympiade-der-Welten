/**
 * REGEL KARTEN_STRAFEN (30.12., Doku `docs/regeln/karten-strafen.md`): jede gebuchte Schiri-Karte kostet Geld, gemessen am Gehalt.
 *
 * Chris am 29.12. auf der Entscheidungskarte: „Nach Gehalt, wie vorgeschlagen“. Rechnung und Buchung: `lib/resolve/karten-strafe-buchung.ts`.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `schiriNachsicht`): nur der Weg "neues Spiel" stempelt `neu`; Laden, Saisonwechsel und Spieltag
 * fuehren den Wert fort. Kein Umschlag: die Regel bewegt nur Geld, nichts in der Arena.
 *
 * SCHALTER `OLY_KARTEN_STRAFEN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard fuer neue Spiele)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder keine Strafen
 *   "aus-sofort" | "alt-sofort"       Notbremse: sofort keine Strafen, auch fuer gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KartenStrafen = "alt" | "neu";

export type KartenStrafenWechsel = RegelWechsel<KartenStrafen>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type KartenStrafenStempel = RegelStempel<KartenStrafen> & { ursprung?: "neu" };

export const KARTEN_STRAFEN_VORGABE: KartenStrafen = "neu";

const kern = definiereRegelStempel<KartenStrafen>({
  feld: "kartenStrafen",
  envName: "OLY_KARTEN_STRAFEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KARTEN_STRAFEN_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kartenStrafenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kartenStrafen?: KartenStrafenStempel | null } | null };

function istStrafenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kartenStrafen?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KartenStrafen {
  return istStrafenSpiel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KartenStrafen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KartenStrafenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kartenStrafen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kartenStrafen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: fuehrt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stempleKartenStrafen<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istStrafenSpiel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKartenStrafenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.kartenStrafen) && !istStrafenSpiel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function kartenStrafenFuer(gameState: Quelle, matchdayId?: string | null): KartenStrafen {
  const stempel = gameState?.seasonState?.kartenStrafen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_KARTEN_STRAFEN ?? process.env.OLY_KARTEN_STRAFEN ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Kosten Karten an diesem Spieltag Geld? */
export function kartenStrafenAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && kartenStrafenFuer(gameState, matchdayId) === "neu";
}
