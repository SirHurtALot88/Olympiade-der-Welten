import { describe, expect, it } from "vitest";

import { laufendeTrainingsBasis } from "@/lib/ai/ki-klub-pflege";
import type { GameState } from "@/lib/data/olyDataTypes";
import { aktualisiereKapitaensDatensaetze } from "@/lib/morale/kapitaens-binde";
import { stempleKiKlubPflegeNeuesSpiel } from "@/lib/resolve/ki-klub-pflege";

import { kapitaensStand } from "./kapitaens-hilfe";

function stand(mitRegel: boolean): GameState {
  const g = kapitaensStand();
  const ki: GameState = {
    ...g,
    teams: g.teams.map((t) => ({ ...t, humanControlled: false })),
    seasonState: { ...g.seasonState, teamControlSettings: {} },
  };
  return mitRegel ? stempleKiKlubPflegeNeuesSpiel(ki) : ki;
}

const satz = (g: GameState) => g.teamCaptains!.find((r) => r.teamId === "T-H1")!;

describe("KI-Klub-Pflege: Binde", () => {
  const ohneVize = (g: GameState): GameState => {
    const voll = aktualisiereKapitaensDatensaetze(g);
    return { ...voll, teamCaptains: voll.teamCaptains!.map((r) => ({ ...r, vizePlayerId: null, vizePlayerName: null })) };
  };

  it("ernennt einen fehlenden Vize nach (ohne Regel bleibt er leer)", () => {
    expect(satz(aktualisiereKapitaensDatensaetze(ohneVize(stand(false)))).vizePlayerId).toBeNull();
    const neu = satz(aktualisiereKapitaensDatensaetze(ohneVize(stand(true))));
    expect(neu.vizePlayerId).toBeTruthy();
    expect(neu.vizePlayerId).not.toBe(neu.playerId);
  });

  it("besetzt die Binde neu, wenn der Kapitaen den Klub verlassen hat: der Vize rueckt nach", () => {
    const voll = aktualisiereKapitaensDatensaetze(stand(true));
    const alt = satz(voll);
    const weg: GameState = { ...voll, rosters: voll.rosters.filter((r) => r.playerId !== alt.playerId) };
    const neu = satz(aktualisiereKapitaensDatensaetze(weg));
    expect(neu.playerId).toBe(alt.vizePlayerId);
    expect(neu.vizePlayerId).toBeTruthy();
    expect([alt.playerId, neu.playerId]).not.toContain(neu.vizePlayerId);
  });
});

describe("KI-Klub-Pflege: Training waehrend der Saison", () => {
  it("leicht vom Saisonstart gilt nur, solange der Kader heute angeschlagen ist", () => {
    const g = stand(true);
    expect(laufendeTrainingsBasis(g, "T-H1", "light")).toBe("normal");
    const muede: GameState = { ...g, players: g.players.map((p) => ({ ...p, fatigue: 60 })) };
    expect(laufendeTrainingsBasis(muede, "T-H1", "light")).toBe("light");
    expect(laufendeTrainingsBasis(g, "T-H1", "hard")).toBe("hard");
    expect(laufendeTrainingsBasis(stand(false), "T-H1", "light")).toBe("light");
  });
});
