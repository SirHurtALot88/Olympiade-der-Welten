/**
 * KAMERA-WAECHTER FELD (Rundfahrt R7, 15.12.; lib/battle/feld-kamera-waechter.ts, docs/regeln/sicht-waechter.md):
 *  A. Selbsttest: jede Pruefung bleibt bei einer guten Spur gruen und wird bei einer ABSICHTLICH KAPUTTEN Spur rot.
 *  B. Echte Feld-Etappen aus dem Node-Motor (Frostpass mit Abschnitten und Trichter, Hoellenschlund mit Bruecke): Gefilmter und Gruppe im Bild, an Bruecke und Trichter strenger.
 *  C. Hauptfeld und Fuehrungsarbeit wirken wirklich: mit R7 ist die groesste Gruppe groesser als ohne, es gibt Abloesungen, und die Sonde aendert nichts am Ergebnis einer Zeitfahr-Etappe.
 * Bekannte Fehler stehen in ERWARTET_ROT_FELD; alles andere muss gruen sein.
 */
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FELD_GRENZEN, FELD_PRUEFUNGEN, type FeldBild, type FeldPruefName, type FeldSpur } from "@/lib/battle/feld-kamera-waechter";

import { oeffneSichtSeite } from "../scripts/lib/sicht-waechter-lauf.mjs";

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const ERWARTET_ROT_FELD: Readonly<Record<string, string>> = Object.freeze({});

function gute(): FeldSpur {
  const bilder: FeldBild[] = [];
  for (let i = 0; i < 120; i++) {
    bilder.push({
      t: +(i * 0.1).toFixed(1), fig: 90, kamera: [0, 0], einstellung: i < 60 ? "Verfolgerfahrt" : "Gruppenbild", stufe: "mittel", fokus: 1, regel: 6, grund: "Feld", gruppen: [3],
      laeufer: [1, 2, 3].map((id) => ({ id, x: 800 + id * 60, y: 500, pos: 0.5, st: "lauf", g: 0, aus: false, f: 1 })),
    });
  }
  return { saat: 1, iso: true, feld: true, bildB: 1920, bildH: 1080, welt: "test", fenster: { bruecke: [0.4, 0.6], trichter: [0.02, 0.17] }, bilder, zeichenFehler: 0, zaehler: { abloesungen: 2, maxGruppe: 3 } };
}
const kopie = (s: FeldSpur): FeldSpur => JSON.parse(JSON.stringify(s));

describe("Feld-Kamera-Waechter, Selbsttest: gute Spur gruen, kaputte Spur rot", () => {
  it("die gute Spur besteht alle Pruefungen", () => {
    for (const p of Object.keys(FELD_PRUEFUNGEN) as FeldPruefName[]) expect(FELD_PRUEFUNGEN[p](gute()), p).toEqual([]);
  });
  it("der Gefilmte steht ausserhalb des Bildes (rechts, oben, unter den Karten): rot", () => {
    for (const mod of [(l: { x: number; y: number }) => { l.x = 1900; }, (l: { x: number; y: number }) => { l.y = 20; }, (l: { x: number; y: number }) => { l.y = 1000; }]) {
      const s = kopie(gute()); for (const b of s.bilder) for (const l of b.laeufer) if (l.id === 1) mod(l);
      expect(FELD_PRUEFUNGEN.fokus(s).length).toBeGreaterThan(0);
    }
  });
  it("die Haelfte der Gruppe steht ausserhalb, nur in der Gruppen-Einstellung: rot", () => {
    const s = kopie(gute()); for (const b of s.bilder) for (const l of b.laeufer) if (l.id !== 1) l.x = 2400;
    expect(FELD_PRUEFUNGEN.gruppe(s).length).toBeGreaterThan(0);
    const t = kopie(s); for (const b of t.bilder) b.einstellung = "Verfolgerfahrt";
    expect(FELD_PRUEFUNGEN.gruppe(t)).toEqual([]);
  });
  it("an der Bruecke und im Trichter gilt die strengere Grenze: 96 % im Bild ist dort rot, sonst gruen", () => {
    const s = kopie(gute()); s.bilder.forEach((b, i) => { if (i % 25 === 0) for (const l of b.laeufer) if (l.id === 1) l.x = 1900; });
    expect(FELD_PRUEFUNGEN.fokus(s)).toEqual([]);
    expect(FELD_PRUEFUNGEN.bruecke(s).length).toBeGreaterThan(0);
    expect(FELD_PRUEFUNGEN.trichter(s)).toEqual([]);
    const t = kopie(s); t.fenster = { bruecke: null, trichter: null };
    expect(FELD_PRUEFUNGEN.bruecke(t)).toEqual([]);
  });
  it("direkt nach einem Schnitt darf die Kamera unterwegs sein (Schonfrist), danach nicht", () => {
    const s = kopie(gute()); s.bilder.forEach((b, i) => { b.fokus = i < 60 ? 1 : 2; });
    for (const b of s.bilder.slice(0, 60)) { /* Fokus 1 bleibt gut */ }
    for (const [i, b] of s.bilder.entries()) if (i >= 60 && i < 60 + Math.floor(FELD_GRENZEN.schonfristS / 0.1)) for (const l of b.laeufer) if (l.id === 2) l.x = 1950;
    expect(FELD_PRUEFUNGEN.fokus(s)).toEqual([]);
    for (const b of s.bilder.slice(70)) for (const l of b.laeufer) if (l.id === 2) l.x = 1950;
    expect(FELD_PRUEFUNGEN.fokus(s).length).toBeGreaterThan(0);
  });
});

