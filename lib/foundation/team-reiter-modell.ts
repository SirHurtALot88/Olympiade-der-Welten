/**
 * TEAMPROFIL FÜR FREMDE TEAMS, SCHEIBEN F2 BIS F4 (19.12.; Mockup `public/mockups/schatten-ligen-teamprofil-19-12.html`):
 * Saisonverlauf (Platz, Punkte, Vermögen), Reiter „Kader und Disziplinen“, Reiter „Finanzen und Transfers“.
 *
 * Reine Anzeige-Rechnung, bucht nichts und berührt die Wertung nicht. KEINE neue Rechenstelle für Zahlen, alles kommt aus vorhandenen Stellen:
 * - Platz, Punkte, Kasse und Kaderwert abgeschlossener Saisons: `leseSaisonHistorie` (Browser: schlanke `foundationSeasonHistory`).
 *   Abgeschlossene Saisons bleiben exakt (Chris, 07.12., Entscheidung b).
 * - Kasse der laufenden Saison eines fremden Teams: `finanzSichtFuerTeam` (Nebel-Spanne, nie der wahre Wert).
 * - PP je Spieler und Disziplin: `getCachedPlayerSeasonPerformanceMap` (dieselbe Quelle wie Spielerprofil und Saisonstand).
 * - Gehaltslast: `auslaufStand`/`gebundenInSaison` (dieselbe Rechnung wie der Reiter Verträge); Gehälter fremder Teams nur in 10er-Schritten.
 * - Einnahmen und Ausgaben je Saison, Transfers: `baueTransferChronik`. Abgeschlossene Saisons exakt; die LAUFENDE Saison eines fremden Teams
 *   nur mit den öffentlichen Ablösen, weil der Server die Kassenprotokolle dafür nicht ausliefert (Entscheidung a, `nebel-kasse-filter.ts`).
 * Mehrspieler: „fremd“ heißt „der Betrachter darf das Team nicht steuern“, der Besitzer kommt vom Aufrufer.
 */
import { kaderwertAnzeigeFuer } from "@/lib/foundation/kader-wert-anzeige";
import { gehaltsgeldAusStand } from "@/lib/finance/gehaltsgeld";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  gespielteSpieltage,
  gesamtSpieltage,
} from "@/lib/contracts/verlaengerung-in-saison";
import type { Discipline, GameState } from "@/lib/data/olyDataTypes";
import type { OvrSicht } from "@/lib/foundation/ovr-sicht";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import {
  finanzSichtFuerTeam,
  type GeldSicht,
} from "@/lib/finance/finanz-vergleich";
import { getCachedPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import { stufeAusAnteil, stufenKlasse } from "@/lib/foundation/stufen-farbe";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import {
  achseDerDisziplin,
  type TeamAchse,
} from "@/lib/foundation/team-seite-modell";
import {
  auslaufStand,
  formatSpanne,
  gehaltsSpanne10,
  type VertragsEingabe,
} from "@/lib/foundation/team-seiten-ansichten";
import {
  baueTransferChronik,
  chronikArt,
  chronikFenster,
  chronikMitteSpieltag,
  saisonNr,
  type ChronikGuvZeile,
  type ChronikSaison,
} from "@/lib/foundation/transfer-chronik";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import { leseSaisonHistorie, type FoundationSeasonHistoryPlayerEntry } from "@/lib/persistence/foundation-season-history-projection";
import { getSeasonPointsLedger } from "@/lib/foundation/get-season-derivations";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { marktwertAnzeigeMitte } from "@/lib/marktwert/marktwert-anzeige";
import { scoutKaderwertSpanneFuer } from "@/lib/scouting/scout-fremd";
import { formatLeagueTierLabel } from "@/lib/season/league-history";
import { isLeagueSplitActive } from "@/lib/season/league-split";
import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import type { UeberblickKaderZeile } from "@/lib/foundation/team-ueberblick-modell";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";

const endlich = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x);
const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;

/* ------------------------------------------------------------------------------------------------ F2: Saisonverlauf */

export type VerlaufKasse = {
  exakt: boolean;
  /** Exakter Wert, nur wenn `exakt`. */
  wert: number | null;
  /** Nebel-Spanne, nur wenn nicht `exakt`. */
  von: number | null;
  bis: number | null;
  /** Anzeigetext („90–120“ oder „233“). */
  text: string | null;
  /** Balkenhöhe: exakter Wert, sonst die Mitte der Spanne (eine Funktion der Stufe, nie des wahren Werts). */
  hoehe: number | null;
};

/** PP des Teams in einer Saison, aufgeteilt nach den vier Bereichen (Power, Speed, Mental, Social). */
export type VerlaufPp = {
  gesamt: number;
  pow: number;
  spe: number;
  men: number;
  soc: number;
};

/** Platz des Teams in seiner Liga je Bereich (1 = beste PP); `von` ist die Zahl der Teams mit Aufteilung in dieser Liga und Saison. */
export type VerlaufPpRang = { [K in keyof VerlaufPp]: number | null } & { von: number };

