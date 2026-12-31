import type { GameState, PlayerGeneratorAttributeName, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { formatTrainingAttributeLabel } from "@/lib/foundation/player-attribute-history";
import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";
import { gespeicherterSaisonMarktwert } from "@/lib/foundation/saison-marktwert";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { leseSaisonSchnappschuesse } from "@/lib/persistence/foundation-season-history-projection";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { getLeagueLevel } from "@/lib/season/league-history";

/**
 * SAISON-RÜCKBLICK (Meldung `5hcq2p`): „irgendwo sehen wie sich das Training entwickelt hat, ob Spieler die Klasse
 * gewechselt haben, wer sich in Stats und MW verbessert hat“.
 *
 * Quellen, alle schon im Spielstand (kein neues Feld):
 *  - Attribute: `attributStaende` der Saison-Schnappschüsse (Ende Vorsaison gegen Ende der Saison davor, sonst deren `start`).
 *    Der Trainingsverlauf selbst wird beim Saisonwechsel geleert.
 *  - Marktwert: Stand vor der Vorsaison (Schnappschuss davor, in Saison 1 die Saison-0-Basislinie) gegen den heutigen
 *    Anzeige-Marktwert. Im Marktwert-Modell zählt nur der mitgeschriebene echte Marktwert (`karriereArchiv.marktwerte`), nie der
 *    Leistungswert; fehlt er, gibt es keine Differenz.
 *  - Klasse: `classHistory` der Vorsaison.
 * Nur der heutige Kader. Was nicht belegt ist, ist `null` und wird nicht gezeigt.
 */

export type RueckblickAttribut = {
  attribute: PlayerGeneratorAttributeName;
  label: string;
  from: number;
  to: number;
  delta: number;
};

export type RueckblickSpieler = {
  playerId: string;
  playerName: string;
  className: string | null;
  classChange: { from: string; to: string; grund: string | null } | null;
  /** Summe aller Attributveränderungen der Vorsaison; `null`, wenn kein Stand davor vorliegt. */
  attributeDelta: number | null;
  /** Alle veränderten Attribute, größter Zuwachs zuerst. */
  attributes: RueckblickAttribut[];
  marketValueFrom: number | null;
  marketValueNow: number | null;
  marketValueDelta: number | null;
  appearances: number | null;
};

export type RueckblickNeuzugang = { playerId: string; playerName: string; className: string | null; marketValue: number | null };

export type SaisonSpotlightModel = {
  teamId: string;
  teamName: string;
  seasonIdFrom: string;
  seasonLabelFrom: string;
  /** Platz in der eigenen Liga der abgelaufenen Saison. */
  rank: number | null;
  /** Klubs in dieser Liga. */
  teamCount: number | null;
  /** Liga der abgelaufenen Saison (1 oder 2); `null` ohne Liga-Split. */
  leagueLevel: number | null;
  /** Gegenüber der Startliste dieser Saison; `null` in Saison 1 und nach einem Ligawechsel. */
  rankDelta: number | null;
  /** Ligawechsel nach dieser Saison. */
  leagueMove: "Aufstieg" | "Abstieg" | null;
  attributeDeltaTotal: number | null;
  improvedCount: number;
  comparedCount: number;
  classChangeCount: number;
  marketValueGain: number | null;
  /** Marktwert-Modell: ein fehlender früherer Wert heißt „nicht gespeichert“ (Strich mit Hover). */
  marktwertModell: boolean;
  /** Spieler, die schon letzte Saison im Team waren, größter Attributzuwachs zuerst. */
  rows: RueckblickSpieler[];
  newcomers: RueckblickNeuzugang[];
};

const runde = (wert: number, stellen = 2) => Number(wert.toFixed(stellen));
const endlich = (wert: unknown): number | null => (typeof wert === "number" && Number.isFinite(wert) ? wert : null);
const saisonNummer = (id: string) => Number(id.match(/(\d+)$/)?.[1] ?? Number.NaN);

export function buildSaisonSpotlight(input: { gameState: GameState; teamId: string | null | undefined }): SaisonSpotlightModel | null {
  const { gameState, teamId } = input;
  const team = (gameState.teams ?? []).find((t) => t.teamId === teamId);
  if (!teamId || !team) return null;
  // `season.id` ist die laufende Saison; zurückgeblickt wird genau auf die davor.
  const laufend = saisonNummer(gameState.season?.id ?? gameState.seasonState?.seasonId ?? "");
  const schnappschuesse = leseSaisonSchnappschuesse(gameState);
  const saison = (nummer: number): SeasonSnapshotRecord | undefined => schnappschuesse.find((s) => saisonNummer(s.seasonId) === nummer);
  const vor = saison(laufend - 1);
  if (!vor) return null;
  const davor = saison(laufend - 2);

  const kader = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  if (kader.size === 0) return null;

  const spielerNachId = new Map((gameState.players ?? []).map((p) => [p.id, p]));
  const leistung = new Map((vor.playerPerformances ?? []).map((z) => [z.playerId, z]));
  const bank = new Map((vor.karriereArchiv?.bank ?? []).map((z) => [z[0], z]));
  const mwDavor = new Map<string, number>();
  const modell = marktwertModellAktivFuer(gameState);
  if (modell) {
    for (const id of kader) {
      const wert = gespeicherterSaisonMarktwert(davor, id);
      if (wert != null) mwDavor.set(id, wert);
    }
  } else if (davor) {
    for (const z of davor.karriereArchiv?.bank ?? []) if (endlich(z[3]) != null) mwDavor.set(z[0], z[3]!);
    for (const z of davor.playerPerformances ?? []) if (endlich(z.marketValue) != null) mwDavor.set(z.playerId, z.marketValue!);
  } else if (laufend === 2) {
    for (const b of gameState.playerBaselines ?? []) {
      const wert = endlich(b.seasonZeroEconomy?.marketValue) ?? endlich(b.marketValue);
      if (wert != null) mwDavor.set(b.playerId, wert);
    }
  }

  /** Veränderung der zwölf Attribute über die Vorsaison; `null` ohne beide Enden. */
  const attributeVon = (playerId: string): { delta: number; liste: RueckblickAttribut[] } | null => {
    const nach = vor.attributStaende?.ende[playerId];
    const von = vor.attributStaende?.start?.[playerId] ?? davor?.attributStaende?.ende[playerId];
    if (!nach || !von) return null;
    const liste: RueckblickAttribut[] = [];
    let summe = 0;
    playerGeneratorAttributeKeys.forEach((key, i) => {
      const delta = runde((nach[i] ?? 0) - (von[i] ?? 0), 1);
      summe += delta;
      if (delta !== 0) liste.push({ attribute: key, label: formatTrainingAttributeLabel(key), from: von[i]!, to: nach[i]!, delta });
    });
    liste.sort((a, b) => b.delta - a.delta);
    return { delta: runde(summe, 1), liste };
  };
  const klassenwechsel = (playerId: string): RueckblickSpieler["classChange"] => {
    const eintraege = (spielerNachId.get(playerId)?.classHistory ?? []).filter((e) => e.seasonId === vor.seasonId && e.previousClassName);
    const von = eintraege[0]?.previousClassName;
    const letzter = eintraege[eintraege.length - 1];
    return von && letzter && von !== letzter.className ? { from: von, to: letzter.className, grund: letzter.begruendung ?? null } : null;
  };

  const warImTeam = (id: string) => leistung.get(id)?.teamId === teamId || bank.get(id)?.[1] === teamId;
  const rows: RueckblickSpieler[] = [];
  const newcomers: RueckblickNeuzugang[] = [];
  for (const playerId of kader) {
    const spieler = spielerNachId.get(playerId);
    if (!spieler) continue;
    // Die Route rechnet auf dem Server ohne Anzeige-Feld: dort käme sonst der Leistungswert.
    const mwJetzt = endlich(modell && !spieler.marktwertAnzeige ? marktwertFuer(gameState, spieler) : getPlayerDisplayMarketValue(spieler));
    if (!warImTeam(playerId)) {
      newcomers.push({ playerId, playerName: spieler.name, className: spieler.className ?? null, marketValue: mwJetzt });
      continue;
    }
    const attribute = attributeVon(playerId);
    const von = mwDavor.get(playerId) ?? null;
    rows.push({
      playerId,
      playerName: spieler.name,
      className: spieler.className ?? null,
      classChange: klassenwechsel(playerId),
      attributeDelta: attribute?.delta ?? null,
      attributes: attribute?.liste ?? [],
      marketValueFrom: von,
      marketValueNow: mwJetzt,
      marketValueDelta: von != null && mwJetzt != null ? runde(mwJetzt - von) : null,
      appearances: leistung.get(playerId)?.teamId === teamId ? endlich(leistung.get(playerId)?.appearances) : 0,
    });
  }
  rows.sort((a, b) => (b.attributeDelta ?? -Infinity) - (a.attributeDelta ?? -Infinity));
  newcomers.sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0));
  // Ohne einen einzigen belegten Wert bliebe eine Tafel aus Strichen: dann lieber gar nichts.
  if (!rows.some((r) => r.attributeDelta != null || r.marketValueDelta != null || r.classChange)) return null;

  const stand = (vor.teamSnapshots ?? []).find((t) => t.teamId === teamId);
  const liga = getLeagueLevel(stand?.leagueTier);
  const ligaJetzt = getLeagueLevel(gameState.seasonState?.leagueByTeamId?.[teamId]);
  const ligaDavor = getLeagueLevel((davor?.teamSnapshots ?? []).find((t) => t.teamId === teamId)?.leagueTier);
  const leagueMove = liga && ligaJetzt && liga !== ligaJetzt ? (ligaJetzt < liga ? "Aufstieg" : "Abstieg") : null;
  const ligaGewechselt = leagueMove != null || (liga != null && ligaDavor != null && liga !== ligaDavor);
  const verglichen = rows.filter((r) => r.attributeDelta != null);
  const mitMw = rows.filter((r) => r.marketValueDelta != null);

  return {
    teamId,
    teamName: team.name ?? teamId,
    seasonIdFrom: vor.seasonId,
    seasonLabelFrom: `Saison ${saisonNummer(vor.seasonId)}`,
    rank: endlich(stand?.rank),
    teamCount: (vor.teamSnapshots ?? []).filter((t) => getLeagueLevel(t.leagueTier) === liga).length || null,
    leagueLevel: liga,
    rankDelta: saisonNummer(vor.seasonId) === 1 || ligaGewechselt ? null : endlich(stand?.rankDiff),
    leagueMove,
    attributeDeltaTotal: verglichen.length ? runde(verglichen.reduce((s, r) => s + r.attributeDelta!, 0), 1) : null,
    improvedCount: verglichen.filter((r) => r.attributeDelta! > 0).length,
    comparedCount: verglichen.length,
    classChangeCount: rows.filter((r) => r.classChange).length,
    marketValueGain: mitMw.length ? runde(mitMw.reduce((s, r) => s + r.marketValueDelta!, 0)) : null,
    marktwertModell: modell,
    rows,
    newcomers,
  };
}
