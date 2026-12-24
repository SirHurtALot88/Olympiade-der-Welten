/**
 * TRANSFERMARKT ZUM SAISONWECHSEL (23.12.). Gemeldet aus dem Saisontest: die App liess den ganzen Markt aus (0 Wechsel), nur der
 * Cockpit-Weg Schritt fuer Schritt fuehrte ihn aus. Gesichert wird: beide Wege dieselbe Wirkung, jede genau einmal, alles oder
 * nichts, Sperre und Wiederaufnahme des Hintergrundlaufs, und keine neue Saison an einem ungeoeffneten Fenster vorbei.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { wechselFensterNochZuOeffnen } from "@/lib/market/transfer-wechsel-fenster";
import { allesOderNichts } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { buildPreSeasonWorkflowPreview } from "@/lib/season/preseason-workflow-service";
import {
  advanceSeasonTransitionStep,
  advanceSeasonTransitionToWechselFenster,
  WECHSEL_FENSTER_ERST_NACH_VERTRAEGEN,
} from "@/lib/season/season-transition-service";
import {
  holeWechselFensterLaufNach,
  SPEICHER_KNAPP,
  starteWechselFensterLauf,
  wechselLaufStand,
} from "@/lib/season/wechsel-fenster-lauf";

const persistence = createPersistenceService();

/** Frische Liga am Ende der Saison, an den Vertraegen, mit einem vorgemerkten Kauf des ersten Menschenteams. */
function standAnDenVertraegen(kennung: string) {
  const save = persistence.createFreshSeasonOneSave({ saveId: `wechsel-${kennung}`, name: kennung });
  const gs = save.gameState;
  const teamId = gs.teams[0]!.teamId;
  const seasonId = gs.season.id;
  const imKader = new Set(gs.rosters.map((r) => r.playerId));
  const frei = gs.players
    .filter((p) => !imKader.has(p.id) && (p.marketValue ?? 0) > 0)
    .sort((a, b) => (a.marketValue ?? 0) - (b.marketValue ?? 0) || a.id.localeCompare(b.id))[0]!;
  const an = { seasonId, wechsel: [{ ab: null, format: "neu" as const }] };
  const eigene = gs.rosters.filter((r) => r.teamId === teamId);
  const naechster: GameState = {
    ...gs,
    gamePhase: "season_end_management",
    // Platz im Kader, Geld in der Kasse, kein auslaufender Vertrag beim Menschen.
    rosters: gs.rosters
      .filter((r) => r.teamId !== teamId || eigene.indexOf(r) < 8)
      .map((r) => (r.teamId === teamId ? { ...r, contractLength: 3, contractEndSeasonNumber: 3 } : r)),
    teams: gs.teams.map((t) => (t.teamId === teamId ? { ...t, cash: 500, budget: 500 } : t)),
    seasonState: {
      ...gs.seasonState,
      transferWechsel: an,
      transferImmer: an,
      teamControlSettings: { ...gs.seasonState.teamControlSettings, [teamId]: { ...gs.seasonState.teamControlSettings?.[teamId], teamId, controlMode: "manual" } as never },
      kaufVormerkungen: [{ id: "v1", teamId, playerId: frei.id, seasonId, vorgemerktAm: null, marktwertDamals: null, reserviert: frei.marketValue ?? 0 }],
    },
  };
  persistence.saveSingleplayerState(save.saveId, naechster);
  return { saveId: save.saveId, teamId, playerId: frei.id };
}

const laden = (saveId: string) => persistence.getSaveById(saveId)!;
const kaeufe = (saveId: string, playerId: string) => laden(saveId).gameState.transferHistory.filter((t) => t.playerId === playerId).length;
const kurz = (gs: GameState) => ({
  phase: gs.gamePhase,
  kader: gs.rosters.map((r) => `${r.teamId}:${r.playerId}`).sort(),
  kasse: gs.teams.map((t) => `${t.teamId}:${Math.round((t.cash ?? 0) * 100)}`).sort(),
});