export type VerlaufSaison = {
  seasonId: string;
  nr: number;
  laufend: boolean;
  platz: number | null;
  ligaName: string | null;
  /** 1 = höchste Liga; `null` ohne Liga-Trennung. */
  ligaStufe: number | null;
  punkte: number | null;
  /** Nur laufende Saison: Punkte hochgerechnet auf alle Spieltage. */
  hochrechnung: number | null;
  gespielt: number | null;
  gesamt: number | null;
  kasse: VerlaufKasse;
  kaderwert: number | null;
  /** Nur laufende Saison im Spannen-Spiel: Kaderwert als Spanne; `kaderwert` ist dann ihre Mitte (Balkenhöhe). */
  kaderwertSpanne?: { von: number; bis: number } | null;
  /** Echte Spieler-PP des Teams je Bereich (nie Tabellenpunkte; Quelle: Spielerzeilen des Saisonarchivs, laufende Saison: Punkte-Ledger); `null` ohne Aufteilung. */
  pp: VerlaufPp | null;
  /** Ligaplatz je Bereich (und gesamt); `null`, wenn die Aufteilung fehlt oder die Liga zu wenige Vergleichsteams hat. */
  ppRang: VerlaufPpRang | null;
};

export type TeamVerlauf = {
  saisons: VerlaufSaison[];
  /** Vorsaison-Platz, falls vorhanden. */
  vorsaisonPlatz: number | null;
  ligaTeams: number;
  /** Kaderwert plus Kasse (bei Nebel die Mitte der Spanne), für die Kopfzeile des Vermögens. */
  vermoegen: number | null;
  vermoegenCa: boolean;
  /** Spannen-Spiel: Vermögen als Spanne (Kaderwert-Spanne plus Kasse). */
  vermoegenSpanne?: { von: number; bis: number } | null;
};

function kasseSicht(sicht: GeldSicht | null | undefined): VerlaufKasse {
  if (!sicht)
    return {
      exakt: true,
      wert: null,
      von: null,
      bis: null,
      text: null,
      hoehe: null,
    };
  return sicht.exakt
    ? {
        exakt: true,
        wert: sicht.wert,
        von: null,
        bis: null,
        text:
          sicht.wert != null ? String(r1(sicht.wert)).replace(".", ",") : null,
        hoehe: sicht.wert,
      }
    : {
        exakt: false,
        wert: null,
        von: sicht.spanne?.von ?? null,
        bis: sicht.spanne?.bis ?? null,
        text: sicht.spanneText,
        hoehe: sicht.sortWert,
      };
}

/** PP je Bereich aus vier Einzelwerten; fehlt jeder Bereich oder ist alles 0, gibt es keine Aufteilung. */
export function ppAusBereichen(b: {
  pow?: number | null;
  spe?: number | null;
  men?: number | null;
  soc?: number | null;
}): VerlaufPp | null {
  const w = (x: number | null | undefined) => (endlich(x) && x > 0 ? x : 0);
  const pow = w(b.pow);
  const spe = w(b.spe);
  const men = w(b.men);
  const soc = w(b.soc);
  const gesamt = pow + spe + men + soc;
  if (gesamt <= 0) return null;
  return { gesamt: r1(gesamt), pow: r1(pow), spe: r1(spe), men: r1(men), soc: r1(soc) };
}

/**
 * Platz je Bereich unter den Teams derselben Liga (Teams ohne gespeicherte PP zählen als Gegner mit 0): 1 + Zahl der Teams mit mehr PP in diesem Bereich (gleiche Werte teilen den Platz);
 * ohne eigene PP im Bereich `null`.
 * Quelle sind dieselben Werte wie die Tafel (`ppAusSpielerzeilen` bzw. `ppJeTeamAusLedger`), nichts Neues im Spielstand.
 */
export function ppRaenge(eigen: VerlaufPp | null, andere: ReadonlyArray<VerlaufPp | null>): VerlaufPpRang | null {
  if (!eigen) return null;
  const vergleich = andere.filter((x): x is VerlaufPp => x != null);
  if (andere.length === 0) return null;
  // Ohne eigene PP in diesem Bereich gibt es keinen Platz (sonst stünde ein „#1“ hinter einer 0, solange die Liga noch nicht gepunktet hat).
  const platz = (k: keyof VerlaufPp) => (eigen[k] > 0 ? 1 + vergleich.filter((x) => x[k] > eigen[k]).length : null);
  return { gesamt: platz("gesamt"), pow: platz("pow"), spe: platz("spe"), men: platz("men"), soc: platz("soc"), von: andere.length + 1 };
}

/**
 * ECHTE PP einer abgeschlossenen Saison je Team: Summe der Spielerzeilen des Archivs (`powPoints`…`socPoints`). Die Zeile trägt das Team am
 * Saisonende; wer mitten in der Saison gewechselt ist, zählt ganz beim neuen Team. `disciplinePointsByArea` der Teamzeile sind Tabellenpunkte.
 */
function ppAusSpielerzeilen(zeilen: ReadonlyArray<FoundationSeasonHistoryPlayerEntry>): Map<string, VerlaufPp | null> {
  const summe = new Map<string, { pow: number; spe: number; men: number; soc: number }>();
  for (const z of zeilen) {
    if (!z.teamId) continue;
    const s = summe.get(z.teamId) ?? { pow: 0, spe: 0, men: 0, soc: 0 };
    s.pow += z.powPoints ?? 0;
    s.spe += z.spePoints ?? 0;
    s.men += z.menPoints ?? 0;
    s.soc += z.socPoints ?? 0;
    summe.set(z.teamId, s);
  }
  return new Map([...summe].map(([id, s]) => [id, ppAusBereichen(s)] as const));
}

