import { beforeAll, describe, expect, it } from "vitest";

import { baueAltSaison } from "@/lib/foundation/spielerprofil-einsatz-saison-alt";
import type { GameState } from "@/lib/data/olyDataTypes";

/** Datenbank-Attrappe ohne Archivzeilen: die Frage ist nur, was aus dem Rückblick wird. */
const leer = { prepare: () => ({ all: () => [] }) } as never;
const stand = (snapshot: Record<string, unknown>) =>
  ({ teams: [], disciplines: [], season: { id: "season-3" }, seasonState: { seasonSnapshots: [{ seasonId: "season-1", status: "completed", ...snapshot }] } }) as unknown as GameState;
const frage = (gameState: GameState) => baueAltSaison({ gameState, db: leer, saveId: "s", playerId: "p1", saisonId: "season-1" });

describe("Frühere Saison im Profil", () => {
  let verdichtet: ReturnType<typeof frage>;
  beforeAll(() => {
    verdichtet = frage(stand({ playerDisciplinePerformances: [], playerPerformances: [{ playerId: "p1", appearances: 3, totalPoints: 12.5 }] }));
  });

  it("ohne Einzelzeilen: sagt das und nennt die Summen", () => {
    expect(verdichtet).toMatchObject({ einzeln: false, zeilen: [], summe: { einsaetze: 3, pp: 12.5 } });
  });

  it("ohne Summen keine 0,0", () => {
    expect(frage(stand({ playerPerformances: [] })).summe).toBeNull();
  });
});
