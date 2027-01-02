import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { gezeigtGegenGebucht } from "@/lib/battle/gezeigt-gegen-gebucht";
import { ARENA_RESOLVED_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import type { GameState } from "@/lib/data/olyDataTypes";
import { invalidateLocalTransfermarktCachesForSave } from "@/lib/market/transfermarkt-local-service";
import { mitNeuenFormaten } from "@/lib/resolve/arena-testansicht-formate";
import { buildBattleModeLeagueSplitSave } from "@/tests/helpers/build-battle-mode-league-split-save";

/**
 * GEZEIGT = GEBUCHT (02.01., Chris: „D-P 0 Pkt? Warum?“, docs/regeln/gezeigt-gebucht.md): je Disziplin ein Spiel, einmal mit dem
 * Rechner der Buchung, einmal mit der Nutzlast der Arena bis zum Schluss. Beide Endstände müssen gleich sein. Gerechnet wird mit allen
 * neuen Regeln und mit Figuren, die nur im Spielstand eine Kampfart haben (an beidem ist die Buchung schon vorbeigelaufen).
 */
const DISZIPLINEN = [...new Set([...ARENA_RESOLVED_DISCIPLINE_IDS, "battlefield", "mini-dm"])].sort();
const ROLLEN = [["magie", "stab"], ["fernkampf", "bogen"], ["assassine", "dolch"]] as const;

let kontext: { gameState: GameState; saveId: string; matchdayId: string } | null = null;

/** Der Spieltag traegt diese Disziplin; ihr Partner ist eine, die das Feld `schiri` bzw. die Kampfart nicht selbst setzt. */
function amSpieltag(gameState: GameState, matchdayId: string, disziplin: string): GameState {
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      disciplineSchedule: gameState.seasonState.disciplineSchedule?.map((tag) =>
        tag.matchdayId === matchdayId
          ? ({ ...tag, discipline1: { ...tag.discipline1, disciplineId: disziplin }, discipline2: { ...tag.discipline2, disciplineId: disziplin === "tennis" ? "fechten" : "tennis" } } as typeof tag)
          : tag,
      ),
    },
  };
}

beforeAll(async () => {
  const gebaut = await buildBattleModeLeagueSplitSave({ sqlitePath: path.join(os.tmpdir(), `oly-gezeigt-gebucht-${randomUUID()}.sqlite`), logPrefix: "[gezeigt-gebucht]" });
  const matchdayId = gebaut.persistence.getSaveById(gebaut.saveId)!.gameState.matchdayState.matchdayId;
  applyAiLegacyLineupBatchLocally({ saveId: gebaut.saveId, seasonId: gebaut.seasonId, matchdayId, dryRun: false, includeWarningTeams: true, overwriteExisting: true }, gebaut.persistence);
  const gs = gebaut.persistence.getSaveById(gebaut.saveId)!.gameState;
  const players = gs.players.map((p, i) => (i % 2 ? p : { ...p, name: `Prüffigur ${i}`, kampfart: { rolle: ROLLEN[(i / 2) % 3]![0], waffe: ROLLEN[(i / 2) % 3]![1], ruestung: "leicht", element: null } }));
  kontext = { gameState: mitNeuenFormaten({ ...gs, players } as GameState), saveId: gebaut.saveId, matchdayId };
}, 600_000);

afterAll(() => {
  if (kontext) invalidateLocalTransfermarktCachesForSave(kontext.saveId);
});

describe("Arena: gezeigter Endstand = gebuchter Endstand", () => {
  it.each(DISZIPLINEN)("%s", async (disziplin) => {
    const { gameState, saveId, matchdayId } = kontext!;
    const spiele = await gezeigtGegenGebucht({ gameState: amSpieltag(gameState, matchdayId, disziplin), saveId, matchdayId, disziplin, anzahl: disziplin === "mini-dm" ? 6 : 1 });
    expect(spiele.length).toBeGreaterThan(0);
    for (const s of spiele) {
      expect(s.hinweis, s.spiel).toBeUndefined();
      expect({ spiel: s.spiel, endstand: s.gezeigt }).toEqual({ spiel: s.spiel, endstand: s.gebucht });
    }
  }, 240_000);

  it("ein alter, ohne Kampfart gebuchter Battlefield-Spieltag wird auch ohne Kampfart gezeigt", async () => {
    const { gameState, saveId, matchdayId } = kontext!;
    const alt = { ...gameState, seasonState: { ...gameState.seasonState, podKampfart: { seasonId: gameState.season.id, wechsel: [{ ab: null, format: "alt" as const }] } } };
    for (const s of await gezeigtGegenGebucht({ gameState: amSpieltag(alt, matchdayId, "battlefield"), saveId, matchdayId, disziplin: "battlefield", anzahl: 1 })) expect(s.gezeigt).toEqual(s.gebucht);
  }, 240_000);
});
