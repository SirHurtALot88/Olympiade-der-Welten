/**
 * VORSTAND_GESPRAECH_REGEL „neu": die zwei Gegenleistungen „Freigabe eine Stufe tiefer“ (`stufeTiefer`) und „Ruecklage voll halten“
 * (`ruecklageVoll`) des Office-Gespraechs. Sie kennt das Budget-Gespraech schon (`vorstand-budget-gespraech.ts`); hier wirken sie auf
 * DIESELBEN Felder in `seasonState.vorstandBudget` (keine zweite Wahrheit, gezeigt = gebucht):
 *  - Hebel-Regel (`budgetHebelAktivFuer`): `quoteSchritte` −1 bzw. `ruecklageStufe: "vorsichtig"`;
 *  - sonst: `stufenSenkung: 1` bzw. `ruecklageVoll: true`.
 * Rein (GameState rein, GameState raus), idempotent: wer mehrmals anwendet, bekommt dasselbe. Es gibt hier keine Strafe und keine Geldbusse.
 * Das Budget-Gespraech setzt beim Neuverhandeln alles zurueck (`ohneWahl`) und wendet danach diese Funktion erneut an.
 */
import { ruecklageImStartdraftFest } from "@/lib/finance/draft-ruecklage";
import type { GameState, VorstandBudgetZustand, VorstandZusageArt } from "@/lib/data/olyDataTypes";
import { quoteFuerSchritt } from "@/lib/finance/budget-hebel-tabellen";
import { berechneVorstandBudgetStand, lesVorstandZustand, S1_QUOTE_UNTERGRENZE } from "@/lib/finance/vorstand-budgetfreigabe";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { budgetHebelAktivFuer } from "@/lib/resolve/budget-hebel";
import { vorstandGespraechNeuFuer } from "@/lib/resolve/vorstand-gespraech-regel";

export const BUDGET_ZUSAGE_ARTEN: VorstandZusageArt[] = ["stufeTiefer", "ruecklageVoll"];
export const istBudgetZusageArt = (a: VorstandZusageArt): boolean => BUDGET_ZUSAGE_ARTEN.includes(a);

function saisonNummer(gameState: GameState): number {
  return Number(/(\d+)\s*$/.exec(gameState.season?.id ?? "")?.[1] ?? 1);
}

function schreibe(gameState: GameState, teamId: string, z: VorstandBudgetZustand): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, vorstandBudget: { ...(gameState.seasonState.vorstandBudget ?? {}), [teamId]: z } } };
}

/** Die Freigabe ohne jede Senkung (Vorschlag des Vorstands, mit einer eventuellen Anhebung). */
function quoteVorSenkung(gameState: GameState, teamId: string): number {
  const z = lesVorstandZustand(gameState, teamId);
  return berechneVorstandBudgetStand(schreibe(gameState, teamId, { ...z, quoteSchritte: 0, stufenSenkung: 0 }), teamId).anteil;
}

/** Warum „Freigabe eine Stufe tiefer“ gerade nicht geht (null = geht). Nur der Zustand, keine Bitte. */
export function stufeTieferZustandsSperre(gameState: GameState, teamId: string): string | null {
  const z = lesVorstandZustand(gameState, teamId);
  if ((z.stufenSenkung ?? 0) > 0 || (z.quoteSchritte ?? 0) < 0) return "Die Freigabe ist in dieser Saison schon gesenkt.";
  if (z.alleAufEineKarte) return "„Alles auf eine Karte“ läuft: die Freigabe ist ohnehin 100 %.";
  if ((z.stufenAnhebung ?? 0) > 0 || (z.quoteSchritte ?? 0) > 0) return "Die Freigabe wurde in dieser Saison angehoben: sie kann nicht zugleich sinken.";
  const q0 = quoteVorSenkung(gameState, teamId);
  const saison = saisonNummer(gameState);
  if (saison <= 1 && q0 <= S1_QUOTE_UNTERGRENZE + 1e-9) return "In Saison 1 gibt der Vorstand mindestens 80 % frei: eine Stufe tiefer geht nicht.";
  if (budgetHebelAktivFuer(gameState)) {
    if (quoteFuerSchritt(q0, -1, saison, S1_QUOTE_UNTERGRENZE) == null) return "Die Freigabe liegt schon an der Untergrenze: tiefer geht nicht.";
  } else if (q0 <= 0.5 + 1e-9) {
    return "Die Freigabe liegt schon an der Untergrenze: tiefer geht nicht.";
  }
  return null;
}

