/**
 * GELD IN DER LIGA (Chris 24.12.: „man muss die verteilung der gelder sehen in der liga … tue mich schwer zu picken, wenn ich dann denke shit ich
 * lande über dem apron“). NUR ANZEIGE: keine Regel, keine Buchung, keine KI. Alle Zahlen kommen aus den Funktionen, mit denen das Spiel rechnet.
 *
 * Eine Zahl für Vorstandsgespräch, „Geld in der Liga“ und Draft:
 *   tragbar   = feste Einnahmen + vorsichtiger Teil von Tickets und Marketing (`gehalt.haltbarFeste`)
 *   empfohlen = kleinster Wert aus tragbar, geschätzter 1. Apron-Linie und dem, was der Vorstand höchstens freigibt
 * Das Saison-Ergebnis ist eine SCHÄTZUNG ohne Sponsor-Ziel, Farbpartner, Medaillen und Ablösen.
 */
import { geldRestAnzeigeSchaetzung, geldRestAnzeigeSicht } from "@/lib/sponsors/geld-rest-anzeige";
import { geldRestStandVon, type GeldRestStand } from "@/lib/sponsors/geld-rest-stand";
import { erwarteterSponsorFuerPlanung } from "@/lib/finance/sponsor-erwartung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { berechneAnzeigeBudgetStand, draftKasseAus } from "@/lib/finance/draft-kassen-anzeige";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { computeFacilitySeasonCash, computeTeamLoanShares } from "@/lib/finance/season-end-guv";
import { vorsichtigeNebenEinnahmenFuer, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { apronPrognoseFuer } from "@/lib/market/apron-prognose";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import {
  APRON_CAP_SHARE_OF_RANK_PAYOUT,
  apronLevyForSalary,
  apronWertungsanteil,
  getTeamApronSalaryBase,
  resolveApronDecisionSalaryFactor,
  resolveSeasonApronLinesForTeam,
} from "@/lib/season/apron-service";
import { getLeagueOf } from "@/lib/season/league-split";
import { ligageldTeam } from "@/lib/sponsors/ligageld-spielstand";
import { ligageldGesamt } from "@/lib/sponsors/ligageld-modell";

const r1 = (v: number) => Math.round(v * 10) / 10;

export function empfohlenesGehalt(tragbar: number, line1: number, hoechstens: number): number {
  return r1(Math.max(0, Math.min(tragbar, line1, hoechstens)));
}

export type ApronKosten = {
  /** Abgabe je C Gehalt über der 1. bzw. 2. Linie, mit dem Konjunkturfaktor dieser Saison (0 = ruht). */
  jeC1: number;
  jeC2: number;
};

export function apronKostenJeC(faktor: number): ApronKosten {
  const eins = apronLevyForSalary({ salary: 101, line1: 100, line2: 200, salaryFactor: faktor });
  const zwei = apronLevyForSalary({ salary: 201, line1: 100, line2: 200, salaryFactor: faktor }) - apronLevyForSalary({ salary: 200, line1: 100, line2: 200, salaryFactor: faktor });
  return { jeC1: Math.round(eins * 100) / 100, jeC2: Math.round(zwei * 100) / 100 };
}

export type ErgebnisGrundlage = {
  /** Sichere Einnahmen (= tragbar), inklusive Preisgeld für einen mittleren Platz. */
  einnahmen: number;
  line1: number;
  line2: number;
  faktor: number;
  /** Höchste Apron-Abgabe bei einem mittleren Platz; `null` ohne Deckel. */
  deckel: number | null;
  /** Unterhalt der Gebäude und Kreditzinsen je Saison. */
  kosten: number;
};

/** Geschätztes Saison-Ergebnis bei dieser Gehaltssumme. Rein. */
export function saisonErgebnisGeschaetzt(g: ErgebnisGrundlage, gehalt: number): number {
  const abgabe = apronLevyForSalary({ salary: gehalt, line1: g.line1, line2: g.line2, salaryFactor: g.faktor });
  return r1(g.einnahmen - gehalt - Math.min(g.deckel ?? Number.POSITIVE_INFINITY, abgabe) - g.kosten);
}

export type GeldLage = ErgebnisGrundlage & {
  festeEinnahmen: number;
  nebenEinnahmen: number;
  gehalt: number;
  hoechstens: number;
  empfohlen: number;
  /** Startdraft mit gemeinsamer Kasse: `hoechstens` sperrt nichts, gezeigt wird nur `empfohlen` als Wunsch des Vorstands. */
  weicheGrenze: boolean;
  /** Spanne der Linien; `null`, wenn die Linien nicht mehr geschätzt werden (Draft vorbei). */
  linienSpanne: { line1Von: number; line1Bis: number; line2Von: number; line2Bis: number } | null;
};

function mittelPlatzDeckel(gameState: GameState, teamId: string, faktor: number): number {
  const liga = getLeagueOf(gameState, teamId);
  const n = gameState.teams.filter((t) => getLeagueOf(gameState, t.teamId) === liga).length || gameState.teams.length;
  return r1(APRON_CAP_SHARE_OF_RANK_PAYOUT * apronWertungsanteil(Math.round((n + 1) / 2), faktor, n));
}

/** Vor und im Startdraft: was nach der Geldregel je Klub kommt (TV-Geld, Sponsor, eigene Einnahmen), aus der Vorab-Schaetzung. Nur Anzeige. */
function schaetzungJeKlub(gameState: GameState, schaetzung: GeldRestStand, teamId: string): { fest: number; gesamt: number } {
  const liga = ligaNummer(gameState, teamId);
  const klubs = gameState.teams.filter((t) => ligaNummer(gameState, t.teamId) === liga).length;
  const fest = schaetzung.tvJeLiga[liga] / Math.max(1, klubs) + (schaetzung.festJeTeam[teamId] ?? 0);
  return { fest, gesamt: fest + (schaetzung.eigenJeTeam[teamId] ?? 0) };
}

function lage(gameState: GameState, teamId: string, stand: VorstandBudgetStand): GeldLage {
  const prognose = apronPrognoseFuer(gameState, teamId);
  const linien = prognose ?? resolveSeasonApronLinesForTeam(gameState, teamId);
  const faktor = resolveApronDecisionSalaryFactor(gameState).factor;
  const festeEinnahmen = festeEinnahmenFuer(gameState, teamId);
  // Mit der Geldregel stecken Tickets und Marketing schon in den festen Einnahmen (alle erwarteten): kein zweiter Aufschlag, und die Zeile "fest" zeigt nur TV plus Sponsor.
  const regel = geldRestStandVon(gameState) != null;
  // Vor und im Startdraft: "traegt sich" aus der Schaetzung (nach dem Draft), "hoechstens" bleibt der Rahmen von heute.
  const schaetzung = geldRestAnzeigeSchaetzung(gameState);
  const vorab = schaetzung ? schaetzungJeKlub(gameState, schaetzung, teamId) : null;
  const tragbar = vorab?.gesamt ?? stand.gehalt.haltbarFeste ?? (regel ? festeEinnahmen : festeEinnahmen + vorsichtigeNebenEinnahmenFuer(gameState, teamId));
  const fest = vorab?.fest ?? (regel ? Math.min(tragbar, erwarteterSponsorFuerPlanung(gameState, teamId)) : festeEinnahmen);
  const kosten = computeFacilitySeasonCash(gameState, teamId, null).paidUpkeep + computeTeamLoanShares(gameState, teamId).interest;
  const hoechstens = stand.gehalt.gesamt;
  return {
    festeEinnahmen: r1(fest),
    nebenEinnahmen: r1(tragbar - fest),
    einnahmen: r1(tragbar),
    gehalt: r1(getTeamApronSalaryBase(gameState, teamId)),
    hoechstens: r1(hoechstens),
    empfohlen: empfohlenesGehalt(tragbar, linien.line1, hoechstens),
    weicheGrenze: draftKasseAus(gameState, stand) != null,
    line1: linien.line1,
    line2: linien.line2,
    faktor,
    deckel: mittelPlatzDeckel(gameState, teamId, faktor),
    kosten: r1(kosten),
    linienSpanne: prognose
      ? { line1Von: prognose.line1Von, line1Bis: prognose.line1Bis, line2Von: prognose.line2Von, line2Bis: prognose.line2Bis }
      : null,
  };
}

/** Lage des Teams nach dem Stand, den Seiten zeigen. `stand` mitgeben, wenn er schon gerechnet ist. */
export function geldLageFuer(gameState: GameState, teamId: string, stand?: VorstandBudgetStand): GeldLage {
  return lage(gameState, teamId, stand ?? berechneAnzeigeBudgetStand(gameState, teamId));
}

/** Nur im laufenden Startdraft (dort gibt es „empfohlen“ und das geschätzte Ergebnis), sonst `null`. */
export function draftGeldLageFuer(gameState: GameState, teamId: string, stand?: VorstandBudgetStand): GeldLage | null {
  if (!teamId || gameState.season.id !== "season-1" || !apronPrognoseFuer(gameState, teamId)) return null;
  return geldLageFuer(gameState, teamId, stand);
}

// ── Der Wunsch des Vorstands (Chris 24.12., nur Anzeige) ───────────────────────

/**
 * Im Startdraft zeigt jede Seite statt der rechnerischen Obergrenze (nie bindend, Chris: „84 wäre ja wild“) das empfohlene Gehalt als Wunsch des
 * Vorstands. Gesperrt wird darüber nichts, solange die gemeinsame Kasse reicht (`pruefeKaufGegenRahmen`); die Rechnung bleibt unverändert.
 */
export type GehaltsWunsch = { wunsch: number; gehalt: number; ueber: number; frei: number; grund: string; warnung: string | null };

export function wunschAus(lage: GeldLage): GehaltsWunsch {
  const wunsch = lage.empfohlen;
  const ueber = r1(Math.max(0, lage.gehalt - wunsch));
  const amApron = wunsch >= lage.line1 - 0.05;
  const c = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;
  return {
    wunsch,
    gehalt: lage.gehalt,
    ueber,
    frei: r1(Math.max(0, wunsch - lage.gehalt)),
    grund: amApron ? "bis zur geschätzten 1. Apron-Linie" : "so viel trägt sich voraussichtlich, mit Tickets und Marketing",
    warnung: ueber > 0
      ? `Achtung: ${c(ueber)} über dem Wunsch des Vorstands. Gesperrt ist das nicht${lage.gehalt > lage.einnahmen ? ", aber so viel Gehalt trägt sich voraussichtlich nicht" : lage.gehalt > lage.line1 ? ", aber über der 1. Apron-Linie wird eine Abgabe fällig" : ""}.`
      : null,
  };
}

/** `null` außerhalb des Startdrafts und ohne gemeinsame Kasse: dort gilt die Anzeige des Gehaltstopfs wie bisher. */
export function gehaltsWunschFuer(gameState: GameState, teamId: string, stand?: VorstandBudgetStand): GehaltsWunsch | null {
  const l = draftGeldLageFuer(gameState, teamId, stand);
  return l?.weicheGrenze ? wunschAus(l) : null;
}

export function wunschSatz(w: GehaltsWunsch, c: (v: number) => string): string {
  return `Der Vorstand wünscht sich höchstens ${c(w.wunsch)} Gehalt je Saison. In Saison 1 ist das keine harte Grenze.`;
}

// ── Die ganze Liga ──────────────────────────────────────────────────────────────────────────────

export type LigaNummer = 1 | 2;

export type TvTabelle = { liga: LigaNummer; klubs: number; sockel: number; jePlatz: number[] };

export type LinienJeLiga = { liga: LigaNummer; line1: number; line2: number; spanne: GeldLage["linienSpanne"] };

/** Fremde Werte sind Stufen (Nebel), eigene exakt. */
export type StufenWert = { exakt: boolean; von: number; bis: number; sortWert: number };

export type LigaKlubZeile = {
  teamId: string;
  kuerzel: string;
  name: string;
  liga: LigaNummer;
  eigen: boolean;
  einnahmen: StufenWert;
  gehalt: StufenWert;
  startKasse: number | null;
  kader: number;
};

export type LigaGeld = {
  /** GELD_REST: die Spalte zeigt alle erwarteten Einnahmen (sonst nur TV-Geld und Sponsor). */
  alleEinnahmen: boolean;
  meineLiga: LigaNummer;
  tv: TvTabelle[];
  linien: LinienJeLiga[];
  kosten: ApronKosten;
  klubs: LigaKlubZeile[];
};

export function stufenWert(wert: number, exakt: boolean): StufenWert {
  if (exakt) return { exakt: true, von: r1(wert), bis: r1(wert), sortWert: r1(wert) };
  const von = 10 * Math.floor(wert / 10);
  return { exakt: false, von, bis: von + 10, sortWert: von + 5 };
}

const ligaNummer = (gameState: GameState, teamId: string): LigaNummer => (getLeagueOf(gameState, teamId) === "liga2" ? 2 : 1);

export function ligaGeldFuer(gameState: GameState, teamId: string): LigaGeld {
  const nebelAus = isScoutingNebelAus(gameState);
  const draft = gameState.seasonState.ligaDraft;
  const kader = new Map<string, number>();
  for (const r of gameState.rosters) kader.set(r.teamId, (kader.get(r.teamId) ?? 0) + 1);
  const schaetzung = geldRestAnzeigeSchaetzung(gameState);
  const klubs: LigaKlubZeile[] = gameState.teams.map((t) => {
    const eigen = t.teamId === teamId;
    return {
      teamId: t.teamId,
      kuerzel: t.shortCode,
      name: t.name,
      liga: ligaNummer(gameState, t.teamId),
      eigen,
      einnahmen: stufenWert(schaetzung ? schaetzungJeKlub(gameState, schaetzung, t.teamId).gesamt : festeEinnahmenFuer(gameState, t.teamId), eigen || nebelAus),
      gehalt: stufenWert(getTeamApronSalaryBase(gameState, t.teamId), eigen || nebelAus),
      startKasse: draft && draft.saisonId === gameState.season.id ? (draft.teams[t.teamId]?.startKasse ?? null) : null,
      kader: kader.get(t.teamId) ?? 0,
    };
  });
  const ligen = ([1, 2] as const).filter((liga) => klubs.some((k) => k.liga === liga));
  const tv: TvTabelle[] = [];
  const linien: LinienJeLiga[] = [];
  const sicht = geldRestAnzeigeSicht(gameState);
  for (const liga of ligen) {
    const beispiel = liga === ligaNummer(gameState, teamId) ? teamId : klubs.find((k) => k.liga === liga)!.teamId;
    const lg = ligageldTeam(sicht, beispiel);
    if (lg) {
      tv.push({ liga, klubs: lg.ligaGroesse, sockel: r1(lg.sockel), jePlatz: Array.from({ length: lg.ligaGroesse }, (_, i) => ligageldGesamt(lg.mitte, i + 1, lg.ligaGroesse)) });
    }
    const prognose = apronPrognoseFuer(gameState, beispiel);
    const l = prognose ?? resolveSeasonApronLinesForTeam(gameState, beispiel);
    if (l.line1 > 0) {
      linien.push({
        liga,
        line1: l.line1,
        line2: l.line2,
        spanne: prognose ? { line1Von: prognose.line1Von, line1Bis: prognose.line1Bis, line2Von: prognose.line2Von, line2Bis: prognose.line2Bis } : null,
      });
    }
  }
  return {
    alleEinnahmen: geldRestStandVon(sicht) != null, meineLiga: ligaNummer(gameState, teamId), tv, linien, kosten: apronKostenJeC(resolveApronDecisionSalaryFactor(gameState).factor), klubs };
}
