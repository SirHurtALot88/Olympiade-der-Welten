/**
 * SPONSOR-TOPF: BUCHUNG (24.11.). Alle Betraege, die der Spieltagsweg und die Saisonende-Abrechnung buchen, kommen von HIER und aus
 * `sponsor-topf-modell.ts` -- dieselben Funktionen speisen die Uebersicht (`sponsor-uebersicht.ts`): gezeigt = gebucht.
 *
 *   je Spieltag    Grundbetrag (+ Treuebonus) zu 1/N         -> Ledger-Fluss `sponsorBasis`
 *                  80 % des Leistungsteils beim heutigen Platz zu 1/N   -> Ledger-Fluss `rangAbschlag`
 *   am Saisonende  Zeilen "base" (Rest), "rank" (Schlussausgleich auf den Endrang), "farbe" (Farb-Partner), "special" (Ziel)
 *
 * Vor dem Stichtag rechnet jede Funktion mit der Vorschau (`berechneTopfLive`), danach mit dem eingefrorenen Stand im Stempel.
 */
import type { GameState, TeamSponsorContract } from "@/lib/data/olyDataTypes";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { gueltigerSponsorStempel, sponsorLeistungAktiv, sponsorSterneAktiv, sponsorTopfAktiv } from "@/lib/resolve/sponsor-regel";
import { SPONSOR_STERNE, grundMitSockelPlus, r1 as rs1, sterneAuszahlung, sterneGarantie, sterneKonditionen, sternfaktor, treueBonusSterne, wagnisFaktor, zielBonus, type SterneKonditionen } from "@/lib/sponsors/sponsor-sterne-modell";
import { messeSterneZiel, zielLatte, type SterneZielStand } from "@/lib/sponsors/sponsor-sterne-ziele";
import { SPONSOR_VERTRAGSFORM } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { evaluateSpecialComponentStage } from "@/lib/sponsor/sponsor-objective-evaluator";
import {
  SPONSOR_FARBEN,
  berechneLeistungsteile,
  SPONSOR_TOPF,
  runde1,
  topfSigma,
  treueBonus,
  verteileFarbTopf,
  vertragsartHebel,
  zielAuszahlung,
  type TopfErgebnis,
} from "@/lib/sponsors/sponsor-topf-modell";
import { ligageldAktiv, ligageldLaufendJahr, ligageldPreisgeldFuer, ligageldWertungAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { berechneTopfLive, istErsteSaison, ligaGroesseVon, teamPlanPosten, type TopfSammlung } from "@/lib/sponsors/sponsor-topf-eingaben";
import type { SponsorFarbe, SponsorSterneProfil, SponsorTopfTeamStand, SponsorVertragsart } from "@/lib/sponsors/sponsor-topf-typen";

export const RANG_ABSCHLAG_QUOTE_TOPF = 0.8;

const KATEGORIE_VON_FARBE: Record<SponsorFarbe, "power" | "speed" | "mental" | "social"> = {
  pow: "power", spe: "speed", men: "mental", soc: "social",
};

// ── Stand: eingefroren oder Vorschau ────────────────────────────────────────────────────────────────

export type TopfStand = {
  /** true = am Stichtag eingefroren, false = Vorschau aus dem heutigen Spielstand. */
  eingefroren: boolean;
  faktor: number;
  sigma: number;
  topf: number;
  hauptTopf: number;
  farbTopf: [number, number];
  teams: Record<string, SponsorTopfTeamStand>;
  rechnung: Pick<TopfErgebnis, "betriebsteil" | "betriebsteilRoh" | "kaderErsatz" | "uebertrag" | "treueSumme" | "wertKorrektur">;
};

const liveCache = new WeakMap<object, { ergebnis: TopfErgebnis; sammlung: TopfSammlung }>();

/**
 * RE-ENTRANZ-WACHE. Die Plan-Posten des Topfs (Tickets) lesen die Sponsor-Stufe der Teams, und die liest den Grundbetrag (`sponsorBasisJahr`):
 * ein Kreis. Waehrend der Topf gerechnet wird, liefert `topfGrundJahr` deshalb den VORLAEUFIGEN Grundbetrag aus dem Stempel (oder 0) statt
 * den Topf noch einmal anzustossen. Synchron, nie ueber ein await.
 */
let topfRechnetGerade = false;

export function rechneTopfLive<T>(fn: () => T): T {
  const vorher = topfRechnetGerade;
  topfRechnetGerade = true;
  try {
    return fn();
  } finally {
    topfRechnetGerade = vorher;
  }
}

function liveFuer(gameState: GameState) {
  let hit = liveCache.get(gameState);
  if (!hit) {
    hit = rechneTopfLive(() => berechneTopfLive(gameState));
    liveCache.set(gameState, hit);
  }
  return hit;
}

/**
 * STERNE: der Sterne-Block eines Teamstands (Konditionen der gewaehlten Art und Latte des Ziels). Am Stichtag eingefroren; davor dieselbe Rechnung
 * als Vorschau. `null` fuer Vertraege ohne Sterne (weitergerollte "topf"-Vertraege) und ohne Vertrag.
 */
export function sterneBlock(
  gameState: GameState,
  teamId: string,
  profil: SponsorSterneProfil,
  vertragsart: SponsorVertragsart,
  grund: number,
  erwartungsrang: number,
  ligaGroesse: number,
): NonNullable<SponsorTopfTeamStand["sterne"]> {
  const k = sterneKonditionen(grund, erwartungsrang, ligaGroesse, istErsteSaison(gameState));
  let ziel: NonNullable<SponsorTopfTeamStand["sterne"]>["ziel"] = null;
  if (profil.zielTyp && profil.zielMax > 0) {
    try {
      const l = zielLatte(gameState, teamId, profil.zielTyp, profil.hausfarbe, profil.termine, profil.zielTyp === "saisonergebnis" ? saisonHochrechnung(gameState, teamId, sterneGarantie(k, vertragsart)) : undefined, profil.form ? profil : null);
      ziel = { typ: profil.zielTyp, start: l.start, ziel: l.ziel, null: l.null, ...(l.schwelle ? { schwelle: l.schwelle } : {}) };
    } catch {
      ziel = null;
    }
  }
  return {
    sterne: profil.sterne,
    sternfaktor: profil.form ? SPONSOR_VERTRAGSFORM.sternfaktor[profil.sterne] : sternfaktor(profil.sterne),
    wagnis: profil.form ? SPONSOR_VERTRAGSFORM.formen[profil.form].wagnis : wagnisFaktor(vertragsart),
    zielrang: k.zielrang,
    garantie: sterneGarantie(k, vertragsart),
    fest: k.fest,
    sockel: k.sockel,
    jePlatz: k.jePlatz,
    deckel: k.deckel,
    marken: k.marken,
    zielMax: profil.zielMax,
    ziel,
  };
}

/** Hochrechnung des Saisonergebnisses der Spieltage: Garantie + Tickets + Marketing + Gebaeude-Einnahme - Gehalt, Unterhalt, Zins (Plan-Posten). */
function saisonHochrechnung(gameState: GameState, teamId: string, garantie: number): number {
  const p = teamPlanPosten(gameState, teamId);
  return garantie + (p.zeilen.tickets ?? 0) + (p.zeilen.marketing ?? 0) + (p.zeilen.gebaeudeEinnahme ?? 0) - p.kosten;
}

/** Die Konditionen aus einem eingefrorenen Sterne-Block (fuer Auszahlung je Endrang). */
export function konditionenAusBlock(b: NonNullable<SponsorTopfTeamStand["sterne"]>, grund: number, erwartungsrang: number, n: number, saison1: boolean): SterneKonditionen {
  // Die Praemien-Garantie ist 0,85 x G, wie in `sterneKonditionen` (der Block traegt nur die Garantie der GEWAEHLTEN Art).
  return { grund, erwartungsrang, n, saison1, zielrang: b.zielrang, fest: b.fest, jePlatz: b.jePlatz, deckel: b.deckel, sockel: b.sockel, garantie: rs1(SPONSOR_STERNE.praemieGarantie * Math.max(0, grund)), marken: b.marken };
}

/** Teamstand aus der Live-Rechnung (Format wie am Stichtag). */
export function teamStandenAusLive(ergebnis: TopfErgebnis, sammlung: TopfSammlung, gameState?: GameState): Record<string, SponsorTopfTeamStand> {
  const aus: Record<string, SponsorTopfTeamStand> = {};
  for (const e of sammlung.eingabe.teams) {
    const vertrag = sammlung.vertraege[e.teamId];
    const r = ergebnis.teams[e.teamId]!;
    const profil = gameState && sponsorSterneAktiv(gameState) ? vertrag?.sponsorTopf?.sterne ?? null : null;
    const n = sammlung.eingabe.teams.filter((x) => x.liga === e.liga).length;
    aus[e.teamId] = {
      ...(profil && vertrag?.sponsorTopf ? { sterne: sterneBlock(gameState!, e.teamId, profil, vertrag.sponsorTopf.vertragsart, r.grundbetrag, e.erwartungsrang, n) } : {}),
      teamId: e.teamId,
      liga: e.liga,
      erwartungsrang: e.erwartungsrang,
      beliebtheit: e.beliebtheit,
      hebel: vertragsartHebel(vertrag?.sponsorTopf?.vertragsart),
      vertragsart: vertrag?.sponsorTopf?.vertragsart ?? null,
      passung: r.passung,
      treue: e.treue,
      grundbetrag: r.grundbetrag,
      kosten: e.kosten,
      planEinnahmen: e.planEinnahmen,
      kaderwert: e.kaderwert,
      farben: vertrag?.sponsorTopf?.farben ?? [],
    };
  }
  return aus;
}

/**
 * Der Topf-Stand dieser Saison. `null`, wenn die Regel nicht "topf" ist.
 *   eingefroren (Stempel)       nach dem Stichtag: die Zahlen, die gebucht werden
 *   `live: true`                Vorschau aus dem heutigen Spielstand (volle Rechnung, ~1 s); nur fuer die Uebersichtsseite
 *   sonst, vor dem Stichtag     billiger vorlaeufiger Stand aus der Vorab-Zusage im Stempel (Grundbetrag je Team, Leistungsteil und Farb-Partner
 *                               noch 0): so bleibt jeder Aufrufer der Buchungs-Schicht (GuV-Vorschau, KI-Planung, Arena-Stufen) billig
 */
export function topfStandFuer(gameState: GameState, opts: { live?: boolean } = {}): TopfStand | null {
  if (!sponsorTopfAktiv(gameState)) return null;
  const stempel = gueltigerSponsorStempel(gameState)!;
  const f = stempel.eingefroren;
  if (f) {
    return {
      eingefroren: true,
      faktor: f.faktor,
      sigma: f.sigma,
      topf: f.topf,
      hauptTopf: f.hauptTopf,
      farbTopf: f.farbTopf,
      teams: f.teams,
      rechnung: { betriebsteil: f.betriebsteil, betriebsteilRoh: f.betriebsteilRoh, kaderErsatz: f.kaderErsatz, uebertrag: f.uebertrag, treueSumme: f.treueSumme, wertKorrektur: f.wertKorrektur },
    };
  }
  if (opts.live) {
    const { ergebnis, sammlung } = liveFuer(gameState);
    return {
      eingefroren: false,
      faktor: ergebnis.faktor,
      sigma: ergebnis.sigma,
      topf: ergebnis.topf,
      hauptTopf: ergebnis.hauptTopf,
      farbTopf: ergebnis.farbTopf,
      teams: teamStandenAusLive(ergebnis, sammlung, gameState),
      rechnung: { betriebsteil: ergebnis.betriebsteil, betriebsteilRoh: ergebnis.betriebsteilRoh, kaderErsatz: ergebnis.kaderErsatz, uebertrag: ergebnis.uebertrag, treueSumme: ergebnis.treueSumme, wertKorrektur: ergebnis.wertKorrektur },
    };
  }
  return vorlaeufigerStand(gameState, stempel);
}

const vorlaeufigCache = new WeakMap<object, TopfStand>();

function vorlaeufigerStand(gameState: GameState, stempel: NonNullable<ReturnType<typeof gueltigerSponsorStempel>>): TopfStand {
  const hit = vorlaeufigCache.get(gameState);
  if (hit) return hit;
  const vorl = stempel.vorlaeufig;
  const teams: Record<string, SponsorTopfTeamStand> = {};
  const sterne = sponsorSterneAktiv(gameState);
  for (const team of gameState.teams) {
    const vertrag = gameState.seasonState.sponsorContractsByTeamId?.[team.teamId];
    const tv = vertrag?.sponsorTopf;
    const profil = sterne ? tv?.sterne ?? null : null;
    const basis = vorl?.grund[team.teamId] ?? 0;
    const zugesagt = profil?.form && tv?.zugesagt?.seasonId === gameState.seasonState.seasonId ? tv.zugesagt.garantie : null;
    const gVorl = zugesagt != null ? zugesagt / SPONSOR_STERNE.wagnis.fest : profil ? (profil.form ? grundMitSockelPlus(basis, profil) : rs1(grundMitSockelPlus(basis, profil))) : basis;
    const nLiga = ligaGroesseVon(gameState, team.teamId);
    teams[team.teamId] = {
      ...(profil && tv ? { sterne: sterneBlockOhneZiel(profil, tv.vertragsart, gVorl, (nLiga + 1) / 2, nLiga, istErsteSaison(gameState)) } : {}),
      teamId: team.teamId,
      liga: gameState.seasonState.leagueByTeamId?.[team.teamId] === "liga2" ? 2 : 1,
      erwartungsrang: (ligaGroesseVon(gameState, team.teamId) + 1) / 2,
      beliebtheit: gameState.teamIdentities.find((i) => i.teamId === team.teamId)?.popularity ?? 5,
      hebel: vertragsartHebel(tv?.vertragsart),
      vertragsart: tv?.vertragsart ?? null,
      passung: 1,
      treue: profil && tv ? treueBonusSterne(profil, tv.jahr, tv.treueSaisons) : tv ? treueBonus(tv.jahr) : 0,
      grundbetrag: rs1(gVorl),
      kosten: 0,
      planEinnahmen: 0,
      kaderwert: 0,
      farben: tv?.farben ?? [],
    };
  }
  const aus: TopfStand = {
    eingefroren: false,
    faktor: 1,
    sigma: topfSigma(istErsteSaison(gameState)),
    topf: vorl?.topf ?? 0,
    hauptTopf: vorl?.topf ?? 0,
    farbTopf: [runde1(SPONSOR_TOPF.farbTopf[1]), runde1(SPONSOR_TOPF.farbTopf[2])],
    teams,
    rechnung: { betriebsteil: 0, betriebsteilRoh: 0, kaderErsatz: 0, uebertrag: stempel.uebertrag, treueSumme: 0, wertKorrektur: stempel.ligaWertKorrektur ?? 0 },
  };
  vorlaeufigCache.set(gameState, aus);
  return aus;
}

/** Sterne-Block ohne Ziel-Latte (vorlaeufiger Stand: billig, ohne Marketing- und Punkte-Rechnung). */
function sterneBlockOhneZiel(profil: SponsorSterneProfil, art: SponsorVertragsart, grund: number, e: number, n: number, saison1: boolean): NonNullable<SponsorTopfTeamStand["sterne"]> {
  const k = sterneKonditionen(grund, e, n, saison1);
  return {
    sterne: profil.sterne,
    sternfaktor: profil.form ? SPONSOR_VERTRAGSFORM.sternfaktor[profil.sterne] : sternfaktor(profil.sterne),
    wagnis: profil.form ? SPONSOR_VERTRAGSFORM.formen[profil.form].wagnis : wagnisFaktor(art),
    zielrang: k.zielrang,
    garantie: sterneGarantie(k, art),
    fest: k.fest,
    sockel: k.sockel,
    jePlatz: k.jePlatz,
    deckel: k.deckel,
    marken: k.marken,
    zielMax: profil.zielMax,
    ziel: null,
  };
}

/**
 * Das Jahr des Grundbetrags inklusive Treuebonus: das, was je Spieltag zu 1/N als `sponsorBasis` gebucht wird. Ohne Vertrag 0.
 * STERNE: nur die GARANTIE der Vertragsart (Fest: 0,98 G; Leistung: Sockel minus 4 Plaetze; Praemie: 0,85 G) plus Treue; Platzgeld,
 * Praemien-Marken, Ziel und Farben kommen am Saisonende (Konzept Frage 13).
 */
export function topfGrundJahr(gameState: GameState, teamId: string): number {
  // LIGAGELD (20.12.): der Sockel (50 % des Ligageldes, gleich fuer alle Klubs der Liga) kommt je Spieltag zu 1/N, das Preisgeld mit Stempel `neu` erst am Saisonende (`ligageldPreisgeldZeile`).
  // Stempel `wertung` (21.12., Bundesliga pur): Sockel UND Platzgeld nach der Mehrjahreswertung kommen je Spieltag, am Saisonende gibt es nichts mehr.
  const sockel = ligageldLaufendJahr(gameState, teamId);
  if (topfRechnetGerade) return runde1((gueltigerSponsorStempel(gameState)?.vorlaeufig?.grund[teamId] ?? 0) + sockel);
  const stand = topfStandFuer(gameState);
  const t = stand?.teams[teamId];
  const vertrag = gameState.seasonState.sponsorContractsByTeamId?.[teamId];
  if (!t || !vertrag) return runde1(sockel);
  return runde1((t.sterne ? t.sterne.garantie : t.grundbetrag) + t.treue - leihVerzichtJahr(vertrag) + sockel);
}

/**
 * Cash-Verzicht einer Gebaeude-Leihe je Saison (`sponsorV3.leihVerzicht`, vom Lebenszyklus je Vertragsjahr fortgeschrieben): der Sponsor stellt das
 * Gebaeude gegen weniger Geld, das Geld fehlt also im Grundbetrag. Ohne Leihe 0.
 */
export function leihVerzichtJahr(vertrag: TeamSponsorContract | null | undefined): number {
  if (!vertrag?.sponsorLeihe) return 0;
  const v = vertrag.sponsorV3?.leihVerzicht ?? vertrag.sponsorLeihe.verzichtJeSaison?.[0] ?? 0;
  return Number.isFinite(v) && v > 0 ? v : 0;
}

// ── Leistungsteil ───────────────────────────────────────────────────────────────────────────────────

type LeistungJetzt = { rang: Record<string, number>; leistung: Record<string, number> };
const leistungCache = new WeakMap<object, LeistungJetzt>();

/** Leistungsteil JETZT je Team (aktueller Tabellenplatz) und der Platz selbst. Liga-Summe exakt 0. Ohne Leistung (Notbremse): alles 0. */
export function topfLeistungJetzt(gameState: GameState): LeistungJetzt | null {
  const stand = topfStandFuer(gameState);
  if (!stand) return null;
  const hit = leistungCache.get(gameState);
  if (hit) return hit;
  // Vor dem Stichtag gibt es weder Erwartungsrang noch Tabelle: der Leistungsteil ist 0 (Vorschau); die Seite rechnet die Vorschau mit `live`.
  if (!stand.eingefroren) {
    const leer = { rang: {}, leistung: Object.fromEntries(Object.keys(stand.teams).map((id) => [id, 0])) };
    leistungCache.set(gameState, leer);
    return leer;
  }
  const rows = buildTeamSeasonOverviewRows({ gameState });
  // Nur ein Platz der EIGENEN Liga (1 bis Ligagroesse) zaehlt. Ein fehlender oder ligafremder Rang (z. B. der globale Budget-Rang 1..32 als Startplatz)
  // faellt auf den Erwartungsrang zurueck: der Leistungsteil ist dann 0, nie ein Geisterbetrag aus einem falschen Rangraum.
  const rangVon = new Map(
    rows.map((r) => {
      const n = ligaGroesseVon(gameState, r.teamId);
      const rang = r.rank;
      return [r.teamId, typeof rang === "number" && Number.isFinite(rang) && rang >= 1 && rang <= n ? rang : null] as const;
    }),
  );
  // STERNE: der Leistungsteil mit Liga-Ausgleich gilt nur noch fuer weitergerollte "topf"-Vertraege (Ausgleich unter ihnen); Sterne-Vertraege
  // rechnen ihr Platzgeld bzw. ihre Praemien-Marken einzeln (`sterneVariabel`).
  const eingabe = Object.values(stand.teams).filter((t) => !t.sterne).map((t) => ({
    teamId: t.teamId,
    liga: t.liga,
    erwartungsrang: t.erwartungsrang,
    rang: rangVon.get(t.teamId) ?? t.erwartungsrang,
    hebel: t.hebel,
  }));
  const leistung = sponsorLeistungAktiv(gameState)
    ? berechneLeistungsteile(eingabe, stand.faktor, stand.sigma)
    : Object.fromEntries(eingabe.map((e) => [e.teamId, 0]));
  const rangAlle: Record<string, number> = {};
  for (const t of Object.values(stand.teams)) rangAlle[t.teamId] = rangVon.get(t.teamId) ?? t.erwartungsrang;
  for (const t of Object.values(stand.teams)) if (t.sterne) leistung[t.teamId] = 0;
  const aus = { rang: rangAlle, leistung };
  leistungCache.set(gameState, aus);
  return aus;
}

/** Rang-Abschlag je Spieltag: 80 % des Leistungsteils beim heutigen Platz, geteilt durch die Zahl der Spieltage. */
export function topfRangAbschlag(gameState: GameState, teamId: string, spieltage: number): { praemie: number; abschlag: number } {
  const jetzt = topfLeistungJetzt(gameState);
  if (!jetzt || !(spieltage > 0) || !gameState.seasonState.sponsorContractsByTeamId?.[teamId]) return { praemie: 0, abschlag: 0 };
  const praemie = jetzt.leistung[teamId] ?? 0;
  return { praemie, abschlag: runde1((RANG_ABSCHLAG_QUOTE_TOPF * praemie) / spieltage) };
}

export function topfRangFuerAbschlag(gameState: GameState, teamId: string): number | null {
  return topfLeistungJetzt(gameState)?.rang[teamId] ?? null;
}

// ── Farb-Partner ────────────────────────────────────────────────────────────────────────────────────

export type FarbZeile = { farbe: SponsorFarbe; liga: 1 | 2; teamId: string; punkte: number; betrag: number; platz: number };
export type FarbVerteilung = {
  /** Je Liga und Farbe: Topf, Teilnehmer, verteilte Summe. */
  toepfe: Array<{ liga: 1 | 2; farbe: SponsorFarbe; topf: number; teilnehmer: number; verteilt: number }>;
  zeilen: FarbZeile[];
  jeTeam: Record<string, number>;
};
const farbCache = new WeakMap<object, FarbVerteilung>();

/** Verteilt die acht Farb-Toepfe (4 Farben x 2 Ligen) nach den Farbpunkten der laufenden Saison. */
export function topfFarbVerteilung(gameState: GameState): FarbVerteilung | null {
  const stand = topfStandFuer(gameState);
  if (!stand) return null;
  const hit = farbCache.get(gameState);
  if (hit) return hit;
  // Vor dem Stichtag gibt es keine Punkte: der Farb-Partner ist 0 (kein teures Ledger fuer eine Vorschau).
  const aktiv = sponsorLeistungAktiv(gameState) && stand.eingefroren;
  const ledger = aktiv ? buildSeasonPointsLedger(gameState) : null;
  const zeilen: FarbZeile[] = [];
  const toepfe: FarbVerteilung["toepfe"] = [];
  const jeTeam: Record<string, number> = {};
  for (const liga of [1, 2] as const) {
    const topf = stand.farbTopf[liga - 1]!;
    for (const farbe of SPONSOR_FARBEN) {
      const teilnehmer = Object.values(stand.teams)
        .filter((t) => t.liga === liga && t.farben.includes(farbe) && gameState.seasonState.sponsorContractsByTeamId?.[t.teamId])
        .map((t) => ({ teamId: t.teamId, punkte: ledger?.teamSummariesByTeamId.get(t.teamId)?.pointsByArea?.[KATEGORIE_VON_FARBE[farbe]] ?? 0 }));
      const anteile = aktiv ? verteileFarbTopf(topf, teilnehmer) : {};
      const sortiert = [...teilnehmer].sort((a, b) => b.punkte - a.punkte || a.teamId.localeCompare(b.teamId));
      sortiert.forEach((t, i) => {
        const betrag = anteile[t.teamId] ?? 0;
        zeilen.push({ farbe, liga, teamId: t.teamId, punkte: t.punkte, betrag, platz: i + 1 });
        jeTeam[t.teamId] = runde1((jeTeam[t.teamId] ?? 0) + betrag);
      });
      toepfe.push({ liga, farbe, topf, teilnehmer: teilnehmer.length, verteilt: runde1(Object.values(anteile).reduce((a, b) => a + b, 0)) });
    }
  }
  const aus = { toepfe, zeilen, jeTeam };
  farbCache.set(gameState, aus);
  return aus;
}

// ── Ziel ────────────────────────────────────────────────────────────────────────────────────────────

/** Ziel-Auszahlung des Vertrags: Einsatz x (2 x Erfuellung - 1). Ohne Zielkomponente oder bei Festvertrag 0. */
export function topfZielAuszahlung(gameState: GameState, contract: TeamSponsorContract): { betrag: number; erfuellung: number; einsatz: number } {
  const einsatz = contract.sponsorTopf?.zielEinsatz ?? 0;
  const special = contract.components.find((c) => c.kind === "special") ?? null;
  // Nur Angebote mit Achsen-Karte tragen ein Ziel; die Basis-Karte hat keines, ihr Einsatz ist 0 (die Seite zeigt dann "kein Ziel").
  if (!(einsatz > 0) || !special) return { betrag: 0, erfuellung: 0, einsatz: 0 };
  const fraction = Math.max(0, Math.min(1, evaluateSpecialComponentStage(gameState, contract.teamId, special).fraction));
  return { betrag: zielAuszahlung(einsatz, fraction), erfuellung: fraction, einsatz };
}

// ── Zeilen der Saisonende-Abrechnung ───────────────────────────────────────────────────────────────

/**
 * LIGAGELD-PREISGELD (Chris/Koordinator 20.12.): TV-Geld, steht JEDEM Klub der Liga zu, auch ohne Sponsorvertrag. Deshalb eine eigene Zeile, nicht Teil von "rank" (kein Vertrag noetig,
 * Rang-Abschlaege und Schlussausgleich beruehren sie nicht). Platz = Endrang in der eigenen Liga, sonst Ligamitte; `null` ohne Ligageld.
 */
const ligaRangCache = new WeakMap<object, Map<string, number | null>>();
/** Der Platz des Teams in der EIGENEN Liga (Endrang bzw. heutiger Stand); `null` = noch keine Tabelle (Ligamitte). Eine Quelle fuer Buchung und Anzeige. */
export function ligageldPlatzFuer(gameState: GameState, teamId: string): number | null {
  let raenge = ligaRangCache.get(gameState);
  if (!raenge) {
    raenge = new Map();
    for (const r of buildTeamSeasonOverviewRows({ gameState })) {
      const n = ligaGroesseVon(gameState, r.teamId);
      const rang = r.rank;
      raenge.set(r.teamId, typeof rang === "number" && Number.isFinite(rang) && rang >= 1 && rang <= n ? rang : null);
    }
    ligaRangCache.set(gameState, raenge);
  }
  return raenge.get(teamId) ?? null;
}

export function ligageldPreisgeldZeile(gameState: GameState, teamId: string): { label: string; cashDelta: number; reason: string } | null {
  // Stempel `wertung` (Bundesliga pur): kein Preisgeld am Saisonende, alles fliesst je Spieltag (`topfGrundJahr`).
  if (!ligageldAktiv(gameState) || ligageldWertungAktiv(gameState)) return null;
  const rang = ligageldPlatzFuer(gameState, teamId);
  const preis = runde1(ligageldPreisgeldFuer(gameState, teamId, rang));
  return { label: "Ligageld-Preisgeld", cashDelta: preis, reason: rang == null ? `Ligageld-Preisgeld bei Ligamitte ${preis.toFixed(1)} C` : `Ligageld-Preisgeld bei Platz ${rang}` };
}

export type TopfAbrechnungsZeile = {
  key: "base" | "rank" | "farbe" | "special";
  label: string;
  cashDelta: number;
  reason: string;
};

// ── Sterne: Platzgeld / Praemien-Marken und Ziel-Bonus ────────────────────────────────────────────────

export type SterneVariabel = {
  art: SponsorVertragsart;
  /** Tabellenplatz heute (am Saisonende: Endrang) in der eigenen Liga. */
  rang: number | null;
  /** Auszahlung der Vertragsart bei diesem Rang (ohne Ziel, Farbe, Treue). */
  auszahlung: number;
  /** Davon ueber der Garantie (Platzgeld bzw. Praemien-Marken): am Saisonende gebucht. */
  variabel: number;
  garantie: number;
};

/** Platzgeld bzw. Praemien-Marken eines Sterne-Vertrags beim heutigen Platz (Notbremse: 0). `null` ohne Sterne-Vertrag. */
export function sterneVariabel(gameState: GameState, teamId: string): SterneVariabel | null {
  const stand = topfStandFuer(gameState);
  const t = stand?.teams[teamId];
  const art = gameState.seasonState.sponsorContractsByTeamId?.[teamId]?.sponsorTopf?.vertragsart;
  if (!stand || !t?.sterne || !art) return null;
  const rang = stand.eingefroren ? topfLeistungJetzt(gameState)?.rang[teamId] ?? null : null;
  const n = ligaGroesseVon(gameState, teamId);
  const k = konditionenAusBlock(t.sterne, t.grundbetrag, t.erwartungsrang, n, istErsteSaison(gameState));
  const r = rang ?? t.sterne.zielrang;
  const auszahlung = sterneAuszahlung(k, art, Math.max(1, Math.min(n, Math.round(r))));
  const variabel = sponsorLeistungAktiv(gameState) ? runde1(Math.max(0, auszahlung - t.sterne.garantie)) : 0;
  return { art, rang: rang == null ? null : Math.round(rang), auszahlung, variabel, garantie: t.sterne.garantie };
}

/** Das Sponsorziel eines Sterne-Vertrags (Latte aus dem Stichtag) und der Bonus bei Abrechnung heute. `null` ohne Ziel. */
export function sterneZielStand(gameState: GameState, contract: TeamSponsorContract): SterneZielStand | null {
  const p = contract.sponsorTopf?.sterne;
  if (!p || !sponsorSterneAktiv(gameState)) return null;
  const stand = topfStandFuer(gameState);
  const t = stand?.teams[contract.teamId];
  const latte = stand?.eingefroren ? t?.sterne?.ziel ?? null : null;
  try {
    const hoch = !latte && p.zielTyp === "saisonergebnis" && t?.sterne ? saisonHochrechnung(gameState, contract.teamId, t.sterne.garantie) : undefined;
    return messeSterneZiel(gameState, contract.teamId, p, latte, hoch);
  } catch {
    return null;
  }
}

/**
 * Was die Wahl dieses Spielers zum Markenbotschafter mit der Zielzahl des Sponsorziels macht (27.12.: die Zahl änderte sich nach der
 * Wahl ohne Hinweis). `jetzt`/`dann` sind Plätze; `null`, wenn der Vertrag kein solches Ziel hat oder die Latte schon fest ist.
 */
export function sponsorZielMitBotschafter(gameState: GameState, teamId: string, playerId: string): { jetzt: number; dann: number } | null {
  const vertrag = getTeamSponsorContract(gameState, teamId);
  const p = vertrag?.sponsorTopf?.sterne;
  if (!vertrag || !p || p.zielTyp !== "aushaengeschild" || !sponsorSterneAktiv(gameState) || topfStandFuer(gameState)?.eingefroren) return null;
  const jetzt = sterneZielStand(gameState, vertrag);
  if (!jetzt) return null;
  const seasonId = gameState.seasonState.seasonId ?? gameState.season.id;
  const mitIhm: GameState = {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      marketingAushaengeschild: { ...gameState.seasonState.marketingAushaengeschild, [teamId]: { seasonId, playerId, gesperrt: true, von: "mensch" } },
    },
  };
  try {
    const dann = zielLatte(mitIhm, teamId, "aushaengeschild", p.hausfarbe, p.termine, undefined, p.form ? p : null);
    return { jetzt: jetzt.ziel, dann: dann.ziel };
  } catch {
    return null;
  }
}

