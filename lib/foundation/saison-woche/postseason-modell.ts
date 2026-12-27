/**
 * DIE DREI WOCHEN DER POSTSEASON (27.12., Gesamtkonzept Paket P6, Mockups saison-26-12 „Abend“ und saisonwochen-26-12 Skizzen 4
 * und 5): reine Ableitungen aus dem Spielstand für Aufstiegsspiele, großen Abend und Abschiede. Nichts wird hier neu gerechnet
 * oder gebucht (gezeigt = gebucht).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { offeneVertragsentscheidungen } from "@/lib/contracts/vertragsentscheidung";
import { ermittleFeierAnsicht, type SpielerAuszeichnung } from "@/lib/feier/feier-ansicht";
import { tabellenRegel } from "@/lib/foundation/historie-modern";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { baueKarriereendenUebersicht } from "@/lib/alter/karriereenden-uebersicht";
import { karriereBuchVon } from "@/lib/alter/karriere-ende";
import { kaderLage } from "@/lib/market/vorvertrag-abgaenge";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { playoffErgebnisFuer } from "@/lib/season/auf-abstieg";
import { getLeagueLevel } from "@/lib/season/league-history";
import { isLeagueSplitActive, ligaGroesseFuer } from "@/lib/season/league-split";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { standDesDuells } from "@/lib/season/playoff-anlegen";
import { playoffStelltSelbstAuf } from "@/lib/season/playoff-lage";
import { playoffDisziplinenDerRunde } from "@/lib/season/playoff-spielstand";
import { auftritteAm, type Auftritt } from "@/lib/season/sensation";

export type TeamKopf = { teamId: string; name: string; code: string; logoUrl: string };

export function teamKopf(gameState: GameState, teamId: string): TeamKopf {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  return {
    teamId,
    name: team?.name ?? teamId,
    code: team?.shortCode ?? teamId,
    logoUrl: (team ? getTeamLogoBrowserUrl(team.teamId, team.logoPath) : null) ?? "",
  };
}

export type SpielerKopf = { playerId: string; name: string; portraitUrl: string | null };

export function spielerKopf(gameState: GameState, playerId: string): SpielerKopf {
  const p = gameState.players.find((s) => s.id === playerId);
  return {
    playerId,
    name: p?.name ?? playerId,
    portraitUrl: p ? (getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) ?? null) : null,
  };
}

export const disziplinName = (gameState: GameState, id: string) => gameState.disciplines?.find((d) => d.id === id)?.name ?? id;

// ── Woche 1: Aufstiegsspiele ────────────────────────────────────────────────

export type DuellSpiel = {
  index: number;
  disziplinId: string;
  name: string;
  /** `null`, solange das Spiel nicht gespielt ist. */
  ergebnis: { liga1: number; liga2: number; siegerTeamId: string | null } | null;
};

export type DuellKarte = {
  duellNr: number;
  liga1: TeamKopf & { rang: number };
  liga2: TeamKopf & { rang: number };
  siege1: number;
  siege2: number;
  siegerTeamId: string | null;
  /** Index des nächsten Spiels, `null` wenn entschieden. */
  naechstesSpiel: number | null;
  spiele: DuellSpiel[];
  /** Mitspieler, die hier selbst aufstellen (ohne das eigene Team). */
  andereMenschen: string[];
  eigen: boolean;
};

