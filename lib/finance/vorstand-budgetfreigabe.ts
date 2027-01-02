/**
 * Finanzkonzept V2, Stufe 3: Der Vorstand gibt Budget frei — er nimmt nichts weg und straft kein Geld.
 *
 * Chris am 18.11. (verbindlich, zuletzt: Zwei-Budget-Modell, Konzept #1591):
 *  - Das Geld bleibt auf dem Konto. Freigegeben sind nur X % zum AUSGEBEN. Die Sperre ist HART, Mensch und KI gleich.
 *  - ZWEI TOEPFE: `investition` (Abloesen; Gebaeude sollen aus demselben Topf kommen, noch nicht verdrahtet) mit der
 *    Vertrauensquote 100/85/70/50 %, und `gehalt` (Jahresgehaelter) mit derselben Quote, aber **nie unter 75 %**.
 *  - Verkaufserloese (Abloese) unterliegen der Transfer-Quote: bei 70 % werden von 20 C nur 14 C frei. Das beim Verkauf
 *    frei werdende Gehalt dagegen fliesst zu 100 % ins Gehaltsbudget zurueck (die Gehaltssumme sinkt).
 *  - Saison 1: Quote 100 % fuer alle (Vertrauensquote erst ab Saison 2). SEIT 23.11. (Budget-Gespraech, Chris 22.11.: „S1 auch mit
 *    Vertrauen aus Identitaet, nicht 100 %“): ein Spiel mit dem Stempel `toepfeS1: "neu"` rechnet Quote und beide Toepfe schon
 *    ab Saison 1, Startvertrauen = `TeamIdentity.boardConfidence` (1 bis 10). Ohne Stempel bleibt die laufende Saison 1 beim alten Weg.
 *  - Die Ruecklage nach Finanzwert (Stufe 1) bleibt weich; nur die Freigabe ist hart.
 *
 * Vertrauen = `seasonState.boardConfidence[teamId].value` (1 bis 10, Neutral 5; vorhandenes Board-System).
 *
 *   ab 6 -> 100 %   hoch      4 bis unter 6 -> 85 %   mittel
 *   2,5 bis unter 4 -> 70 %   niedrig      darunter -> 50 %   Sparauflage   (Gehalt: mindestens 75 %)
 *
 * Rechnung ohne neuen Speicher, aus dem Transferverlauf der laufenden Saison:
 *   Investition:  Anfangskasse = Kasse + Kaeufe - Verkaufserloese;  gesamt = Quote x (Anfangskasse + Verkaufserloese);
 *                 ausgegeben = Abloesen der Kaeufe;  frei = max(0, gesamt - ausgegeben), hoechstens die Kasse;
 *                 gesperrt = Kasse - frei (auf dem Konto, nicht ausgebbar).
 *   Gehalt:       Basis = max(erwarteter Sponsor 0,92 x Anker, Zielgehalt bei Soll-Kader) [Startwert];
 *                 gesamt = Gehaltsquote x Basis;  ausgegeben = aktuelle Gehaltssumme des Kaders;
 *                 frei = max(0, gesamt - ausgegeben);  gesperrt = Basis - gesamt.
 *
 * Ausnahme: unter dem Kader-Minimum (8) gilt die Sperre nicht — ein spielfaehiger Kader geht vor.
 *
 * AUSBAU (Finanzseite, 18.11.), aus Chris' Zwei-Budget-Entscheid und `docs/design/finanzkonzept-v2-budgets-18-11.md`:
 *  - GEBAEUDE zahlen aus dem Investitionstopf (Bau und Ausbau), Gehaltserhoehungen bei Verlaengerungen aus dem Gehaltstopf.
 *    Beides hart, Mensch und KI gleich (`pruefeGebaeudeGegenVorstandFreigabe`, `pruefeVerlaengerungGegenVorstandFreigabe`).
 *  - Ab Saison 2 gehen die Ruecklage nach Finanzwert und der Gehaltspuffer (7 Spieltage Gehalt, soweit die Ruecklage
 *    sie nicht deckt) in den Transfertopf ein: q x (Kasse - Ruecklage - Puffer) + q x Verkaufserloese. Saison 1 bleibt
 *    voll frei (Chris: Quote 100 % fuer alle; die KI haelt ihre halbe Draft-Ruecklage weich selbst). Der Gehaltstopf
 *    gilt ab Saison 2 auch bei Quote 100 % (Basis = max(erwarteter Sponsor, Zielgehalt)).
 *  - UMSCHICHTEN, LOCKERUNG nach Verkaeufen, RUECKLAGE ANZAPFEN und ALLES AUF EINE KARTE: Zustand in
 *    `seasonState.vorstandBudget`, geschrieben ueber `lib/finance/vorstand-budget-aktionen.ts`.
 */