/** ECHTE PP der laufenden Saison je Team: die Spieler-PP des Punkte-Ledgers, beim Team des Einsatzes (dieselbe Quelle wie die PP im Kader). */
function ppJeTeamAusLedger(gameState: GameState): Map<string, VerlaufPp | null> {
  const ledger = getSeasonPointsLedger({ gameState, saveId: `local:${gameState.season.id}` });
  const bereichVon = new Map<string, string>((gameState.disciplines ?? []).map((d) => [d.id, d.category]));
  const kurz = { power: "pow", speed: "spe", mental: "men", social: "soc" } as const;
  const summe = new Map<string, { pow: number; spe: number; men: number; soc: number }>();
  for (const eintrag of ledger.pointEntries) {
    const feld = kurz[bereichVon.get(eintrag.disciplineId) as keyof typeof kurz];
    if (!feld) continue;
    const s = summe.get(eintrag.teamId) ?? { pow: 0, spe: 0, men: 0, soc: 0 };
    s[feld] += eintrag.points;
    summe.set(eintrag.teamId, s);
  }
  return new Map([...summe].map(([id, s]) => [id, ppAusBereichen(s)] as const));
}

export type TeamReiterEingabe = {
  gameState: GameState;
  data: TeamDetailDrawerData;
  standRows: readonly TeamManagementSnapshotRow[];
  viewerOwnerId: string | null;
  disziplinen: readonly Discipline[];
  /** Kader aus dem Überblick (schon im Nebel des Betrachters). */
  kader: readonly UeberblickKaderZeile[];
  /** Beide OVR-Zahlen (absolut und in der Liga) samt Vergleichsfeldern (aus dem Überblick). */
  ovrSicht: OvrSicht;
  ligaName: string | null;
};

export function baueTeamVerlauf(
  e: Pick<
    TeamReiterEingabe,
    "gameState" | "data" | "standRows" | "viewerOwnerId"
  >,
): TeamVerlauf {
  const { gameState, data, standRows, viewerOwnerId } = e;
  const teamId = data.teamId;
  const stand = standRows.find((r) => r.teamId === teamId) ?? null;
  const aktuellId = gameState.season?.id ?? "";
  const saisons: VerlaufSaison[] = [];
  const hist = leseSaisonHistorie(gameState)
    .map((h) => ({ h, nr: saisonNr(h.seasonId) }))
    .sort((a, b) => a.nr - b.nr);
  for (const { h, nr } of hist) {
    const t = h.teams.find((x) => x.teamId === teamId);
    if (!t) continue;
    const kasse = t.cashSeasonEnd ?? t.cashEnd;
    const ppJeTeam = ppAusSpielerzeilen(h.players ?? []);
    const pp = ppJeTeam.get(teamId) ?? null;
    saisons.push({
      seasonId: h.seasonId,
      nr,
      laufend: false,
      platz: t.rank,
      ligaName: formatLeagueTierLabel(t.leagueTier),
      ligaStufe: t.leagueTier
        ? Number(/(\d+)/.exec(t.leagueTier)?.[1] ?? "") || null
        : null,
      punkte: t.points,
      hochrechnung: null,
      gespielt: null,
      gesamt: null,
      kasse: kasseSicht(
        endlich(kasse)
          ? {
              exakt: true,
              wert: kasse,
              spanne: null,
              spanneText: null,
              sortWert: kasse,
            }
          : null,
      ),
      kaderwert:
        t.marketValueSeasonEnd ??
        t.marketValueEnd ??
        t.marketValueTotalEnd ??
        null,
      pp,
      ppRang: ppRaenge(
        pp,
        h.teams
          .filter((x) => x.teamId !== teamId && (x.leagueTier ?? null) === (t.leagueTier ?? null))
          .map((x) => ppJeTeam.get(x.teamId) ?? null),
      ),
    });
  }

  // Laufende Saison: aus der Saisonstand-Zeile; fehlt sie dort (noch nicht archiviert), wird sie angehängt.
  const liga = isLeagueSplitActive(gameState)
    ? ligaDerSaisonVon(gameState, teamId)
    : null;
  const ligaZeilen = liga
    ? standRows.filter((r) => ligaDerSaisonVon(gameState, r.teamId) === liga)
    : [...standRows];
  const bereitsArchiviert = saisons.some((s) => s.seasonId === aktuellId);
  if (stand && aktuellId && !bereitsArchiviert) {
    const gesp = gespielteSpieltage(gameState);
    const ges = gesamtSpieltage(gameState);
    const punkte = endlich(stand.points) ? stand.points : null;
    const sicht = finanzSichtFuerTeam(
      gameState,
      viewerOwnerId,
      teamId,
      { kasse: stand.cash },
      {},
    ).kasse;
    const ppJeTeam = ppJeTeamAusLedger(gameState);
    const pp = ppJeTeam.get(teamId) ?? null;
    const kaderSpanne = scoutKaderwertSpanneFuer(gameState, teamId);
    saisons.push({
      seasonId: aktuellId,
      nr: saisonNr(aktuellId),
      laufend: true,
      platz: stand.rank ?? null,
      ligaName: liga ? formatLeagueTierLabel(liga) : null,
      ligaStufe: liga ? Number(/(\d+)/.exec(liga)?.[1] ?? "") || null : null,
      punkte: punkte,
      hochrechnung:
        punkte != null && gesp >= 1 && ges > gesp
          ? Math.round((punkte / gesp) * ges)
          : null,
      gespielt: gesp,
      gesamt: ges,
      kasse: kasseSicht(sicht),
      kaderwert: kaderSpanne ? marktwertAnzeigeMitte(kaderSpanne) : (kaderwertAnzeigeFuer(gameState, teamId) ?? stand.marketValueTotal ?? data.marketValueTotal ?? null),
      kaderwertSpanne: kaderSpanne,
      pp,
      ppRang: ppRaenge(
        pp,
        ligaZeilen.filter((r) => r.teamId !== teamId).map((r) => ppJeTeam.get(r.teamId) ?? null),
      ),
    });
  }
  saisons.sort((a, b) => a.nr - b.nr);

  const laufend = saisons.find((s) => s.laufend) ?? saisons.at(-1) ?? null;
  const vorher =
    saisons.filter((s) => s.nr < (laufend?.nr ?? 0)).at(-1) ?? null;
  const kaMitte = laufend?.kasse.hoehe;
  return {
    saisons,
    vorsaisonPlatz: vorher?.platz ?? null,
    ligaTeams: ligaZeilen.length,
    vermoegen:
      laufend && endlich(laufend.kaderwert) && endlich(kaMitte)
        ? laufend.kaderwert + kaMitte
        : null,
    vermoegenCa: laufend ? !laufend.kasse.exakt : false,
    vermoegenSpanne: laufend?.kaderwertSpanne
      ? {
          von: laufend.kaderwertSpanne.von + (laufend.kasse.exakt ? (laufend.kasse.wert ?? 0) : (laufend.kasse.von ?? 0)),
          bis: laufend.kaderwertSpanne.bis + (laufend.kasse.exakt ? (laufend.kasse.wert ?? 0) : (laufend.kasse.bis ?? 0)),
        }
      : null,
  };
}

