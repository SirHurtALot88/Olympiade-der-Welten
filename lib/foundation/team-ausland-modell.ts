/**
 * TEAMSEITE DER AUSLANDSKLUBS (2.1.27, Chris: „diese Teamseite … kann man ja auch bei Auslandsteams zeigen“).
 *
 * KEINE zweite Teamseite: dieses Modul füllt dieselben Modelle wie für unsere fremden Teams (`team-ueberblick-modell.ts`, `team-reiter-modell.ts`),
 * gerechnet auf einer SICHT, in der die Klubs als Teams mit Kader erscheinen (`baueAuslandSicht`). Reine Anzeige, die Sicht wird NIE gespeichert.
 * Finanzen und Wechsel unter Auslandsklubs kommen aus der Mitschrift `auslands-chronik.ts` (ab dem ersten Fenster nach dem Einbau). Was es nicht gibt
 * (PP je Disziplin, MVS, Arena, Sponsor), bleibt leer und wird von der Seite weggelassen. Nebel wie bei unseren fremden Teams.
 */
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { getRosterEntryDisplayMarketValue } from "@/lib/foundation/tabs/season-stand-render-helpers";
import { buildPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import type { TeamDetailDrawerData, TeamDetailDrawerPlayerCard } from "@/lib/foundation/team-detail-drawer-types";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import { baueTransferListe, type TeamFinanzen } from "@/lib/foundation/team-reiter-modell";
import { baueTeamUeberblick, type TeamUeberblickModell } from "@/lib/foundation/team-ueberblick-modell";
import { buildOrderedFoundationDisciplines } from "@/lib/foundation/tabs/teams-ui-helpers";
import { baueTransferChronik } from "@/lib/foundation/transfer-chronik";
import { wechselKlubs } from "@/lib/foundation/wechsel-wege";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { CHRONIK_FELDER } from "@/lib/schatten/auslands-chronik";
import { baueAuslandSicht, istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { kaderwertAnzeigeFuer } from "@/lib/foundation/kader-wert-anzeige";
import { ligaDesKlubs } from "@/lib/schatten/ausland-liga";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { weltKlub, weltKontinente, weltSpielerStand, weltTabelle, weltWeg, type WeltKontinent, type WeltWegZeile } from "@/lib/schatten/schatten-anzeige";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

export type AuslandTeamSeite = {
  klubId: string;
  /** Sicht mit den Klubs der Liga als Teams; nur zum Anzeigen. */
  sicht: GameState;
  data: TeamDetailDrawerData;
  modell: TeamUeberblickModell;
  kontinent: WeltKontinent;
  ligaName: string;
  ergebnisse: WeltWegZeile[];
  /** Plätze abgeschlossener Saisons (älteste zuerst), Platz in der Liga der jeweiligen Saison. */
  fruehereSaisons: Array<{ saison: number; platz: number }>;
};

/** `null` ohne Auslandswelt oder bei unbekannter Kennung. */
export function baueAuslandTeamSeite(input: {
  gameState: GameState;
  klubId: string;
  meinTeamId: string | null;
  viewerOwnerId: string | null;
}): AuslandTeamSeite | null {
  const { gameState, klubId, meinTeamId, viewerOwnerId } = input;
  const welt = gameState.schattenWelt;
  const stamm = istAuslandKlubId(klubId) ? weltKlub(klubId) : null;
  const klub = welt?.teams.find((t) => t.id === klubId);
  if (!welt || !stamm || !klub) return null;
  const kontinent = weltKontinente(gameState).find((k) => k.id === stamm.kontinent);
  if (!kontinent) return null;
  const saison = parseSeasonNumber(gameState.season.id);
  const stufe = ligaDesKlubs(welt, stamm, saison);
  const ligaName = kontinent.ligen.find((l) => l.stufe === stufe)?.name ?? `Liga ${stufe}`;
  const { zeilen, gewertet } = weltTabelle(gameState, kontinent.id, stufe);

  // Die Klubs der Liga als Teams (für Tabelle, Kaderwert-Rang und Disziplin-Ränge).
  let ligaSicht = gameState;
  for (const z of zeilen) ligaSicht = baueAuslandSicht(ligaSicht, z.klubId);
  // Wechsel aus Sicht des Klubs: Käufer und Verkäufer eingesetzt, und der Betrag ist die Ablöse (der gebuchte Netto-Wert gilt nur der Gegenseite).
  ligaSicht = {
    ...ligaSicht,
    transferHistory: [...auslandsHistorie(gameState, klubId), ...(gameState.transferHistory ?? []).map((t): TransferHistoryEntry => {
      const k = wechselKlubs(gameState, t);
      if (k.vonId !== klubId && k.anId !== klubId) return t;
      return { ...t, fromTeamId: k.vonId, toTeamId: k.anId, netCashImpact: null, buyoutCost: null, vermittlerGebuehr: null, vorabBezahlt: null };
    })],
  };

  // Bewertungen wie im Spielerprofil eines Auslandsspielers: unsere Welt plus genau dieser Klub.
  const klubSicht = baueAuslandSicht(gameState, klubId);
  const ids = klub.spieler.map((v) => v.p);
  const ratings = buildPlayerRatingContractMap(klubSicht, undefined, { ignoreFreeze: true, outputOnlyPlayerIds: ids });

  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kaderVon = (teamId: string) => ligaSicht.rosters.filter((r) => r.teamId === teamId);
  const players: TeamDetailDrawerPlayerCard[] = kaderVon(klubId).flatMap((eintrag) => {
    const p = spielerVon.get(eintrag.playerId);
    if (!p) return [];
    const portrait = getPlayerPortraitMediaModel(p);
    const rating = ratings.get(p.id);
    return [
      {
        playerId: p.id,
        activePlayerId: eintrag.id,
        name: p.name,
        portraitUrl: portrait.thumbSrc ?? portrait.src,
        portraitInitials: portrait.initials,
        className: p.className ?? null,
        race: p.race ?? null,
        ovr: rating?.ovrNormalized ?? null,
        ovrRank: null,
        mvs: null,
        pps: weltSpielerStand(gameState, p.id)?.pp ?? null,
        marketValue: getRosterEntryDisplayMarketValue(eintrag, p),
        salary: eintrag.salary ?? null,
        contractLength: eintrag.contractLength ?? null,
      } as TeamDetailDrawerPlayerCard,
    ];
  });

  const standRows = zeilen.map((z) => {
    const kader = kaderVon(z.klubId);
    return {
      teamId: z.klubId,
      teamName: z.name,
      rank: z.platz,
      points: gewertet ? z.punkte : 0,
      verhaeltnis: gewertet ? z.verhaeltnis : null,
      cash: welt.teams.find((t) => t.id === z.klubId)?.kasse ?? null,
      salaryTotal: kader.reduce((s, r) => s + (r.salary ?? 0), 0),
      marketValueTotal: kader.reduce((s, r) => {
        const p = spielerVon.get(r.playerId);
        return s + (p ? (getRosterEntryDisplayMarketValue(r, p) ?? 0) : 0);
      }, 0),
      historicalLastSeasonRank: z.platzVorsaison,
      historicalPointsBySeason: [],
    } as unknown as TeamManagementSnapshotRow;
  });
  const eigeneZeile = standRows.find((r) => r.teamId === klubId);

  const data = {
    teamId: klubId,
    teamName: stamm.name,
    shortCode: stamm.kuerzel,
    players,
    marketValueTotal: kaderwertAnzeigeFuer(ligaSicht, klubId) ?? eigeneZeile?.marketValueTotal ?? null,
  } as unknown as TeamDetailDrawerData;

  const disziplinen = buildOrderedFoundationDisciplines(gameState.disciplines);
  const nurLiga: GameState = { ...ligaSicht, teams: ligaSicht.teams.filter((t) => zeilen.some((z) => z.klubId === t.teamId)) };
  const rang = new Map(buildTeamDisciplineRankRowsFromGameState(nurLiga, disziplinen, "combined").map((z) => [z.teamId, z] as const));

  const roh = baueTeamUeberblick({
    gameState: ligaSicht,
    data,
    standRows,
    meinTeamId,
    viewerOwnerId,
    ovrSicht: { absFeld: [...ratings.values()].flatMap((r) => (r.ovrNormalized != null ? [r.ovrNormalized] : [])), liga: new Map(), ligaFeld: [], ligaName: null },
    rangLiga: rang,
    disziplinen,
  });
  const zeile = zeilen.find((z) => z.klubId === klubId);
  const modell: TeamUeberblickModell = {
    ...roh,
    ligaName,
    ligaTeams: zeilen.length,
    ligaGroesse: zeilen.length,
    duell: null,
    vorsaison: zeile?.platzVorsaison != null ? { platz: zeile.platzVorsaison, ligaName: null } : null,
    bilanz: zeile
      ? {
          text: `${zeile.siege3}-${zeile.siege2}-${zeile.remis}-${zeile.niederlagen}`,
          hover: `${zeile.siege3} Siege mit 3 Punkten, ${zeile.siege2} Siege mit 2 Punkten, ${zeile.remis} Unentschieden, ${zeile.niederlagen} Niederlagen`,
        }
      : null,
  };

  return {
    klubId,
    sicht: ligaSicht,
    data,
    modell,
    kontinent,
    ligaName,
    ergebnisse: weltWeg(gameState, klubId),
    fruehereSaisons: fruehereSaisons(gameState, klubId),
  };
}

/** Die mitgeschriebenen Wechsel des Klubs (`auslands-chronik.ts`) in der Form der Transfer-Historie; nur zum Anzeigen. */
function auslandsHistorie(gameState: GameState, klubId: string): TransferHistoryEntry[] {
  const chronik = gameState.schattenWelt?.chronik;
  const ich = SCHATTEN_STAMM.findIndex((s) => s.id === klubId);
  if (!chronik || ich < 0) return [];
  const mitte = mittelSpieltagNummer(gameState) ?? 10;
  const vertrag = new Map(gameState.schattenWelt!.teams.flatMap((t) => t.spieler.map((v) => [v.p, v] as const)));
  return chronik.wechsel.flatMap(([saison, wann, playerId, von, an, abloese, mw], i): TransferHistoryEntry[] => {
    if (von !== ich && an !== ich) return [];
    const v = vertrag.get(playerId);
    return [
      {
        id: `ausland-chronik-${saison}-${wann}-${i}`,
        playerId,
        seasonId: `season-${saison}`,
        seasonLabel: `Saison ${saison}`,
        // Mit Spieltagsnummer, sonst gälte ein Wechsel der Saison 1 als Kaderaufbau vor dem Start.
        matchdayId: `matchday-${wann === 0 ? mitte : gameState.season.matchdayIds?.length || 20}`,
        phase: wann === 1 ? "season_end" : null,
        source: "ausland_chronik",
        // Ohne Käufer und ohne Geld ist der Vertrag ausgelaufen oder aufgelöst.
        transferType: an < 0 && abloese <= 0 ? "contract_exit" : an === ich ? "buy" : "sell",
        fromTeamId: von >= 0 ? SCHATTEN_STAMM[von]!.id : null,
        toTeamId: an >= 0 ? SCHATTEN_STAMM[an]!.id : null,
        fee: abloese,
        salary: v?.g ?? 0,
        marketValue: mw,
        remainingContractLength: v ? Math.max(0, v.e - saison) : 0,
        // Nur zum Ordnen: das Fenster zum Saisonende liegt nach dem zur Mitte.
        happenedAt: `${2000 + saison}-${wann === 0 ? "06" : "12"}-01T00:00:00.000Z`,
      },
    ];
  });
}

export type AuslandFinanzSaison = {
  saison: number;
  kaderwert: number;
  gehaelter: number;
  kasse: number;
  einnahmen: number;
  gehaltGezahlt: number;
  /** Ablösen der Saison aus den Wechseln (Zugänge bzw. Abgänge); `null`, wenn für die Saison noch keine Wechsel zwischen Auslandsklubs mitgeschrieben sind. */
  abloeseEin: number | null;
  abloeseAus: number | null;
};

export type AuslandFinanzen = {
  /** Abgeschlossene Saisons, älteste zuerst (exakt, wie bei unseren fremden Teams). */
  saisons: AuslandFinanzSaison[];
  /** Teuerste Verträge, Gehalt nur so genau wie im Kader (Stufe, solange nicht gescoutet). */
  gehaelter: Array<{ playerId: string; activePlayerId: string; name: string; portraitUrl: string | null; portraitInitials: string; text: string; bis: number }>;
};

const zahlenIn = (text: string) => (text.match(/\d+(?:\.\d{3})*(?:,\d+)?/g) ?? []).map((z) => Number(z.replace(/\./g, "").replace(",", ".")));

export function baueAuslandFinanzen(seite: AuslandTeamSeite): AuslandFinanzen {
  const chronik = seite.sicht.schattenWelt?.chronik;
  const ich = SCHATTEN_STAMM.findIndex((s) => s.id === seite.klubId);
  const saisons = (chronik?.saisons ?? [])
    .map((z): AuslandFinanzSaison => {
      const [kaderwert = 0, gehaelter = 0, kasse = 0, einnahmen = 0, gehaltGezahlt = 0] = z.w.slice(ich * CHRONIK_FELDER, (ich + 1) * CHRONIK_FELDER);
      const wechsel = (seite.sicht.transferHistory ?? []).filter((t) => t.seasonId === `season-${z.saison}` && (t.toTeamId === seite.klubId || t.fromTeamId === seite.klubId));
      const summe = (zu: boolean) => wechsel.filter((t) => (zu ? t.toTeamId === seite.klubId : t.fromTeamId === seite.klubId)).reduce((a, t) => a + t.fee, 0);
      return { saison: z.saison, kaderwert, gehaelter, kasse, einnahmen, gehaltGezahlt, abloeseEin: summe(false), abloeseAus: summe(true) };
    })
    .sort((a, b) => a.saison - b.saison);
  const kader = seite.modell.kader
    .flatMap((z) => {
      const werte = zahlenIn(z.gehaltText ?? "");
      return werte.length ? [{ z, bis: Math.max(...werte), ab: Math.min(...werte) }] : [];
    })
    // Nach der sichtbaren Stufe geordnet, nie nach dem wahren Gehalt.
    .sort((a, b) => b.ab - a.ab || a.z.name.localeCompare(b.z.name));
  return {
    saisons,
    gehaelter: kader.map(({ z, bis }) => ({ playerId: z.playerId, activePlayerId: z.activePlayerId, name: z.name, portraitUrl: z.portraitUrl, portraitInitials: z.portraitInitials, text: z.gehaltText!, bis })),
  };
}

function fruehereSaisons(gameState: GameState, klubId: string): Array<{ saison: number; platz: number }> {
  const w = gameState.schattenWelt?.wertung;
  if (!w) return [];
  // Die Zahlen der Wertung sprechen die Klubs über den Index in `SCHATTEN_STAMM` an.
  const index = SCHATTEN_STAMM.findIndex((s) => s.id === klubId);
  if (index < 0) return [];
  const historie = w.platzHistorie ?? (w.vorsaison ? [w.vorsaison] : []);
  return historie
    .flatMap((h) => (h.platz[index] ? [{ saison: h.saison, platz: h.platz[index]! }] : []))
    .sort((a, b) => a.saison - b.saison);
}

/** Nur die Transfers: Einnahmen, Ausgaben, Kassenverlauf, Arena und Sponsor gibt es für Auslandsklubs nicht. */
export function baueAuslandTransfers(seite: AuslandTeamSeite): Pick<TeamFinanzen, "transfers" | "saldoJeSaison" | "saldoGesamt" | "kaderwert" | "kaderwertSpanne"> {
  const chronik = baueTransferChronik(seite.sicht, seite.klubId, false).filter((s) => s.seasonId !== null);
  const { transfers, saldoJeSaison, saldoGesamt } = baueTransferListe(seite.sicht, chronik);
  // Wer ohne Geld den Klub wechselt, war vertragslos oder freigestellt: kein „Kauf“ und kein „Verkauf“.
  const benannt = transfers.map((t) => (t.id.startsWith("ausland-chronik-") && t.betrag === 0 && (t.art === "Kauf" || t.art === "Verkauf") ? { ...t, art: "Ablösefrei" as const } : t));
  return { transfers: benannt, saldoJeSaison, saldoGesamt, kaderwert: seite.modell.kaderwert, kaderwertSpanne: null };
}