import { kreditGeldStand } from "@/lib/finance/kredit-geld";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import { klubPlanBedarfDringend, klubPlanReserveFuer } from "@/lib/ai/klub-plan-reserve";
import { kiFensterPlanAktivFuer } from "@/lib/resolve/ki-fenster-plan";
import { klubPlanRegelAktivFuer } from "@/lib/resolve/klub-plan";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { KI_OFFENSIV_MEHR_EINNAHMEN, KI_OFFENSIV_ENDE_ZIEL, kiGeldOffensiv, kiGeldRuecklage } from "@/lib/ai/ki-geld-ziel";
import { kiGeldNutzenAktivFuer } from "@/lib/resolve/ki-geld-nutzen";
import { kadergeldOhneBauAktivFuer } from "@/lib/resolve/kadergeld-ohne-bau";
import { marktwertUeberschreibung } from "@/lib/marktwert/marktwert-spielstand";
import { toepfeAbSaison1, wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import { startVertrauenNeutralFuer } from "@/lib/resolve/start-vertrauen";
import { budgetHebelNotbremse } from "@/lib/resolve/budget-hebel";
import { teamPlanPosten } from "@/lib/sponsors/sponsor-topf-eingaben";
import { GEHALTSRAHMEN_ANTEIL, QUOTEN_LEITER, ruecklageAnteilVoll, VORGRIFF_QUOTE } from "@/lib/finance/budget-hebel-tabellen";
import { KADER_BASIS, kaderFuelltBisOpt, kaderMinPlusFuer, kaderPlusFuer, MINDESTKADER } from "@/lib/resolve/kader-regel";
import type { GameState, VorstandBudgetZustand, VorstandKassensturzEintrag } from "@/lib/data/olyDataTypes";
import { vorstandBaufreigabeNotbremse } from "@/lib/resolve/vorstand-baufreigabe";
import { vorstandReglerAktivFuer } from "@/lib/resolve/vorstand-regler";
import { spieltagBuchungenNochOffen, summeSpieltagBuchungen, ungebuchtesGehalt } from "@/lib/finance/finanzen-je-spieltag";
import { projectSalaryAtPlannerTarget } from "@/lib/ai/salary-projection";
import { berechneKiRuecklage, KI_RUECKLAGE_GEHALTS_FAKTOR } from "@/lib/finance/ki-ruecklage";
import { kaderSicherungAktivFuer, vertragsloseOhneRuecklageSperre } from "@/lib/resolve/kader-sicherung";
import { notReserveAktivFuer, notReserveRuecklageFaktorFuer } from "@/lib/resolve/not-reserve";
import { erwarteterSponsorFuerPlanung } from "@/lib/finance/sponsor-erwartung";
import { topfPlanungTvAnteil } from "@/lib/sponsors/sponsor-topf-planung";
import { erloesFolgtFreigabe, verkaufserloeseFreiAnteil } from "@/lib/market/transferfenster-gemeinsam";
import { istMittelFensterOffen, mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { vorstandFensterTopfFuer } from "@/lib/resolve/vorstand-fenster-topf";
import { draftGeldFaktorFuer, festeEinnahmenFuer, gehaltBasisNeuFuer, planbareEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { vorstandGehaltBasisAktivFuer } from "@/lib/resolve/vorstand-gehalt-basis";
import { draftGehaltRahmenAktivFuer } from "@/lib/resolve/draft-gehalt-rahmen";
import { draftGehaltBodenVon } from "@/lib/finance/draft-gehalt-boden";
import { kaufHaltbarAktivFuer } from "@/lib/resolve/kauf-haltbar";
import { berechneGebaeudeSaisonbetraege } from "@/lib/facilities/gebaeude-saisonbetraege";
import { kreditBeendeteKredite, kreditLaeuft, kreditSaisonZerlegung } from "@/lib/finance/kredit-raten";
import { berechneGehaltAusKasse, freiAusKasse, gehaltAusKasseErlaubt, nutzungAusKasse, type GehaltAusKasse as GehaltAusKasseRechnung } from "@/lib/finance/gehalt-aus-kasse";
import { gehaltAusKasseAktivFuer } from "@/lib/resolve/gehalt-aus-kasse";
import { ticketsErwartungJeSpieltag } from "@/lib/arena/arena-guv";
import { marketingJahresbetrag } from "@/lib/marketing/marketing-team";
import { computeFacilitySeasonCash } from "@/lib/finance/season-end-guv";
import { abfindungsRatenDerSaison } from "@/lib/finance/abfindungs-raten";
import { sponsorRangAbschlag, sponsorRangFuerAbschlag } from "@/lib/sponsor/sponsor-settlement-service";
import { sponsorTopfAktiv } from "@/lib/resolve/sponsor-regel";
import { spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { apronLevyForSalary, resolveApronSalaryFactor, resolveSeasonApronLinesForTeam } from "@/lib/season/apron-service";
import { gehaltPufferAktivFuer, gehaltPufferTeam } from "@/lib/resolve/gehalt-puffer";
import { mindestkaderAusnahmeGilt, mindestkaderAusnahmeZaehlen } from "@/lib/resolve/mindestkader-ausnahme";
import { barBezahltBeiKauf, ratenBelegung, ratenErloeseDerSaison } from "@/lib/finance/abloese-raten";
import { QUOTE_MIN, QUOTE_OHNE_BOOST, quoteObergrenzeFuer, vorstandQuoteFuer } from "@/lib/finance/vorstand-quote-dynamisch";
import { sommerGeldTopfVon } from "@/lib/finance/sommer-geld-lesen";
import { sommerUrteilWirkung } from "@/lib/finance/sommer-urteil-lesen";

/** Untergrenze der Gehalts-Quote (Chris 18.11.: der Vorstand kuerzt das Gehaltsbudget hoechstens auf 75 %). */
export const GEHALTS_QUOTE_UNTERGRENZE = 0.75;
/**
 * Pflichtkader: Kaeufe bis zu diesem Kader sind NIE gesperrt (Chris 18.11.: keine Finanzregel darf ein Team unter 8 halten). 8 ohne
 * Kader-Regel; mit "plus2" (lib/resolve/kader-regel.ts) 10 -- Rechenwege und Anzeigen nehmen `pflichtKaderFuer(gameState)`.
 */
export const VORSTAND_PFLICHT_KADER = KADER_BASIS.min;
export function pflichtKaderFuer(gameState: Parameters<typeof kaderPlusFuer>[0]): number {
  return VORSTAND_PFLICHT_KADER + kaderMinPlusFuer(gameState);
}

export type VorstandStufe = "hoch" | "standard" | "niedrig" | "knapp" | "sparauflage";

/** Anzeigename der Vorstandsstufe (nie den internen Schlüssel zeigen). */
export const VORSTAND_STUFE_NAME: Record<VorstandStufe, string> = {
  hoch: "Hoch",
  standard: "Standard",
  niedrig: "Niedrig",
  knapp: "Knapp",
  sparauflage: "Sparauflage",
};

export const VORSTAND_STUFEN: ReadonlyArray<{ stufe: VorstandStufe; abVertrauen: number; anteil: number }> = [
  // Chris, 18.11. abends: Standard 90 %, 100 % ab 7,5; 80 % unter 5, 70 % unter 3, 50 % unter 1,5 (ersetzt 100/85/70/50).
  { stufe: "hoch", abVertrauen: 7.5, anteil: 1.0 },
  { stufe: "standard", abVertrauen: 5, anteil: 0.9 },
  { stufe: "niedrig", abVertrauen: 3, anteil: 0.8 },
  { stufe: "knapp", abVertrauen: 1.5, anteil: 0.7 },
  { stufe: "sparauflage", abVertrauen: -Infinity, anteil: 0.5 },
];

/**
 * Stempel `notReserve` (Chris, 20.12.): bei normalem Vertrauen ist alles über der kleinen Notreserve frei. 100 % ab Vertrauen 5, dann 90 / 80 / 70 % unter
 * 5 / 3 / 1,5; die 50 % entfallen. Gleiche Stufennamen, eine Zeile weniger (die unterste heißt „Knapp“).
 */
export const VORSTAND_STUFEN_NEU: ReadonlyArray<{ stufe: VorstandStufe; abVertrauen: number; anteil: number }> = [
  { stufe: "hoch", abVertrauen: 5, anteil: 1.0 },
  { stufe: "standard", abVertrauen: 3, anteil: 0.9 },
  { stufe: "niedrig", abVertrauen: 1.5, anteil: 0.8 },
  { stufe: "knapp", abVertrauen: -Infinity, anteil: 0.7 },
];

/** Die Stufenleiter, die für diesen Spielstand gilt (Stempel `notReserve`). Anzeige und Buchung lesen dieselbe Tabelle. */
export function vorstandStufenFuer(gameState: Parameters<typeof notReserveAktivFuer>[0]): ReadonlyArray<{ stufe: VorstandStufe; abVertrauen: number; anteil: number }> {
  return notReserveAktivFuer(gameState) ? VORSTAND_STUFEN_NEU : VORSTAND_STUFEN;
}

/** Vertrauensbereiche der Stufenleiter für Anzeigen: von der höchsten Stufe abwärts, `von` null = „darunter“, `bis` null = „ab“. EINE Quelle: dieselbe Leiter wie die Buchung (`vorstandStufenFuer`). */
export function vorstandStufenBereiche(stufen: ReadonlyArray<{ abVertrauen: number; anteil: number }>): Array<{ anteil: number; von: number | null; bis: number | null }> {
  return stufen.map((s, i) => ({
    anteil: s.anteil,
    von: Number.isFinite(s.abVertrauen) ? s.abVertrauen : null,
    bis: i === 0 ? null : stufen[i - 1]!.abVertrauen,
  }));
}

/** Kurztext eines Bereichs, z. B. „ab 5“, „3 bis 5“ (`trenner` " bis unter " für die lange Form), „unter 1,5“. */
export function vorstandBereichText(b: { von: number | null; bis: number | null }, trenner = " bis "): string {
  const z = (n: number) => String(n).replace(".", ",");
  if (b.bis == null) return b.von == null ? "immer" : `ab ${z(b.von)}`;
  return b.von == null ? `unter ${z(b.bis)}` : `${z(b.von)}${trenner}${z(b.bis)}`;
}

/** Der im Budget-Gespräch dieser Saison vereinbarte Gehaltstopf, wenn er vom heutigen (`jetzt`) abweicht; sonst `null`. Nur Anzeige. */
export function vereinbarterGehaltsTopf(gameState: GameState, teamId: string, jetzt: number): number | null {
  const v = gameState.seasonState.budgetVereinbarung?.[teamId];
  if (!v || v.seasonId !== gameState.season.id || !Number.isFinite(v.gehaltsTopf)) return null;
  return Math.abs(v.gehaltsTopf - jetzt) > 0.5 ? v.gehaltsTopf : null;
}

/** A/B-Schalter: `OLY_VORSTAND_BUDGET=0` schaltet die Freigabe aus (Anteil immer 100 %). */
export function istVorstandBudgetfreigabeAktiv(): boolean {
  return process.env.OLY_VORSTAND_BUDGET !== "0";
}

export type VorstandFreigabe = {
  teamId: string;
  stufe: VorstandStufe;
  /** Freigegebener Anteil des verfuegbaren Budgets, 0,6 bis 1. */
  anteil: number;
  /** Das gelesene Vertrauen (1 bis 10) oder null, wenn es keines gibt (dann 100 %). */
  vertrauen: number | null;
  /** Warum 100 %, obwohl das Vertrauen niedrig sein koennte. */
  grund: "vertrauen" | "saison_1" | "ohne_vertrauenswert" | "abgeschaltet";
};

function saisonNummer(gameState: GameState): number | null {
  const m = /(\d+)\s*$/.exec(gameState.season?.id ?? "");
  return m ? Number(m[1]) : null;
}

/** Startvertrauen in Saison 1 (23.11.): `TeamIdentity.boardConfidence`, normiert auf 1 bis 10 wie `normalizeBoardConfidence`. */
export function startVertrauenAusIdentitaet(gameState: GameState, teamId: string): number | null {
  // START_VERTRAUEN (18.12.): „alle starten mit 5“.
  if (startVertrauenNeutralFuer(gameState)) return 5;
  const roh = gameState.teamIdentities?.find((i) => i.teamId === teamId)?.boardConfidence;
  if (typeof roh !== "number" || !Number.isFinite(roh)) return null;
  if (roh < 1) return 5;
  return Math.round(Math.min(10, roh > 10 ? roh / 10 : roh) * 10) / 10;
}

/** Stufe und Anteil zu einem Vertrauenswert (reine Funktion). */
export function stufeFuerVertrauen(vertrauen: number, stufen: ReadonlyArray<{ stufe: VorstandStufe; abVertrauen: number; anteil: number }> = VORSTAND_STUFEN): { stufe: VorstandStufe; anteil: number } {
  for (const s of stufen) {
    if (vertrauen >= s.abVertrauen) return { stufe: s.stufe, anteil: s.anteil };
  }
  const letzte = stufen[stufen.length - 1]!;
  return { stufe: letzte.stufe, anteil: letzte.anteil };
}

/**
 * Untergrenze der Quote in SAISON 1 (Budget-Gespraech 23.11., PM-Entscheid nach Messlauf A: Abbruchkriterium gerissen, 9 Teams unter 10
 * Spielern und Bottom-4-Staerke 37,1 statt 37,4): in der ersten Saison gibt der Vorstand mindestens 80 % frei, die Stufen 70 % und 50 %
 * gibt es erst ab Saison 2. Gilt nur mit dem Stempel `toepfeS1` und nur in Saison 1.
 */
export const S1_QUOTE_UNTERGRENZE = 0.8;

/** Wie viel Budget der Vorstand diesem Team fuer Transfers freigibt. Fuer KI und Mensch dieselbe Funktion. */
export function resolveVorstandFreigabe(gameState: GameState, teamId: string): VorstandFreigabe {
  const f = resolveVorstandFreigabeRoh(gameState, teamId);
  if ((saisonNummer(gameState) ?? 1) <= 1 && f.grund === "vertrauen" && f.anteil < S1_QUOTE_UNTERGRENZE - 1e-9) {
    const stufeS1 = vorstandStufenFuer(gameState).find((x) => Math.abs(x.anteil - S1_QUOTE_UNTERGRENZE) < 1e-9)?.stufe ?? "niedrig";
    return { ...f, anteil: S1_QUOTE_UNTERGRENZE, stufe: stufeS1 };
  }
  return f;
}

function resolveVorstandFreigabeRoh(gameState: GameState, teamId: string): VorstandFreigabe {
  if (!istVorstandBudgetfreigabeAktiv()) {
    return { teamId, stufe: "hoch", anteil: 1, vertrauen: null, grund: "abgeschaltet" };
  }
  if ((saisonNummer(gameState) ?? 1) <= 1 && !toepfeAbSaison1(gameState)) {
    return { teamId, stufe: "hoch", anteil: 1, vertrauen: null, grund: "saison_1" };
  }
  let gespeichert = gameState.seasonState.boardConfidence?.[teamId]?.value;
  if ((typeof gespeichert !== "number" || !Number.isFinite(gespeichert)) && (saisonNummer(gameState) ?? 1) <= 1) {
    // Saison 1 ohne gespeichertes Vorstandsvertrauen (noch nicht berechnet): das Startvertrauen ist das der Team-Identitaet.
    gespeichert = startVertrauenAusIdentitaet(gameState, teamId) ?? undefined;
  }
  if (typeof gespeichert !== "number" || !Number.isFinite(gespeichert)) {
    return { teamId, stufe: "hoch", anteil: 1, vertrauen: null, grund: "ohne_vertrauenswert" };
  }
  // Vertrauenskosten des Anzapfens wirken erst bei der naechsten Festlegung: sie stecken bis zur Abrechnung nicht im Wert (`ERST_BEI_ABRECHNUNG`).
  const zustand = gameState.seasonState.vorstandBudget?.[teamId];
  const wert = gespeichert;
  const stufenTabelle = vorstandStufenFuer(gameState);
  const { stufe, anteil } = stufeFuerVertrauen(wert, stufenTabelle);
  // BUDGET-HEBEL (13.12.): Schritte −2 … +2 auf der Leiter 50/70/80/90/100/110 %. Ersetzt unter der Regel „Bescheiden“/„Ehrgeizig“ (je eine Stufe).
  if (zustand && zustand.seasonId === gameState.season?.id && (zustand.quoteSchritte ?? 0) !== 0 && !budgetHebelNotbremse()) {
    const i0 = QUOTEN_LEITER.findIndex((x) => Math.abs(x - anteil) < 1e-9);
    const i = Math.max(0, Math.min(QUOTEN_LEITER.length - 1, (i0 < 0 ? QUOTEN_LEITER.length - 2 : i0) + (zustand.quoteSchritte ?? 0)));
    const q = QUOTEN_LEITER[i]!;
    const neueStufe = stufenTabelle.find((x) => Math.abs(x.anteil - Math.min(1, q)) < 1e-9)?.stufe ?? stufe;
    return { teamId, stufe: neueStufe, anteil: q, vertrauen: wert, grund: "vertrauen" };
  }
  // Budget-Gespraech (23.11): Ambition „Bescheiden“ senkt die Quote um eine Stufe.
  if (zustand && zustand.seasonId === gameState.season?.id && (zustand.stufenSenkung ?? 0) > 0) {
    const tiefer = vorherigeQuote(anteil);
    const neueStufe = stufenTabelle.find((x) => Math.abs(x.anteil - tiefer) < 1e-9)?.stufe ?? stufe;
    return { teamId, stufe: neueStufe, anteil: tiefer, vertrauen: wert, grund: "vertrauen" };
  }
  // Vorstandsgespraech (Office 21.11): „Freigabe anheben" gilt fuer die Saison und hebt die Quote um eine Stufe.
  if (zustand && zustand.seasonId === gameState.season?.id && (zustand.stufenAnhebung ?? 0) > 0) {
    const hoeher = naechsteQuote(anteil);
    const neueStufe = stufenTabelle.find((x) => Math.abs(x.anteil - hoeher) < 1e-9)?.stufe ?? stufe;
    return { teamId, stufe: neueStufe, anteil: hoeher, vertrauen: wert, grund: "vertrauen" };
  }
  return { teamId, stufe, anteil, vertrauen: wert, grund: "vertrauen" };
}

/** Laeuft gerade der Startdraft der Liga (noch nicht „fertig“)? Dann gibt der Vorstand mit dem Stempel `vorstandRegler` 100 % frei. */
function imStartdraftLaufend(gameState: GameState): boolean {
  const draft = gameState.seasonState?.ligaDraft;
  return draft != null && draft.status !== "fertig";
}

export const UMSCHICHT_IM_STARTDRAFT_GRUND = "Im Startdraft zählt nur die Kasse. Umschichten geht erst nach dem Draft.";

/** Anteil des Ruecklage-Ziels im ersten Fenster (Saison 2). */
export const RUECKLAGE_ERSTES_FENSTER = 0.5;
/** Anteils-Stufen der Transfer-Quote, von streng nach locker. */
export const QUOTEN_STUFEN = [0.5, 0.7, 0.8, 0.9, 1] as const;
/** Lockerungs-Puffer X als Anteil des tragbaren Gehalts je Ausgangsquote (50 / 70 / 80 / 90 %). */
export const LOCKERUNG_PUFFER_ANTEIL: Record<number, number> = { 0.5: 0.3, 0.7: 0.2, 0.8: 0.15, 0.9: 0.1 };
/** Umschicht-Grenze: Anteil des Gehaltstopfs je Ausgangsquote. */
export const UMSCHICHT_GRENZE_ANTEIL: Record<number, number> = { 1: 0.25, 0.9: 0.2, 0.8: 0.175, 0.7: 0.15, 0.5: 0.1 };
/** Stempel `vorstandRegler` (Chris 21.12.): so viele C Transfer entsprechen 1 C Jahresgehalt beim Umschichten (alt: 1). */
export const UMSCHICHT_VERHAELTNIS_NEU = 2;
/** „Alles auf eine Karte“: nur dieser Anteil des Budgets bleibt als Puffer auf dem Konto. */
export const ALLES_PUFFER_ANTEIL = 0.05;
/** „Ruecklage anzapfen“: hoechstens dieser Anteil des Ruecklage-Ziels. */
export const ANZAPFEN_MAX_ANTEIL = 0.5;
/** Vertrauenskosten je angefangenem Viertel des Ruecklage-Ziels. */
export const ANZAPFEN_VERTRAUEN_JE_VIERTEL = 0.25;

/** Der gespeicherte Zustand dieses Teams in DIESER Saison (sonst leer: der Vorstand rechnet jede Saison neu). */
export function lesVorstandZustand(gameState: GameState, teamId: string): VorstandBudgetZustand {
  const z = gameState.seasonState?.vorstandBudget?.[teamId];
  if (z && z.seasonId === gameState.season?.id) return z;
  return {
    seasonId: gameState.season?.id ?? "",
    umschichtung: 0,
    ruecklageAngezapft: 0,
    vertrauensKosten: 0,
    alleAufEineKarte: null,
    protokoll: [],
  };
}

/** Ein Topf der Freigabe. */
export type VorstandTopf = {
  /** Nur Gehaltstopf, Stempel `gehaltAusKasse`: Zuschlag aus der uebrigen Kasse (in `gesamt` und `frei` enthalten). */
  ausKasse?: VorstandGehaltAusKasse;
  gesamt: number;
  ausgegeben: number;
  frei: number;
  gesperrt: number;
  quote: number;
  grund: string;
  /** BUDGET-HEBEL: was der Investitionstopf fuer Abloesen frei hat (frei minus der noch nicht ausgegebene, an Arena/Gebaeude gebundene Teil). */
  freiAbloese?: number;
  /** KADERGELD_OHNE_BAU (Stempel `kadergeldOhneBau`): was Arena und Gebaeude ausgeben duerfen, ohne das Extrageld fuer offene Kaderplaetze. Fehlt = `frei`. */
  freiGebaeude?: number;
  /** KREDITGELD (`kredit-geld.ts`): noch freier Posten (in `frei` enthalten), daraus schon Bezahltes, und ein frueherer Ueberzug, den der Posten nicht schluckt. */
  kredit?: { frei: number; verbraucht: number; ueberzug: number };
  /** GEHALT_PUFFER: Kreditraten und Gebaeudeunterhalt dieser Saison; gehen nur bei Kaeufen mit Abloese ab (`abloeseGrenze`). */
  pufferFixkosten?: number;
  /** EIN TOPF (21.12.): so viel vom Polster behaelt der Vorstand fuer das Mehrgehalt ueber 100 % der festen Einnahmen zurueck; der Transfertopf rechnet erst nach diesem Abzug (nur Gehaltstopf, nur mit dynamischer Quote). */
  gehaltReserve?: number;
  /** KAUF HALTBAR (Stempel `kaufHaltbar`): die festen Einnahmen (C), ueber denen ein Gehalt ueber die Vertragslaufzeit aus dem Polster gedeckt sein muss. Nur gesetzt, wenn die Regel gilt (nur Gehaltstopf). */
  haltbarFeste?: number;
  /** KI_GELD_NUTZEN: Apron-Linien, ab denen mehr Gehalt nicht mehr aus dem Puffer gedeckt wird. */
  haltbarApron?: ApronLinien;
  /** DRAFT_GEHALT_BODEN (22.12.): gesetzt, wenn in Saison 1 die Gehaelter nach dem Draft das Budget bestimmen (nur Gehaltstopf). */
  draftBoden?: { gehalt: number; spielraum: number };
  /** KADER_SICHERUNG: eigene verlängern und Vertragslose holen sperrt das Budget nicht (nur für die Anzeige-Sätze). */
  kaderSicherung?: true;
  /**
   * GEHALT_PUFFER (Stempel `gehaltPuffer`, nur KI-Klubs): `haltbarFeste` ist dann die Grenze, ab der Gehalt aus dem Puffer kommt, und es zaehlt nur das laufende Jahr.
   * `haltbarPufferRoh` = der Puffer, bevor die laufenden Vertraege ihren Teil gebunden haben (fuer den Vertragstick am Saisonwechsel).
   */
  haltbarPufferRoh?: number;
  /**
   * ABLOESE-RATEN (21.12., lib/finance/abloese-raten.ts): in `ausgegeben` stecken schon die Anzahlungen und die Raten, die in DIESER Saison faellig sind (offen oder gebucht).
   * `ratenDieseSaison` = Raten dieser Saison (C), `ratenOffen` = alle noch nicht gebuchten Raten, `ratenSpaeter` = davon in spaeteren Saisons (belegen dort das Transferbudget).
   * Nur gesetzt, wenn das Team Raten hat.
   */
  raten?: { dieseSaison: number; offenDieseSaison: number; ratenSpaeter: Array<{ saison: number; betrag: number }>; offenGesamt: number };
};

/** BUDGET-HEBEL (13.12.): Wirkung der vier Hebel im Stand (alles 0/null, wenn nichts gewaehlt ist). */
export type VorstandHebelStand = {
  /** Vorgriff auf die Ruecklage bei 110 % (C) und ob der 5-%-Boden ihn gekappt hat. */
  vorgriff: number;
  vorgriffGedeckelt: boolean;
  /** Anteil der vollen Regel-Ruecklage, wenn Eisern/Vorsichtig gewaehlt ist, sonst null. */
  ruecklageAnteil: number | null;
  /** Aufschlag (+) bzw. Abschlag (−) auf den Gehaltstopf durch den Gehaltsrahmen (C je Saison). */
  gehaltAufschlag: number;
  /** An Arena/Gebaeude gebundener Betrag (C), davon schon ausgegeben und noch offen. */
  gebunden: number;
  gebundenAusgegeben: number;
  gebundenOffen: number;
  /** Wirksamer Anteil des Transfertopfs (Saison 1 ein Drittel der Zusage). */
  anteil?: number;
};

export type VorstandHerleitung = {
  /** Kasse zu Fensterbeginn (Kasse jetzt + Kaeufe + Gebaeude - Verkaufserloese). */
  anfangskasse: number;
  ruecklageZiel: number;
  finanzwert: number;
  ruecklageQuote: number;
  /** Gehaltspuffer: 7 Spieltage Gehalt, soweit die Ruecklage sie nicht deckt. */
  gehaltspuffer: number;
  /** Kasse - Ruecklage - Puffer (bei „Alles auf eine Karte“ die ganze Kasse). */
  verfuegbar: number;
  verkaufserloese: number;
  angezapft: number;
  /** Erwarteter Sponsor (0,92 x Anker); unter dem Ligageld samt TV-Geldern. */
  sponsorErwartung: number;
  /** Davon die TV-Gelder (Ligageld), nur fuer die getrennte Anzeige; fehlt ohne Ligageld. */
  tvErwartung?: number;
  /** Gehalt bei Soll-Kader. */
  zielgehalt: number;
  /** Basis des Gehaltstopfs = max(Sponsor, Zielgehalt) = „tragbares Gehalt“. */
  tragbaresGehalt: number;
  /** Gehaltsbudget vor Umschichten. */
  gehaltsbudgetVorUmschichten: number;
  /** Einmaliges Sonderbudget aus dem Vorstandsgespraech (C je Saison), 0 wenn keines. */
  gehaltSonder: number;
  /** Nur unter `vorstandGehaltBasis`: die festen Einnahmen, auf denen die Basis steht (im Startdraft inklusive Startgeld-Faktor). Fehlt ohne die Regel und ohne bekannte Einnahmen. */
  festeEinnahmen?: number;
  /** GELD_REST: eigene Plan-Einnahmen (Tickets, Marketing, Gebaeude, Medaillen, Farb-Partner, erwartete Boni und Praemien) in `festeEinnahmen`; fehlt ohne die Geldregel. */
  eigeneEinnahmen?: number;
  /** Startgeld-Faktor auf die festen Einnahmen im laufenden Startdraft (> 1); fehlt sonst. */
  draftGeldFaktor?: number;
  /** Regel „Gehalt nach Einnahmen“ gilt, aber es gibt noch keine festen Einnahmen (vor der Sponsorwahl): der Gehaltstopf rechnet vorläufig mit dem Zielgehalt und ändert sich noch. */
  ohneEinnahmen?: boolean;
};

export type VorstandUmschichten = {
  /** + = Transfer -> Gehalt (C Jahresgehalt). */
  aktuell: number;
  /** Grenze der Verschiebung in C TRANSFER (Anteil x Gehaltstopf); in C Jahresgehalt ist es `grenze / verhaeltnis`. */
  grenze: number;
  /** C Transfer je 1 C Jahresgehalt: 1 (alt) oder 2 (Stempel `vorstandRegler`, Chris 21.12.). */
  verhaeltnis: number;
  /** Anteil der Grenze am Gehaltstopf (0,25 / 0,2 / 0,15 / 0,1). */
  grenzeAnteil: number;
  /** Erlaubter Bereich der Umschichtung: von (negativ) bis (positiv). */
  moeglichVon: number;
  moeglichBis: number;
  /** Warum gerade nicht umgeschichtet werden kann (Startdraft mit einer Kasse). */
  sperrGrund?: string;
};

export type VorstandLockerung = {
  /** Ausgangsquote (vor Lockerung) und die Quote danach. */
  vonAnteil: number;
  nachAnteil: number;
  aktiv: boolean;
  /** Der Puffer X, den der Vorstand sehen will. */
  puffer: number;
  /** Verkaufserloes im Fenster, ab dem der einbehaltene Anteil X erreicht. */
  schwelle: number;
  verkaufserloese: number;
  einbehalten: number;
  /** Noch zu verkaufen bis zur Schwelle. */
  fehlt: number;
  /** Mehrfreigabe (tatsaechlich, wenn aktiv; sonst die, die bei Erreichen der Schwelle kaeme). */
  mehrFrei: number;
  /** Boden: die Kasse muss ueber Ruecklage-Ziel + Gehaltspuffer + X bleiben. */
  boden: number;
  /** Warum keine Lockerung moeglich ist (null = moeglich). */
  gesperrtGrund: string | null;
};

/** GEHALT_AUS_KASSE: ist der Sponsor dieser Saison gewaehlt und die Saison noch nicht abgerechnet? */
function sponsorFuerDieseSaisonOffen(gameState: GameState, teamId: string): boolean {
  if (!getTeamSponsorContract(gameState, teamId)) return false;
  return !(gameState.seasonState.sponsorPayoutLogs ?? []).some((log) => log.seasonId === gameState.season.id && log.teamId === teamId && log.phase === "season_end");
}

/**
 * GEHALT_AUS_KASSE: Gehalt der Vertraege, die seit Geltung des Spielraums neu dazugekommen sind (Kauf, Vertragsloser, Verlaengerung als Mehrbetrag). Nur sie koennen den Spielraum
 * nutzen; was vorher schon im Kader stand, senkt nie das Abloesegeld. „Seit“ = Sponsorwahl dieser Saison bzw. das spaetere Einschalten im laufenden Spiel.
 */
function neueGehaelterSeitSpielraum(gameState: GameState, teamId: string): { alle: number; mitAbloese: number } {
  const seit = [getTeamSponsorContract(gameState, teamId)?.chosenAt, gameState.seasonState.gehaltAusKasse?.seit].filter(Boolean).sort().at(-1) ?? "";
  const seasonId = gameState.season.id;
  // EINMAL JE TRANSFERFENSTER: im Mittelfenster zaehlen nur dessen Kaeufe als neu, die frueheren sind dann schon „heutiges Gehalt“.
  const abSpieltag = fensterTopfAktiv(gameState) ? mittelSpieltagNummer(gameState) ?? 0 : 0;
  const kader = new Map(gameState.rosters.filter((r) => r.teamId === teamId && !r.draftPickS1).map((r) => [r.playerId, r]));
  const kaeufe = (gameState.transferHistory ?? [])
    .filter((e) => e.seasonId === seasonId && e.transferType === "buy" && e.toTeamId === teamId && (e.happenedAt ?? "") > seit && (abSpieltag === 0 || spieltagNummerAusId(e.matchdayId) >= abSpieltag));
  const gekauft = new Set(kaeufe.map((e) => e.playerId));
  // Vertragslose und Verlaengern gehen mit `kaderSicherung` auch ohne Spielraum: sie zaehlen beim freien Betrag, kosten aber nie Abloesegeld.
  const ohnehin = kaderSicherungAktivFuer(gameState);
  const mitFee = new Set(kaeufe.filter((e) => (e.fee ?? 0) > 0).map((e) => e.playerId));
  let alle = 0;
  let mitAbloese = 0;
  for (const playerId of gekauft) {
    const gehalt = kader.get(playerId)?.salary ?? 0;
    alle += gehalt;
    if (!ohnehin || mitFee.has(playerId)) mitAbloese += gehalt;
  }
  for (const e of gameState.seasonState.contractEvents ?? []) {
    if (e.seasonId !== seasonId || e.teamId !== teamId || e.eventType !== "contract_renewed" || (e.timestamp ?? "") <= seit) continue;
    if (!kader.has(e.playerId) || gekauft.has(e.playerId)) continue;
    const mehr = Math.max(0, (e.newSalary ?? 0) - (e.oldSalary ?? 0));
    alle += mehr;
    if (!ohnehin) mitAbloese += mehr;
  }
  return { alle, mitAbloese };
}

/**
 * GEHALT_AUS_KASSE: sichere Einnahmen der Saison. Feste Einnahmen (TV, Sponsor-Garantie) plus die erwarteten Tickets, Marketing und Gebaeude, wie sie je Spieltag
 * gebucht werden. Leistungspraemien und Ziel-Boni zaehlen nicht: die Ruecklage muss auch bei schwacher Saison stehen bleiben.
 */
function sichereEinnahmenFuer(gameState: GameState, teamId: string, feste: number): number {
  return feste
    + ticketsErwartungJeSpieltag(gameState, teamId) * spieltageDerSaison(gameState)
    + marketingJahresbetrag(gameState, teamId)
    + computeFacilitySeasonCash(gameState, teamId, null).income;
}

/** GEHALT_AUS_KASSE: die Zahlen aus dem Spielstand fuer die reine Rechnung. */
function gehaltAusKasseStand(
  gameState: GameState,
  teamId: string,
  input: { kasse: number; ruecklage: number; offeneRaten: number; regelBudget: number; gehaltsSumme: number; freiOhne: number; abloesenBezahlt: number; transferFrei: number },
): VorstandGehaltAusKasse | null {
  const feste = festeEinnahmenFuer(gameState, teamId);
  if (!(feste > 0)) return null;
  const linien = apronLinienFuer(gameState, teamId);
  const n = spieltageDerSaison(gameState);
  const ausgaben = berechneGebaeudeSaisonbetraege(gameState, teamId).upkeep
    + kreditRatenDerSaison(gameState, teamId)
    + input.offeneRaten
    + abfindungsRatenDerSaison(gameState, teamId)
    // Mit Sponsor-Topf rechnet der Abschlag ohne Tabellenplatz; den Platz dann nicht erst teuer bestimmen (Ratings der ganzen Liga).
    + Math.abs(sponsorRangAbschlag(gameState, teamId, sponsorTopfAktiv(gameState) ? 0 : sponsorRangFuerAbschlag(gameState, teamId), n).abschlag) * n;
  const folgeGebunden = gameState.rosters.filter((r) => r.teamId === teamId && (r.contractLength ?? 1) > 1).reduce((x, r) => x + (r.salary ?? 0), 0);
  const neu = neueGehaelterSeitSpielraum(gameState, teamId);
  return {
    ...berechneGehaltAusKasse({
      ...input,
      // Mit der Geldregel enthaelt `feste` schon Tickets, Marketing und Gebaeude: dann rechnet der sichere Teil von TV und Sponsor aus.
      einnahmen: sichereEinnahmenFuer(gameState, teamId, geldRestStandVon(gameState) ? erwarteterSponsorFuerPlanung(gameState, teamId) : feste),
      ausgaben,
      feste,
      folgeGebunden,
      neueGehaelter: neu.alle,
      neueMitAbloese: neu.mitAbloese,
      apron: (gehalt) => apronMehr(linien, 0, gehalt),
    }),
    apron: linien,
  };
}

/** Der Zuschlag „Gehalt aus der Kasse“ samt Abgabe-Linien (damit Sperre und Planer gleich rechnen). */
export type VorstandGehaltAusKasse = GehaltAusKasseRechnung & { apron: ApronLinien };

export type VorstandBudgetStand = {
  /** Zwei getrennte Toepfe (Zwei-Budget-Modell). */
  getrennt: boolean;
  /** Greift die harte Sperre? Nein in Saison 1 und bei abgeschalteter Freigabe. */
  gedeckelt: boolean;
  /** Transfer-/Investitionstopf (Abloesen und Gebaeude). */
  investition: VorstandTopf;
  /** Gehaltstopf (Jahresgehaelter). */
  gehalt: VorstandTopf;
  teamId: string;
  stufe: VorstandStufe;
  /** Transfer-Quote (Vertrauensquote, ohne Lockerung). */
  anteil: number;
  /** Wirksame Transfer-Quote (nach Lockerung bzw. „Alles auf eine Karte“). */
  wirksamerAnteil: number;
  /** Anteil der Verkaufserlöse, der im Fenster frei ist: die wirksame Freigabe (Stempel `erloesNachFreigabe`), davor 0,9 (`notReserve`) bzw. 1. Anzeige und Buchung lesen dieselbe Zahl. */
  erloesFrei: number;
  /** Vertrauen, mit dem gerechnet wird (gespeichert + noch nicht wirksame Anzapf-Kosten), oder null. */
  vertrauen: number | null;
  /** Kurzformen des Investitionstopfs (Transfermarkt und Spielerprofil). */
  freigegebenGesamt: number;
  ausgegeben: number;
  nochFrei: number;
  gesperrt: number;
  /** Davon Gebaeude (in `ausgegeben` enthalten). */
  gebaeudeAusgegeben: number;
  /** Ein Satz: warum diese Zahlen. */
  grund: string;
  herleitung: VorstandHerleitung;
  umschichten: VorstandUmschichten;
  lockerung: VorstandLockerung;
  ruecklageAnzapfen: { moeglich: number; bereitsAngezapft: number; vertrauenskosten: number };
  /** Kaderpflicht-Freigabe (Chris 18.11.): der Rahmen ist nie kleiner als die Kosten bis zum Minimum und, soweit Geld ueber der Notruecklage da ist, bis zum Opt. */
  kaderpflicht: KaderpflichtStand;
  alleAufEineKarte: { aktiv: boolean; puffer: number; zustand: VorstandBudgetZustand["alleAufEineKarte"] };
  zustand: VorstandBudgetZustand;
  /** BUDGET-HEBEL (13.12.). */
  hebel?: VorstandHebelStand;
  /** BAUFREIGABE (13.12., Kassensturz): Geld nur fuer Gebaeude und Arena, gezahlt vor dem Investitionstopf. */
  bau: VorstandBauStand;
};

/** Die Baufreigabe eines Teams in dieser Saison (alles 0 ohne Kassensturz oder bei Notbremse). */
export type VorstandBauStand = {
  /** Summe aller Freigaben der Saison. */
  gesamt: number;
  /** Davon schon verbaut (Gebaeude und Arena nach der ersten Freigabe). */
  verbaut: number;
  /** Noch nicht verbaut. */
  offen: number;
  /** Davon jetzt nutzbar, ohne die Kasse unter den Sicherheitsboden zu druecken (Ruecklage + Gehaltspuffer). */
  nutzbar: number;
  sicherheitsboden: number;
  /** Die Kassenstuerze dieser Saison (neuester zuletzt). */
  termine: VorstandKassensturzEintrag[];
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const zahlText = (v: number) => (Math.round(v * 10) / 10).toString().replace(".", ",");

/** DRAFT_GEHALT_BODEN: der eine Satz fuer Finanzen, Budget-Kacheln und Draft-Ergebnis (`stand.gehalt.draftBoden`). */
export function draftBodenSatz(boden: { gehalt: number; spielraum: number }): string {
  return `Im ersten Jahr darfst du mindestens so viel Gehalt zahlen wie direkt nach dem Draft (${zahlText(boden.gehalt)} C)${boden.spielraum > 0.004 ? `, dazu ${zahlText(boden.spielraum)} C, die deine Kasse bis Saisonende trägt` : ""}. Was du verkaufst, kannst du neu vergeben.`;
}

function vorherigeQuote(q: number): number {
  for (let i = QUOTEN_STUFEN.length - 1; i >= 0; i -= 1) if (QUOTEN_STUFEN[i]! < q - 1e-9) return QUOTEN_STUFEN[i]!;
  return QUOTEN_STUFEN[0]!;
}

function naechsteQuote(q: number): number {
  for (const stufe of QUOTEN_STUFEN) if (stufe > q + 1e-9) return stufe;
  return 1;
}

export type KaderpflichtStand = {
  aktiv: boolean;
  kaderIst: number;
  kaderMin: number;
  kaderOpt: number;
  /** Platzpreis (Ablose / Jahresgehalt) eines sinnvollen Spielers aus dem Markt. */
  platzAbloese: number;
  platzGehalt: number;
  /** Preis des billigen zwoelften Platzes (Mindestkader 12). */
  billigAbloese?: number;
  billigGehalt?: number;
  /** Was der Vorstand ZUSAETZLICH zum Rahmen nach Quote freigibt (C Ablose, C Jahresgehalt). */
  zuschlagAbloese: number;
  zuschlagGehalt: number;
  /** Rahmen ohne Kaderpflicht (nach Quote und Toepfen). */
  basisFreiAbloese: number;
  basisFreiGehalt: number;
  /**
   * Wirkung der Umschichtung auf diese Basis (C, + = mehr frei, - = weniger): `basisFrei…` steht auf dem Stand VOR dem Umschichten, damit der
   * Kaderpflicht-Zuschlag die Umschichtung nicht auffrisst. Die Grenze fuer den naechsten Kauf (`kaufRahmen().grenzeFuer`) muss sie
   * trotzdem mitnehmen: sonst saenke eine Verschiebung Transfer -> Gehalt den Transfer-Rahmen nie unter den Stand vor dem Regler (Chris 19.12.).
   */
  umschichtWirkungAbloese: number;
  umschichtWirkungGehalt: number;
  /** Notruecklage: das Ruecklage-Ziel; darueber wirkt die Annaeherung an Opt. */
  notruecklage: number;
  /**
   * AUFFUELL-DECKEL (21.12., unter dem Stempel `vorstandGehaltBasis`): so viel Gehalt duerfen die Plaetze ZWISCHEN Pflichtkader und Opt hoechstens noch
   * ueber den Topf hinaus ziehen, nicht mehr als die harte Sperre (110 % der Einnahmen) minus die Gehaltssumme. `Infinity` ohne die Regel.
   * Der Pflichtkader selbst bleibt quotenfrei (kein Deckel).
   */
  auffuellDeckel?: number;
  /** Gehaltssumme, ab der der Zuschlag ueber dem Pflichtkader auf 0 faellt (nur Anzeige: `gehaltsgeld.ts`). */
  auffuellGrenze?: number;
  /**
   * DRAFT-GEHALTSRAHMEN (21.12., Stempel `draftGehaltRahmen`): im laufenden Startdraft gilt der Auffuell-Deckel auch UNTER dem Pflichtkader (dort steht jedes Team bei 0 und der
   * Zuschlag rechnete 11 Plaetze zum Marktmedian, 86 C, auch fuer ein Team mit 31 Einnahmen). `false` ausserhalb des Startdrafts und ohne die Regel.
   */
  draftRahmen?: boolean;
  /** FESTES DRAFT-BUDGET (22.12.): Mensch im Startdraft, die Toepfe sind der Stand von vor dem ersten Pick (keine Freigabe je fehlendem Platz). */
  draftFest?: boolean;
  /** Alte Regel (Stempel `quote: alt`): Zuschlag bis Opt ohne Quote. Neu: nur der Pflichtkader 8 ist quotenfrei. */
  bisOpt?: boolean;
  text: string | null;
};

/** Laeuft gerade der Startdraft der Liga (Saison 1, noch nicht „fertig“)? Nur dann gilt der Gehaltsrahmen unter dem Pflichtkader (Stempel `draftGehaltRahmen`). */
function imStartdraft(gameState: GameState): boolean {
  const draft = gameState.seasonState?.ligaDraft;
  return draft != null && draft.status !== "fertig";
}

/**
 * FESTES DRAFT-BUDGET (22.12.): Pickt ein MENSCH im laufenden Startdraft, gilt der ganze Draft ueber das Budget von vor dem ersten Pick. Vorher rechnete der Vorstand Zielgehalt und
 * Kaderpflicht-Freigabe aus den eigenen Picks hoch (Manager-Spiel: Gehaltsbudget 54 -> 378 nach einem Pick; Battle: Ruecklage 21 -> 58, Transfertopf 338 -> 301), die Grenze wuchs mit
 * den eigenen Ausgaben. Es aendert sich nur noch durch Umschichten oder die Sponsorwahl. KI-Teams rechnen unveraendert (ihr Draft darf sich nicht unbemerkt verschieben).
 */
function menschImStartdraft(gameState: GameState, teamId: string): boolean {
  return (saisonNummer(gameState) ?? 1) <= 1 && imStartdraft(gameState) && gameState.seasonState.ligaDraft!.teams?.[teamId]?.art === "mensch";
}

/**
 * MINDESTKADER 12 (22.12.): der zwoelfte Platz ist ein billiger Vertragsloser, kein Spieler zum Marktmedian -- sonst hebt jeder Pflichtplatz mehr die
 * freigegebene Gehaltssumme ueber die Einnahmen (Liga 2). Preis: unteres Zehntel der freien Spieler. Bis zum elften Platz bleibt alles beim Median.
 */
const PLATZ_BILLIG_AB_SPIELER = MINDESTKADER - 1;
const PLATZ_BILLIG_QUANTIL = 0.1;

/** Platzpreis eines sinnvollen Spielers: Median des freien Marktes (Marktwert und Gehaltsforderung). Wird je Spielerliste einmal gerechnet. */
const PLATZPREIS_CACHE = new WeakMap<object, { fee: number; salary: number; billigFee: number; billigSalary: number; rosterSize: number; buch?: unknown }>();
const PLATZPREIS_LEER_CACHE: typeof PLATZPREIS_CACHE = new WeakMap();
/** `alleFrei` = Markt ohne vergebene Spieler (Stand vor dem ersten Draft-Pick, fuer das feste Draft-Budget), eigener Zwischenspeicher. */
export function platzPreisAusMarkt(gameState: GameState, alleFrei = false): { fee: number; salary: number; billigFee: number; billigSalary: number } {
  const players = gameState.players ?? [];
  const cache = alleFrei ? PLATZPREIS_LEER_CACHE : PLATZPREIS_CACHE;
  const rosters = alleFrei ? [] : gameState.rosters;
  const cached = cache.get(players);
  // MARKTWERT-MODELL (21.12.): der Preis eines freien Spielers ist sein Marktwert; das Buch gehoert zum Schluessel.
  const buch = (gameState.seasonState as { marktwertBuch?: unknown } | undefined)?.marktwertBuch ?? null;
  if (cached && cached.rosterSize === rosters.length && cached.buch === buch) return { fee: cached.fee, salary: cached.salary, billigFee: cached.billigFee, billigSalary: cached.billigSalary };
  const vergeben = new Set(rosters.map((r) => r.playerId));
  const fees: number[] = [];
  const salaries: number[] = [];
  for (const pl of players) {
    if (vergeben.has(pl.id)) continue;
    const mv = marktwertUeberschreibung(gameState, pl) ?? pl.marketValue ?? pl.displayMarketValue ?? 0;
    if (!(mv > 0)) continue;
    fees.push(mv);
    salaries.push(pl.salaryDemand ?? pl.displaySalary ?? 0);
  }
  const quantil = (a: number[], anteil: number) => (a.length === 0 ? 0 : [...a].sort((x, y) => x - y)[Math.floor(a.length * anteil)]!);
  const ergebnis = { fee: quantil(fees, 0.5), salary: quantil(salaries, 0.5), billigFee: quantil(fees, PLATZ_BILLIG_QUANTIL), billigSalary: quantil(salaries, PLATZ_BILLIG_QUANTIL), rosterSize: rosters.length, buch };
  cache.set(players, ergebnis);
  return { fee: ergebnis.fee, salary: ergebnis.salary, billigFee: ergebnis.billigFee, billigSalary: ergebnis.billigSalary };
}

/**
 * Reine Funktion der Kaderpflicht-Freigabe, damit Planer und Sperre dieselbe Zahl rechnen (kaufRahmen.grenzeFuer).
 * Review 22.11. Befund 1: NUR der Pflichtkader (`kaderMin`, im Spiel `VORSTAND_PFLICHT_KADER` = 8) ist quotenfrei: Kosten der fehlenden
 * Plaetze, gedeckt aus der GANZEN Kasse (inkl. Notruecklage, ohne Vertrauensverlust). Alles darueber (Minimum der Identitaet bis Opt)
 * unterliegt der Vorstandsquote wie jeder andere Kauf; der fruehere Zuschlag "Plaetze bis Opt aus der Kasse ueber der Notruecklage"
 * hob die Quote nach jedem Vertragsablauf-Saisonende fuer fast jedes Team auf (27 von 32 Teams ueber Topf, Messung 22.11.).
 * `kaderOpt` bleibt im Eingabetyp, damit Aufrufer unveraendert sind; es wirkt hier nicht mehr.
 */
export function kaderpflichtZuschlag(input: {
  kaderIst: number;
  kaderMin: number;
  kaderOpt: number;
  platzAbloese: number;
  platzGehalt: number;
  cash: number;
  notruecklage: number;
  /** Stempel `quote: alt` (Spielstaende vor dem 22.11.): Plaetze bis Opt aus der Kasse ueber der Notruecklage, ohne Quote. */
  bisOpt?: boolean;
  /** Preis des billigen zwoelften Platzes (Mindestkader 12). Fehlt er, rechnet jeder Pflichtplatz zum Platzpreis. */
  billigAbloese?: number;
  billigGehalt?: number;
}): { abloese: number; gehalt: number } {
  const fehltMin = Math.max(0, input.kaderMin - input.kaderIst);
  const fehltOpt = Math.max(0, input.kaderOpt - input.kaderIst);
  if (fehltMin <= 0 && input.bisOpt && fehltOpt > 0) {
    return {
      abloese: Math.max(0, Math.min(fehltOpt * input.platzAbloese, input.cash - input.notruecklage)),
      gehalt: fehltOpt * input.platzGehalt,
    };
  }
  if (fehltMin > 0) {
    // Nur mit Mindestkader 12: die Plaetze jenseits des elften Spielers sind billige Vertragslose.
    const billigPlaetze =
      input.kaderMin >= MINDESTKADER && input.billigGehalt != null && input.billigAbloese != null
        ? Math.max(0, input.kaderMin - Math.max(input.kaderIst, PLATZ_BILLIG_AB_SPIELER))
        : 0;
    const voll = fehltMin - billigPlaetze;
    return {
      abloese: Math.max(0, Math.min(Math.max(0, input.cash), voll * input.platzAbloese + billigPlaetze * (input.billigAbloese ?? 0))),
      gehalt: voll * input.platzGehalt + billigPlaetze * (input.billigGehalt ?? 0),
    };
  }
  return { abloese: 0, gehalt: 0 };
}

export type FreigabeVorausschau = {
  /** Die Saison, fuer die geschaetzt wird (laufende + 1). */
  saisonNummer: number;
  /** Das fuer die Schaetzung angenommene Vertrauen (Standard: das gespeicherte; null = keins, dann 100 %). */
  vertrauen: number | null;
  stufe: VorstandStufe;
  anteil: number;
  /** Rücklage-Ziel und Gehaltspuffer der naechsten Saison (C). */
  ruecklage: number;
  gehaltspuffer: number;
  /** Annahme fuer die Kasse zu Beginn des naechsten Fensters. */
  kasse: number;
  /** Was die Quote der naechsten Saison fuer Ablosen freigibt: anteil x (Kasse − Ruecklage − Gehaltspuffer). Verkaufserloese kommen im Fenster dazu. */
  ausgebbarTransfer: number;
  /** Gehaltstopf der naechsten Saison. */
  gehaltBudget: number;
};

/**
 * VORAUSSCHAU AUF DIE FREIGABE DER NAECHSTEN SAISON (Chris 22.11.: „wenn die Quoten ab Saison 2 greifen, muss die KI sich darauf
 * vorbereiten“). Dieselbe Vorstandsformel wie `berechneVorstandBudgetStand` (Stufe nach Vertrauen, Ruecklage nach Finanzwert und
 * Gehaltskosten, Gehaltspuffer), nur fuer die FOLGESAISON und ohne Ausgaben/Verkaeufe des Fensters. Fuer KI und Mensch dieselbe
 * Funktion; die Finanzseite kann daraus „voraussichtliche Freigabe naechste Saison“ zeigen (keine UI hier).
 *
 * `optionen.vertrauen`/`kasse` erlauben Was-waere-wenn (z. B. Kasse nach geplanten Verkaeufen). Rein, schreibt nichts.
 */
export function schaetzeFreigabeNaechsteSaison(
  gameState: GameState,
  teamId: string,
  optionen: { vertrauen?: number | null; kasse?: number } = {},
): FreigabeVorausschau {
  const naechste = (saisonNummer(gameState) ?? 1) + 1;
  const gespeichert = gameState.seasonState.boardConfidence?.[teamId]?.value;
  const vertrauenRoh = optionen.vertrauen !== undefined ? optionen.vertrauen : typeof gespeichert === "number" && Number.isFinite(gespeichert) ? gespeichert : null;
  const { stufe, anteil } = vertrauenRoh == null || !istVorstandBudgetfreigabeAktiv() ? { stufe: "hoch" as VorstandStufe, anteil: 1 } : stufeFuerVertrauen(vertrauenRoh, vorstandStufenFuer(gameState));
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const kasse = optionen.kasse ?? team?.cash ?? 0;
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const byId = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
  let kaderWert = 0;
  let gehaltsSumme0 = 0;
  for (const r of gameState.rosters) {
    if (r.teamId !== teamId) continue;
    const pl = byId.get(r.playerId);
    kaderWert += Math.max(0, (pl ? marktwertUeberschreibung(gameState, pl) : null) ?? pl?.marketValue ?? pl?.displayMarketValue ?? 0);
    gehaltsSumme0 += r.salary ?? 0;
  }
  const zielgehalt = projectSalaryAtPlannerTarget({ gameState, teamId, currentSalary: gehaltsSumme0 });
  // GEHALT NACH EINNAHMEN (Stempel `vorstandGehaltBasis`): Basis aus den nachhaltigen Einnahmen statt aus dem Zielgehalt.
  const basis = gehaltBasisNeuFuer(gameState, teamId, zielgehalt)?.basis ?? Math.max(erwarteterSponsorFuerPlanung(gameState, teamId), zielgehalt);
  const gehaltsQuote = anteil >= 1 ? 1 : Math.max(GEHALTS_QUOTE_UNTERGRENZE, anteil);
  const gehaltBudget = gehaltsQuote * basis;
  const erg = berechneKiRuecklage({ finances: identity?.finances, budget: Math.max(0, kasse) + kaderWert, zielgehalt, saison: naechste, faktor: notReserveRuecklageFaktorFuer(gameState) });
  const ruecklage = erg.ruecklage * (naechste === 2 ? RUECKLAGE_ERSTES_FENSTER : 1);
  // Stempel notReserve: kein eigener Gehaltspuffer mehr, die kleine Notreserve ist die ganze Sperre.
  const gehaltspuffer = notReserveAktivFuer(gameState) ? 0 : Math.max(0, KI_RUECKLAGE_GEHALTS_FAKTOR * gehaltBudget - ruecklage);
  const ausgebbarTransfer = anteil * Math.max(0, Math.max(0, kasse) - ruecklage - gehaltspuffer);
  return { saisonNummer: naechste, vertrauen: vertrauenRoh, stufe, anteil, ruecklage: r2(ruecklage), gehaltspuffer: r2(gehaltspuffer), kasse: r2(kasse), ausgebbarTransfer: r2(ausgebbarTransfer), gehaltBudget: r2(gehaltBudget) };
}

/** Was einem Klub bis Saisonende netto noch abfließt, hochgerechnet aus den gebuchten Spieltagen (Gehalt, Betrieb, Sponsor-Basis, Eintritt). Ohne Preisgelder, ohne Kredit-Eingang. */
function restAbflussBisSaisonende(gameState: GameState, teamId: string): number {
  const bisher = summeSpieltagBuchungen(gameState, teamId);
  if (bisher.anzahl <= 0) return ungebuchtesGehalt(gameState, teamId);
  const offen = Math.max(0, spieltageDerSaison(gameState) - bisher.anzahl);
  return Math.max(0, (-(bisher.cashDelta - bisher.kreditEingang) / bisher.anzahl) * offen);
}

/** Die Zahlen fuer Finanzseite, Transfermarkt und Spielerprofil. Fuer KI und Mensch dieselbe Funktion. */
/** Spieltagsnummer aus einer Spieltag-Id („season-1-matchday-10“, „matchday-10“); 0 ohne Zahl (zaehlt dann als vor dem Fenster). */
function spieltagNummerAusId(matchdayId: string | null | undefined): number {
  return spieltagNummer(matchdayId) ?? 0;
}

/**
 * FENSTER-TOPF (Stempel `vorstandFensterTopf`, 20.12.): Befund am Abbild „CF new“: 21 von 40 Teams hatten 0 C frei, weil der Draft den Topf
 * der Saison aufgebraucht hatte und der Topf nur einmal je Saison aus der Kasse zu SAISONBEGINN gerechnet wurde. Zur Saisonmitte gibt der
 * Vorstand deshalb einen frischen Topf frei: Quote x (Kasse zu Fensterbeginn - Ruecklage - Puffer) plus Verkaufserloese des Fensters.
 * Gilt nur, solange das Fenster zur Saisonmitte offen ist; danach (und vorher) rechnet alles wie bisher.
 */
export function fensterTopfAktiv(gameState: GameState): boolean {
  return vorstandFensterTopfFuer(gameState) === "neu" && istMittelFensterOffen(gameState);
}

/** Im Rechen-Merker einmal je Stand und Team (im Abschluss fragen Draft, Scouting und Merkliste dasselbe mehrfach). Ergebnis nie aendern. */
export function berechneVorstandBudgetStand(gameState: GameState, teamId: string): VorstandBudgetStand {
  return gemerktJe("vorstand-budget-stand", gameState, teamId, () => rechneVorstandBudgetStand(gameState, teamId));
}

function rechneVorstandBudgetStand(gameState: GameState, teamId: string): VorstandBudgetStand {
  const zustand = lesVorstandZustand(gameState, teamId);
  const freigabe = resolveVorstandFreigabe(gameState, teamId);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const kasseEcht = team?.cash ?? 0;
  const seasonId = gameState.season.id;
  const saisonNr = saisonNummer(gameState) ?? 1;
  const alle = zustand.alleAufEineKarte != null;

  // Kontobewegungen dieser Saison (Ledger, nichts neu gespeichert).
  // Kaeufe zaehlen mit `fee` (wie Kontoauszug und Cash-Abstimmung): der Nula-Kauf traegt `netCashImpact = -fee` und wuerde die Ausgaben senken.
  let kaeufe = 0;
  let verkaeufe = 0;
  const fensterTopf = fensterTopfAktiv(gameState);
  const fensterAb = fensterTopf ? mittelSpieltagNummer(gameState) ?? 0 : 0;
  for (const e of gameState.transferHistory ?? []) {
    if (e.seasonId !== seasonId) continue;
    // FENSTER-TOPF (20.12.): zur Saisonmitte zaehlt nur, was ab dem Mittelspieltag gebucht wurde (Draft und Saisonstart haben ihren eigenen Topf).
    if (fensterTopf && spieltagNummerAusId(e.matchdayId) < fensterAb) continue;
    if (e.transferType === "buy" && e.toTeamId === teamId) kaeufe += barBezahltBeiKauf(e) + (e.handgeld ?? 0);
    else if (e.transferType === "sell" && e.fromTeamId === teamId) verkaeufe += e.netCashImpact ?? e.fee;
  }
  // KLUBZAHLUNGEN (Klubgespräch, Leihe): gezahlt wie ein Kauf, erhalten wie ein Verkauf, gleiche Fensterregel. Gehaltsausgleich ist Gehalt; den Leih-Kauf trägt der Käufer oben.
  for (const z of gameState.seasonState?.klubZahlungen ?? []) {
    if (z.seasonId !== seasonId || z.art === "leihe_gehaltsausgleich") continue;
    if (fensterTopf && spieltagNummerAusId(z.matchdayId) < fensterAb) continue;
    if (z.vonTeamId === teamId && z.art !== "leihe_kaufoption") kaeufe += z.betrag;
    else if (z.anTeamId === teamId) verkaeufe += z.betrag;
  }
  // ABLOESE-RATEN (21.12.): bei einem Kauf mit Raten zaehlt im Topf nur die Anzahlung (oben) plus die Raten, die in DIESER Saison faellig sind. Gebuchte Raten haben die Kasse schon gesenkt
  // (wie ein Kauf), offene zaehlen als ausgegeben, ohne die Kasse zu bewegen. Eine gebuchte Rate des Verkaeufers ist ein Verkaufserloes. Im Fenster-Topf ist die Rate zur Mitte schon vor dem Fenster gebucht.
  const ratenBel = ratenBelegung(gameState, teamId);
  const ratenErloes = ratenErloeseDerSaison(gameState, teamId);
  if (!fensterTopf) {
    kaeufe += ratenBel.gebuchtDieseSaison;
    verkaeufe += ratenErloes;
  }
  const ratenDieseSaison = ratenBel.offenDieseSaison + (fensterTopf ? 0 : ratenBel.gebuchtDieseSaison);
  let gebaeude = 0;
  let gebaeudeSaison = 0;
  let gebaeudeTopfSaison = 0;
  for (const ev of gameState.seasonState?.facilityEvents ?? []) {
    if (ev.seasonId === seasonId && ev.teamId === teamId && Number.isFinite(ev.cost)) {
      gebaeudeSaison += ev.cost;
      // GEBAEUDE_UEBERSCHUSS (21.12.): Bauten aus dem Ueberschuss haben die Kasse gesenkt (sie gehoeren in die Anfangskasse zurueck), zahlen aber nicht aus dem Investitionstopf und
      // verbrauchen keine Baufreigabe.
      if (!ev.ausUeberschuss) gebaeudeTopfSaison += ev.cost;
    }
  }
  // Gebaeude-Ereignisse tragen keinen Spieltag: im Fensterbetrieb zaehlen sie nicht in den Topf, sie haben die Kasse schon gesenkt.
  if (!fensterTopf) gebaeude = gebaeudeSaison;
  const gebaeudeImTopf = fensterTopf ? 0 : gebaeudeTopfSaison;
  // FINANZEN JE SPIELTAG (22.11.): Gehalt, Sponsor-Basis und Gebaeude-Betrieb laufen je Spieltag ueber die Kasse. Sie sind
  // keine Transfer-Ausgabe und duerfen die Freigabe der Saison nicht Spieltag fuer Spieltag schrumpfen: die Quote rechnet
  // weiter auf die Kasse VOR diesen Buchungen, die harte Grenze `min(cash, ...)` unten schuetzt die echte Kasse.
  const jeSpieltagGebucht = spieltagBuchungenNochOffen(gameState, teamId) ? summeSpieltagBuchungen(gameState, teamId).cashDelta : 0;
  // KREDITGELD (01.01.): der noch freie Teil neuer Kredite ist ein eigener Posten. Alles hier unten rechnet OHNE ihn (`cash`, Anfangskasse, Topf, Gehalt);
  // er kommt erst am Ende zu 100 % auf die freien Betraege. Was aus ihm bezahlt wurde, belastet den normalen Topf nicht.
  const kreditGeld = kreditGeldStand(gameState, teamId, kaeufe + ratenBelegung(gameState, teamId).offenDieseSaison + gebaeudeImTopf);
  const cash = kasseEcht - kreditGeld.offen;
  const anfangskasse = cash + kaeufe + gebaeude - kreditGeld.verbrauchtImTopf - verkaeufe - jeSpieltagGebucht;
  // BAUFREIGABE (13.12., Kassensturz): Gebaeude und Arena zahlen zuerst aus der Baufreigabe, erst danach aus dem Investitionstopf. Nur was NACH der ersten
  // Freigabe gebaut wurde, zahlt aus ihr (`gebaeudeBisher`): so frisst die Freigabe nie rueckwirkend einen frueheren Bau und gibt dem Topf nichts zurueck.
  // Die Notbremse (`OLY_VORSTAND_BAUFREIGABE=aus-sofort`) blendet sie sofort aus.
  const bauZustand = vorstandBaufreigabeNotbremse() ? undefined : zustand.baufreigabe;
  const bauGesamt = Math.max(0, bauZustand?.summe ?? 0);
  const bauSeit = Math.max(0, gebaeudeTopfSaison - (bauZustand?.gebaeudeBisher ?? gebaeudeTopfSaison));
  // KREDITGELD zahlt zuerst: ein Bau aus dem Kredit verbraucht keine Baufreigabe.
  const bauAusKredit = Math.min(bauSeit, kreditGeld.verbrauchtImTopf);
  const bauVerbaut = Math.min(bauGesamt, bauSeit - bauAusKredit);
  const bauOffen = Math.max(0, bauGesamt - bauVerbaut);
  // Ohne Fenster-Topf ist `gebaeudeImTopf >= bauVerbaut`, die Klammer aendert dann nichts.
  const ausgegebenTransfer = Math.max(0, kaeufe + ratenBel.offenDieseSaison + Math.max(0, gebaeudeImTopf - bauVerbaut) - kreditGeld.verbrauchtImTopf);

  // Gehaltstopf: Basis = max(erwarteter Sponsor, Zielgehalt bei Soll-Kader) = „tragbares Gehalt“.
  const gehaltsSumme0 = gameState.rosters.filter((r) => r.teamId === teamId).reduce((x, r) => x + (r.salary ?? 0), 0);
  // Praemien (Office 21.11) zahlen aus dem Gehaltstopf und zaehlen deshalb als ausgegeben.
  const praemienPlan = gameState.seasonState?.vorstandPraemien?.[teamId];
  const praemienGebucht = praemienPlan && praemienPlan.seasonId === seasonId ? (praemienPlan.siegGebucht ?? 0) + (praemienPlan.treueGebucht ?? 0) : 0;
  const gehaltsSumme = gehaltsSumme0 + praemienGebucht;
  // FESTES DRAFT-BUDGET: beim Menschen im Startdraft rechnet das Zielgehalt wie vor dem ersten Pick (leerer Kader), nicht aus den eigenen Picks.
  const draftFest = menschImStartdraft(gameState, teamId);
  const zielgehalt = projectSalaryAtPlannerTarget({ gameState, teamId, currentSalary: draftFest ? 0 : gehaltsSumme0, rosterCount: draftFest ? 0 : undefined });
  const sponsor = erwarteterSponsorFuerPlanung(gameState, teamId);
  const tvAnteil = topfPlanungTvAnteil(gameState, teamId);
  // GEHALT NACH EINNAHMEN (Stempel `vorstandGehaltBasis`, 21.12.): Basis aus den FESTEN Einnahmen (Ligageld, Sponsor-Garantie; Fans/Marketing sind Puffer); ohne Stempel die alte Rechnung max(Sponsor, Zielgehalt).
  const basisNeu = gehaltBasisNeuFuer(gameState, teamId, zielgehalt);
  const basis = basisNeu?.basis ?? Math.max(sponsor, zielgehalt);
  // DYNAMISCHE GEHALTSQUOTE (21.12.): ab Saison 2 und mit der Marke im Spielstand ersetzt die zum Saisonstart eingefrorene Quote (75 bis 150 Punkte) die Vertrauensstufe. Die Hebel des
  // Budget-Gespraechs (Schritte, Bescheiden, Anheben) verschieben sie um denselben Abstand, den sie auf der Vertrauensstufe verschieben, bleiben aber unter der Boost-Grenze.
  const dyn = alle || !basisNeu ? null : vorstandQuoteFuer(gameState, teamId);
  // GEHALT_PUFFER (Stempel `gehaltPuffer`, 22.12., nur KI-Klubs ab Saison 2): Gehalt ueber den festen Einnahmen kommt aus dem Puffer, ohne festen Anteil und ohne Doppel-Grenze.
  // KI_GELD_NUTZEN (Chris 22.12.: „man darf doch den puffer beim draft anruehren?“): im Startdraft gilt fuer echte KI-Klubs dieselbe Puffer-Rechnung wie ab Saison 2.
  // Mensch und KI gleich (Chris 22.12.): keine harte Gehaltssperre im Draft, die Grenze ist die Kasse bis Saisonende.
  const draftPuffer = !alle && basisNeu != null && imStartdraftLaufend(gameState) && kiGeldNutzenAktivFuer(gameState);
  const pufferRegel = draftPuffer || (!alle && basisNeu != null && saisonNr >= 2 && gehaltPufferTeam(gameState, teamId));
  const hebelVerschiebung = dyn && freigabe.grund === "vertrauen" && freigabe.vertrauen != null ? freigabe.anteil - stufeFuerVertrauen(freigabe.vertrauen, vorstandStufenFuer(gameState)).anteil : 0;
  // GEHALT_PUFFER (Chris 22.12.: „Das Budget gilt immer fuers aktuelle Jahr“): mit diesem Stempel entfaellt die Laufzeit-Pruefung von `kaufHaltbar` fuer alle Klubs.
  // KAUF HALTBAR (Stempel `kaufHaltbar`, 21.12.): Gehalt ueber den festen Einnahmen bleibt moeglich (Polster-Bonus der Quote, kein harter 110-%-Deckel), muss aber ueber die Vertragslaufzeit aus
  // dem Polster gedeckt sein (`gehaltPolsterBedarf`, geprueft in `pruefeKaufGegenRahmen` und im Planer). Ohne Stempel (alte Spiele, Rueckweg) wie bisher.
  const haltbar = basisNeu != null && kaufHaltbarAktivFuer(gameState) && !gehaltPufferAktivFuer(gameState);
  // Mit der Puffer-Regel zaehlt nur die Grundquote (75 bis 110): der Polster-Bonus entfaellt, das Polster wirkt unten ueber den Puffer.
  const dynPunkte = !dyn ? null : pufferRegel
    ? Math.min(Math.max(QUOTE_MIN, (dyn.grund ?? dyn.punkte) + 100 * hebelVerschiebung), QUOTE_OHNE_BOOST)
    : Math.min(Math.max(QUOTE_MIN, dyn.punkte + 100 * hebelVerschiebung), Math.max(QUOTE_OHNE_BOOST, dyn.boostMax, dyn.punkte, QUOTE_MIN), quoteObergrenzeFuer(dyn.grund ?? dyn.punkte));
  const gehaltsQuote = dynPunkte != null ? dynPunkte / 100 : alle || freigabe.anteil >= 1 ? 1 : Math.max(GEHALTS_QUOTE_UNTERGRENZE, freigabe.anteil);
  // Ueber 100 % rechnet die Quote auf die festen Einnahmen selbst (nicht auf die Basis mit der Zielgehalt-Toleranz), damit sich 10 % Toleranz und 50 % Boost nie multiplizieren.
  const gehaltBudget0 = dynPunkte != null && gehaltsQuote > 1 ? Math.max(basis, gehaltsQuote * basisNeu!.einnahmen) : gehaltsQuote * basis;

  // Ruecklage-Ziel nach Finanzwert (ab Saison 2 voll, Konzept 1) und Gehaltspuffer.
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  let kaderWert = 0;
  if (saisonNr >= 2) {
    const byId = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
    for (const r of gameState.rosters) {
      if (r.teamId !== teamId) continue;
      const pl = byId.get(r.playerId);
      kaderWert += Math.max(0, (pl ? marktwertUeberschreibung(gameState, pl) : null) ?? pl?.marketValue ?? pl?.displayMarketValue ?? 0);
    }
  }
  const ruecklageErg = berechneKiRuecklage({
    finances: identity?.finances,
    budget: Math.max(0, anfangskasse) + kaderWert,
    zielgehalt,
    saison: saisonNr,
    faktor: notReserveRuecklageFaktorFuer(gameState),
  });
  const gedeckelt = istVorstandBudgetfreigabeAktiv() && (saisonNr >= 2 || toepfeAbSaison1(gameState));
  // Erstes Fenster (Saison 2): nur die halbe Ruecklage. In Saison 1 hat niemand eine gehalten (halbe Draft-Ruecklage, Chris 18.11.),
  // die volle Ruecklage im Topf wuerde den Kauf im ersten Fenster hart abwuergen (Messung 18.11.: Kaderstaerke -6 %).
  // Seit 23.11. (Budget-Gespraech) steckt die halbe Ruecklage auch in Saison 1 IM Topf (kein eigener KI-Puffer mehr), Rücklage
  // UND Gehaltspuffer zur Haelfte; „Ruecklage voll halten“ (Zusage im Gespraech) hebt beides auf voll.
  const ruecklageVoll = zustand.ruecklageVoll === true;
  const hebelWirkt = !budgetHebelNotbremse();
  // BUDGET-HEBEL: Eisern/Vorsichtig halten mehr als die Regel (Anteil der VOLLEN Ruecklage; Normal bleibt die Regel von heute).
  const hebelRuecklage = hebelWirkt ? ruecklageAnteilVoll(zustand.ruecklageStufe, saisonNr) : null;
  const uebergang = hebelRuecklage != null ? hebelRuecklage : saisonNr <= 2 && !ruecklageVoll ? RUECKLAGE_ERSTES_FENSTER : 1;
  // KI_GELD_NUTZEN (Stempel `kiGeldNutzen`): bei KI-Klubs bestimmt der GM-Charakter die Ruecklage, nicht Budget oder Gehalt.
  const gmRuecklage = kiGeldRuecklage(gameState, teamId);
  const ruecklageZiel = gedeckelt ? gmRuecklage ?? ruecklageErg.ruecklage * uebergang : 0;
  const s1Faktor = hebelRuecklage != null ? Math.max(saisonNr <= 1 ? 0.5 : 1, hebelRuecklage) : saisonNr <= 1 && !ruecklageVoll ? 0.5 : 1;
  // Stempel notReserve: kein eigener Gehaltspuffer, die kleine Notreserve ist die ganze Sperre.
  const gehaltspuffer = gedeckelt && !notReserveAktivFuer(gameState) ? Math.max(0, KI_RUECKLAGE_GEHALTS_FAKTOR * s1Faktor * gehaltBudget0 - ruecklageZiel) : 0;

  // Transfertopf.
  // VORSTAND_REGLER (Chris 21.12.): im laufenden Startdraft gibt der Vorstand 100 % frei, sonst waere das Rücklage-Ziel UND die Quote abgezogen (doppelt gekuerzt). Nur der Transfertopf;
  // der Gehaltstopf (`gehaltsQuote`, oben) rechnet weiter mit der Vertrauensstufe. Danach gilt die Quote wie bisher.
  const draftVoll = gedeckelt && !alle && imStartdraftLaufend(gameState) && vorstandReglerAktivFuer(gameState) && freigabe.anteil < 1 - 1e-9;
  const q0 = draftVoll ? 1 : freigabe.anteil;
  const anzapfenMax = ruecklageZiel * ANZAPFEN_MAX_ANTEIL;
  const angezapft = alle ? 0 : Math.min(Math.max(0, zustand.ruecklageAngezapft), anzapfenMax);
  // EIN TOPF (Chris 21.12., Paket-Regel): das Polster traegt Ablöse UND Mehrgehalt, jeder Coin nur einmal. Die Gehaltsreserve (Polster-Bonus der Quote, in C) wird ZUERST abgezogen,
  // der Transfertopf rechnet mit dem Rest. Das Gehalt selbst muss zusaetzlich in den Gehaltsrahmen passen (`gehalt.frei`). Kauf, Auffuellen, Vormerken und Verlaengern lesen alle dieses `kaufRahmen`.
  const gehaltReserve = gedeckelt && !alle && dyn && basisNeu && !pufferRegel ? Math.max(0, ((dyn.boost ?? 0) / 100) * basisNeu.einnahmen) : 0;
  const verfuegbar = alle ? Math.max(0, anfangskasse) : Math.max(0, anfangskasse - ruecklageZiel - gehaltspuffer - gehaltReserve);
  // Gemeinsames Transferfenster (Chris 18.11.): Verkaufserloese aus dem Fenster sind zu 100 % frei, die Quote gilt nur fuer die Kasse zu Fensterbeginn.
  // BUDGET-HEBEL: bei 110 % ist der Vorgriff ein Zehntel mehr aus der Ruecklage; die Kasse bleibt immer ueber 5 % (derselbe Boden wie „Alles“).
  const vorgriffBoden = Math.max(0, anfangskasse) * (1 - ALLES_PUFFER_ANTEIL);
  const gesamtBei = (q: number, verk: number) =>
    (q > 1 + 1e-9 ? Math.min(q * (verfuegbar + angezapft), Math.max(verfuegbar + angezapft, vorgriffBoden)) : q * (verfuegbar + angezapft)) + verkaufserloeseFreiAnteil(q, gameState) * verk;

  // Lockerung nach Verkaeufen (Konzept 4): einbehaltener Anteil (1 - q) x Verkaufserloes >= X -> eine Stufe mehr.
  const puffer = q0 < 1 ? (LOCKERUNG_PUFFER_ANTEIL[q0] ?? 0) * basis : 0;
  const einbehalten = (1 - verkaufserloeseFreiAnteil(q0, gameState)) * verkaeufe;
  const schwelle = q0 < 1 && puffer > 0 && verkaufserloeseFreiAnteil(q0, gameState) < 1 ? puffer / (1 - q0) : 0;
  const rosterCount = gameState.rosters.filter((r) => r.teamId === teamId).length;
  const pflichtkredit = (gameState.seasonState?.loans ?? []).some(
    (l) => l.borrowerTeamId === teamId && l.status === "active" && l.originatedSeasonId === seasonId,
  );
  let lockerungSperre: string | null = null;
  if (!gedeckelt) lockerungSperre = "Saison 1: alles ist freigegeben.";
  else if (alle) lockerungSperre = "„Alles auf eine Karte“ ist aktiv.";
  else if ((zustand.stufenAnhebung ?? 0) > 0) lockerungSperre = "Die Freigabe wurde im Gespräch angehoben: eine Lockerung durch Verkäufe stapelt sich nicht darauf (es gilt die höhere der beiden).";
  else if (q0 >= 1) lockerungSperre = "Schon voll freigegeben.";
  else if (verkaufserloeseFreiAnteil(q0, gameState) >= 1) lockerungSperre = "Im gemeinsamen Fenster sind Verkaufserlöse zu 100 % frei.";
  else if (kasseEcht < 0) lockerungSperre = "Keine Lockerung bei Kasse im Minus.";
  else if (pflichtkredit) lockerungSperre = "Keine Lockerung mit laufendem Kredit dieses Fensters.";
  else if (rosterCount < pflichtKaderFuer(gameState)) lockerungSperre = "Der Kader muss über dem Minimum bleiben.";
  const q1 = naechsteQuote(q0);
  const lockerungAktiv = lockerungSperre == null && schwelle > 0 && einbehalten + 1e-9 >= puffer;
  const verkaeufeFuerMehr = lockerungAktiv ? verkaeufe : Math.max(verkaeufe, schwelle);
  const mehrRoh = gesamtBei(q1, verkaeufeFuerMehr) - gesamtBei(q0, verkaeufeFuerMehr);
  const mehrFrei = lockerungSperre == null ? Math.max(0, Math.min(mehrRoh, verkaeufeFuerMehr)) : 0;
  const boden = ruecklageZiel + gehaltspuffer + puffer;
  const wirksamerAnteil = alle ? 1 : lockerungAktiv ? q1 : q0;

  let transferGesamt: number;
  if (!gedeckelt) transferGesamt = Math.max(0, anfangskasse + verkaeufe);
  // „Alles“ ist eine Freigabe von 100 %: mit `erloesNachFreigabe` sind dann auch die Erlöse voll frei, der Puffer bleibt nur auf der Kasse.
  else if (alle && erloesFolgtFreigabe(gameState)) transferGesamt = Math.max(0, Math.max(0, anfangskasse) * (1 - ALLES_PUFFER_ANTEIL) + verkaeufe);
  else if (alle) transferGesamt = Math.max(0, (Math.max(0, anfangskasse) + verkaeufe) * (1 - ALLES_PUFFER_ANTEIL));
  else transferGesamt = gesamtBei(q0, verkaeufe) + (lockerungAktiv ? mehrFrei : 0);

  // Umschichten (Konzept 3): 1 C Transfer <-> 1 C Jahresgehalt, begrenzt am Gehaltstopf. VORSTAND_REGLER (21.12.): 2 C Transfer = 1 C Jahresgehalt; die Grenze (in Transfer-C wie bisher)
  // ergibt sich daraus, im Gehalt ist sie halb so gross. `zustand.umschichtung` bleibt in C Jahresgehalt.
  const verhaeltnis = gedeckelt && vorstandReglerAktivFuer(gameState) ? UMSCHICHT_VERHAELTNIS_NEU : 1;
  const grenzeAnteil = alle ? UMSCHICHT_GRENZE_ANTEIL[1]! : (UMSCHICHT_GRENZE_ANTEIL[q0] ?? 0.25);
  // STARTDRAFT MIT EINER KASSE (01.01.): der Transfertopf ist dort die Kasse (`transferFreiFuer`), Umschichten gaebe nie einen Coin frei und kostete nur Gehaltsbudget. Also gesperrt.
  const umschichtGesperrt = gedeckelt && draftPuffer ? UMSCHICHT_IM_STARTDRAFT_GRUND : null;
  const grenze = gedeckelt && !umschichtGesperrt ? grenzeAnteil * gehaltBudget0 : 0;
  const haelfteSicherheit = 0.5 * (ruecklageZiel + gehaltspuffer);
  const maxHinZuGehalt = grenze / verhaeltnis;
  const maxHinZuTransfer = Math.min(grenze, haelfteSicherheit) / verhaeltnis;
  const umschicht = gedeckelt ? Math.max(-maxHinZuTransfer, Math.min(maxHinZuGehalt, zustand.umschichtung)) : 0;
  transferGesamt -= umschicht * verhaeltnis;

  const saisonKreditReserve = (gameState.seasonState?.loans ?? [])
    .filter((l) => l.borrowerTeamId === teamId && l.zweck === "saison" && l.originatedSeasonId === seasonId && l.status === "active")
    .reduce((summe, l) => summe + l.principalOutstanding, 0);
  // KLUB_PLAN (27.12., nur neue Spiele): in der Preseason gibt der Vorstand einem KI-Klub wie im Startdraft die Kasse über der kleinen Plan-Reserve frei.
  // Sonst steht der Topf bei den meisten auf 0, und in der Preseason kauft niemand.
  // Mit `kiFensterPlan` (28.12.) endet diese Zusatzfreigabe am Sicherheitsboden; der normale Topf bleibt wie an den Spieltagen.
  const preseasonReserve =
    gedeckelt && saisonNr > 1 && klubPlanRegelAktivFuer(gameState) && getTeamControlSettings(gameState, teamId)?.controlMode === "ai" && kalenderFuer(gameState)?.aktuell.art === "preseason"
      ? Math.max(klubPlanReserveFuer(gameState, teamId), kiFensterPlanAktivFuer(gameState) ? ruecklageZiel + gehaltspuffer : 0)
      : null;
  // KLUB_PLAN, Wintermarkt (Koordinator 27.12.): im Fenster zur Saisonmitte rechnet der Vorstand bei KI-Klubs nur mit der kleinen Plan-Reserve (je nach Manager verschieden).
  // Vorher abgezogen: was bis Saisonende laut den bisherigen Spieltagen noch abfließt, offene Raten und der Saison-Kredit. So bringt ein Winterkauf keinen Klub ins Minus.
  const winterKi = gedeckelt && klubPlanRegelAktivFuer(gameState) && getTeamControlSettings(gameState, teamId)?.controlMode === "ai" && istMittelFensterOffen(gameState);
  // Was nach Restgehältern (und allem, was sonst bis Saisonende abfließt), Raten und Saison-Kredit von der Kasse bleibt.
  const winterDeckung = winterKi ? cash - restAbflussBisSaisonende(gameState, teamId) - ratenBel.offenDieseSaison - saisonKreditReserve : 0;
  const winterSpielraum = winterKi
    ? Math.max(0, winterDeckung - klubPlanReserveFuer(gameState, teamId, undefined, kiFensterPlanAktivFuer(gameState) && klubPlanBedarfDringend(gameState, teamId)))
    : null;
  const winterAnteil = winterSpielraum != null ? Math.min(winterSpielraum, Math.min(1, q0) * (winterSpielraum + ausgegebenTransfer) - ausgegebenTransfer) : 0;
  const transferFreiFuer = (gesamt: number): number => {
    // KI_GELD_NUTZEN (Chris 22.12.: „für den Draft ist alles freigegeben, bis auf den Sicherheitsanteil“): kein Ablöse-Topf im Startdraft, nur die Kasse über dem Sicherheitsanteil.
    if (draftPuffer && gedeckelt) return Math.max(0, cash - (gmRuecklage ?? ruecklageErg.ruecklage) - saisonKreditReserve);
    let frei = Math.max(0, Math.min(cash, gesamt - ausgegebenTransfer));
    if (preseasonReserve != null) return Math.max(frei, cash - preseasonReserve - saisonKreditReserve);
    // Winter (Koordinator 28.12.): wer die Restgehälter nicht decken kann, kauft nicht für mehr ein, als er einnimmt. Gilt auch für den normalen Topf;
    // Käufe zum Pflichtkader laufen über die Kaderpflicht-Freigabe und bleiben erlaubt.
    if (winterSpielraum != null) return Math.min(Math.max(Math.min(frei, cash - saisonKreditReserve), winterAnteil), Math.max(0, winterDeckung, verkaeufe - ausgegebenTransfer));
    if (gedeckelt && lockerungAktiv && !alle) frei = Math.min(frei, Math.max(0, cash - boden));
    if (gedeckelt && (alle || q0 > 1 + 1e-9)) {
      // Mit `erloesNachFreigabe` mindert dieser Boden die Verkaufserlöse nicht: bei 100 % und mehr sind sie voll frei.
      const pufferAuf = Math.max(0, anfangskasse) + (erloesFolgtFreigabe(gameState) ? 0 : verkaeufe);
      frei = Math.min(frei, Math.max(0, cash - ALLES_PUFFER_ANTEIL * pufferAuf));
    }
    // SAISON_KREDIT (22.12.): das fuer Gehaelter geliehene Geld dieser Saison ist nicht fuer Abloesen oder Gebaeude da.
    if (saisonKreditReserve > 0) frei = Math.min(frei, Math.max(0, cash - saisonKreditReserve));
    return frei;
  };
  let transferFrei = transferFreiFuer(transferGesamt);
  // Stand VOR dem Umschichten: Basis fuer den Kaderpflicht-Boden (sonst frisst der Zuschlag die Umschichtung wieder auf).
  let transferFreiVorUmschicht = transferFreiFuer(transferGesamt + umschicht * verhaeltnis);
  // GEHALT_PUFFER (nur KI-Klubs): was die laufenden Vertraege in DIESER Saison ueber den festen Einnahmen kosten, ist im Puffer schon vergeben (jeder Coin nur einmal). Der Kaderpflicht-Boden unten bleibt davon unberuehrt.
  const pufferAktiv = pufferRegel && gedeckelt;
  // Im Draft zaehlen als „sicher“ die echten festen Einnahmen (nicht die um das Draft-Geld erhoehten) plus vorsichtig Marketing und Tickets (Koordinator 22.12.): alles darueber muss die Kasse tragen.
  // Offensive KI-Klubs planen im Draft auf die Kasse am Saisonende: alle planbaren Einnahmen zählen, liegen bleibt das Ende-Ziel.
  const draftEinnahmen = () =>
    kiGeldOffensiv(gameState, teamId) && gmRuecklage != null
      ? planbareEinnahmenFuer(gameState, teamId) + KI_OFFENSIV_MEHR_EINNAHMEN - (KI_OFFENSIV_ENDE_ZIEL - gmRuecklage)
      : festeEinnahmenFuer(gameState, teamId) + vorsichtigeNebenEinnahmenFuer(gameState, teamId);
  const pufferBasis = pufferAktiv ? (draftPuffer ? draftEinnahmen() : Math.min(gehaltBudget0, basisNeu!.einnahmen)) : 0;
  const pufferGebunden = pufferAktiv ? Math.max(0, gehaltsSumme - pufferBasis) : 0;
  const pufferRoh = transferFrei;
  // Kreditraten und Gebaeudeunterhalt DIESER Saison (gebucht plus offen): beides laeuft ueber die Kasse je Spieltag und steckt nicht im Topf. Nur Kaeufe mit Abloese ziehen es ab (`abloeseGrenze`),
  // Verlaengerungen und Vertragslose nie.
  const pufferFixkosten = pufferAktiv ? r2(kreditRatenDerSaison(gameState, teamId) + berechneGebaeudeSaisonbetraege(gameState, teamId).upkeep) : 0;
  if (pufferAktiv) {
    // MARKTRUNDEN (K4): im Winter-Anteil sind die Gehälter bis Saisonende schon abgezogen, der Gehalts-Puffer zöge sie ein zweites Mal ab.
    // Er mindert deshalb nur den normalen Topf, nie unter den Winter-Anteil.
    const boden = winterSpielraum != null && kiFensterPlanAktivFuer(gameState) ? Math.max(0, winterAnteil) : 0;
    transferFrei = Math.max(boden, transferFrei - pufferGebunden);
    transferFreiVorUmschicht = Math.max(boden, transferFreiVorUmschicht - pufferGebunden);
  }
  // SOMMER_GELD (27.12., `sommer-geld-lesen.ts`): nach der Saisonabrechnung gilt statt des Saison-Topfs der Sommer-Topf, ohne Rücklage, Puffer und
  // Umschichtung. Gegen ihn zählt, was SEIT dem Anlegen ausgegeben wurde; von neuen Verkäufen kommt der freigegebene Anteil dazu.
  const sommer = sommerGeldTopfVon(gameState, teamId);
  const ausgegebenImTopf = sommer ? Math.max(0, ausgegebenTransfer - sommer.ausgegebenStart) : ausgegebenTransfer;
  if (sommer) {
    transferGesamt = sommer.betrag + verkaufserloeseFreiAnteil(sommer.satz, gameState) * Math.max(0, verkaeufe - sommer.verkaeufeStart);
    transferFrei = Math.max(0, Math.min(cash - saisonKreditReserve, transferGesamt - ausgegebenImTopf));
    transferFreiVorUmschicht = transferFrei;
  }
  let gesperrt = Math.max(0, cash - transferFrei);
  const prozent = Math.round(wirksamerAnteil * 100);
  const grund = sommer
    ? `Sommergeld: Ergebnis der Abrechnung ${zahlText(sommer.grundlage)} C, der Vorstand gibt ${Math.round(sommer.satz * 100)} % frei${sommer.rest > 0 ? `, dazu ${zahlText(sommer.rest)} C unverbrauchtes Budget` : ""}. Ohne Puffer, ohne Abzug.`
    : !gedeckelt
    ? freigabe.grund === "abgeschaltet"
      ? "Budgetfreigabe ist abgeschaltet: das gesamte Budget ist frei."
      : "Saison 1: der Vorstand gibt das gesamte Budget frei."
    : alle
      ? `Alles auf eine Karte: bis auf ${Math.round(ALLES_PUFFER_ANTEIL * 100)} % Puffer darf alles ausgegeben werden.`
      : draftVoll
        ? "Draft: der Vorstand gibt 100 % frei (nach dem Rücklage-Ziel wird nicht noch einmal gekürzt)."
      : freigabe.grund === "vertrauen"
        ? `Vorstandsvertrauen ${freigabe.vertrauen!.toFixed(1).replace(".", ",")} (Stufe: ${VORSTAND_STUFE_NAME[freigabe.stufe]}): ${prozent} % des Budgets sind zum Ausgeben freigegeben, der Rest bleibt als Puffer auf dem Konto.`
        : "Kein Vertrauenswert vorhanden: der Vorstand gibt das gesamte Budget frei.";

  // Gehaltstopf.
  // Sonderbudget aus dem Gespraech (einmalig, aus dem Vorbehalt): hoechstens das, was ueber der Quote gesperrt blieb.
  const sonderGehalt = gedeckelt ? Math.max(0, Math.min(zustand.sonderGehalt ?? 0, Math.max(0, basis - gehaltBudget0))) : 0;
  // BUDGET-HEBEL, Gehaltsrahmen: Stars/Grosszuegig heben, Sparkurs senkt den Gehaltstopf des Vorschlags (nie unter 75 % der Basis). Freiwillige
  // Zusage des Managers fuer die Saison, kein Deckel: ohne sie gilt der Rahmen des Vorstands.
  const rahmenStufe = hebelWirkt ? zustand.gehaltsRahmen ?? null : null;
  const rahmenAnteil = rahmenStufe ? GEHALTSRAHMEN_ANTEIL[rahmenStufe] : 0;
  const gehaltAufschlag = !gedeckelt || rahmenAnteil === 0
    ? 0
    : rahmenAnteil > 0
      ? rahmenAnteil * (basisNeu ? basisNeu.einnahmen : gehaltBudget0)
      : -Math.max(0, Math.min(-rahmenAnteil * basis, gehaltBudget0 - GEHALTS_QUOTE_UNTERGRENZE * basis));
  const gehaltGesamt0 = gedeckelt ? gehaltBudget0 + umschicht + sonderGehalt + gehaltAufschlag : Math.max(basis, gehaltsSumme);
  // Harte Sperre auf die kalkulierten Einnahmen (Chris 21.12.: 80 Einnahmen, Rahmen 110 % -> hoechstens 88). Greift nur auf die Zusaetze; die Quote selbst liegt darunter.
  // Bei dynamischer Quote reicht die Sperre bis zur Quote selbst (110 % oder mehr, nie ueber dem Doppelten der Grundquote): die Rahmen-Zusaetze koennen den Boost nicht ueberbieten.
  const sperre = basisNeu ? (dynPunkte != null ? Math.max(basisNeu.sperre, (dynPunkte / 100) * basisNeu.einnahmen) : basisNeu.sperre) : 0;
  // DRAFT_GEHALT_BODEN (22.12.): in Saison 1 nach dem Draft ist das Budget mindestens so hoch wie die Gehaelter direkt nach dem Draft plus den Zuschlag fuer fehlende Plaetze.
  // Fester Betrag aus dem Draft-Ende: wer verkauft, darf das Gehalt neu vergeben; das Draft-Geld, mit dem der Kader gekauft wurde, sperrt niemanden.
  const draftBoden = gedeckelt ? draftGehaltBodenVon(gameState, teamId) : null;
  // Was beim Draft-Ende schon umgeschichtet war, steckt in den Gehaeltern; nur spaetere Verschiebungen wirken obendrauf.
  const draftBodenSumme = draftBoden ? draftBoden.gehalt + draftBoden.spielraum - draftBoden.umschichtung : 0;
  // GEHALT_PUFFER: ueber den laufenden Vertraegen (bzw. dem Grundrahmen) darf so viel dazukommen, wie der freie Puffer traegt; Abloese und Mehrgehalt zusammen prueft der Kauf (`gehaltPolsterBedarf`).
  const gehaltGesamtRegel = pufferAktiv
    ? Math.max(gehaltGesamt0, gehaltsSumme) + transferFrei
    : gedeckelt && basisNeu ? Math.min(gehaltGesamt0, Math.max(sperre, gehaltBudget0)) : gehaltGesamt0;
  const draftBodenWirkt = draftBoden != null && draftBodenSumme + umschicht > gehaltGesamtRegel + 0.004;
  const gehaltGesamt = draftBodenWirkt ? draftBodenSumme + umschicht : gehaltGesamtRegel;
  let gehaltFrei = Math.max(0, gehaltGesamt - gehaltsSumme);
  let gehaltFreiVorUmschicht = Math.max(0, gehaltGesamt - umschicht - gehaltsSumme);
  // GELD_REST (24.12.): mit der Geldregel sind es alle erwarteten Einnahmen, sonst die festen.
  const einnahmenName = geldRestStandVon(gameState) ? "erwarteten" : "festen";
  const einnahmenTeile = geldRestStandVon(gameState) ? "TV-Geld, Sponsor, Tickets, Marketing und Boni" : "Ligageld und Sponsor";
  const gehaltGrund = !gedeckelt
    ? "Saison 1: Gehaltsbudget voll freigegeben."
    : draftBodenWirkt
      ? draftBodenSatz(draftBoden!)
    : pufferAktiv
      ? `Gehaltsbudget nach den ${einnahmenName} Einnahmen (${zahlText(basisNeu!.einnahmen)} C): bis ${zahlText(pufferBasis)} C aus den Einnahmen, alles darüber in dieser Saison aus dem Puffer über der Rücklage (keine feste Grenze); ${zahlText(pufferGebunden)} C davon sind für laufende Verträge schon verplant.`
    : basisNeu && dynPunkte != null
      ? `Gehaltsbudget nach den ${einnahmenName} Einnahmen (${einnahmenTeile}, ${zahlText(basisNeu.einnahmen)} C): Quote ${Math.round(dynPunkte)} % (${dyn!.zeilen.filter((z) => Math.abs(z.punkte) >= 0.5).map((z) => `${z.text} ${z.punkte > 0 ? "+" : "−"}${Math.abs(Math.round(z.punkte))}`).join(", ") || "alle Bausteine neutral"})${(dyn!.boost ?? 0) > 0 ? `; darin ${Math.round(dyn!.boost ?? 0)} Punkte Polster-Bonus (${zahlText(gehaltReserve)} C vom Polster über der Rücklage sind dafür zurückgelegt und fehlen im Transfertopf)` : ""}; nie mehr als ${zahlText(sperre)} C.`
    : basisNeu
      ? `Gehaltsbudget nach den festen Einnahmen (Ligageld und Sponsor, ${zahlText(basisNeu.einnahmen)} C): ${Math.round((basis / basisNeu.einnahmen) * 100)} % davon als Basis${gehaltsQuote < 1 ? `, davon ${Math.round(gehaltsQuote * 100)} % freigegeben` : ""}; nie mehr als ${zahlText(basisNeu.sperre)} C.`
    : gehaltsQuote >= 1
      ? "Gehaltsbudget voll freigegeben."
      : `Gehaltsbudget auf ${Math.round(gehaltsQuote * 100)} % gekürzt (nie unter 75 %); frei werdendes Gehalt aus Verkäufen kommt zu 100 % zurueck.`;

  // Kaderpflicht-Freigabe (Chris 18.11.): Geld da, aber nicht freigegeben, waehrend das Team das Minimum nicht erreicht oder sich dem Opt
  // nicht naehern kann, ist ein Notfall: der Rahmen ist dann nie kleiner als die Kosten dieser Plaetze (Platzpreis, Ablose UND Gehalt).
  const kaderIst = gameState.rosters.filter((r) => r.teamId === teamId).length;
  const quoteAlt = wirtschaftsRegel(gameState, "quote") === "alt";
  const pflichtKader = pflichtKaderFuer(gameState);
  const kaderMin = quoteAlt ? Math.max(pflichtKader, identity?.playerMin ?? 0) : pflichtKader;
  const kaderOpt = Math.max(kaderMin, identity?.playerOpt ?? kaderMin);
  // KADER-REGEL "plus2" (29.11., lib/resolve/kader-regel.ts, Auffuell-Regel): die Plaetze bis zum verschobenen Opt gibt der Vorstand
  // frei wie unter der alten Quote-Regel -- aus der Kasse UEBER der Notruecklage (Ruecklage nach Finanzwert bleibt geschuetzt), Gehalt
  // zum Platzpreis. Ueber Opt, fuer Gebaeude und Verlaengerungen gilt die Quote unveraendert. Ohne die Regel immer `quoteAlt`.
  const bisOpt = quoteAlt || kaderFuelltBisOpt(gameState);
  const platz = gedeckelt ? platzPreisAusMarkt(gameState) : { fee: 0, salary: 0, billigFee: 0, billigSalary: 0 };
  const zuschlagRoh = gedeckelt
    ? kaderpflichtZuschlag({ kaderIst, kaderMin, kaderOpt, platzAbloese: platz.fee, platzGehalt: platz.salary, billigAbloese: platz.billigFee, billigGehalt: platz.billigSalary, cash, notruecklage: gmRuecklage ?? ruecklageErg.ruecklage, bisOpt })
    : { abloese: 0, gehalt: 0 };
  // AUFFUELL-DECKEL (Stempel `vorstandGehaltBasis`): die Plaetze zwischen Pflichtkader und Opt tragen das Gehalt zum Platzpreis des GANZEN Marktes (Median 7,8 C), unabhaengig von den
  // Einnahmen des Klubs, und zwar ueber den Topf hinaus. Liga 2 (43 Einnahmen) kam so auf 67 Gehalt (156 %). Jetzt endet auch dieser Zuschlag an der harten Sperre (110 % der Einnahmen).
  const auffuellDeckel = gedeckelt && basisNeu ? Math.max(0, Math.max(basisNeu.sperre, draftBodenSumme) - gehaltsSumme) : Infinity;
  // Startdraft (Stempel `draftGehaltRahmen`): derselbe Deckel gilt auch unter dem Pflichtkader. Der Pflichtkader bleibt fuellbar: der Builder reserviert die billigsten Plaetze
  // und hat sein Auffangnetz (`topf_ueberzogen`), nur der QUOTENFREIE Freibetrag auf Marktmedian-Gehalt entfaellt.
  const draftRahmen = gedeckelt && basisNeu != null && draftGehaltRahmenAktivFuer(gameState) && imStartdraft(gameState);
  const zuschlag = (kaderIst >= kaderMin || draftRahmen) && zuschlagRoh.gehalt > auffuellDeckel ? { ...zuschlagRoh, gehalt: auffuellDeckel } : zuschlagRoh;
  // FESTES DRAFT-BUDGET: beide Toepfe sind die Zahl von vor dem ersten Pick, also die Basis oder (wenn groesser) die Kaderpflicht-Freigabe eines LEEREN Kaders. Die Freigabe fuer die jeweils
  // noch fehlenden Plaetze (sie wuchs mit jedem teuren Pick mit) entfaellt; unter dem Pflichtkader bleibt jeder Pick trotzdem moeglich (`pruefeKaufGegenRahmen`).
  let fest: { transfer: number; gehalt: number } | null = null;
  if (draftFest && gedeckelt) {
    const platzLeer = platzPreisAusMarkt(gameState, true);
    const leer = kaderpflichtZuschlag({ kaderIst: 0, kaderMin, kaderOpt, platzAbloese: platzLeer.fee, platzGehalt: platzLeer.salary, billigAbloese: platzLeer.billigFee, billigGehalt: platzLeer.billigSalary, cash: anfangskasse, notruecklage: gmRuecklage ?? ruecklageErg.ruecklage, bisOpt });
    fest = {
      transfer: Math.max(transferGesamt + umschicht, leer.abloese) - umschicht,
      gehalt: Math.max(gehaltGesamt - umschicht, draftRahmen ? Math.min(leer.gehalt, basisNeu!.sperre) : leer.gehalt) + umschicht,
    };
    transferFrei = transferFreiFuer(fest.transfer);
    gehaltFrei = Math.max(0, fest.gehalt - gehaltsSumme);
    gehaltFreiVorUmschicht = Math.max(0, fest.gehalt - umschicht - gehaltsSumme);
  }
  // Boden auf dem Stand VOR dem Umschichten: die Umschichtung kommt oben drauf bzw. geht ab (1 C Transfer = 1 C Jahresgehalt).
  const basisFreiAbloese = fest ? transferFreiFuer(fest.transfer + umschicht) : transferFreiVorUmschicht;
  const basisFreiGehalt = gehaltFreiVorUmschicht;
  const umschichtWirkungAbloese = transferFrei - transferFreiVorUmschicht;
  const umschichtWirkungGehalt = gehaltFrei - gehaltFreiVorUmschicht;
  const kpAbloese = fest ? Math.max(0, fest.transfer - transferGesamt) : Math.max(0, zuschlag.abloese - basisFreiAbloese);
  const kpGehalt = fest ? Math.max(0, fest.gehalt - gehaltGesamt) : Math.max(0, zuschlag.gehalt - basisFreiGehalt);
  // KADERGELD_OHNE_BAU: fuer Gebaeude zaehlt der freie Topf OHNE das Extrageld fuer offene Kaderplaetze (vor dem Aufschlag festgehalten, beim festen Draft-Budget abgezogen).
  let freiOhneKadergeld = fest && !draftPuffer ? Math.max(0, transferFrei - kpAbloese) : transferFrei;
  if (kpAbloese > 0.004) {
    if (!fest) transferFrei = Math.min(cash, transferFrei + kpAbloese);
    transferGesamt += kpAbloese;
  }
  if (kpGehalt > 0.004 && !fest) gehaltFrei += kpGehalt;
  // GEHALT_AUS_KASSE (Chris 23.12., Stempel `gehaltAusKasse`): mit gewaehltem Sponsor darf bis zur Haelfte der uebrigen Kasse zusaetzlich in Gehalt gehen (Mensch wie KI, Rechnung
  // `gehalt-aus-kasse.ts`). Nicht im Startdraft (eigene Regeln), nicht nach der Saisonabrechnung, nicht bei freiwilligem Sparkurs und nicht bei Puffer-Klubs (`gehaltPuffer`: sie
  // duerfen schon heute die ganze freie Kasse ins Gehalt nehmen, mehr als die Haelfte).
  const ausKasse = gedeckelt && !pufferAktiv && rahmenAnteil >= 0 && gehaltAusKasseAktivFuer(gameState) && !imStartdraft(gameState) && !imStartdraftLaufend(gameState)
    // Der KI-Startdraft hat keinen `ligaDraft`, er ist nur an `leagueSetupStatus` erkennbar (Regel: „Nicht im Startdraft“).
    && gameState.seasonState.leagueSetupStatus !== "in_progress"
    && sponsorFuerDieseSaisonOffen(gameState, teamId)
    ? gehaltAusKasseStand(gameState, teamId, {
        kasse: cash - jeSpieltagGebucht,
        ruecklage: ruecklageZiel + gehaltspuffer,
        offeneRaten: ratenBel.offenDieseSaison,
        regelBudget: gehaltGesamt,
        gehaltsSumme,
        freiOhne: gehaltFrei,
        transferFrei,
        // In Saison 1 waeren das die Draft-Kaeufe (das ganze Startgeld), nicht „Kasse ueber der Ruecklage“: nicht mitzaehlen.
        abloesenBezahlt: saisonNr >= 2 ? kaeufe : 0,
      })
    : null;
  // Freies Gehalt = das Groessere aus dem bisherigen freien Rest (samt Kaderplaetzen, sie stapeln sich nicht) und dem Betrag aus der Kasse. Das Budget zeigt, was die Kasse
  // zusaetzlich deckt, auch schon ueberzogene Gehaelter. Kommt das freie Geld weiter aus den Kaderplaetzen, deckt die Kasse nur den Ueberhang.
  let kpGehaltRest = kpGehalt;
  if (ausKasse) {
    ausKasse.freiOhne = r2(gehaltFrei);
    if (ausKasse.zuschlag > 0 && ausKasse.frei > gehaltFrei + 0.004) {
      gehaltFrei = ausKasse.frei;
      kpGehaltRest = 0;
    } else ausKasse.zuschlag = Math.min(ausKasse.zuschlag, r2(Math.max(0, gehaltsSumme - gehaltGesamt)));
  }
  // Jeder Coin nur einmal: erst was neue Vertraege aus dem Spielraum wirklich belegen, fehlt bei Abloesen und Gebaeuden (und nur, soweit die Kasse nicht beides traegt).
  // Gerechnet gegen das GANZE freie Abloesegeld samt Kaderplatz-Anteil; unter dem Pflichtkader (quotenfrei) wird nie gekuerzt.
  if (ausKasse && kaderIst < kaderMin) ausKasse.abzug = 0;
  const kasseGebunden = ausKasse?.gebunden ?? 0;
  if (ausKasse && ausKasse.abzug > 0) {
    transferFrei = Math.max(0, transferFrei - ausKasse.abzug);
    freiOhneKadergeld = Math.max(0, freiOhneKadergeld - ausKasse.abzug);
  }
  const kaderpflichtAktiv = kpAbloese > 0.004 || kpGehalt > 0.004;
  const kaderpflichtText = kaderpflichtAktiv
    ? `Kaderpflicht: Vorstand gibt ${zahlText(kpAbloese)} C frei (Kader ${kaderIst}/${bisOpt ? kaderOpt : kaderMin}${bisOpt ? "" : ", nur der Pflichtkader ist quotenfrei"})`
    : null;

  // BUDGET-HEBEL, Investitionen: ein Anteil des Transfertopfs (zu Fensterbeginn, ohne Verkaufserloese) ist fuer Arena und Gebaeude gebunden und
  // fuer Abloesen nicht frei. Gebaeude und Arena duerfen ihn ausgeben (`gebaeude` zaehlt beide); nicht Ausgegebenes bleibt in der Kasse.
  // KI_GELD_NUTZEN: im Startdraft der KI ist auch fuer Gebaeude nichts gesperrt („alles bis auf den Sicherheitsanteil“); gebaut wird aus dem, was spaeter uebrig ist.
  const bindAnteil = gedeckelt && hebelWirkt && !sommer ? investitionAnteilWirksam(gameState, Math.max(0, Math.min(0.15, zustand.investitionAnteil ?? 0))) : 0;
  const gebunden = bindAnteil > 0 ? r2(bindAnteil * Math.max(0, transferGesamt - verkaeufe)) : 0;
  const gebundenOffen = Math.max(0, gebunden - Math.max(0, gebaeudeImTopf - bauVerbaut));
  // SOMMER_URTEIL (vor der Saison): er ändert nur den Rest, nie unter null und nie über die Kasse. Unter dem Kader-Minimum kürzt er nicht.
  const urteil = sommerUrteilWirkung(gameState, teamId);
  const kuerzt = kaderIst >= kaderMin;
  const urteilTransfer = !urteil ? 0 : urteil.transferDelta < 0 && !kuerzt ? 0 : urteil.transferDelta;
  if (urteil) {
    transferFrei = Math.max(0, Math.min(Math.max(transferFrei, cash - saisonKreditReserve), transferFrei + urteilTransfer));
    transferGesamt = Math.max(0, transferGesamt + urteilTransfer);
    gesperrt = Math.max(0, cash - transferFrei);
  }
  const urteilGehalt = urteil?.gehaltDelta ?? 0;
  const freiAbloeseRegel = Math.max(0, transferFrei - gebundenOffen);
  const vorgriff = gedeckelt && !alle && !sommer && q0 > 1 + 1e-9 ? Math.max(0, Math.min(transferGesamt - verkaeufe * verkaufserloeseFreiAnteil(q0, gameState) + umschicht * verhaeltnis - (verfuegbar + angezapft), ruecklageZiel + gehaltspuffer)) : 0;
  const hebel: VorstandHebelStand = {
    vorgriff: r2(vorgriff),
    vorgriffGedeckelt: q0 > 1 + 1e-9 && gedeckelt && !alle && (verfuegbar + angezapft) * (q0 - 1) > vorgriff + 0.005,
    ruecklageAnteil: hebelRuecklage,
    gehaltAufschlag: r2(gehaltAufschlag),
    gebunden,
    gebundenAusgegeben: r2(Math.min(gebunden, Math.max(0, gebaeudeImTopf - bauVerbaut))),
    gebundenOffen: r2(gebundenOffen),
    anteil: bindAnteil,
  };

  // BAUFREIGABE: nutzbar ist sie nur aus dem Geld, das der Vorstand sonst gesperrt haelt, und nie unter den Sicherheitsboden (Ruecklage + Gehaltspuffer).
  const sicherheitsboden = ruecklageZiel + gehaltspuffer;
  const bauNutzbar = gedeckelt ? Math.min(bauOffen, Math.max(0, cash - transferFrei - sicherheitsboden - kasseGebunden)) : 0;
  const bau: VorstandBauStand = {
    gesamt: r2(bauGesamt),
    verbaut: r2(bauVerbaut),
    offen: r2(bauOffen),
    nutzbar: r2(bauNutzbar),
    sicherheitsboden: r2(sicherheitsboden),
    termine: bauZustand?.termine ?? [],
  };

  // KREDITGELD: 100 % frei auf den normalen Topf obendrauf, nie mehr als wirklich in der Kasse liegt.
  const kreditFrei = r2(Math.max(0, Math.min(kreditGeld.offen, kasseEcht - transferFrei)));
  const kreditImTopf = kreditGeld.verbrauchtImTopf;
  // Ein frueherer Ueberzug wird im Posten nicht mehr angezeigt, sonst staende "X von Y ausgegeben" im Widerspruch zum freien Kreditgeld.
  const kreditUeberzug = kreditFrei > 0 ? Math.max(0, ausgegebenImTopf - transferGesamt) : 0;
  const mitKredit = kreditFrei > 0 || kreditImTopf > 0;

  return {
    getrennt: true,
    gedeckelt,
    hebel,
    bau,
    kaderpflicht: {
      aktiv: kaderpflichtAktiv,
      kaderIst,
      kaderMin,
      kaderOpt,
      platzAbloese: r2(platz.fee),
      platzGehalt: r2(platz.salary),
      billigAbloese: r2(platz.billigFee),
      billigGehalt: r2(platz.billigSalary),
      zuschlagAbloese: r2(kpAbloese),
      zuschlagGehalt: r2(kpGehaltRest),
      basisFreiAbloese: r2(basisFreiAbloese),
      basisFreiGehalt: r2(basisFreiGehalt),
      umschichtWirkungAbloese: r2(umschichtWirkungAbloese),
      umschichtWirkungGehalt: r2(umschichtWirkungGehalt),
      notruecklage: r2(gmRuecklage ?? ruecklageErg.ruecklage),
      auffuellDeckel: Number.isFinite(auffuellDeckel) ? r2(auffuellDeckel) : undefined,
      auffuellGrenze: gedeckelt && basisNeu ? r2(basisNeu.sperre) : undefined,
      draftRahmen: draftRahmen || undefined,
      draftFest: fest != null || undefined,
      bisOpt,
      text: kaderpflichtText,
    },
    investition: {
      gesamt: r2(transferGesamt + kreditUeberzug + kreditImTopf + kreditFrei),
      ausgegeben: r2(ausgegebenImTopf + kreditImTopf),
      frei: r2(transferFrei + kreditFrei),
      freiAbloese: r2(freiAbloeseRegel + kreditFrei),
      ...(mitKredit ? { kredit: { frei: kreditFrei, verbraucht: r2(kreditImTopf), ueberzug: r2(kreditUeberzug) } } : {}),
      // An Arena/Gebaeude gebundenes Geld bleibt auch dann baubar, wenn der Topf ohne Kadergeld kleiner ist.
      ...(kadergeldOhneBauAktivFuer(gameState) && Math.max(freiOhneKadergeld, gebundenOffen) < transferFrei - 0.004 ? { freiGebaeude: r2(Math.max(freiOhneKadergeld, gebundenOffen) + kreditFrei) } : {}),
      ...(pufferFixkosten > 0 ? { pufferFixkosten } : {}),
      gesperrt: r2(Math.max(0, gesperrt - kreditFrei)),
      quote: wirksamerAnteil,
      grund: urteilTransfer !== 0 ? `${grund} Nach dem Gespräch vor der Saison: ${urteilTransfer > 0 ? "+" : "−"}${zahlText(Math.abs(urteilTransfer))} C bis zum Winter.` : grund,
      ...(ratenBel.offenGesamt > 0 || ratenDieseSaison > 0
        ? { raten: { dieseSaison: r2(ratenDieseSaison), offenDieseSaison: ratenBel.offenDieseSaison, ratenSpaeter: ratenBel.spaeter, offenGesamt: ratenBel.offenGesamt } }
        : {}),
    },
    gehalt: {
      gesamt: r2(gehaltGesamt + (ausKasse?.zuschlag ?? 0) + kpGehaltRest + urteilGehalt),
      ausgegeben: r2(gehaltsSumme),
      frei: r2(gehaltFrei + urteilGehalt),
      gesperrt: r2(Math.max(0, basis - gehaltBudget0 - sonderGehalt)),
      quote: gehaltsQuote,
      grund: gehaltGrund,
      gehaltReserve: r2(gehaltReserve),
      ...(ausKasse ? { ausKasse } : {}),
      ...(draftBodenWirkt ? { draftBoden: { gehalt: draftBoden!.gehalt, spielraum: draftBoden!.spielraum } } : {}),
      ...(kaderSicherungAktivFuer(gameState) && gameState.seasonState?.leagueSetupStatus !== "in_progress" ? { kaderSicherung: true as const } : {}),
      ...(pufferAktiv
        ? { haltbarFeste: r2(pufferBasis), haltbarPufferRoh: r2(pufferRoh), ...(kiGeldNutzenAktivFuer(gameState) ? { haltbarApron: apronLinienFuer(gameState, teamId) } : {}) }
        : haltbar && gedeckelt && !alle ? { haltbarFeste: r2(basisNeu!.einnahmen) } : {}),
    },
    teamId,
    stufe: draftVoll ? "hoch" : freigabe.stufe,
    anteil: q0,
    wirksamerAnteil,
    erloesFrei: verkaufserloeseFreiAnteil(wirksamerAnteil, gameState),
    vertrauen: freigabe.vertrauen,
    freigegebenGesamt: r2(transferGesamt + kreditUeberzug + kreditImTopf + kreditFrei),
    ausgegeben: r2(ausgegebenImTopf + kreditImTopf),
    nochFrei: r2(transferFrei + kreditFrei),
    gesperrt: r2(Math.max(0, gesperrt - kreditFrei)),
    gebaeudeAusgegeben: r2(gebaeudeSaison),
    grund: kreditFrei > 0 ? `${grund} Dazu ${zahlText(kreditFrei)} C Kreditgeld, voll frei für Ablösen und Gebäude.` : grund,
    herleitung: {
      anfangskasse: r2(anfangskasse),
      ruecklageZiel: r2(ruecklageZiel),
      finanzwert: ruecklageErg.finanzwert,
      ruecklageQuote: ruecklageErg.quote,
      gehaltspuffer: r2(gehaltspuffer),
      verfuegbar: r2(verfuegbar),
      verkaufserloese: r2(verkaeufe),
      angezapft: r2(angezapft),
      sponsorErwartung: r2(sponsor),
      ...(tvAnteil > 0 ? { tvErwartung: r2(tvAnteil) } : {}),
      zielgehalt: r2(zielgehalt),
      tragbaresGehalt: r2(basis),
      gehaltsbudgetVorUmschichten: r2(gehaltBudget0),
      gehaltSonder: r2(sonderGehalt),
      ...(basisNeu ? { festeEinnahmen: r2(basisNeu.einnahmen) } : {}),
      ...(basisNeu && geldRestStandVon(gameState) ? { eigeneEinnahmen: r2(Math.max(0, basisNeu.einnahmen - sponsor)) } : {}),
      ...(basisNeu && draftGeldFaktorFuer(gameState, teamId) > 1 ? { draftGeldFaktor: draftGeldFaktorFuer(gameState, teamId) } : {}),
      ...(!basisNeu && gedeckelt && vorstandGehaltBasisAktivFuer(gameState) ? { ohneEinnahmen: true } : {}),
    },
    umschichten: {
      aktuell: r2(umschicht),
      grenze: r2(grenze),
      verhaeltnis,
      grenzeAnteil,
      moeglichVon: r2(-maxHinZuTransfer),
      moeglichBis: r2(maxHinZuGehalt),
      ...(umschichtGesperrt ? { sperrGrund: umschichtGesperrt } : {}),
    },
    lockerung: {
      vonAnteil: q0,
      nachAnteil: q1,
      aktiv: lockerungAktiv,
      puffer: r2(puffer),
      schwelle: r2(schwelle),
      verkaufserloese: r2(verkaeufe),
      einbehalten: r2(einbehalten),
      fehlt: r2(Math.max(0, schwelle - verkaeufe)),
      mehrFrei: r2(mehrFrei),
      boden: r2(boden),
      gesperrtGrund: lockerungSperre,
    },
    ruecklageAnzapfen: {
      moeglich: r2(Math.max(0, anzapfenMax - angezapft)),
      bereitsAngezapft: r2(angezapft),
      vertrauenskosten: r2(zustand.vertrauensKosten),
    },
    alleAufEineKarte: { aktiv: alle, puffer: ALLES_PUFFER_ANTEIL, zustand: zustand.alleAufEineKarte },
    zustand,
  };
}

/**
 * Messung (nur mit `OLY_SPERRE_ZAEHLEN=1`, sonst kein Aufwand): wie oft greift die harte Sperre, je Art und Team.
 * Gezaehlt werden ABGELEHNTE PRUEFUNGEN, nicht Kaufversuche: die KI prueft dieselbe Abloese in mehreren Vorschauen.
 */
export const SPERRE_ZAEHLER: Record<"kauf" | "kauf_gehalt" | "gebaeude" | "verlaengerung", Record<string, number>> = {
  kauf: {},
  kauf_gehalt: {},
  gebaeude: {},
  verlaengerung: {},
};

function zaehleSperre(art: keyof typeof SPERRE_ZAEHLER, teamId: string): void {
  if (process.env.OLY_SPERRE_ZAEHLEN !== "1") return;
  SPERRE_ZAEHLER[art][teamId] = (SPERRE_ZAEHLER[art][teamId] ?? 0) + 1;
}


export type KaufRahmen = {
  gedeckelt: boolean;
  /** Pflichtkader der Saison (8, mit Kader-Regel 10): Kaeufe bis dahin sind nie gesperrt. Dieselbe Zahl wie `pflichtKaderFuer`. */
  pflichtKader: number;
  /** Was der Investitionstopf noch fuer Abloesen frei hat, inkl. Kaderpflicht-Freigabe (Infinity, wenn nicht gedeckelt). */
  abloeseFrei: number;
  /** Was der Gehaltstopf noch fuer Jahresgehaelter frei hat, inkl. Kaderpflicht-Freigabe (Infinity, wenn nicht gedeckelt). */
  gehaltFrei: number;
  /**
   * Die Grenze fuer den NAECHSTEN Kauf, wenn schon `spentFee` / `spentSalary` ausgegeben wurden und der Kader `rosterBefore` hat:
   * der Rahmen nach Quote (abzueglich Ausgaben) oder die Kaderpflicht-Freigabe fuer die dann fehlenden Plaetze, was groesser ist.
   * Planer rechnen damit laufend; die Sperre im Kaufweg rechnet mit demselben Ergebnis auf dem echten Stand.
   */
  grenzeFuer: (rosterBefore: number, spentFee: number, spentSalary: number) => { fee: number; salary: number; salaryOhneKasse?: number };
  stand: VorstandBudgetStand;
};

/**
 * DIE EINE ZAHL fuer Planung UND Sperre (Chris 18.11.: Planer und Pruefung rechneten frueher mit verschiedenen Zahlen).
 * Jeder KI-Planer holt seinen Kaufrahmen hier, und die harte Sperre im Kaufweg prueft gegen dieselbe Funktion.
 */
export function kaufRahmen(gameState: GameState, teamId: string): KaufRahmen {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  if (!stand.gedeckelt) {
    return { gedeckelt: false, pflichtKader: pflichtKaderFuer(gameState), abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }), stand };
  }
  const kp = stand.kaderpflicht;
  const cash = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  return {
    gedeckelt: true,
    pflichtKader: pflichtKaderFuer(gameState),
    // BUDGET-HEBEL: der an Arena/Gebaeude gebundene Teil ist fuer Abloesen nicht frei (die Kaderpflicht-Freigabe unten bleibt davon unberuehrt).
    abloeseFrei: stand.investition.freiAbloese ?? stand.investition.frei,
    gehaltFrei: stand.gehalt.frei,
    grenzeFuer: (rosterBefore, spentFeeGesamt, spentSalary) => {
      // KREDITGELD zahlt zuerst: der normale Topf sieht nur, was darueber hinausgeht.
      const kredit = stand.investition.kredit?.frei ?? 0;
      const spentFee = Math.max(0, spentFeeGesamt - kredit);
      const kreditRest = Math.max(0, kredit - spentFeeGesamt);
      // FESTES DRAFT-BUDGET: nur der freie Rest der beiden Toepfe, kein Zuschlag je fehlendem Platz.
      if (kp.draftFest) {
        return {
          fee: Math.max(0, kp.basisFreiAbloese + kp.umschichtWirkungAbloese - (stand.hebel?.gebundenOffen ?? 0) - spentFee) + kreditRest,
          salary: Math.max(0, kp.basisFreiGehalt + kp.umschichtWirkungGehalt - spentSalary),
        };
      }
      const ak = stand.gehalt.ausKasse;
      const z = kaderpflichtZuschlag({
        kaderIst: rosterBefore,
        kaderMin: kp.kaderMin,
        kaderOpt: kp.kaderOpt,
        platzAbloese: kp.platzAbloese,
        platzGehalt: kp.platzGehalt,
        billigAbloese: kp.billigAbloese,
        billigGehalt: kp.billigGehalt,
        cash: cash - kredit - spentFee,
        notruecklage: kp.notruecklage,
        bisOpt: kp.bisOpt,
      });
      // AUFFUELL-DECKEL: ueber dem Pflichtkader zieht der Zuschlag nie mehr Gehalt, als bis zur harten Sperre noch Platz ist (abzueglich dessen, was dieser Lauf schon ausgibt).
      const zGehalt = (rosterBefore >= kp.kaderMin || kp.draftRahmen) && kp.auffuellDeckel != null ? Math.min(z.gehalt, Math.max(0, kp.auffuellDeckel - spentSalary)) : z.gehalt;
      const salaryRegel = Math.max(kp.basisFreiGehalt + kp.umschichtWirkungGehalt - spentSalary, zGehalt + kp.umschichtWirkungGehalt);
      // GEHALT_AUS_KASSE: was dieser Lauf schon an Abloese und Gehalt ausgibt, senkt den Zuschlag mit.
      const salaryKasse = ak ? freiAusKasse(ak, stand.gehalt.ausgegeben, spentSalary, spentFee, (g) => apronMehr(ak.apron, ak.ohneNeue, g)) : 0;
      // Was neue Vertraege (samt denen dieses Laufs) aus dem Spielraum belegen, fehlt zugleich bei den Abloesen, soweit die Kasse nicht beides traegt.
      const ohneGehaltsNutzung = (fee: number, gehaltImLauf: number | null, feeImLauf: number) => (!ak || gehaltImLauf == null ? fee : Math.max(0, fee - nutzungAusKasse({
        uebrig: ak.uebrig - feeImLauf, regelBudget: ak.regelBudget, betrag: ak.betrag, gehaltsSumme: stand.gehalt.ausgegeben + gehaltImLauf,
        neueGehaelter: ak.neueMitAbloese + gehaltImLauf, transferFrei: fee, abgabe: (g) => apronMehr(ak.apron, ak.ohneNeue, g),
      }).abzug));
      return {
        // Die Umschichtung geht in Basis UND Kaderpflicht-Boden ein (wie im Stand: Zuschlag = Boden minus Basis vor dem Regler).
        fee: kreditRest + ohneGehaltsNutzung(
          Math.max(kp.basisFreiAbloese + kp.umschichtWirkungAbloese - (stand.hebel?.gebundenOffen ?? 0) - spentFee, z.abloese + kp.umschichtWirkungAbloese),
          rosterBefore >= kp.kaderMin ? spentSalary : null,
          spentFee,
        ),
        salary: ak ? Math.max(salaryRegel, salaryKasse) : salaryRegel,
        ...(ak ? { salaryOhneKasse: salaryRegel } : {}),
      };
    },
    stand,
  };
}

/** GEHALT_PUFFER: Kredite eines Teams in dieser Saison (Zins und Tilgung, laufende und in der Saison beendete). */
function kreditRatenDerSaison(gameState: GameState, teamId: string): number {
  const laufend = (gameState.seasonState?.loans ?? [])
    .filter((l) => l.borrowerTeamId === teamId && kreditLaeuft(l))
    .reduce((summe, l) => summe + kreditSaisonZerlegung(gameState, l).rate, 0);
  const beendet = kreditBeendeteKredite(gameState, teamId);
  return laufend + beendet.zins + beendet.tilgung;
}

/**
 * Was der Vorstand fuer die Abloese eines Kaufs freigibt. `mitAbloese` = Kauf von einem Klub: davon gehen bei Puffer-Klubs zusaetzlich Kreditraten und Gebaeudeunterhalt dieser Saison ab.
 * Vertragslose und Verlaengerungen nie. EINE Rechnung fuer Sperre, Angebotsweg und Anzeige.
 */
export function abloeseGrenze(rahmen: KaufRahmen, rosterBefore: number, mitAbloese: boolean): number {
  if (!rahmen.gedeckelt) return Infinity;
  const grenze = Math.max(rahmen.abloeseFrei, rahmen.grenzeFuer(rosterBefore, 0, 0).fee);
  const fix = mitAbloese ? rahmen.stand?.investition?.pufferFixkosten ?? 0 : 0;
  const kredit = rahmen.stand?.investition?.kredit?.frei ?? 0;
  return fix > 0 ? Math.max(0, grenze - kredit - fix) + Math.min(kredit, grenze) : grenze;
}

/**
 * Harte Pruefung eines Kaufs: Abloese in den Investitionstopf, Jahresgehalt in den Gehaltstopf.
 * Kaeufe, die ein Team auf den Pflichtkader (8) bringen, sind nie gesperrt; sie zaehlen gegen den Topf und duerfen ihn ueberziehen.
 */
export function pruefeKaufGegenVorstandFreigabe(
  gameState: GameState,
  teamId: string,
  input: { fee: number; salary: number; rosterBefore: number; playerMin: number | null; laufzeit?: number | null; tauschGehalt?: number; vereinslosMarktwert?: number | null },
): { ok: boolean; reason: string | null; stand: VorstandBudgetStand } {
  // MINDESTKADER-AUSNAHME (Stempel `mindestkaderAusnahme`): Vereinslose bis MW 15 unter dem Mindestkader sind wie der Pflichtkader nie am Gehaltsrahmen gesperrt, solange die Kasse das Gehalt traegt.
  const ausnahme = mindestkaderAusnahmeGilt(gameState, teamId, input);
  const rahmenKauf = kaufRahmen(gameState, teamId);
  // KADER_SICHERUNG (22.12.): Vertragslose holen scheitert nie an Ruecklage oder Budget; nur die Kasse (Kaufweg) und die Kadergrenze gelten.
  if (vertragsloseOhneRuecklageSperre(gameState, input.vereinslosMarktwert)) return { ok: true, reason: null, stand: rahmenKauf.stand };
  if (ausnahme) {
    // Zaehler fuer den Messlauf: nur Faelle, die OHNE die Ausnahme am Rahmen gescheitert waeren.
    if (!pruefeKaufGegenRahmen(rahmenKauf, teamId, input).ok) mindestkaderAusnahmeZaehlen(teamId, input);
    return pruefeKaufGegenRahmen(rahmenKauf, teamId, { ...input, mindestkaderAusnahme: true });
  }
  return pruefeKaufGegenRahmen(rahmenKauf, teamId, input);
}

export type ApronLinien = { line1: number; line2: number; faktor: number };

function apronLinienFuer(gameState: GameState, teamId: string): ApronLinien {
  const linien = resolveSeasonApronLinesForTeam(gameState, teamId);
  return { line1: linien.line1, line2: linien.line2, faktor: resolveApronSalaryFactor(gameState) };
}

/**
 * KI_GELD_NUTZEN (Chris 22.12.: „in Season 1 sind es dann halt 5 % oder so“): in Saison 1 steckt die ganze Draft-Kasse im Topf, darum bindet jede Zusage für Arena
 * und Gebäude nur ein Drittel (15 → 5 %, 10 → 3 %), Mensch wie KI. Ab Saison 2 gilt der volle Prozentsatz.
 */
export function investitionAnteilWirksam(gameState: GameState, anteil: number): number {
  return kiGeldNutzenAktivFuer(gameState) && Number(gameState.season?.id?.match(/(\d+)/)?.[1] ?? 1) <= 1 ? anteil / 3 : anteil;
}

/** KI_GELD_NUTZEN: so viel von den erwarteten Marketing- und Ticketeinnahmen zaehlt im Startdraft als sicher. Siegpraemien zaehlen nie. */
export const NEBEN_EINNAHMEN_SICHER_ANTEIL = 0.75;

/** Vorsichtiger Teil der Nebeneinnahmen, die auch ein Mensch in der Finanzplanung seines Klubs sieht (Marketing, Tickets). */
export function vorsichtigeNebenEinnahmenFuer(gameState: GameState, teamId: string): number {
  const zeilen = teamPlanPosten(gameState, teamId).zeilen;
  return NEBEN_EINNAHMEN_SICHER_ANTEIL * (Math.max(0, zeilen.tickets ?? 0) + Math.max(0, zeilen.marketing ?? 0));
}

/** Zusaetzliche Apron-Abgabe, wenn zur Gehaltssumme `summe` noch `salary` kommt. 0 ohne Linien. */
export function apronMehr(linien: ApronLinien | undefined, summe: number, salary: number): number {
  if (!linien) return 0;
  const abgabe = (gehalt: number) => apronLevyForSalary({ salary: gehalt, line1: linien.line1, line2: linien.line2, salaryFactor: linien.faktor });
  return Math.max(0, abgabe(summe + salary) - abgabe(summe));
}

/**
 * KAUF HALTBAR (Stempel `kaufHaltbar`, Chris 21.12.): so viel Polster (C) bindet ein neues Gehalt ueber die Vertragslaufzeit. Der Teil des Gehalts, der ueber den festen Einnahmen liegt (Gehaltssumme
 * davor und danach gegen die festen Einnahmen), muss ab dem zweiten Jahr der Laufzeit aus dem Polster gedeckt sein; das erste Jahr deckt der Polster-Bonus der Quote (`gehaltReserve`).
 * 0 ohne Stempel, ohne Laufzeit oder wenn das Gehalt innerhalb der festen Einnahmen bleibt.
 */
export function gehaltPolsterBedarf(stand: Pick<VorstandBudgetStand, "gehalt">, salary: number, laufzeit: number | null | undefined): number {
  const feste = stand.gehalt.haltbarFeste;
  // GEHALT_PUFFER (KI-Klubs): nur das laufende Jahr. Sonst `kaufHaltbar`: die Jahre ab dem zweiten.
  const nurJahr = stand.gehalt.haltbarPufferRoh != null;
  if (feste == null || !(salary > 0) || !(nurJahr || (typeof laufzeit === "number" && laufzeit > 1))) return 0;
  const summe = stand.gehalt.ausgegeben;
  const mehr = Math.max(0, summe + salary - feste) - Math.max(0, summe - feste);
  if (!nurJahr) return mehr * (Math.round(laufzeit!) - 1);
  // KI_GELD_NUTZEN: auch die Apron-Abgabe auf das neue Gehalt muss die Kasse bis Saisonende tragen.
  return mehr + apronMehr(stand.gehalt.haltbarApron, summe, salary);
}

/**
 * Dieselbe Pruefung gegen einen schon gebauten Rahmen. Die Transfermarkt-Anzeige prueft damit jede Zeile (bezahlbar-Filter)
 * mit EINER Rechnung, ohne den Budgetstand je Zeile neu zu bauen: Anzeige und Sperre im Kaufweg bleiben dieselbe Funktion.
 */
export function pruefeKaufGegenRahmen(
  rahmen: KaufRahmen,
  teamId: string,
  input: { fee: number; salary: number; rosterBefore: number; playerMin?: number | null; laufzeit?: number | null; tauschGehalt?: number; mindestkaderAusnahme?: boolean; vereinslosMarktwert?: number | null; vereinslos?: boolean },
): { ok: boolean; reason: string | null; stand: VorstandBudgetStand } {
  const stand = rahmen.stand;
  // KI-TAUSCH: der Abgang des selben Wechsels ist schon verkauft; das Gehalt zaehlt netto (nur der Zuwachs ueber dem, was ging), der Stand davor ist der Massstab fuer Rahmen und Polster.
  const tausch = Math.max(0, input.tauschGehalt ?? 0);
  const standDavor = tausch > 0 ? { ...stand, gehalt: { ...stand.gehalt, ausgegeben: stand.gehalt.ausgegeben + tausch } } : stand;
  const gehaltNetto = Math.max(0, Math.max(0, input.salary) - tausch);
  if (!rahmen.gedeckelt) return { ok: true, reason: null, stand };
  if (input.rosterBefore < rahmen.pflichtKader || input.mindestkaderAusnahme) return { ok: true, reason: null, stand };
  const grenze = rahmen.grenzeFuer(input.rosterBefore, 0, 0);
  const feeGrenze = abloeseGrenze(rahmen, input.rosterBefore, input.fee > 0 && input.vereinslosMarktwert == null && !input.vereinslos);
  if (input.fee > feeGrenze + 1e-9) {
    zaehleSperre("kauf", teamId);
    return { ok: false, reason: "vorstand_transferbudget_nicht_freigegeben", stand };
  }
  // KAUF HALTBAR: das Gehalt ueber den festen Einnahmen muss ueber die Laufzeit aus dem Polster gedeckt sein (dasselbe Polster wie die Abloese, jeder Coin nur einmal).
  // KREDITGELD zahlt Abloesen, hebt aber nie die Gehaltsgrenze: das Gehalts-Polster muss aus dem normalen Topf kommen.
  const kredit = stand.investition?.kredit?.frei ?? 0;
  const bedarf = gehaltPolsterBedarf(standDavor, gehaltNetto, input.laufzeit);
  if (bedarf > 0 && bedarf + Math.max(0, input.fee - kredit) > feeGrenze - kredit + 1e-9) {
    zaehleSperre("kauf_gehalt", teamId);
    return { ok: false, reason: "vorstand_gehaltsbudget_nicht_freigegeben", stand };
  }
  // GEHALT_AUS_KASSE: passt das Gehalt nur dank des Zuschlags, zaehlen Abloese und Gehalt zusammen und mehrjaehrige Vertraege muessen in den Folgejahren tragbar sein.
  const ak = stand.gehalt.ausKasse;
  const ohneKasse = ak ? Math.max(ak.freiOhne - tausch, grenze.salaryOhneKasse ?? 0) : Math.max(rahmen.gehaltFrei - tausch, grenze.salary);
  if (gehaltNetto > ohneKasse + 1e-9) {
    const ausKasse = ak
      ? gehaltAusKasseErlaubt(ak, { gehalt: gehaltNetto, abloese: Math.max(0, input.fee - kredit), laufzeit: input.laufzeit, gehaltsSumme: standDavor.gehalt.ausgegeben - tausch, abgabe: (z) => apronMehr(ak.apron, ak.ohneNeue, z) })
      : "kasse";
    if (ausKasse !== "ok") {
      zaehleSperre("kauf_gehalt", teamId);
      return { ok: false, reason: "vorstand_gehaltsbudget_nicht_freigegeben", stand };
    }
  }
  return { ok: true, reason: null, stand };
}

/**
 * Harte Pruefung eines Gebaeudes (Bau oder Ausbau): die Kosten kommen aus dem Investitionstopf, kein dritter Topf.
 * In der Sparauflage (Stufe 50 %) gibt der Vorstand keine Gebaeude frei, ausser mit „Alles auf eine Karte“.
 */
export function pruefeGebaeudeGegenVorstandFreigabe(
  gameState: GameState,
  teamId: string,
  kosten: number,
): { ok: boolean; reason: string | null; stand: VorstandBudgetStand } {
  return pruefeGebaeudeGegenStand(berechneVorstandBudgetStand(gameState, teamId), teamId, kosten);
}

/**
 * Dieselbe Pruefung gegen einen schon berechneten Budgetstand. Die Gebaeude-Seite prueft damit jede Zeile (rote Preise, Radar,
 * Sperrgrund) mit EINER Rechnung des Standes: Anzeige und harte Sperre bleiben dieselbe Funktion.
 */
/** Reine Frage ohne Sperr-Zaehler: darf der Vorstand diesen Ausbau freigeben? (Inbox-Hinweise, Anzeige). Dieselbe Regel wie die harte Pruefung. */
export function gebaeudeVomVorstandFreigegeben(stand: VorstandBudgetStand, kosten: number): boolean {
  if (!stand.gedeckelt || !(kosten > 0)) return true;
  if (stand.stufe === "sparauflage" && !stand.alleAufEineKarte.aktiv) return false;
  return kosten <= (stand.investition.freiGebaeude ?? stand.investition.frei) + (stand.bau?.nutzbar ?? 0) + 1e-9;
}

export function pruefeGebaeudeGegenStand(
  stand: VorstandBudgetStand,
  teamId: string,
  kosten: number,
): { ok: boolean; reason: string | null; stand: VorstandBudgetStand } {
  if (!stand.gedeckelt || !(kosten > 0)) return { ok: true, reason: null, stand };
  if (stand.stufe === "sparauflage" && !stand.alleAufEineKarte.aktiv) {
    zaehleSperre("gebaeude", teamId);
    return { ok: false, reason: "vorstand_gebaeude_sparauflage", stand };
  }
  // BAUFREIGABE: Gebaeude und Arena duerfen zusaetzlich zum Topf die nutzbare Baufreigabe ausgeben (`stand.bau`).
  if (kosten > (stand.investition.freiGebaeude ?? stand.investition.frei) + (stand.bau?.nutzbar ?? 0) + 1e-9) {
    zaehleSperre("gebaeude", teamId);
    return { ok: false, reason: "vorstand_transferbudget_nicht_freigegeben", stand };
  }
  return { ok: true, reason: null, stand };
}

/**
 * Harte Pruefung einer Gehaltserhoehung bei der Vertragsverlaengerung: nur die Erhoehung zaehlt gegen den freien
 * Gehaltstopf (das alte Gehalt steht schon in `ausgegeben`). Gleiches oder niedrigeres Gehalt geht immer.
 */
export function pruefeVerlaengerungGegenVorstandFreigabe(
  gameState: GameState,
  teamId: string,
  input: { altesGehalt: number; neuesGehalt: number; laufzeit?: number | null },
): { ok: boolean; reason: string | null; stand: VorstandBudgetStand } {
  const erhoehung = input.neuesGehalt - input.altesGehalt;
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  if (!stand.gedeckelt || !(erhoehung > 1e-9)) return { ok: true, reason: null, stand };
  // KADER_SICHERUNG (22.12.): eigene Spieler verlaengern scheitert nie an Ruecklage oder Budget (Mensch und KI gleich).
  if (kaderSicherungAktivFuer(gameState)) return { ok: true, reason: null, stand };
  const ak = stand.gehalt.ausKasse;
  // GEHALT_AUS_KASSE: ueber die Regel hinaus nur, wenn der mehrjaehrige Vertrag in den Folgejahren aus den festen Einnahmen tragbar bleibt.
  const nurKasse = ak != null && erhoehung > ak.freiOhne + 1e-9;
  if (erhoehung > stand.gehalt.frei + 1e-9 || (nurKasse && (input.laufzeit ?? 1) > 1 && ak.folgeGebunden + input.neuesGehalt > ak.feste + 1e-9)) {
    zaehleSperre("verlaengerung", teamId);
    return { ok: false, reason: "vorstand_gehaltsbudget_nicht_freigegeben", stand };
  }
  // KAUF HALTBAR (Stempel `kaufHaltbar`, 21.12.): dieselbe Haltbarkeit wie im Kaufweg. Die Gehaltserhoehung ueber den festen Einnahmen muss ueber die neue Laufzeit aus dem Polster
  // (Abloese-Topf) gedeckt sein, sonst steigt das Gehalt beim Saisonwechsel an der Sperre vorbei. Kein harter Deckel: der Polster-Bonus der Quote bleibt. Kader bis zum Pflichtkader bleibt frei.
  const bedarf = gehaltPolsterBedarf(stand, erhoehung, input.laufzeit);
  if (bedarf > 0) {
    const kader = gameState.rosters.filter((r) => r.teamId === teamId).length;
    if (kader > pflichtKaderFuer(gameState) && bedarf > (stand.investition.freiAbloese ?? stand.investition.frei) - (stand.investition.kredit?.frei ?? 0) + 1e-9) {
      zaehleSperre("verlaengerung", teamId);
      return { ok: false, reason: "vorstand_gehaltsbudget_nicht_freigegeben", stand };
    }
  }
  return { ok: true, reason: null, stand };
}
