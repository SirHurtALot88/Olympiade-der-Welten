import { describe, expect, it } from "vitest";
import { aufgegebeneDisziplinen, disziplinLage, lageHebung, ligaMittelfeld, type LageDisziplin } from "@/lib/ai/organic-squad/discipline-need";
import { draftKaderTragbar, KI_DRAFT_KADER_UNTERGRENZE } from "@/lib/ai/organic-squad/draft-adapter";
import type { GameState } from "@/lib/data/olyDataTypes";

const DISZIPLINEN: LageDisziplin[] = [
  { id: "kraft", category: "power", plaetze: 2 },
  { id: "lauf", category: "speed", plaetze: 2 },
  { id: "kopf", category: "mental", plaetze: 2 },
  { id: "gruppe", category: "social", plaetze: 6 },
];
const AUSGEGLICHEN = { pow: 0.25, spe: 0.25, men: 0.25, soc: 0.25 };
const kader = (wert: number) => [{ kraft: wert, lauf: wert, kopf: wert, gruppe: wert }, { kraft: wert, lauf: wert, kopf: wert, gruppe: wert }];

describe("Disziplin-Lage gegen das Liga-Feld", () => {
  it("die Linie ins Mittelfeld laesst rund ein Drittel der Gegner darunter", () => {
    const gegner = [20, 30, 40, 50, 60, 70, 80, 90].map(kader);
    // 8 Gegner, absteigend 90..20; Platz floor(8*0,65)=5 -> 40
    expect(ligaMittelfeld(gegner, DISZIPLINEN).kraft).toBe(40);
    expect(ligaMittelfeld([], DISZIPLINEN).kraft).toBe(0);
  });

  it("unbesetzte Plaetze zaehlen 0 und senken die Schwelle auf 0", () => {
    const lage = disziplinLage(kader(60), { kraft: 50, gruppe: 50 }, DISZIPLINEN);
    const kraft = lage.find((z) => z.disciplineId === "kraft")!;
    const gruppe = lage.find((z) => z.disciplineId === "gruppe")!;
    expect(kraft).toMatchObject({ eigen: 60, schwelle: 60, hinten: false });
    expect(gruppe).toMatchObject({ eigen: 20, schwelle: 0, hinten: true });
  });

  it("Zuschlag nur fuer verfolgte hintere Disziplinen und erst bei mehreren", () => {
    const mitte = { kraft: 50, lauf: 50, kopf: 50, gruppe: 50 };
    const lage = disziplinLage(kader(40), mitte, DISZIPLINEN);
    const zugang = { kraft: 80, lauf: 80, kopf: 80, gruppe: 80 };
    expect(lageHebung(zugang, lage, new Set())).toBeGreaterThan(0);
    expect(lageHebung(zugang, lage, new Set(DISZIPLINEN.map((d) => d.id)))).toBe(0);
    // Nur eine hintere Disziplin: kein Bedarf, die Eigenart entscheidet.
    expect(lageHebung(zugang, lage, new Set(["lauf", "kopf", "gruppe"]))).toBe(0);
    // Wer dort nicht besser ist als die eigene Schwelle, hebt nichts.
    expect(lageHebung({ kraft: 30, lauf: 30, kopf: 30 }, disziplinLage(kader(40), mitte, DISZIPLINEN.slice(0, 3)), new Set())).toBe(0);
  });

  it("ein knapper Rueckstand zaehlt mehr als ein hoffnungsloser", () => {
    const mitte = { kraft: 50, lauf: 50, kopf: 50 };
    const drei = DISZIPLINEN.slice(0, 3);
    const zugang = { kraft: 60 };
    const knapp = disziplinLage([{ kraft: 45, lauf: 10, kopf: 10 }, { kraft: 45, lauf: 10, kopf: 10 }], mitte, drei);
    const weit = disziplinLage([{ kraft: 10, lauf: 10, kopf: 10 }, { kraft: 10, lauf: 10, kopf: 10 }], mitte, drei);
    expect(lageHebung(zugang, knapp, new Set())).toBeGreaterThan(lageHebung(zugang, weit, new Set()));
  });

  it("aufgegeben werden 2 (ausgeglichen) bis 5 (einseitig) Disziplinen, zuerst auf der unwichtigsten Achse", () => {
    const zwanzig: LageDisziplin[] = (["power", "speed", "mental", "social"] as const).flatMap((category) =>
      [1, 2, 3, 4, 5].map((n) => ({ id: `${category}-${n}`, category, plaetze: 3 })),
    );
    const lage = disziplinLage([], Object.fromEntries(zwanzig.map((d) => [d.id, 50])), zwanzig);
    expect(aufgegebeneDisziplinen(lage, AUSGEGLICHEN).size).toBe(2);
    const einseitig = aufgegebeneDisziplinen(lage, { pow: 0.6, spe: 0.2, men: 0.15, soc: 0.05 });
    expect(einseitig.size).toBe(5);
    expect([...einseitig].every((id) => id.startsWith("social"))).toBe(true);
  });
});

describe("Kaderziel des KI-Startdrafts", () => {
  const leererStand = { players: [] } as unknown as GameState;

  it("auch ohne Startkasse bleiben 12 Spieltagsplaetze plus zwei Ausfaelle gedeckt", () => {
    expect(KI_DRAFT_KADER_UNTERGRENZE).toBe(6 + 6 + 2);
    expect(draftKaderTragbar(0, leererStand, 12)).toBe(14);
  });

  it("ein hoeherer Mindestkader hebt die Untergrenze mit", () => {
    expect(draftKaderTragbar(0, leererStand, 15)).toBe(16);
  });
});
