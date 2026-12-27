/**
 * REGEL ISPY_RUHE (27.12., Doku `docs/regeln/ispy-ruhig.md`).
 *
 * Chris am 27.12.: "i spy sachen müssen etwas länger dauern und ggf. auch mal fehlschlagen damit die punkte sich nicht krass
 * überschlagen sodnern man dem geschehen auch mal folgen kann". Im Motor (arena-engine/42-01, Werte `ISPY_RUHE` in 40-17):
 * Funde brauchen mehrere Zuege, der Knackversuch wird angekuendigt und kann misslingen, Punkte gibt es erst mit dem Ergebnis,
 * jede Halle hat 16 statt 22 Zuege.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `platzLeistung`): nur der Weg "neues Spiel" stempelt `neu`; Laden, Saisonwechsel und
 * Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`. Gebuchte Spieltage werden nicht umgerechnet.
 * Umschlag `formatByDisciplineId.ispyRuhe = "ruhig"` (nur bei "neu"; "alt" laesst das Feld weg, der Motor rechnet dann wie bisher).
 *
 * SCHALTER `OLY_ISPY_RUHE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard fuer neue Spiele)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort" | "alt-sofort"       Notbremse: jeder Rechenweg sofort alt, auch fuer gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type IspyRuhe = "alt" | "neu";

export type IspyRuheWechsel = RegelWechsel<IspyRuhe>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type IspyRuheStempel = RegelStempel<IspyRuhe> & { ursprung?: "neu" };

export const ISPY_RUHE_VORGABE: IspyRuhe = "neu";

const kern = definiereRegelStempel<IspyRuhe>({
  feld: "ispyRuhe",
  envName: "OLY_ISPY_RUHE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ISPY_RUHE_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ispyRuheSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { ispyRuhe?: IspyRuheStempel | null } | null };

function istRuheSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.ispyRuhe?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): IspyRuhe {
  return istRuheSpiel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<IspyRuhe> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: IspyRuheStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).ispyRuhe;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ispyRuhe: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: fuehrt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stempleIspyRuhe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istRuheSpiel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleIspyRuheNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.ispyRuhe) && !istRuheSpiel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function ispyRuheFuer(gameState: Quelle, matchdayId?: string | null): IspyRuhe {
  const stempel = gameState?.seasonState?.ispyRuhe;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_ISPY_RUHE ?? process.env.OLY_ISPY_RUHE ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Gilt die ruhige Schatzsuche an diesem Spieltag? */
export function ispyRuheAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && ispyRuheFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.ispyRuhe = "ruhig"`). */
export function ispyRuheUmschlag(gameState: Quelle, matchdayId?: string | null): { ispyRuhe?: "ruhig" } {
  return ispyRuheAktivFuer(gameState, matchdayId) ? { ispyRuhe: "ruhig" } : {};
}
