/**
 * REGEL STARTPLATZ NACH LIGAWECHSEL (23.12., Fund aus PR #3109). `startplatz` war nach Auf- oder Abstieg der Rang aus der ALTEN Liga: ein Aufsteiger (2. der Liga 2) bekam
 * Sponsorleitern und Verbesserungsziele wie der Zweite der Liga 1, es gab zwei Zweite in Liga 1.
 *
 * Mit `neu` drueckt `startplatz` (und damit `rank` vor dem ersten Spieltag) den Platz in der Liga der NEUEN Saison aus: Aufsteiger hinten, Absteiger vorn, jeweils in ihrer
 * alten Reihenfolge (`lib/season/startplatz-ligawechsel.ts`). Start- und Endplatz zaehlen dann in derselben Liga (Anzeigen: `startLiga` = Liga der Saison).
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleStartplatzLigaNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von
 * `alt` auf `neu` (laufende Stande behalten Leitern und Historie). Rueckweg `OLY_STARTPLATZ_LIGA=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.startplatzLiga`), nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StartplatzLiga = "alt" | "neu";

export type StartplatzLigaWechsel = RegelWechsel<StartplatzLiga>;

/** `ursprung: "neu"` = das Spiel wurde als Startplatz-Liga-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type StartplatzLigaStempel = RegelStempel<StartplatzLiga> & { ursprung?: "neu" };

export const STARTPLATZ_LIGA_VORGABE: StartplatzLiga = "neu";

const kern = definiereRegelStempel<StartplatzLiga>({
  feld: "startplatzLiga",
  envName: "OLY_STARTPLATZ_LIGA",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: STARTPLATZ_LIGA_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const startplatzLigaSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { startplatzLiga?: StartplatzLigaStempel | null } | null };

/** Wurde dieses Spiel als Startplatz-Liga-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istStartplatzLigaSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.startplatzLiga?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Startplatz-Liga-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): StartplatzLiga {
  return istStartplatzLigaSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function startplatzLigaStempelNachLaden(gameState: Quelle, schalter?: StartplatzLiga): StartplatzLigaStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<StartplatzLiga> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: StartplatzLigaStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).startplatzLiga;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, startplatzLiga: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.startplatzLiga`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleStartplatzLiga<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, startplatzLigaStempelNachLaden(gameState as Quelle), istStartplatzLigaSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleStartplatzLigaNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.startplatzLiga) && !istStartplatzLigaSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function startplatzLigaFuer(gameState: Quelle, matchdayId?: string | null): StartplatzLiga {
  const stempel = gameState?.seasonState?.startplatzLiga;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_STARTPLATZ_LIGA=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function startplatzLigaNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_STARTPLATZ_LIGA"] ?? process.env["OLY_STARTPLATZ_LIGA"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Zaehlt der Startplatz in diesem Spielstand in der Liga der laufenden Saison? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function startplatzLigaAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || startplatzLigaNotbremse()) return false;
  return startplatzLigaFuer(gameState, matchdayId) === "neu";
}
