/**
 * REGEL VERHANDLUNG-GEDULD (21.12.; Doku `docs/regeln/verhandlung-geduld.md`, baut auf `abloeseRaten`, `angebotVorgang`).
 *
 * Chris 21.12.: Transfers zwischen Teams sind eine Verhandlung wie im Football Manager. Die Verkaeufer-KI macht zuerst ihren Wunschvorschlag, der Spieler schiebt Regler und
 * verhandelt in mehreren Runden nach. Kleine Abweichungen nimmt das Team an oder beantwortet sie mit einem Gegenangebot, groessere kosten Geduld, bei grossem Abstand kommt ein
 * „letztes Angebot“, und ist das Angebot weit daneben, scheitert die Verhandlung und der Verkaeufer ist fuer eine Weile gesperrt.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleVerhandlungGeduldNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_VERHANDLUNG_GEDULD=alt` ab dem naechsten gewerteten Spieltag (Angebote wieder in einer Runde: Annahme, Gegenforderung oder Absage), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.verhandlungGeduld`); jede Rechenstelle fragt `verhandlungGeduldAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerhandlungGeduld = "alt" | "neu";

export type VerhandlungGeduldWechsel = RegelWechsel<VerhandlungGeduld>;

/** `ursprung: "neu"` = das Spiel wurde als Verhandlungs-Geduld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerhandlungGeduldStempel = RegelStempel<VerhandlungGeduld> & { ursprung?: "neu" };

export const VERHANDLUNG_GEDULD_VORGABE: VerhandlungGeduld = "neu";

const kern = definiereRegelStempel<VerhandlungGeduld>({
  feld: "verhandlungGeduld",
  envName: "OLY_VERHANDLUNG_GEDULD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERHANDLUNG_GEDULD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verhandlungGeduldSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verhandlungGeduld?: VerhandlungGeduldStempel | null } | null };

/** Wurde dieses Spiel als Verhandlungs-Geduld-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerhandlungGeduldSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verhandlungGeduld?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verhandlungs-Geduld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerhandlungGeduld {
  return istVerhandlungGeduldSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verhandlungGeduldStempelNachLaden(gameState: Quelle, schalter?: VerhandlungGeduld): VerhandlungGeduldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerhandlungGeduld> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerhandlungGeduldStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verhandlungGeduld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungGeduld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verhandlungGeduld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerhandlungGeduld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verhandlungGeduldStempelNachLaden(gameState as Quelle), istVerhandlungGeduldSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerhandlungGeduldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verhandlungGeduld) && !istVerhandlungGeduldSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verhandlungGeduldFuer(gameState: Quelle, matchdayId?: string | null): VerhandlungGeduld {
  const stempel = gameState?.seasonState?.verhandlungGeduld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERHANDLUNG_GEDULD=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verhandlungGeduldNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERHANDLUNG_GEDULD"] ?? process.env["OLY_VERHANDLUNG_GEDULD"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten mehrstufige Verhandlung mit Geduld? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function verhandlungGeduldAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verhandlungGeduldNotbremse()) return false;
  return verhandlungGeduldFuer(gameState, matchdayId) === "neu";
}
