/**
 * REGEL ALTER-LAUFZEIT (28.12., Vertragspoker Schritt 1b; Doku `docs/regeln/forderung-aufschlag.md`, Rechnung `lib/contracts/alter-laufzeit.ts`).
 *
 * `neu`: Die Forderung rechnet mit dem Schnitt der Vertragsjahre nach dem ueblichen Altersverlauf; Nachlassende bindet die KI kurz; ein Star, der unter seiner
 * Forderung bleibt, unterschreibt nur 1 bis 2 Saisons. Gilt fuer Menschen, KI-Klubs und Ausland.
 *
 * NUR NEUE SPIELE: nur `stempleAlterLaufzeitNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_ALTER_LAUFZEIT=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AlterLaufzeit = "alt" | "neu";

export type AlterLaufzeitWechsel = RegelWechsel<AlterLaufzeit>;

/** `ursprung: "neu"` = das Spiel wurde als Leistungsgehalt-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AlterLaufzeitStempel = RegelStempel<AlterLaufzeit> & { ursprung?: "neu" };

export const ALTER_LAUFZEIT_VORGABE: AlterLaufzeit = "neu";

const kern = definiereRegelStempel<AlterLaufzeit>({
  feld: "alterLaufzeitRegel",
  envName: "OLY_ALTER_LAUFZEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ALTER_LAUFZEIT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const alterLaufzeitRegelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { alterLaufzeitRegel?: AlterLaufzeitStempel | null } | null };

/** Wurde dieses Spiel als Leistungsgehalt-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAlterLaufzeitSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.alterLaufzeitRegel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Leistungsgehalt-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AlterLaufzeit {
  return istAlterLaufzeitSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function alterLaufzeitRegelStempelNachLaden(gameState: Quelle, schalter?: AlterLaufzeit): AlterLaufzeitStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AlterLaufzeit> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AlterLaufzeitStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).alterLaufzeitRegel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, alterLaufzeitRegel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.alterLaufzeitRegel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAlterLaufzeit<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, alterLaufzeitRegelStempelNachLaden(gameState as Quelle), istAlterLaufzeitSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAlterLaufzeitNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.alterLaufzeitRegel) && !istAlterLaufzeitSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function alterLaufzeitFuer(gameState: Quelle, matchdayId?: string | null): AlterLaufzeit {
  const stempel = gameState?.seasonState?.alterLaufzeitRegel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ALTER_LAUFZEIT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function alterLaufzeitNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ALTER_LAUFZEIT"] ?? process.env["OLY_ALTER_LAUFZEIT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Verlangen Leistungstraeger mehr (und zeigt die Akte den Charakter)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function alterLaufzeitAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || alterLaufzeitNotbremse()) return false;
  return alterLaufzeitFuer(gameState, matchdayId) === "neu";
}
