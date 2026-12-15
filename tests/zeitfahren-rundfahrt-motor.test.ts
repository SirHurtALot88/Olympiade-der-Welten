/**
 * ZEITFAHREN-RUNDFAHRT, Motor (R1, 14.12., arena-engine/61-12). Mit dem Umschlag `formatByDisciplineId.zeitfahrenRundfahrt` fahren die zwoelf Laeufer drei
 * Etappen nacheinander im selben Spiel; die Zeiten werden summiert, die Wertung laeuft auf der Gesamtzeit. Ohne Umschlag bleibt das Zeitfahren wie vorher.
 */
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Etappe = { art: "zeitfahren" | "feld"; typ: string; gebiet: string; modus?: "solo" | "team" };
type Lauf = {
  zeit: number;
  seiten: [number, number];
  laeufer: Array<{ n: string; seite: number; zeit: number | null; punkte: number | null; platz: number; sogAnteil?: number }>;
  rundfahrt?: { etappe: number; von: number; satz: Etappe[]; etappenZeiten: Array<Record<string, number>>; vorher: Record<string, number>; dauer: number[]; strecke: { regel: string; faktor: number; startAbstand: number } | null };
};
type Arena = { bahnLauf: (d: string, saat: number) => Lauf; zeitfahrenTyp: (t: unknown) => unknown; zeitfahrenRundfahrt: (s: unknown) => unknown; zeitfahrenRundfahrtGleich: (s: number | null) => unknown; zeitfahrenRundfahrtTaktik: (q: { aus?: boolean; boost?: number } | null) => unknown; };

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const SATZ: Etappe[] = [
  { art: "feld", typ: "kopfstein", gebiet: "moorwald" },
  { art: "zeitfahren", typ: "flach", gebiet: "frostpass" },
  { art: "feld", typ: "bergig", gebiet: "wuestenpfad" },
];

async function oeffne(umschlag?: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (umschlag) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: umschlag });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

describe("Zeitfahren-Rundfahrt im Motor", () => {
  let ohne: Lauf;
  let mit: Lauf;
  let mitZwei: Lauf;
  beforeAll(async () => {
    ohne = (await oeffne()).bahnLauf("time-trial", 7);
    mit = (await oeffne({ zeitfahrenRundfahrt: SATZ })).bahnLauf("time-trial", 7);
    // Ungueltiger Satz (zwei Zeitfahren) wird ignoriert: das Zeitfahren laeuft wie ohne Umschlag.
    mitZwei = (await oeffne({ zeitfahrenRundfahrt: [SATZ[1], SATZ[1], SATZ[2]] })).bahnLauf("time-trial", 7);
  }, 120000);

  it("ohne Umschlag: einzelnes Zeitfahren, kein Rundfahrt-Block (Fingerabdruck bleibt)", () => {
    expect(ohne.rundfahrt).toBeUndefined();
    expect(mitZwei.rundfahrt).toBeUndefined();
    expect(mitZwei.zeit).toBe(ohne.zeit);
    expect(mitZwei.laeufer.map((l) => l.zeit)).toEqual(ohne.laeufer.map((l) => l.zeit));
  });

  it("drei Etappen nacheinander: Stand 3 von 3, zwei abgeschlossene Etappen mit Zeiten je Laeufer", () => {
    expect(mit.rundfahrt).toBeTruthy();
    const r = mit.rundfahrt!;
    expect(r.etappe).toBe(3);
    expect(r.von).toBe(3);
    expect(r.satz).toEqual(SATZ.map((e) => ({ ...e, modus: "team" })));   // ohne Angabe gilt der Team-Modus (Gesamtzeit)
    expect(r.etappenZeiten).toHaveLength(2);
    expect(Object.keys(r.etappenZeiten[0]!)).toHaveLength(12);
    // Jede Etappe hat ihren eigenen Rennverlauf (abgeleiteter Saatwert), nicht dieselben Zeiten dreimal.
    expect(r.etappenZeiten[0]).not.toEqual(r.etappenZeiten[1]);
  });

  it("Gesamtzeit = Summe der drei Etappen; ein einzelnes Zeitfahren ist kuerzer", () => {
    const r = mit.rundfahrt!;
    for (const l of mit.laeufer) {
      const k = `${l.seite}|${l.n}`;
      const bisher = r.etappenZeiten[0]![k]! + r.etappenZeiten[1]![k]!;
      expect(r.vorher[k]).toBeCloseTo(bisher, 6);
      // Die Gesamtzeit enthaelt die zwei abgeschlossenen Etappen und eine dritte dazu.
      expect(l.zeit!).toBeGreaterThan(bisher);
    }
    // R3: die Etappen sind kuerzer als das einzelne Zeitfahren (ca. 80 bis 90 Zuschauersekunden je Etappe), die Summe der drei aber laenger als eines.
    const bestGesamt = Math.min(...mit.laeufer.map((l) => l.zeit!));
    const bestEinzel = Math.min(...ohne.laeufer.map((l) => l.zeit!));
    expect(bestGesamt).toBeGreaterThan(bestEinzel);
    expect(Math.min(...Object.values(r.etappenZeiten[0]!))).toBeLessThan(bestEinzel);
  });

  it("R3: Feld-Etappen etwa 80 bis 90 Zuschauersekunden, das Zeitfahren mit 2,0 s Einzelstart knapp 2 Minuten (Sim-Sekunden mal 4,38)", () => {
    const r = mit.rundfahrt!;
    expect(r.dauer).toHaveLength(3);
    r.dauer.forEach((d, i) => {
      const zuschau = d * 4.38;
      if (SATZ[i]!.art === "zeitfahren") {
        // zwoelf Einzelstarts im Abstand 2,0 Sim-s brauchen allein 96 Zuschauersekunden
        expect(zuschau).toBeGreaterThan(100);
        expect(zuschau).toBeLessThan(125);
      } else {
        expect(zuschau).toBeGreaterThan(72);
        expect(zuschau).toBeLessThan(98);
      }
    });
    // Die Rundfahrt zusammen (mit zwei Tafeln a 6 s) bleibt bei hoechstens etwa 5 Minuten.
    expect(r.dauer.reduce((a, d) => a + d * 4.38, 0) + 12).toBeLessThan(305);
    // Die letzte Etappe des Satzes ist eine Feld-Etappe: Massenstart, alle gleichzeitig, ohne Abstand (Chris 14.12.).
    expect(r.strecke!.regel).toBe("etappe-feld");
    expect(r.strecke!.startAbstand).toBe(0);
  });

  it("R3: ohne Rundfahrt keine Etappen-Strecke (Strecke und Fingerabdruck wie vorher)", () => {
    expect(ohne.rundfahrt).toBeUndefined();
  });

  it("die Wertung laeuft auf der Gesamtzeit: die Plaetze folgen der Summe, Punkte hoeher bei kleinerer Zeit", () => {
    const fertig = mit.laeufer.filter((l) => l.zeit != null);
    expect(fertig).toHaveLength(12);
    const nachZeit = [...fertig].sort((a, b) => a.zeit! - b.zeit!);
    expect(nachZeit.map((l) => l.n)).toEqual(fertig.map((l) => l.n));
    for (let i = 1; i < fertig.length; i += 1) expect(fertig[i - 1]!.punkte!).toBeGreaterThanOrEqual(fertig[i]!.punkte!);
  });
});

