/**
 * AWARDS-REGEL JE SAISON (29.11., docs/design/awards-historie-bau-29-11.md; Muster `lib/medaillen/medaillen-regel.ts`).
 *
 * Spieler-Awards mit Stufen (Gold, Silber, Bronze) werden am Saisonende gebucht (`lib/awards/awards-vergabe.ts`) und heben in der
 * FOLGENDEN Saison Moral und Werbewert der Gewinner (Konzept 11.4, Chris 24.11.: „Awards heben Moral und Werbewert, je Award
 * verschieden“). Weil das Spiel veraendert wird (Moral, Geld ueber das Marketing), steht die Regel IM SPIELSTAND
 * (`seasonState.awardsRegel`), gesetzt beim Anlegen eines Spiels und beim Saisonwechsel.
 *
 * BESTEHENDE SAVES: ohne Stempel gilt "aus" (Lade-Migration `stempleAwardsNachLaden`); ab dem naechsten Saisonwechsel gilt der Schalter.
 *
 * SCHALTER `OLY_AWARDS` (nur Server): leer | "an" = neue Saisons "an"; "aus" = Rueckweg fuer neue Saisons (keine Vergabe, keine Wirkung);
 * "aus-sofort" = Notbremse (auch in der laufenden Saison). `OLY_AWARDS_WIRKUNG=aus` = die Awards werden vergeben und gezeigt, heben aber
 * weder Moral noch Werbewert. Jeder Rechenweg fragt `awardsAktiv(gameState)` bzw. `awardsWirkungAktiv(gameState)`, nie die Variable.
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import type { AwardsRegelStempel, AwardsWirkung } from "@/lib/awards/awards-typen";

type Schalter = "an" | "aus" | "aus-sofort";

function leseSchalter(wert: string | undefined): Schalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort" || w === "aus_sofort" || w === "notbremse") return "aus-sofort";
  if (w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off" || w === "alt") return "aus";
  return "an";
}

export function awardsSchalter(): Schalter {
  return leseSchalter(process.env.OLY_AWARDS) ?? "an";
}

export function awardsWirkungSchalter(): "an" | "aus" {
  const w = leseSchalter(process.env.OLY_AWARDS_WIRKUNG);
  return w === null || w === "an" ? "an" : "aus";
}

export type AwardsQuelle =
  | {
      season?: { id?: string } | null;
      seasonState?: (Pick<SeasonState, "seasonId"> & Partial<Pick<SeasonState, "awardsRegel">>) | null;
    }
  | null
  | undefined;

/** OVR jedes Spielers mit Vertrag zu Saisonbeginn: der Start fuer den Most Improved Player. */
export function ovrStartAus(gameState: Pick<GameState, "players">): Record<string, number> {
  const aus: Record<string, number> = {};
  for (const p of gameState.players ?? []) {
    const ovr = p.ovr ?? p.rating;
    if (typeof ovr === "number" && Number.isFinite(ovr)) aus[p.id] = Math.round(ovr * 100) / 100;
  }
  return aus;
}

export function awardsRegelFuerNeueSaison(
  seasonId: string,
  stand?: { ovrStart?: Record<string, number>; wirkungVorsaison?: Record<string, AwardsWirkung> },
): AwardsRegelStempel {
  const wirkung = awardsWirkungSchalter();
  return {
    seasonId,
    regel: awardsSchalter() === "an" ? "an" : "aus",
    katalog: "v1",
    wirkung,
    ...(stand?.ovrStart && Object.keys(stand.ovrStart).length > 0 ? { ovrStart: stand.ovrStart } : {}),
    ...(stand?.wirkungVorsaison && Object.keys(stand.wirkungVorsaison).length > 0 ? { wirkungVorsaison: stand.wirkungVorsaison } : {}),
  };
}

export function stempleAwardsBeimAnlegen(gameState: GameState): GameState {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  if (!seasonId || !gameState.seasonState) return gameState;
  if (gameState.seasonState.awardsRegel?.seasonId === seasonId) return gameState;
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, awardsRegel: awardsRegelFuerNeueSaison(seasonId, { ovrStart: ovrStartAus(gameState) }) },
  };
}

export function stempleAwardsNachLaden<T extends { seasonState?: SeasonState | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  if (!seasonId || gameState.seasonState.awardsRegel?.seasonId === seasonId) return gameState;
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, awardsRegel: { seasonId, regel: "aus" as const, katalog: "v1" as const, wirkung: "aus" as const } },
  };
}

export function gueltigerAwardsStempel(gameState: AwardsQuelle): AwardsRegelStempel | null {
  const stempel = gameState?.seasonState?.awardsRegel;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  if (!stempel || !seasonId || stempel.seasonId !== seasonId) return null;
  return stempel;
}

/** Werden die Awards dieser Saison vergeben? Gueltiger Stempel "an", keine Notbremse. */
export function awardsAktiv(gameState: AwardsQuelle): boolean {
  if (awardsSchalter() === "aus-sofort") return false;
  const stempel = gueltigerAwardsStempel(gameState);
  return Boolean(stempel && stempel.regel === "an" && !stempel.notbremse);
}

/** Wirken die Awards der Vorsaison auf Moral und Werbewert? Stempel `wirkung: "an"` und Awards aktiv. */
export function awardsWirkungAktiv(gameState: AwardsQuelle): boolean {
  if (!awardsAktiv(gameState)) return false;
  if (leseSchalter(process.env.OLY_AWARDS_WIRKUNG) === "aus-sofort") return false;
  return gueltigerAwardsStempel(gameState)?.wirkung === "an";
}
