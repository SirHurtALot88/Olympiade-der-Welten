/**
 * DISZIPLIN-NETZ (20.12.): acht Gruppen, Eckwert = Schnitt, Nebel aus verdeckten Untergrenzen, „Zuletzt angesehen“ je Manager-Team.
 * Reine Anzeige, die Wertung bleibt unberührt.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { foundationSeedDisciplines } from "@/lib/data/foundationSeedDisciplines";
import {
  NETZ_DISZIPLIN_IDS,
  NETZ_GRUPPEN,
  baueNetzFelder,
  gruppenUntergrenzeNebel,
  gruppenWert,
  nebelBereichText,
  netzPunkte,
  randStuecke,
} from "@/lib/foundation/disziplin-netz-modell";
import { leseZuletztAngesehen, merkeAngesehen } from "@/lib/foundation/zuletzt-angesehen-spieler";

describe("Disziplin-Netz: Gruppen", () => {
  it("acht Gruppen, jede der 20 Disziplinen genau einmal", () => {
    expect(NETZ_GRUPPEN).toHaveLength(8);
    expect(NETZ_DISZIPLIN_IDS).toHaveLength(20);
    expect(new Set(NETZ_DISZIPLIN_IDS).size).toBe(20);
    expect([...NETZ_DISZIPLIN_IDS].sort()).toEqual(foundationSeedDisciplines.map((d) => d.id).sort());
  });

  it("Reihenfolge im Uhrzeigersinn wie im Mockup; Breaking steht bei Härte, nicht bei der Show", () => {
    expect(NETZ_GRUPPEN.map((g) => g.name)).toEqual(["Kampf", "Härte", "Kopf", "Ballgefühl", "Bühne", "Führung", "Rennen", "Antritt"]);
    expect(NETZ_GRUPPEN.find((g) => g.id === "haerte")!.disziplinen).toContain("breaking");
    expect(NETZ_GRUPPEN.find((g) => g.id === "buehne")!.disziplinen).not.toContain("breaking");
  });
});

describe("Disziplin-Netz: Eckwert", () => {
  const kampf = NETZ_GRUPPEN[0]!;
  it("ist der Schnitt der Disziplinwerte der Gruppe", () => {
    const werte: Record<string, number> = { tdm: 60, "mini-dm": 30, hockey: 90 };
    expect(gruppenWert(kampf, (id) => werte[id])).toBe(60);
  });
  it("bleibt leer, wenn eine Disziplin fehlt (nichts erfinden)", () => {
    expect(gruppenWert(kampf, (id) => (id === "hockey" ? null : 50))).toBeNull();
    expect(gruppenWert(kampf, () => undefined)).toBeNull();
  });
});

describe("Disziplin-Netz: Nebel", () => {
  const kampf = NETZ_GRUPPEN[0]!;
  it("rechnet aus den verdeckten Untergrenzen, nie aus den wahren Werten", () => {
    // Wahre Werte 79, 71 und 70 haben dieselbe Untergrenze wie 70, 70, 70: kein Unterschied sichtbar.
    const a = gruppenUntergrenzeNebel(kampf, (id) => ({ tdm: 79, "mini-dm": 71, hockey: 70 })[id], 10);
    const b = gruppenUntergrenzeNebel(kampf, (id) => ({ tdm: 70, "mini-dm": 70, hockey: 70 })[id], 10);
    expect(a).toBe(70);
    expect(b).toBe(70);
  });
  it("Bereichstext folgt der Breite und deckelt bei 100", () => {
    expect(nebelBereichText(70, 10)).toBe("70–79");
    expect(nebelBereichText(75, 5)).toBe("75–79");
    expect(nebelBereichText(53.3, 10)).toBe("53–63");
    expect(nebelBereichText(95, 10)).toBe("95–100");
  });
});

describe("Disziplin-Netz: Geometrie", () => {
  it("Ecke 0 liegt oben, Wert 100 auf dem Rand, fehlender Wert in der Mitte", () => {
    const punkte = netzPunkte([100, null, 0, 0, 0, 0, 0, 0], 100, [200, 200]).split(" ");
    expect(punkte[0]).toBe("200.0,100.0");
    expect(punkte[1]).toBe("200.0,200.0");
  });
  it("ein Randstück je Disziplin der Gruppe", () => {
    expect(randStuecke(0, 3, 100, [0, 0])).toHaveLength(3);
    expect(randStuecke(3, 2, 100, [0, 0])).toHaveLength(2);
  });
});

describe("Disziplin-Netz: Vergleichsfelder", () => {
  it("Absolut: ein Eckwert je Spieler mit vollständiger Gruppe", () => {
    const voll = Object.fromEntries(NETZ_DISZIPLIN_IDS.map((id) => [id, 50]));
    const gameState = {
      players: [
        { id: "a", currentDisciplineValues: voll },
        { id: "b", currentDisciplineValues: { ...voll, tdm: null } },
      ],
      rosters: [],
      seasonState: {},
    } as never;
    const felder = baueNetzFelder(gameState, null);
    expect(felder.absolut.get("kampf")).toEqual([50]);
    expect(felder.absolut.get("rennen")).toEqual([50, 50]);
  });
});

describe("Zuletzt angesehen", () => {
  const speicher = new Map<string, string>();
  beforeEach(() => {
    speicher.clear();
    (globalThis as { window?: unknown }).window = {
      localStorage: { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v) },
    };
  });
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("neuester zuerst, ohne Doppelte, je Manager-Team getrennt", () => {
    merkeAngesehen("T1", "p1");
    merkeAngesehen("T1", "p2");
    merkeAngesehen("T1", "p1");
    merkeAngesehen("T2", "p9");
    expect(leseZuletztAngesehen("T1")).toEqual(["p1", "p2"]);
    expect(leseZuletztAngesehen("T2")).toEqual(["p9"]);
    expect(leseZuletztAngesehen(null)).toEqual([]);
  });
});
