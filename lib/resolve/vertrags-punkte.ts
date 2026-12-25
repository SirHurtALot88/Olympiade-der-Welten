/**
 * REGEL VERTRAGS_PUNKTE (24.12., Doku `docs/regeln/vertrags-punkte.md`).
 *
 * Chris 24.12.: „das soll wie normale verhandlungen alles beinhalten“. `neu`: an jedem Tisch (Draft, Verlaengerung, Vertragslose, Kauf)
 * kann der Mensch Kaderrolle, Ausstiegsklausel und Einsatzpraemie vereinbaren. KI-Teams, Auto-Pick und Wunschliste unterschreiben wie
 * bisher ohne. Gilt in jedem Spielstand; von sich aus VERLANGEN tut der Spieler sie nur mit den Verhandlungs-Stempeln neuer Spiele.
 * Am Draft-Tisch zusaetzlich nur mit Vertragslaenge im Draft (`draftLaufzeit`).
 *
 * SCHALTER `OLY_VERTRAGS_PUNKTE` (Server): nicht gesetzt = neu; "alt" | "aus" (auch mit "-sofort") = ohne diese Punkte.
 * Schon vereinbarte Rollen und Klauseln bleiben bestehen (dafür gelten ihre eigenen Stempel).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle } from "@/lib/resolve/regel-stempel-kern";
import { verhandlungSpielerAktivFuer } from "@/lib/resolve/verhandlung-spieler";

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

type Quelle = RegelStempelQuelle & { seasonState?: { vertragsPunkte?: VertragsPunkteStempel | null } | null };

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vertragsPunkte`. Rein und idempotent. */
export function stempleVertragsPunkte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const neu = kern.stempelNachLaden(gameState as Quelle);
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
  return kern.schalter();
}

export function vertragsPunkteAktivFuer(gameState: Quelle | null | undefined): boolean {
  return Boolean(gameState) && vertragsPunkteFuer(gameState as Quelle) === "neu";
}

/*
 * WIRKEN DIE ZUSAGEN? Ein Rabatt ohne Folge waere geschenktes Geld. In Spielstaenden ohne die Verhandlungs-Stempel der neuen Spiele
 * traegt darum `vertragsPunkte` die Wirkung (nur wenn der Stempel wirklich im Spielstand steht, er kommt beim Laden dazu);
 * wo es die Verhandlungs-Stempel gibt, bleiben sie (samt ihrem Rueckweg) massgeblich.
 */
type ZusagenQuelle = Quelle & { seasonState?: { verhandlungSpieler?: { ursprung?: "neu" } | null; verhandlungKlauseln?: { ursprung?: "neu" } | null } | null };

function wirkungAusVertragsPunkten(gameState: ZusagenQuelle): boolean {
  return Boolean(gameState.seasonState?.vertragsPunkte) && vertragsPunkteAktivFuer(gameState);
}

/** Zaehlt ein Rollenversprechen (Einsaetze-Forderung, Moral, Markierung in der Einsatzliste)? */
export function rollenZusageWirkt(gameState: ZusagenQuelle): boolean {
  if (verhandlungSpielerAktivFuer(gameState as never)) return true;
  return gameState.seasonState?.verhandlungSpieler?.ursprung !== "neu" && wirkungAusVertragsPunkten(gameState);
}

/** Zieht eine Ausstiegsklausel auch ohne `verhandlungKlauseln`-Stempel? (Mit Stempel entscheidet dieser.) */
export function ausstiegWirktOhneKlauselStempel(gameState: ZusagenQuelle): boolean {
  return gameState.seasonState?.verhandlungKlauseln?.ursprung !== "neu" && wirkungAusVertragsPunkten(gameState);
}
