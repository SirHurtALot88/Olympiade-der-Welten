/**
 * ALLGEMEINE KENNZAHLEN DER KOPFZEILE (Chris, 21.12.): Kaderstärke (Rang), Kaderwert MW, Gehälter je Saison und Cash stehen in JEDEM
 * Reiter in der ersten Zeile (außer in der Arena), dazu klein, was im Transfer- und im Gehaltstopf des Vorstands noch offen ist.
 * Immer das Team, das der angemeldete Manager steuert (`eigenesKopfzeilenTeamId`), nie ein betrachtetes fremdes Team.
 *
 * Rechnet nichts Neues: Rang aus der Rangmaschine (wie Ranks), MW und Gehalt aus denselben Funktionen wie die Team-Seite,
 * Töpfe aus `kaufRahmen` (dieselbe Zahl wie Kaufweg und Transfermarkt).
 *
 * Farbe der Gehalts-Balken (Chris 21.12.): Gehalt im Verhältnis zur Leistung = C je OVR-Punkt, verglichen mit allen Spielern der eigenen
 * Liga (Skala Liga, weniger ist besser). Der Balken ist so lang wie das Gehalt, die Farbe sagt, ob es dafür günstig oder teuer ist.
 * Aus fremden Gehältern entsteht nur das Vergleichsfeld, nie eine einzelne Zahl.
 */
import { zusagenReserviert } from "@/lib/market/kauf-zusage";
import type { GameState } from "@/lib/data/olyDataTypes";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { gehaltsgeldAusStand } from "@/lib/finance/gehaltsgeld";
import { getTeamActualSalaryTotal } from "@/lib/sponsor/sponsor-team-salary-display";
import { transferFreiAufteilung } from "@/lib/finance/transfer-frei";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { getRosterEntryDisplayMarketValue, getRosterEntryDisplaySalary } from "@/lib/foundation/tabs/season-stand-render-helpers";
import { buildOrderedFoundationDisciplines } from "@/lib/foundation/tabs/teams-ui-helpers";
import { ligaFeldJeKader, verletzteIdsVon } from "@/lib/foundation/team-seite-modell";
import { formatLeagueTierLabel } from "@/lib/season/league-history";
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";

export type KopfKennzahlZeile = {
  id: string;
  name: string;
  /** Balkenlänge und Sortierwert. */
  wert: number | null;
  /** Wert für die Stufenfarbe, wenn er vom Balkenwert abweicht (Gehalt: C je OVR-Punkt). */
  stufenWert?: number | null;
  verletzt: boolean;
};

