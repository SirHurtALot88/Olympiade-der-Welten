/**
 * CLIMBING-ROUTE JE SAISON (30.11., docs/design/climbing-lange-route-30-11.md).
 *
 * Chris 30.11.: „Du sollst Sachen nicht zwanghaft langsamer abspielen! Die Geschwindigkeit vom Abspielen soll überall gleich sein, das
 * Klettern muss dann länger gehen“ (wie beim Zeitfahren, wo mehrere Gebiete von den Leuten verfolgt werden). Zielband der Spieldauer:
 * 3 bis 5 Minuten, Ziel etwa 4. Die Canyon-Wand dauerte ohne die Anzeige-Bremse 1,7 nur 54 bis 82 Sekunden.
 *
 * ZWEI REGELN (Motor `canyonRouteWaehlen()` in public/mockups/battle-mode.engine.js):
 *   lang  drei Gebiete hintereinander: Canyon, Eisfall, Halle. Zwischen ihnen eine Seilbrücke oben über die Lücke und das Abseilen an der
 *         linken Kante des nächsten Gebiets (erholt die Puste). Jedes Gebiet hat Einstieg, Band mit Rastpunkten, Engstelle und die
 *         Gabelung in drei Wege; die Seilschaft bleibt auf ihrem Weg. Die Glocke hängt am Grat des letzten Gebiets. Die Kamera folgt der Spitze.
 *   kurz  die eine Canyon-Wand bis zum 30.11. (bit-gleich, Fingerabdruck `CLIMBING-ROUTE-KURZ`).
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.climbingRoute`, je Saison), gesetzt beim Anlegen eines Spiels und beim
 * Saisonwechsel (Lade-Migration und Buchung, `stempleClimbingRoute`). Host, Chromium-Runner und Node-Motor lesen `climbingRouteFuer()` und
 * reichen sie im Kader-Umschlag als `formatByDisciplineId.climbingRoute` an den Motor; derselbe Wert steht im Eingabe-Hash des Vorlaufs
 * und wählt die PP-/E1-Anker (Variante "routeKurz"). Gebuchte Spieltage behalten ihre Route: der Stempel gilt je Saison und ändert sich
 * nie mitten in einer begonnenen Saison.
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NÄCHSTEN Saisonwechsel (die begonnene Saison läuft die kurze Route
 * zu Ende). SCHALTER `OLY_CLIMBING_ROUTE` (nur Server; im Browser `NEXT_PUBLIC_OLY_CLIMBING_ROUTE`):
 *   nicht gesetzt | "lang" | "an"          lange Route für neue Saisons (Standard)
 *   "kurz" | "aus" | "0" | "false"         neue Saisons wieder mit der kurzen Route; gestempelte Saisons behalten ihre Regel
 *   "aus-sofort"                           Notbremse: jeder Rechenweg rechnet sofort mit der kurzen Route (auch die laufende Saison)
 *
 * Rein, synchron, ohne node:-Importe (läuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type ClimbingRoute = "kurz" | "lang";

export type ClimbingRouteStempel = {
  /** Die Saison, für die der Stempel gilt. Ein Stempel einer anderen Saison zählt nicht. */
  seasonId: string;
  regel: ClimbingRoute;
};

export const CLIMBING_ROUTE_VORGABE: ClimbingRoute = "lang";

/** Die Disziplin, deren Route die Regel bestimmt. */
export const CLIMBING_ROUTE_DISZIPLIN = "climbing";

export type ClimbingRouteSchalter = ClimbingRoute | "aus-sofort";

function leseSchalter(wert: string | undefined): ClimbingRouteSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort") return "aus-sofort";
  if (w === "kurz" || w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "kurz";
  return "lang";
}

/** Was der Schalter verlangt. Browser-Variante zuerst, dann Server. */
export function climbingRouteSchalter(): ClimbingRouteSchalter {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_CLIMBING_ROUTE) ?? leseSchalter(process.env.OLY_CLIMBING_ROUTE) ?? CLIMBING_ROUTE_VORGABE
  );
}

type RegelQuelle =
  | {
      seasonState?:
        | (Pick<SeasonState, "seasonId" | "matchdayResults"> & { climbingRoute?: ClimbingRouteStempel | null })
        | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle): ClimbingRouteStempel | null {
  const stempel = gameState?.seasonState?.climbingRoute;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || (stempel.regel !== "kurz" && stempel.regel !== "lang")) return null;
  return stempel;
}

/**
 * Der Stempel, den der Spielstand trägt: ein gültiger Stempel bleibt; sonst neue Saison (nichts gewertet) -> die Regel des
 * Schalters; eine schon begonnene Saison ohne Stempel (Spielstand von vor dem 30.11.) läuft die kurze Route zu Ende.
 * Rein; `null` ohne bekannte Saison.
 */
export function climbingRouteStempelNachLaden(
  gameState: RegelQuelle,
  schalter: ClimbingRouteSchalter = climbingRouteSchalter(),
): ClimbingRouteStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(gameState);
  if (vorhanden) return vorhanden;
  const gebucht = (gameState?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  if (gebucht || schalter !== "lang") return { seasonId, regel: "kurz" };
  return { seasonId, regel: "lang" };
}

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts): setzt `seasonState.climbingRoute`.
 * Rein und idempotent; gibt dasselbe Objekt zurück, wenn sich nichts ändert. Nur Battle-Spielstände.
 */
export function stempleClimbingRoute<
  T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null },
>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = climbingRouteStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { climbingRoute?: ClimbingRouteStempel | null }).climbingRoute;
  if (alt && alt.seasonId === neu.seasonId && alt.regel === neu.regel) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, climbingRoute: neu } };
}

/**
 * DIE REGEL DER LAUFENDEN SAISON -- die einzige Abfrage für Motor-Umschlag, Eingabe-Hash, PP-/E1-Anker und Anzeige. Notbremse
 * `aus-sofort`: immer "kurz". Ohne Stempel (Rechentests, Spielstand vor der Lade-Migration) dieselbe Regel, die die Lade-Migration
 * setzen würde.
 */
// `matchdayId` steht in der Signatur wie bei den Spieltags-Stempeln (gleiche Aufrufstellen); die Regel gilt je Saison.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function climbingRouteFuer(gameState: RegelQuelle, _matchdayId?: string | null): ClimbingRoute {
  const schalter = climbingRouteSchalter();
  if (schalter === "aus-sofort") return "kurz";
  const stempel = gueltigerStempel(gameState) ?? climbingRouteStempelNachLaden(gameState, schalter);
  return stempel?.regel ?? (schalter === "lang" ? "lang" : "kurz");
}

/** Anker-Variante der PP-/E1-Anker für einen Spieltag dieser Disziplin: "routeKurz" für Climbing auf der kurzen Route. */
export function climbingRouteAnkerVariante(
  gameState: RegelQuelle,
  disciplineId: string | null | undefined,
): "routeKurz" | undefined {
  if (disciplineId !== CLIMBING_ROUTE_DISZIPLIN) return undefined;
  return climbingRouteFuer(gameState) === "kurz" ? "routeKurz" : undefined;
}