/* ------------------------------------------------------------------------------------------------ F3: Kader und Disziplinen */

export type KdSpalte = {
  id: string;
  name: string;
  achse: TeamAchse;
  /** PP des Kaders in dieser Disziplin (Summe der Spalte). */
  teamPp: number;
  /** Rang des Kaders in der eigenen Liga nach PP in dieser Disziplin (1 = bester). */
  rang: number | null;
  rangKlasse: string;
};

export type KdZeile = {
  playerId: string;
  activePlayerId: string;
  name: string;
  className: string | null;
  portraitUrl: string | null;
  portraitInitials: string;
  ovr: number | null;
  /** Fremder Spieler im Spannen-Spiel: Stärke-Spanne, `ovr` ist ihre Mitte. */
  ovrText: string | null;
  /** OVR in der Liga (zweite Zahl, mit Sternchen); `null` ohne Ligatrennung. */
  ovrLiga: number | null;
  /** PP je Disziplin-Id; fehlt = nicht eingesetzt. */
  pp: Record<string, number>;
  summe: number;
  /** Disziplinen, in denen dieser Spieler im Team die meisten PP holt. */
  fuehrt: string[];
};

export type KdVertrag = {
  playerId: string;
  name: string;
  restSaisons: number | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  /** Gehalt je Saison als Text (exakt nur bei Stufe 2, sonst 4er-Stufe). */
  gehaltText: string | null;
  gehaltSort: number | null;
};

export type KdGehaltslast = {
  nr: number;
  spieler: number;
  wert: number;
  text: string;
  exakt: boolean;
};

export type TeamKaderDisziplinen = {
  /** Beide OVR-Zahlen (absolut und in der Liga) samt Vergleichsfeldern. */
  ovrSicht: OvrSicht;
  spalten: KdSpalte[];
  zeilen: KdZeile[];
  teamSumme: number;
  vertraege: KdVertrag[];
  jahre: number[];
  gehaltslast: KdGehaltslast[];
  auslaufend: number;
};

