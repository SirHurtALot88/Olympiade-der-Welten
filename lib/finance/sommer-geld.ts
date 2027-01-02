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
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Kredite, die während der Abrechnung dazugekommen sind (Notkredit): geliehenes Geld ist kein Ergebnis. */
function neueKredite(vorher: GameState, nachher: GameState, teamId: string): number {
  const bekannt = new Set((vorher.seasonState.loans ?? []).map((kredit) => kredit.loanId));
  return (nachher.seasonState.loans ?? [])
    .filter((kredit) => kredit.borrowerTeamId === teamId && !bekannt.has(kredit.loanId))
    .reduce((summe, kredit) => summe + kredit.principalOutstanding, 0);
}

/** Woraus die Abrechnung bestand: nur Buchungen, die zwischen `vorher` und `nachher` dazugekommen sind. */
function abrechnungsPosten(vorher: GameState, nachher: GameState, teamId: string, grundlage: number): NonNullable<SommerGeldTopf["posten"]> {
  const neu = <T,>(alt: readonly T[] | undefined, jetzt: readonly T[] | undefined, id: (eintrag: T) => string) => {
    const bekannt = new Set((alt ?? []).map(id));
    return (jetzt ?? []).filter((eintrag) => !bekannt.has(id(eintrag)));
  };
  const summe = (werte: number[]) => r2(werte.reduce((a, b) => a + b, 0));
  const sponsorZeilen = neu(vorher.seasonState.sponsorPayoutLogs, nachher.seasonState.sponsorPayoutLogs, (l) => l.id).filter((l) => l.teamId === teamId);
  const gehaelter = summe(sponsorZeilen.filter((l) => l.componentId === "salary_deduct").map((l) => l.cashDelta));
  const sponsor = summe(sponsorZeilen.filter((l) => l.componentId !== "salary_deduct").map((l) => l.cashDelta));
  const praemien = neu(vorher.seasonState.objectiveRewardApplyLogs, nachher.seasonState.objectiveRewardApplyLogs, (l) => l.id);
  const ziele = summe(praemien.map((l) => l.payload.cashDeltaByTeamId?.[teamId] ?? 0));
  const wertungen = praemien.flatMap((l) => l.payload.ziele ?? []).filter((z) => z.teamId === teamId && (z.status === "completed" || z.status === "failed"));
  const gebaeude = -summe(
    neu(vorher.seasonState.facilityEvents, nachher.seasonState.facilityEvents, (e) => e.eventId)
      .filter((e) => e.teamId === teamId && (e.source === "facility_upkeep_paid" || e.source === "facility_income_collected"))
      .map((e) => e.cost),
  );
  const meineKredite = new Set((nachher.seasonState.loans ?? []).filter((k) => k.borrowerTeamId === teamId).map((k) => k.loanId));
  const kredit = -summe(
    neu(vorher.seasonState.loanApplyLogs, nachher.seasonState.loanApplyLogs, (l) => `${l.seasonId}:${l.loanId}:${l.createdAt}`)
      .filter((l) => meineKredite.has(l.loanId))
      .map((l) => l.installmentCharged),
  );
  const steuer = summe(neu(vorher.seasonState.apronSettlementLogs, nachher.seasonState.apronSettlementLogs, (l) => l.id).filter((l) => l.teamId === teamId).map((l) => l.cashDelta));
  const name = getTeamSponsorContract(vorher, teamId)?.name;
  const posten: NonNullable<SommerGeldTopf["posten"]> = [
    { art: "sponsor", betrag: sponsor, ...(name ? { text: name } : {}) },
    { art: "ziele", betrag: ziele, ...(wertungen.length ? { text: `${wertungen.filter((z) => z.status === "completed").length} von ${wertungen.length}` } : {}) },
    { art: "gehaelter", betrag: gehaelter },
    { art: "gebaeude", betrag: gebaeude },
    { art: "kredit", betrag: kredit },
    { art: "steuer", betrag: steuer },
  ];
  const rest = r2(grundlage - summe(posten.map((p) => p.betrag)));
  return Math.abs(rest) >= 0.05 ? [...posten, { art: "sonstiges", betrag: rest }] : posten;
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
    // Freies Kreditgeld laeuft selbst weiter (`kredit-geld.ts`) und darf nicht noch einmal als Rest in den Sommer-Topf.
    const vorTopf = berechneVorstandBudgetStand(vorher, teamId).investition;
    const rest = Math.max(0, vorTopf.frei - (vorTopf.kredit?.frei ?? 0));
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
      angelegtAm: new Date().toISOString(),
      posten: abrechnungsPosten(vorher, nachher, teamId, r2(grundlage)),
    };
  }
  if (Object.keys(toepfe).length === 0) return nachher;
  return { ...nachher, seasonState: { ...nachher.seasonState, sommerGeldToepfe: { ...(nachher.seasonState.sommerGeldToepfe ?? {}), ...toepfe } } };
}
