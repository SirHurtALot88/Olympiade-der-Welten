/**
 * GELD_REST: AUS DEM SPIELSTAND RECHNEN UND EINFRIEREN (24.12., Doku `docs/regeln/geld-rest.md`). Die Formel steht in `geld-rest-modell.ts`, gelesen wird nur ueber `geld-rest-stand.ts`.
 *
 *   Vorab-Schaetzung   beim Saisonwechsel und am Ende des Startdrafts (und als Rueckfall beim Laden): Grundlage der Anzeige, des Vorstands und der KI bis zum Stichtag.
 *   Stichtag           direkt vor der Wertung des ersten Spieltags (`sichereSponsorTopf`): neu gerechnet und fuer die Saison fest (TV, fester Sponsor, Vorstandsbasis).
 *
 * Waehrend des laufenden Startdrafts und ohne Kader gibt es keinen Stand: dann gilt die bisherige Rechnung (halb leere Kader waeren kein Massstab, 21.12.), samt Draft-Geld.
 * Liga 1 und Liga 2 sind die unseren; das Ausland liest weiter `LIGAGELD.summeJeKlub` und bleibt unberuehrt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { berechneGebaeudeSaisonbetraege } from "@/lib/facilities/gebaeude-saisonbetraege";
import { kaderJahresgehaltAmSpieltag } from "@/lib/finance/finanzen-je-spieltag";
import { eigeneSponsorenAktivFuer } from "@/lib/resolve/eigene-sponsoren";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import { GELD_VERTEILUNG, geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { sponsorLosFuer } from "@/lib/resolve/sponsor-los";
import { einnahmenFaktorFuer, sponsorSterneAktiv } from "@/lib/resolve/sponsor-regel";
import { sponsorTreueAktivFuer } from "@/lib/resolve/sponsor-treue";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { markenAnteile } from "@/lib/sponsors/eigene-sponsoren-marke";
import { berechneGeldRest, GELD_REST, kostenMitFehlendenPlaetzen, type GeldRestLiga, type JeLiga } from "@/lib/sponsors/geld-rest-modell";
import type { GeldRestStand } from "@/lib/sponsors/geld-rest-stand";
import { LIGAGELD, ligageldMitte } from "@/lib/sponsors/ligageld-modell";
import { ligageldAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import { rufFuer } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { erwartetesLosZielMax, liga2SockelPlus, SPONSOR_LIGA2, treueBonusSterne, zielMaxFuer } from "@/lib/sponsors/sponsor-sterne-modell";
import type { SponsorSterne } from "@/lib/sponsors/sponsor-topf-typen";
import { markeJeKlub, sponsorFaktor, sponsorFaktorRoh, sponsorLigaVon, teamPlanPosten } from "@/lib/sponsors/sponsor-topf-eingaben";
import { runde1, SPONSOR_TOPF, treueBonus } from "@/lib/sponsors/sponsor-topf-modell";

/** Gilt die Regel fuer diesen Stand (Stempel, TV-Geld, feste Sponsoren, keine laufende Draft-Phase, Kader vorhanden)? */
export function geldRestRechenbar(gameState: GameState): boolean {
  if (geldRestFuer(gameState) !== "neu" || !ligageldAktiv(gameState) || !eigeneSponsorenAktivFuer(gameState)) return false;
  const draft = gameState.seasonState.ligaDraft;
  if (draft && draft.status !== "fertig") return false;
  return gameState.rosters.length > 0;
}

type Posten = { gehalt: number; unterhalt: number; kader: number; kasse: number; eigen: number; boni: number; farb: number; treue: number; sockel: number };

/** Erwarteter fester Sockel-Zuschlag der Liga 2 fuer ein Team dieser Ruf-Stufe, solange noch kein Vertrag unterschrieben ist. */
function liga2SockelErwartet(stufe: SponsorSterne, ausgelost: boolean): number {
  if (!ausgelost) return liga2SockelPlus(stufe);
  return erwartetesLosZielMax(stufe, true, (s) => liga2SockelPlus(s));
}