export function baueKaderDisziplinen(
  e: TeamReiterEingabe,
): TeamKaderDisziplinen {
  const { gameState, data, standRows, disziplinen } = e;
  const teamId = data.teamId;
  const liga = isLeagueSplitActive(gameState)
    ? ligaDerSaisonVon(gameState, teamId)
    : null;
  const ligaTeams = new Set(
    (liga
      ? standRows.filter((r) => ligaDerSaisonVon(gameState, r.teamId) === liga)
      : [...standRows]
    ).map((r) => r.teamId),
  );

  // PP je Team und Disziplin aus den Spielerleistungen: Rang des aktuellen Kaders in der eigenen Liga.
  const teamVon = new Map<string, string>();
  for (const r of gameState.rosters ?? []) teamVon.set(r.playerId, r.teamId);
  const leistung = getCachedPlayerSeasonPerformanceMap(gameState);
  const jeTeam = new Map<string, Map<string, number>>();
  for (const [playerId, s] of leistung) {
    const tId = teamVon.get(playerId);
    if (!tId || !ligaTeams.has(tId)) continue;
    const m = jeTeam.get(tId) ?? jeTeam.set(tId, new Map()).get(tId)!;
    for (const b of s.disciplineBreakdown)
      m.set(
        b.disciplineId,
        (m.get(b.disciplineId) ?? 0) + (b.totalContribution ?? 0),
      );
  }

  const eigene = jeTeam.get(teamId) ?? new Map<string, number>();
  const spalten: KdSpalte[] = [...disziplinen]
    .map((d, i) => ({ d, i }))
    .sort(
      (a, b) =>
        achseReihe(achseDerDisziplin(a.d)) -
          achseReihe(achseDerDisziplin(b.d)) || a.i - b.i,
    )
    .map(({ d }) => {
      const meins = eigene.get(d.id) ?? 0;
      const rang =
        ligaTeams.size > 0 && meins > 0
          ? 1 +
            [...ligaTeams].filter(
              (t) => t !== teamId && (jeTeam.get(t)?.get(d.id) ?? 0) > meins,
            ).length
          : null;
      return {
        id: d.id,
        name: d.name,
        achse: achseDerDisziplin(d),
        teamPp: r1(meins),
        rang,
        rangKlasse:
          rang != null
            ? stufenKlasse(
                stufeAusAnteil((rang - 1) / Math.max(1, ligaTeams.size)),
              )
            : "",
      };
    });

  const zeilen: KdZeile[] = data.players.map((p) => {
    const pp: Record<string, number> = {};
    for (const b of leistung.get(p.playerId)?.disciplineBreakdown ?? []) {
      if (endlich(b.totalContribution) && b.totalContribution !== 0)
        pp[b.disciplineId] = r1(b.totalContribution);
    }
    return {
      playerId: p.playerId,
      activePlayerId: p.activePlayerId,
      name: p.name,
      className: p.className,
      portraitUrl: p.portraitUrl,
      portraitInitials: p.portraitInitials,
      // Dieselbe Sicht wie der Überblick (verdeckt = Spanne).
      ...(() => {
        const z = e.kader.find((k) => k.playerId === p.playerId);
        return z?.ovrText
          ? { ovr: z.ovr, ovrText: z.ovrText, ovrLiga: null }
          : { ovr: p.ovr, ovrText: null, ovrLiga: p.ovr != null ? (e.ovrSicht.liga.get(p.playerId) ?? null) : null };
      })(),
      pp,
      summe: r1(Object.values(pp).reduce((a, b) => a + b, 0)),
      fuehrt: [],
    };
  });
  for (const s of spalten) {
    let best: KdZeile | null = null;
    for (const z of zeilen) {
      const w = z.pp[s.id];
      if (w != null && (!best || w > (best.pp[s.id] ?? 0))) best = z;
    }
    best?.fuehrt.push(s.id);
  }
  zeilen.sort(
    (a, b) =>
      b.summe - a.summe ||
      (b.ovr ?? 0) - (a.ovr ?? 0) ||
      a.name.localeCompare(b.name, "de"),
  );

  // Verträge und Gehaltslast: dieselbe Rechnung wie der Reiter Verträge.
  const planVon = (playerId: string) =>
    (gameState.rosters ?? []).find(
      (r) => r.teamId === teamId && r.playerId === playerId,
    )?.yearlySalarySchedule ?? null;
  const eingaben: VertragsEingabe[] = e.kader.map((k) => {
    const roh =
      data.players.find((p) => p.playerId === k.playerId)?.salary ?? null;
    return {
      restSaisons: k.restSaisons ?? 1,
      gehalt: endlich(roh) ? roh : null,
      plan:
        planVon(k.playerId)?.map((y) => ({
          seasonOffset: y.seasonOffset,
          salary: y.salary,
        })) ?? null,
    };
  });
  const jahre = [1, 2, 3, 4, 5];
  const auslauf = auslaufStand(eingaben);
  const gebunden = jahre.map((n) => {
    // `auslaufStand` kennt nur vier Jahre; das fünfte (längste Verträge) wird hier mit derselben Funktion ergänzt.
    if (n <= 4) return auslauf.gebunden[n - 1]!;
    return eingaben.reduce(
      (s, x) =>
        s +
        (x.restSaisons >= 5
          ? (x.plan?.[4]?.salary ?? x.gehalt ?? 0)
          : 0),
      0,
    );
  });
  const nebel = e.kader.some((k) => (k.gehaltText ?? "").includes("–"));
  const gehaltslast: KdGehaltslast[] = jahre.map((n, i) => {
    const w = gebunden[i]!;
    const sp = eingaben.filter((x) => x.restSaisons >= n).length;
    return {
      nr: n,
      spieler: sp,
      wert: w,
      text:
        sp === 0
          ? "—"
          : nebel
            ? formatSpanne(gehaltsSpanne10(w))
            : String(Math.round(w)),
      exakt: !nebel,
    };
  });

  return {
    ovrSicht: e.ovrSicht,
    spalten,
    zeilen,
    teamSumme: r1(spalten.reduce((a, s) => a + s.teamPp, 0)),
    vertraege: [...e.kader]
      .map((k) => ({
        playerId: k.playerId,
        name: k.name,
        restSaisons: k.restSaisons,
        vertragBis: vertragsEndSaisonFuerSpieler(gameState, k.playerId, teamId),
        gehaltText: k.gehaltText,
        gehaltSort:
          data.players.find((p) => p.playerId === k.playerId)?.salary ?? null,
      }))
      .sort(
        (a, b) =>
          (a.restSaisons ?? 99) - (b.restSaisons ?? 99) ||
          (b.gehaltSort ?? 0) - (a.gehaltSort ?? 0) ||
          a.name.localeCompare(b.name, "de"),
      ),
    jahre,
    gehaltslast,
    auslaufend: e.kader.filter((k) => k.laeuftAus).length,
  };
}

const ACHSEN_REIHE: Record<TeamAchse, number> = {
  pow: 0,
  spe: 1,
  men: 2,
  soc: 3,
};
function achseReihe(a: TeamAchse): number {
  return ACHSEN_REIHE[a] ?? 9;
}

/* ------------------------------------------------------------------------------------------------ F4: Finanzen und Transfers */

export type FinSaison = {
  nr: number;
  seasonId: string;
  ein: number;
  aus: number;
  ergebnis: number;
  transferSaldo: number;
};

