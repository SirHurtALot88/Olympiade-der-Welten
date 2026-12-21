/**
 * REGEL HANDGELD-NUR-FREI (21.12.; Doku `docs/regeln/handgeld.md`, Abschnitt „Nur bei ablösefreien Wechseln“; baut auf `handgeldRegel`).
 *
 * Chris 21.12.: „Keine Ablöse, kein Handgeld.“ Handgeld gibt es nur, wenn ein Spieler ablösefrei kommt (Vertragslose). Wer einen Spieler von einem Team KAUFT, zahlt die Ablöse und sonst nichts
 * obendrauf (kein Berater, kein Handgeld). Wirkung: `handgeldFuerKauf` liefert fuer einen Spieler, der noch in einem Kader steht, `null`.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleHandgeldNurFreiNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_HANDGELD_NUR_FREI=alt` ab dem naechsten gewerteten Spieltag (Handgeld auch bei Ablöse-Kaeufen wie bisher), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.handgeldNurFrei`); jede Rechenstelle fragt `handgeldNurFreiAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type HandgeldNurFrei = "alt" | "neu";

export type HandgeldNurFreiWechsel = RegelWechsel<HandgeldNurFrei>;

/** `ursprung: "neu"` = das Spiel wurde als Handgeld-nur-frei-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type HandgeldNurFreiStempel = RegelStempel<HandgeldNurFrei> & { ursprung?: "neu" };

export const HANDGELD_NUR_FREI_VORGABE: HandgeldNurFrei = "neu";

const kern = definiereRegelStempel<HandgeldNurFrei>({
  feld: "handgeldNurFrei",
  envName: "OLY_HANDGELD_NUR_FREI",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: HANDGELD_NUR_FREI_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const handgeldNurFreiSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { handgeldNurFrei?: HandgeldNurFreiStempel | null } | null };

/** Wurde dieses Spiel als Handgeld-nur-frei-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istHandgeldNurFreiSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.handgeldNurFrei?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Handgeld-nur-frei-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): HandgeldNurFrei {
  return istHandgeldNurFreiSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function handgeldNurFreiStempelNachLaden(gameState: Quelle, schalter?: HandgeldNurFrei): HandgeldNurFreiStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<HandgeldNurFrei> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: HandgeldNurFreiStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).handgeldNurFrei;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, handgeldNurFrei: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.handgeldNurFrei`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleHandgeldNurFrei<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, handgeldNurFreiStempelNachLaden(gameState as Quelle), istHandgeldNurFreiSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleHandgeldNurFreiNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.handgeldNurFrei) && !istHandgeldNurFreiSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function handgeldNurFreiFuer(gameState: Quelle, matchdayId?: string | null): HandgeldNurFrei {
  const stempel = gameState?.seasonState?.handgeldNurFrei;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_HANDGELD_NUR_FREI=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function handgeldNurFreiNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_HANDGELD_NUR_FREI"] ?? process.env["OLY_HANDGELD_NUR_FREI"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gibt es Handgeld nur bei ablösefreien Wechseln? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function handgeldNurFreiAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || handgeldNurFreiNotbremse()) return false;
  return handgeldNurFreiFuer(gameState, matchdayId) === "neu";
}
