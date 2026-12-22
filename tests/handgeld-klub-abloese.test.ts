/**
 * HANDGELD AUF ABLOESE (22.12.): beim Vollzug eines Klubwechsels ist der Verkauf schon gebucht, der Spieler steht in keinem Kader mehr. `handgeldNurFrei`
 * („keine Abloese, kein Handgeld") darf sich darauf nicht verlassen; der Aufrufer sagt es mit `mitAbloese`.
 */
import { describe, expect, it } from "vitest";
import { handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";

const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const spieler = { id: "p1", name: "Teuer", marketValue: 90 };

function stand(imKader: boolean) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["season-1-md-1", "season-1-md-2"] },
    matchdayState: { matchdayId: "season-1-md-1" },
    seasonState: { seasonId: "season-1", matchdayResults: [], handgeldRegel: stempel, handgeldNurFrei: stempel },
    players: [spieler, ...Array.from({ length: 40 }, (_, i) => ({ id: `q${i}`, name: `q${i}`, marketValue: i + 1 }))],
    rosters: imKader ? [{ id: "r1", teamId: "T1", playerId: "p1" }] : [],
  } as never;
}

const vertrag = { jahresgehalt: 10, laufzeit: 3 };

describe("Handgeld: keine Abloese, kein Handgeld", () => {
  it("Vertragsloser Spitzenspieler bekommt Handgeld", () => {
    expect(handgeldFuerKauf(stand(false), spieler as never, vertrag)?.betrag).toBeGreaterThan(0);
  });

  it("Spieler noch im Kader (Vorschau vor dem Verkauf): keins", () => {
    expect(handgeldFuerKauf(stand(true), spieler as never, vertrag)).toBeNull();
  });

  it("Vollzug eines Klubwechsels (Verkauf schon gebucht, `mitAbloese`): keins", () => {
    expect(handgeldFuerKauf(stand(false), spieler as never, { ...vertrag, mitAbloese: true })).toBeNull();
  });
});