/** Das Sponsorziel eines ANGEBOTS, so wie es die Unterschrift bzw. der Stichtag festschreiben wuerden (`sterneBlock` rechnet die Latte genauso). `null` ohne Ziel. */
export function angebotZielStand(gameState: GameState, teamId: string, profil: SponsorSterneProfil, garantie: number): SterneZielStand | null {
  try {
    const hoch = profil.zielTyp === "saisonergebnis" ? saisonHochrechnung(gameState, teamId, garantie) : undefined;
    return messeSterneZiel(gameState, teamId, profil, null, hoch);
  } catch {
    return null;
  }
}

/** Die vier Zeilen eines Vertrags am Saisonende (Grundbetrag, Leistungsteil beim Endrang, Farb-Partner, Ziel). */
export function topfSaisonendeZeilen(gameState: GameState, contract: TeamSponsorContract): TopfAbrechnungsZeile[] {
  const stand = topfStandFuer(gameState);
  const t = stand?.teams[contract.teamId];
  if (!stand || !t) return [];
  if (t.sterne) return sterneSaisonendeZeilen(gameState, contract, t);
  const verzicht = leihVerzichtJahr(contract);
  const grund = topfGrundJahr(gameState, contract.teamId);
  // NOTBREMSE: der Leistungsteil friert ein. Was je Spieltag gezahlt ist, bleibt; die Zeile am Saisonende ist genau dieser Betrag (kein Ausgleich, keine Rueckforderung).
  const leistung = sponsorLeistungAktiv(gameState)
    ? topfLeistungJetzt(gameState)?.leistung[contract.teamId] ?? 0
    : runde1(summeSpieltagBuchungen(gameState, contract.teamId).rangAbschlag);
  const rang = topfLeistungJetzt(gameState)?.rang[contract.teamId] ?? null;
  const farbe = topfFarbVerteilung(gameState)?.jeTeam[contract.teamId] ?? 0;
  const ziel = topfZielAuszahlung(gameState, contract);
  const zeilen: TopfAbrechnungsZeile[] = [
    { key: "base", label: "Grundbetrag", cashDelta: grund, reason: `Grundbetrag ${t.grundbetrag.toFixed(1)} C${t.treue > 0 ? ` + Treuebonus ${t.treue.toFixed(1)} C` : ""}${verzicht > 0 ? ` - Leih-Verzicht ${verzicht.toFixed(1)} C` : ""}` },
    {
      key: "rank",
      label: "Leistungsteil",
      cashDelta: leistung,
      reason: rang == null ? "Leistungsteil" : `Leistungsteil bei Platz ${rang}, Erwartung ${t.erwartungsrang.toFixed(1)}`,
    },
  ];
  zeilen.push({ key: "farbe", label: "Farb-Partner", cashDelta: farbe, reason: `Farb-Partner ${t.farben.map((f) => f.toUpperCase()).join(" + ") || "keiner"}` });
  zeilen.push({
    key: "special",
    label: "Ziel",
    cashDelta: ziel.betrag,
    reason: ziel.einsatz > 0 ? `Ziel zu ${Math.round(ziel.erfuellung * 100)} % erfuellt` : "kein Ziel (Festvertrag oder Basis-Karte)",
  });
  return zeilen;
}

