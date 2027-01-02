/**
 * FORM-BILANZ (29.11., `lib/foundation/form-bilanz-modell.ts`, Reiter „Form-Bilanz“ im Taktik-Bereich).
 * Zusicherung „gezeigt = gebucht“: die Ursachen-Zerlegung geht auf die gebuchte Formbewegung auf (Rest nur Rundung), der Liga-Vergleich
 * kennt nur die KI-Teams, fremde Einzelspieler kommen nicht vor, und die Seite ist an Taktik-Reiter, Router und Mehrspieler-Quelle angeschlossen.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import type { GameState, PlayerFormVerlaufEintrag } from "@/lib/data/olyDataTypes";
import { baueFormBilanz, kadertiefeGruppe } from "@/lib/foundation/form-bilanz-modell";
import { advancePlayerFormDetail } from "@/lib/morale/form-moral-modifikator";

const quelle = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

/** Ein Spieler-Verlauf, wie ihn `advancePlayerFormState` buchen wuerde (v2: Verletzung einmal, Folgetag gesperrt, Ueberlastung `u`). */
function verlauf(spiele: boolean[], residuum: number[], verletztTag: number, ueberlast: number[]): PlayerFormVerlaufEintrag[] {
  let form = 50;
  return spiele.map((spielt, i) => {
    const verletzt = i === verletztTag;
    const gesperrt = i === verletztTag + 1;
    const { form: f1, bremse } = advancePlayerFormDetail({ form, eingesetzt: spielt && !gesperrt, residuum: residuum[i], erschoepfung: 30, verletzt });
    const u = ueberlast[i] ?? 0;
    const neu = Math.round(Math.max(0, f1 - u) * 10) / 10;
    const e: PlayerFormVerlaufEintrag = { m: `md-${i + 1}`, f: neu };
    if (spielt && !gesperrt) {
      e.e = 1;
      e.l = Math.round(50 + residuum[i] * 100);
      e.x = 50;
      e.d = "hockey";
    }
    if (bremse && (spielt || verletzt)) e.b = { a: bremse.art === "verletzung" ? "v" : "e", p: bremse.punkte };
    if (u > 0) e.u = u;
    if (verletzt || gesperrt) e.w = 1;
    if (i === 0) e.v = 50;
    form = neu;
    return e;
  });
}

function spielstand(): GameState {
  const spieler = (id: string, teamId: string, v: PlayerFormVerlaufEintrag[]) => ({ playerId: id, teamId, form: v[v.length - 1].f, lastSeasonId: "season-1", lastMatchdayId: "md-8", appearances: 5, verlauf: v });
  const v1 = verlauf([true, true, false, true, true, true, false, true], [0.1, -0.2, 0, 0.22, -0.05, 0.1, 0, -0.1], 3, [0, 0, 0, 0, 2, 0, 0, 0]);
  const v2 = verlauf([true, true, true, true, true, true, true, true], [0, 0, 0, 0, 0, 0, 0, 0], -1, []);
  const teams = [
    { teamId: "T-1", name: "Eins", humanControlled: true },
    { teamId: "K-1", name: "KI Eins", humanControlled: false },
    { teamId: "K-2", name: "KI Zwei", humanControlled: false },
  ];
  return {
    season: { id: "season-1" },
    seasonState: { seasonId: "season-1", formRegel: { seasonId: "season-1", regel: "v2" }, matchdayResults: [], playerDisciplinePerformances: [], standings: { "T-1": { points: 10 }, "K-1": { points: 12 }, "K-2": { points: 3 } } },
    teams,
    players: [
      { id: "p1", name: "Eins", className: "Rogue", trainingMode: "hart" },
      { id: "p2", name: "Zwei", className: "Mage", trainingMode: "leicht" },
      { id: "p3", name: "Fremd", className: "Mage", trainingMode: "leicht" },
    ],
    rosters: [
      { playerId: "p1", teamId: "T-1" },
      { playerId: "p2", teamId: "T-1" },
      { playerId: "p3", teamId: "K-1" },
    ],
    playerFormState: [spieler("p1", "T-1", v1), spieler("p2", "T-1", v2), spieler("p3", "K-1", v2)],
  } as unknown as GameState;
}

