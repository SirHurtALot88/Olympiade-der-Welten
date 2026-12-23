/**
 * REGEL START-ZIELE (22.12.). Chris: „Sollte man nicht erst mit dem Vorstand sprechen, damit man erstens seine Ziele kennt, dann zweitens mit den Sponsoren [...], bevor man dann in den
 * Draft reingeht und Spieler kauft, weil man muss ja wissen, wenn man irgendwie, weiß ich nicht, das Ziel hat, wäre in Power der Drittbeste, dann kaufe ich entsprechend ja da vielleicht stärkere Spieler.“
 *
 * Mit `neu` (PM-Festlegungen 22.12.): Vorstand, Sponsor und Scouting kommen vor dem Draft. Rangziel und ein Bereichsziel je Klub stehen beim Anlegen fest (`lib/board/start-ziele-stand.ts`),
 * das Farbziel des Sponsors ebenfalls; der Draft ändert sie nicht mehr. Die KI-Klubs gewichten das Bereichsziel beim Draften leicht. Doku: `docs/regeln/start-ziele.md`.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleStartZieleNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rückweg `OLY_START_ZIELE=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.startZiele`), nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StartZiele = "alt" | "neu";

export type StartZieleWechsel = RegelWechsel<StartZiele>;

/** `ursprung: "neu"` = das Spiel wurde als Start-Ziele-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type StartZieleStempel = RegelStempel<StartZiele> & { ursprung?: "neu" };

export const START_ZIELE_VORGABE: StartZiele = "neu";

const kern = definiereRegelStempel<StartZiele>({
  feld: "startZiele",
  envName: "OLY_START_ZIELE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: START_ZIELE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const startZieleSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { startZiele?: StartZieleStempel | null } | null };

/** Wurde dieses Spiel als Start-Ziele-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istStartZieleSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.startZiele?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Start-Ziele-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): StartZiele {
  return istStartZieleSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function startZieleStempelNachLaden(gameState: Quelle, schalter?: StartZiele): StartZieleStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<StartZiele> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: StartZieleStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).startZiele;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, startZiele: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.startZiele`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleStartZiele<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, startZieleStempelNachLaden(gameState as Quelle), istStartZieleSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleStartZieleNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.startZiele) && !istStartZieleSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function startZieleFuer(gameState: Quelle, matchdayId?: string | null): StartZiele {
  const stempel = gameState?.seasonState?.startZiele;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_START_ZIELE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function startZieleNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_START_ZIELE"] ?? process.env["OLY_START_ZIELE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel in diesem Spielstand? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse nein. */
export function startZieleAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || startZieleNotbremse()) return false;
  return startZieleFuer(gameState, matchdayId) === "neu";
}
