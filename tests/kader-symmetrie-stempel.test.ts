import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleKaderTrainingNeuesSpiel } from "@/lib/resolve/kader-training";
import {
  kaderSymmetrieAktivFuer,
  kaderSymmetrieFaktorFuer,
  kaderSymmetrieFuer,
  kaderSymmetrieSchalter,
  stempleKaderSymmetrie,
  stempleKaderSymmetrieNeuesSpiel,
} from "@/lib/resolve/kader-symmetrie";
import { leistungsErwartungJeTag, skalierePositiv } from "@/lib/training/entwicklung-tag";

const ENV = ["OLY_KADER_SYMMETRIE", "OLY_KADER_TRAINING"] as const;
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

/** Neues Spiel wie im echten Weg: erst kaderTraining, dann kaderSymmetrie. */
function neuesSpiel(rest: Record<string, unknown> = {}, entwicklung: string | null = "neu8") {
  return stempleKaderSymmetrieNeuesSpiel(stempleKaderTrainingNeuesSpiel(spielstand([], 1, { alterRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] }, ...rest }, entwicklung))) as never;
}

describe("kaderSymmetrie: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kaderSymmetrieSchalter()).toBe("neu");
    process.env.OLY_KADER_SYMMETRIE = "alt";
    expect(kaderSymmetrieSchalter()).toBe("alt");
    process.env.OLY_KADER_SYMMETRIE = "alt-sofort";
    expect(kaderSymmetrieSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel neu mit Marke, idempotent; Saisonwechsel fuehrt fort", () => {
    const gs = stempleKaderSymmetrieNeuesSpiel(spielstand());
    expect(gs.seasonState.kaderSymmetrie).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKaderSymmetrieNeuesSpiel(gs)).toBe(gs);
    expect(stempleKaderSymmetrie(gs)).toBe(gs);
    const s2 = stempleKaderSymmetrie(spielstand([], 2, { kaderSymmetrie: gs.seasonState.kaderSymmetrie }));
    expect(kaderSymmetrieFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison (nur neue Spiele)", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4)]) {
      expect(kaderSymmetrieFuer(gs)).toBe("alt");
      const gestempelt = stempleKaderSymmetrie(gs);
      expect(kaderSymmetrieFuer(gestempelt)).toBe("alt");
      expect(kaderSymmetrieAktivFuer(gestempelt)).toBe(false);
    }
  });

  it("aktiv nur zusammen mit kaderTraining und Entwicklung neu8; Rueckweg und Notbremse schalten ab", () => {
    expect(kaderSymmetrieAktivFuer(neuesSpiel())).toBe(true);
    // Spiel mit kaderSymmetrie, aber ohne neu8 oder ohne kaderTraining: nie aktiv
    expect(kaderSymmetrieAktivFuer(neuesSpiel({}, "neu7"))).toBe(false);
    expect(kaderSymmetrieAktivFuer(stempleKaderSymmetrieNeuesSpiel(spielstand()))).toBe(false);
    process.env.OLY_KADER_SYMMETRIE = "alt-sofort";
    expect(kaderSymmetrieAktivFuer(neuesSpiel())).toBe(false);
    process.env.OLY_KADER_SYMMETRIE = "alt";
    expect(kaderSymmetrieAktivFuer(neuesSpiel())).toBe(false);
    delete process.env.OLY_KADER_SYMMETRIE;
    process.env.OLY_KADER_TRAINING = "alt-sofort";
    expect(kaderSymmetrieAktivFuer(neuesSpiel())).toBe(false);
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKaderSymmetrie(leer)).toBe(leer);
    expect(stempleKaderSymmetrieNeuesSpiel(leer)).toBe(leer);
  });
});

