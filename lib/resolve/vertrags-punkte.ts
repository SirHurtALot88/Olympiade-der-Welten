/**
 * REGEL VERTRAGS_PUNKTE (24.12., Doku `docs/regeln/vertrags-punkte.md`).
 *
 * Chris 24.12.: „das soll wie normale verhandlungen alles beinhalten“. `neu`: beim eigenen Draft-Pick gibt es wie beim Kauf eine
 * Kaderrolle, eine Ausstiegsklausel und eine Einsatzprämie. KI-Teams, Auto-Pick und Wunschliste unterschreiben wie bisher ohne.
 *
 * HÄNGT AN `draftLaufzeit` (wie `draftVerhandlung`): gilt in Spielen mit Vertragslänge im Draft (`ursprung: "neu"`), dort sofort beim
 * Laden, also auch vor und während eines laufenden Drafts. Gebuchte Picks bleiben, wie sie sind.
 *
 * SCHALTER `OLY_VERTRAGS_PUNKTE` (Server): nicht gesetzt = neu; "alt" | "aus" (auch mit "-sofort") = ohne diese Punkte.
 * Schon vereinbarte Rollen und Klauseln bleiben bestehen (dafür gelten ihre eigenen Stempel).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { DraftLaufzeitStempel } from "@/lib/resolve/draft-laufzeit";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle } from "@/lib/resolve/regel-stempel-kern";

export type VertragsPunkteRegel = "alt" | "neu";

export type VertragsPunkteStempel = RegelStempel<VertragsPunkteRegel>;

const kern = definiereRegelStempel<VertragsPunkteRegel>({
  feld: "vertragsPunkte",
  envName: "OLY_VERTRAGS_PUNKTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: "neu",
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vertragsPunkteSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftLaufzeit?: DraftLaufzeitStempel | null; vertragsPunkte?: VertragsPunkteStempel | null } | null };

/** Ohne Vertragslaenge im Draft (`draftLaufzeit`, Ursprung neu) bleibt es `alt`: aeltere Spiele aendern sich nicht. */
function wirksamerSchalter(gameState: Quelle): VertragsPunkteRegel {
  return gameState?.seasonState?.draftLaufzeit?.ursprung === "neu" ? kern.schalter() : "alt";
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vertragsPunkte`. Rein und idempotent; nach dem `draftLaufzeit`-Stempel aufrufen. */
export function stempleVertragsPunkte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const neu = kern.stempelNachLaden(gameState as Quelle, wirksamerSchalter(gameState as Quelle));
  if (!neu) return gameState;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vertragsPunkte;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vertragsPunkte: neu } };
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: was der Stempel setzen wuerde. */
export function vertragsPunkteFuer(gameState: Quelle, matchdayId?: string | null): VertragsPunkteRegel {
  const stempel = gameState?.seasonState?.vertragsPunkte;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

export function vertragsPunkteAktivFuer(gameState: Quelle | null | undefined): boolean {
  return Boolean(gameState) && vertragsPunkteFuer(gameState as Quelle) === "neu";
}
