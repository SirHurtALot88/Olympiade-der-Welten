/**
 * REGEL KADER_SICHERUNG (22.12.; Doku `docs/regeln/kader-sicherung.md`, Chris 22.12.: „Du musst dafür sorgen dass kein team unter 11 fällt“).
 *
 * Anlass (Messlauf 7): N-N stand nach dem Saisonwechsel bei 4 Spielern und 0,3 C, H-T bei 8 und 0 C. Die KI verlaengert nur mit Ruecklage in der Kasse,
 * der freiwillige Kredit schrumpft mit dem Kaderwert, der Notkredit kommt erst bei negativer Kasse.
 *
 *   "neu"  Ruecklage und nicht freigegebenes Budget sperren weder das Verlaengern eigener Spieler noch das Holen Vertragsloser. KI-Teams haben mindestens
 *          11 Spieler (Ziel 12, bzw. den hoeheren Pflichtkader): am Vertragsende verlaengern statt unter das Ziel fallen, vor jedem Spieltag mit den
 *          billigsten Vereinslosen auffuellen; reicht die Kasse nicht, mit einem Bankkredit genau dafuer.
 *   "alt"  wie vorher
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleKaderSicherungNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort.
 * Rueckweg `OLY_KADER_SICHERUNG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kaderSicherungAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaderSicherung = "alt" | "neu";

export type KaderSicherungWechsel = RegelWechsel<KaderSicherung>;

/** `ursprung: "neu"` = das Spiel wurde mit Kadersicherung angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaderSicherungStempel = RegelStempel<KaderSicherung> & { ursprung?: "neu" };

export const KADER_SICHERUNG_VORGABE: KaderSicherung = "neu";

const kern = definiereRegelStempel<KaderSicherung>({
  feld: "kaderSicherung",
  envName: "OLY_KADER_SICHERUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KADER_SICHERUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaderSicherungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaderSicherung?: KaderSicherungStempel | null } | null };

function istKaderSicherungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaderSicherung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit Kadersicherung angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaderSicherung {
  return istKaderSicherungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaderSicherungStempelNachLaden(gameState: Quelle, schalter?: KaderSicherung): KaderSicherungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaderSicherung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaderSicherungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaderSicherung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaderSicherung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaderSicherung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaderSicherung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaderSicherungStempelNachLaden(gameState as Quelle), istKaderSicherungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaderSicherungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaderSicherung) && !istKaderSicherungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaderSicherungFuer(gameState: Quelle, matchdayId?: string | null): KaderSicherung {
  const stempel = gameState?.seasonState?.kaderSicherung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KADER_SICHERUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaderSicherungNotbremse(): boolean {
  const roh = (process.env["OLY_KADER_SICHERUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Kadersicherung? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kaderSicherungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaderSicherungNotbremse()) return false;
  return kaderSicherungFuer(gameState, matchdayId) === "neu";
}


/** So viele Spieler hat ein KI-Team mindestens (Chris 22.12.: „kein Team unter 11“). */
export const KADER_SICHERUNG_MINIMUM = 11;
/** Darauf wird auch bei knappem Geld aufgefuellt, damit etwas Auswahl bleibt (Chris 22.12.: „11, 12, 13 Spieler“). Ist der Pflichtkader hoeher, gilt er. */
export const KADER_SICHERUNG_ZIEL = 12;
export function kaderSicherungZiel(pflichtKader: number): number {
  return Math.max(KADER_SICHERUNG_ZIEL, pflichtKader);
}

/** Bei knapper Kasse verlaengert die KI bis zu diesem Vielfachen der festen Einnahmen (Chris 22.12.: „100 bis 110 % ohne Probleme“). */
export const KADER_SICHERUNG_GEHALT_RAHMEN = 1.1;

/**
 * Vertragslose holen scheitert nie an Ruecklage oder nicht freigegebenem Budget (Chris 22.12.: „Neue Spieler kaufen, ja, aber Vertragslose holen oder
 * eigene verlaengern darf davon niemals geblockt sein“). Kaeufe mit Abloese bleiben begrenzt, der Startdraft auch. Die Kasse selbst gilt weiter.
 * `vereinslosMarktwert`: Marktwert, wenn der Spieler vereinslos ist, sonst `null` (`vereinslosMarktwertFuer`).
 */
export function vertragsloseOhneRuecklageSperre(gameState: Quelle & { seasonState?: { leagueSetupStatus?: string } | null }, vereinslosMarktwert: number | null | undefined): boolean {
  if (vereinslosMarktwert == null || gameState.seasonState?.leagueSetupStatus === "in_progress") return false;
  return kaderSicherungAktivFuer(gameState);
}
