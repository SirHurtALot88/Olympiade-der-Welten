/**
 * SCHICKSALSTAGE, Takt und Buchung (nur Server; aufgerufen aus `lib/ereignisse/takt.ts`).
 * Der Takt ist eine feste Zahl aus Spielstand, Saison und Spieltag, kein Ausgleich zwischen den Klubs.
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { bauzeitAktiv } from "@/lib/facilities/facility-bauzeit";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import {
  erschoepfungDelta,
  isstMit,
  SCHICKSAL_ARTEN,
  SCHICKSAL_TEIL,
  SCHICKSAL_ZAHLEN,
  schicksalEintraege,
  schicksalWurf,
  staerkeZiehen,
  type SchicksalArt,
  type SchicksalBau,
  type SchicksalEreignis,
} from "@/lib/schicksal/schicksal-kern";
import { kaderVon, vorratsKosten, vorsichtigeAntwort } from "@/lib/schicksal/schicksal-briefe";

const Z = SCHICKSAL_ZAHLEN;
/** Attribute, nach denen der Kaempfer fuer das Tor ausgesucht wird. */
const KAMPF_ATTRIBUTE = ["power", "health", "determination"] as const;

function saisonNummer(seasonId: string): number {
  return Number(/(\d+)\s*$/.exec(seasonId)?.[1] ?? 1) || 1;
}

/**
 * Welches Ereignis ruft dieser Spieltag aus? Rein aus Spielstand-Kennung, Saison, Spieltag und dem, was schon war.
 */
export function schicksalZiehung(input: {
  saveId: string;
  seasonId: string;
  spieltag: number;
  bisher: ReadonlyArray<Pick<SchicksalEreignis, "art" | "saisonNr" | "angekuendigt">>;
}): SchicksalArt | null {
  const { saveId, seasonId, spieltag, bisher } = input;
  if (spieltag < Z.abSpieltag || spieltag > Z.bisSpieltag) return null;
  const saisonNr = saisonNummer(seasonId);
  const dieseSaison = bisher.filter((e) => e.saisonNr === saisonNr);
  if (dieseSaison.length >= Z.jeSaison) return null;
  if (dieseSaison.some((e) => Math.abs(spieltag - e.angekuendigt) < Z.abstandSpieltage)) return null;
  if (schicksalWurf(`${saveId}|${seasonId}|schicksal|${spieltag}`) >= Z.chance) return null;
  const frei = SCHICKSAL_ARTEN.filter((art) => !bisher.some((e) => e.art === art && saisonNr - e.saisonNr < Z.wiederNachSaisons));
  if (!frei.length) return null;
  return frei[Math.floor(schicksalWurf(`${saveId}|${seasonId}|schicksal-art|${spieltag}`) * frei.length)]!;
}

/** Bergrutsch: verschiebt alle laufenden Bauten der Klubs und merkt sich, was ein Raeumtrupp zuruecknimmt. */
function verschiebeBauten(gameState: GameState, staerke: Record<string, number>): { gameState: GameState; bauten: Record<string, SchicksalBau[]> } {
  const alle = gameState.seasonState.gebaeudeBauten;
  const bauten: Record<string, SchicksalBau[]> = {};
  if (!alle || !bauzeitAktiv(gameState)) return { gameState, bauten };
  const neu = { ...alle };
  for (const [teamId, eigene] of Object.entries(alle)) {
    const tage = Math.max(1, Math.round(Z.bergrutschSpieltage * (staerke[teamId] ?? 1)));
    const kopie = { ...eigene };
    for (const [facilityId, bau] of Object.entries(eigene)) {
      if (!bau) continue;
      kopie[facilityId] = { ...bau, fertigPos: bau.fertigPos + tage, bauzeit: bau.bauzeit + tage };
      const kosten = Math.max(Z.bergrutschAufpreisMin, Math.round(bau.kosten * Z.bergrutschAufpreis * 100) / 100);
      (bauten[teamId] ??= []).push({ facilityId, tage, kosten });
    }
    neu[teamId] = kopie;
  }
  return { gameState: { ...gameState, seasonState: { ...gameState.seasonState, gebaeudeBauten: neu } }, bauten };
}