export type FinQuelle = {
  id: string;
  label: string;
  hover: string;
  wert: number;
};

export type FinTransfer = {
  id: string;
  art: "Draft" | "Kauf" | "Ablösefrei" | "Verkauf" | "Vertragsende";
  zugang: boolean;
  playerId: string;
  name: string;
  saisonNr: number;
  /** Wann in der Saison: „Vor Saison“, „Saisonmitte“, „Nach Saison“ oder „ST n“. */
  wann: string;
  gegenueberId: string | null;
  gegenueber: string;
  mwDamals: number;
  /** Mit Vorzeichen aus Sicht des Teams: Zugang negativ (Ausgabe), Abgang positiv (Erlös). */
  betrag: number;
  /** Kaderaufbau aus dem Startbudget (Startkader, Startphase vor Spieltag 1): kein Transfer, nicht im Saldo. */
  kaderaufbau: boolean;
};

/** Ein Punkt der Kontolinie. Zeitachse: 0 = Start Saison 1, ganze Zahl N = Ende der Saison N, die laufende Saison N läuft von N−1 bis N. */
export type FinLinienPunkt = {
  x: number;
  /** Kassenstand (bei Nebel die Mitte der Spanne, eine Funktion der Stufe, nie des wahren Werts). */
  wert: number;
  /** Nur Nebel: die angezeigte Spanne. */
  von: number | null;
  bis: number | null;
  art: "gebucht" | "prognose";
  label: string;
};

export type FinTopf = { gesamt: number; ausgegeben: number; frei: number };

/** Kopf der Finanzen: Kontostand, Linie mit Prognose, Einnahmen gegen Ausgaben, Transferbudget, Gehalt gegen Gehaltsbudget. */
export type FinKopf = {
  kasse: VerlaufKasse;
  linie: FinLinienPunkt[];
  /** Ende der Zeitachse (Nummer der laufenden oder letzten Saison). */
  achseBis: number;
  /** Prognose des Kassenstands am Saisonende, nur wenn die Kasse exakt ist und die Saison noch läuft. */
  prognoseEnde: number | null;
  prognoseSpanne: number | null;
  einAus: { nr: number; laufend: boolean; ein: number; aus: number } | null;
  /** Nur eigene Teams (die Vorstands-Freigabe fremder Teams liegt im Nebel). */
  transferBudget: FinTopf | null;
  gehalt: { wert: number | null; text: string | null; budget: number | null };
};

export type TeamFinanzen = {
  kopf: FinKopf;
  saisons: FinSaison[];
  /** Laufende Saison: Quellen nach Einnahmen und Ausgaben; im Nebel nur die öffentlichen Ablösen. */
  laufendNr: number | null;
  quellenEin: FinQuelle[];
  quellenAus: FinQuelle[];
  quellenNebel: boolean;
  ergebnisBisher: number | null;
  kasse: VerlaufKasse;
  /** Gehaltssumme je Saison: fremde Teams in 10er-Schritten. */
  gehaltText: string | null;
  kaderwert: number | null;
  /** Spannen-Spiel: Kaderwert als Spanne (dann statt `kaderwert` zeigen). */
  kaderwertSpanne?: { von: number; bis: number } | null;
  transfers: FinTransfer[];
  /** Transfersaldo je Saison (Erlöse minus Ablösen), alle Saisons mit Wechseln, aufsteigend. */
  saldoJeSaison: Array<{ nr: number; laufend: boolean; saldo: number }>;
  saldoGesamt: number | null;
  zugaenge: number;
  abgaenge: number;
  arena: { plaetze: number; auslastung: number | null } | null;
  sponsor: { name: string; laufzeit: number | null } | null;
};

const topfOk = (t: { gesamt: number; ausgegeben: number; frei: number } | undefined, gedeckelt: boolean): FinTopf | null =>
  t && gedeckelt && endlich(t.gesamt) && t.gesamt > 0
    ? { gesamt: r1(t.gesamt), ausgegeben: r1(t.ausgegeben), frei: r1(Math.max(0, t.frei)) }
    : null;

