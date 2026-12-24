/**
 * SPONSOR-TOPF: STICHTAG, VORAB-ZUSAGE, UEBERTRAG (24.11., Konzept 4.2, 8).
 *
 *   Vorab-Zusage   Zum Saisonwechsel rechnet `stempleVorlaeufig` einen vorlaeufigen Topf (Betriebsteil der Vorsaison + Kader-Ersatz) und den
 *                  vorlaeufigen Grundbetrag je Team in den Stempel. Die KI-Kaufplanung rechnet mit 90 % davon; am Stichtag ist jedes Team
 *                  mindestens bei diesen 90 % (der Fehlbetrag kommt anteilig von den Teams ueber ihrer Untergrenze).
 *   Stichtag       `sichereSponsorTopf` friert Topf, Erwartungsrang, Grundbetrag, Passung, Vertragsart und Farben ein. Aufruf VOR der ersten
 *                  Wertung des ersten Spieltags (zusammen mit dem Einfrieren der Apron-Linien, legacy-matchday-result-apply-service) und als
 *                  Rueckfall beim ersten Buchen. Der Stichtag wartet nie auf einen Menschen: wer nicht unterschrieben hat, bekommt den
 *                  Leistungsvertrag der Marke mit der besten Passung und die KI-Farben (Konzept 8).
 *   Uebertrag      Was der Topf der Vorsaison mehr oder weniger gezahlt hat als geplant (Ziele, Rundung, unverteilte Farb-Toepfe), hoechstens
 *                  3 % des Topfs, geht mit umgekehrtem Vorzeichen in den Topf der naechsten Saison.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";
import { einnahmenFaktorAktiv, gueltigerSponsorStempel, istTopfVersion, sponsorSterneAktiv, sponsorTopfAktiv } from "@/lib/resolve/sponsor-regel";
import { sponsorLosFuer } from "@/lib/resolve/sponsor-los";
import { SPONSOR_STERNE, erwartetesLosZielMax, sterneGarantie, sterneKonditionen, wagnisFaktor, zielMaxFuer } from "@/lib/sponsors/sponsor-sterne-modell";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import { kiSterneWahl } from "@/lib/sponsors/sponsor-sterne-angebote";
import { rufFuer, stempleRuf } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { SPONSOR_VERTRAGSFORM } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { vertraegeMitNeuemBonus } from "@/lib/sponsors/sponsor-vertragsform-spielstand";
import { friereGeldRestStandEin, geldRestGrundVorDraft, setzeTvNachSponsoren, stempleGeldRestStandVorab } from "@/lib/sponsors/geld-rest-spielstand";
import { geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import { SPONSOR_TOPF, berechneTopf, runde1, richtwertSaison1, type TopfErgebnis } from "@/lib/sponsors/sponsor-topf-modell";
import { berechneTopfLive, istErsteSaison, sammleTopfEingabe, type TopfSammlung } from "@/lib/sponsors/sponsor-topf-eingaben";
import { rechneTopfLive, teamStandenAusLive } from "@/lib/sponsors/sponsor-topf-buchung";
import { baueTopfWahlKontext, besteAngebotNachPassung, type TopfWahlKontext } from "@/lib/sponsors/sponsor-topf-wahl";
import type { SponsorRegelStempel, SponsorTopfVorlaeufig } from "@/lib/sponsors/sponsor-topf-typen";
import { chooseSponsorOffer, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { sponsorNachDraftFuer } from "@/lib/resolve/sponsor-nach-draft";

function schreibeStempel(gameState: GameState, stempel: SponsorRegelStempel): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorRegel: stempel } };
}

/** Vorlaeufiger Topf und Grundbetrag je Team: Betriebsteil der Vorsaison (oder Richtwert) statt der heutigen Kosten, keine Zusage-Untergrenze. */
export function berechneVorlaeufig(gameState: GameState): SponsorTopfVorlaeufig {
  // GELD_REST (24.12.): die Angebote zeigen den Anteil am Sponsor-Rest; vor dem Startdraft mit einem Richtwert fuer volle Kader.
  const grundRest = geldRestStandVon(gameState)?.grundJeTeam ?? geldRestGrundVorDraft(gameState);
  if (grundRest) return { topf: runde1(Object.values(grundRest).reduce((s, g) => s + g, 0)), grund: grundRest };
  const sammlung = rechneTopfLive(() => sammleTopfEingabe(gameState));
  // Vorlaeufig gelten die Kosten der Vorsaison (K_B des Vorjahres, auf die Teams verteilt) bzw. in Saison 1 der Richtwert; die Plan-Einnahmen
  // der Teams bleiben die heutigen, damit der Betriebsteil genau der Bezug der Bremse ist.
  const teamsRoh = sammlung.eingabe.teams;
  const vorjahr = sammlung.eingabe.betriebsteilVorjahr;
  const vor = vorjahr ?? richtwertSaison1(teamsRoh);
  const n = Math.max(1, teamsRoh.length);
  // Ohne Kader (Neues Spiel vor dem Draft) rechnet der Kader-Ersatz mit dem Richtwert, sonst saehe die KI im Draft einen Topf ohne Ersatz.
  const ohneKader = teamsRoh.every((t) => !(t.kaderwert > 0));
  // STERNE: ohne Vertrag rechnet der Plan des Ziel-Bonus mit der eigenen Ruf-Stufe (das mittlere Angebot), damit der vorlaeufige Grundbetrag
  // nicht um die Ziel-Reserve zu hoch liegt.
  const ruf = sponsorSterneAktiv(gameState) ? rufFuer(gameState) : null;
  const ohneRang = sponsorOhneRangGilt(gameState);
  // AUSLOSUNG (23.12.): die Sterne sind nicht mehr "Ruf-Stufe", der Plan rechnet mit dem erwarteten Ziel-Hoechstbetrag der Chancen-Tabelle.
  const ausgelost = sponsorLosFuer(gameState) === "neu";
  // Unter "sterne" ist der vorlaeufige Grundbetrag der Betrag VOR dem Sternfaktor und vor dem Wagniszuschlag (Sternfaktor 1, Wagnis 1, egal ob schon
  // unterschrieben): jede Anzeige und Planung multipliziert ihn mit dem Sternfaktor der Marke (`sterneAngebotRechnung`, vorlaeufiger Stand).
  const sterneNeutral = (t: (typeof teamsRoh)[number]) =>
    ruf ? { passungRoh: 1, wagnis: 1, sockelPlus: 0, zielReserve: SPONSOR_STERNE.zielPlan * (ausgelost ? erwartetesLosZielMax : zielMaxFuer)(ruf[t.teamId]?.stufe ?? 3, ohneRang) } : {};
  const teams = teamsRoh.map((t) => ({
    ...t,
    kosten: vorjahr != null ? vorjahr / n + t.planEinnahmen : SPONSOR_TOPF.richtwertKostenSaison1,
    kaderwert: ohneKader ? SPONSOR_TOPF.richtwertKaderwert : t.kaderwert,
    ...sterneNeutral(t),
  }));
  // Die Rueckkopplung kennt die Abweichung des Liga-Werts erst am Stichtag: vorlaeufig gilt nur die bisher angewandte Korrektur.
  const wertKorrektur = gueltigerSponsorStempel(gameState)?.ligaWertKorrektur ?? 0;
  if (einnahmenFaktorAktiv(gameState)) {
    // LIGA-FAKTOR (07.12.): ohne Bremse; ohne Kader (vor dem Draft) mit dem gemessenen Richtwert der Kosten je Team, sonst mit den heutigen Kosten.
    const tAlle = teamsRoh.map((t) => ({ ...t, ...sterneNeutral(t), ...(ohneKader ? { kosten: SPONSOR_TOPF.richtwertKostenLigaFaktor, kaderwert: 0 } : {}) }));
    const roh = berechneTopf({ ...sammlung.eingabe, teams: tAlle, ohneBremse: true, wertKorrektur: 0, zusage: undefined });
    return { topf: roh.topf, grund: Object.fromEntries(Object.values(roh.teams).map((x) => [x.teamId, x.grundbetrag])) };
  }
  if (sammlung.eingabe.ohneBremse) {
    // Erste Topf-Saison nach dem alten System: keine Bremse, vorlaeufig gelten die heutigen Kosten (kein Bezug zur Vorsaison).
    const roh = berechneTopf({ ...sammlung.eingabe, teams: teamsRoh.map((t) => ({ ...t, ...sterneNeutral(t) })), wertKorrektur, zusage: undefined });
    return { topf: roh.topf, grund: Object.fromEntries(Object.values(roh.teams).map((x) => [x.teamId, x.grundbetrag])) };
  }
  const e: TopfErgebnis = berechneTopf({ ...sammlung.eingabe, teams, betriebsteilVorjahr: vor, wertKorrektur, zusage: undefined });
  return { topf: e.topf, grund: Object.fromEntries(Object.values(e.teams).map((t) => [t.teamId, t.grundbetrag])) };
}