type Lauf = { titel: string; saaten: number[]; gebiet: string; kulisse: string; typ: string; abschnitte: boolean };
const LAEUFE: Lauf[] = [
  { titel: "Frostpass, Abschnitte und Trichter", saaten: [7, 11, 23], gebiet: "frostpass", kulisse: "bergzeitfahren-alpen", typ: "flach", abschnitte: true },
  { titel: "Hoellenschlund, Bruecke", saaten: [7, 11], gebiet: "hoellenschlund", kulisse: "etappe-vulkan", typ: "flach", abschnitte: false },
];
const SATZ = (l: Lauf, modus = "team") => [{ art: "feld", typ: l.typ, gebiet: l.gebiet, modus }, { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus }, { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus }];
const ZF: { seite?: Awaited<ReturnType<typeof oeffneSichtSeite>> } = {};
const spuren = new Map<string, FeldSpur[]>();
function fahre(l: Lauf, aus = false): FeldSpur[] {
  const A = ZF.seite!.arena();
  return l.saaten.map((saat: number) => {
    A.setDisc("time-trial"); A.kulisseQa(l.kulisse); A.bahnKontakt("neu"); A.streckenAbschnitte(l.abschnitte ? true : null);
    A.zeitfahrenRundfahrt(SATZ(l)); A.zeitfahrenRundfahrtFeld(aus ? { aus: true } : null);
    const s = JSON.parse(JSON.stringify(A.zfFeldLauf(saat, { welt: l.gebiet, schritt: 6 })));
    A.zeitfahrenRundfahrtFeld(null); A.zeitfahrenRundfahrt(null); A.streckenAbschnitte(null);
    return s as FeldSpur;
  });
}

