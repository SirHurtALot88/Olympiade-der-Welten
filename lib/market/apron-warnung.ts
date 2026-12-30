/**
 * APRON-WARNUNG BEIM KAUF (Chris 22.12.): „dass eine Warnung kommt, wenn man mit dem Kauf einen der beiden Aprons überschreitet und wie viel
 * das in Cash ausmacht“. Nur ein Hinweis, nie eine Sperre.
 *
 * NICHTS NACHGEBAUT: Basis, Linien, Faktor, Abgabe und Ausgleich kommen aus `lib/season/apron-service.ts`, also aus denselben Funktionen wie
 * die Buchung am Saisonende. Browser-tauglich (nur Spielstand lesen).
 *
 * WAS „WAHRSCHEINLICH“ BLEIBT, und warum:
 *   - Endrang: der Deckel (halbes Wertungsgeld) hängt an ihm. Vor dem ersten gespielten Spieltag gibt es keinen, dann ohne Deckel (Obergrenze).
 *   - Linien: sie wandern bis zum Kaderschluss mit dem Median. Im laufenden Draft sind die Kader noch halb leer; dort gilt die Prognose aus
 *     bisherigen Picks und Restkassen (`apron-prognose.ts`, Chris 24.12.).
 */
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { apronPrognoseFuer } from "@/lib/market/apron-prognose";
import { festeVerkaeufeFuer } from "@/lib/market/feste-verkaeufe";
import {
  apronLevyForSalary,
  apronWertungsanteil,
  APRON_CAP_SHARE_OF_RANK_PAYOUT,
  areSeasonApronLinesFrozen,
  computeApronSettlement,
  getTeamApronSalaryBase,
  hasSeasonBeenPlayed,
  resolveApronDecisionSalaryFactor,
  resolveApronTeamScope,
  resolveSeasonApronLinesForTeam,
  apronKonjunkturhebel,
} from "@/lib/season/apron-service";

/** Alles, was die Warnung außer dem neuen Gehalt braucht. Rein Zahlen, darf über die Leitung (Draft). */
export type ApronKontext = {
  /** Gehaltssumme heute, mit schon zugesagten Käufen und ohne vorgemerkte Verkäufe. */
  basis: number;
  linie1: number;
  linie2: number;
  faktor: number;
  /** Deckel der Abgabe beim aktuellen Rang (halbes Wertungsgeld); `null` vor dem ersten Spieltag (dann ohne Deckel, Obergrenze). */
  deckel: number | null;
  /** Ausgleich, den das Team heute bekäme (unter Linie 1); er entfällt, sobald es darüber liegt. */
  ausgleich: number;
  /** `true`: `basis` enthält schon zugesagte Käufe oder lässt feste Verkäufe weg, weicht also vom Gehalt im Kopfband ab. */
  mitFestenWechseln: boolean;
  /** `true`: die Linien können sich noch verschieben. */
  vorlaeufig: boolean;
};

export type ApronWarnung = {
  /** Höchste Linie, über der das Team nach dem Kauf liegt. */
  linie: 1 | 2;
  /** `true`: erst dieser Kauf schiebt es darüber. */
  ueberschritten: boolean;
  /** `true`: schon vor diesem Kauf über dem 1. Apron, `kosten` kommt also auf eine laufende Abgabe obendrauf. */
  schonDarueber: boolean;
  /** Gehaltssumme, die der Apron nach dem Kauf bemisst (Jahresgehälter plus Handgeld je Vertragsjahr). */
  summe: number;
  /** Davon Handgeld je Vertragsjahr aus DIESEM Kauf (erklärt, warum die Summe über dem Gehalt liegt). */
  handgeldProJahr: number;
  mitFestenWechseln: boolean;
  /** `true`: der Deckel (halbes Wertungsgeld beim heutigen Rang) begrenzt die Abgabe. */
  gedeckelt: boolean;
  /** So weit liegt die Gehaltssumme dann über dieser Linie. */
  ueber: number;
  /** Was der Kauf je Saison zusätzlich an Cash kostet (Abgabe plus entfallender Ausgleich). */
  kosten: number;
  ausgleichWeg: number;
  /** Diese Saison keine Abgabe (schwache Konjunktur); `kosten` ist dann der Wert einer normalen Saison. */
  ruht: boolean;
  vorlaeufig: boolean;
};

