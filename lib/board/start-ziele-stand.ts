/**
 * START-ZIELE (22.12., Regel `startZiele`, Doku `docs/regeln/start-ziele.md`): die Vorstandsziele, die ein neues Spiel VOR dem Draft festschreibt.
 *
 * Alles kommt aus Liga-Budget und Vereinsprofil, nichts aus dem Kader: sonst verschöbe jeder Draft-Pick das Ziel, nach dem man gerade draftet.
 *   Rangziel      Budget-Rang in der eigenen Liga, abzüglich `1 + Ambition / 3` Plätzen.
 *   Bereichsziel  genau eines je Klub, nach dem Vereinsprofil; je Liga höchstens ein Viertel (aufgerundet) pro Bereich. Ziel-Platz aus Profil-Rang und Budget-Rang.
 *   Farbstart     je Farbe der erwartete Platz (Mittel aus Profil-Rang und Budget-Rang): Startwert des Farbziels beim Sponsor.
 *
 * Rein, ohne Persistenz (läuft auch im Browser-Bundle).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { startZieleAktivFuer } from "@/lib/resolve/start-ziele";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

export type StartZielBereich = "pow" | "spe" | "men" | "soc";
export type StartZielStand = NonNullable<GameState["seasonState"]["startZielStand"]>;
export type StartZielTeam = StartZielStand["teams"][string];

export const START_ZIEL_BEREICHE: readonly StartZielBereich[] = ["pow", "spe", "men", "soc"];
export const START_ZIEL_BEREICH_NAME: Record<StartZielBereich, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };

/** Bereichsziel: nie härter als Top 3, nie leichter als die oberen 60 % der Liga. */
const BEREICH_BESTENFALLS = 3;
const BEREICH_ANTEIL_HOECHSTENS = 0.6;

function profil(gameState: GameState, teamId: string): { werte: Record<StartZielBereich, number>; ambition: number } {
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  // Dasselbe Profil, mit dem der Vorstand seine Ziele baut (Strategie inklusive General Manager).
  const strategie = getTeamStrategyProfile(gameState, teamId);
  const wert = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 5);
  return {
    werte: {
      pow: wert(strategie?.powBias ?? identity?.pow),
      spe: wert(strategie?.speBias ?? identity?.spe),
      men: wert(strategie?.menBias ?? identity?.men),
      soc: wert(strategie?.socBias ?? identity?.soc),
    },
    ambition: wert(identity?.ambition),
  };
}

/** Rein: die Ziele aller Teams aus dem Stand vor dem Draft. */
export function berechneStartZiele(gameState: GameState): StartZielStand {
  const split = isLeagueSplitActive(gameState);
  const ligen = new Map<string, string[]>();
  for (const team of gameState.teams) {
    const liga = split ? String(getLeagueOf(gameState, team.teamId) ?? "alle") : "alle";
    ligen.set(liga, [...(ligen.get(liga) ?? []), team.teamId]);
  }
  const budget = new Map(gameState.teams.map((t) => [t.teamId, t.budget ?? t.cash ?? 0] as const));
  const profile = new Map(gameState.teams.map((t) => [t.teamId, profil(gameState, t.teamId)] as const));
  const teams: StartZielStand["teams"] = {};

  for (const ids of ligen.values()) {
    const n = ids.length;
    const budgetRang = new Map(ids.map((id) => [id, 1 + ids.filter((x) => budget.get(x)! > budget.get(id)!).length] as const));
    const farbStart = new Map<string, Record<StartZielBereich, number>>(ids.map((id) => [id, { pow: 1, spe: 1, men: 1, soc: 1 }]));
    for (const bereich of START_ZIEL_BEREICHE) {
      const nachProfil = [...ids].sort(
        (a, b) => profile.get(b)!.werte[bereich] - profile.get(a)!.werte[bereich] || budget.get(b)! - budget.get(a)! || a.localeCompare(b),
      );
      nachProfil.forEach((id, i) => {
        farbStart.get(id)![bereich] = Math.round((i + 1 + budgetRang.get(id)!) / 2);
      });
    }

    // Bereich je Klub: erst die ausgeprägtesten Vorlieben, jeder Bereich hat gleich viele Plätze.
    const plaetze = Math.ceil(n / START_ZIEL_BEREICHE.length);
    const belegt: Record<StartZielBereich, number> = { pow: 0, spe: 0, men: 0, soc: 0 };
    const vorliebe = (id: string, bereich: StartZielBereich) => {
      const w = profile.get(id)!.werte;
      return w[bereich] - (w.pow + w.spe + w.men + w.soc) / 4;
    };
    const wahl = new Map<string, StartZielBereich>();
    const paare = ids
      .flatMap((id) => START_ZIEL_BEREICHE.map((bereich) => ({ id, bereich })))
      .sort(
        (a, b) =>
          vorliebe(b.id, b.bereich) - vorliebe(a.id, a.bereich) ||
          farbStart.get(a.id)![a.bereich] - farbStart.get(b.id)![b.bereich] ||
          a.id.localeCompare(b.id) ||
          START_ZIEL_BEREICHE.indexOf(a.bereich) - START_ZIEL_BEREICHE.indexOf(b.bereich),
      );
    for (const { id, bereich } of paare) {
      if (wahl.has(id) || belegt[bereich] >= plaetze) continue;
      wahl.set(id, bereich);
      belegt[bereich] += 1;
    }

    const leichtestens = Math.max(BEREICH_BESTENFALLS, Math.round(n * BEREICH_ANTEIL_HOECHSTENS));
    for (const id of ids) {
      const erwartung = budgetRang.get(id)!;
      const abstand = Math.max(1, Math.round(1 + profile.get(id)!.ambition / 3));
      const bereich = wahl.get(id)!;
      teams[id] = {
        rang: Math.min(n, Math.max(1, erwartung - abstand)),
        rangErwartung: erwartung,
        bereich,
        bereichRang: Math.min(n, Math.max(BEREICH_BESTENFALLS, Math.min(leichtestens, farbStart.get(id)![bereich] - 1))),
        ligaGroesse: n,
        farbStart: farbStart.get(id)!,
      };
    }
  }
  return { seasonId: gameState.season.id, teams };
}

/** NEUES SPIEL: schreibt die Ziele einmal fest (nur unter der Regel). Idempotent: ein Stand der Saison bleibt. */
export function setzeStartZiele(gameState: GameState): GameState {
  if (!startZieleAktivFuer(gameState)) return gameState;
  if (gameState.seasonState.startZielStand?.seasonId === gameState.season.id) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, startZielStand: berechneStartZiele(gameState) } };
}

/** Die festgeschriebenen Ziele eines Teams in der laufenden Saison; `null` ohne Regel oder ab der zweiten Saison. */
export function startZielFuer(gameState: GameState, teamId: string): StartZielTeam | null {
  const stand = gameState.seasonState.startZielStand;
  if (!stand || stand.seasonId !== gameState.season.id || !startZieleAktivFuer(gameState)) return null;
  return stand.teams[teamId] ?? null;
}
