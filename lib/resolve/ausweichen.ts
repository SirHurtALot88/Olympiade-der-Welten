/**
 * REGEL AUSWEICHEN (28.12., Doku `docs/regeln/dirty-sport.md`, Abschnitt "Ausweichen und Davonlaufen").
 *
 * Chris am 28.12.: „wenn er es mitbekommt, dass jemand ankommt und chargt und ihn tackeln will, gibt es natürlich auch eine Chance
 * auszuweichen. Also es ist nicht einfach so, dass er tanky sein muss [...] er kann vielleicht auch dodgen oder ist generell schnell genug
 * wegzurennen“. Motor: `arena-engine/20-07` (`dsAusweichArt`), je Disziplin zugeschaltet (`c.ausweichen`).
 *
 * Gilt für Spiele mit dem Streit-Stempel `dirtySport`: neue Spiele ab Saison 1, laufende ab dem NÄCHSTEN Saisonwechsel. Der Stempel
 * merkt sich je Saison die angeschlossenen Disziplinen: eine später angeschlossene kommt in laufenden Spielen erst mit der nächsten Saison.
 * Wirkt nur zusammen mit `dirtySport`.
 *
 * SCHALTER `OLY_AUSWEICHEN` (Server): leer | "neu" = an; "alt" | "aus" = Rückweg ab nächstem Spieltag; "alt-sofort" | "aus-sofort" = Notbremse.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle } from "@/lib/resolve/regel-stempel-kern";

export type Ausweichen = "alt" | "neu";

export type AusweichenStempel = RegelStempel<Ausweichen> & { disziplinen: string[] };

/** Disziplinen, deren Motor das Ausweichen angeschlossen hat. */
export const AUSWEICHEN_DISZIPLINEN: ReadonlySet<string> = new Set<string>(["hockey"]);

const kern = definiereRegelStempel<Ausweichen>({
  feld: "ausweichen",
  envName: "OLY_AUSWEICHEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: "neu",
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const ausweichenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & {
  seasonState?: { ausweichen?: AusweichenStempel | null; dirtySport?: { ursprung?: "neu" } | null } | null;
};

/** LADE-MIGRATION, NEUES SPIEL, SAISONWECHSEL und SPIELTAG. Nur Spiele mit dem Streit-Stempel. Rein und idempotent. */
export function stempleAusweichen<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  const quelle = gameState as Quelle;
  if (!gameState?.seasonState || quelle?.seasonState?.dirtySport?.ursprung !== "neu") return gameState;
  const stempel = kern.stempelNachLaden(quelle);
  if (!stempel) return gameState;
  const alt = quelle?.seasonState?.ausweichen;
  const disziplinen = alt && alt.seasonId === stempel.seasonId ? alt.disziplinen : [...AUSWEICHEN_DISZIPLINEN];
  const neu: AusweichenStempel = { ...stempel, disziplinen };
  if (JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ausweichen: neu } };
}

/** NOTBREMSE: „aus-sofort“ bzw. „alt-sofort“ schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_AUSWEICHEN ?? process.env.OLY_AUSWEICHEN ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags. Ohne Stempel gilt immer die alte. */
export function ausweichenFuer(gameState: Quelle, matchdayId?: string | null): Ausweichen {
  if (!gameState?.seasonState?.ausweichen || notbremse()) return "alt";
  return kern.fuer(gameState, matchdayId);
}

/** Gilt Ausweichen an diesem Spieltag in dieser Disziplin? */
export function ausweichenAktivFuer(gameState: Quelle, disziplin: string, matchdayId?: string | null): boolean {
  if (ausweichenFuer(gameState, matchdayId) !== "neu") return false;
  const liste = gameState?.seasonState?.ausweichen?.disziplinen ?? [];
  return disziplin === "alle" ? liste.length > 0 : liste.includes(disziplin);
}
