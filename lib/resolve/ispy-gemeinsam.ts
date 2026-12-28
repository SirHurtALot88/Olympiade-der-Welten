/**
 * REGEL ISPY_GEMEINSAM (27.12., Doku `docs/regeln/ispy-gemeinsam.md`).
 *
 * Chris am 27.12.: "Ich will jedes Asset quasi so, dass es das nicht einfach dupliziert gibt, sondern jeder kann an jedes
 * Asset." Im Motor (arena-engine/42-02, Werte `ISPY_GEMEINSAM` in 40-17): ein Raum fuer beide Teams, der Fortschritt gehoert
 * dem Raetsel, zu zweit, aufgeben, Punkteregel Arbeit/Oeffnen. Gilt nur zusammen mit der ruhigen Schatzsuche (`ispyRuhe`).
 *
 * SCHARF seit 27.12.: Bild (Paket I2) steht, die Rangfolge nimmt die Schranke 0,75.
 * NUR NEUE SPIELE (Muster `ursprung`, wie `ispyRuhe`): nur der Weg "neues Spiel" stempelt `neu`; Laden, Saisonwechsel und
 * Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`. Gebuchte Spieltage werden nicht umgerechnet.
 * Umschlag `formatByDisciplineId.ispyGemeinsam = "an"` (nur bei "neu"; "alt" laesst das Feld weg).
 *
 * SCHALTER `OLY_ISPY_GEMEINSAM` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel fuer neue Spiele (Standard)
 *   "alt" | "aus"                     keine neue Regel; ein Spiel mit der Regel rechnet ab dem naechsten Spieltag alt
 *   "aus-sofort" | "alt-sofort"       Notbremse: jeder Rechenweg sofort alt
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type IspyGemeinsam = "alt" | "neu";

export type IspyGemeinsamWechsel = RegelWechsel<IspyGemeinsam>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type IspyGemeinsamStempel = RegelStempel<IspyGemeinsam> & { ursprung?: "neu" };

export const ISPY_GEMEINSAM_VORGABE: IspyGemeinsam = "neu";

/** Ab so vielen Spielern je Seite laufen die gemeinsamen Raetsel (muss `ISPY_GEMEINSAM.abJeSeite` in arena-engine/40-17 entsprechen). */
export const ISPY_GEMEINSAM_AB_JE_SEITE = 3;

const kern = definiereRegelStempel<IspyGemeinsam>({
  feld: "ispyGemeinsam",
  envName: "OLY_ISPY_GEMEINSAM",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ISPY_GEMEINSAM_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ispyGemeinsamSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { ispyGemeinsam?: IspyGemeinsamStempel | null } | null };

function istGemeinsamSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.ispyGemeinsam?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): IspyGemeinsam {
  return istGemeinsamSpiel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<IspyGemeinsam> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: IspyGemeinsamStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).ispyGemeinsam;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ispyGemeinsam: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: fuehrt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stempleIspyGemeinsam<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  // Ohne Stempel und ohne Ursprung bleibt der Spielstand unberuehrt (kein neues Feld in alten Spielstaenden).
  if (!quelle.seasonState?.ispyGemeinsam) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istGemeinsamSpiel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`). Steht der Schalter nicht auf neu, schreibt er nichts. Rein und idempotent. */
export function stempleIspyGemeinsamNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  if (quelle.seasonState?.ispyGemeinsam) return stempleIspyGemeinsam(gameState);
  if (kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(quelle, "neu"), true);
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function ispyGemeinsamFuer(gameState: Quelle, matchdayId?: string | null): IspyGemeinsam {
  const stempel = gameState?.seasonState?.ispyGemeinsam;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_ISPY_GEMEINSAM ?? process.env.OLY_ISPY_GEMEINSAM ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Gelten die gemeinsamen Raetsel an diesem Spieltag? (Die ruhige Schatzsuche muss dazu ebenfalls gelten.) */
export function ispyGemeinsamAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && ispyGemeinsamFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.ispyGemeinsam = "an"`). */
export function ispyGemeinsamUmschlag(gameState: Quelle, matchdayId?: string | null): { ispyGemeinsam?: "an" } {
  return ispyGemeinsamAktivFuer(gameState, matchdayId) ? { ispyGemeinsam: "an" } : {};
}
