/** ERFOLGSGEHALT am Spielstand: Ansicht fuer den Tisch, Vertraege anlegen, Ziel pruefen (Doku `docs/regeln/erfolgsgehalt.md`). */
import { ERFOLGS_NAMEN, erfolgsChance, erfolgsRabattC, leseErfolgsBoni, zieleFuerLiga, type ErfolgsAnsicht, type ErfolgsBonus, type ErfolgsZiel } from "@/lib/contracts/erfolgsgehalt";
import type { GameState, KlauselVertrag } from "@/lib/data/olyDataTypes";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { erfolgsGehaltFuer } from "@/lib/resolve/erfolgs-gehalt";
import { computeLeagueMovement } from "@/lib/season/league-movement-service";

const r2 = (x: number) => Math.round(x * 100) / 100;
export const erfolgsGehaltAktivFuer = (gameState: GameState) => erfolgsGehaltFuer(gameState) === "neu";

/** Rang seiner Kaderstaerke (beste sechs) in der eigenen Liga. */
export function staerkeRang(gameState: GameState, teamId: string): number {
  const ligen = gameState.seasonState.leagueByTeamId ?? {};
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const werte = new Map<string, number[]>();
  for (const e of gameState.rosters) {
    const p = spieler.get(e.playerId);
    if (!p || ligen[e.teamId] !== ligen[teamId]) continue;
    (werte.get(e.teamId) ?? werte.set(e.teamId, []).get(e.teamId)!).push(getPlayerRosterStrength(p, e));
  }
  const summe = (id: string) => (werte.get(id) ?? []).sort((a, b) => b - a).slice(0, 6).reduce((s, w) => s + w, 0);
  const eigene = summe(teamId);
  return 1 + [...werte.keys()].filter((id) => id !== teamId && summe(id) > eigene).length;
}

/** Was der Tisch zeigt (gezeigt = gebucht). `null`: Regel aus. */
export function erfolgsAnsichtFuer(gameState: GameState, teamId: string, playerId: string, boni: ErfolgsBonus[]): ErfolgsAnsicht | null {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player || !erfolgsGehaltAktivFuer(gameState)) return null;
  const rang = staerkeRang(gameState, teamId);
  const ziele = zieleFuerLiga(gameState.seasonState.leagueByTeamId?.[teamId]);
  const grund = resolvePlayerEconomyContract({ player }).expectedSalary ?? 0;
  const gehalt = r2(grund * (gehaltskurveFaktorFuer(gameState, player) || 1));
  const gueltig = boni.filter((b) => ziele.includes(b.ziel));
  const rabatt = r2(erfolgsRabattC(gueltig, rang, persoenlichkeitVon(player).werte.EHR, gehalt));
  return {
    ziele: ziele.map((ziel) => ({ ziel, chance: erfolgsChance(ziel, rang) })),
    gehalt,
    rabatt,
    faktor: gehalt > 0 ? Math.round((1 - rabatt / gehalt) * 10000) / 10000 : 1,
  };
}

export const istOffenerErfolgsBonus = (v: KlauselVertrag, playerId: string, teamId: string) =>
  v.art === "erfolgs_bonus" && v.playerId === playerId && v.zahlerTeamId === teamId && !v.erledigt;

export function offeneErfolgsBoni(gameState: GameState, teamId: string, playerId: string): ErfolgsBonus[] {
  return leseErfolgsBoni((gameState.seasonState.klauselVertraege ?? []).filter((v) => istOffenerErfolgsBonus(v, playerId, teamId)).map((v) => ({ ziel: v.ziel, betrag: v.betrag })));
}

/** Nach der Unterschrift: die neuen Boni ersetzen die alten. `bisSaisonNr` = letzte Vertragssaison. */
export function setzeErfolgsBoni(
  gameState: GameState,
  e: { id: string; playerId: string; teamId: string; boni: ErfolgsBonus[]; bisSaisonNr: number },
  jetzt: string = new Date().toISOString(),
): GameState {
  const alle = gameState.seasonState.klauselVertraege ?? [];
  if (e.boni.length === 0 && !alle.some((v) => istOffenerErfolgsBonus(v, e.playerId, e.teamId))) return gameState;
  if (alle.some((v) => v.id === `erfolg:${e.id}:${e.boni[0]?.ziel}`)) return gameState;
  const neu: KlauselVertrag[] = e.boni.map((b) => ({
    id: `erfolg:${e.id}:${b.ziel}`,
    art: "erfolgs_bonus",
    ziel: b.ziel,
    betrag: b.betrag,
    playerId: e.playerId,
    playerName: gameState.players.find((p) => p.id === e.playerId)?.name ?? null,
    zahlerTeamId: e.teamId,
    empfaengerTeamId: null,
    seasonId: gameState.season.id,
    erstelltAm: jetzt,
    bisSaisonNr: e.bisSaisonNr,
  }));
  return { ...gameState, seasonState: { ...gameState.seasonState, klauselVertraege: [...alle.map((v) => (istOffenerErfolgsBonus(v, e.playerId, e.teamId) ? { ...v, erledigt: true } : v)), ...neu] } };
}

/** Nur am letzten Spieltag der Saison: welche Ziele hat dieses Team erreicht? `null` = Saison laeuft noch. */
export function erreichteZieleAmSaisonende(gameState: GameState, matchdayId: string): ((teamId: string, ziel: ErfolgsZiel) => boolean) | null {
  if (gameState.season.matchdayIds?.at(-1) !== matchdayId) return null;
  const ligen = gameState.seasonState.leagueByTeamId ?? {};
  const reihen = buildTeamSeasonOverviewRows({ gameState });
  const bewegung = computeLeagueMovement(gameState);
  const auf = new Set(bewegung.promoted.map((t) => t.teamId));
  const ab = new Set(bewegung.relegated.map((t) => t.teamId));
  return (teamId, ziel) => {
    const eigene = reihen.find((r) => r.teamId === teamId)?.rank;
    if (eigene == null) return false;
    const platz = 1 + reihen.filter((r) => ligen[r.teamId] === ligen[teamId] && r.rank != null && r.rank < eigene).length;
    if (ziel === "aufstieg") return auf.has(teamId);
    // Meister und Klassenerhalt gibt es nur in Liga 1 (sonst zahlte nach einem Abstieg jede Saison den Klassenerhalt).
    if ((ziel === "meister" || ziel === "klassenerhalt") && ligen[teamId] === "liga2") return false;
    if (ziel === "klassenerhalt") return !ab.has(teamId);
    return platz <= (ziel === "meister" ? 1 : ziel === "top3" ? 3 : ziel === "top6" ? 6 : 10);
  };
}

export const erfolgsZielName = (ziel: ErfolgsZiel) => ERFOLGS_NAMEN[ziel];