function baueFinKopf(
  e: Pick<TeamReiterEingabe, "gameState" | "data" | "standRows" | "viewerOwnerId">,
  kasse: VerlaufKasse,
  exaktJetzt: boolean,
  gehaltText: string | null,
  saisons: FinSaison[],
): FinKopf {
  const { gameState, data } = e;
  const teamId = data.teamId;
  const verlauf = baueTeamVerlauf(e);
  const linie: FinLinienPunkt[] = [];
  const laufend = verlauf.saisons.find((s) => s.laufend) ?? null;
  for (const s of verlauf.saisons) {
    if (s.laufend || !endlich(s.kasse.wert)) continue;
    linie.push({ x: s.nr, wert: s.kasse.wert, von: null, bis: null, art: "gebucht", label: `Ende S${s.nr}` });
  }

  let prognoseEnde: number | null = null;
  let prognoseSpanne: number | null = null;
  let einAus: FinKopf["einAus"] = null;
  let transferBudget: FinTopf | null = null;
  let gehaltWert: number | null = null;
  let gehaltBudget: number | null = null;
  let achseBis = Math.max(0, ...linie.map((p) => p.x));

  if (laufend) {
    achseBis = laufend.nr;
    const von = laufend.nr - 1;
    if (exaktJetzt) {
      // Eigenes Team (oder Nebel aus): dieselbe Rechenstelle wie die Finanzseite, Linie je Spieltag mit Prognose bis zum Saisonende.
      const m = buildFinanzSeiteModell(gameState, teamId, buildFinancesViewModel(gameState, teamId));
      for (const p of m.verlauf) {
        const x =
          p.art === "start"
            ? von
            : p.art === "ende"
              ? laufend.nr
              : von + (p.spieltag ?? 0) / Math.max(1, m.spieltageGesamt);
        linie.push({
          x,
          wert: p.kasse,
          von: null,
          bis: null,
          art: p.gebucht ? "gebucht" : "prognose",
          label: p.art === "start" ? "Start" : p.art === "ende" ? "Saisonende" : `Spieltag ${p.spieltag}`,
        });
      }
      if (!m.saisonendeGebucht) {
        prognoseEnde = m.prognoseEnde;
        prognoseSpanne = m.prognoseSpanne;
      }
      einAus = { nr: laufend.nr, laufend: true, ein: r1(m.einnahmenBisher), aus: r1(Math.abs(m.ausgabenBisher)) };
      transferBudget = topfOk(m.stand.investition, m.stand.gedeckelt);
      gehaltWert = r1(m.gehaltSaison);
      const gehalt = gehaltsgeldAusStand(m.stand, pflichtKaderFuer(gameState));
      gehaltBudget = gehalt.gedeckelt && gehalt.budget > 0 ? r1(gehalt.budget) : null;
    } else if (endlich(laufend.kasse.hoehe)) {
      // Fremdes Team: nur ein Punkt in der Spanne der Stufe, keine Prognose, keine Vorstands-Zahlen.
      const gesp = laufend.gespielt ?? 0;
      const ges = Math.max(1, laufend.gesamt ?? 1);
      linie.push({
        x: von + Math.min(1, gesp / ges),
        wert: laufend.kasse.hoehe,
        von: laufend.kasse.von,
        bis: laufend.kasse.bis,
        art: "gebucht",
        label: gesp > 0 ? `Spieltag ${gesp}` : "Saisonstart",
      });
    }
  }
  if (!einAus) {
    const z = saisons.at(-1) ?? null;
    if (z) einAus = { nr: z.nr, laufend: false, ein: r1(z.ein), aus: r1(z.aus) };
  }
  return {
    kasse,
    linie: linie.sort((a, b) => a.x - b.x),
    achseBis: Math.max(1, achseBis),
    prognoseEnde,
    prognoseSpanne,
    einAus,
    transferBudget,
    gehalt: { wert: gehaltWert, text: gehaltText, budget: gehaltBudget },
  };
}

/** Transferchronik (neueste zuerst) und Saldo je Saison aus den Chronik-Saisons; auch fuer die Auslandsklubs (`team-ausland-modell.ts`). */
export function baueTransferListe(
  gameState: GameState,
  jeSaisonOeff: ReadonlyArray<ChronikSaison>,
): {
  transfers: FinTransfer[];
  echte: FinTransfer[];
  saldoJeSaison: TeamFinanzen["saldoJeSaison"];
  saldoGesamt: number | null;
} {
  const mitteSpieltag = chronikMitteSpieltag(gameState);
  const transfers: FinTransfer[] = jeSaisonOeff
    .flatMap((s) => s.zeilen.map((z) => ({ z, nr: s.nr })))
    .sort((a, b) =>
      a.z.happenedAt < b.z.happenedAt
        ? 1
        : a.z.happenedAt > b.z.happenedAt
          ? -1
          : 0,
    )
    .map(({ z, nr }) => ({
      id: z.id,
      art: chronikArt(z),
      zugang: z.art === "zugang",
      playerId: z.playerId,
      name: z.name,
      saisonNr: nr,
      wann: chronikFenster(z, mitteSpieltag),
      gegenueberId: z.vonAn.teamId,
      gegenueber: z.vonAn.text,
      mwDamals: z.mwDamals,
      betrag: z.art === "zugang" ? -z.abloese : (z.netto ?? z.abloese),
      kaderaufbau: z.kaderaufbau === true,
    }));
  // Draft, Startkader und Startphase-Käufe vor Spieltag 1 sind Kaderaufbau aus dem Startbudget, kein Transfer (Chris, 18.11.): sie stehen in der Chronik, zählen aber nicht in den Saldo.
  const echte = transfers.filter((t) => t.art !== "Draft" && !t.kaderaufbau);
  const saldoNr = new Map<number, number>();
  for (const t of echte)
    saldoNr.set(t.saisonNr, r2((saldoNr.get(t.saisonNr) ?? 0) + t.betrag));
  const laufendNr = saisonNr(gameState.season?.id ?? "");
  const jetztLaeuft = !gameState.season?.isCompleted;
  return {
    transfers,
    echte,
    saldoJeSaison: [...saldoNr.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([nr, saldo]) => ({ nr, laufend: nr === laufendNr && jetztLaeuft, saldo })),
    saldoGesamt: saldoNr.size > 0 ? r2([...saldoNr.values()].reduce((a, b) => a + b, 0)) : null,
  };
}

