import { describe, expect, it } from "vitest";

import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";

const persistence = createPersistenceService();
const { save } = persistence.bootstrapSingleplayerSave();
const aufDerPlatte = () => createSaveRepository().getSaveById(save.saveId)!.gameState;
const mitKasse = (cash: number) => {
  const gs = persistence.getSaveById(save.saveId)!.gameState;
  return { ...gs, teams: gs.teams.map((team, index) => (index === 0 ? { ...team, cash } : team)) };
};

describe("gesammelt speichern", () => {
  it("haelt den Stand im Speicher und schreibt ihn am Ende einmal", () => {
    const vorher = aufDerPlatte().teams[0]!.cash;
    const ergebnis = gesammeltSpeichern(save.saveId, () => {
      persistence.saveSingleplayerState(save.saveId, mitKasse(111));
      expect(persistence.getSaveById(save.saveId)!.gameState.teams[0]!.cash).toBe(111);
      // Ein zweiter Dienst (so legt ihn sich der Kaufweg an) sieht denselben Stand.
      expect(createPersistenceService().getSaveById(save.saveId)!.gameState.teams[0]!.cash).toBe(111);
      expect(aufDerPlatte().teams[0]!.cash).toBe(vorher);
      persistence.saveSingleplayerState(save.saveId, mitKasse(222));
      return "fertig";
    });
    expect(ergebnis).toBe("fertig");
    expect(aufDerPlatte().teams[0]!.cash).toBe(222);
    expect(persistence.getSaveById(save.saveId)!.gameState.teams[0]!.cash).toBe(222);
  });

  it("schreibt auch dann, wenn der Ablauf spaeter abbricht", () => {
    expect(() =>
      gesammeltSpeichern(save.saveId, () => {
        persistence.saveSingleplayerState(save.saveId, mitKasse(333));
        throw new Error("abbruch");
      }),
    ).toThrow("abbruch");
    expect(aufDerPlatte().teams[0]!.cash).toBe(333);
  });

  it("verwirft auf Wunsch alles, wenn der Ablauf mittendrin abbricht", () => {
    const vorher = aufDerPlatte().teams[0]!.cash;
    expect(() =>
      gesammeltSpeichern(
        save.saveId,
        () => {
          persistence.saveSingleplayerState(save.saveId, mitKasse(444));
          throw new Error("abbruch");
        },
        { beiAbbruch: "verwerfen" },
      ),
    ).toThrow("abbruch");
    expect(aufDerPlatte().teams[0]!.cash).toBe(vorher);
    expect(persistence.getSaveById(save.saveId)!.gameState.teams[0]!.cash).toBe(vorher);
  });
});