describe("Fenster zum Saisonwechsel", () => {
  it("„Transferfenster öffnen“ bewirkt dasselbe wie Schritt für Schritt, und ein zweiter Aufruf nichts", async () => {
    const app = standAnDenVertraegen("app");
    const erg = await advanceSeasonTransitionToWechselFenster(laden(app.saveId), persistence);
    expect(erg.blockingReasons).toEqual([]);
    expect(laden(app.saveId).gameState.gamePhase).toBe("next_season_ready");
    expect(kaeufe(app.saveId, app.playerId)).toBe(1);
    expect(laden(app.saveId).gameState.seasonState.kaufVormerkungen).toEqual([]);

    const stufen = standAnDenVertraegen("stufen");
    for (let i = 0; i < 6; i += 1) {
      const schritt = await advanceSeasonTransitionStep(laden(stufen.saveId), persistence);
      if (!schritt.applied) break;
    }
    expect(kaeufe(stufen.saveId, stufen.playerId)).toBe(1);
    expect(kurz(laden(app.saveId).gameState)).toEqual(kurz(laden(stufen.saveId).gameState));

    const vorher = laden(app.saveId).updatedAt;
    await advanceSeasonTransitionToWechselFenster(laden(app.saveId), persistence);
    expect(laden(app.saveId).updatedAt).toBe(vorher);
  }, 300_000);

  it("Doppelklick: zwei gleichzeitige Aufrufe buchen den Kauf einmal", async () => {
    const s = standAnDenVertraegen("doppelt");
    const save = laden(s.saveId);
    await Promise.all([advanceSeasonTransitionToWechselFenster(save, persistence), advanceSeasonTransitionToWechselFenster(save, persistence)]);
    expect(kaeufe(s.saveId, s.playerId)).toBe(1);
  }, 300_000);

  it("vor den Verträgen gesperrt, und die neue Saison startet nicht am Fenster vorbei", async () => {
    const s = standAnDenVertraegen("sperre");
    persistence.saveSingleplayerState(s.saveId, { ...laden(s.saveId).gameState, gamePhase: "season_review" });
    const erg = await advanceSeasonTransitionToWechselFenster(laden(s.saveId), persistence);
    expect(erg.applied).toBe(false);
    expect(erg.blockingReasons).toContain(WECHSEL_FENSTER_ERST_NACH_VERTRAEGEN);
    expect(wechselFensterNochZuOeffnen(laden(s.saveId).gameState)).toBe(true);
    const vorschau = await buildPreSeasonWorkflowPreview(laden(s.saveId), persistence);
    expect(vorschau.blockingReasons).toContain("wechsel_fenster_nicht_geoeffnet");
  }, 300_000);

  it("alles oder nichts: bricht der Ablauf mittendrin ab, ist nichts gebucht", async () => {
    const s = standAnDenVertraegen("abbruch");
    const vorher = laden(s.saveId);
    await expect(
      allesOderNichts(s.saveId, async () => {
        persistence.saveSingleplayerState(s.saveId, { ...laden(s.saveId).gameState, gamePhase: "lineup_setup" });
        throw new Error("neustart");
      }),
    ).rejects.toThrow("neustart");
    expect(laden(s.saveId).updatedAt).toBe(vorher.updatedAt);
    expect(laden(s.saveId).gameState.gamePhase).toBe("season_end_management");
  }, 300_000);

  it("Hintergrundlauf: ein Lauf je Spielstand, Schreibsperre solange er rechnet, Wiederaufnahme nach Neustart", async () => {
    const s = standAnDenVertraegen("lauf");
    let starts = 0;
    let beenden: (ok: boolean) => void = () => {};
    const starter = () => {
      starts += 1;
      return new Promise<{ ok: boolean; fehler: string | null }>((resolve) => {
        beenden = (ok) => resolve({ ok, fehler: ok ? null : "weg" });
      });
    };
    const erster = starteWechselFensterLauf({ save: laden(s.saveId), persistence, starter });
    const zweiter = starteWechselFensterLauf({ save: laden(s.saveId), persistence, starter });
    expect(starts).toBe(1);
    expect(zweiter.stand).toBe(erster.stand);
    expect(laden(s.saveId).gameState.seasonState.wechselFensterLauf?.anlaeufe).toBe(1);
    expect(() => persistence.saveSingleplayerState(s.saveId, laden(s.saveId).gameState)).toThrow(/Transferfenster wird gerade geöffnet/);

    beenden(false);
    await erster.fertig;
    expect(wechselLaufStand(s.saveId)?.status).toBe("fehler");
    // Sperre wieder offen; ein Fehlschlag wird im selben Prozess nicht von allein wiederholt.
    persistence.saveSingleplayerState(s.saveId, laden(s.saveId).gameState);
    expect(holeWechselFensterLaufNach(s.saveId, persistence)?.status).toBe("fehler");

    // Neustart: kein Lauf im Speicher, die Marke steht noch da. Der echte Lauf raeumt sie weg.
    (globalThis as { __olyWechselLaeufe?: Map<string, unknown> }).__olyWechselLaeufe!.delete(s.saveId);
    await advanceSeasonTransitionToWechselFenster(laden(s.saveId), persistence);
    expect(laden(s.saveId).gameState.seasonState.wechselFensterLauf).toBeUndefined();
    expect(holeWechselFensterLaufNach(s.saveId, persistence)).toBeNull();
    expect(kaeufe(s.saveId, s.playerId)).toBe(1);
  }, 300_000);

  it("zu wenig Speicher: kein Start, keine Marke, der Klick sagt es; mit genug Platz läuft er", async () => {
    const s = standAnDenVertraegen("knapp");
    let starts = 0;
    const starter = () => {
      starts += 1;
      return Promise.resolve({ ok: true, fehler: null });
    };
    const knapp = starteWechselFensterLauf({ save: laden(s.saveId), persistence, starter, freiMb: () => 100 });
    expect(knapp.blockingReasons).toEqual([SPEICHER_KNAPP]);
    expect(starts).toBe(0);
    expect(wechselLaufStand(s.saveId)).toBeNull();
    expect(laden(s.saveId).gameState.seasonState.wechselFensterLauf).toBeUndefined();

    const genug = starteWechselFensterLauf({ save: laden(s.saveId), persistence, starter, freiMb: () => 4000 });
    expect(genug.blockingReasons).toEqual([]);
    await genug.fertig;
    expect(starts).toBe(1);
  }, 300_000);

  it("dauerhaft zu wenig Speicher: sofortiger zweiter Klick wartet noch, nach einer Minute startet er trotzdem", async () => {
    const s = standAnDenVertraegen("dauerhaft-knapp");
    let starts = 0;
    const klick = (jetzt: number) =>
      starteWechselFensterLauf({
        save: laden(s.saveId),
        persistence,
        starter: () => {
          starts += 1;
          return Promise.resolve({ ok: true, fehler: null });
        },
        freiMb: () => 100,
        jetzt,
      });
    const beginn = 1_000_000_000;
    expect(klick(beginn).blockingReasons).toEqual([SPEICHER_KNAPP]);
    expect(klick(beginn + 5_000).blockingReasons).toEqual([SPEICHER_KNAPP]);
    expect(starts).toBe(0);
    const spaeter = klick(beginn + 61_000);
    expect(spaeter.blockingReasons).toEqual([]);
    await spaeter.fertig;
    expect(starts).toBe(1);
  }, 300_000);
});