/** Warum „Rücklage voll halten“ gerade nicht geht (null = geht). Nur der Zustand, keine Bitte. */
export function ruecklageVollZustandsSperre(gameState: GameState, teamId: string): string | null {
  if (ruecklageImStartdraftFest(gameState)) return "Im Startdraft steht die Rücklage fest: erst nach dem Draft.";
  const z = lesVorstandZustand(gameState, teamId);
  if (z.alleAufEineKarte) return "„Alles auf eine Karte“ läuft: die Rücklage ist ohnehin frei.";
  if ((z.ruecklageAngezapft ?? 0) > 1e-9) return "Die Rücklage wurde in dieser Saison schon angezapft.";
  if (z.ruecklageVoll === true || z.ruecklageStufe === "vorsichtig" || z.ruecklageStufe === "eisern") return "Die Rücklage wird in dieser Saison schon voll gehalten.";
  return null;
}

const protokoll = (z: VorstandBudgetZustand, text: string): VorstandBudgetZustand["protokoll"] =>
  [...z.protokoll, { zeit: new Date().toISOString(), art: "lockerung" as const, text }].slice(-12);

/**
 * Wendet alle gebundenen Office-Zusagen `stufeTiefer` / `ruecklageVoll` des Teams auf den Budgetzustand der Saison an. Was schon wirkt
 * (Budget-Gespraech hat dasselbe gesetzt), wird nicht doppelt gezaehlt. Ohne Regel „neu“ oder ohne solche Zusage: derselbe GameState.
 */
export function wendeOfficeBudgetZusagen(gameState: GameState, teamId: string): GameState {
  if (!vorstandGespraechNeuFuer(gameState)) return gameState;
  const gebunden = lesVorstandGespraech(gameState, teamId).zusagen.map((x) => x.art);
  if (!gebunden.some(istBudgetZusageArt)) return gameState;
  let gs = gameState;
  if (gebunden.includes("stufeTiefer") && stufeTiefer(gs, teamId)) {
    const z = lesVorstandZustand(gs, teamId);
    const q0 = quoteVorSenkung(gs, teamId);
    const hebel = budgetHebelAktivFuer(gs);
    const naechster = (z.quoteSchritte ?? 0) - 1;
    const schritt = hebel && naechster >= -2 && quoteFuerSchritt(q0, naechster as -2 | -1 | 0 | 1 | 2, saisonNummer(gs), S1_QUOTE_UNTERGRENZE) != null ? naechster : null;
    if (hebel ? schritt != null : true) {
      gs = schreibe(gs, teamId, {
        ...z,
        ...(hebel ? { quoteSchritte: schritt! } : { stufenSenkung: 1 }),
        protokoll: protokoll(z, "Freigabe im Gespräch um eine Stufe gesenkt (Gegenleistung)"),
      });
    }
  }
  if (gebunden.includes("ruecklageVoll") && ruecklageVollOffen(gs, teamId)) {
    const z = lesVorstandZustand(gs, teamId);
    gs = schreibe(gs, teamId, {
      ...z,
      ...(budgetHebelAktivFuer(gs) ? { ruecklageStufe: "vorsichtig" as const } : { ruecklageVoll: true }),
      protokoll: protokoll(z, "Rücklage im Gespräch voll gehalten (Gegenleistung)"),
    });
  }
  return gs;
}

/** Wirkt `stufeTiefer` noch nicht (kein Senkung, keine Anhebung des Gegenspiels noetig), und geht es? */
function stufeTiefer(gameState: GameState, teamId: string): boolean {
  const z = lesVorstandZustand(gameState, teamId);
  if (z.alleAufEineKarte) return false;
  if (budgetHebelAktivFuer(gameState)) return (z.quoteSchritte ?? 0) >= 0 && (z.stufenSenkung ?? 0) === 0;
  return (z.stufenSenkung ?? 0) === 0;
}

function ruecklageVollOffen(gameState: GameState, teamId: string): boolean {
  if (ruecklageImStartdraftFest(gameState)) return false;
  const z = lesVorstandZustand(gameState, teamId);
  if (z.alleAufEineKarte || (z.ruecklageAngezapft ?? 0) > 1e-9) return false;
  if (budgetHebelAktivFuer(gameState)) return z.ruecklageStufe !== "eisern" && z.ruecklageStufe !== "vorsichtig";
  return z.ruecklageVoll !== true;
}
