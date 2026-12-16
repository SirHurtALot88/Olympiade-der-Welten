/**
 * Persoenlichkeit im Spielerprofil (Scheibe A, 16.12.): Wissensstufen (Zahlen nur eigener Kader, nie Schaetzzahl), Herleitung stimmt mit den
 * Werten ueberein, Reiter heisst „Charakter“ nur mit Regel, Id bleibt `relations`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { charakterAnzeigeFuer, charakterStufe } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { PERSOENLICHKEITS_WERTE, persoenlichkeitVon, persoenlichkeitsHerleitung, type PersoenlichkeitsSpieler } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { sichtbareProfilReiter } from "@/lib/foundation/player-profile-service";

type Zeile = PersoenlichkeitsSpieler & { name: string };
const spieler = JSON.parse(readFileSync("data/generated/oly-player-stats.json", "utf8")) as Zeile[];
const lava = spieler.find((x) => x.name === "Lava Golem")!;

describe("Charakter-Anzeige: Wissensstufen", () => {
  it("eigener Spieler: alle neun Zahlen, Begriff, Beiwort, Herleitung", () => {
    const a = charakterAnzeigeFuer(lava, true, 0);
    expect(a.stufe).toBe(3);
    expect(a.begriff).toBe("Hitzkopf");
    expect(a.beiwort).toBe("laut");
    expect(Object.keys(a.werte ?? {})).toHaveLength(9);
    expect(a.herleitung).not.toBeNull();
  });
  it("fremd: nie eine Zahl, Stufen nach Aufdeckung", () => {
    expect(charakterStufe(false, 0)).toBe(0);
    expect(charakterStufe(false, 39)).toBe(0);
    expect(charakterStufe(false, 40)).toBe(1);
    expect(charakterStufe(false, 99)).toBe(1);
    expect(charakterStufe(false, 100)).toBe(2);
    for (const pct of [0, 50, 100]) {
      const a = charakterAnzeigeFuer(lava, false, pct);
      expect(a.werte).toBeNull();
      expect(a.herleitung).toBeNull();
    }
    expect(charakterAnzeigeFuer(lava, false, 0).begriff).toBeNull();
    expect(charakterAnzeigeFuer(lava, false, 50)).toMatchObject({ begriff: "Hitzkopf", beiwort: null });
    expect(charakterAnzeigeFuer(lava, false, 100)).toMatchObject({ begriff: "Hitzkopf", beiwort: "laut" });
  });
  it("Veraenderung ist leer: es wird nichts erfunden", () => {
    expect(charakterAnzeigeFuer(lava, true, 100).veraenderung).toEqual({});
  });
});

describe("Herleitung", () => {
  it("Mitte plus Quellen ergibt den Wert (bis auf Rundung und Begrenzung) fuer die ganze Liga", () => {
    for (const p of spieler.slice(0, 400)) {
      const h = persoenlichkeitsHerleitung(p);
      const w = persoenlichkeitVon(p).werte;
      for (const k of PERSOENLICHKEITS_WERTE) {
        expect(h[k].wert).toBe(w[k]);
        const roh = h[k].basis + h[k].traits + h[k].klasse + h[k].unterklassen + h[k].attribute + h[k].gesinnung;
        const erwartet = Math.max(1, Math.min(100, roh));
        expect(Math.abs(w[k] - erwartet)).toBeLessThanOrEqual(1);
      }
    }
  });
  it("Traits-Beitraege summieren sich auf den Traits-Anteil", () => {
    const h = persoenlichkeitsHerleitung(lava);
    for (const k of PERSOENLICHKEITS_WERTE) {
      expect(h[k].traitBeitraege.reduce((s, b) => s + b.delta, 0)).toBe(h[k].traits);
    }
  });
});

describe("Profil-Reiter", () => {
  it("ohne Regel wie bisher, mit Regel heisst Beziehungen Charakter (Id bleibt)", () => {
    expect(sichtbareProfilReiter(true).find((t) => t.id === "relations")?.label).toBe("Beziehungen");
    expect(sichtbareProfilReiter(false).some((t) => t.id === "relations")).toBe(false);
    expect(sichtbareProfilReiter(false, true).find((t) => t.id === "relations")?.label).toBe("Charakter");
    expect(sichtbareProfilReiter(true, true).find((t) => t.id === "relations")?.label).toBe("Charakter");
  });
});
