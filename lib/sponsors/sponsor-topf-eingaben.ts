/**
 * SPONSOR-TOPF: EINGABEN AUS DEM SPIELSTAND (24.11.). Sammelt je Team, was die reine Rechenschicht (`sponsor-topf-modell.ts`) braucht:
 * Liga, Erwartungsrang (derselbe Anker wie beim Vorstand), Beliebtheit, Kosten B, uebrige Planeinnahmen P, Kaderwert W und die Vertragsdaten
 * (Hebel, Passung, Treuebonus). Gerechnet wird NICHT hier, sondern im Modell.
 *
 * Der Stichtag (`sponsor-topf-stichtag.ts`) friert das Ergebnis ein; vor dem Stichtag liefert `berechneTopfLive` dieselbe Rechnung als Vorschau.
 */
import type { GameState, TeamSponsorContract } from "@/lib/data/olyDataTypes";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { computeTeamExpectation } from "@/lib/board/team-season-objectives-service";
import { berechneGebaeudeSaisonbetraege } from "@/lib/facilities/gebaeude-saisonbetraege";
import { kaderJahresgehaltAmSpieltag } from "@/lib/finance/finanzen-je-spieltag";
import { getTeamAnnualLoanInterest } from "@/lib/finance/loan-service";
import { ticketsSaisonbetrag } from "@/lib/arena/arena-guv";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { marketingJahresbetrag, marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { medaillenAktiv } from "@/lib/medaillen/medaillen-regel";
import { aufAbsteigerPlaetze, wendeAufAbsteigerRahmenAn } from "@/lib/resolve/erwartungsrang-aufsteiger";
import { gueltigeWirtschaftsRegeln, wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import { einnahmenFaktorAktiv, einnahmenFaktorFuer, gueltigerSponsorStempel, sponsorSterneAktiv } from "@/lib/resolve/sponsor-regel";
import { SPONSOR_STERNE, sternfaktor, treueBonusSterne, wagnisFaktor } from "@/lib/sponsors/sponsor-sterne-modell";
import { vertragsformZahlen } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { getCurrentSponsorSalaryFactor } from "@/lib/sponsor/sponsor-economy-calibration";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { getLeagueOf } from "@/lib/season/league-split";
import { ligageldAktiv, ligageldEigenAnteil } from "@/lib/sponsors/ligageld-spielstand";
import { eigeneSponsorenAktivFuer } from "@/lib/resolve/eigene-sponsoren";
import { LIGAGELD } from "@/lib/sponsors/ligageld-modell";
import { geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import { GELD_VERTEILUNG, geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { beliebtheitZutat, rufTraege, starsWert, type MarkenZutaten } from "@/lib/sponsors/eigene-sponsoren-marke";
import { rufFuer } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import { fanEinnahmenFaktorFuer } from "@/lib/resolve/einnahmen-fans";
import {
  SPONSOR_TOPF,
  SPONSOR_TOPF_LIGEN,
  berechneTopf,
  passungRoh,
  schiebeErwartungsraenge,
  sponsorKonjunktur,
  treueBonus,
  vertragsartHebel,
  zBeliebtheit,
  zTreue,
  planMedaillen,
  type SponsorLiga,
  type TopfEingabe,
  type TopfErgebnis,
  type TopfTeamEingabe,
} from "@/lib/sponsors/sponsor-topf-modell";

export function sponsorLigaVon(gameState: GameState, teamId: string): SponsorLiga {
  return getLeagueOf(gameState, teamId) === "liga2" ? 2 : 1;
}

/** Anzahl der Teams in der Liga des Teams (ohne Liga-Split: alle). Gleichnamige Groesse fuer alle Mitten- und Anteilsrechnungen (2 x 16 heute, 2 x 20 geplant). */
export function ligaGroesseVon(gameState: GameState, teamId: string): number {
  const liga = sponsorLigaVon(gameState, teamId);
  const n = gameState.teams.filter((t) => sponsorLigaVon(gameState, t.teamId) === liga).length;
  return Math.max(1, n);
}

export function ligaVonAlle(gameState: GameState): Record<string, SponsorLiga> {
  return Object.fromEntries(gameState.teams.map((t) => [t.teamId, sponsorLigaVon(gameState, t.teamId)]));
}

/** Gesamtfaktor F: Grundwert des Stempels x Konjunktur der Saison. */
export function sponsorFaktor(gameState: GameState): number {
  // LIGAGELD (20.12.): zwei Drittel des alten Topfs zahlt das Ligageld (`ligageld-spielstand.ts`), der "eigene" Topf (Vertraege, Farb-Partner, Ziel) behaelt ein Drittel.
  // Der Faktor skaliert Topf, Steigung, Leistungsteil und Farb-Toepfe zusammen, der eigene Topf bleibt also in sich stimmig. Ohne Ligageld Faktor 1 (bit-identisch).
  return sponsorFaktorRoh(gameState) * ligageldEigenAnteil(gameState);
}

export function sponsorFaktorRoh(gameState: GameState): number {
  // LIGA-FAKTOR (07.12.): ungedaempft und derselbe Faktor wie auf allen anderen Einnahmen.
  if (einnahmenFaktorAktiv(gameState)) return einnahmenFaktorFuer(gameState);
  const stempel = gueltigerSponsorStempel(gameState);
  const grund = stempel?.saisonfaktor ?? 1;
  return Math.round(grund * sponsorKonjunktur(getCurrentSponsorSalaryFactor(gameState)) * 1e6) / 1e6;
}

/**
 * EIGENE SPONSOREN (21.12., Stempel `eigeneSponsoren`): der FESTE Topf aller Klubs in C, `null` ohne die Regel. Je Klub `LIGAGELD.summeJeKlub` x `eigenAnteil / (1 - eigenAnteil)` = 18 C bei
 * Faktor 1 (die Eichung: 36 C Ligageld + 18 C eigene = der alte Topf von rund 54 C), mal Klubzahl mal Welt-Faktor. Hangt nicht an Gehaeltern und Kader; gilt nur mit Ligageld.
 */
export function festerEigenerTopf(gameState: GameState): number | null {
  if (!ligageldAktiv(gameState) || !eigeneSponsorenAktivFuer(gameState)) return null;
  const jeKlub = (LIGAGELD.summeJeKlub * LIGAGELD.eigenAnteil) / (1 - LIGAGELD.eigenAnteil);
  return Math.round(jeKlub * gameState.teams.length * sponsorFaktorRoh(gameState) * 10) / 10;
}

/** Saison 1? Die Saison-Nummer steht am Ende der Saison-Id. */
export function istErsteSaison(gameState: Pick<GameState, "season" | "seasonState">): boolean {
  const nr = /(\d+)\s*$/.exec(gameState.season?.id ?? gameState.seasonState?.seasonId ?? "")?.[1];
  return nr == null ? true : Number(nr) <= 1;
}

/**
 * Erwartungsrang je Team, UNGERUNDET und je Liga auf Summe n(n+1)/2 geschoben. Basis ist die Funktion des Vorstands
 * (`computeTeamExpectation`, Staerkerang der Liga); der Vorjahres-Anteil aus dem Wirtschaftsregel-Stempel wird hier ohne Rundung
 * gemittelt. Ist der Topf eingefroren, liefert der Stempel den Anker (Vorstand und Sponsor lesen dieselbe Zahl).
 */
export function berechneErwartungsraenge(gameState: GameState): Record<string, number> {
  const eingefroren = gueltigerSponsorStempel(gameState)?.eingefroren;
  if (eingefroren) {
    return Object.fromEntries(Object.values(eingefroren.teams).map((t) => [t.teamId, t.erwartungsrang]));
  }
  // Ohne Kader (Neues Spiel vor dem Draft) gibt es keine Staerke: alle liegen in der Mitte (kein Zufallsgefaelle durch Reihenfolge).
  if (gameState.rosters.length === 0) {
    const mitte: Record<string, number> = {};
    for (const [id, liga] of Object.entries(ligaVonAlle(gameState))) {
      const n = gameState.teams.filter((t) => ligaVonAlle(gameState)[t.teamId] === liga).length;
      mitte[id] = (n + 1) / 2;
    }
    return mitte;
  }
  const rows = buildTeamSeasonOverviewRows({ gameState });
  const rowsByTeamId = new Map(rows.map((r) => [r.teamId, r] as const));
  // Reiner Staerkerang: die Rundung/Mischung des Vorstands wird hier selbst, ungerundet, nachgerechnet.
  const stempel = gueltigeWirtschaftsRegeln(gameState);
  const ohneAnker = stempel
    ? { ...gameState, seasonState: { ...gameState.seasonState, wirtschaftsRegeln: { ...stempel, anker: "alt" as const, aufAbsteiger: "alt" as const } } }
    : gameState;
  const mischen = wirtschaftsRegel(gameState, "anker") === "neu" ? stempel?.vorjahr ?? null : null;
  const ligen = ligaVonAlle(gameState);
  const roh: Record<string, number> = {};
  for (const team of gameState.teams) {
    const row = rowsByTeamId.get(team.teamId);
    if (!row) continue;
    const staerke = computeTeamExpectation({ row, rowsByTeamId, identity: null, gameState: ohneAnker });
    let e = staerke.expectedRank;
    const anteil = mischen?.[team.teamId];
    if (anteil != null && Number.isFinite(anteil)) {
      const vorjahr = 1 + Math.min(1, Math.max(0, anteil)) * Math.max(0, staerke.teamCount - 1);
      e = (staerke.expectedRank + vorjahr) / 2;
    }
    roh[team.teamId] = e;
  }
  const geschoben = schiebeErwartungsraenge(roh, ligen);
  // Auf-/Absteiger-Rahmen (28.11.): feste Plaetze fuer Auf- und Absteiger, die Gebliebenen fuellen den Rest (Summe je Liga bleibt n(n+1)/2).
  const plaetze = aufAbsteigerPlaetze(gameState);
  if (plaetze) {
    for (const liga of SPONSOR_TOPF_LIGEN) {
      const rohLiga: Record<string, number> = {};
      for (const id of Object.keys(roh)) if (ligen[id] === liga) rohLiga[id] = roh[id]!;
      const rahmen = wendeAufAbsteigerRahmenAn(plaetze, rohLiga);
      if (rahmen) Object.assign(geschoben, rahmen);
    }
  }
  return geschoben;
}

export function teamKaderwert(gameState: GameState, teamId: string): number {
  const wert = new Map(gameState.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  return gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (wert.get(r.playerId) ?? 0), 0);
}

/**
 * EIGENE SPONSOREN (S6): die Marke je Klub. Ruf = Mittel der letzten drei Saisons 50/30/20 (aktueller eingefrorener Ruf plus `rufVerlauf` im Stempel), Fans = Fanbasis der Arena, Stars = Marktwert der zwei
 * teuersten Spieler des Kaders, Beliebtheit = Werbegeld des Kaders (Marketing, `kaderBeliebtheit`). Hangt weder an Gehaeltern noch an der Kasse.
 */
export function markeJeKlub(gameState: GameState): Record<string, MarkenZutaten> {
  const ruf = rufFuer(gameState);
  const verlauf = gueltigerSponsorStempel(gameState)?.rufVerlauf;
  const wert = new Map(gameState.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const ligen = ligaVonAlle(gameState);
  // Liga-Mittel des ECHTEN Werbegelds (ohne den Rueckfall von `kaderBeliebtheit`, der in einer anderen Skala liegt).
  const werbe = Object.fromEntries(gameState.teams.map((t) => [t.teamId, werbegeldVon(gameState, t.teamId)]));
  const werbeMittel: Record<number, number> = {};
  for (const liga of SPONSOR_TOPF_LIGEN) {
    const ids = gameState.teams.filter((t) => ligen[t.teamId] === liga);
    werbeMittel[liga] = ids.reduce((s, t) => s + werbe[t.teamId]!, 0) / Math.max(1, ids.length);
  }
  const werte = new Map<string, number[]>();
  for (const r of gameState.rosters) {
    const liste = werte.get(r.teamId) ?? [];
    liste.push(wert.get(r.playerId) ?? 0);
    werte.set(r.teamId, liste);
  }
  return Object.fromEntries(
    gameState.teams.map((t) => [
      t.teamId,
      {
        ruf: rufTraege(ruf[t.teamId]?.wert ?? 50, verlauf?.[t.teamId]),
        fans: holeArenaStand(gameState, t.teamId).fanbasis,
        stars: starsWert(werte.get(t.teamId) ?? []),
        beliebtheit: beliebtheitZutat(popularitaet(gameState, t.teamId), werbe[t.teamId]!, werbeMittel[ligen[t.teamId]!]!),
      },
    ]),
  );
}

function popularitaet(gameState: GameState, teamId: string): number {
  return gameState.teamIdentities.find((i) => i.teamId === teamId)?.popularity ?? 5;
}

/** Werbegeld des Kaders (Marketing) in C je Saison; 0 ohne Marketing-Daten. */
function werbegeldVon(gameState: GameState, teamId: string): number {
  try {
    const w = marketingTeamUebersicht(gameState, teamId).werbegeld;
    return Number.isFinite(w) && w > 0 ? w : 0;
  } catch {
    return 0;
  }
}

/** Beliebtheit des Kaders: Werbegeld aller Spieler je Saison (Marketing-Modell); Rueckfall: Beliebtheit der Teamidentitaet x 10. */
export function kaderBeliebtheit(gameState: GameState, teamId: string): number {
  try {
    const w = marketingTeamUebersicht(gameState, teamId).werbegeld;
    if (Number.isFinite(w) && w > 0) return w;
  } catch {
    // ohne Marketing-Daten (alter Spielstand, Test-Fixture) greift der Rueckfall
  }
  return popularitaet(gameState, teamId) * 10;
}

/** Plan-Posten (Jahr) des Teams: Kosten B und uebrige Einnahmen P. Jede Zeile ist ein gebauter Posten; ungebaute Posten stehen nicht drin. */
export function teamPlanPosten(gameState: GameState, teamId: string): { kosten: number; planEinnahmen: number; zeilen: Record<string, number> } {
  // STERNE: Termine je Marke (0 bis 2), Plan 50 % Zusage; ohne Sterne-Vertrag der bisherige Planwert.
  const sterneProfil = sponsorSterneAktiv(gameState) ? getTeamSponsorContract(gameState, teamId)?.sponsorTopf?.sterne : undefined;
  const planTermine = sterneProfil ? 0.5 * sterneProfil.termine * SPONSOR_STERNE.terminBetrag : SPONSOR_TOPF.planTermine;
  const gebaeude = berechneGebaeudeSaisonbetraege(gameState, teamId);
  const gehalt = kaderJahresgehaltAmSpieltag(gameState, teamId, null);
  const zins = getTeamAnnualLoanInterest(gameState, teamId);
  const liga = sponsorLigaVon(gameState, teamId);
  // LIGA-FAKTOR (07.12.): Tickets und Marketing tragen den Faktor schon selbst; im Topf (T = F x Summe(B - P)) steht P OHNE Faktor, sonst zaehlte er doppelt.
  const tickets = ticketsSaisonbetrag(gameState, teamId) / fanEinnahmenFaktorFuer(gameState, "arena");
  const marketing = (marketingAktiv(gameState) ? marketingJahresbetrag(gameState, teamId) : 0) / fanEinnahmenFaktorFuer(gameState, "marketing");
  const medaillen = medaillenAktiv(gameState) ? planMedaillen(liga) : 0;
  const zeilen = {
    gebaeudeEinnahme: gebaeude.income,
    tickets,
    marketing,
    medaillen,
    vorstandsziele: SPONSOR_TOPF.planVorstandsziele,
    termine: planTermine,
  };
  return {
    kosten: gehalt + gebaeude.upkeep + zins,
    planEinnahmen: Object.values(zeilen).reduce((a, b) => a + b, 0),
    zeilen,
  };
}

/**
 * Treue zur Marke: gespielte SAISONEN mit dieser Dachmarke (0 bis 3), nicht Unterschriften. Quelle ist der Saisonzaehler
 * (`sponsorMarkenSaisonenByTeamId`, zaehlt beim Saisonwechsel); ein Spielstand ohne Zaehler faellt auf den Markenverlauf zurueck.
 */
export function treueSaisonsFuerMarke(gameState: GameState, teamId: string, parentBrandId: string | undefined): number {
  if (!parentBrandId) return 0;
  const zaehler = gameState.seasonState.sponsorMarkenSaisonenByTeamId?.[teamId];
  if (zaehler) return Math.min(3, zaehler[parentBrandId] ?? 0);
  const verlauf = gameState.seasonState.sponsorBrandHistoryByTeamId?.[teamId] ?? [];
  return Math.min(3, verlauf.filter((id) => id === parentBrandId).length);
}

export type TopfSammlung = {
  /** Liga-Wert (Summe Kasse + Summe Kaderwert) und seine Abweichung gegen den Stichtag der Vorsaison (`null` ohne Vorjahr). */
  ligaWert: number;
  ligaWertDrift: number | null;
  eingabe: TopfEingabe;
  ligen: Record<string, SponsorLiga>;
  vertraege: Record<string, TeamSponsorContract | null>;
  zeilen: Record<string, Record<string, number>>;
};

/** Liga-Mittel des Kader-Werbegelds je Liga (Eingang der Passung). */
export function werbegeldMittel(gameState: GameState): Record<SponsorLiga, number> & Record<string, number> {
  const ligen = ligaVonAlle(gameState);
  const summe: Record<number, { s: number; n: number }> = { 1: { s: 0, n: 0 }, 2: { s: 0, n: 0 } };
  for (const t of gameState.teams) {
    const l = ligen[t.teamId]!;
    summe[l]!.s += kaderBeliebtheit(gameState, t.teamId);
    summe[l]!.n += 1;
  }
  return { 1: summe[1]!.s / Math.max(1, summe[1]!.n), 2: summe[2]!.s / Math.max(1, summe[2]!.n) };
}

/** Sammelt die Eingabe des Topfs aus dem heutigen Spielstand (Vertraege inklusive). */
export function sammleTopfEingabe(gameState: GameState): TopfSammlung {
  const stempel = gueltigerSponsorStempel(gameState);
  const ligen = ligaVonAlle(gameState);
  const erwartung = berechneErwartungsraenge(gameState);
  const mittel = werbegeldMittel(gameState);
  const sterne = sponsorSterneAktiv(gameState);
  const marke = festerEigenerTopf(gameState) != null ? markeJeKlub(gameState) : null;
  const vertraege: Record<string, TeamSponsorContract | null> = {};
  const zeilen: Record<string, Record<string, number>> = {};
  const teams: TopfTeamEingabe[] = gameState.teams.map((team) => {
    const liga = ligen[team.teamId]!;
    const vertrag = getTeamSponsorContract(gameState, team.teamId);
    vertraege[team.teamId] = vertrag;
    const plan = teamPlanPosten(gameState, team.teamId);
    zeilen[team.teamId] = plan.zeilen;
    const tv = vertrag?.sponsorTopf ?? null;
    const sp = sterne ? tv?.sterne ?? null : null;
    return {
      teamId: team.teamId,
      liga,
      erwartungsrang: erwartung[team.teamId] ?? (ligaGroesseVon(gameState, team.teamId) + 1) / 2,
      beliebtheit: popularitaet(gameState, team.teamId),
      // STERNE: der Sternfaktor tritt an die Stelle der Passung (gleiche Normierung je Liga); ein weitergerollter "topf"-Vertrag behaelt seine Passung.
      passungRoh: sp ? sternfaktor(sp.sterne) : tv ? passungRoh(zBeliebtheit(kaderBeliebtheit(gameState, team.teamId), mittel[liga]), zTreue(tv.treueSaisons)) : 1,
      treue: sp ? treueBonusSterne(sp, tv!.jahr, tv!.treueSaisons) : tv ? treueBonus(tv.jahr) : 0,
      kosten: plan.kosten,
      planEinnahmen: plan.planEinnahmen,
      kaderwert: teamKaderwert(gameState, team.teamId),
      ...(marke ? { marke: marke[team.teamId]! } : {}),
      ...(sterne ? { wagnis: sp ? wagnisFaktor(tv!.vertragsart) : 1, zielReserve: sp ? SPONSOR_STERNE.zielPlan * sp.zielMax : 0, sockelPlus: sp?.sockelPlus ?? 0 } : {}),
      // Vertragsform: der Grundbetrag kommt am Ende aus dem Sponsorwert (`mitVertragsformGrund`); der Topf verteilt neutral.
      ...(sp?.form ? { passungRoh: 1, wagnis: 1, sockelPlus: 0, zielReserve: 0 } : {}),
    };
  });
  const zusageFaktor = einnahmenFaktorAktiv(gameState) ? SPONSOR_TOPF.zusageLigaFaktor : SPONSOR_TOPF.zusage;
  const zusage = stempel?.vorlaeufig
    ? Object.fromEntries(Object.entries(stempel.vorlaeufig.grund).map(([id, g]) => [id, Math.round(g * zusageFaktor * 10) / 10]))
    : undefined;
  // Liga-Wert-Rueckkopplung (Entscheidung 1): bisher angewandte Korrektur plus der Anteil der Abweichung des Liga-Werts seit dem Vorjahres-Stichtag.
  const ligaWert = gameState.teams.reduce((a, t) => a + t.cash, 0) + teams.reduce((a, t) => a + t.kaderwert, 0);
  const wertVorjahr = stempel?.ligaWertVorjahr ?? null;
  const ligaWertDrift = wertVorjahr != null && wertVorjahr > 0 ? ligaWert - wertVorjahr : null;
  // LIGA-FAKTOR (07.12.): keine Liga-Wert-Korrektur und keine Bremse (die Abnahme „Liga-Wert ±3 %“ ist durch Chris' Entscheidung ersetzt: der Topf
  // folgt den Kosten der Liga, GuV ≈ 0 bei Faktor 1).
  const alle = einnahmenFaktorAktiv(gameState);
  const wertKorrektur = alle ? 0 : (stempel?.ligaWertKorrektur ?? 0) + (ligaWertDrift != null ? SPONSOR_TOPF.wertRueckkopplung * ligaWertDrift : 0);
  // GELD_REST (24.12.): der feste Sponsor zahlt den Sponsor-Anteil des Rests je Liga (statt des festen Topfs); der Treuebonus kommt je Vertrag dazu.
  const geldRest = festerEigenerTopf(gameState) != null ? geldRestStandVon(gameState) : null;
  const eingabe: TopfEingabe = {
    teams,
    wertKorrektur,
    faktor: sponsorFaktor(gameState),
    saison1: istErsteSaison(gameState),
    kaderErsatz: stempel?.kaderErsatz ?? 1,
    betriebsteilVorjahr: stempel?.betriebsteilVorjahr ?? null,
    uebertrag: stempel?.uebertrag ?? 0,
    ...(festerEigenerTopf(gameState) != null ? { festerTopf: festerEigenerTopf(gameState) as number } : {}),
    ...(geldRest ? { festJeLiga: { 1: geldRest.sponsorAnteilRest[1], 2: geldRest.sponsorAnteilRest[2] } } : {}),
    ...(geldVerteilungAktivFuer(gameState) ? { ligaSicht2: GELD_VERTEILUNG.liga2Anteil.OLY } : {}),
    ...(stempel?.ohneBremse || alle ? { ohneBremse: true } : {}),
    ...(zusage ? { zusage } : {}),
    ...(sterne ? { ohneMarkt: true } : {}),
  };
  return { ligaWert, ligaWertDrift, eingabe, ligen, vertraege, zeilen };
}

/** Die Rechnung des Topfs mit den heutigen Eingaben (Vorschau vor dem Stichtag, Messung nach dem Stichtag). */
export function berechneTopfLive(gameState: GameState): { ergebnis: TopfErgebnis; sammlung: TopfSammlung } {
  const sammlung = sammleTopfEingabe(gameState);
  return { ergebnis: mitVertragsformGrund(gameState, berechneTopf(sammlung.eingabe), sammlung), sammlung };
}

/**
 * Vertragsform: Grundbetrag = fester Teil des Vertrags / Wagnis des Festvertrags, damit der Festvertrag genau ihn zahlt. Der feste Teil kommt aus dem
 * Basiswert der Geldregel; wer diese Saison unterschrieben hat, behaelt den gezeigten Betrag. Der „Bonus bis zu“ laeuft ueber das Ziel (`zielMax`).
 */
function mitVertragsformGrund(gameState: GameState, ergebnis: TopfErgebnis, sammlung: TopfSammlung): TopfErgebnis {
  const geldRest = geldRestStandVon(gameState);
  let teams: TopfErgebnis["teams"] | null = null;
  let mehr = 0;
  for (const [teamId, vertrag] of Object.entries(sammlung.vertraege)) {
    const tv = vertrag?.sponsorTopf;
    const profil = tv?.sterne;
    const stand = ergebnis.teams[teamId];
    if (!tv || !profil?.form || !stand || !sponsorSterneAktiv(gameState)) continue;
    const basis = geldRest?.grundJeTeam[teamId] ?? stand.grundbetrag;
    const fest = tv.zugesagt?.seasonId === gameState.seasonState.seasonId ? tv.zugesagt.garantie : vertragsformZahlen(basis, profil.sterne, profil.form, profil.mix, profil.typWerte, profil.sternGewicht).fest;
    const grundbetrag = Math.round((fest / SPONSOR_STERNE.wagnis.fest) * 100) / 100;
    teams ??= { ...ergebnis.teams };
    mehr += grundbetrag - stand.grundbetrag;
    teams[teamId] = { ...stand, grundbetrag };
  }
  if (!teams) return ergebnis;
  const runde = (x: number) => Math.round(x * 10) / 10;
  return { ...ergebnis, teams, topf: runde(ergebnis.topf + mehr), hauptTopf: runde(ergebnis.hauptTopf + mehr) };
}

export { vertragsartHebel };
