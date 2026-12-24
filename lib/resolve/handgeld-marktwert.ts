/**
 * REGEL HANDGELD_MARKTWERT (24.12., Doku `docs/regeln/handgeld.md`, Abschnitt „Jeder Ablösefreie kostet Handgeld“).
 *
 * Chris 24.12.: „Ja ablösefreie sollen immer handgeld kosten. Je mehr sie normal an mw hätten desto mehr handgeld. Spieler wo vertrag in vertrag übergeht haben das nicht.“
 *   "neu"  jeder ablösefreie Neuzugang kostet einen mit dem Marktwert steigenden Anteil seines Marktwerts (`lib/contracts/handgeld.ts`)
 *   "alt"  Handgeld als Anteil des Jahresgehalts nach Marktklasse (Rotation 0)
 *
 * NUR NEUE SPIELE ab Saison 1; Laden, Saisonwechsel und Spieltag fuehren den Wert fort. Gilt nur mit der Handgeld-Regel.
 * Rueckweg `OLY_HANDGELD_MARKTWERT=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `handgeldMarktwertAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type HandgeldMarktwert = "alt" | "neu";

export type HandgeldMarktwertWechsel = RegelWechsel<HandgeldMarktwert>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type HandgeldMarktwertStempel = RegelStempel<HandgeldMarktwert> & { ursprung?: "neu" };

export const HANDGELD_MARKTWERT_VORGABE: HandgeldMarktwert = "neu";

const kern = definiereRegelStempel<HandgeldMarktwert>({
  feld: "handgeldMarktwert",
  envName: "OLY_HANDGELD_MARKTWERT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: HANDGELD_MARKTWERT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const handgeldMarktwertSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { handgeldMarktwert?: HandgeldMarktwertStempel | null } | null };

/** Wurde dieses Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istHandgeldMarktwertSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.handgeldMarktwert?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): HandgeldMarktwert {
  return istHandgeldMarktwertSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function handgeldMarktwertStempelNachLaden(gameState: Quelle, schalter?: HandgeldMarktwert): HandgeldMarktwertStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<HandgeldMarktwert> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: HandgeldMarktwertStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).handgeldMarktwert;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, handgeldMarktwert: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.handgeldMarktwert`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleHandgeldMarktwert<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, handgeldMarktwertStempelNachLaden(gameState as Quelle), istHandgeldMarktwertSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleHandgeldMarktwertNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.handgeldMarktwert) && !istHandgeldMarktwertSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function handgeldMarktwertFuer(gameState: Quelle, matchdayId?: string | null): HandgeldMarktwert {
  const stempel = gameState?.seasonState?.handgeldMarktwert;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_HANDGELD_MARKTWERT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function handgeldMarktwertNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_HANDGELD_MARKTWERT"] ?? process.env["OLY_HANDGELD_MARKTWERT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Zahlt jeder Abloesefreie Handgeld nach Marktwert? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function handgeldMarktwertAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || handgeldMarktwertNotbremse()) return false;
  return handgeldMarktwertFuer(gameState, matchdayId) === "neu";
}
