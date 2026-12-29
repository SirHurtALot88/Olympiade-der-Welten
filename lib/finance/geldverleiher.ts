/**
 * DIE CASH CREATORS ALS GELDVERLEIHER (22.12., Stempel `geldverleiher`, Doku `docs/regeln/geldverleiher.md`).
 *
 * Reine Zahlen und Fragen an den Spielstand; gebucht wird in `loan-service.ts` (Liga) und `lib/schatten/klub-darlehen.ts` (Ausland). Alles gilt nur fuer die
 * von der KI gefuehrten Cash Creators: ein Mensch wird nie ohne Zustimmung zum Geldgeber (dafuer bleibt das Kredit-Budget `lendingBudget`).
 *
 * Alle Grenzen haengen an den festen Einnahmen des Klubs (wachsen mit, keine festen C-Deckel).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { handelsSockelFuer } from "@/lib/finance/handelsklub";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { geldverleiherAktivFuer } from "@/lib/resolve/geldverleiher";

export const GELDVERLEIHER_TEAM_ID = "C-C";

/** `@stellschraube` */
export const GELDVERLEIHER = {
  /** Zinsnachlass gegenueber dem normalen Klubangebot: das ist sein Geschaeft, er will den Zuschlag. */
  zinsRabatt: 0.01,
  /** Hoechstens so viel ist zusammen verliehen (Vielfaches der festen Einnahmen). */
  rahmenGesamt: 2,
  /** Hoechstens so viel steht bei EINEM Schuldner offen (Vielfaches der festen Einnahmen). */
  rahmenJeSchuldner: 0.75,
  /** So viel Geld haelt er zum Verleihen frei (Vielfaches der festen Einnahmen); was schon verliehen ist, zaehlt dagegen. */
  puffer: 0.75,
  /** Beziehung zu jedem Auslandsklub von Anfang an (Chris 22.12.). */
  auslandBeziehung: 3,
  /** Anteil des Fanshops am Gebaeudegeld aus dem Ueberschuss (sonst 10 %). */
  fanshopAnteil: 0.4,
  /** Fanshop bis zu dieser Stufe aus dem Ueberschuss (sonst 3). */
  fanshopMaxStufe: 5,
  /** Zusatzpunkte fuer den Fanshop im KI-Bauplan. */
  fanshopPlanBonus: 30,
  /** Gewicht der Vermarktbarkeit bei der Spielerwahl (gleiche Skala wie `buyUtility`). */
  werbeKaufWert: 30,
} as const;

/** Fuehrt die KI die Cash Creators in einem Spiel mit der Regel? Nur dann gilt ihre Sonderrolle. */
export function istGeldverleiher(gameState: GameState, teamId: string): boolean {
  return (
    teamId === GELDVERLEIHER_TEAM_ID &&
    geldverleiherAktivFuer(gameState) &&
    (getTeamControlSettings(gameState, teamId)?.controlMode ?? "ai") === "ai"
  );
}

/** Offenes Geld, das der Verleiher draussen hat: Liga-Kredite und Kredite an Auslandsklubs, auf Wunsch nur bei einem Schuldner. */
export function verliehenOffen(gameState: GameState, geberTeamId: string, schuldnerId?: string): number {
  let summe = 0;
  for (const loan of gameState.seasonState.loans ?? []) {
    if (loan.lenderTeamId !== geberTeamId || loan.status === "paid") continue;
    if (schuldnerId && loan.borrowerTeamId !== schuldnerId) continue;
    summe += loan.principalOutstanding;
  }
  for (const klub of gameState.schattenWelt?.teams ?? []) {
    if (schuldnerId && klub.id !== schuldnerId) continue;
    for (const kredit of klub.kredite ?? []) if (kredit.geber === geberTeamId) summe += kredit.rest;
  }
  return Math.round(summe * 10) / 10;
}

export type VerleihRahmen = { gesamt: number; jeSchuldner: number };

export function verleihRahmenFuer(gameState: GameState, teamId: string): VerleihRahmen {
  const feste = Math.max(0, erwarteteEinnahmenFuer(gameState, teamId));
  return { gesamt: feste * GELDVERLEIHER.rahmenGesamt, jeSchuldner: feste * GELDVERLEIHER.rahmenJeSchuldner };
}

/**
 * Der Verleih-Puffer: Geld, das der Verleiher NICHT fuer Spieler oder Gebaeude ausgibt, damit er leihen kann. Kommt zur normalen Reserve dazu, schrumpft um das
 * schon Verliehene (Zinsen und Tilgung fliessen in die Kasse und duerfen wieder ausgegeben werden, sobald der Puffer voll ist).
 */
export function verleihPufferFuer(gameState: GameState, teamId: string): number {
  // HANDELSKLUB: sein Kassensockel bleibt immer liegen und kommt hier mit, weil alle Ausgabenwege diese Zahl schon abziehen.
  const sockel = handelsSockelFuer(gameState, teamId);
  if (!istGeldverleiher(gameState, teamId)) return sockel;
  const ziel = Math.max(0, erwarteteEinnahmenFuer(gameState, teamId)) * GELDVERLEIHER.puffer;
  return Math.round((sockel + Math.max(0, ziel - verliehenOffen(gameState, teamId))) * 10) / 10;
}