function torwachen(gameState: GameState, teams: Team[]): Record<string, string> {
  const aus: Record<string, string> = {};
  for (const team of teams) {
    const kader = kaderVon(gameState, team.teamId);
    if (kader.length < 8) continue;
    const kraft = (p: (typeof kader)[number]) => KAMPF_ATTRIBUTE.reduce((s, a) => s + (p.attributeSheetStats?.[a] ?? 0), 0);
    // Ein Kaempfer aus der Mitte: ein breiter Kader verschmerzt ihn, ein duenner nicht.
    const sortiert = [...kader].sort((a, b) => kraft(b) - kraft(a) || a.id.localeCompare(b.id));
    aus[team.teamId] = sortiert[Math.floor(sortiert.length / 2)]!.id;
  }
  return aus;
}

export function legeSchicksalAn(gameState: GameState, input: { saveId: string; spieltag: number; art: SchicksalArt }): GameState {
  const { saveId, spieltag, art } = input;
  const seasonId = gameState.seasonState.seasonId;
  const laenge = gameState.season.matchdayIds?.length || 20;
  const teams = gameState.teams.filter((t) => gameState.rosters.some((r) => r.teamId === t.teamId));
  const staerke: Record<string, number> = {};
  const vorsichtig: Record<string, string> = {};
  for (const team of teams) {
    const kader = kaderVon(gameState, team.teamId);
    const anteil = art === "missernte" && kader.length ? kader.filter(isstMit).length / kader.length : 1;
    staerke[team.teamId] = Math.round(staerkeZiehen(saveId, seasonId, art, team.teamId) * anteil * 100) / 100;
    vorsichtig[team.teamId] = vorsichtigeAntwort(art, kader);
  }
  const von = art === "finsternis" ? Math.min(laenge, spieltag + 1) : spieltag;
  const bis = art === "finsternis" ? von : Math.min(laenge, von + Z.dauer - 1);
  const verschoben = art === "bergrutsch" ? verschiebeBauten(gameState, staerke) : { gameState, bauten: {} };
  if (art === "bergrutsch") for (const teamId of Object.keys(vorsichtig)) if (!verschoben.bauten[teamId]?.length) vorsichtig[teamId] = "kenntnis";
  const ereignis: SchicksalEreignis = {
    id: `${seasonId}:${spieltag}:${art}`,
    art,
    seasonId,
    saisonNr: saisonNummer(seasonId),
    angekuendigt: spieltag,
    von,
    bis,
    staerke,
    vorsichtig,
    wahl: {},
    torwache: art === "drokon" ? torwachen(gameState, teams) : {},
    bauten: verschoben.bauten,
    gebucht: [],
  };
  const stand = verschoben.gameState;
  const behalten = schicksalEintraege(stand).filter((e) => saisonNummer(seasonId) - e.saisonNr < Z.wiederNachSaisons);
  return { ...stand, seasonState: { ...stand.seasonState, schicksal: { eintraege: [...behalten, ereignis] } } };
}

export function schicksalAktiv(gameState: GameState): boolean {
  return ereignisseAktivFuer(gameState) && menschenTeilAktiv(gameState, SCHICKSAL_TEIL);
}

/** Vor den Briefen eines Spieltags: ruft, wenn der Takt es will, ein Ereignis aus. Idempotent. */
export function rufeSchicksalAus(gameState: GameState, input: { saveId: string; spieltag: number }): GameState {
  if (!schicksalAktiv(gameState)) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  const bisher = schicksalEintraege(gameState);
  if (bisher.some((e) => e.seasonId === seasonId && e.angekuendigt === input.spieltag)) return gameState;
  const art = schicksalZiehung({ saveId: input.saveId, seasonId, spieltag: input.spieltag, bisher });
  return art ? legeSchicksalAn(gameState, { ...input, art }) : gameState;
}

/** Das Ereignis, dessen Brief vor diesem Spieltag kommt. */
export function schicksalFuerSpieltag(gameState: GameState, spieltag: number): SchicksalEreignis | null {
  const seasonId = gameState.seasonState.seasonId;
  return schicksalEintraege(gameState).find((e) => e.seasonId === seasonId && e.angekuendigt === spieltag) ?? null;
}

