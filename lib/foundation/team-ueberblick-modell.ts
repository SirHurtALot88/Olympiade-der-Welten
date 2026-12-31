/**
 * TEAMPROFIL „ÜBERBLICK“ FÜR FREMDE TEAMS (19.12., Scheibe 1; Mockup `public/mockups/schatten-ligen-teamprofil-19-12.html`).
 *
 * Reine Anzeige-Rechnung, bucht nichts und berührt die Wertung nicht. KEINE neue Rechenstelle für Zahlen: alles kommt aus den
 * vorhandenen Funktionen (Saisonstand-Zeile, Bilanz, Finanz-Vergleich mit Nebel, Transferchronik, Rangmaschine, Stufenfarbe).
 * - Platz, Punkte, Verhältnis (Differenz), Kaderwert, Gehälter: `TeamManagementSnapshotRow` (dieselbe Zeile wie der Saisonstand).
 * - Bilanz: `summiereSaisonBilanz` (3P-2P-U-N).
 * - Kasse und Gehaltssumme fremder Teams: `baueFinanzVergleich` (Nebel-Spanne, nie der wahre Wert).
 * - Stärkste Disziplin je Spieler und beste Spieler je Disziplin: Eignungswerte nur in der Nebel-Sichtbarkeit des Betrachters
 *   (`nebelStufeFuer`, `sichtbarerWert`): Sortierung nach dem unteren Rand der Stufe, nie nach dem wahren Wert.
 * - Gehalt je Spieler: exakt nur bei Stufe 2, sonst die 4er-Stufe (`gehaltsStufe4`).
 * Mehrspieler: „fremd“ heißt „der Betrachter darf das Team nicht steuern“; der Betrachter-Besitzer kommt vom Aufrufer.
 */