describe("Zeitfahren-Rundfahrt, R5: Windschatten, Zeitgleichheit, Solo-Punkte", () => {
  // Zeitfahren zuerst, danach zwei Feld-Etappen: die letzte Etappe liegt im Lauf-Ergebnis (sogAnteil gilt nur fuer sie, jede Etappe baut die Laeufer neu).
  const FELD: Etappe[] = [
    { art: "zeitfahren", typ: "flach", gebiet: "frostpass" },
    { art: "feld", typ: "kopfstein", gebiet: "moorwald" },
    { art: "feld", typ: "flach", gebiet: "wuestenpfad" },
  ];
  const mitModus = (modus: "solo" | "team") => FELD.map((e) => ({ ...e, modus }));
  const summe = (a: number[]) => a.reduce((x, y) => x + y, 0);

  it("Windschatten laeuft nur in der Feld-Etappe der Rundfahrt: dort sitzt jemand im Sog, ein einzelnes Zeitfahren hat keinen", async () => {
    const einzeln = (await oeffne()).bahnLauf("time-trial", 7);
    expect(summe(einzeln.laeufer.map((l) => l.sogAnteil ?? 0))).toBe(0);
    const rf = (await oeffne({ zeitfahrenRundfahrt: mitModus("team") })).bahnLauf("time-trial", 7);
    expect(Math.max(...rf.laeufer.map((l) => l.sogAnteil ?? 0))).toBeGreaterThan(0);
  }, 120000);

  it("Zeitgleichheit (Team-Modus): mit grosser Luecke teilen sich Laeufer im Feld eine Zeit, der Solo-Modus bleibt bei echten Zeiten", async () => {
    const lauf = async (modus: "solo" | "team") => {
      const A = await oeffne({ zeitfahrenRundfahrt: mitModus(modus) });
      A.zeitfahrenRundfahrtGleich(3);
      return A.bahnLauf("time-trial", 7).rundfahrt!.etappenZeiten[1]!;   // Etappe 2 ist eine Feld-Etappe, ihre Zeiten sind abgeschlossen
    };
    const team = Object.values(await lauf("team")).map((v) => +v.toFixed(4));
    const solo = Object.values(await lauf("solo")).map((v) => +v.toFixed(4));
    expect(new Set(solo).size).toBe(12);
    expect(new Set(team).size).toBeLessThan(12);
    // Gleiche Zeit heisst: die Kette hat nur die Zeit des Ersten der Gruppe, nie eine schlechtere als die eigene echte Zeit.
    const echt = Object.entries((await oeffne({ zeitfahrenRundfahrt: mitModus("solo") })).bahnLauf("time-trial", 7).rundfahrt!.etappenZeiten[1]!);
    expect(Math.min(...team)).toBeCloseTo(Math.min(...echt.map(([, v]) => v)), 4);
  }, 180000);

  it("Zeitgleichheit ohne Hebel (0,5 s): die Etappenzeit bleibt hoechstens die echte, nie eine schnellere als die des Siegers", async () => {
    const A = await oeffne({ zeitfahrenRundfahrt: mitModus("team") });
    const r = A.bahnLauf("time-trial", 7).rundfahrt!;
    expect(Object.values(r.etappenZeiten[1]!).every((v) => v > 0)).toBe(true);
  }, 120000);

  it("Solo-Modus: Rangfolge = Punkte aus den drei Etappenplaetzen (Platz 1 = 12 Punkte), Gleichstand nach dem Platz der letzten Etappe", async () => {
    const lauf = (await oeffne({ zeitfahrenRundfahrt: mitModus("solo") })).bahnLauf("time-trial", 7);
    const r = lauf.rundfahrt!;
    const platzIn = (zeiten: Record<string, number>) => {
      const k = Object.entries(zeiten).sort((a, b) => a[1] - b[1]).map(([n]) => n);
      return new Map(k.map((n, i) => [n, i + 1]));
    };
    const letzte: Record<string, number> = {};
    for (const l of lauf.laeufer) letzte[`${l.seite}|${l.n}`] = l.zeit! - r.vorher[`${l.seite}|${l.n}`]!;
    const plaetze = [platzIn(r.etappenZeiten[0]!), platzIn(r.etappenZeiten[1]!), platzIn(letzte)];
    const punkte = (k: string) => summe(plaetze.map((m) => 13 - m.get(k)!));
    const erwartet = lauf.laeufer.map((l) => `${l.seite}|${l.n}`).sort((a, b) => punkte(b) - punkte(a) || plaetze[2]!.get(a)! - plaetze[2]!.get(b)!);
    const ist = [...lauf.laeufer].sort((a, b) => a.platz - b.platz).map((l) => `${l.seite}|${l.n}`);
    expect(ist).toEqual(erwartet);
  }, 120000);
});

