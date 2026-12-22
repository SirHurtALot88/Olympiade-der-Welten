/**
 * REGEL AUSLAND_DIREKTKAUF (22.12., Doku `docs/regeln/ausland-direktkauf.md`, Kern `lib/market/ausland-direktkauf.ts`).
 *
 * Chris 22.12., Top-Prioritaet: „Man soll ja Spieler direkt bei Auslandclubs kaufen.“ Und: dass die Teams nicht direkt handeln, sondern der Transfermarkt dazwischen ist, „natuerlich ist das ein Problem“.
 *
 *   "neu"  ein Team bietet ueber den Angebots-Vorgang (`seasonState.angebote`) direkt beim Auslandsklub; die Abloese geht an den Klub, der alte Vertrag endet
 *   "alt"  wie vorher: Auslandsspieler sind erst nach Vertragsende aus dem freien Pool zu haben
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleAuslandDirektkaufNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_AUSLAND_DIREKTKAUF=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandDirektkaufAktivFuer(gameState)`.
 * Wirkt zusaetzlich nur, wenn der Angebots-Vorgang selbst gilt (`angebotVorgangAktiv`) und es eine Schatten-Welt gibt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandDirektkauf = "alt" | "neu";

export type AuslandDirektkaufWechsel = RegelWechsel<AuslandDirektkauf>;

/** `ursprung: "neu"` = das Spiel wurde als Direktkauf-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandDirektkaufStempel = RegelStempel<AuslandDirektkauf> & { ursprung?: "neu" };

export const AUSLAND_DIREKTKAUF_VORGABE: AuslandDirektkauf = "neu";

const kern = definiereRegelStempel<AuslandDirektkauf>({
  feld: "auslandDirektkauf",
  envName: "OLY_AUSLAND_DIREKTKAUF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_DIREKTKAUF_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandDirektkaufSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandDirektkauf?: AuslandDirektkaufStempel | null } | null };

/** Wurde dieses Spiel als Direktkauf-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandDirektkaufSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandDirektkauf?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Direktkauf-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandDirektkauf {
  return istAuslandDirektkaufSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandDirektkaufStempelNachLaden(gameState: Quelle, schalter?: AuslandDirektkauf): AuslandDirektkaufStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandDirektkauf> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandDirektkaufStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandDirektkauf;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandDirektkauf: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandDirektkauf`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandDirektkauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandDirektkaufStempelNachLaden(gameState as Quelle), istAuslandDirektkaufSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandDirektkaufNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandDirektkauf) && !istAuslandDirektkaufSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandDirektkaufFuer(gameState: Quelle, matchdayId?: string | null): AuslandDirektkauf {
  const stempel = gameState?.seasonState?.auslandDirektkauf;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_DIREKTKAUF=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandDirektkaufNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_DIREKTKAUF"] ?? process.env["OLY_AUSLAND_DIREKTKAUF"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Darf man direkt bei Auslandsklubs bieten? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandDirektkaufAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandDirektkaufNotbremse()) return false;
  return auslandDirektkaufFuer(gameState, matchdayId) === "neu";
}