function postenJeTeam(gameState: GameState): Record<string, Posten> {
  const faktorArena = einnahmenFaktorFuer(gameState, "arena");
  const faktorMarketing = einnahmenFaktorFuer(gameState, "marketing");
  const faktorSponsor = sponsorFaktor(gameState);
  const kaderJe = new Map<string, number>();
  for (const r of gameState.rosters) kaderJe.set(r.teamId, (kaderJe.get(r.teamId) ?? 0) + 1);
  const ligaVon = new Map(gameState.teams.map((t) => [t.teamId, sponsorLigaVon(gameState, t.teamId)] as const));
  const klubsJeLiga: Record<number, number> = {};
  for (const liga of ligaVon.values()) klubsJeLiga[liga] = (klubsJeLiga[liga] ?? 0) + 1;
  const sterne = sponsorSterneAktiv(gameState);
  const ruf = sterne ? rufFuer(gameState) : null;
  const ohneRang = sponsorOhneRangGilt(gameState);
  const ausgelost = sponsorLosFuer(gameState) === "neu";
  const vorstand = new Map<string, number>();
  const saison = gameState.seasonState.seasonId;
  const treueRegel = sponsorTreueAktivFuer(gameState);
  for (const o of gameState.seasonState.teamSeasonObjectives ?? []) {
    if (o.seasonId !== saison) continue;
    vorstand.set(o.teamId, (vorstand.get(o.teamId) ?? 0) + (Number(o.rewardCash) || 0));
  }
  const aus: Record<string, Posten> = {};
  for (const team of gameState.teams) {
    const id = team.teamId;
    const liga = ligaVon.get(id) as GeldRestLiga;
    const vertrag = getTeamSponsorContract(gameState, id);
    const sp = sterne ? vertrag?.sponsorTopf?.sterne ?? null : null;
    const plan = teamPlanPosten(gameState, id).zeilen;
    // Ohne Vertrag der erwartete Ziel-Hoechstbetrag; unter Sponsor-Treue ist er in Liga 2 kleiner (dafuer steckt ein fester Sockel im Rest).
    const zielMaxVon = (s: SponsorSterne) => (treueRegel && liga === 2 && ohneRang ? SPONSOR_LIGA2.zielMax[s] : zielMaxFuer(s, ohneRang));
    const stufe = ruf?.[id]?.stufe ?? 3;
    const zielMax = sp ? sp.zielMax : ruf ? (ausgelost ? erwartetesLosZielMax(stufe, ohneRang, zielMaxVon) : zielMaxVon(stufe)) : 0;
    const boni = GELD_REST.bonusQuote[liga] * zielMax;
    const premien = GELD_REST.vorstandQuote[liga] * (vorstand.has(id) ? vorstand.get(id)! : SPONSOR_TOPF.planVorstandsziele);
    const farb = (4 * runde1(SPONSOR_TOPF.farbTopf[liga] * faktorSponsor)) / Math.max(1, klubsJeLiga[liga] ?? 1);
    const tickets = (plan.tickets ?? 0) * faktorArena;
    const marketing = (plan.marketing ?? 0) * faktorMarketing;
    const treue = sp ? treueBonusSterne(sp, vertrag!.sponsorTopf!.jahr, vertrag!.sponsorTopf!.treueSaisons) : vertrag?.sponsorTopf ? treueBonus(vertrag.sponsorTopf.jahr) : 0;
    aus[id] = {
      gehalt: kaderJahresgehaltAmSpieltag(gameState, id, null),
      unterhalt: berechneGebaeudeSaisonbetraege(gameState, id).upkeep,
      kader: kaderJe.get(id) ?? 0,
      kasse: team.cash,
      eigen: tickets + marketing + (plan.gebaeudeEinnahme ?? 0) + (plan.medaillen ?? 0) + (plan.termine ?? 0) + farb + boni + premien,
      boni,
      farb,
      treue,
      sockel: sp ? (sp.sockelPlus ?? 0) : treueRegel && liga === 2 && ohneRang && ruf ? liga2SockelErwartet(stufe, ausgelost) : 0,
    };
  }
  return aus;
}

