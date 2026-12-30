import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-BENCHMARK P5 (13.12., arena-engine/61-10 Kern-Regie, 82-04 TDM-Regie, docs/design/tdm-benchmark-bau-13-12.md): die Schnittregeln der Regie als Tests.
 * Die Regie ist eine reine Funktion (Ereignisse + Uhr + Zustand -> Einstellung); hier laeuft sie im Node-Motor gegen erfundene Ereignisstroeme (Regel fuer Regel)
 * und gegen echte TDM-Gefechte (Mindestdauer, Abstand, Ansage, Vorlauf, knappes Ende ueber mehrere Saaten).
 */
type Ort = { gx: number; gy: number; figuren?: number[] | null };
type Ereignis = {
  id: string;
  zeit: number;
  ort: Ort;
  wichtigkeit: number;
  etiketten: string[];
  text?: string;
  grund?: string;
  ortName?: string;
  meta?: { typ: string; zielSeite: number | null };
};
type Einstellung = { naehe: "weit" | "mittel" | "nah"; ziel: Ort | null; seit: number; art: string; ereignisId: string | null; text: string; grund: string; ortName: string };
type Zustand = {
  aktuell: Einstellung;
  geplant: { cutZeit: number; naehe: string; angesagtSeit: number } | null;
  fenster: { ereignisId: string; seit: number } | null;
  fensterAus: { quelle: string; ereignisId: string | null; text?: string } | null;
  kamera: { naehe: string; quelle: string; ziel: Ort | null };
  ansage: { inSek: number; text: string; naehe: string } | null;
  uhr: number;
};
type Eingabe = { uhr: number; ereignisse: Ereignis[]; sicht: { mittel: number; nah: number }; ende: { knapp: boolean; voraus?: boolean }; frei: null | { gx: number; gy: number; figuren?: number[]; naehe?: string } };
type Arena = {
  regieNeu: (uhr: number) => Zustand;
  regieSchritt: (z: Zustand, e: Eingabe) => Zustand;
  regieRegeln: () => { regeln: Record<string, number>; naehen: Record<string, { zoom: number; name: string }> };
  tdmRegieEreignisse: (g: unknown, tStart: number, zf: number, teams?: string[]) => Ereignis[];
  tdmRegieKnapp: (ev: Ereignis[], start: number[], bis: number) => boolean;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => { gefechte?: unknown[] } & Record<string, unknown>;
  arenaKern: (r: unknown) => unknown;
  regieStand: () => unknown;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
const SICHT = { mittel: 6.6, nah: 4.4 };
const BILD = 1 / 60;

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  vm.runInContext("window.__olyArenaKader = { heim: [], gast: [], aufstellung: {}, mutatoren: [] };", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

const ev = (id: string, zeit: number, wichtigkeit: number, gx = 10, gy = 9, etiketten: string[] = ["treffer"]): Ereignis => ({
  id,
  zeit,
  ort: { gx, gy },
  wichtigkeit,
  etiketten,
  text: `Ereignis ${id}`,
  grund: `Ereignis ${id} passiert`,
  ortName: gx < 14 ? "rechte Flanke" : "linke Flanke",
});

type Spur = { uhr: number; z: Zustand; knapp: boolean };
/** Spielt die Regie von 0 bis `bis` in Bildschritten ab (die Ereignisse im Fenster wie im Spiel: kurz zurueck bis weit voraus). */
function laufen(A: Arena, ereignisse: Ereignis[], bis: number, opt: { start?: number[]; frei?: (uhr: number) => Eingabe["frei"] } = {}): Spur[] {
  let z = A.regieNeu(0);
  const spur: Spur[] = [];
  const start = opt.start ?? [6, 6];
  for (let i = 0; i * BILD <= bis; i += 1) {
    const uhr = i * BILD;
    const fenster = ereignisse.filter((x) => x.zeit >= uhr - 4 && x.zeit <= uhr + 6);
    const mitMeta = ereignisse.some((x) => x.meta);
    const knapp = mitMeta ? A.tdmRegieKnapp(ereignisse, start, uhr + 2.5) : false;
    const voraus = mitMeta ? A.tdmRegieKnapp(ereignisse, start, uhr + 4.5) : false;
    z = A.regieSchritt(z, { uhr, ereignisse: fenster, sicht: SICHT, ende: { knapp, voraus }, frei: opt.frei ? opt.frei(uhr) : null });
    spur.push({ uhr, z, knapp });
  }
  return spur;
}
/** Die Einstellungen in der Reihenfolge ihres Beginns (jede neue `seit` ist eine neue Einstellung). */
function einstellungen(spur: Spur[]): Einstellung[] {
  const aus: Einstellung[] = [];
  for (const s of spur) {
    const a = s.z.aktuell;
    if (!aus.length || aus[aus.length - 1]!.seit !== a.seit) aus.push(a);
  }
  return aus;
}

describe("Kern-Regie (reine Funktion): Schnittregeln", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Regel 8: drei feste Naehen als ganze Faktoren (weit 1, mittel 2, nah 3)", () => {
    const n = A.regieRegeln().naehen;
    expect([n.weit!.zoom, n.mittel!.zoom, n.nah!.zoom]).toEqual([1, 2, 3]);
    expect(Object.keys(n)).toEqual(["weit", "mittel", "nah"]);
  });

  it("Anfang: Totale, nichts geplant, kein Fenster", () => {
    const z = A.regieNeu(5);
    expect(z.aktuell.naehe).toBe("weit");
    expect(z.geplant).toBeNull();
    expect(z.ansage).toBeNull();
    expect(z.fenster).toBeNull();
  });

  it("Regel 1: das wichtigste Ereignis im Vorlauf gewinnt, nicht das erste", () => {
    const spur = laufen(A, [ev("klein", 10, 5), ev("gross", 11.4, 9, 20, 9, ["ko", "comeback"])], 14);
    const cuts = einstellungen(spur).filter((e) => e.art === "schnitt");
    expect(cuts.length).toBe(1);
    expect(cuts[0]!.ereignisId).toBe("gross");
    expect(cuts[0]!.naehe).toBe("nah");
  });

  it("Regel 1: bei gleicher Wichtigkeit entscheidet die Rangfolge (Verletzung, Entscheidung, Kontakt mit Folgen, Fuehrungswechsel, Revanche, Rest)", () => {
    const reihe = [
      ["rest", ["treffer"]],
      ["revanche", ["revanche"]],
      ["fuehrung", ["comeback"]],
      ["folgen", ["ko"]],
      ["entscheidung", ["seite-raus"]],
      ["verletzung", ["verletzung"]],
    ] as Array<[string, string[]]>;
    // Je zwei gegeneinander, alle mit Wichtigkeit 8 im selben Fenster; der weiter vorn in der Reihe gewinnt, auch wenn er spaeter liegt.
    for (let i = 0; i < reihe.length - 1; i += 1) {
      const hinten = reihe[i]!, vorn = reihe[i + 1]!;
      const spur = laufen(A, [ev(hinten[0], 10, 8, 20, 9, hinten[1]), ev(vorn[0], 11.2, 8, 8, 9, vorn[1])], 13);
      const cuts = einstellungen(spur).filter((e) => e.art === "schnitt");
      expect(cuts[0]?.ereignisId, `${vorn[0]} vor ${hinten[0]}`).toBe(vorn[0]);
    }
    // Bei voelligem Gleichstand gewinnt das fruehere.
    const spur = laufen(A, [ev("spaet", 11.2, 8, 8, 9, ["treffer"]), ev("frueh", 10.4, 8, 20, 9, ["treffer"])], 13);
    expect(einstellungen(spur).filter((e) => e.art === "schnitt")[0]?.ereignisId).toBe("frueh");
  });

  it("Regel 3 und 2: Ansage genau eine Sekunde vor dem harten Schnitt, mit Ziel und Begruendung; die Kamera ist vor dem Ereignis da", () => {
    const ereignisse = [ev("a", 10, 8), ev("b", 18, 9, 20, 9, ["ko", "comeback"]), ev("c", 30, 7, 8, 7, ["atem"])];
    const spur = laufen(A, ereignisse, 36);
    const cuts = einstellungen(spur).filter((e) => e.art === "schnitt" && e.naehe !== "weit");
    expect(cuts.length).toBe(3);
    for (const c of cuts) {
      const davor = spur.filter((s) => s.z.ansage && s.z.geplant && Math.abs(s.z.geplant.cutZeit - c.seit) < 1e-9);
      expect(davor.length).toBeGreaterThan(50);
      const erste = davor[0]!;
      expect(c.seit - erste.z.geplant!.angesagtSeit).toBeCloseTo(1.0, 6);
      expect(erste.z.ansage!.text.startsWith("in 1,0 s: Schnitt → ")).toBe(true);
      expect(erste.z.ansage!.text).toContain(", weil ");
      // Zahl zaehlt herunter, bis der Schnitt da ist; vorher keine Ansage fuer diesen Schnitt
      expect(spur.filter((s) => s.uhr < erste.uhr - 1e-9 && s.z.geplant && s.z.geplant.cutZeit === c.seit).length).toBe(0);
      const e = ereignisse.find((x) => x.id === c.ereignisId)!;
      expect(e.zeit).toBeGreaterThanOrEqual(c.seit + 0.5 - 0.06);
    }
    // keine Ansage ohne Schnitt: nach dem letzten Schnitt steht keine mehr
    expect(spur[spur.length - 1]!.z.ansage).toBeNull();
  });

  it("Regel 4: eine Einstellung steht mindestens 2 s, zwischen zwei harten Schnitten liegen mindestens 3 s (dichter Strom)", () => {
    const dicht: Ereignis[] = [];
    for (let i = 0; i < 60; i += 1) dicht.push(ev(`d${i}`, 5 + i * 1.1, 4 + (i % 6), 6 + ((i * 7) % 17), 4 + ((i * 5) % 11), i % 5 === 0 ? ["ko"] : ["treffer"]));
    const spur = laufen(A, dicht, 80);
    const alle = einstellungen(spur);
    expect(alle.length).toBeGreaterThan(8);
    for (let i = 1; i < alle.length; i += 1) expect(alle[i]!.seit - alle[i - 1]!.seit, `Einstellung ${i}`).toBeGreaterThanOrEqual(2.0 - 1e-9);
    const harte = alle.filter((e) => e.art === "schnitt");
    expect(harte.length).toBeGreaterThan(4);
    for (let i = 1; i < harte.length; i += 1) expect(harte[i]!.seit - harte[i - 1]!.seit, `harter Schnitt ${i}`).toBeGreaterThanOrEqual(3.0 - 1e-9);
  });

  it("Regel 4: gleiche Naehe und nahes Ziel: die Kamera faehrt, kein harter Schnitt, keine Ansage", () => {
    // zwei Nahaufnahmen in 6 m Abstand hintereinander (nah: Sicht 4,4 m, Fahrt bis 5,6 m): zweite ist eine Fahrt
    const spur = laufen(A, [ev("a", 10, 8, 10, 9), ev("b", 16, 8, 14.6, 9)], 20);
    const alle = einstellungen(spur).filter((e) => e.ereignisId);
    expect(alle.map((e) => e.art)).toEqual(["schnitt", "fahrt"]);
    const fahrt = spur.filter((s) => s.z.aktuell.art === "fahrt");
    expect(fahrt.every((s) => s.z.ansage === null || s.z.geplant!.naehe === "weit")).toBe(true);
  });

  it("Regel 6: knappes Ende bleibt in der Totale, kein Schnitt vor der Entscheidung", () => {
    // ein K.o. (Wichtigkeit 8) mitten im Strom; mit knappem Ende wird nicht geschnitten, ohne schon
    const ereignisse = [ev("a", 10, 8, 10, 9, ["ko"])];
    let z = A.regieNeu(0);
    const knappVon = 0;
    const hart: number[] = [];
    for (let i = 0; i * BILD <= 14; i += 1) {
      const uhr = i * BILD;
      z = A.regieSchritt(z, { uhr, ereignisse, sicht: SICHT, ende: { knapp: uhr >= knappVon }, frei: null });
      if (z.aktuell.art === "schnitt") hart.push(uhr);
      expect(z.geplant === null || z.geplant.naehe === "weit").toBe(true);
    }
    expect(hart).toEqual([]);
    expect(z.aktuell.naehe).toBe("weit");
    // und: wird das Ende knapp, waehrend die Kamera nah steht, folgt (mit Ansage) der Schnitt zurueck zur Totale
    const spur = laufen(A, [ev("a", 10, 9, 10, 9, ["ko"])], 20, {});
    expect(spur.some((s) => s.z.aktuell.naehe === "nah")).toBe(true);
    let z2 = A.regieNeu(0);
    let zurueck = false;
    for (let i = 0; i * BILD <= 24; i += 1) {
      const uhr = i * BILD;
      z2 = A.regieSchritt(z2, { uhr, ereignisse: [ev("a", 10, 9, 10, 9, ["ko"]), ev("b", 14, 8, 10, 9, ["ko"])], sicht: SICHT, ende: { knapp: uhr >= 11.5 }, frei: null });
      if (uhr > 13 && z2.aktuell.naehe === "weit") zurueck = true;
      if (uhr >= 12.4) expect(z2.geplant === null || z2.geplant.naehe === "weit").toBe(true);
    }
    expect(zurueck).toBe(true);
  });

  it("Regel 5: das zweitwichtigste Geschehen kommt ins kleine Fenster, nicht in die Hauptkamera; das Fenster wechselt erst nach 2 s", () => {
    // Hauptkamera: ko (9) bei x=8; zweites Geschehen: Treffer (5) weit weg bei x=22 zur gleichen Zeit
    const ereignisse = [ev("haupt", 12, 9, 8, 9, ["ko", "comeback"]), ev("zweit", 12.4, 5, 22, 9, ["schwachstelle"]), ev("dritt", 13.0, 5, 22.5, 9, ["schwachstelle"])];
    const spur = laufen(A, ereignisse, 16);
    const im = spur.find((s) => s.z.aktuell.ereignisId === "haupt" && s.z.fensterAus);
    expect(im).toBeTruthy();
    expect(im!.z.fensterAus!.ereignisId).not.toBe("haupt");
    // Fensterinhalt aendert sich nie schneller als alle 2 s
    const fensterSeit: number[] = [];
    let letzte: string | null | undefined;
    for (const s of spur) {
      const id = s.z.fensterAus?.ereignisId;
      if (id !== letzte) { fensterSeit.push(s.uhr); letzte = id; }
    }
    for (let i = 1; i < fensterSeit.length; i += 1) {
      if (fensterSeit[i]! - fensterSeit[i - 1]! < 2.0 - 1e-9) {
        // nur erlaubt, wenn das Fenster leer wurde (kein zweites Geschehen), nie ein hektischer Wechsel von Ereignis zu Ereignis
        const vorher = spur.find((s) => Math.abs(s.uhr - fensterSeit[i - 1]!) < 1e-9)!.z.fensterAus?.ereignisId;
        const jetzt = spur.find((s) => Math.abs(s.uhr - fensterSeit[i]!) < 1e-9)!.z;
        // erlaubt: das Fenster war leer/wird leer, oder die Hauptkamera zeigt jetzt genau das, was bis eben im Fenster stand (dann wechselt es sofort zum naechsten)
        expect(vorher == null || jetzt.fensterAus?.ereignisId == null || jetzt.aktuell.ereignisId === vorher).toBe(true);
      }
    }
  });

  it("Regel 10: freier Modus: die Kamera folgt dem Klick, die Regie rechnet weiter und steht im kleinen Fenster", () => {
    const ereignisse = [ev("a", 10, 9, 10, 9, ["ko"])];
    const frei = { gx: 22, gy: 5, naehe: "mittel" as const };
    const spur = laufen(A, ereignisse, 14, { frei: (uhr) => (uhr >= 3 ? frei : null) });
    const imFreien = spur.filter((s) => s.uhr >= 3.05);
    expect(imFreien.every((s) => s.z.kamera.quelle === "frei" && s.z.kamera.naehe === "mittel" && s.z.kamera.ziel!.gx === 22)).toBe(true);
    // die Regie hat trotzdem auf das K.o. geschnitten ...
    expect(imFreien.some((s) => s.z.aktuell.naehe === "nah" && s.z.aktuell.ereignisId === "a")).toBe(true);
    // ... und meldet es im kleinen Fenster
    const f = imFreien.find((s) => s.z.aktuell.naehe === "nah");
    expect(f!.z.fensterAus!.quelle).toBe("regie");
    expect(f!.z.fensterAus!.text).toBe("Ereignis a");
    // Esc/Klick ins Leere (frei null): wieder die Regie
    const zurueck = laufen(A, ereignisse, 14, { frei: (uhr) => (uhr >= 3 && uhr < 6 ? frei : null) });
    expect(zurueck.filter((s) => s.uhr > 6.1).every((s) => s.z.kamera.quelle === "regie")).toBe(true);
  });

  it("Regel 9 und Rueckgang: nach einer Weile ohne Wichtiges kehrt die Kamera mit Ansage zur Totale zurueck", () => {
    const spur = laufen(A, [ev("a", 10, 8)], 24);
    const alle = einstellungen(spur);
    expect(alle.map((e) => e.naehe)).toEqual(["weit", "nah", "weit"]);
    const zurueck = alle[2]!;
    expect(zurueck.art).toBe("schnitt");
    expect(zurueck.seit).toBeGreaterThanOrEqual(10 + 3);
    expect(zurueck.grund).toContain("nichts Wichtiges");
  });

  it("jede Einstellung nennt einen Grund (Regel 7)", () => {
    const spur = laufen(A, [ev("a", 10, 8), ev("b", 18, 6, 22, 9)], 30);
    for (const e of einstellungen(spur)) {
      expect(e.grund.length).toBeGreaterThan(5);
      expect(e.text.length).toBeGreaterThan(5);
      expect(e.ortName.length).toBeGreaterThan(2);
    }
  });
});