export type ApronZugang = {
  playerId: string;
  /** Verhandeltes Jahresgehalt (die Bemessungsgrundlage). */
  gehalt: number;
  /** Handgeld je Vertragsjahr, zählt mit zur Basis. */
  handgeldProJahr?: number | null;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

function eintrag(teamId: string, zugang: ApronZugang): RosterEntry {
  const gehalt = Math.max(0, zugang.gehalt);
  const proJahr = zugang.handgeldProJahr ?? 0;
  return {
    id: `apron-probe-${zugang.playerId}`,
    teamId,
    playerId: zugang.playerId,
    salary: gehalt,
    negotiatedAnnualSalary: gehalt,
    ...(proJahr > 0 ? { handgeld: { proJahr } } : {}),
  } as unknown as RosterEntry;
}

/**
 * Spielstand nach dem, was schon feststeht: zugesagte Käufe dazu (Vertragslose und Spieler anderer Klubs, mit denen alles einig ist), feste
 * Verkäufe weg (dieselbe Liste wie die Kaufprüfung). `ohnePlayerId`: seine eigene Einigung zählt nicht doppelt.
 */
function mitZusagen(gameState: GameState, teamId: string, ohnePlayerId?: string | null): GameState {
  const saison = gameState.season?.id;
  const verkaeufe = new Set(festeVerkaeufeFuer(gameState, teamId).map((v) => v.playerId));
  const zugaenge: ApronZugang[] = [
    ...(gameState.seasonState.kaufVormerkungen ?? [])
      .filter((v) => v.teamId === teamId && v.seasonId === saison && v.zusage != null)
      .map((v) => ({ playerId: v.playerId, gehalt: v.zusage!.gehalt, handgeldProJahr: v.zusage!.handgeld?.proJahr ?? null })),
    ...(gameState.seasonState.angebote ?? [])
      .filter((a) => a.kaeuferTeamId === teamId && a.seasonId === saison && a.status === "angenommen" && a.spieler?.einig != null)
      .map((a) => ({ playerId: a.playerId, gehalt: a.spieler!.einig!.gehalt })),
  ].filter((z) => z.playerId !== ohnePlayerId);
  if (verkaeufe.size === 0 && zugaenge.length === 0) return gameState;
  const ersetzt = new Set(zugaenge.map((z) => z.playerId));
  const bleiben = gameState.rosters.filter((e) => !(e.teamId === teamId && (verkaeufe.has(e.playerId) || ersetzt.has(e.playerId))));
  return { ...gameState, rosters: [...bleiben, ...zugaenge.map((z) => eintrag(teamId, z))] };
}

function mitZugang(gameState: GameState, teamId: string, zugang: ApronZugang): GameState {
  const ohne = gameState.rosters.filter((e) => !(e.teamId === teamId && e.playerId === zugang.playerId));
  return { ...gameState, rosters: [...ohne, eintrag(teamId, zugang)] };
}

function draftLaeuft(gameState: GameState): boolean {
  const draft = gameState.seasonState.ligaDraft;
  return draft != null && draft.status !== "fertig";
}

function linien(gameState: GameState, teamId: string): { line1: number; line2: number } {
  // Im Draft die laufende Prognose aus Picks und Restkassen (`apron-prognose.ts`), dieselbe Zahl wie auf „Geld in der Liga“.
  return apronPrognoseFuer(gameState, teamId) ?? resolveSeasonApronLinesForTeam(gameState, teamId);
}

/** Eigener Deckel und Ausgleich nach heutigem Stand, gerechnet wie die Buchung; im Draft unbekannt. */
function heute(gameState: GameState, teamId: string, l: { line1: number; line2: number }, faktor: number): { deckel: number | null; ausgleich: number } {
  if (draftLaeuft(gameState)) return { deckel: null, ausgleich: 0 };
  const liga = resolveApronTeamScope(gameState, teamId);
  const teamIds = liga ?? gameState.teams.map((t) => t.teamId);
  const ligaGroesse = liga?.length ?? 32;
  // Vor dem ersten Spieltag gibt es keinen Rang; „letzter Platz“ hieße Deckel 0 und damit gar keine Abgabe.
  const gespielt = hasSeasonBeenPlayed(gameState);
  const anteil = (id: string) =>
    gespielt ? apronWertungsanteil(gameState.seasonState.standings?.[id]?.rank ?? ligaGroesse, faktor, ligaGroesse) : Number.MAX_SAFE_INTEGER;
  const settlement = computeApronSettlement({
    lines: l,
    salaryFactor: faktor,
    teams: teamIds.map((id) => ({ teamId: id, salary: getTeamApronSalaryBase(gameState, id), rankShare: anteil(id) })),
  });
  return {
    deckel: gespielt ? APRON_CAP_SHARE_OF_RANK_PAYOUT * anteil(teamId) : null,
    ausgleich: settlement.rows.find((row) => row.teamId === teamId)?.ausgleich ?? 0,
  };
}

/** `null`, wenn es für dieses Team keine Linien gibt. */
export function apronKontext(gameState: GameState, teamId: string, ohnePlayerId?: string | null): ApronKontext | null {
  if (!teamId) return null;
  const stand = mitZusagen(gameState, teamId, ohnePlayerId);
  const l = linien(stand, teamId);
  if (!(l.line1 > 0) || !Number.isFinite(l.line2)) return null;
  const faktor = resolveApronDecisionSalaryFactor(stand).factor;
  return {
    basis: getTeamApronSalaryBase(stand, teamId),
    linie1: l.line1,
    linie2: l.line2,
    faktor,
    ...heute(stand, teamId, l, faktor),
    mitFestenWechseln: stand !== gameState,
    vorlaeufig: draftLaeuft(stand) || !areSeasonApronLinesFrozen(stand),
  };
}

/** Der eigentliche Vergleich: Gehaltssumme heute gegen die Summe nach dem Kauf. `null`: kein Hinweis nötig. */
export function apronWarnungAus(kontext: ApronKontext, basisDanach: number): ApronWarnung | null {
  const { basis, linie1, linie2, faktor } = kontext;
  if (!(basisDanach > basis + 1e-9) || !(basisDanach > linie1 + 1e-9)) return null;
  const linie: 1 | 2 = basisDanach > linie2 + 1e-9 ? 2 : 1;
  const grenze = linie === 2 ? linie2 : linie1;
  const ruht = apronKonjunkturhebel(faktor) === 0;
  // In einer ruhenden Saison zeigen wir, was eine normale kosten würde (Schwelle 0 = Hebel voll).
  const roh = (gehalt: number) =>
    apronLevyForSalary({ salary: gehalt, line1: linie1, line2: linie2, salaryFactor: faktor, ...(ruht ? { konjunkturFactorMin: 0, konjunkturFactorMax: 0 } : {}) });
  const abgabe = (gehalt: number) => Math.min(kontext.deckel ?? Number.POSITIVE_INFINITY, roh(gehalt));
  const ausgleichWeg = !ruht && basis < linie1 ? kontext.ausgleich : 0;
  return {
    linie,
    ueberschritten: basis <= grenze + 1e-9,
    schonDarueber: basis > linie1 + 1e-9,
    summe: r2(basisDanach),
    handgeldProJahr: 0,
    mitFestenWechseln: kontext.mitFestenWechseln,
    gedeckelt: kontext.deckel != null && roh(basisDanach) > kontext.deckel + 0.005,
    ueber: r2(basisDanach - grenze),
    kosten: r2(abgabe(basisDanach) - abgabe(basis) + ausgleichWeg),
    ausgleichWeg: r2(ausgleichWeg),
    ruht,
    vorlaeufig: kontext.vorlaeufig,
  };
}

/** Warnung für EINEN Kauf (auch Verlängerung: sein altes Gehalt wird durch das neue ersetzt). */
export function apronKaufWarnung(gameState: GameState, teamId: string, zugang: ApronZugang): ApronWarnung | null {
  if (!(zugang.gehalt > 0)) return null;
  const kontext = apronKontext(gameState, teamId, zugang.playerId);
  if (!kontext) return null;
  const danach = getTeamApronSalaryBase(mitZugang(mitZusagen(gameState, teamId, zugang.playerId), teamId, zugang), teamId);
  const warnung = apronWarnungAus(kontext, danach);
  return warnung ? { ...warnung, handgeldProJahr: r2(zugang.handgeldProJahr ?? 0) } : null;
}

const zahl = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");

/** Überschrift und Satz der Warnung, überall gleich. */
export function apronWarnungText(w: ApronWarnung): { titel: string; satz: string; kurz: string; hinweis: string } {
  const titel = w.ueberschritten ? `${w.linie === 1 ? "1st" : "2nd"} Apron wird überschritten` : `Du liegst über dem ${w.linie === 1 ? "1st" : "2nd"} Apron`;
  const enthalten = [
    ...(w.handgeldProJahr > 0.05 ? [`davon ${zahl(w.handgeldProJahr)} C Handgeld aus diesem Kauf`] : []),
    ...(w.mitFestenWechseln ? ["mit deinen schon festen Wechseln"] : []),
  ];
  const dabei = enthalten.length ? ` (${enthalten.join(", ")})` : "";
  // Der Apron zählt anders als das Gehalt im Kopf: die vereinbarten Gehälter plus Handgeld je Vertragsjahr.
  const lage = `Für den Apron zählen dann ${zahl(w.summe)} C: die vereinbarten Gehälter plus Handgeld je Vertragsjahr${dabei}. Das sind ${zahl(w.ueber)} C darüber.`;
  const kosten = w.ruht
    ? `Diese Saison ruht die Abgabe (schwache Konjunktur), in einer normalen Saison wären es etwa ${zahl(w.kosten)} C.`
    : `${w.schonDarueber ? "Dieser Kauf kostet dich dadurch" : "Das kostet dich"} etwa ${zahl(w.kosten)} C Cash${w.schonDarueber ? " zusätzlich" : ""} je Saison.`;
  const ausgleich = w.ausgleichWeg > 0.05 ? ` Davon ${zahl(w.ausgleichWeg)} C, weil dein Ausgleich wegfällt.` : "";
  const deckel = w.gedeckelt ? " Mehr nimmt der Apron bei deinem heutigen Rang nicht (Deckel)." : "";
  return {
    titel,
    satz: `${lage} ${kosten}${ausgleich}${deckel}`,
 // Mit Summe: die Balken daneben zeigen nur Gehälter, der Apron zählt das Handgeld je Vertragsjahr mit (Prüfrun 30.12.: „11,5“ gegen 7,9 im Bild).
    kurz: `${zahl(w.summe)} C zählen (mit Handgeld je Jahr), ${zahl(w.ueber)} C darüber · ${w.ruht ? "Abgabe ruht diese Saison" : `etwa ${zahl(w.kosten)} C Cash${w.schonDarueber ? " zusätzlich" : ""} je Saison`}`,
    hinweis: w.vorlaeufig
      ? "Geschätzt: Die Linien wandern noch mit den Gehältern der Liga. Abgerechnet wird am Saisonende, höchstens das halbe Wertungsgeld."
      : "Abgerechnet wird am Saisonende, höchstens das halbe Wertungsgeld.",
  };
}