/**
 * Schreibt die Vorab-Zusage in den Stempel (Saisonwechsel, neues Spiel). Ohne Topf-Regel oder mit eingefrorenem Stand: dieselbe Referenz.
 * STERNE: vorher den Ruf der Saison einfrieren (er bestimmt die Sterne der Angebote).
 */
export function stempleVorlaeufig(gameState: GameState): GameState {
  const mitRuf = stempleRuf(gameState);
  const stempel = gueltigerSponsorStempel(mitRuf);
  if (!stempel || !istTopfVersion(stempel.version) || stempel.eingefroren) return mitRuf;
  const vorlaeufig = berechneVorlaeufig(mitRuf);
  return schreibeStempel(vertraegeMitNeuemBonus(mitRuf, vorlaeufig.grund), { ...stempel, vorlaeufig });
}

/**
 * GELD_REST (24.12.): Vorab-Schaetzung der Saison anlegen UND die Vorab-Zusage der Sponsoren nach der neuen Regel neu rechnen (Ende des Startdrafts, Laden). Sonst verspraeche die Zusage
 * von vor dem Draft den alten festen Topf, und der Stichtag zoege die Verteilung auf dieses alte Muster. Ohne neue Schaetzung dieselbe Referenz.
 */
export function stempleGeldRestVorabMitZusage(gameState: GameState): GameState {
  const mitStand = stempleGeldRestStandVorab(gameState);
  return mitStand === gameState ? gameState : stempleVorlaeufig(mitStand);
}