/** Die Duelle der laufenden Saison, das eigene zuerst. Leer ohne Playoff. */
export function playoffDuellKarten(gameState: GameState, teamId: string): DuellKarte[] {
  const serie = gameState.seasonState.playoffSerie;
  if (!serie || serie.seasonId !== gameState.season.id) return [];
  return serie.duelle
    .map((duell): DuellKarte => {
      const stand = standDesDuells(duell);
      return {
        duellNr: duell.nr,
        liga1: { ...teamKopf(gameState, duell.liga1TeamId), rang: duell.liga1Rang },
        liga2: { ...teamKopf(gameState, duell.liga2TeamId), rang: duell.liga2Rang },
        siege1: stand.siegeLiga1,
        siege2: stand.siegeLiga2,
        siegerTeamId: stand.siegerTeamId,
        naechstesSpiel: stand.naechstesSpiel,
        spiele: [...playoffDisziplinenDerRunde(duell, 1), ...playoffDisziplinenDerRunde(duell, 2)].map((disziplinId, index) => {
          const spiel = duell.spiele[index];
          return {
            index,
            disziplinId,
            name: disziplinName(gameState, disziplinId),
            ergebnis: spiel ? { liga1: spiel.punkteLiga1, liga2: spiel.punkteLiga2, siegerTeamId: spiel.siegerTeamId } : null,
          };
        }),
        andereMenschen: [duell.liga1TeamId, duell.liga2TeamId].filter((id) => id !== teamId && playoffStelltSelbstAuf(gameState, id)),
        eigen: duell.liga1TeamId === teamId || duell.liga2TeamId === teamId,
      };
    })
    .sort((a, b) => Number(b.eigen) - Number(a.eigen) || a.duellNr - b.duellNr);
}

export type Schicksal = {
  art: "meister" | "aufstieg" | "abstieg" | "bleibt" | "duell" | "ohne";
  liga: number | null;
  rang: number | null;
  titel: string;
  satz: string;
};

/** Was die Saison für das eigene Team bedeutet, solange das Playoff läuft bzw. danach. */
export function saisonSchicksal(gameState: GameState, teamId: string): Schicksal {
  const liga = getLeagueLevel(ligaDerSaisonVon(gameState, teamId)) ?? (isLeagueSplitActive(gameState) ? null : 1);
  const rang = gameState.seasonState.standings?.[teamId]?.rank ?? null;
  const ergebnis = playoffErgebnisFuer(gameState, gameState.season.id);
  const duell = playoffDuellKarten(gameState, teamId).find((d) => d.eigen);
  const wo = rang != null && liga != null ? `Platz ${rang} in Liga ${liga}` : "Die Saison ist zu Ende";

  if (duell && duell.siegerTeamId == null) {
    const ziel = duell.liga2.teamId === teamId ? "den Aufstieg" : "den Klassenerhalt";
    return { art: "duell", liga, rang, titel: "Ihr spielt noch", satz: `${wo}. Ihr kämpft um ${ziel}.` };
  }
  if (liga == null || rang == null || !isLeagueSplitActive(gameState)) {
    return { art: rang === 1 ? "meister" : "ohne", liga, rang, titel: rang === 1 ? "Meister!" : wo, satz: "Die Saison ist zu Ende." };
  }
  const regel = tabellenRegel(
    liga,
    rang,
    ligaGroesseFuer(gameState),
    aufstiegPlayoffFuer(gameState) === "neu" ? { teamId, duelle: ergebnis ?? [] } : undefined,
  );
  if (regel.aufstieg) return { art: "aufstieg", liga, rang, titel: "Aufgestiegen!", satz: `${wo}. Nächste Saison spielt ihr in Liga ${liga - 1}.` };
  if (regel.abstieg) return { art: "abstieg", liga, rang, titel: "Abgestiegen", satz: `${wo}. Nächste Saison spielt ihr in Liga ${liga + 1}.` };
  if (rang === 1) return { art: "meister", liga, rang, titel: "Meister!", satz: `Platz 1 in Liga ${liga}.` };
  return { art: "bleibt", liga, rang, titel: `Platz ${rang}`, satz: `Ihr spielt nächste Saison wieder in Liga ${liga}.` };
}

// ── Woche 2: der große Abend ────────────────────────────────────────────────

export type TabellenZeile = TeamKopf & {
  liga: number;
  rang: number | null;
  punkte: number | null;
  aufstieg: boolean;
  abstieg: boolean;
};

export type Moment = {
  playerId: string;
  disciplineId: string;
  matchdayId: string;
  titel: string;
  satz: string;
  spieler: SpielerKopf;
};

