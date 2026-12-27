/**
 * SOMMER_GELD (Chris 27.12., Stempel `seasonState.sommerGeld`, Doku `docs/regeln/sommer-geld.md`).
 *
 * Mit der Saisonabrechnung (Postseason Woche 1) bekommt jedes Menschen-Team einen Sommer-Topf: Ergebnis der Abrechnung mal Satz
 * des Vorstands, ohne Rücklage und ohne Puffer, dazu das unverbrauchte Transferbudget der Saison. Nie mehr als auf dem Konto liegt.
 * Es bewegt sich dabei KEIN Geld: der Topf sagt nur, wie viel der Vorstand zum Einkaufen freigibt. Die Geldregel beider Ligen
 * bleibt unberührt. KI-Klubs kaufen wie bisher (ihre Sommer-Runden kommen mit Paket K4).
 */
import type { GameState, SommerGeldTopf } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand, resolveVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { menschEntscheidet } from "@/lib/market/abschluss-bestaetigung";
import { sommerGeldAktivFuer } from "@/lib/resolve/sommer-geld";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Kredite, die während der Abrechnung dazugekommen sind (Notkredit): geliehenes Geld ist kein Ergebnis. */
function neueKredite(vorher: GameState, nachher: GameState, teamId: string): number {
  const bekannt = new Set((vorher.seasonState.loans ?? []).map((kredit) => kredit.loanId));
  return (nachher.seasonState.loans ?? [])
    .filter((kredit) => kredit.borrowerTeamId === teamId && !bekannt.has(kredit.loanId))
    .reduce((summe, kredit) => summe + kredit.principalOutstanding, 0);
}

/**
 * Legt die Sommer-Töpfe an. `vorher` = Stand direkt vor der Abrechnung, `nachher` = danach. Rein; ohne Regel, ohne Menschen-Team
 * oder wenn der Topf der Saison schon liegt, kommt `nachher` unverändert zurück.
 */
export function legeSommerGeldAn(vorher: GameState, nachher: GameState): GameState {
  if (!sommerGeldAktivFuer(nachher)) return nachher;
  const seasonId = nachher.season.id;
  const toepfe: Record<string, SommerGeldTopf> = {};
  for (const team of nachher.teams) {
    const teamId = team.teamId;
    if (!menschEntscheidet(nachher, teamId) || nachher.seasonState.sommerGeldToepfe?.[teamId]?.seasonId === seasonId) continue;
    const kasseVorher = vorher.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
    const grundlage = team.cash - kasseVorher - neueKredite(vorher, nachher, teamId);
    const satz = resolveVorstandFreigabe(nachher, teamId).anteil;
    const rest = Math.max(0, berechneVorstandBudgetStand(vorher, teamId).investition.frei);
    // Ein Minus aus der Abrechnung geht voll vom Rest ab, der Satz kürzt nur ein Plus.
    const ausAbrechnung = grundlage > 0 ? satz * grundlage : grundlage;
    // Stand der Saison beim Anlegen, noch ohne Topf gerechnet: nur was DANACH ausgegeben oder verkauft wird, zählt gegen ihn.
    const stand = berechneVorstandBudgetStand(nachher, teamId);
    toepfe[teamId] = {
      seasonId,
      grundlage: r2(grundlage),
      satz,
      rest: r2(rest),
      betrag: r2(Math.max(0, Math.min(team.cash, ausAbrechnung + rest))),
      kasseVorher: r2(kasseVorher),
      kasseNachher: r2(team.cash),
      ausgegebenStart: stand.investition.ausgegeben,
      verkaeufeStart: stand.herleitung.verkaufserloese,
    };
  }
  if (Object.keys(toepfe).length === 0) return nachher;
  return { ...nachher, seasonState: { ...nachher.seasonState, sommerGeldToepfe: { ...(nachher.seasonState.sommerGeldToepfe ?? {}), ...toepfe } } };
}
