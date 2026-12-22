/**
 * REGEL AUSLAND_KADER (21.12., Doku `docs/regeln/schatten-welt.md` Abschnitt „Auslandskader je Gebiet und Liga“, Chris 21.12.: reiche Liga 1 16 bis 17 Spieler inklusive Entwicklungsplaetze, deren Liga 2 14 bis 15,
 * Brumeval und Vesperia 12 bis 13).
 *
 * Bisher hatte die Auslandswelt einen Zielkader je KONTINENT (14/14/13/12, Hoechstkader 16) und keine Entwicklungsplaetze; der Lohn-Regler (Stempel `lohnGebiet`) misst aber gegen das Soll 16,5 / 14,5 und drueckte die
 * Hoehe deshalb jede Saison. Mit dieser Regel hat jedes Gebiet einen Zielkader je Liga (`KADER_ZIEL_GEBIET` in `lib/schatten/schatten-parameter.ts`, Kommazahl = ein Teil der Klubs einen Platz mehr, fester Hash je Klub)
 * und der Hoechstkader ist 18 (16 + 2 Entwicklungsplaetze, wie bei uns). Gilt fuer Erstverteilung, Nachfuellen, Angebote und Handel der Auslandswelt (Kern `schatten-kern.ts`, ueber `mitLohnKlassen`).
 *
 * NUR NEUE SPIELE (Muster `lohnUnten`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_AUSLAND_KADER=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandKaderAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandKader = "alt" | "neu";

export type AuslandKaderWechsel = RegelWechsel<AuslandKader>;

/** `ursprung: "neu"` = das Spiel wurde als Ausland-Kader-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandKaderStempel = RegelStempel<AuslandKader> & { ursprung?: "neu" };

export const AUSLAND_KADER_VORGABE: AuslandKader = "neu";

const kern = definiereRegelStempel<AuslandKader>({
  feld: "auslandKader",
  envName: "OLY_AUSLAND_KADER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_KADER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandKaderSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandKader?: AuslandKaderStempel | null } | null };

/** Wurde dieses Spiel als Ausland-Kader-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandKaderSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandKader?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Ausland-Kader-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandKader {
  return istAuslandKaderSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandKaderStempelNachLaden(gameState: Quelle, schalter?: AuslandKader): AuslandKaderStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandKader> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandKaderStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandKader;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandKader: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandKader`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandKader<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandKaderStempelNachLaden(gameState as Quelle), istAuslandKaderSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandKaderNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandKader) && !istAuslandKaderSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandKaderFuer(gameState: Quelle, matchdayId?: string | null): AuslandKader {
  const stempel = gameState?.seasonState?.auslandKader;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_KADER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandKaderNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_KADER"] ?? process.env["OLY_AUSLAND_KADER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandKaderAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandKaderNotbremse()) return false;
  return auslandKaderFuer(gameState, matchdayId) === "neu";
}
