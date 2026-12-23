import { describe, expect, it, vi } from "vitest";

import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { rechneBuchungVor, uebernimmVorbuchung } from "@/lib/season/matchday-vorbuchung";
import type { MatchdayAutoRunParams } from "@/lib/season/matchday-auto-run-service";

// Der Buchungsweg selbst ist hier egal (er hat eigene Tests): ersetzt durch „setzt die Kasse des ersten Klubs auf 47“.
vi.mock("@/lib/season/matchday-auto-run-service", () => ({
  runLocalMatchdayAutoRun: vi.fn(async (params: MatchdayAutoRunParams) => {
    const { createPersistenceService: dienst } = await import("@/lib/persistence/persistence-service");
    const persistence = dienst();
    const gs = persistence.getSaveById(params.saveId)!.gameState;
    persistence.saveSingleplayerState(params.saveId, { ...gs, teams: gs.teams.map((team, i) => (i === 0 ? { ...team, cash: 47 } : team)) });
    return { ok: true, status: "applied", summary: { standingsApplyAllowed: true } };
  }),
}));

const persistence = createPersistenceService();
const { save } = persistence.bootstrapSingleplayerSave();
const aufDerPlatte = () => createSaveRepository().getSaveById(save.saveId)!.gameState;
const setzeKasse = (cash: number) => {
  const gs = persistence.getSaveById(save.saveId)!.gameState;
  persistence.saveSingleplayerState(save.saveId, { ...gs, teams: gs.teams.map((team, i) => (i === 0 ? { ...team, cash } : team)) });
};
const auftrag = (extra: Partial<NonNullable<MatchdayAutoRunParams["options"]>> = {}): MatchdayAutoRunParams => ({
  saveId: save.saveId,
  seasonId: "season-1",
  matchdayId: "matchday-1",
  source: "sqlite",
  execute: true,
  options: { commitThroughSide: "d1", advanceAfterCashApply: false, stopOnTie: false, ...extra },
});

describe("Buchung vorrechnen", () => {
  it("schreibt beim Vorrechnen nichts und erst beim Uebernehmen", async () => {
    setzeKasse(1);
    expect(await rechneBuchungVor(auftrag())).toBe(true);
    expect(aufDerPlatte().teams[0]!.cash).toBe(1);
    expect(persistence.getSaveById(save.saveId)!.gameState.teams[0]!.cash).toBe(1);

    expect((await uebernimmVorbuchung(auftrag()))?.status).toBe("applied");
    expect(aufDerPlatte().teams[0]!.cash).toBe(47);
    // Nur einmal: ein zweiter Aufruf bucht wieder normal.
    expect(await uebernimmVorbuchung(auftrag())).toBeNull();
  });

  it("verwirft das Vorgerechnete, wenn sich der Spielstand geaendert hat", async () => {
    setzeKasse(2);
    expect(await rechneBuchungVor(auftrag())).toBe(true);
    setzeKasse(3);
    expect(await uebernimmVorbuchung(auftrag())).toBeNull();
    expect(aufDerPlatte().teams[0]!.cash).toBe(3);
  });

  it("uebernimmt nicht fuer einen anderen Auftrag (andere Disziplin, andere Vorschau)", async () => {
    setzeKasse(5);
    expect(await rechneBuchungVor(auftrag())).toBe(true);
    expect(await uebernimmVorbuchung(auftrag({ commitThroughSide: "d2" }))).toBeNull();
    expect(aufDerPlatte().teams[0]!.cash).toBe(5);
  });

  it("faellt aus, wenn abgeschaltet oder der Speicher knapp ist", async () => {
    setzeKasse(7);
    vi.stubEnv("OLY_BUCHUNG_VORRECHNEN", "aus");
    expect(await rechneBuchungVor(auftrag())).toBe(false);
    vi.stubEnv("OLY_BUCHUNG_VORRECHNEN", "");
    vi.stubEnv("OLY_BUCHUNG_VORRECHNEN_MIN_FREI_MB", "999999999");
    expect(await rechneBuchungVor(auftrag())).toBe(false);
    vi.unstubAllEnvs();
    expect(await uebernimmVorbuchung(auftrag())).toBeNull();
    expect(aufDerPlatte().teams[0]!.cash).toBe(7);
  });

  it("rechnet nie vor, wenn der Lauf den Spieltag weiterschalten wuerde", async () => {
    expect(await rechneBuchungVor(auftrag({ advanceAfterCashApply: true }))).toBe(false);
  });

  it("laesst aus dem Vorrechnen nichts durchrutschen, auch keinen Nachzuegler", async () => {
    setzeKasse(6);
    let spaeter: Promise<unknown> = Promise.resolve();
    await nurImSpeicher(save.saveId, async () => {
      spaeter = new Promise((resolve) => setTimeout(resolve, 5)).then(() => setzeKasse(999));
    });
    await expect(spaeter).rejects.toThrow("vorrechnen_darf_nicht_schreiben");
    expect(aufDerPlatte().teams[0]!.cash).toBe(6);
  });
});
