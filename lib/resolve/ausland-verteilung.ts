/**
 * REGEL AUSLAND_VERTEILUNG (21.12.; Doku `docs/regeln/schatten-welt.md`, Abschnitt „Startverteilung nach Reichtum“).
 *
 * Chris 21.12.: Nach dem Startdraft stehen 52 von 53 Spielern ab Marktwert 70 im Ausland, auch in den zweiten Ligen; ein Gefaelle nach Gebiet fehlt. Gewuenscht ist die Reihenfolge nach Reichtum:
 * Aurelien 1,6, Solmara 1,3, Olympiade 1,0, Brumeval 0,85, Vesperia 0,65 (je +-0,1; Staerke der besten Klubs im Vergleich zu unserer oberen Haelfte). Die Topstars gehen an die reichsten Ligen 1,
 * der Rest nach Gebiet und Liga absteigend. `neu` = Erstverteilung der Auslandsklubs mit WEICHER Reichtumsfolge (Gewicht je Klub nach der Lage des Spielers im Pool, nie eine Ablehnung:
 * kein Hardcap, kein Stern bleibt frei, nur die Reihenfolge der Gewichte aendert sich). `alt` = bisherige Erstverteilung.
 *
 * NUR NEUE SPIELE (wie Ligageld, Reichtumsfolge und eigene Sponsoren): nur der Weg "neues Spiel" (`stempleAuslandVerteilungNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den
 * Wert fort und schalten NIE von `alt` auf `neu`. Rueckweg `OLY_AUSLAND_VERTEILUNG=alt` (neue Spiele starten `alt`), Notbremse `alt-sofort`. Die Welt entsteht einmal beim Start, deshalb wirkt
 * der Stempel nur auf diese Erstverteilung und auf eine Welt, die erst am ersten Saisonende angelegt wird.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.auslandVerteilung`); jede Rechenstelle fragt `auslandVerteilungAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandVerteilung = "alt" | "neu";

export type AuslandVerteilungWechsel = RegelWechsel<AuslandVerteilung>;

/** `ursprung: "neu"` = das Spiel wurde als Reichtums-Verteilungs-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandVerteilungStempel = RegelStempel<AuslandVerteilung> & { ursprung?: "neu" };

export const AUSLAND_VERTEILUNG_VORGABE: AuslandVerteilung = "neu";

const kern = definiereRegelStempel<AuslandVerteilung>({
  feld: "auslandVerteilung",
  envName: "OLY_AUSLAND_VERTEILUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_VERTEILUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandVerteilungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandVerteilung?: AuslandVerteilungStempel | null } | null };

/** Wurde dieses Spiel als Reichtums-Verteilungs-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandVerteilungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandVerteilung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Reichtums-Verteilungs-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandVerteilung {
  return istAuslandVerteilungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandVerteilungStempelNachLaden(gameState: Quelle, schalter?: AuslandVerteilung): AuslandVerteilungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandVerteilung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandVerteilungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandVerteilung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandVerteilung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandVerteilung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandVerteilung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandVerteilungStempelNachLaden(gameState as Quelle), istAuslandVerteilungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandVerteilungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandVerteilung) && !istAuslandVerteilungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandVerteilungFuer(gameState: Quelle, matchdayId?: string | null): AuslandVerteilung {
  const stempel = gameState?.seasonState?.auslandVerteilung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_VERTEILUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandVerteilungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_VERTEILUNG"] ?? process.env["OLY_AUSLAND_VERTEILUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt der Reichtumsfolge im Ausland? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandVerteilungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandVerteilungNotbremse()) return false;
  return auslandVerteilungFuer(gameState, matchdayId) === "neu";
}
