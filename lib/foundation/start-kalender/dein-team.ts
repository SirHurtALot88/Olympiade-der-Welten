/**
 * „DEIN TEAM“ auf der Startseite (02.01.): wer zuletzt stark war und wer in der Krise steckt, jeweils mit Grund.
 * Reine Lesefunktion: PP aus der gebuchten Punktetabelle, „über/unter Soll“ wie bei der Leistungs-Moral, Moral und Form aus dem Stand.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { verletzteIdsVon } from "@/lib/foundation/team-seite-modell";
import { anteilAmSollFuer } from "@/lib/morale/leistung-vergleich";

export type TeamGrund =
  | { art: "soll"; prozent: number }
  | { art: "moral"; wert: number }
  | { art: "form"; wert: number }
  | { art: "disziplin"; name: string };

export type TeamKachel = { playerId: string; name: string; klasse: "stark" | "krise"; pp: number | null; grund: TeamGrund };

export type DeinTeam = { stark: TeamKachel[]; krise: TeamKachel[]; spieltag: number | null };

const MORAL_KRISE = 40;
const FORM_KRISE = 40;
const SOLL_KRISE = 0.75;
const SOLL_STARK = 1.05;

export function baueDeinTeam(gameState: GameState, teamId: string): DeinTeam {
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  const imKader = new Set(kader);
  const name = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  const verletzt = verletzteIdsVon(gameState);
  const reihe = gameState.season.matchdayIds;
  const gewertet = (gameState.seasonState.matchdayResults ?? [])
    .filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied")
    .sort((a, b) => reihe.indexOf(a.matchdayId) - reihe.indexOf(b.matchdayId));
  const letzter = gewertet.at(-1) ?? null;

  const pp = new Map<string, { punkte: number; bestes: { id: string; punkte: number } }>();
  if (letzter) {
    for (const e of buildSeasonPointsLedger(gameState).pointEntries) {
      if (e.matchdayResultId !== letzter.id || e.teamId !== teamId || !imKader.has(e.playerId)) continue;
      const alt = pp.get(e.playerId);
      pp.set(e.playerId, {
        punkte: (alt?.punkte ?? 0) + e.points,
        bestes: alt && alt.bestes.punkte >= e.points ? alt.bestes : { id: e.disciplineId, punkte: e.points },
      });
    }
  }
  const punkte = (id: string) => (pp.has(id) ? Math.round(pp.get(id)!.punkte * 10) / 10 : null);

  const form = new Map((gameState.playerFormState ?? []).map((z) => [z.playerId, z.form] as const));
  const moral = new Map((gameState.playerMoraleState ?? []).map((z) => [z.playerId, z.morale] as const));

  /** Der schwerste Grund eines Spielers, `null` = keine Krise. */
  const kriseVon = (id: string): { grund: TeamGrund; schwere: number } | null => {
    const gruende: Array<{ grund: TeamGrund; schwere: number }> = [];
    const m = moral.get(id);
    if (m != null && m < MORAL_KRISE) gruende.push({ grund: { art: "moral", wert: Math.round(m) }, schwere: 1 - m / MORAL_KRISE + 0.2 });
    const f = form.get(id);
    if (f != null && f < FORM_KRISE) gruende.push({ grund: { art: "form", wert: Math.round(f) }, schwere: 1 - f / FORM_KRISE + 0.1 });
    const anteil = anteilAmSollFuer(gameState, id);
    if (anteil != null && anteil < SOLL_KRISE) gruende.push({ grund: { art: "soll", prozent: Math.round((anteil - 1) * 100) }, schwere: 1 - anteil });
    return gruende.sort((a, b) => b.schwere - a.schwere)[0] ?? null;
  };
  const krise = kader
    .filter((id) => !verletzt.has(id))
    .map((id) => ({ id, k: kriseVon(id) }))
    .filter((x): x is { id: string; k: NonNullable<ReturnType<typeof kriseVon>> } => x.k != null)
    .sort((a, b) => b.k.schwere - a.k.schwere)
    .slice(0, 2)
    .map(({ id, k }): TeamKachel => ({ playerId: id, name: name.get(id) ?? id, klasse: "krise", pp: punkte(id), grund: k.grund }));

  const inKrise = new Set(krise.map((k) => k.playerId));
  const disziplin = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
  const stark = [...pp.entries()]
    .filter(([id, w]) => w.punkte > 0 && !inKrise.has(id))
    .sort((a, b) => b[1].punkte - a[1].punkte)
    .slice(0, 5 - krise.length)
    .map(([id, w]): TeamKachel => {
      const anteil = anteilAmSollFuer(gameState, id);
      return {
        playerId: id,
        name: name.get(id) ?? id,
        klasse: "stark",
        pp: punkte(id),
        grund: anteil != null && anteil >= SOLL_STARK ? { art: "soll", prozent: Math.round((anteil - 1) * 100) } : { art: "disziplin", name: disziplin(w.bestes.id) },
      };
    });

  return { stark, krise, spieltag: letzter ? reihe.indexOf(letzter.matchdayId) + 1 : null };
}
