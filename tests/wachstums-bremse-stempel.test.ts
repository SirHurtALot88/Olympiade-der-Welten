import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleWachstumsBremse, stempleWachstumsBremseNeuesSpiel, wachstumsBremseAktivFuer, wachstumsBremseFuer, wachstumsBremseSchalter, wachstumsZielFuer, wiedergeburtsStartNeuAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { bremseStartNeu7, bremseWeichNeu7 } from "@/lib/training/entwicklung-alter";
import { kurvenFaktor, kurvenWeich, reinerSchnitt, WACHSTUMS_KURVE, wachstumsZiel, zielSchnitt } from "@/lib/training/wachstums-kurve";

const bogen = (wert: number) => Object.fromEntries(["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"].map((a) => [a, wert]));
/** Spielstand mit Grundwerten (Schnitt 72) fuer Spieler "p". */
const mitGrund = <T,>(gs: T) => ({ ...gs, playerBaselines: [{ playerId: "p", attributes: bogen(72) }] }) as never;
const ENV = ["OLY_WACHSTUMS_BREMSE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = 1, rest: Record<string, unknown> = {}, entwicklung = "neu8") {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`, `${id}-md-3`] },
    seasonState: {
      seasonId: id,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })),
      entwicklungsRegel: { seasonId: id, regel: entwicklung },
      ...rest,
    },
  } as never;
}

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

describe("wachstumsBremse: Stempel, nur neue Spiele, Rueckweg", () => {
  it("Schalter: leer = neu, alt/aus/alt-sofort = alt", () => {
    expect(wachstumsBremseSchalter()).toBe("neu");
    for (const w of ["alt", "aus", "alt-sofort"]) {
      process.env.OLY_WACHSTUMS_BREMSE = w;
      expect(wachstumsBremseSchalter()).toBe("alt");
    }
  });

  it("neues Spiel: Stempel neu mit Marke, idempotent; Saisonwechsel fuehrt fort", () => {
    const gs = stempleWachstumsBremseNeuesSpiel(spielstand());
    expect(gs.seasonState.wachstumsBremse).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleWachstumsBremseNeuesSpiel(gs)).toBe(gs);
    expect(stempleWachstumsBremse(gs)).toBe(gs);
    const s2 = stempleWachstumsBremse(spielstand([], 2, { wachstumsBremse: gs.seasonState.wachstumsBremse }));
    expect(wachstumsBremseFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("laufender Spielstand ohne Stempel bleibt alt", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4)]) {
      expect(wachstumsBremseFuer(stempleWachstumsBremse(gs))).toBe("alt");
      expect(wachstumsBremseAktivFuer(gs)).toBe(false);
      expect(wachstumsZielFuer(gs, { playerId: "p", alter: 20, saisonStart: {} })).toBeUndefined();
    }
  });

  it("Notbremse, Rueckweg bei neuem Spiel, nur mit Entwicklung neu8", () => {
    const gs = stempleWachstumsBremseNeuesSpiel(spielstand());
    expect(wachstumsZielFuer(mitGrund(gs), { playerId: "p", alter: 20, saisonStart: bogen(40) })!.tempo).toBeGreaterThan(0);
    expect(wachstumsBremseAktivFuer(stempleWachstumsBremseNeuesSpiel(spielstand([], 1, {}, "neu7")))).toBe(false);
    process.env.OLY_WACHSTUMS_BREMSE = "alt-sofort";
    expect(wachstumsBremseAktivFuer(gs)).toBe(false);
    process.env.OLY_WACHSTUMS_BREMSE = "alt";
    expect(wachstumsBremseAktivFuer(stempleWachstumsBremseNeuesSpiel(spielstand()))).toBe(false);
  });
});

describe("wachstumsBremse: Wiedergeburts-Start einzeln umstellbar", () => {
  it("OLY_WIEDERGEBURT_START=alt: Bremse bleibt, Start wieder alt, nie zurueck", () => {
    const neu = stempleWachstumsBremseNeuesSpiel(spielstand());
    expect(wiedergeburtsStartNeuAktivFuer(neu)).toBe(true);
    process.env.OLY_WIEDERGEBURT_START = "alt";
    try {
      const gs = stempleWachstumsBremse(neu);
      expect(gs.seasonState.wachstumsBremse?.wiedergeburt).toBe("alt");
      expect(wachstumsBremseAktivFuer(gs)).toBe(true);
      expect(wiedergeburtsStartNeuAktivFuer(gs)).toBe(false);
      delete process.env.OLY_WIEDERGEBURT_START;
      const s2 = stempleWachstumsBremse(spielstand([], 2, { wachstumsBremse: gs.seasonState.wachstumsBremse }));
      expect(s2.seasonState.wachstumsBremse?.wiedergeburt).toBe("alt");
    } finally {
      delete process.env.OLY_WIEDERGEBURT_START;
    }
  });
});

