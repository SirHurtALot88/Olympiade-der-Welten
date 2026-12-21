/**
 * REGEL AUSLAND_REICHTUM = DIE STARS GEHEN IN DIE REICHSTEN LIGEN (21.12.; Doku `docs/regeln/schatten-welt.md`, Abschnitt „Ausland-Reichtum“; Befund `gehalt-analyse/mw-verteilung-draft-21-12.md`).
 *
 * Chris 21.12.: Bei uns ist ein 50er schon ein Star (Beste um 60), im Gebiet auf Platz 4 liegen die Topstars um 50, in den 2. Ligen kaum jemand ueber 40, in reichen Gebieten etwas mehr;
 * Staerke-Verhaeltnis Aurelien 1,6 / Solmara 1,3 / Olympiade 1,0 / Brumeval 0,85 / Vesperia 0,65. Der Startdraft verteilte die Stars im Ausland fast gleich (52 von 53 Spielern ab MW 70 im
 * Ausland, Vesperia Liga 1 mit acht davon, 2. Ligen mit MW 80 bis 90). `neu`: die ERSTVERTEILUNG der Schatten-Welt gewichtet jeden Spieler nach seinem Rang unter den Spielern ohne Kader
 * und dem Reichtum des Klubs (Reihenfolge, kein Deckel, nie hart null; ein Spieler findet immer einen Klub). Dieselbe Rechnung steuert das Aufruesten und Nachfuellen nicht.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleAuslandReichtumNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_AUSLAND_REICHTUM=alt` (wirkt fuer die Erstverteilung neuer Welten), Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.auslandReichtum`); jede Rechenstelle fragt `auslandReichtumAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandReichtum = "alt" | "neu";

export type AuslandReichtumWechsel = RegelWechsel<AuslandReichtum>;

/** `ursprung: "neu"` = das Spiel wurde als Ausland-Reichtum-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandReichtumStempel = RegelStempel<AuslandReichtum> & { ursprung?: "neu" };

export const AUSLAND_REICHTUM_VORGABE: AuslandReichtum = "neu";

const kern = definiereRegelStempel<AuslandReichtum>({
  feld: "auslandReichtum",
  envName: "OLY_AUSLAND_REICHTUM",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_REICHTUM_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandReichtumSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandReichtum?: AuslandReichtumStempel | null } | null };

/** Wurde dieses Spiel als Ausland-Reichtum-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandReichtumSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandReichtum?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Ausland-Reichtum-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandReichtum {
  return istAuslandReichtumSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandReichtumStempelNachLaden(gameState: Quelle, schalter?: AuslandReichtum): AuslandReichtumStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandReichtum> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandReichtumStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandReichtum;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandReichtum: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandReichtum`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandReichtum<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandReichtumStempelNachLaden(gameState as Quelle), istAuslandReichtumSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandReichtumNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandReichtum) && !istAuslandReichtumSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandReichtumFuer(gameState: Quelle, matchdayId?: string | null): AuslandReichtum {
  const stempel = gameState?.seasonState?.auslandReichtum;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_REICHTUM=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandReichtumNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_REICHTUM"] ?? process.env["OLY_AUSLAND_REICHTUM"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Verteilt die Erstverteilung der Auslandswelt die Stars nach Reichtum? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandReichtumAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandReichtumNotbremse()) return false;
  return auslandReichtumFuer(gameState, matchdayId) === "neu";
}