/** Antwort der KI (und delegierter Manager: immer vorsichtig, nie mit Geld). */
export function schicksalKiWahl(gameState: GameState, e: SchicksalEreignis, teamId: string, optionIds: string[], delegiert: boolean): string {
  const vorsichtig = e.vorsichtig[teamId] ?? optionIds[0] ?? "";
  if (delegiert) return vorsichtig;
  const wurf = Math.floor(schicksalWurf(`${e.id}|ki|${teamId}`) * 6);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  let wahl = vorsichtig;
  if (e.art === "finsternis") wahl = wurf % 2 === 0 ? vorsichtig : (optionIds.find((o) => o !== vorsichtig) ?? vorsichtig);
  else if (e.art === "missernte") {
    // Hart Getroffene kaufen, wenn die Kasse es traegt; leicht Getroffene schnallen den Guertel enger.
    const haerte = e.staerke[teamId] ?? 1;
    const reicht = kasse >= 4 * vorratsKosten(kaderVon(gameState, teamId));
    wahl = reicht && (haerte > 1 || (haerte > 0.7 && wurf % 2 === 0)) ? "zukaufen" : vorsichtig;
  }
  else if (e.art === "drokon") wahl = optionIds[wurf % optionIds.length] ?? vorsichtig;
  else wahl = kasse >= 20 && wurf % 3 !== 0 ? "raeumen" : vorsichtig;
  return optionIds.includes(wahl) ? wahl : optionIds.includes(vorsichtig) ? vorsichtig : (optionIds[0] ?? vorsichtig);
}

/** Bucht die gewaehlte Antwort in den Zustand (die einzige Schreibstelle der Wahl). */
export function bucheSchicksalWahl(gameState: GameState, teamId: string, schicksalId: string, wahl: string): GameState {
  const eintraege = schicksalEintraege(gameState);
  const e = eintraege.find((x) => x.id === schicksalId);
  if (!e || e.wahl[teamId] === wahl) return gameState;
  let stand: GameState = {
    ...gameState,
    seasonState: { ...gameState.seasonState, schicksal: { eintraege: eintraege.map((x) => (x.id === schicksalId ? { ...x, wahl: { ...x.wahl, [teamId]: wahl } } : x)) } },
  };
  // Der Raeumtrupp nimmt die Verschiebung zurueck (nur bei Bauten, die noch laufen).
  if (e.art === "bergrutsch" && wahl === "raeumen") {
    const eigene = stand.seasonState.gebaeudeBauten?.[teamId];
    if (eigene) {
      const kopie = { ...eigene };
      for (const b of e.bauten[teamId] ?? []) {
        const bau = kopie[b.facilityId];
        if (bau) kopie[b.facilityId] = { ...bau, fertigPos: bau.fertigPos - b.tage, bauzeit: bau.bauzeit - b.tage };
      }
      stand = { ...stand, seasonState: { ...stand.seasonState, gebaeudeBauten: { ...stand.seasonState.gebaeudeBauten, [teamId]: kopie } } };
    }
  }
  return stand;
}

/** Nach dem gewerteten Spieltag: die zusaetzliche Erschoepfung der laufenden Ereignisse, je Spieltag einmal. */
export function bucheSchicksalNachSpieltag(gameState: GameState, gewertet: number): GameState {
  if (!schicksalAktiv(gameState)) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  const faellig = schicksalEintraege(gameState).filter((e) => e.seasonId === seasonId && gewertet >= e.von && gewertet <= e.bis && !e.gebucht.includes(gewertet));
  if (!faellig.length) return gameState;
  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const dazu = new Map<string, number>();
  for (const p of gameState.players) {
    const teamId = teamVon.get(p.id);
    if (!teamId) continue;
    const delta = faellig.reduce((s, e) => s + erschoepfungDelta(e, teamId, p), 0);
    if (delta > 0) dazu.set(p.id, delta);
  }
  const klemme = (x: number) => Math.min(100, Math.max(0, Math.round(x * 100) / 100));
  return {
    ...gameState,
    players: dazu.size ? gameState.players.map((p) => (dazu.has(p.id) ? { ...p, fatigue: klemme((p.fatigue ?? 0) + dazu.get(p.id)!) } : p)) : gameState.players,
    seasonState: {
      ...gameState.seasonState,
      playerAvailabilityState: (gameState.seasonState.playerAvailabilityState ?? []).map((a) =>
        dazu.has(a.playerId) && teamVon.get(a.playerId) === a.teamId ? { ...a, fatigue: klemme((a.fatigue ?? 0) + dazu.get(a.playerId)!) } : a,
      ),
      schicksal: { eintraege: schicksalEintraege(gameState).map((e) => (faellig.some((f) => f.id === e.id) ? { ...e, gebucht: [...e.gebucht, gewertet] } : e)) },
    },
  };
}
