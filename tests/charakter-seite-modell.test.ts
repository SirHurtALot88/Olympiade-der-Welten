/**
 * Reiter „Charakter“ (23.12.), Datenkern: fremde Spieler verraten nichts ueber ihre Charakterwerte, eigene Werte stimmen mit dem Kern ueberein,
 * „sicher“ gemeldete Achsen sind bei jedem Traeger wirklich wahr, Wirkungen kommen aus den Tabellen des Spiels.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { baueCharakterSeite } from "@/lib/persoenlichkeit/charakter-seite-modell";
import { moralGrundText } from "@/lib/morale/moral-grund-text";
import { begriffFuer, charakterAnzeigeFuer } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { PERSOENLICHKEITS_WERTE, persoenlichkeitVon, sichereMerkmale, traitPraegung, type PersoenlichkeitsSpieler } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { praegendeZwei, wesenszugWirkungen } from "@/lib/persoenlichkeit/wesenszug-wirkung";
import { buildTrainingTraitSignal } from "@/lib/training/trait-training-signal";

type Zeile = PersoenlichkeitsSpieler & { id: string; name: string };
const alle = JSON.parse(readFileSync("data/generated/oly-player-stats.json", "utf8")) as Zeile[];
const nach = (name: string) => alle.find((x) => x.name === name)!;
const spielerVon = (z: Zeile) => ({ ...z, disciplineRatings: {}, preferredDisciplineIds: [], attributeSheetStats: z.attributeSheetStats });

const eigene = ["Lava Golem", "Krolach", "Umbros", "Tidesprinter"].map(nach);
const fremder = nach("Johanna");

function stand(fremd: Zeile) {
  return {
    season: { id: "s1", matchdayIds: [] },
    seasonState: {},
    teams: [
      { teamId: "T1", name: "Wir" },
      { teamId: "T2", name: "Die anderen" },
    ],
    players: [...eigene, fremd].map(spielerVon),
    rosters: [...eigene.map((z) => ({ teamId: "T1", playerId: z.id })), { teamId: "T2", playerId: fremd.id }],
    teamIdentities: [],
    disciplines: [],
    playerMoraleState: [],
  } as never;
}

const daten = (z: Zeile, teamId: string, extra: Record<string, unknown> = {}) =>
  ({
    playerId: z.id,
    name: z.name,
    teamId,
    className: z.className,
    traitsPositive: z.traitsPositive,
    traitsNegative: z.traitsNegative,
    hiddenPositiveTraitCount: 0,
    hiddenNegativeTraitCount: 0,
    subclasses: z.subclasses,
    disciplineValues: [],
    demands: [],
    contractLength: 1,
    revealConfidencePct: 55,
    preferredDisciplineIdsVisible: false,
    scoutSpannen: { staerke: { von: 40, bis: 50, exakt: false }, potenzial: null, disziplinen: {}, achsen: {}, attributAchsen: {} },
    morale: null,
    ...extra,
  }) as never;

const sicht = (z: Zeile, teamId: string, eigen: boolean, pct: number, gameState = stand(fremder)) =>
  baueCharakterSeite({
    gameState,
    data: daten(z, teamId, { revealConfidencePct: pct }),
    charakter: charakterAnzeigeFuer(z, eigen, pct),
    betrachterTeamId: "T1",
    ppReihe: [],
    moralWert: eigen ? 60 : null,
    sichtbareStaerke: { von: 40, bis: 50 },
  });

describe("fremder Spieler", () => {
  it("die verdeckten Werte aendern die Ansicht nicht (nur der bekannte Begriff zaehlt)", () => {
    const charakter = charakterAnzeigeFuer(fremder, false, 55);
    // Nur die Gesinnung: sie aendert die Charakterwerte, aber weder die Staerke-Skala der Welt noch etwas Oeffentliches.
    const verstellt: Zeile = { ...fremder, alignment: fremder.alignment === "chaotic-evil" ? "lawful-good" : "chaotic-evil" };
    const bauen = (z: Zeile) =>
      baueCharakterSeite({ gameState: stand(z), data: daten(fremder, "T2"), charakter, betrachterTeamId: "T1", ppReihe: [], moralWert: null, sichtbareStaerke: { von: 40, bis: 50 } });
    expect(persoenlichkeitVon(verstellt).werte).not.toEqual(persoenlichkeitVon(fremder).werte);
    expect(bauen(verstellt)).toEqual(bauen(fremder));
  });

  it("traegt keine Zahlen zum Charakter, keine Moral und nur unsere Sicht der Beziehung", () => {
    const s = sicht(fremder, "T2", false, 55);
    expect(s.art).toBe("fremd");
    expect(s).not.toHaveProperty("werte");
    expect(s).not.toHaveProperty("moral");
    if (s.art !== "fremd") return;
    for (const z of s.unsere) expect(z.beziehung?.zurueck ?? null).toBeNull();
  });

  it("unter 40 % Wissen: kein Begriff, keine gesicherte Achse", () => {
    const s = sicht(fremder, "T2", false, 10);
    if (s.art !== "fremd") throw new Error("fremd erwartet");
    expect(s.begriff).toBeNull();
    expect(s.sichereAchsen).toEqual({});
    expect(s.begriffMerkmale).toEqual([]);
  });
});

describe("eigener Spieler", () => {
  it("zeigt genau die Werte des Kerns und die Kabine ohne sich selbst", () => {
    const z = eigene[0]!;
    const s = sicht(z, "T1", true, 100);
    if (s.art !== "eigen") throw new Error("eigen erwartet");
    const k = persoenlichkeitVon(z);
    expect(s.begriff).toBe(k.begriff);
    for (const w of s.werte) expect(w.wert).toBe(k.werte[w.key]);
    expect(s.kabine.mitspieler.map((m) => m.id).sort()).toEqual(eigene.slice(1).map((x) => x.id).sort());
    expect(s.moral.wert).toBe(60);
  });
});

describe("gesicherte Achsen", () => {
  it("was der Begriff als sicher meldet, stimmt bei jedem Traeger", () => {
    for (const p of alle) {
      const k = persoenlichkeitVon(p);
      for (const m of sichereMerkmale(k.begriff)) expect(m.richtung * (k.werte[m.wert] - 50), `${p.name}: ${k.begriff} ${m.wert}`).toBeGreaterThan(0);
    }
  });
});

describe("Wesenszug-Wirkungen", () => {
  const traits = [...new Set(alle.flatMap((p) => [...(p.traitsPositive ?? []), ...(p.traitsNegative ?? [])]))];
  it("Training und Praegung kommen aus denselben Tabellen wie das Spiel", () => {
    for (const trait of traits) {
      const zeilen = wesenszugWirkungen(trait, { fans: true });
      const training = zeilen.find((w) => w.id === "training");
      const signal = buildTrainingTraitSignal({ traitsPositive: [trait], traitsNegative: [], adminConfig: null });
      expect(training != null).toBe(signal.compressedTraitTrainingPct !== 0);
      const praegung = zeilen.find((w) => w.id === "praegung");
      expect(praegung != null).toBe(traitPraegung(trait).length > 0);
      for (const w of zeilen) expect(w.wert).not.toMatch(/undefined|NaN/);
    }
    expect(PERSOENLICHKEITS_WERTE).toHaveLength(9);
  });
});

describe("Anzeige in Worten", () => {
  it("weibliche Form nur beim Zeigen, der gespeicherte Name bleibt", () => {
    expect(begriffFuer("Söldner", "f")).toBe("Söldnerin");
    expect(begriffFuer("Mannschaftsspieler", "female")).toBe("Mannschaftsspielerin");
    expect(begriffFuer("Söldner", "m")).toBe("Söldner");
    expect(begriffFuer("Frohnatur", "f")).toBe("Frohnatur");
    const frau = charakterAnzeigeFuer({ ...spielerVon(fremder), gender: "f" }, false, 100);
    expect(frau.gender).toBe("f");
    expect(frau.begriff).toBe(persoenlichkeitVon(spielerVon(fremder)).begriff);
  });

  it("alte Moralgruende aus dem Spielstand erscheinen auf Deutsch", () => {
    expect(moralGrundText("poor_personal_performance", "Schwache eigene Season")).toBe("Die eigene Saison läuft schwach");
    expect(moralGrundText("volatile_negative_traits", "Volatile negative Traits")).toBe("Schwierige Wesenszüge");
    expect(moralGrundText("player_demand_fulfilled_training_mode", "Forderung erfuellt: Leichteres Training")).toBe("Forderung erfüllt: Leichteres Training");
    expect(moralGrundText("kapitaen_rueckhalt", "Rückhalt (Kapitän Darius)")).toBe("Rückhalt (Kapitän Darius)");
  });

  it("ein guter Wesenszug zeigt in der Kurzliste nicht nur Nachteile", () => {
    const zwei = praegendeZwei(wesenszugWirkungen("Relaxed", { fans: true }));
    expect(zwei).toHaveLength(2);
    expect(zwei.every((w) => w.ton === "schlecht")).toBe(false);
  });
});