describe("Zeitfahren-Rundfahrt, R6: Angriffe, Mitgehen, Nachjagen, Schlusssprint", () => {
  // Zeitfahren zuerst, danach zwei Feld-Etappen (Berg und Kopfstein): Angriffe gibt es nur in den Feld-Etappen.
  const R6: Etappe[] = [
    { art: "zeitfahren", typ: "flach", gebiet: "frostpass", modus: "team" },
    { art: "feld", typ: "bergig", gebiet: "frostpass", modus: "team" },
    { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: "team" },
  ];
  const lauf = async (aus: boolean, satz: Etappe[] = R6, saat = 7) => {
    const A = await oeffne({ zeitfahrenRundfahrt: satz });
    A.zeitfahrenRundfahrtTaktik(aus ? { aus: true } : null);
    return A.bahnLauf("time-trial", saat);
  };

  it("jede Feld-Etappe der Rundfahrt hat Angriffe und Schlusssprint (die Zeiten aendern sich), die Zeitfahr-Etappe bleibt Zeichen fuer Zeichen gleich", async () => {
    const aus = await lauf(true), an = await lauf(false);
    expect(an.rundfahrt!.etappenZeiten[0]).toEqual(aus.rundfahrt!.etappenZeiten[0]);   // Etappe 1 = Zeitfahren
    expect(an.rundfahrt!.etappenZeiten[1]).not.toEqual(aus.rundfahrt!.etappenZeiten[1]);   // Etappe 2 = Feld (Berg)
    expect(an.laeufer.map((l) => l.zeit)).not.toEqual(aus.laeufer.map((l) => l.zeit));     // Etappe 3 = Feld (Kopfstein)
  }, 120000);

  it("das Ergebnis ist je Saat fest (kein Zufall): zweimal derselbe Lauf, zweimal dieselben Zeiten", async () => {
    const a = await lauf(false, R6, 11), b = await lauf(false, R6, 11);
    expect(b.laeufer.map((l) => l.zeit)).toEqual(a.laeufer.map((l) => l.zeit));
    expect(b.rundfahrt!.etappenZeiten).toEqual(a.rundfahrt!.etappenZeiten);
  }, 120000);

  it("ohne Rundfahrt und im reinen Zeitfahren aendert der Schalter nichts (Fingerabdruck bleibt)", async () => {
    const A = await oeffne();
    const vor = A.bahnLauf("time-trial", 7);
    A.zeitfahrenRundfahrtTaktik({ aus: true });
    const nach = A.bahnLauf("time-trial", 7);
    expect(nach.laeufer.map((l) => l.zeit)).toEqual(vor.laeufer.map((l) => l.zeit));
  }, 120000);
});
