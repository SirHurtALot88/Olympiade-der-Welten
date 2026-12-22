import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaderTrainingAktivFuer, kaderTrainingFaktorFuer, kaderTrainingFuer, kaderTrainingSchalter, stempleKaderTraining, stempleKaderTrainingNeuesSpiel } from "@/lib/resolve/kader-training";
import { kaderTrainingFaktor, KADER_TRAINING_NEU } from "@/lib/training/entwicklung-alter";
import { skalierePositiv } from "@/lib/training/entwicklung-tag";

const ENV = ["OLY_KADER_TRAINING"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = 1, rest: Record<string, unknown> = {}, entwicklung: string | null = "neu8") {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`, `${id}-md-3`] },
    seasonState: {
      seasonId: id,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })),
      ...(entwicklung ? { entwicklungsRegel: { seasonId: id, regel: entwicklung } } : {}),
      ...rest,
    },
  } as never;
}

describe("kaderTraining: Stempel, nur neue Spiele, Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Schalter: leer = neu, alt/aus/alt-sofort = alt", () => {
    expect(kaderTrainingSchalter()).toBe("neu");
    process.env.OLY_KADER_TRAINING = "alt";
    expect(kaderTrainingSchalter()).toBe("alt");
    process.env.OLY_KADER_TRAINING = "alt-sofort";
    expect(kaderTrainingSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel neu mit Marke, idempotent; Saisonwechsel fuehrt fort", () => {
    const gs = stempleKaderTrainingNeuesSpiel(spielstand());
    expect(gs.seasonState.kaderTraining).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKaderTrainingNeuesSpiel(gs)).toBe(gs);
    expect(stempleKaderTraining(gs)).toBe(gs);
    const s2 = stempleKaderTraining(spielstand([], 2, { kaderTraining: gs.seasonState.kaderTraining }));
    expect(kaderTrainingFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4)]) {
      expect(kaderTrainingFuer(gs)).toBe("alt");
      const gestempelt = stempleKaderTraining(gs);
      expect(kaderTrainingFuer(gestempelt)).toBe("alt");
      expect(kaderTrainingAktivFuer(gestempelt)).toBe(false);
    }
  });

  it("Rueckweg bei neuem Spiel und Notbremse; nur mit Entwicklung neu8", () => {
    const gs = stempleKaderTrainingNeuesSpiel(spielstand());
    expect(kaderTrainingAktivFuer(gs)).toBe(true);
    // ohne neu8 (neu7) wirkt die Regel nie
    expect(kaderTrainingAktivFuer(stempleKaderTrainingNeuesSpiel(spielstand([], 1, {}, "neu7")))).toBe(false);
    process.env.OLY_KADER_TRAINING = "alt-sofort";
    expect(kaderTrainingAktivFuer(gs)).toBe(false);
    process.env.OLY_KADER_TRAINING = "alt";
    expect(kaderTrainingAktivFuer(stempleKaderTrainingNeuesSpiel(spielstand()))).toBe(false);
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKaderTraining(leer)).toBe(leer);
    expect(stempleKaderTrainingNeuesSpiel(leer)).toBe(leer);
  });
});

describe("kaderTraining: Alters-Fenster", () => {
  it("faellt mit dem Alter, nie ueber 1 und nie auf 0 (kein harter Deckel)", () => {
    const werte = [18, 23, 24, 27, 28, 30, 31, 32, 33, 40].map((a) => kaderTrainingFaktor(a));
    for (let i = 1; i < werte.length; i += 1) expect(werte[i]!).toBeLessThanOrEqual(werte[i - 1]!);
    expect(werte[0]).toBe(0.37);
    expect(werte[werte.length - 1]).toBe(0.18);
    expect(Math.min(...werte)).toBeGreaterThan(0);
    expect(KADER_TRAINING_NEU.every(([, f]) => f <= 1)).toBe(true);
  });

  it("skalierePositiv trifft nur positive Teile der Leistung", () => {
    expect(skalierePositiv({ power: 2, speed: -1 }, 0.5)).toEqual({ power: 1, speed: -1 });
    const gleich = { power: 2 };
    expect(skalierePositiv(gleich, 1)).toBe(gleich);
    expect(skalierePositiv(gleich, undefined)).toBe(gleich);
  });
});

describe("kaderTraining: Faktor je Spieler", () => {
  const lebenslauf = [
    { playerId: "jung", alterBasis: 20, basisSaison: 1 },
    { playerId: "alt", alterBasis: 34, basisSaison: 1 },
  ];
  const mit = (rest: Record<string, unknown>) =>
    ({ ...(stempleKaderTrainingNeuesSpiel(spielstand([], 1, { alterRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] }, ...rest })) as object), playerLifecycle: lebenslauf }) as never;

  afterEach(() => {
    delete process.env.OLY_KADER_TRAINING;
  });

  it("Junge bekommen das grosse, Alte das kleine Fenster; ohne Regel, ohne Lebenslauf oder bei Rueckweg 1", () => {
    const gs = mit({});
    expect(kaderTrainingFaktorFuer(gs, "jung")).toBe(0.37);
    expect(kaderTrainingFaktorFuer(gs, "alt")).toBe(0.18);
    expect(kaderTrainingFaktorFuer(gs, "unbekannt")).toBe(1);
    process.env.OLY_KADER_TRAINING = "alt-sofort";
    expect(kaderTrainingFaktorFuer(gs, "jung")).toBe(1);
    delete process.env.OLY_KADER_TRAINING;
    expect(kaderTrainingFaktorFuer({ ...(spielstand() as object), playerLifecycle: lebenslauf } as never, "jung")).toBe(1);
  });
});