/** Die ganze Rechnung mit dem heutigen Stand (rein, schreibt nichts); `null`, wenn die Regel nicht rechenbar ist. */
export function berechneGeldRestStand(gameState: GameState, stichtag: string | null = null): GeldRestStand | null {
  if (!geldRestRechenbar(gameState)) return null;
  const posten = postenJeTeam(gameState);
  const ligaVon = new Map(gameState.teams.map((t) => [t.teamId, sponsorLigaVon(gameState, t.teamId) as GeldRestLiga] as const));
  const ids: Record<GeldRestLiga, string[]> = { 1: [], 2: [] };
  for (const t of gameState.teams) ids[ligaVon.get(t.teamId)!].push(t.teamId);
  const schnitt = (liga: GeldRestLiga): number => {
    const gehalt = ids[liga].reduce((s, id) => s + posten[id]!.gehalt, 0);
    const kader = ids[liga].reduce((s, id) => s + posten[id]!.kader, 0);
    return kader > 0 ? gehalt / kader : 0;
  };

  // Der heutige Betrag beider Wege (TV-Geld und fester Sponsor), nur als Verhaeltnis fuer die Aufteilung des Rests.
  const faktor = einnahmenFaktorFuer(gameState);
  const liga2Anteil = geldVerteilungAktivFuer(gameState) ? GELD_VERTEILUNG.liga2Anteil.OLY : undefined;
  const marke = markeJeKlub(gameState);
  const anteil = markenAnteile(
    gameState.teams.map((t) => ({ teamId: t.teamId, liga: ligaVon.get(t.teamId)!, marke: marke[t.teamId]! })),
    liga2Anteil,
  );
  const treueSumme = gameState.teams.reduce((s, t) => s + posten[t.teamId]!.treue, 0);
  const festAlt = ((LIGAGELD.summeJeKlub * LIGAGELD.eigenAnteil) / (1 - LIGAGELD.eigenAnteil)) * gameState.teams.length * sponsorFaktorRoh(gameState);
  const farbGesamt = ([1, 2] as const).reduce((s, l) => s + (ids[l].length > 0 ? 4 * runde1(SPONSOR_TOPF.farbTopf[l] * sponsorFaktor(gameState)) : 0), 0);
  const hauptAlt = Math.max(0, festAlt - farbGesamt - treueSumme);
  const anteilSumme = (liga: GeldRestLiga) => ids[liga].reduce((s, id) => s + (anteil[id] ?? 0), 0);

  const liga = (l: GeldRestLiga) => ({
    klubs: ids[l].length,
    kosten: ids[l].reduce((s, id) => s + kostenMitFehlendenPlaetzen({ gehalt: posten[id]!.gehalt, unterhalt: posten[id]!.unterhalt, kader: posten[id]!.kader, schnittGehaltLiga: schnitt(l) }), 0),
    kassen: ids[l].reduce((s, id) => s + posten[id]!.kasse, 0),
    planEigen: ids[l].reduce((s, id) => s + posten[id]!.eigen, 0),
    tvAlt: ids[l].length * ligageldMitte({ liga: l, n1: ids[1].length, n2: ids[2].length, faktor, liga2Anteil }),
    festAlt: hauptAlt * anteilSumme(l) + ids[l].reduce((s, id) => s + posten[id]!.treue, 0),
  });
  // Anerkannte Kosten der VORSAISON (nur fuer die Gehaltsbremse); die Vorab-Schaetzung der laufenden Saison traegt sie weiter.
  const da = gameState.seasonState.geldRestStand;
  const kostenVorher = !da ? null : da.seasonId !== gameState.seasonState.seasonId ? da.kostenAnerkannt : da.kostenVorher;
  const ergebnis = berechneGeldRest({
    faktor,
    liga: { 1: liga(1), 2: liga(2) },
    kostenVorher,
  });

  const eigenJeTeam: Record<string, number> = {};
  const festJeTeam: Record<string, number> = {};
  const sponsorAnteilRest = {} as JeLiga;
  const sponsorTopfGesamt = {} as JeLiga;
  for (const l of [1, 2] as const) {
    const treue = ids[l].reduce((s, id) => s + posten[id]!.treue, 0);
    const haupt = Math.max(0, ergebnis.festJeLiga[l] - treue);
    // Der feste Sockel-Zuschlag (Sponsor-Treue, Liga 2) gehoert einzelnen Klubs; verteilt wird nur, was danach uebrig ist.
    const verteilbar = Math.max(0, haupt - ids[l].reduce((s, id) => s + posten[id]!.sockel, 0));
    const summe = anteilSumme(l);
    for (const id of ids[l]) {
      eigenJeTeam[id] = runde1(posten[id]!.eigen);
      festJeTeam[id] = runde1((summe > 0 ? (verteilbar * (anteil[id] ?? 0)) / summe : verteilbar / Math.max(1, ids[l].length)) + posten[id]!.sockel + posten[id]!.treue);
    }
    sponsorAnteilRest[l] = runde1(haupt);
    sponsorTopfGesamt[l] = runde1(haupt + treue + ids[l].reduce((s, id) => s + posten[id]!.boni + posten[id]!.farb, 0));
  }
  return {
    ...ergebnis,
    seasonId: gameState.seasonState.seasonId,
    stichtag,
    kostenVorher,
    sponsorAnteilRest,
    sponsorTopfGesamt,
    eigenJeTeam,
    festJeTeam,
  };
}

function schreibe(gameState: GameState, stand: GeldRestStand): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, geldRestStand: stand } };
}

/**
 * VORAB-SCHAETZUNG (Saisonwechsel, Ende des Startdrafts, Laden): nur wenn die Regel rechenbar ist und die Saison noch keinen Stand hat. Idempotent; sonst dieselbe Referenz.
 */
export function stempleGeldRestStandVorab(gameState: GameState): GameState {
  if (!gameState?.seasonState || !gameState.teams?.length) return gameState;
  if (gameState.seasonState.geldRestStand?.seasonId === gameState.seasonState.seasonId) return gameState;
  const stand = berechneGeldRestStand(gameState);
  return stand ? schreibe(gameState, stand) : gameState;
}

/** STICHTAG: rechnet mit dem Stand direkt vor der ersten Wertung und friert fuer die Saison ein. Ein Stichtags-Stand bleibt. */
export function friereGeldRestStandEin(gameState: GameState, jetzt: string): GameState {
  const da = gameState.seasonState?.geldRestStand;
  if (da && da.seasonId === gameState.seasonState.seasonId && da.stichtag) return gameState;
  const stand = berechneGeldRestStand(gameState, jetzt);
  return stand ? schreibe(gameState, stand) : gameState;
}