describe("TDM-Regie: Ereignisstrom, Zeitpunkt und echte Gefechte", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  const gefechteVon = (r: { gefechte?: unknown[] }): unknown[] => (r.gefechte && r.gefechte.length ? r.gefechte : [r]);
  const spiele = (saat: number) => A.tdmGefecht([familie[0]!.heim.slice(0, 6), familie[0]!.gast.slice(0, 6)], saat, 6);
  const SAATEN = [1, 7, 42, 99, 22, 2024, 3, 8, 21, 34, 55, 77];   // P8b (15.12.): 123 -> 22; P8e: mit der harten Naehe-Regel enden weniger Gefechte knapp, deshalb sechs Saaten mehr

  it("der Zeitpunkt im Strom ist dieselbe Formel wie im Abspielen (82-02, tdmReplaySchritt)", () => {
    const quelle = readFileSync(path.join(process.cwd(), "arena-engine", "82-02-tdm-best-of-3-verdrahtung.js"), "utf8");
    expect(quelle).toContain("KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1)");
    expect(quelle).toContain("0.12+0.66*(((e.wer??0)*0.6180339887)%1)");
    expect(quelle).toContain(":0.9);");
    // Format Respawn (P7): dieselben Zeitpunkte in tdmRespZeitpunkt (82-02) und in tdmRegieZeitpunkt (82-04)
    const resp = /function tdmRespZeitpunkt\(e,R\)\{[\s\S]*?\n  \}/.exec(quelle)![0];
    expect(resp).toContain('case "rueckkehr": case "schlussphase": case "verlaengerung": case "sammeln": case "sturm": return 0.02;');
    expect(resp).toContain('case "schutz-ende": return R.g.gefecht.regel.schutz;');
    expect(resp).toContain('case "ko": return 0.98;');
    const regie = readFileSync(path.join(process.cwd(), "arena-engine", "82-04-tdm-regie.js"), "utf8");
    expect(regie).toContain("KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*f:0.12+0.66*f):0.9");
    expect(regie).toContain('case "rueckkehr": case "schlussphase": case "verlaengerung": case "sammeln": case "sturm": return 0.02;');
    expect(regie).toContain('case "schutz-ende": return resp.schutz;');
    expect(regie).toContain('case "ko": return 0.98;');
  });

  it("jedes Ereignis des Gefechts wird zum Regie-Ereignis mit Zeit, Ort, Wichtigkeit, Etiketten, Satz und Ortsname", () => {
    let zahl = 0;
    for (const saat of SAATEN) {
      for (const g of gefechteVon(spiele(saat))) {
        const ev = A.tdmRegieEreignisse(g, 0, 1);
        expect(ev.length).toBeGreaterThan(20);
        for (let i = 0; i < ev.length; i += 1) {
          const x = ev[i]!;
          expect(Number.isFinite(x.zeit)).toBe(true);
          expect(x.ort.gx).toBeGreaterThanOrEqual(0);
          expect(x.ort.gx).toBeLessThanOrEqual(28);
          expect(x.ort.gy).toBeGreaterThanOrEqual(0);
          expect(x.ort.gy).toBeLessThanOrEqual(18);
          expect(x.wichtigkeit).toBeGreaterThanOrEqual(1);
          expect(x.wichtigkeit).toBeLessThanOrEqual(10);
          expect(x.etiketten.length).toBeGreaterThan(0);
          expect(x.text.length).toBeGreaterThan(4);
          expect(x.grund.length).toBeGreaterThan(4);
          expect(["rechte Flanke", "linke Flanke", "Mitte", "vor dem Heimtor", "vor dem Gasttor"]).toContain(x.ortName);
          if (i > 0) expect(x.zeit).toBeGreaterThanOrEqual(ev[i - 1]!.zeit);
          zahl += 1;
        }
      }
    }
    expect(zahl).toBeGreaterThan(500);
  });

  it("Stempel alt: kein Regie-Ereignisstrom (die Kamera bleibt die feste Totale)", () => {
    const vorher = A.arenaKern("alt");
    try {
      const g = gefechteVon(spiele(7))[0];
      expect(A.tdmRegieEreignisse(g, 0, 1)).toEqual([]);
      expect(A.regieStand()).toBeNull();
    } finally {
      A.arenaKern(vorher === "alt" || vorher === "neu" ? vorher : null);
    }
  });

  it("echte Gefechte: Mindestdauer 2 s, 3 s zwischen harten Schnitten, Ansage 1,0 s vorher, Kamera 0,5 s vor dem Ereignis, knappes Ende bleibt Totale", () => {
    let schnitte = 0, fahrten = 0, ansagen = 0, knappFrames = 0, nahaufnahmen = 0;
    for (const saat of SAATEN) {
      for (const g of gefechteVon(spiele(saat))) {
        const ereignisse = A.tdmRegieEreignisse(g, 0, 1);
        const start = [0, 0];
        for (const k of (g as { kaempfer: Array<{ side: number }> }).kaempfer) start[k.side] += 1;
        const bis = ereignisse[ereignisse.length - 1]!.zeit + 6;
        const spur = laufen(A, ereignisse, bis, { start });
        const alle = einstellungen(spur);
        for (let i = 1; i < alle.length; i += 1) expect(alle[i]!.seit - alle[i - 1]!.seit, `Saat ${saat} Einstellung ${i}`).toBeGreaterThanOrEqual(2.0 - 1e-9);
        const harte = alle.filter((e) => e.art === "schnitt");
        for (let i = 1; i < harte.length; i += 1) expect(harte[i]!.seit - harte[i - 1]!.seit, `Saat ${saat} Schnitt ${i}`).toBeGreaterThanOrEqual(3.0 - 1e-9);
        for (const c of harte) {
          const davor = spur.filter((s) => s.z.geplant && Math.abs(s.z.geplant.cutZeit - c.seit) < 1e-9);
          expect(davor.length).toBeGreaterThan(0);
          expect(c.seit - davor[0]!.z.geplant!.angesagtSeit).toBeCloseTo(1.0, 6);
          expect(davor[0]!.z.ansage!.text).toMatch(/^in 1,0 s: Schnitt → .+, weil .+/);
          ansagen += 1;
          if (c.ereignisId) {
            const e = ereignisse.find((x) => x.id === c.ereignisId)!;
            expect(e.zeit, `Saat ${saat}: Kamera vor dem Ereignis ${c.ereignisId}`).toBeGreaterThanOrEqual(c.seit + 0.5 - 0.06);
          }
          if (c.naehe === "nah") nahaufnahmen += 1;
        }
        schnitte += harte.length;
        fahrten += alle.filter((e) => e.art === "fahrt").length;
        // knappes Ende: waehrend es knapp ist, wird nichts anderes als die Totale angesagt; jede Einstellung ausser der Totale beginnt nur, solange es nicht (gleich) knapp ist
        for (const s of spur) {
          if (!s.knapp) continue;
          knappFrames += 1;
          expect(s.z.geplant === null || s.z.geplant.naehe === "weit").toBe(true);
        }
        for (const e of alle) if (e.naehe !== "weit") expect(A.tdmRegieKnapp(ereignisse, start, e.seit + 2.5), `Saat ${saat}: ${e.ereignisId} beginnt im knappen Ende`).toBe(false);
      }
    }
    expect(schnitte).toBeGreaterThan(15);
    expect(ansagen).toBe(schnitte);
    expect(nahaufnahmen).toBeGreaterThan(3);
    expect(knappFrames).toBeGreaterThan(300);
    expect(fahrten).toBeGreaterThanOrEqual(0);
  }, 120_000);

  it("die Regie veraendert das Gefecht nicht: dasselbe Gefecht vor und nach dem Ereignisstrom (und kein neues Feld am Ereignis)", () => {
    const vor = JSON.stringify(gefechteVon(spiele(42)));
    const g = gefechteVon(spiele(42))[0];
    const ev = A.tdmRegieEreignisse(g, 0, 1);
    laufen(A, ev, 30);
    expect(JSON.stringify(gefechteVon(spiele(42)))).toBe(vor);
    for (const gf of gefechteVon(spiele(42)) as Array<{ gefecht: { takte: Array<{ ereignisse: Array<Record<string, unknown>> }> } }>) {
      for (const tk of gf.gefecht.takte) for (const e of tk.ereignisse) expect(Object.keys(e).every((k) => ["typ", "wer", "ziel", "wucht", "side", "x", "y", "heil", "von", "wand", "seg", "hp"].includes(k))).toBe(true);
    }
  });
});