/** STERNE: Garantie (+ Treue - Leih-Verzicht), Platzgeld bzw. Praemien-Marken beim Endrang, Farb-Partner, Ziel-Bonus (Notbremse: nur Garantie). */
function sterneSaisonendeZeilen(gameState: GameState, contract: TeamSponsorContract, t: SponsorTopfTeamStand): TopfAbrechnungsZeile[] {
  const s = t.sterne!;
  const grund = topfGrundJahr(gameState, contract.teamId);
  const verzicht = leihVerzichtJahr(contract);
  const v = sterneVariabel(gameState, contract.teamId);
  const aktiv = sponsorLeistungAktiv(gameState);
  const farbe = aktiv ? topfFarbVerteilung(gameState)?.jeTeam[contract.teamId] ?? 0 : 0;
  const ziel = aktiv ? sterneZielStand(gameState, contract) : null;
  const art = contract.sponsorTopf!.vertragsart;
  const artText = art === "fest" ? "Festvertrag: kein Rangteil" : art === "leistung" ? `Platzgeld bei Platz ${v?.rang ?? "?"} (Zielrang ${s.zielrang})` : `Prämien-Marken bei Platz ${v?.rang ?? "?"}`;
  return [
    { key: "base", label: "Garantie", cashDelta: grund, reason: `Garantie ${s.garantie.toFixed(1)} C${t.treue > 0 ? ` + Treuebonus ${t.treue.toFixed(1)} C` : ""}${verzicht > 0 ? ` - Leih-Verzicht ${verzicht.toFixed(1)} C` : ""}` },
    { key: "rank", label: art === "praemie" ? "Prämien-Marken" : art === "leistung" ? "Platzgeld" : "Leistung", cashDelta: v?.variabel ?? 0, reason: artText },
    { key: "farbe", label: "Farb-Partner", cashDelta: farbe, reason: `Farb-Partner ${t.farben.map((f) => f.toUpperCase()).join(" + ") || "keiner"}` },
    {
      key: "special",
      label: "Sponsorziel",
      cashDelta: ziel ? zielBonus(ziel.zielMax, ziel.erfuellung) : 0,
      reason: ziel ? `Ziel zu ${Math.round(ziel.erfuellung * 100)} % erfüllt (bis ${ziel.zielMax.toFixed(1)} C, kein Abzug)` : "kein Sponsorziel",
    },
  ];
}
