import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleWachstumsBremse, stempleWachstumsBremseNeuesSpiel, wachstumsBremseAktivFuer, wachstumsBremseFuer, wachstumsBremseSchalter, wachstumsZielFuer, wiedergeburtsStartNeuAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { bremseStartNeu7, bremseWeichNeu7 } from "@/lib/training/entwicklung-alter";
import { kurvenFaktor, kurvenWeich, WACHSTUMS_KURVE, zielNetto, zielSchnitt, zielZuwachs } from "@/lib/training/wachstums-kurve";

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
    expect(wachstumsZielFuer(mitGrund(gs), { playerId: "p", alter: 20, saisonStart: bogen(40) })).toBeGreaterThan(0);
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
  it("Zielhoehe: folgt dem Grundschnitt, bleibt immer unter 80", () => {
    for (const talent of Object.keys(WACHSTUMS_KURVE.talent)) for (let grund = 10; grund <= 99; grund += 1) expect(zielSchnitt(grund, talent)).toBeLessThan(80);
    expect(zielSchnitt(72)).toBeGreaterThan(zielSchnitt(50));
    expect(zielSchnitt(50)).toBeGreaterThan(zielSchnitt(25));
    expect(zielSchnitt(25)).toBeGreaterThan(25 * 1.5);
  });

  it("Ziel-Zuwachs: hoechstens 5 je Saison (Talent bis 6), langsamer nahe am Ziel und im Alter, ab 30 nichts", () => {
    expect(zielZuwachs(20, 19, 72)).toBeLessThanOrEqual(WACHSTUMS_KURVE.tempo);
    expect(zielZuwachs(20, 19, 72, "wunder")).toBeLessThanOrEqual(WACHSTUMS_KURVE.tempo * 1.2);
    expect(zielZuwachs(70, 19, 72)).toBeLessThan(zielZuwachs(50, 19, 72));
    expect(zielZuwachs(50, 28, 72)).toBeLessThan(zielZuwachs(50, 22, 72));
    expect(zielZuwachs(50, 30, 72)).toBe(0);
    expect(zielZuwachs(85, 19, 72)).toBe(0);
  });

  it("Ziel der Saison: aus Grundschnitt und Saisonstart, ohne Grundwerte gilt die neu8-Bremse", () => {
    const gs = mitGrund(stempleWachstumsBremseNeuesSpiel(spielstand()));
    const weit = wachstumsZielFuer(gs, { playerId: "p", alter: 19, saisonStart: bogen(40) })!;
    const nah = wachstumsZielFuer(gs, { playerId: "p", alter: 19, saisonStart: bogen(70) })!;
    expect(weit).toBeGreaterThan(nah);
    expect(wachstumsZielFuer(gs, { playerId: "p", alter: 33, saisonStart: bogen(40) })).toBe(zielNetto(0, 1));
    expect(wachstumsZielFuer(gs, { playerId: "ohne", alter: 19, saisonStart: bogen(40) })).toBeUndefined();
  });

  it("bremst weich um das Ziel herum, ohne harten Deckel, und bremst staerker als neu8", () => {
    for (const alter of [18, 22, 26]) {
      const ziel = zielNetto(zielZuwachs(45, alter, 72), 1);
      const { frei, ende } = WACHSTUMS_KURVE.bremse;
      expect(kurvenWeich(frei * ziel, ziel)).toBe(frei * ziel);
      expect(kurvenWeich(ziel, ziel)).toBeLessThan(ziel);
      expect(kurvenWeich(3 * ziel, ziel)).toBeLessThan(ende * ziel);
      // Groesserer Zuwachs bleibt groesser, auch weit ueber dem Ziel (kein Deckel).
      expect(kurvenWeich(100 * ziel, ziel)).toBeGreaterThan(kurvenWeich(50 * ziel, ziel));
      expect(kurvenFaktor(1000, ziel)).toBeGreaterThan(0);
    }
    expect(kurvenWeich(60, zielNetto(zielZuwachs(45, 22, 72), 1))).toBeLessThan(bremseWeichNeu7(60, 22, "neu8"));
    expect(bremseStartNeu7(22, "neu8")).toBeGreaterThan(0);
  });

  it("Tagesfaktor und geschlossene Rechnung ergeben dasselbe", () => {
    const ziel = 30;
    let gebucht = 0;
    for (let i = 0; i < 9000; i += 1) gebucht += 0.01 * kurvenFaktor(gebucht, ziel);
    expect(gebucht).toBeCloseTo(kurvenWeich(90, ziel), 1);
  });
});