/** Teams ohne Vertrag am Stichtag: Leistungsvertrag der Marke mit der besten Passung, Laufzeit 1, KI-Farben (Konzept 8). */
export function fuelleFehlendeVertraege(gameState: GameState): GameState {
  // SPONSOR_NACH_DRAFT (24.12.): wer vor Spieltag 1 noch keine Angebote hat (Draft nie beendet), bekommt sie hier, sonst ginge das Team ohne Sponsor in die Saison.
  const ohneAngebot = gameState.teams.some((t) => !getTeamSponsorContract(gameState, t.teamId) && getTeamSponsorOffers(gameState, t.teamId).length === 0);
  let g = sponsorNachDraftFuer(gameState) === "neu" && ohneAngebot ? ensureSeasonSponsorOffers(gameState, { auchVorDraftEnde: true }) : gameState;
  let kontext: TopfWahlKontext | undefined;
  for (const team of gameState.teams) {
    if (getTeamSponsorContract(g, team.teamId)) continue;
    const angebote = getTeamSponsorOffers(g, team.teamId);
    if (angebote.length === 0) continue;
    // STERNE: die Wahl der KI nach denselben Regeln (Marke, Art, Laufzeit, Hausfarbe + zweite Farbe), markiert als "auto".
    if (sponsorSterneAktiv(g) && angebote.some((a) => a.sponsorSterne)) {
      const wahl = kiSterneWahl(g, team.teamId, angebote);
      if (!wahl) continue;
      const r = chooseSponsorOffer({ gameState: g, teamId: team.teamId, offerId: wahl.offerId, topf: { vertragsart: wahl.vertragsart, laufzeit: wahl.laufzeit, farben: wahl.farben, von: "auto" } });
      if (!r.error) g = r.gameState;
      continue;
    }
    kontext ??= baueTopfWahlKontext(g);
    const ergebnis = chooseSponsorOffer({
      gameState: g,
      teamId: team.teamId,
      offerId: besteAngebotNachPassung(g, team.teamId, angebote).offerId,
      topf: { vertragsart: "leistung", laufzeit: 1, von: "auto" },
      topfKontext: kontext,
    });
    if (ergebnis.error) continue;
    g = ergebnis.gameState;
  }
  return g;
}

