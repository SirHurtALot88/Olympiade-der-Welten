/**
 * Gebündelt speichern (`lib/persistence/gesammelt-speichern.ts`, KI-Einkaufsrunde zur Saisonmitte): geschrieben wird erst an der
 * Atempause; was andere dort speichern, gilt danach weiter; nie wird ein fremder Stand überschrieben.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import { BUENDEL_MS, gebuendelteAtempause, gebuendeltSpeichern, istGebuendelt, istNurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import type { GameState, LineupDraft } from "@/lib/data/olyDataTypes";

let saveId: string;
const ausDerDb = () => createSaveRepository().getSaveById(saveId)!.gameState;
const version = () => createSaveRepository().getSaveVersionMetadata(saveId)!.saveVersion;

/** Haengt eine Ereignis-Kennung an: so ist sichtbar, wessen Aenderung im Stand steht. */
function schreibe(marke: string) {
  const persistence = createPersistenceService();
  const gameState: GameState = persistence.getSaveById(saveId)!.gameState;
  persistence.saveSingleplayerState(saveId, { ...gameState, appliedEventIds: [...(gameState.appliedEventIds ?? []), marke] });
}
/** Eine andere Anfrage: ausserhalb des Ablaufs, direkt auf der Datenbank. */
let fremdeAnfrage: (() => void) | null = null;
const andereKommenDran = async () => {
  const anfrage = fremdeAnfrage;
  fremdeAnfrage = null;
  anfrage?.();
};
const mensch = (marke: string) => () => {
  const save = createSaveRepository().getSaveById(saveId)!;
  createSaveRepository().saveGameState({
    saveId,
    gameState: { ...save.gameState, saveVersion: (save.gameState.saveVersion ?? 0) + 1, appliedEventIds: [...(save.gameState.appliedEventIds ?? []), marke] },
  });
};

beforeAll(() => {
  resetDatabaseForTests();
  saveId = createPersistenceService().bootstrapSingleplayerSave().save.saveId;
}, 60_000);

describe("gebündelt speichern", () => {
  it("schreibt erst nach der Bündelzeit und rechnet danach auf dem Stand des Menschen weiter", async () => {
    const uhr = vi.spyOn(Date, "now");
    let jetzt = 1_000_000;
    uhr.mockImplementation(() => jetzt);
    await gebuendeltSpeichern(saveId, async () => {
      expect(istGebuendelt()).toBe(true);
      expect(istNurImSpeicher()).toBe(false);
      const vorher = version();
      schreibe("ki-1");
      await gebuendelteAtempause(andereKommenDran);
      expect(version()).toBe(vorher);
      jetzt += BUENDEL_MS;
      fremdeAnfrage = mensch("mensch-1");
      await gebuendelteAtempause(andereKommenDran);
      expect(ausDerDb().appliedEventIds).toEqual(expect.arrayContaining(["ki-1", "mensch-1"]));
      schreibe("ki-2");
    });
    uhr.mockRestore();
    expect(ausDerDb().appliedEventIds).toEqual(expect.arrayContaining(["ki-1", "mensch-1", "ki-2"]));
    expect(istGebuendelt()).toBe(false);
  });

  it("behält Aufstellung und Training, die ein Mensch mitten in der Runde speichert", async () => {
    const uhr = vi.spyOn(Date, "now");
    let jetzt = 2_000_000;
    uhr.mockImplementation(() => jetzt);
    const aufstellung = { lineupId: "mensch-aufstellung", teamId: "M-M", entries: [] } as unknown as LineupDraft;
    const spielerId = ausDerDb().players[0]!.id;
    await gebuendeltSpeichern(saveId, async () => {
      schreibe("ki-vorher");
      jetzt += BUENDEL_MS;
      fremdeAnfrage = () => {
        const save = createSaveRepository().getSaveById(saveId)!;
        createSaveRepository().saveGameState({
          saveId,
          gameState: {
            ...save.gameState,
            saveVersion: (save.gameState.saveVersion ?? 0) + 1,
            players: save.gameState.players.map((p) => (p.id === spielerId ? { ...p, trainingMode: "hart" as const } : p)),
            seasonState: { ...save.gameState.seasonState, lineupDrafts: [...(save.gameState.seasonState.lineupDrafts ?? []), aufstellung] },
          },
        });
      };
      await gebuendelteAtempause(andereKommenDran);
      schreibe("ki-nachher");
    });
    uhr.mockRestore();
    const danach = ausDerDb();
    expect(danach.appliedEventIds).toEqual(expect.arrayContaining(["ki-vorher", "ki-nachher"]));
    expect(danach.seasonState.lineupDrafts?.map((d) => d.lineupId)).toContain("mensch-aufstellung");
    expect(danach.players.find((p) => p.id === spielerId)?.trainingMode).toBe("hart");
  });

  it("überschreibt nichts, wenn jemand außerhalb einer Atempause gespeichert hat", async () => {
    await expect(
      gebuendeltSpeichern(saveId, async () => {
        schreibe("ki-3");
        fremdeAnfrage = mensch("mensch-2");
        await andereKommenDran();
      }),
    ).rejects.toThrow();
    expect(ausDerDb().appliedEventIds).toContain("mensch-2");
    expect(ausDerDb().appliedEventIds).not.toContain("ki-3");
  });
});