describe("kaderSymmetrie: Faktor je Spieler und beide Seiten der Leistung", () => {
  const lebenslauf = [
    { playerId: "jung", alterBasis: 20, basisSaison: 1 },
    { playerId: "alt", alterBasis: 34, basisSaison: 1 },
  ];
  const mit = () => ({ ...(neuesSpiel() as object), playerLifecycle: lebenslauf }) as never;

  afterEach(() => {
    delete process.env.OLY_KADER_SYMMETRIE;
  });

  it("dasselbe Fenster wie kaderTraining: Junge 0,37, Alte 0,18; ohne Regel oder bei Rueckweg 1", () => {
    const gs = mit();
    expect(kaderSymmetrieFaktorFuer(gs, "jung")).toBe(0.37);
    expect(kaderSymmetrieFaktorFuer(gs, "alt")).toBe(0.18);
    expect(kaderSymmetrieFaktorFuer(gs, "unbekannt")).toBe(1);
    process.env.OLY_KADER_SYMMETRIE = "alt-sofort";
    expect(kaderSymmetrieFaktorFuer(gs, "jung")).toBe(1);
    // Rueckweg "alt": wirkt ab dem naechsten Stempeln (naechster gewerteter Spieltag), gebuchte Tage behalten ihre Regel
    process.env.OLY_KADER_SYMMETRIE = "alt";
    expect(kaderSymmetrieFaktorFuer(gs, "jung")).toBe(0.37);
    const spaeter = stempleKaderSymmetrie({ ...(gs as object), seasonState: { ...(gs as { seasonState: object }).seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kaderSymmetrieFuer(spaeter, "season-1-md-1")).toBe("neu");
    expect(kaderSymmetrieFuer(spaeter, "season-1-md-2")).toBe("alt");
  });

  it("skalierePositiv: mit negativFaktor werden beide Seiten gekuerzt, ohne bleibt der Minus-Teil", () => {
    expect(skalierePositiv({ power: 2, speed: -1 }, 0.5)).toEqual({ power: 1, speed: -1 });
    expect(skalierePositiv({ power: 2, speed: -1 }, 0.5, 0.5)).toEqual({ power: 1, speed: -0.5 });
    const gleich = { power: 2 };
    expect(skalierePositiv(gleich, 1, 1)).toBe(gleich);
    expect(skalierePositiv(gleich, undefined, undefined)).toBe(gleich);
  });

  it("Prognose der erwarteten Leistung nimmt dasselbe Fenster auf beiden Seiten", () => {
    const spieler = { leistungsErwartung: { seasonId: "season-1", tage: 10, jeDisziplin: { tdm: { n: 10, summe: -10 } } }, traitsPositive: [] } as never;
    const ohne = leistungsErwartungJeTag(spieler, "alt", undefined, 0.5, undefined);
    const mitFenster = leistungsErwartungJeTag(spieler, "alt", undefined, 0.5, 0.5);
    for (const [attribut, wert] of Object.entries(ohne ?? {})) {
      expect(wert).toBeLessThan(0);
      expect((mitFenster ?? {})[attribut as keyof typeof mitFenster]).toBeCloseTo((wert as number) * 0.5, 8);
    }
  });
});

describe("kaderSymmetrie: gezeigt = gebucht (eine Quelle fuer Buchung und Prognose)", () => {
  const liesQuelle = (pfad: string) => readFileSync(pfad, "utf8");
  it("Buchung der Leistung und des Abbaus, Prognose des Rests und Trainingsseite fragen dieselbe Funktion", () => {
    for (const pfad of [
      "lib/training/matchday-training-accumulator.ts", // Buchung und Neuberechnung der Leistung
      "lib/training/spieltag-training.ts", // Buchung des uebrigen Abbaus je Spieltag
      "lib/training/organic-season-progression.ts", // Prognose: Rest-Leistung und Rest-Abbau
      "lib/training/saison-entwicklung-prognose.ts", // Trainingsseite: erwartete Leistung je Tag
    ]) expect(liesQuelle(pfad), pfad).toContain("kaderSymmetrieFaktorFuer");
    expect(liesQuelle("lib/training/organic-season-progression.ts")).toContain("-abbauJeSpieltag * kaderSymmetrieFaktorFuer(");
    expect(liesQuelle("lib/training/spieltag-training.ts")).toContain("zeile.abbauTag * symmetrieFaktor");
  });
});