/** Grundbetrag, mit dem die Vertragsart genau `garantie` sicher zahlt (die Garantie waechst mit dem Grundbetrag). */
export function grundFuerGarantie(garantie: number, art: Parameters<typeof sterneGarantie>[1], erwartungsrang: number, n: number, saison1: boolean): number {
  const bei = (g: number) => sterneGarantie(sterneKonditionen(g, erwartungsrang, n, saison1), art);
  let unten = 0;
  let oben = Math.max(10, garantie * 4);
  for (let i = 0; i < 40; i += 1) {
    const mitte = (unten + oben) / 2;
    if (bei(mitte) < garantie - 1e-9) unten = mitte;
    else oben = mitte;
  }
  return Math.round(oben * 100) / 100;
}

/**
 * GELD_REST (24.12.): der unterschriebene Betrag bleibt. Wer in dieser Saison unterschrieben hat, bekommt am Stichtag den Grundbetrag, mit dem genau die gezeigte Garantie
 * herauskommt. Die Verschiebung gegen den Topf faengt das TV-Geld auf (`setzeTvNachSponsoren`).
 */
function haltZugesagteBetraege(gameState: GameState, ergebnis: TopfErgebnis, sammlung: TopfSammlung): { ergebnis: TopfErgebnis; sponsorJeLiga: Record<1 | 2, number> } {
  const teams = { ...ergebnis.teams };
  const sponsorJeLiga = { 1: 0, 2: 0 };
  let mehr = 0;
  for (const e of sammlung.eingabe.teams) {
    const vertrag = sammlung.vertraege[e.teamId]?.sponsorTopf;
    const stand = teams[e.teamId]!;
    const wagnis = vertrag?.sterne ? wagnisFaktor(vertrag.vertragsart) : 1;
    let grund = stand.grundbetrag;
    if (vertrag?.sterne?.form) {
      // Vertragsform: der Grundbetrag steht schon (`berechneTopfLive`); gegen den Rest zaehlen Fest + geplanter Bonus, abzueglich der Plan-Boni unten.
      const zugesagt = vertrag.zugesagt?.seasonId === gameState.seasonState.seasonId ? vertrag.zugesagt.garantie : grund * wagnis;
      sponsorJeLiga[e.liga] += zugesagt + SPONSOR_VERTRAGSFORM.planQuote * vertrag.sterne.zielMax + e.treue;
      continue;
    }
    if (vertrag?.sterne && vertrag.zugesagt?.seasonId === gameState.seasonState.seasonId) {
      const n = sammlung.eingabe.teams.filter((x) => x.liga === e.liga).length;
      grund = grundFuerGarantie(vertrag.zugesagt.garantie, vertrag.vertragsart, e.erwartungsrang, n, istErsteSaison(gameState));
      mehr += (grund - stand.grundbetrag) * wagnis;
      teams[e.teamId] = { ...stand, grundbetrag: grund };
    }
    sponsorJeLiga[e.liga] += grund * wagnis + e.treue;
  }
  // Vertragsform: die geplanten Boni stecken schon in den eigenen Plan-Einnahmen der Geldregel und zaehlen nicht ein zweites Mal gegen den Rest.
  const boniPlan = geldRestStandVon(gameState)?.bonusPlanJeLiga;
  if (boniPlan) {
    sponsorJeLiga[1] -= boniPlan[1];
    sponsorJeLiga[2] -= boniPlan[2];
  }
  return { ergebnis: { ...ergebnis, teams, topf: runde1(ergebnis.topf + mehr), hauptTopf: runde1(ergebnis.hauptTopf + mehr) }, sponsorJeLiga };
}