export type KopfKennzahlen = {
  teamId: string;
  ligaName: string | null;
  rangLiga: number | null;
  rangAlle: number | null;
  alleGroesse: number;
  mwSumme: number;
  gehaltSumme: number;
  /** Heutiges Jahresgehalt aller Verträge (Summe der Zeilen), Grundlage der Rate je Spieltag. */
  gehaltJahr: number;
  ovrZeilen: KopfKennzahlZeile[];
  mwZeilen: KopfKennzahlZeile[];
  gehaltZeilen: KopfKennzahlZeile[];
  feldOvr: number[];
  feldMw: number[];
  /** Vergleichsfeld der Gehaltsfarbe: C je OVR-Punkt aller Spieler der eigenen Liga. */
  feldGehaltJeOvr: number[];
  /** Noch offen im Transfertopf (Ablöse) bzw. Gehaltstopf; `null` = kein Deckel (Saison 1 oder Freigabe aus). */
  transferFrei: number | null;
  /** Zusätzlich frei, aber nur für Arena und Gebäude. */
  transferNurBau: number;
  gehaltFrei: number | null;
  /** Gehälter über dem Gehaltsbudget (derselbe Wert wie auf der Finanzseite); `null` = im Budget oder kein Deckel. */
  gehaltUeber: number | null;
  /** Freies Gehalt aus der Kasse, obwohl die Gehaelter ueber dem Budget des Vorstands liegen (Stempel `gehaltAusKasse`); sonst `null`. */
  gehaltAusKasse: number | null;
  /** Erklaerung zum freien Gehalt (Kaderplaetze, ueber dem Budget), aus `gehaltsgeld.ts`. */
  gehaltHinweis: string | null;
};

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function baueKopfKennzahlen(input: {
  gameState: GameState;
  teamId: string;
  /** Bewertungen je Spieler (`ovrNormalized`); ohne sie ist der Wert unbekannt. */
  ovrVon: (playerId: string) => number | null | undefined;
  /** Marktwert je Spieler aus den Bewertungen (Vergleichsfeld „Liga“ des Kaderwerts, wie auf der Team-Seite). */
  mwVon: (playerId: string) => number | null | undefined;
}): KopfKennzahlen {
  const { gameState, teamId, ovrVon, mwVon } = input;
  const spielerVonId = new Map(gameState.players.map((p) => [p.id, p] as const));

  const disziplinen = buildOrderedFoundationDisciplines(gameState.disciplines);
  const liga = buildTeamDisciplineRankRowsFromGameState(gameState, disziplinen, "scoped").find((z) => z.teamId === teamId) ?? null;
  const alleRows = buildTeamDisciplineRankRowsFromGameState(gameState, disziplinen, "combined");
  const alle = alleRows.find((z) => z.teamId === teamId) ?? null;

  const ligaAktiv = isLeagueSplitActive(gameState);
  const tier = ligaAktiv ? getLeagueOf(gameState, teamId) : null;
  const ligaName = tier ? formatLeagueTierLabel(tier) ?? null : null;
  const ligaTeams = tier ? new Set(getLeagueTeamIds(gameState, tier)) : null;

  const verletzt = verletzteIdsVon(gameState);
  // Nur die Bewertung, nie die Grundwerte des Spielers (`player.ovr`/`rating`): die sind alt und zeigten in Reitern ohne
  // Bewertungen andere Zahlen als die Team-Seite (Chris 22.12.). Fehlt sie, steht „?“.
  const ovrFuer = (id: string): number | null => {
    const v = ovrVon(id);
    return endlich(v) ? v : null;
  };

  const feldGehaltJeOvr: number[] = [];
  const meine: Array<{ id: string; name: string; mw: number | null; gehalt: number | null; ovr: number | null }> = [];
  for (const eintrag of gameState.rosters) {
    const spieler = spielerVonId.get(eintrag.playerId);
    if (!spieler) continue;
    const ovr = ovrFuer(spieler.id);
    const gehalt = getRosterEntryDisplaySalary(eintrag, spieler);
    if ((!ligaTeams || ligaTeams.has(eintrag.teamId)) && endlich(gehalt) && endlich(ovr) && ovr > 0) feldGehaltJeOvr.push(gehalt / ovr);
    if (eintrag.teamId === teamId) {
      const mw = getRosterEntryDisplayMarketValue(eintrag, spieler);
      meine.push({ id: spieler.id, name: spieler.name, mw: endlich(mw) ? mw : null, gehalt: endlich(gehalt) ? gehalt : null, ovr });
    }
  }

  const ovrZeilen = meine.map((s) => ({ id: s.id, name: s.name, wert: s.ovr, verletzt: verletzt.has(s.id) }));
  const mwZeilen = meine.map((s) => ({ id: s.id, name: s.name, wert: s.mw, verletzt: verletzt.has(s.id) }));
  const gehaltZeilen = meine.map((s) => ({
    id: s.id,
    name: s.name,
    wert: s.gehalt,
    stufenWert: s.gehalt != null && s.ovr != null && s.ovr > 0 ? s.gehalt / s.ovr : null,
    verletzt: verletzt.has(s.id),
  }));

  const rahmen = kaufRahmen(gameState, teamId);
  const gehalt = gehaltsgeldAusStand(rahmen.stand, rahmen.pflichtKader);
  // KAUF_ZUSAGE: dieselben Zahlen wie in „Geld & Freigabe“, das für Zugesagte Festgehaltene ist nicht mehr frei.
  const gebunden = zusagenReserviert(gameState, teamId);
  const ohneGebunden = (frei: number, betrag: number) => Math.round((betrag > 0 ? Math.max(0, frei - betrag) : frei) * 100) / 100;
  return {
    teamId,
    ligaName,
    // Ohne Kader (Draft) gibt es keine Kaderstärke und darum auch keinen Rang.
    rangLiga: meine.length > 0 ? liga?.totalRank ?? null : null,
    rangAlle: meine.length > 0 ? alle?.totalRank ?? null : null,
    alleGroesse: alleRows.length,
    mwSumme: meine.reduce((s, x) => s + (x.mw ?? 0), 0),
    // Dieselbe Zahl wie Finanzen und Tabellen: schon gebucht plus Rest der Saison. Die Rate je Spieltag folgt den heutigen Verträgen.
    gehaltSumme: getTeamActualSalaryTotal(gameState, teamId),
    gehaltJahr: meine.reduce((s, x) => s + (x.gehalt ?? 0), 0),
    ovrZeilen,
    mwZeilen,
    gehaltZeilen,
    feldOvr: ligaFeldJeKader(gameState, teamId, ovrVon),
    feldMw: ligaFeldJeKader(gameState, teamId, (id) => spielerVonId.get(id)?.marktwertAnzeige?.von ?? mwVon(id)),
    feldGehaltJeOvr,
    transferFrei: rahmen.gedeckelt && endlich(rahmen.abloeseFrei) ? ohneGebunden(rahmen.abloeseFrei, gebunden.abloese) : null,
    transferNurBau: rahmen.gedeckelt ? transferFreiAufteilung(rahmen.stand.investition).nurBau : 0,
    gehaltFrei: rahmen.gedeckelt && endlich(gehalt.frei) ? ohneGebunden(gehalt.frei, gebunden.gehalt) : null,
    gehaltUeber: rahmen.gedeckelt && gehalt.frei <= 0.004 && gehalt.ueber > 0 ? gehalt.ueber : null,
    gehaltAusKasse: rahmen.gedeckelt && gehalt.nurKasse ? ohneGebunden(gehalt.frei, gebunden.gehalt) : null,
    gehaltHinweis: gehalt.erklaerung,
  };
}