describe("Form-Bilanz: Zerlegung = gebuchte Formbewegung", () => {
  const bilanz = baueFormBilanz(spielstand(), "T-1")!;

  it("kennt Regel, Spieltage, Rang und Kader des eigenen Teams", () => {
    expect(bilanz.regel).toBe("v2");
    expect(bilanz.spieltage).toBe(8);
    expect(bilanz.tabellenRang).toBe(2);
    expect(bilanz.kader).toBe(2);
    expect(bilanz.spieler.map((s) => s.name).sort()).toEqual(["Eins", "Zwei"]);
  });

  it("die fuenf Ursachen gehen auf: der Rest ist nur Rundung (Verlauf auf eine Stelle gespeichert)", () => {
    for (const s of bilanz.spieler) {
      expect(Math.abs(s.teile.rest)).toBeLessThan(0.06 * s.tage + 1e-9);
    }
    expect(bilanz.pruefAbweichung).toBeLessThan(0.06);
  });

  it("Verletzung kostet unter v2 einmal 10, Training steht als eigene Ursache", () => {
    const eins = bilanz.spieler.find((s) => s.name === "Eins")!;
    expect(eins.teile.verletzung).toBe(-10);
    expect(eins.verletzungsFaelle).toBe(1);
    expect(eins.verletzungsTage).toBe(2);
    expect(eins.teile.training).toBe(-2);
    expect(eins.trainingsStufe).toBe("hart");
    const zwei = bilanz.spieler.find((s) => s.name === "Zwei")!;
    expect(zwei.teile.verletzung).toBe(0);
    expect(zwei.teile.training).toBe(0);
  });
});

describe("Form-Bilanz: Tabellenrang nur in der eigenen Liga", () => {
  it("zaehlt Rang und Teamzahl innerhalb der Liga, nicht ueber beide Ligen (Runde 6: „Rang 30 von 40“)", () => {
    const gs = spielstand();
    const ss = gs.seasonState as unknown as { standings: Record<string, { points: number }>; leagueByTeamId: Record<string, string> };
    ss.standings = { "T-1": { points: 10 }, "K-1": { points: 12 }, "K-2": { points: 30 } };
    ss.leagueByTeamId = { "T-1": "liga1", "K-1": "liga1", "K-2": "liga2" };
    const b = baueFormBilanz(gs, "T-1")!;
    expect(b.tabellenRang).toBe(2);
    expect(b.teamAnzahl).toBe(2);
  });
});

describe("Form-Bilanz: Liga-Vergleich und Nebel", () => {
  const bilanz = baueFormBilanz(spielstand(), "T-1")!;

  it("der Vergleich ist das Mittel der KI-Teams, nie ein einzelnes fremdes Team", () => {
    expect(bilanz.kiTeams).toBe(1);
    expect(bilanz.liga).not.toBeNull();
    expect(bilanz.liga!.teamId).toBe("liga");
  });

  it("fremde Einzelspieler tauchen nicht auf", () => {
    expect(bilanz.spieler.some((s) => s.playerId === "p3")).toBe(false);
  });

  it("Kadertiefe-Gruppen kennen nur Gruppenwerte", () => {
    expect(kadertiefeGruppe(9).id).toBe("9");
    expect(kadertiefeGruppe(10).id).toBe("10");
    expect(kadertiefeGruppe(12).id).toBe("11-12");
    expect(kadertiefeGruppe(14).id).toBe("13");
    for (const g of bilanz.kadertiefe) expect(Object.keys(g)).not.toContain("playerId");
  });

  it("ohne Verlauf der laufenden Saison gibt es keine Bilanz-Zeilen", () => {
    const leer = spielstand();
    (leer as unknown as { playerFormState: unknown[] }).playerFormState = [];
    const b = baueFormBilanz(leer, "T-1")!;
    expect(b.hatVerlauf).toBe(false);
    expect(b.spieler).toHaveLength(0);
  });
});

describe("Form-Bilanz: Anschluss an Taktik, Router und Mehrspieler", () => {
  it("der Taktik-Reiter hat „Form-Bilanz“ neben der Einsatzliste und zeigt die Seite fuer das AKTIVE Manager-Team", () => {
    const shell = quelle("app/foundation/FoundationShellRouterBody.tsx");
    // Chris 02.01.: die Reiter stehen im Kopf der Ansicht (TaktikReiter), nicht in einer eigenen Zeile der Shell.
    expect(quelle("app/foundation/shared/TaktikReiter.tsx")).toContain("TAKTIK_REITER.map(");
    // Neue Taktikseite: „Form-Bilanz“ steht dort in der Reiter-Zeile neben den beiden Disziplinen.
    expect(quelle("app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx")).toContain("onClick: props.onFormBilanz");
    expect(quelle("app/foundation/form-bilanz/FormBilanzModern.tsx")).toContain("<TaktikReiter");
    expect(quelle("lib/foundation/suche-ziele.ts")).toContain('{ id: "formBilanz", label: "Form-Bilanz" }');
    expect(shell).toContain("<FormBilanzModern gameState={gameState} teamId={activeManagerTeamId} />");
    const lab = quelle("app/foundation/legacy-lineup-lab/LegacyLineupLabClient.tsx");
    expect(lab).toContain('draftBoardView === "formBilanz" && props.formBilanzSlot');
  });

  it("die Seite ist rein lesend und fest an keinen Besitzer gebunden", () => {
    const seite = quelle("app/foundation/form-bilanz/FormBilanzModern.tsx");
    expect(seite).not.toMatch(/fetch\(/);
    expect(seite).not.toContain("user_local");
    expect(seite).not.toContain('"Chris"');
    expect(seite).toContain('data-testid="form-bilanz"');
  });
});
