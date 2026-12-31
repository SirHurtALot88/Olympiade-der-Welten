/**
 * WAS EINE SAISON SONST VERLÖRE (22.12., `docs/design/statistik-speicherung-22-12.md`).
 *
 * WARUM: Die neuen Statistik-, Profil- und Award-Seiten zeigen Werte über Jahre. Was am Saisonende nicht am Schnappschuss liegt,
 * ist für immer weg. Dort fehlten: die Bilanz je Team und Disziplin (die Einzelzeilen fallen beim Verdichten weg,
 * `rueckblick-kompakt.ts`) und die zwölf Attribute je Spieler am Saisonende (nirgends archiviert).
 *
 * Nur geschrieben, nie in eine Wertung gelesen. Eigene Felder am Schnappschuss, darum überstehen sie das Verdichten.
 * Saisons vor dieser Änderung haben sie nicht.
 */
import type {
  AttributStaende,
  DisciplineResultRecord,
  GameState,
  Player,
  PlayerDisciplinePerformanceRecord,
  SeasonSnapshotPlayerPerformanceRecord,
  SeasonSnapshotRecord,
  TeamDisziplinBilanz,
} from "@/lib/data/olyDataTypes";
import { medaillenSummen } from "@/lib/foundation/leaders-modern";
import { baueSaisonModell } from "@/lib/medaillen/medaillen-modell";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { computeLaufbahnCountersForPerformances } from "@/lib/season/player-discipline-laufbahn";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { bilanzArtDerZeile } from "@/lib/standings/standings-bilanz";
import { normalizePlayerAttributes } from "@/lib/training/organic-season-progression";

const rund = (x: number, stellen: number) => Math.round(x * 10 ** stellen) / 10 ** stellen;

/**
 * Je Team und Disziplin: [Siege mit 3 Punkten, Siege mit 2 Punkten, Unentschieden, Niederlagen, Punkte, Wertung, Verhältnis].
 * Die Bilanz zählt wie die Tabelle (`bilanzArtDerZeile`), Wertung und Verhältnis sind die Zahlen der Medaillentabelle
 * (`medaillenSummen`), damit Platz 4 bis 40 später genauso dasteht wie die Medaillen.
 */
export function baueTeamDisziplinBilanz(
  gameState: GameState,
  zeilen: ReadonlyArray<DisciplineResultRecord>,
  saveId?: string | null,
): TeamDisziplinBilanz | undefined {
  const bilanz: TeamDisziplinBilanz = {};
  for (const zeile of zeilen) {
    const art = bilanzArtDerZeile(zeile);
    if (!art) continue;
    const eintrag = ((bilanz[zeile.teamId] ??= {})[zeile.disciplineId] ??= [0, 0, 0, 0, 0, 0, 0]);
    eintrag[art === "3P" ? 0 : art === "2P" ? 1 : art === "U" ? 2 : 3] += 1;
    eintrag[4] = rund(eintrag[4] + (zeile.teamPoints ?? 0), 1);
  }
  if (Object.keys(bilanz).length === 0) return undefined;

  const modell = baueSaisonModell(gameState, saveId);
  for (const d of modell.disziplinen) {
    for (const [teamId, summe] of medaillenSummen(modell, d.id).summe) {
      const eintrag = bilanz[teamId]?.[d.id];
      if (!eintrag) continue;
      eintrag[5] = rund(summe.wert, 1);
      eintrag[6] = rund(summe.vh, 1);
    }
  }
  return bilanz;
}

type Leistung = Parameters<typeof computeLaufbahnCountersForPerformances>[0][number] &
  Pick<PlayerDisciplinePerformanceRecord, "playerId" | "teamId" | "disciplineId">;

/**
 * KLUBWECHSEL MITTEN IN DER SAISON: Die Saisonzeile zählt PP, Medaillen und Top-Plätze je Disziplin über beide Klubs. Ohne die
 * Aufteilung bekäme in den ewigen Listen der letzte Klub alles, und „ewige Liste nur Liga 1“ ließe sich nicht mehr rechnen. Nur für
 * diese Spieler (wenige) stehen die Disziplinen zusätzlich je Team da; bei allen anderen gilt das Team der Zeile.
 * (Bis 31.12. nur beim Wechsel der LIGA; ein Wechsel innerhalb der Liga landete ganz beim neuen Klub.)
 */