export function baueTeamFinanzen(
  e: Pick<
    TeamReiterEingabe,
    "gameState" | "data" | "standRows" | "viewerOwnerId"
  >,
): TeamFinanzen {
  const { gameState, data, standRows, viewerOwnerId } = e;
  const teamId = data.teamId;
  const stand = standRows.find((r) => r.teamId === teamId) ?? null;
  const sichtZeile = finanzSichtFuerTeam(
    gameState,
    viewerOwnerId,
    teamId,
    { kasse: stand?.cash, gehalt: stand?.salaryTotal },
    {},
  );
  const sicht = sichtZeile.kasse;
  const exaktJetzt = Boolean(sicht?.exakt);
  const aktuellId = gameState.season?.id ?? "";

  const voll = baueTransferChronik(gameState, teamId, true);
  const oeff = baueTransferChronik(gameState, teamId, false);
  const jeSaisonVoll = voll.filter(
    (s): s is ChronikSaison & { seasonId: string } => s.seasonId !== null,
  );
  const jeSaisonOeff = oeff.filter(
    (s): s is ChronikSaison & { seasonId: string } => s.seasonId !== null,
  );

  const saisons: FinSaison[] = [];
  for (const s of jeSaisonVoll) {
    if (s.seasonId === aktuellId && !gameState.season?.isCompleted) continue;
    if (s.guv.einSumme === 0 && s.guv.ausSumme === 0) continue;
    saisons.push({
      nr: s.nr,
      seasonId: s.seasonId,
      ein: s.guv.einSumme,
      aus: s.guv.ausSumme,
      ergebnis: s.guv.ergebnis,
      transferSaldo: s.transferSaldo,
    });
  }

  const laufendVoll =
    jeSaisonVoll.find((s) => s.seasonId === aktuellId) ?? null;
  const laufendOeff =
    jeSaisonOeff.find((s) => s.seasonId === aktuellId) ?? null;
  const quelleLaufend = exaktJetzt ? laufendVoll : laufendOeff;
  const zuQuelle = (z: ChronikGuvZeile): FinQuelle => ({
    id: z.id,
    label: z.label,
    hover: z.hover,
    wert: z.wert,
  });

  const { transfers, echte, saldoJeSaison, saldoGesamt } = baueTransferListe(gameState, jeSaisonOeff);
  const laufendNrJetzt = saisonNr(aktuellId);
  const erloese = r2(
    echte
      .filter((t) => !t.zugang && t.saisonNr === laufendNrJetzt)
      .reduce((a, t) => a + t.betrag, 0),
  );
  const ausgaben = r2(
    -echte
      .filter((t) => t.zugang && t.saisonNr === laufendNrJetzt)
      .reduce((a, t) => a + t.betrag, 0),
  );
  const oeffentlich = (id: string, label: string, wert: number): FinQuelle[] =>
    wert === 0
      ? []
      : [
          {
            id,
            label,
            hover:
              "Öffentliche Ablösen dieser Saison (Draft und Startkader zählen nicht als Transfer).",
            wert,
          },
        ];

  let arena: TeamFinanzen["arena"] = null;
  if (arenaAktiv(gameState)) {
    const a = holeArenaStand(gameState, teamId);
    const plaetze = Object.values(a.plaetze).reduce((x, y) => x + y, 0);
    const spiele = a.heimspiele.filter((h) => h.seasonId === a.seasonId);
    let genutzt = 0;
    let kap = 0;
    for (const h of spiele) {
      for (const b of Object.keys(h.plaetze) as Array<keyof typeof h.plaetze>) {
        genutzt += h.plaetze[b] * h.auslastung[b];
        kap += h.plaetze[b];
      }
    }
    arena = { plaetze, auslastung: kap > 0 ? genutzt / kap : null };
  }
  const vertragSp = getTeamSponsorContract(gameState, teamId);

  const kasseModell = kasseSicht(sicht);
  const gehaltAnzeige = sichtZeile.gehalt
    ? sichtZeile.gehalt.exakt
      ? sichtZeile.gehalt.wert != null
        ? String(r1(sichtZeile.gehalt.wert)).replace(".", ",")
        : null
      : sichtZeile.gehalt.spanneText
    : null;

  return {
    kopf: baueFinKopf(e, kasseModell, exaktJetzt, gehaltAnzeige, saisons),
    saisons,
    laufendNr: laufendVoll ? laufendVoll.nr : null,
    quellenEin: exaktJetzt
      ? (quelleLaufend?.guv.ein ?? []).map(zuQuelle)
      : oeffentlich("abloeseVerkauf", "Transfererlöse", erloese),
    quellenAus: exaktJetzt
      ? (quelleLaufend?.guv.aus ?? []).map(zuQuelle)
      : oeffentlich("abloeseKauf", "Transferausgaben", ausgaben),
    quellenNebel: !exaktJetzt,
    ergebnisBisher: exaktJetzt && laufendVoll ? laufendVoll.guv.ergebnis : null,
    kasse: kasseSicht(sicht),
    gehaltText: sichtZeile.gehalt ? (sichtZeile.gehalt.exakt ? (sichtZeile.gehalt.wert != null ? String(r1(sichtZeile.gehalt.wert)).replace(".", ",") : null) : sichtZeile.gehalt.spanneText) : null,
    kaderwert: kaderwertAnzeigeFuer(gameState, teamId) ?? stand?.marketValueTotal ?? data.marketValueTotal ?? null,
    kaderwertSpanne: scoutKaderwertSpanneFuer(gameState, teamId),
    transfers,
    saldoJeSaison,
    saldoGesamt,
    zugaenge: echte.filter((t) => t.zugang).length,
    abgaenge: echte.filter((t) => !t.zugang).length,
    arena,
    sponsor: vertragSp
      ? {
          name: vertragSp.name,
          laufzeit:
            typeof vertragSp.seasonsRemaining === "number"
              ? vertragSp.seasonsRemaining
              : null,
        }
      : null,
  };
}
