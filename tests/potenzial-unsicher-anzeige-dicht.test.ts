/**
 * UNSICHERES POTENZIAL: nichts Sichtbares haengt am wahren Wert. Zwei Staende mit derselben Schaetzung und verschiedenem wahren Wert:
 * nach einer Buchung duerfen sich NUR die gebuchten Attributzuwaechse (z/p/a und die daraus folgenden Werte) unterscheiden.
 */
import { beforeAll, describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildNewGameStateFromBaseline } from "@/lib/game/new-game-setup-service";
import { gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { accumulateMatchdayTrainingProgress } from "@/lib/training/matchday-training-accumulator";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { bestimmeTrainingsZiel, baueTrainingsZielKontext } from "@/lib/training/spieltag-training";
import { baueWachstumsRechnung, RECHNUNG_BREMSE_MIN } from "@/lib/training/wachstums-rechnung";
import { wachstumsFaktorenFuer } from "@/lib/training/wachstums-formel-tag";

let basis: GameState;
let ids: string[] = [];

const staerkeVon = (gs: GameState, p: Player) => gesamtwertAufAlteSkala(gs, gesamtwertAusAttributen(p.attributeSheetStats as never));

beforeAll(() => {
  const gs = buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode: "battle", saveId: "potenzial-dicht" }).gameState;
  const teamId = gs.teams[0]!.teamId;
  const frei = gs.players.filter((p) => p.attributeSheetStats && gs.playerPotential?.some((r) => r.playerId === p.id && r.wahresPotenzial != null));
  ids = frei.slice(0, 8).map((p) => p.id);
  basis = {
    ...gs,
    rosters: [...gs.rosters.filter((r) => !ids.includes(r.playerId)), ...ids.map((playerId) => ({ ...(gs.rosters[0] ?? {}), id: `r-${playerId}`, playerId, teamId }))],
  } as GameState;
}, 240_000);

/** Schaetzung je Spieler = heutige Staerke + `luft`, wahrer Wert = Staerke + `wahrLuft`. */
function stand(luft: number, wahrLuft: number): GameState {
  return {
    ...basis,
    playerPotential: basis.playerPotential!.map((r) => {
      const p = ids.includes(r.playerId) ? basis.players.find((x) => x.id === r.playerId)! : null;
      if (!p) return r;
      const s = staerkeVon(basis, p);
      return { ...r, hiddenPotentialScore: Math.min(99, Math.round(s + luft)), wahresPotenzial: Math.min(99, Math.round(s + wahrLuft)), potenzialFall: "normal" as const };
    }),
  };
}

const buche = (gs: GameState) => accumulateMatchdayTrainingProgress({ gameState: gs, seasonId: gs.season.id, matchdayId: gs.matchdayState.matchdayId });
const spieler = (gs: GameState, id: string) => gs.players.find((p) => p.id === id)!;
const ohneWahr = (gs: GameState) => gs.playerPotential!.map(({ wahresPotenzial: _w, potenzialFall: _f, ...rest }) => rest);
// BEKANNTER RESTKANAL: `d`/`w`/`v` (Ziel-Disziplin und Weg eines KI-Vorschlags) waehlt die Buchung mit den wahren Decken. Sie zu aendern
// wuerde die gebuchten Zuwaechse aendern; darum hier ausgenommen.
/** Alles am Spieler ausser dem, was die Buchung an Zuwachs legt (und den daraus abgeleiteten Werten). */
const ohneZuwachs = (p: Player) => {
  const { attributeSheetStats: _a, disciplineRatings: _d, coreStats: _c, currentDisciplineValues: _cd, disciplineTierCounts: _t, className: _k, seasonTrainingAccumulator: akku, ...rest } = p as Player & Record<string, unknown>;
  return { ...rest, akku: akku && { ...akku, updatedAt: "", verlauf: akku.verlauf?.map(({ z: _z, p: _p, a: _x, f: _f, d: _ziel, w: _weg, v: _vorliebe, ...e }) => e) } };
};

describe("potenzial-unsicher: kein Durchscheinen nach der Buchung", () => {
  it("gleiche Schaetzung, anderer wahrer Wert: nur die Zuwaechse unterscheiden sich; Prognose und Rechnung sind gleich", () => {
    const a = buche(stand(8, 0));
    const b = buche(stand(8, 30));
    expect(ohneWahr(b)).toEqual(ohneWahr(a));
    expect(ids.some((id) => JSON.stringify(spieler(a, id).attributeSheetStats) !== JSON.stringify(spieler(b, id).attributeSheetStats))).toBe(true);
    for (const id of ids) expect(ohneZuwachs(spieler(b, id))).toEqual(ohneZuwachs(spieler(a, id)));

    // Dieselben gebuchten Zuwaechse in Stand B eingesetzt: dann darf kein verborgener Wert mehr etwas aendern (auch „Was waere, wenn“).
    const bGleich = { ...b, players: a.players };
    for (const id of ids) {
      const rechne = (gs: GameState) => {
        const p = spieler(gs, id);
        const ziel = bestimmeTrainingsZiel(baueTrainingsZielKontext(gs, gs.matchdayState.matchdayId, new Set()), p);
        const prognose = ziel ? prognostiziereSaisonEntwicklung({ gameState: gs, player: p, ziel: ziel.ziel, quelle: ziel.quelle, modus: "hart" }) : null;
        return { netto: prognose?.netto, rechnung: baueWachstumsRechnung({ gameState: gs, player: p, prognose: prognose?.rechnung ?? null }) };
      };
      expect(rechne(bGleich)).toEqual(rechne(a));
    }
  }, 240_000);

  it("Schaetzung erreicht, wahr weit darueber: die Rechnung zeigt nie mehr als die Untergrenze der Bremse", () => {
    const b = buche(stand(0, 30));
    let geprueft = 0;
    for (const id of ids) {
      const p = spieler(b, id);
      const faktoren = wachstumsFaktorenFuer(b, p);
      const summe = Object.values(p.seasonTrainingAccumulator?.verlauf?.[0]?.z ?? {}).reduce((x: number, y) => x + (y ?? 0), 0);
      if (!faktoren || faktoren.alter <= 0 || summe <= 0) continue;
      const r = baueWachstumsRechnung({ gameState: b, player: p, prognose: { training: 0, leistung: 0, grund: 0, nachFaktoren: 0, angekommen: 0, abbau: 0 } })!;
      expect(r.potenzial).toBeLessThanOrEqual(Math.max(RECHNUNG_BREMSE_MIN, faktoren.potenzial) + 0.25);
      expect(r.training + r.grund).toBeLessThanOrEqual(summe / (faktoren.alter * faktoren.ansehen * RECHNUNG_BREMSE_MIN) + 1e-6);
      geprueft += 1;
    }
    expect(geprueft).toBeGreaterThan(0);
  });
});
