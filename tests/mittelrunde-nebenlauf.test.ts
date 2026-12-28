/**
 * KI-Einkaufsrunde zur Saisonmitte im Nebenprozess (`lib/season/mittelrunde-nebenlauf.ts`): Sperre während des Laufs, frei nach Erfolg
 * und Fehler, alter Weg nur, wenn nichts geschrieben wurde; die Marke allein rechnet kein Vorstandsvertrauen.
 */
import { beforeAll, describe, expect, it } from "vitest";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { entsperreSpielstand, istSchreibsperre, schreibsperreGrund } from "@/lib/persistence/schreibsperre";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { MITTELRUNDE_LAUF_MELDUNG, mittelrundeNebenlaufAktiv, rechneMittelRundeImNebenlauf } from "@/lib/season/mittelrunde-nebenlauf";

let saveId: string;
const fortschritt = () => undefined;

/** Schreibt wie das Kind: an der Sperre dieses Prozesses vorbei (das Kind hat sie nicht). */
function schreibeWieDasKind() {
  entsperreSpielstand(saveId);
  const save = createPersistenceService().getSaveById(saveId)!;
  createSaveRepository().saveGameState({ saveId, gameState: { ...save.gameState, saveVersion: (save.gameState.saveVersion ?? 0) + 1 } });
}

beforeAll(() => {
  resetDatabaseForTests();
  saveId = createPersistenceService().bootstrapSingleplayerSave().save.saveId;
}, 60_000);

describe("Einkaufsrunde im Nebenlauf", () => {
  it("ist außerhalb der Produktion aus und lässt sich abschalten", async () => {
    expect(mittelrundeNebenlaufAktiv({ NODE_ENV: "production" })).toBe(true);
    expect(mittelrundeNebenlaufAktiv({ NODE_ENV: "production", OLY_MITTELRUNDE_NEBENLAUF: "aus" })).toBe(false);
    expect(mittelrundeNebenlaufAktiv({ NODE_ENV: "test" })).toBe(false);
    expect(await rechneMittelRundeImNebenlauf({ saveId, fortschritt })).toBe(false);
  });

  it("sperrt jeden Schreibweg des Servers, solange der Prozess rechnet, und gibt danach frei", async () => {
    let gesperrt = false;
    const geschrieben = await rechneMittelRundeImNebenlauf({
      saveId,
      fortschritt,
      starter: async () => {
        expect(schreibsperreGrund(saveId)).toBe(MITTELRUNDE_LAUF_MELDUNG);
        const persistence = createPersistenceService();
        try {
          persistence.saveSingleplayerState(saveId, persistence.getSaveById(saveId)!.gameState);
        } catch (error) {
          gesperrt = istSchreibsperre(error);
        }
        return { ok: true, fehler: null };
      },
    });
    expect(geschrieben).toBe(true);
    expect(gesperrt).toBe(true);
    expect(schreibsperreGrund(saveId)).toBeNull();
  });

  it("nimmt den alten Weg nur, wenn der Prozess nichts geschrieben hat", async () => {
    expect(await rechneMittelRundeImNebenlauf({ saveId, fortschritt, starter: async () => ({ ok: false, fehler: "abgebrochen" }) })).toBe(false);
    expect(await rechneMittelRundeImNebenlauf({ saveId, fortschritt, starter: () => Promise.reject(new Error("kein Prozess")) })).toBe(false);
    expect(
      await rechneMittelRundeImNebenlauf({
        saveId,
        fortschritt,
        starter: async () => {
          schreibeWieDasKind();
          return { ok: false, fehler: "danach gestorben" };
        },
      }),
    ).toBe(true);
    expect(schreibsperreGrund(saveId)).toBeNull();
  });
});