describe("wachstumsBremse: Kurve", () => {
  const ziel = (schnitt: number, alter: number, grund = 72, talent: string | null = null) => wachstumsZiel({ schnitt, alter, grund, talent, skala: 1.707 });

  it("Zielhoehe: folgt dem Grundschnitt, bleibt unter `ende`, Ausnahmetalente zielen hoch", () => {
    for (const talent of Object.keys(WACHSTUMS_KURVE.talent)) for (let grund = 10; grund <= 99; grund += 1) expect(zielSchnitt(grund, talent)).toBeLessThan(WACHSTUMS_KURVE.ziel.ende);
    expect(zielSchnitt(72)).toBeGreaterThan(zielSchnitt(50));
    expect(zielSchnitt(50)).toBeGreaterThan(zielSchnitt(25));
    // Auch ein 25er kann sich deutlich hocharbeiten.
    expect(zielSchnitt(25)).toBeGreaterThan(25 * 1.8);
    expect(zielSchnitt(40, null, 95)).toBeGreaterThan(zielSchnitt(40, null, 89) + 10);
  });

  it("Anteil und Tempo: weniger nahe am Ziel, ab 30 nur noch der Rest, Tempo sinkt mit dem Alter", () => {
    expect(ziel(30, 19).anteil).toBeGreaterThan(ziel(70, 19).anteil);
    expect(ziel(85, 19).anteil).toBe(WACHSTUMS_KURVE.anteil.rest);
    expect(ziel(30, 30).anteil).toBe(WACHSTUMS_KURVE.anteil.rest);
    expect(ziel(30, 22).tempo).toBeCloseTo((12 * WACHSTUMS_KURVE.tempo.jeSaison) / 1.707, 5);
    // Schwache Grundwerte wachsen langsamer, Ausnahmetalente (Wunder) schneller.
    expect(ziel(20, 22, 30).tempo).toBeLessThan(ziel(20, 22, 72).tempo);
    expect(ziel(30, 22, 72, "wunder").tempo).toBeGreaterThan(ziel(30, 22).tempo);
    expect(ziel(30, 28).tempo).toBeLessThan(ziel(30, 25).tempo);
  });

  it("Ziel der Saison: aus Grundschnitt und Saisonstart, ohne Grundwerte gilt die neu8-Bremse", () => {
    const gs = mitGrund(stempleWachstumsBremseNeuesSpiel(spielstand()));
    const weit = wachstumsZielFuer(gs, { playerId: "p", alter: 19, saisonStart: bogen(40) })!;
    const nah = wachstumsZielFuer(gs, { playerId: "p", alter: 19, saisonStart: bogen(70) })!;
    expect(weit.anteil).toBeGreaterThan(nah.anteil);
    expect(wachstumsZielFuer(gs, { playerId: "ohne", alter: 19, saisonStart: bogen(40) })).toBeUndefined();
  });

  it("misst den reinen Schnitt der zwoelf Attribute, nicht den Gesamtwert", () => {
    const attribute = { ...bogen(40), power: 88 };
    expect(reinerSchnitt(attribute)).toBe(44);
    const gs = mitGrund(stempleWachstumsBremseNeuesSpiel(spielstand()));
    const z = wachstumsZielFuer(gs, { playerId: "p", alter: 19, saisonStart: attribute })!;
    expect(z).toEqual(wachstumsZiel({ schnitt: 44, alter: 19, grund: 72, talent: undefined, potenzial: undefined, skala: 1 }));
  });

  it("viel Training bringt immer mehr (kein Deckel), aber weniger als ungebremst", () => {
    for (const alter of [18, 22, 26]) {
      const z = ziel(45, alter);
      expect(kurvenWeich(40, z)).toBeGreaterThan(kurvenWeich(20, z));
      expect(kurvenWeich(1000, z)).toBeGreaterThan(kurvenWeich(500, z));
      expect(kurvenWeich(40, z)).toBeLessThanOrEqual(40);
      expect(kurvenFaktor(1000, z)).toBeGreaterThan(0);
    }
    expect(kurvenWeich(60, ziel(45, 22))).toBeLessThan(bremseWeichNeu7(60, 22, "neu8"));
    expect(bremseStartNeu7(22, "neu8")).toBeGreaterThan(0);
  });

  it("Tagesfaktor und geschlossene Rechnung ergeben dasselbe", () => {
    for (const z of [ziel(45, 20), ziel(70, 27)]) {
      let gebucht = 0;
      for (let i = 0; i < 9000; i += 1) gebucht += 0.01 * kurvenFaktor(gebucht, z);
      expect(gebucht).toBeCloseTo(kurvenWeich(90, z), 1);
    }
  });
});
