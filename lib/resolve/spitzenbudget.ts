/**
 * REGEL SPITZENBUDGET (18.12.): In Saison 1 gibt der Vorstand dem Team mit dem groessten Startbudget je Liga 100 % statt der Quote nach Vertrauen frei.
 *
 * ANLASS, Chris am 18.12.: „Mavericks haben sehr viel cash uebrig gehabt und ein schwaches team und spielen als meister gegen den abstieg,
 * das darf so nicht passieren.“ Befund am Live-Stand: M-M (Startbudget 325 + 122 Aufschlag = 447 C, hoechstes der Liga) hat Vorstandsvertrauen 3,
 * der Vorstand gab nur 80 % frei, 134 C blieben gesperrt; die KI gab die freigegebenen 322 C zu 97 % aus. In Saison 1 gibt es nach dem Draft kein
 * Fenster mehr, das Geld lag die ganze Saison still. Bitten beim Vorstand scheitern bei Vertrauen 3 am Preis. Gilt fuer Mensch und KI gleich.
 * Doku: `docs/design/spitzenbudget-18-12.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.spitzenbudget`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SPITZENBUDGET` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Spitzenbudget = "alt" | "neu";

export type SpitzenbudgetWechsel = RegelWechsel<Spitzenbudget>;

export type SpitzenbudgetStempel = RegelStempel<Spitzenbudget>;

export const SPITZENBUDGET_VORGABE: Spitzenbudget = "neu";

const kern = definiereRegelStempel<Spitzenbudget>({
  feld: "spitzenbudget",
  envName: "OLY_SPITZENBUDGET",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPITZENBUDGET_VORGABE,
  neuErstAbSaisonwechsel: true,
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spitzenbudgetSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function spitzenbudgetStempelNachLaden(gameState: RegelStempelQuelle, schalter: Spitzenbudget = spitzenbudgetSchalter()): SpitzenbudgetStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.spitzenbudget`. Rein und idempotent. */
export function stempleSpitzenbudget<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function spitzenbudgetFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): Spitzenbudget {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt die Regel in dieser Saison? Stempel „neu“ (neues Spiel ab Saison 1; ein laufender Spielstand erst ab dem Saisonwechsel, dort ist sie aus). */
export function spitzenbudgetAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return spitzenbudgetFuer(gameState, matchdayId) === "neu";
}

type TeamMitBudget = { teamId: string; budget?: number; cash?: number };

/**
 * Hat dieses Team ein groesseres Startbudget als jedes andere seiner Liga (bei Gleichstand keines)? Mit Liga-Split zaehlt die eigene Liga,
 * sonst die ganze Liga. Reine Funktion; `ligaVon` liefert die Liga eines Teams oder null.
 */
export function istSpitzenbudgetTeam(teams: readonly TeamMitBudget[], teamId: string, ligaVon: (teamId: string) => string | null): boolean {
  const wert = (t: TeamMitBudget) => t.budget ?? t.cash ?? 0;
  const ich = teams.find((t) => t.teamId === teamId);
  if (!ich) return false;
  const liga = ligaVon(teamId);
  const gleiche = teams.filter((t) => ligaVon(t.teamId) === liga);
  return gleiche.every((t) => t.teamId === teamId || wert(t) < wert(ich) - 1e-9);
}
