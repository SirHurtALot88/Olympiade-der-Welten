/**
 * LOHNKLASSEN, Anbindung an den Spielstand (Schritt 4 des Gehaltskonzepts, 20.12., Doku `docs/regeln/lohn-klassen.md`). Rechenkern: `gehaltskurve.ts`
 * (`lohnKlassenNachziehen`, `lohnNiveauVon`). Nur mit aktivem Stempel `lohnKlassen` (nur neue Spiele), sonst dieselbe Referenz.
 *
 * DIE HOEHE (weicher Regler): die Kadergroessen aller 200 Klubs (Anteil unter 12 gegen Anteil ab 15) ziehen die allgemeine Lohnhoehe (`lohnNiveau.hoehe`) um 3 % je Saison nach, ohne Kappen (`lohnHoeheNachziehen`).
 *
 * AM SAISONENDE (einmal je Saison, nach der Entwicklung und den neuen Marktwerten, VOR dem Jahresabschluss der Auslandswelt, damit deren neue Vertraege schon das neue Niveau tragen)
 * misst `aktualisiereLohnKlassen` den Druck jedes Arbeitgebers und zieht die vier Niveaus nach. Gleich fuer ALLE Klubs: die 40 im Spielstand (Kader gegen das Gehaltsbudget aus den Einnahmen) und die
 * 160 der Auslandswelt (Kader gegen das Gehaltsbudget aus ihren Einnahmen, neutraler Ehrgeiz). Jeder Spieler traegt den Druck seines Arbeitgebers in die Klasse seines Marktwerts.
 *
 * DIE AUSLANDSWELT folgt derselben Kurve: ihr Gehalt ist `0,22 × MW × Geldkraft` (`gehaltZiel` im Kern) mal dem Verhaeltnis „Niveau jetzt zu Niveau beim Start“
 * (`lohnKlassenRelativFuer` in `gehaltskurve.ts`, vom Kern ueber `mitLohnKurve` gelesen), ohne eigene Normierung. Beim Start ist das Verhaeltnis 1, sie aendert sich nur mit den Niveaus.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { resolveTeamApronAmbition, resolveTeamApronSalaryCeiling } from "@/lib/ai/ai-cash-salary-target-service";
import { estimateTeamAnnualRevenue } from "@/lib/finance/loan-service";
import {
  gehaltskurvePerzentil,
  gehaltskurveTabelleFuer,
  lohnKlasseVonPerzentil,
  lohnHoeheNachziehen,
  lohnHoeheSignal,
  lohnHoeheVon,
  lohnKlassenNachziehen,
  lohnNiveauVon,
  LOHN_KLASSEN,
  type LohnNiveau,
} from "@/lib/contracts/gehaltskurve";
import { lohnKlassenAktivFuer } from "@/lib/resolve/lohn-klassen";
import { einnahmenVon } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

type Druck = { druck: [number, number, number, number]; zahl: [number, number, number, number]; /** Kadergroesse je Arbeitgeber (alle Klubs der Welt), Grundlage der Hoehe. */ kader: number[] };

/** Der Druck eines Arbeitgebers: +1 Kader unter Ziel oder Gehaltssumme ueber dem Budget, −1 Kader voll und Budget nicht ausgeschoepft, sonst 0. */
export function arbeitgeberDruck(kader: number, gehaltssumme: number, budget: number): -1 | 0 | 1 {
  const quote = gehaltssumme / Math.max(1, budget);
  if (kader < LOHN_KLASSEN.kaderZiel || quote > LOHN_KLASSEN.quoteOben) return 1;
  return quote < LOHN_KLASSEN.quoteUnten ? -1 : 0;
}

/**
 * Das Gehaltsbudget eines Klubs im Spielstand: (0,72 + 0,12 × Ehrgeiz 0 bis 1) × geschaetzte Jahreseinnahmen (`estimateTeamAnnualRevenue`), wie das Gehaltsbudget des Modells aus den Einnahmen
 * folgt. Gleich fuer Mensch und KI. Ohne Einnahmenschaetzung (0) die Apron-Decke. (Die Apron-Decke allein ist kein Mass fuer „kann er sich leisten“: sie haengt am Liga-Median, der Vorstands-Gehaltstopf
 * folgt der Kasse und liegt immer nahe der Summe.)
 */
function gehaltsBudgetVon(gameState: GameState, teamId: string): number {
  const einnahmen = estimateTeamAnnualRevenue(gameState, teamId);
  if (!(einnahmen > 0)) return resolveTeamApronSalaryCeiling(gameState, teamId);
  const ehrgeiz = Math.min(1, Math.max(0, resolveTeamApronAmbition(gameState, teamId) / 10));
  return (LOHN_KLASSEN.budgetBasis + LOHN_KLASSEN.budgetWille * ehrgeiz) * einnahmen;
}