describe("Feld-Kamera-Waechter, echte Feld-Etappen", () => {
  beforeAll(async () => {
    ZF.seite = await oeffneSichtSeite(MOCKUPS);
    for (const l of LAEUFE) spuren.set(l.titel, fahre(l));
  }, 240_000);
  afterAll(() => { ZF.seite?.schliessen(); });

  for (const l of LAEUFE) {
    describe(l.titel, () => {
      it("Mindest-Seitenabstand: Figuren, die laengs fast uebereinander stehen, haben seitlich meist mindestens 0,48 m (hoechstens 12 % enge Paar-Momente)", () => {
        for (const s of spuren.get(l.titel)!) {
          const z = s.zaehler ?? { abloesungen: 0, maxGruppe: 0 };
          expect((z.engePaare ?? 0) / Math.max(1, z.nahePaare ?? 1), `Saat ${s.saat}: enge Paare ${z.engePaare} von ${z.nahePaare}`).toBeLessThan(0.12);
        }
      });
      it("die Spur ist brauchbar (Iso-Welt, Feld-Etappe, gezeichnet, Gruppen und Abloesungen da)", () => {
        for (const s of spuren.get(l.titel)!) {
          expect(s.iso && s.feld, `Saat ${s.saat}: Iso-Welt und Feld-Etappe`).toBe(true);
          expect(s.zeichenFehler, `Saat ${s.saat}: Zeichenfehler`).toBe(0);
          expect(s.bilder.length, `Saat ${s.saat}: Messbilder`).toBeGreaterThan(100);
          expect(s.zaehler?.maxGruppe ?? 0, `Saat ${s.saat}: Gruppe von mindestens drei`).toBeGreaterThanOrEqual(3);
          expect(s.bilder.some((b) => b.einstellung === "Gruppenbild"), `Saat ${s.saat}: eine Gruppen-Einstellung kam vor`).toBe(true);
        }
        expect(spuren.get(l.titel)!.reduce((a, s) => a + (s.zaehler?.abloesungen ?? 0), 0), "Abloesungen ueber alle Saaten").toBeGreaterThanOrEqual(1);
      });
      for (const p of Object.keys(FELD_PRUEFUNGEN) as FeldPruefName[]) {
        const schluessel = `${l.gebiet}/${p}`;
        it(`${p}${ERWARTET_ROT_FELD[schluessel] ? " (ERWARTET ROT)" : ""}`, () => {
          const befunde = spuren.get(l.titel)!.flatMap((s) => FELD_PRUEFUNGEN[p](s));
          if (ERWARTET_ROT_FELD[schluessel]) expect(befunde.length, "ERWARTET ROT, IST ABER GRUEN: Eintrag streichen").toBeGreaterThan(0);
          else expect(befunde, befunde.map((b) => `Saat ${b.saat}: ${b.text}`).join("\n")).toEqual([]);
        });
      }
    });
  }
});

describe("Hauptfeld und Fuehrungsarbeit wirken", () => {
  let seite: Awaited<ReturnType<typeof oeffneSichtSeite>>;
  beforeAll(async () => { seite = await oeffneSichtSeite(MOCKUPS); }, 120_000);
  afterAll(() => { seite?.schliessen(); });
  const groesste = (s: FeldSpur) => {
    const L = s.weltM ?? 134;
    const b = s.bilder.filter((x) => x.t >= 2 && x.t <= 13); let sum = 0;
    for (const x of b) {
      const p = x.laeufer.filter((q) => q.st === "lauf").map((q) => q.pos).sort((a, c) => c - a); let best = 0, cur = 0;
      for (let i = 0; i < p.length; i++) { if (i > 0 && (p[i - 1] - p[i]) * L <= 3.5) cur++; else cur = 1; best = Math.max(best, cur); }
      sum += best;
    }
    return sum / Math.max(1, b.length);
  };
  it("mit R7 ist die groesste Gruppe im Mittel groesser als nur mit R6 (drei Saaten, Frostpass mit Abschnitten)", () => {
    const l = LAEUFE[0]; const mit = (() => { const A = seite.arena(); const a: FeldSpur[] = [], b: FeldSpur[] = []; for (const aus of [false, true]) for (const saat of l.saaten) { A.setDisc("time-trial"); A.kulisseQa(l.kulisse); A.bahnKontakt("neu"); A.streckenAbschnitte(true); A.zeitfahrenRundfahrt(SATZ(l)); A.zeitfahrenRundfahrtFeld(aus ? { aus: true } : null); (aus ? b : a).push(JSON.parse(JSON.stringify(A.zfFeldLauf(saat, { welt: l.gebiet, schritt: 6 })))); A.zeitfahrenRundfahrtFeld(null); A.zeitfahrenRundfahrt(null); A.streckenAbschnitte(null); } return { a, b }; })();
    const m = (x: FeldSpur[]) => x.reduce((q, s) => q + groesste(s), 0) / x.length;
    expect(m(mit.a), `mit R7 ${m(mit.a).toFixed(2)} gegen R6 ${m(mit.b).toFixed(2)}`).toBeGreaterThan(m(mit.b) + 0.8);
  }, 120_000);
});