/**
 * Friert den Topf ein. Idempotent: ein eingefrorener Stand bleibt. Ohne Topf-Stempel dieselbe Referenz zurueck.
 * Reihenfolge: fehlende Vertraege fuellen, dann rechnen, dann schreiben (der Stand traegt die Vertragsdaten der unterschriebenen Teams).
 */
export function sichereSponsorTopf(gameState: GameState, jetzt: string = new Date().toISOString()): GameState {
  if (!sponsorTopfAktiv(gameState)) return gameState;
  if (gueltigerSponsorStempel(gameState)?.eingefroren) return gameState;
  // GELD_REST (24.12.): der Rest (TV-Geld, fester Sponsor) wird hier mit den Kadern und Vertraegen von JETZT fuer die Saison festgelegt, vor der ersten Wertung.
  const gerechnet = friereGeldRestStandEin(fuelleFehlendeVertraege(gameState), jetzt);
  // Vertragsform: Mehrjahres- und Auto-Vertraege bekommen den „Bonus bis zu“ aus dem Basiswert dieser Saison (frisch Unterschriebene behalten ihren).
  const mitVertraegen = vertraegeMitNeuemBonus(gerechnet, geldRestStandVon(gerechnet)?.grundJeTeam ?? {});
  const stempel = gueltigerSponsorStempel(mitVertraegen)!;
  const live = rechneTopfLive(() => berechneTopfLive(mitVertraegen));
  const sammlung = live.sammlung;
  const rest = geldRestStandVon(mitVertraegen) ? haltZugesagteBetraege(mitVertraegen, live.ergebnis, sammlung) : null;
  const ergebnis = rest?.ergebnis ?? live.ergebnis;
  const mitTv = rest ? setzeTvNachSponsoren(mitVertraegen, rest.sponsorJeLiga) : mitVertraegen;
  const staende = teamStandenAusLive(ergebnis, sammlung, mitTv);
  // Auf den Cent: die unterschriebene Garantie (die Rundung der Konditionen kann sonst um 0,1 springen).
  for (const [teamId, stand] of Object.entries(staende)) {
    const zugesagt = rest ? sammlung.vertraege[teamId]?.sponsorTopf?.zugesagt : undefined;
    if (stand.sterne && zugesagt?.seasonId === mitTv.seasonState.seasonId) staende[teamId] = { ...stand, sterne: { ...stand.sterne, garantie: zugesagt.garantie } };
  }
  return schreibeStempel(mitTv, {
    ...stempel,
    eingefroren: {
      faktor: ergebnis.faktor,
      betriebsteil: ergebnis.betriebsteil,
      betriebsteilRoh: ergebnis.betriebsteilRoh,
      kaderErsatz: ergebnis.kaderErsatz,
      uebertrag: ergebnis.uebertrag,
      topf: ergebnis.topf,
      hauptTopf: ergebnis.hauptTopf,
      farbTopf: ergebnis.farbTopf,
      treueSumme: ergebnis.treueSumme,
      ligaWert: Math.round(sammlung.ligaWert * 10) / 10,
      ligaWertDrift: sammlung.ligaWertDrift == null ? null : Math.round(sammlung.ligaWertDrift * 10) / 10,
      wertKorrektur: ergebnis.wertKorrektur,
      sigma: ergebnis.sigma,
      teams: staende,
      ...(ergebnis.zielReserve ? { zielReserve: ergebnis.zielReserve } : {}),
      gesperrtAm: jetzt,
    },
  });
}
