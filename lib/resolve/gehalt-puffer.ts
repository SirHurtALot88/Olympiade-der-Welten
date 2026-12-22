/**
 * REGEL GEHALT_PUFFER (22.12., Doku `docs/regeln/gehalt-puffer.md`, Rechnung `lib/finance/vorstand-budgetfreigabe.ts`, Ausland `lib/schatten/schatten-kern.ts`).
 *
 * Anlass, Chris 22.12.: „Die sollen ja auch Geld ausgeben können, also es darf ja sein, dass mal 130 % drin ist, aber im Schnitt wäre es ja zu hoch. Aber immer drunter heißt ja auch Horten.“ und
 * „Ich will das dann nicht künstlich limitieren, weil wir haben ja schon sowas wie die Notreserve.“
 *
 * Wirkung (nur KI-Klubs und Ausland, ab Saison 2; der menschliche Vorstandsrahmen bleibt): (1) die festen Polster-Anteile (15/33/50 %) und die Verdopplungs-Grenze der Gehaltsquote fallen weg; es gilt nur noch,
 * was Chris am 22.12. festgelegt hat: „Das Budget gilt immer fürs aktuelle Jahr.“ Abloese plus das Gehalt DIESES Jahres ueber den festen Einnahmen muss aus dem Geld ueber der Ruecklage kommen; jede Saison rechnet neu.
 * Die Mehrjahres-Pruefung `kaufHaltbar` entfaellt fuer neue Spiele. (2) Volle KI-Klubs duerfen fuer einen klar besseren Spieler (15 % wertvoller) einen eigenen abgeben, nur direkt von Klub zu Klub.
 * (3) Im Ausland ersetzt dieselbe Regel die festen 90 bis 97 % beim Kauf; bei Vereinslosen kommt der Puffer nur als Spielraum dazu; die Verlaengerung dort hat keine Sperre mehr, der Klub waehlt nur noch aus.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `kaufHaltbar`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_GEHALT_PUFFER=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 * Abfrage nur `gehaltPufferAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GehaltPuffer = "alt" | "neu";

export type GehaltPufferWechsel = RegelWechsel<GehaltPuffer>;

/** `ursprung: "neu"` = das Spiel wurde als Gehalt-Puffer-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type GehaltPufferStempel = RegelStempel<GehaltPuffer> & { ursprung?: "neu" };

export const GEHALT_PUFFER_VORGABE: GehaltPuffer = "neu";

const kern = definiereRegelStempel<GehaltPuffer>({
  feld: "gehaltPuffer",
  envName: "OLY_GEHALT_PUFFER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEHALT_PUFFER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gehaltPufferSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { gehaltPuffer?: GehaltPufferStempel | null } | null };

/** Wurde dieses Spiel als Gehalt-Puffer-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istGehaltPufferSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.gehaltPuffer?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Gehalt-Puffer-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): GehaltPuffer {
  return istGehaltPufferSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function gehaltPufferStempelNachLaden(gameState: Quelle, schalter?: GehaltPuffer): GehaltPufferStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<GehaltPuffer> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: GehaltPufferStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).gehaltPuffer;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, gehaltPuffer: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.gehaltPuffer`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleGehaltPuffer<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, gehaltPufferStempelNachLaden(gameState as Quelle), istGehaltPufferSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleGehaltPufferNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.gehaltPuffer) && !istGehaltPufferSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function gehaltPufferFuer(gameState: Quelle, matchdayId?: string | null): GehaltPuffer {
  const stempel = gameState?.seasonState?.gehaltPuffer;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_GEHALT_PUFFER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function gehaltPufferNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GEHALT_PUFFER"] ?? process.env["OLY_GEHALT_PUFFER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function gehaltPufferAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || gehaltPufferNotbremse()) return false;
  return gehaltPufferFuer(gameState, matchdayId) === "neu";
}

/**
 * Gilt die Puffer-Regel für DIESES unserer Teams? Nur KI-Klubs: der Vorstandsrahmen eines Menschen bleibt unverändert (auch wenn er Transfers an die KI abgegeben hat).
 */
export function gehaltPufferTeam(gameState: GameState, teamId: string): boolean {
  if (!gehaltPufferAktivFuer(gameState)) return false;
  const team = gameState.teams?.find((entry) => entry.teamId === teamId);
  if (!team) return false;
  const modus = getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai");
  return modus === "ai";
}