import { kaderwertAnzeigeFuer } from "@/lib/foundation/kader-wert-anzeige";
import type { Discipline, GameState } from "@/lib/data/olyDataTypes";
import { baueFinanzVergleich } from "@/lib/finance/finanz-vergleich";
import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import type { TeamDisciplineRankRowCore } from "@/lib/foundation/team-discipline-rank-engine";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import type { OvrSicht } from "@/lib/foundation/ovr-sicht";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { marktwertAnzeigeMitte, marktwertAnzeigeText } from "@/lib/marktwert/marktwert-anzeige";
import { scoutFremdSichtFuer, scoutKaderwertSpanneFuer, spannenText } from "@/lib/scouting/scout-fremd";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import { achseDerDisziplin, heutigeDisziplinIds, ligaFeldJeKader, sichtbarerWert, type NebelStufe, type TeamAchse } from "@/lib/foundation/team-seite-modell";
import { stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";
import { formatSpanne, gehaltsStufe4 } from "@/lib/foundation/team-seiten-ansichten";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { baueTransferChronik, chronikArt, chronikFenster, chronikMitteSpieltag, saisonNr } from "@/lib/foundation/transfer-chronik";
import { nebelStufeFuer } from "@/lib/training/trainings-vorlieben-sicht";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { formatLeagueTierLabel } from "@/lib/season/league-history";
import { isLeagueSplitActive } from "@/lib/season/league-split";
import { beschreibeBilanz, formatiereBilanz, summiereSaisonBilanz, type SaisonBilanz } from "@/lib/standings/standings-bilanz";

export const UEBERBLICK_GEFAEHRLICH = 3;
export const UEBERBLICK_TRANSFERS = 4;
/** Zeilen der „Tabelle um das Team“: zwei davor, zwei danach. */
export const UEBERBLICK_TABELLE_RADIUS = 2;

export type UeberblickDisziplin = {
  id: string;
  name: string;
  text: string;
  /** Exakter Wert, Mitte der Scouting-Spanne oder Untergrenze im Nebel; danach richten sich Reihenfolge und Stufenfarbe. */
  sortWert: number;
  /** Spanne bzw. Nebel: das Kästchen ist gestrichelt. */
  nebel?: boolean;
  /** Stufengrenzen der Skala „Liga“ (beste sechs je Kader); nur an den gezeigten stärksten Disziplinen. */
  grenzen?: number[] | null;
};

export type UeberblickKaderZeile = {
  playerId: string;
  activePlayerId: string;
  name: string;
  className: string | null;
  race: string | null;
  portraitUrl: string | null;
  portraitInitials: string;
  ovr: number | null;
  /** Fremder Spieler im Spannen-Spiel: Stärke-Spanne; `ovr` ist dann nur ihre Mitte (Reihenfolge, Farbe). */
  ovrText: string | null;
  /** OVR in der Liga des Teams (zweite Zahl, mit Sternchen); `null` ohne Ligatrennung. */
  ovrLiga: number | null;
  pps: number | null;
  mvs: number | null;
  /** Liga-Rang nach OVR für den Kartenrahmen (Bilderansicht); `null` bei verdeckten Spielern, der Rahmen verriete den wahren Wert. */
  ovrRang: number | null;
  staerkste: UeberblickDisziplin | null;
  zweitStaerkste: UeberblickDisziplin | null;
  marktwert: number | null;
  /** Fremder Spieler im Spannen-Spiel: Marktwert-Spanne wie in Profil und Liste; `marktwert` ist dann ihr unterer Rand (Sortieren). */
  marktwertText: string | null;
  /** Gehalt je Saison als Text: exakt bei Stufe 2, sonst die 4er-Stufe („4–8“). */
  gehaltText: string | null;
  restSaisons: number | null;
  /** Nummer der letzten Saison des Vertrags („bis S5“); `null` ohne Laufzeit. */
  vertragBisSaison: number | null;
  laeuftAus: boolean;
  /** Gehört zu den sechs Besten des Kaders nach OVR (zählt für die Kaderstärke). */
  beste6: boolean;
};

export type UeberblickTabellenZeile = {
  teamId: string;
  name: string;
  rang: number | null;
  punkte: number | null;
  diff: number | null;
  ist: boolean;
};

export type UeberblickTransfer = {
  id: string;
  art: "Draft" | "Kauf" | "Ablösefrei" | "Verkauf" | "Vertragsende";
  zugang: boolean;
  playerId: string;
  name: string;
  saisonNr: number;
  /** Wann in der Saison: „Vor Saison“, „Saisonmitte“, „Nach Saison“ oder „ST n“. */
  wann: string;
  gegenueber: string;
  abloese: number;
  mwDamals: number;
};

export type UeberblickDisziplinStaerke = {
  id: string;
  name: string;
  achse: TeamAchse;
  /** Rang des Kaders in der eigenen Liga (1 = bester); `null` ohne Rangzeile. */
  rang: number | null;
  /** Unser Rang (Team des Betrachters) im selben Feld; `null` ohne Vergleich. */
  wirRang: number | null;
  /** Rang dieses Teams im Vergleichsfeld: wie `rang`, bei anderer Liga der Rang unter allen Teams. */
  duellRang: number | null;
  besterSpieler: { playerId: string; name: string; portraitUrl: string | null; portraitInitials: string } | null;
};

export type TeamUeberblickModell = {
  /** Fremde Spieler nur als Spanne (Spannen-Spiel): dann heißt die Spalte „Stärke“. */
  verdeckt: boolean;
  /** Vergleichsfeld für die Farbe der Stärke-Mitte; leer, wenn nichts verdeckt ist. */
  staerkeFeld: number[];
  teamId: string;
  teamName: string;
  ligaName: string | null;
  platz: number | null;
  punkte: number | null;
  vorsaison: { platz: number | null; ligaName: string | null } | null;
  bilanz: { text: string; hover: string } | null;
  /** Summe der Duell-Differenzen (heutige Quelle des Punkteverhältnisses). */
  verhaeltnis: number | null;
  kasse: { exakt: boolean; text: string | null; wert: number | null; rang: number | null };
  kaderwert: number | null;
  /** Spannen-Spiel: Kaderwert als Spanne; `kaderwert` ist dann nur ihre Mitte (Rang). */
  kaderwertText: string | null;
  kaderwertRang: number | null;
  ligaTeams: number;
  /** Beide OVR-Zahlen (absolut und in der Liga) mit ihren Vergleichsfeldern; leere Felder = keine Farbe. */
  ovrSicht: OvrSicht;
  /** Zahl der Teams der eigenen Liga: Vergleichsfeld fuer die Raenge der Disziplinen (1 bis `ligaGroesse`). */
  ligaGroesse: number;
  gehalt: { exakt: boolean; text: string | null; wert: number | null };
  spielerZahl: number;
  kader: UeberblickKaderZeile[];
  gefaehrlichste: UeberblickKaderZeile[];
  tabelle: UeberblickTabellenZeile[];
  transfers: UeberblickTransfer[];
  transferSaldo: number | null;
  /** Anzahl aller Wechsel (alle Saisons), auf die sich `transferSaldo` bezieht; die Liste zeigt nur die letzten. */
  transferAnzahl: number;
  staerken: UeberblickDisziplinStaerke[];
  /** Vergleich mit dem Team des Betrachters; `alleTeams`: andere Liga, dann zählt das Feld aller `feld` Teams. */
  duell: { alleTeams: boolean; feld: number } | null;
  heuteDisziplinIds: string[];
};

export type TeamUeberblickEingabe = {
  gameState: GameState;
  data: TeamDetailDrawerData;
  standRows: readonly TeamManagementSnapshotRow[];
  /** Das Team des Betrachters (`activeManagerTeamId`): bestimmt den Scouting-Nebel. */
  meinTeamId: string | null;
  /** Der angemeldete Besitzer (`effectiveActiveOwnerId`): bestimmt, welche Kassen exakt stehen. */
  viewerOwnerId: string | null;
  /** Beide OVR-Zahlen (absolut und in der Liga, `baueOvrSicht`); leer ohne Bewertungen. */
  ovrSicht: OvrSicht;
  /** Rangzeilen der eigenen Liga je Team (`buildTeamDisciplineRankRowsFromGameState(…, "scoped")`). */
  rangLiga: ReadonlyMap<string, TeamDisciplineRankRowCore>;
  /** Ränge unter allen Teams; nur nötig, wenn der Betrachter in einer anderen Liga spielt. */
  rangAlle?: ReadonlyMap<string, TeamDisciplineRankRowCore>;
  /** Disziplinen in Saisonstand-Reihenfolge. */
  disziplinen: readonly Discipline[];
};

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/** Besser = größer; Gleichstand nach Name, damit die Reihenfolge nichts Verdecktes verrät. */
function vergleicheDisziplin(a: UeberblickDisziplin, b: UeberblickDisziplin): number {
  return b.sortWert - a.sortWert || a.name.localeCompare(b.name, "de");
}

export function baueTeamUeberblick(eingabe: TeamUeberblickEingabe): TeamUeberblickModell {
  const { gameState, data, standRows, meinTeamId, viewerOwnerId } = eingabe;
  const teamId = data.teamId;
  const stand = standRows.find((r) => r.teamId === teamId) ?? null;
  const split = isLeagueSplitActive(gameState);
  const liga = split ? ligaDerSaisonVon(gameState, teamId) : null;
  const ligaName = liga ? formatLeagueTierLabel(liga) : null;
  const ligaZeilen = split ? standRows.filter((r) => ligaDerSaisonVon(gameState, r.teamId) === liga) : [...standRows];

  /* ---- Kopf ---- */
  const bilanzen: Map<string, SaisonBilanz> | null = summiereSaisonBilanz(gameState, gameState.season.id);
  const bilanz = bilanzen?.get(teamId) ?? null;

  const standVon = new Map(standRows.map((r) => [r.teamId, r] as const));
  const vergleich = baueFinanzVergleich(gameState, viewerOwnerId, {
    kasse: (id) => standVon.get(id)?.cash,
    gehalt: (id) => standVon.get(id)?.salaryTotal,
  });
  const sicht = vergleich.byTeamId.get(teamId);
  const kasse = sicht?.kasse ?? null;
  const gehalt = sicht?.gehalt ?? null;

  // Spannen-Spiel: Kaderwert des fremden Teams nur als Summe der sichtbaren Spannen; der Rang dann aus den Spannenmitten.
  const kaderwertSpanne = scoutKaderwertSpanneFuer(gameState, teamId);
  const kaderwert = kaderwertSpanne ? marktwertAnzeigeMitte(kaderwertSpanne) : (kaderwertAnzeigeFuer(gameState, teamId) ?? stand?.marketValueTotal ?? data.marketValueTotal ?? null);
  const vergleichsWert = (r: TeamManagementSnapshotRow): number | null => {
    if (!kaderwertSpanne) return kaderwertAnzeigeFuer(gameState, r.teamId) ?? r.marketValueTotal ?? null;
    const spanne = scoutKaderwertSpanneFuer(gameState, r.teamId);
    return spanne ? marktwertAnzeigeMitte(spanne) : (r.marketValueTotal ?? null);
  };
  const kaderwertRang = endlich(kaderwert)
    ? 1 + ligaZeilen.filter((r) => r.teamId !== teamId && (vergleichsWert(r) ?? -Infinity) > kaderwert).length
    : null;

  const letzte = stand && stand.historicalLastSeasonRank != null ? stand.historicalPointsBySeason.at(-1) ?? null : null;
  const vorsaison = stand && stand.historicalLastSeasonRank != null
    ? { platz: stand.historicalLastSeasonRank, ligaName: letzte?.leagueTier ? formatLeagueTierLabel(letzte.leagueTier) : null }
    : null;

  /* ---- Kader ---- */
  const stufeVon = (playerId: string): NebelStufe => (meinTeamId ? nebelStufeFuer(gameState, meinTeamId, playerId) : 0);
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const disziplinName = new Map(eingabe.disziplinen.map((d) => [d.id, d.name] as const));

  // Spannen-Spiel: fremde Spieler nur als Spanne (dieselbe wie im Profil), Reihenfolge nach der Mitte.
  const sichtVon = (playerId: string) => {
    const spieler = spielerVon.get(playerId);
    return spieler ? scoutFremdSichtFuer(gameState, meinTeamId, spieler) : null;
  };

  const disziplinenVon = (playerId: string): UeberblickDisziplin[] => {
    const spieler = spielerVon.get(playerId);
    if (!spieler) return [];
    const stufe = stufeVon(playerId);
    const liste: UeberblickDisziplin[] = [];
    const spannen = sichtVon(playerId)?.disziplinen;
    for (const [id, wert] of Object.entries(spieler.disciplineRatings ?? {})) {
      if (!endlich(wert)) continue;
      const d = spannen?.[id];
      if (spannen && !d) continue;
      if (d) {
        liste.push({ id, name: disziplinName.get(id) ?? id, text: spannenText(d), sortWert: spanneMitte(d), nebel: true });
        continue;
      }
      const sicht = sichtbarerWert(wert, stufe);
      liste.push({ id, name: disziplinName.get(id) ?? id, text: sicht.text, sortWert: sicht.sortWert, nebel: stufe < 2 });
    }
    return liste.sort(vergleicheDisziplin);
  };

  // Vergleichsfeld „Liga“ je Disziplin. Verdeckt ohne den gezeigten Spieler selbst (wie im Profil): sonst verschöbe sein wahrer Wert die Grenzen.
  const grenzenCache = new Map<string, number[] | null>();
  const grenzenFuer = (disziplinId: string, ohnePlayerId: string | null): number[] | null => {
    const key = `${disziplinId}|${ohnePlayerId ?? ""}`;
    let g = grenzenCache.get(key);
    if (g === undefined) {
      g = stufe7GrenzenAusFeld(
        ligaFeldJeKader(gameState, teamId, (id) => (id === ohnePlayerId ? null : spielerVon.get(id)?.disciplineRatings?.[disziplinId])),
      );
      grenzenCache.set(key, g);
    }
    return g;
  };
  const mitFarbe = (d: UeberblickDisziplin | undefined, playerId: string): UeberblickDisziplin | null =>
    d ? { ...d, grenzen: grenzenFuer(d.id, d.nebel ? playerId : null) } : null;

  const jetzt = saisonNr(gameState.season?.id);
  const staerkeVon = new Map(data.players.map((p) => [p.playerId, sichtVon(p.playerId)] as const));
  const verdeckt = [...staerkeVon.values()].some((x) => x != null);
  const mwVerdecktVon = (playerId: string) => {
    const anzeige = staerkeVon.get(playerId) ? spielerVon.get(playerId)?.marktwertAnzeige : null;
    return anzeige && !anzeige.exakt ? anzeige : null;
  };
  const ovrVon = (p: (typeof data.players)[number]) => {
    const sicht = staerkeVon.get(p.playerId);
    return !sicht ? p.ovr : sicht.staerke ? spanneMitte(sicht.staerke) : null;
  };
  const nachOvr = [...data.players].sort(
    (a, b) => (ovrVon(b) ?? -1) - (ovrVon(a) ?? -1) || (verdeckt ? (b.pps ?? -1) - (a.pps ?? -1) : 0) || a.name.localeCompare(b.name, "de"),
  );
  const beste6 = new Set(nachOvr.slice(0, 6).map((p) => p.playerId));

  const kader: UeberblickKaderZeile[] = nachOvr.map((p) => {
    const dz = disziplinenVon(p.playerId);
    const stufe = stufeVon(p.playerId);
    const roh = p.salary;
    return {
      playerId: p.playerId,
      activePlayerId: p.activePlayerId,
      name: p.name,
      className: p.className,
      race: p.race,
      portraitUrl: p.portraitUrl,
      portraitInitials: p.portraitInitials,
      ovr: ovrVon(p),
      ovrText: staerkeVon.get(p.playerId) ? (staerkeVon.get(p.playerId)!.staerke ? spannenText(staerkeVon.get(p.playerId)!.staerke!) : "?") : null,
      ovrLiga: !staerkeVon.get(p.playerId) && p.ovr != null ? (eingabe.ovrSicht.liga.get(p.playerId) ?? null) : null,
      pps: p.pps,
      mvs: p.mvs,
      ovrRang: staerkeVon.get(p.playerId) ? null : (p.ovrRank ?? null),
      staerkste: mitFarbe(dz[0], p.playerId),
      zweitStaerkste: mitFarbe(dz[1], p.playerId),
      marktwert: mwVerdecktVon(p.playerId)?.von ?? p.marketValue,
      marktwertText: mwVerdecktVon(p.playerId) ? marktwertAnzeigeText(mwVerdecktVon(p.playerId)!, 0) : null,
      gehaltText: endlich(roh) ? (stufe >= 2 ? String(Math.round(roh * 10) / 10).replace(".", ",") : formatSpanne(gehaltsStufe4(roh))) : null,
      restSaisons: p.contractLength,
      vertragBisSaison: vertragsEndSaisonFuerSpieler(gameState, p.playerId, data.teamId),
      laeuftAus: (p.contractLength ?? 99) <= 1,
      beste6: beste6.has(p.playerId),
    };
  });

  /* Am gefährlichsten: meiste PP der Saison; zu Saisonbeginn (alle 0) entscheidet der OVR. */
  const gefaehrlichste = [...kader]
    .sort((a, b) => (b.pps ?? -1) - (a.pps ?? -1) || (b.ovr ?? -1) - (a.ovr ?? -1) || a.name.localeCompare(b.name, "de"))
    .slice(0, UEBERBLICK_GEFAEHRLICH);

  /* ---- Tabelle um das Team ---- */
  const sortiert = ligaZeilen
    .filter((r) => r.rank != null)
    .sort((a, b) => (a.rank as number) - (b.rank as number) || a.teamName.localeCompare(b.teamName, "de"));
  const idx = sortiert.findIndex((r) => r.teamId === teamId);
  const von = Math.max(0, Math.min(idx - UEBERBLICK_TABELLE_RADIUS, sortiert.length - (2 * UEBERBLICK_TABELLE_RADIUS + 1)));
  const tabelle: UeberblickTabellenZeile[] =
    idx < 0
      ? []
      : sortiert.slice(von, von + 2 * UEBERBLICK_TABELLE_RADIUS + 1).map((r) => ({
          teamId: r.teamId,
          name: r.teamName,
          rang: r.rank,
          punkte: r.points,
          diff: r.verhaeltnis,
          ist: r.teamId === teamId,
        }));

  /* ---- Letzte Transfers (öffentliche Ablösen; Kasse und GuV bleiben beim eigenen Team) ---- */
  const chronik = baueTransferChronik(gameState, teamId, false);
  const jeSaison = chronik.filter((s) => s.seasonId !== null);
  const transfers: UeberblickTransfer[] = jeSaison
    .flatMap((s) => s.zeilen.map((z) => ({ z, nr: s.nr })))
    .sort((a, b) => (a.z.happenedAt < b.z.happenedAt ? 1 : a.z.happenedAt > b.z.happenedAt ? -1 : 0))
    .slice(0, UEBERBLICK_TRANSFERS)
    .map(({ z, nr }) => ({
      id: z.id,
      art: chronikArt(z),
      zugang: z.art === "zugang",
      playerId: z.playerId,
      name: z.name,
      saisonNr: nr,
      wann: chronikFenster(z, chronikMitteSpieltag(gameState)),
      gegenueber: z.vonAn.text,
      abloese: z.abloese,
      mwDamals: z.mwDamals,
    }));
  const summe = chronik.find((s) => s.seasonId === null) ?? null;
  // Saldo und Anzahl ohne Draft, Startkader und Startphase (Kaderaufbau ist kein Transfer, Chris 20.12.).
  const echteWechsel = (summe?.zeilen ?? []).filter((z) => !z.kaderaufbau).length;
  const hatTransfers = echteWechsel > 0;

  /* ---- Stärken nach Disziplin (Rang des Kaders in der eigenen Liga, bester Spieler) ---- */
  const rangZeile = eingabe.rangLiga.get(teamId) ?? null;
  const ligaGroesse = [...eingabe.rangLiga.values()].filter((z) => (split ? z.league === liga : true)).length || 1;
  const vergleichbar = meinTeamId != null && meinTeamId !== teamId && eingabe.rangLiga.has(meinTeamId);
  const alleTeams = vergleichbar && split && ligaDerSaisonVon(gameState, meinTeamId!) !== liga && eingabe.rangAlle != null;
  const duellFeld = alleTeams ? eingabe.rangAlle! : eingabe.rangLiga;
  const staerken: UeberblickDisziplinStaerke[] = eingabe.disziplinen.map((d) => {
    const rang = rangZeile?.disciplineRanks?.[d.id] ?? null;
    const wirRang = vergleichbar ? (duellFeld.get(meinTeamId!)?.disciplineRanks?.[d.id] ?? null) : null;
    const duellRang = duellFeld.get(teamId)?.disciplineRanks?.[d.id] ?? null;
    let bester: { playerId: string; name: string; sortWert: number } | null = null;
    for (const p of data.players) {
      const eintrag = disziplinenVon(p.playerId).find((x) => x.id === d.id);
      if (!eintrag) continue;
      if (!bester || eintrag.sortWert > bester.sortWert || (eintrag.sortWert === bester.sortWert && p.name.localeCompare(bester.name, "de") < 0)) {
        bester = { playerId: p.playerId, name: p.name, sortWert: eintrag.sortWert };
      }
    }
    const spielerKarte = bester ? data.players.find((p) => p.playerId === bester!.playerId) ?? null : null;
    return {
      id: d.id,
      name: d.name,
      achse: achseDerDisziplin(d),
      rang,
      wirRang,
      duellRang,
      besterSpieler: spielerKarte ? { playerId: spielerKarte.playerId, name: spielerKarte.name, portraitUrl: spielerKarte.portraitUrl, portraitInitials: spielerKarte.portraitInitials } : null,
    };
  });

  return {
    teamId,
    teamName: data.teamName,
    ligaName,
    platz: stand?.rank ?? null,
    punkte: stand?.points ?? null,
    vorsaison,
    bilanz: bilanz ? { text: formatiereBilanz(bilanz), hover: beschreibeBilanz(bilanz) } : null,
    verhaeltnis: stand?.verhaeltnis ?? null,
    kasse: {
      exakt: Boolean(kasse?.exakt),
      text: kasse ? (kasse.exakt ? null : kasse.spanneText) : null,
      wert: kasse?.exakt ? kasse.wert : null,
      rang: sicht?.kasseRang ?? null,
    },
    kaderwert: endlich(kaderwert) ? kaderwert : null,
    kaderwertText: kaderwertSpanne ? marktwertAnzeigeText(kaderwertSpanne, 0) : null,
    kaderwertRang,
    ligaTeams: ligaZeilen.length,
    ovrSicht: eingabe.ovrSicht,
    verdeckt,
    // Farbe verdeckter Spieler: die Mitte gegen das Stärke-Feld der Liga (beste sechs je Kader).
    staerkeFeld: verdeckt ? ligaFeldJeKader(gameState, teamId, (id) => potenzialAnzeigeFuer(gameState, id)?.staerke) : [],
    ligaGroesse,
    gehalt: {
      exakt: Boolean(gehalt?.exakt),
      text: gehalt ? (gehalt.exakt ? null : gehalt.spanneText) : null,
      wert: gehalt?.exakt ? gehalt.wert : null,
    },
    spielerZahl: data.players.length,
    kader,
    gefaehrlichste,
    tabelle,
    transfers,
    transferSaldo: hatTransfers ? (summe?.transferSaldo ?? null) : null,
    transferAnzahl: echteWechsel,
    staerken,
    duell: vergleichbar ? { alleTeams, feld: duellFeld.size } : null,
    heuteDisziplinIds: [...heutigeDisziplinIds(gameState)],
  };
}