export type AbendDaten = {
  tabelle: TabellenZeile[];
  auszeichnungen: SpielerAuszeichnung[];
  momente: Moment[];
  /** Bester Kader nach PP (für die Figuren auf der Bühne). */
  /** Ganzer Kader, die Besten zuerst; die Seite zeigt die ersten vier mit Pixel-Figur. */
  figurenIds: string[];
  /** Meister der eigenen Liga. */
  meister: TabellenZeile | null;
};

function tabelleDerSaison(gameState: GameState): TabellenZeile[] {
  const ansicht = ermittleFeierAnsicht(gameState);
  if (ansicht && ansicht.seasonId === gameState.season.id) {
    return ansicht.zeilen.map((z) => ({
      ...teamKopf(gameState, z.teamId),
      liga: z.liga ?? 1,
      rang: z.rank,
      punkte: z.points,
      aufstieg: z.aufstieg,
      abstieg: z.abstieg,
    }));
  }
  return gameState.teams.map((t) => ({
    ...teamKopf(gameState, t.teamId),
    liga: getLeagueLevel(ligaDerSaisonVon(gameState, t.teamId)) ?? 1,
    rang: gameState.seasonState.standings?.[t.teamId]?.rank ?? null,
    punkte: gameState.seasonState.standings?.[t.teamId]?.points ?? null,
    aufstieg: false,
    abstieg: false,
  }));
}

/** Spieltagsnummer für den Satz unter dem Foto; Playoff-Spieltage heißen so. */
function spieltagText(gameState: GameState, matchdayId: string): string {
  const index = gameState.season.matchdayIds.indexOf(matchdayId);
  return index >= 0 ? `Spieltag ${index + 1}` : "Playoff";
}

/** Wie schön ein Auftritt war: besser als auf dem Papier, und weit vorn. */
const momentWert = (a: Auftritt) => a.sprung + (a.platz === 1 ? 0.6 : a.platz <= 3 ? 0.4 : a.platz <= 8 ? 0.15 : 0);

/** Die drei schönsten Auftritte des eigenen Teams, je Spieler höchstens einer, möglichst drei verschiedene Disziplinen. */
export function eigeneMomente(gameState: GameState, teamId: string): Moment[] {
  const seasonId = gameState.season.id;
  const spieltage = Array.from(
    new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId)),
  );
  const alle = spieltage
    .flatMap((matchdayId) => auftritteAm(gameState, matchdayId, seasonId).filter((a) => a.teamId === teamId))
    .sort((a, b) => momentWert(b) - momentWert(a) || a.platz - b.platz || a.playerId.localeCompare(b.playerId));

  const wahl: Auftritt[] = [];
  for (const strengeDisziplin of [true, false]) {
    for (const a of alle) {
      if (wahl.length >= 3) break;
      if (wahl.some((w) => w.playerId === a.playerId)) continue;
      if (strengeDisziplin && wahl.some((w) => w.disciplineId === a.disciplineId)) continue;
      wahl.push(a);
    }
  }
  return wahl.map((a) => {
    const spieler = spielerKopf(gameState, a.playerId);
    const disziplin = disziplinName(gameState, a.disciplineId);
    const titel =
      a.platz === 1 ? `${spieler.name} gewinnt ${disziplin}` : a.sprung >= 0.3 ? `${spieler.name} wächst über sich hinaus` : `Stark in ${disziplin}`;
    return {
      playerId: a.playerId,
      disciplineId: a.disciplineId,
      matchdayId: a.matchdayId,
      titel,
      satz: `${disziplin}, ${spieltagText(gameState, a.matchdayId)}. Nach Werten Platz ${a.rangNachWert}, am Ende Platz ${a.platz}.`,
      spieler,
    };
  });
}

export function abendDaten(gameState: GameState, teamId: string): AbendDaten {
  const tabelle = tabelleDerSaison(gameState);
  const eigeneLiga = tabelle.find((z) => z.teamId === teamId)?.liga ?? 1;
  const punkte = buildSeasonPointsLedger(gameState, gameState.season.id).playerSummariesByPlayerId;
  const von = (playerId: string) => punkte.get(playerId)?.totalPoints ?? 0;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  return {
    tabelle,
    auszeichnungen: ermittleFeierAnsicht(gameState)?.auszeichnungen ?? [],
    momente: eigeneMomente(gameState, teamId),
    figurenIds: kader.sort((a, b) => von(b) - von(a)),
    meister: tabelle.find((z) => z.liga === eigeneLiga && z.rang === 1) ?? null,
  };
}