/** Druck und Zahl je Leistungsklasse ueber alle Klubs (rein lesend). Die Reihenfolge der Klubs spielt keine Rolle. */
export function messeLohnDruck(gameState: GameState): Druck {
  const druck: Druck["druck"] = [0, 0, 0, 0];
  const zahl: Druck["zahl"] = [0, 0, 0, 0];
  const kader: number[] = [];
  const marktwerte = gehaltskurveTabelleFuer(gameState.players ?? []).marktwerte;
  const mwVon = new Map((gameState.players ?? []).map((p) => [p.id, p.marketValue] as const));
  const klasse = (id: string): number | null => {
    const mw = mwVon.get(id);
    return typeof mw === "number" && Number.isFinite(mw) && mw > 0 ? lohnKlasseVonPerzentil(gehaltskurvePerzentil(marktwerte, mw)) : null;
  };
  const buche = (ids: string[], d: -1 | 0 | 1) => {
    for (const id of ids) {
      const k = klasse(id);
      if (k == null) continue;
      druck[k] += d;
      zahl[k] += 1;
    }
  };

  type Klub = { ids: string[]; gehalt: number; budget: number };
  // Die Klubs im Spielstand (Mensch und KI gleich).
  const jeTeam = new Map<string, { ids: string[]; gehalt: number }>();
  for (const r of gameState.rosters ?? []) {
    const e = jeTeam.get(r.teamId) ?? { ids: [], gehalt: 0 };
    e.ids.push(r.playerId);
    e.gehalt += r.negotiatedAnnualSalary ?? r.salary ?? 0;
    jeTeam.set(r.teamId, e);
  }
  const eigene: Klub[] = (gameState.teams ?? []).map((team) => {
    const e = jeTeam.get(team.teamId) ?? { ids: [], gehalt: 0 };
    return { ...e, budget: gehaltsBudgetVon(gameState, team.teamId) };
  });

  // Die Klubs der Auslandswelt, nach derselben Regel (Budget aus ihren Einnahmen, neutraler Ehrgeiz).
  const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  const fremde: Klub[] = [];
  for (const t of gameState.schattenWelt?.teams ?? []) {
    const stamm = stammVon.get(t.id);
    if (!stamm) continue;
    fremde.push({ ids: t.spieler.map((v) => v.p), gehalt: t.spieler.reduce((a, v) => a + v.g, 0), budget: (LOHN_KLASSEN.budgetBasis + 0.5 * LOHN_KLASSEN.budgetWille) * einnahmenVon(stamm, 1) });
  }

  // Die Last (Gehaltssumme zu Budget) wird je Gruppe am Median gemessen: so haengt das Signal nicht an der Skala der Einnahmenschaetzung (Sponsor-Logs, Geldkraft), sondern daran, wer
  // verglichen mit den anderen Klubs seiner Welt zu viel oder zu wenig zahlt. Kader unter 12 zaehlt immer als Druck.
  for (const gruppe of [eigene, fremde]) {
    const lasten = gruppe.filter((k) => k.budget > 0 && k.gehalt > 0).map((k) => k.gehalt / k.budget).sort((a, b) => a - b);
    const median = lasten.length ? lasten[Math.floor(lasten.length / 2)]! : 1;
    for (const k of gruppe) {
      buche(k.ids, arbeitgeberDruck(k.ids.length, k.gehalt, Math.max(1e-6, k.budget * median)));
      kader.push(k.ids.length);
    }
  }
  return { druck, zahl, kader };
}

/**
 * SAISONENDE: zieht die vier Niveaus nach (einmal je Saison, idempotent ueber `lohnNiveau.saison`). Ohne aktiven Stempel dieselbe Referenz. Eine Stoerung haelt den Abschluss nie auf.
 */
export function aktualisiereLohnKlassen(gameState: GameState): GameState {
  if (!lohnKlassenAktivFuer(gameState) || !gameState.season?.id) return gameState;
  if (gameState.seasonState.lohnNiveau?.saison === gameState.season.id) return gameState;
  try {
    const { druck, zahl, kader } = messeLohnDruck(gameState);
    const niveau: LohnNiveau = lohnKlassenNachziehen(lohnNiveauVon(gameState), druck, zahl);
    const rund = (x: number) => Math.round(x * 1e6) / 1e6;
    const mittel = zahl.map((n, k) => (n ? druck[k]! / n : 0));
    // Die allgemeine Hoehe folgt den Kadergroessen aller Klubs (nicht dem Druck-Mittel: die Last wird am Median gemessen und ist darum strukturell im Plus, Modell 20.12.).
    const signal = lohnHoeheSignal(kader);
    const hoehe = lohnHoeheNachziehen(lohnHoeheVon(gameState), signal);
    return {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        lohnNiveau: {
          saison: gameState.season.id,
          niveau: niveau.map(rund) as LohnNiveau,
          druck: mittel.map((x) => Math.round(x * 1000) / 1000) as [number, number, number, number],
          hoehe: rund(hoehe),
          hoeheSignal: Math.round(signal * 1000) / 1000,
        },
      },
    };
  } catch (error) {
    console.warn("[lohn-klassen] Nachziehen am Saisonende uebersprungen:", error);
    return gameState;
  }
}