export function mitTeamDisziplinenBeiKlubwechsel<T extends Leistung>(
  zeilen: ReadonlyArray<SeasonSnapshotPlayerPerformanceRecord>,
  leistungen: ReadonlyArray<T>,
  ppVon: (leistung: T) => number,
): SeasonSnapshotPlayerPerformanceRecord[] {
  return zeilen.map((zeile) => {
    if ((zeile.teamBreakdown?.length ?? 0) < 2) return zeile;
    return {
      ...zeile,
      teamBreakdown: zeile.teamBreakdown!.map((team) => {
        const jeDisziplin = new Map<string, T[]>();
        for (const l of leistungen) {
          if (l.playerId !== zeile.playerId || l.teamId !== team.teamId) continue;
          jeDisziplin.set(l.disciplineId, [...(jeDisziplin.get(l.disciplineId) ?? []), l]);
        }
        return {
          ...team,
          disciplineBreakdown: [...jeDisziplin].map(([disciplineId, liste]) => ({
            disciplineId,
            appearances: liste.length,
            totalContribution: rund(liste.reduce((summe, l) => summe + ppVon(l), 0), 1),
            laufbahn: computeLaufbahnCountersForPerformances(liste),
          })),
        };
      }),
    };
  });
}

function attributeVon(player: Player): number[] | null {
  const attribute = normalizePlayerAttributes(player);
  return attribute ? playerGeneratorAttributeKeys.map((key) => rund(attribute[key], 1)) : null;
}

/** Stand vor dem ersten gebuchten Spieltag dieser Saison (nur der gebuchte Stand, nichts wird zurückgerechnet). */
function startAttributeVon(player: Player, seasonId: string): number[] | null {
  const akku = player.seasonTrainingAccumulator;
  const start = akku?.seasonId === seasonId ? akku.startAttribute : undefined;
  if (!start) return null;
  const werte = playerGeneratorAttributeKeys.map((key) => start[key]);
  return werte.every((wert): wert is number => typeof wert === "number" && Number.isFinite(wert)) ? werte.map((wert) => rund(wert, 1)) : null;
}

/** Zuwachs der zwölf Attribute seit Saisonbeginn (Summe); `null` ohne gebuchten Anfangsstand. */
export function saisonAttributZuwachs(player: Player, seasonId: string): number | null {
  const start = startAttributeVon(player, seasonId);
  const jetzt = start ? attributeVon(player) : null;
  return start && jetzt ? rund(jetzt.reduce((summe, wert, i) => summe + wert - start[i]!, 0), 1) : null;
}

/**
 * Attribute am Saisonende (nach der Entwicklung, vor Karriereende und Wiedergeburt) für alle Kaderspieler und alle mit Einsatz.
 * `start` nur für die, deren Stand zu Saisonbeginn nicht schon als Ende der Vorsaison dasteht (erste Saison, Neuzugänge,
 * ein neues Leben). Auslandsspieler ohne Einsatz bei uns bleiben weg (rund 2.200 Stück).
 */
export function baueAttributStaende(gameState: GameState, snapshot: SeasonSnapshotRecord): AttributStaende | undefined {
  const seasonId = snapshot.seasonId;
  if (gameState.season.id !== seasonId) return undefined;
  const saison = parseSeasonNumber(seasonId);
  const vorsaison = (gameState.seasonState.seasonSnapshots ?? []).find((s) => parseSeasonNumber(s.seasonId) === saison - 1);
  const ids = new Set<string>([...gameState.rosters.map((r) => r.playerId), ...snapshot.playerPerformances.map((z) => z.playerId)]);
  const neuesLeben = new Set(
    (gameState.playerLifecycle ?? []).filter((l) => l.fruehere?.some((leben) => leben.saison === saison - 1)).map((l) => l.playerId),
  );
  const ende: Record<string, number[]> = {};
  const start: Record<string, number[]> = {};
  for (const player of gameState.players) {
    if (!ids.has(player.id)) continue;
    const werte = attributeVon(player);
    if (!werte) continue;
    ende[player.id] = werte;
    if (!vorsaison?.attributStaende?.ende[player.id] || neuesLeben.has(player.id)) {
      const anfang = startAttributeVon(player, seasonId);
      if (anfang) start[player.id] = anfang;
    }
  }
  if (Object.keys(ende).length === 0) return undefined;
  return { version: 1, ende, ...(Object.keys(start).length > 0 ? { start } : {}) };
}