// ── Woche 3: Abschiede ──────────────────────────────────────────────────────

export type Abschied = SpielerKopf & {
  alter: number;
  saisons: number;
  medaillen: number;
  einsaetze: number;
};

export type VertragsKarte = SpielerKopf & {
  /** Die Verlängerung kam von der Assistentin (Bereich übergeben). */
  vonAssistentin: boolean;
  klasse: string;
  gehalt: number;
  /** `offen`: entscheiden. `verlaengert`: in dieser Saison verlängert, `jahre` neue Saisons. */
  stand: "offen" | "verlaengert";
  jahre: number | null;
};

export type AbschiedsDaten = {
  abschiede: Abschied[];
  vertraege: VertragsKarte[];
  kader: { sicher: number; offen: number; minimum: number };
};

/** Die Karriereenden des eigenen Teams, nur wenn sie schon im Winter entschieden und gemeldet wurden (nie vorher angedeutet). */
export function eigeneAbschiede(gameState: GameState, teamId: string): Abschied[] {
  const buch = karriereBuchVon(gameState);
  if (!buch || buch.seasonId !== gameState.season.id || !buch.ausgefuehrt) return [];
  if (buch.spieltag >= gameState.season.matchdayIds.length) return [];
  const uebersicht = baueKarriereendenUebersicht(gameState, teamId);
  return (uebersicht?.zeilen ?? [])
    .filter((z) => z.ende && z.eigen)
    .map((z) => ({
      ...spielerKopf(gameState, z.playerId),
      alter: z.alter,
      saisons: z.saisons,
      medaillen: z.medaillen.gold + z.medaillen.silber + z.medaillen.bronze,
      einsaetze: (gameState.seasonState.playerDisciplinePerformances ?? []).filter((p) => p.playerId === z.playerId && p.teamId === teamId).length,
    }));
}

export function abschiedsDaten(gameState: GameState, teamId: string): AbschiedsDaten {
  const offen = offeneVertragsentscheidungen(gameState, teamId).map((e) => e.playerId);
  const verlaengert = new Map<string, number>();
  const durchAssistentin = new Set<string>();
  for (const e of gameState.seasonState.contractEvents ?? []) {
    if (e.teamId !== teamId || e.seasonId !== gameState.season.id || e.eventType !== "contract_renewed") continue;
    verlaengert.set(e.playerId, e.newLength ?? 1);
    if (e.source === "ai_contract_renewal") durchAssistentin.add(e.playerId);
  }
  const eintraege = gameState.rosters.filter((r) => r.teamId === teamId);
  const karte = (playerId: string, stand: VertragsKarte["stand"]): VertragsKarte | null => {
    const eintrag = eintraege.find((r) => r.playerId === playerId);
    if (!eintrag) return null;
    return {
      ...spielerKopf(gameState, playerId),
      klasse: gameState.players.find((p) => p.id === playerId)?.className ?? "",
      gehalt: eintrag.salary ?? 0,
      vonAssistentin: durchAssistentin.has(playerId),
      stand,
      jahre: stand === "verlaengert" ? (verlaengert.get(playerId) ?? null) : null,
    };
  };
  const vertraege = [
    ...offen.map((id) => karte(id, "offen")),
    ...Array.from(verlaengert.keys())
      .filter((id) => !offen.includes(id))
      .map((id) => karte(id, "verlaengert")),
  ].filter((k): k is VertragsKarte => k != null);
  const lage = kaderLage(gameState, teamId);
  return {
    abschiede: eigeneAbschiede(gameState, teamId),
    vertraege,
    kader: { sicher: Math.max(0, lage.sicher - offen.length), offen: offen.length, minimum: lage.minimum },
  };
}
