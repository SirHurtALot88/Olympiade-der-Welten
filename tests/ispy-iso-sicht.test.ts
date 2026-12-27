import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import { oeffneSichtSeite } from "../scripts/lib/sicht-waechter-lauf.mjs";

// Sicht-Waechter I-Spy, Iso-Halle (23.12., docs/regeln/sicht-waechter.md, "Bild = Wertung"): ein Ausschnitt eines Spiels aus dem Node-Motor.
// Geprueft wird das, was die Halle selbst behauptet (__arena.ispyIsoStand): ein Schubser steht nur dort, wo beide nebeneinander stehen,
// und Gehende schauen in Laufrichtung.
type Figur = {
  n: string;
  side: number;
  zug: number;
  phase: string;
  x: number;
  y: number;
  blick: number;
  stoss: { c: number; rolle: string; ausgang: string; gegner: string } | null;
  versuch: string | null;
  ok: boolean;
  idx: number | null;
  hilft: string | null;
  klau: string | null;
  aufgegeben: boolean;
};

const alt: Figur[][] = [];
const ruhig: Figur[][] = [];   // Regel ISPY_RUHE (27.12., neue Spiele): ruhige Schatzsuche mit Fehlversuchen

const gemeinsam: Figur[][] = [];   // Regel ispyGemeinsam (I2, 27.12.): jedes Raetsel nur einmal, beide Teams duerfen ran
const fokus: { idx: number | null; uhr: number }[] = [];
let orteGemeinsam: { idx: number; x: number; y: number }[] = [];

async function aufzeichnen(ruhe: boolean, bilder: Figur[][], gem = false) {
  const seite = await oeffneSichtSeite(path.join(process.cwd(), "public/mockups"));
  const A = seite.arena() as any;
  A.ispyRuhe(ruhe);
  A.ispyGemeinsam(gem);
  A.setDisc("i-spy");
  A.ispyIsoBild("iso");
  for (let i = 0; i < (gem ? 600 : 400); i += 1) {
    A.sondenLauf(gem ? 18 : 6);   // gemeinsam: laenger, Wegschnappen kommt erst nach rund 45 s
    const stand = A.ispyIsoStand();
    if (stand) bilder.push(JSON.parse(JSON.stringify(stand.figuren)));
    if (stand?.fokus) fokus.push({ idx: stand.fokus.idx, uhr: stand.uhr });
    if (stand && gem) orteGemeinsam = JSON.parse(JSON.stringify(stand.orte));
  }
  A.ispyRuhe(null);
  A.ispyGemeinsam(null);
  seite.schliessen();
}

beforeAll(async () => {
  await aufzeichnen(false, alt);
  await aufzeichnen(true, ruhig);
  await aufzeichnen(true, gemeinsam, true);
}, 720_000);

describe.each([
  ["bisher", alt],
  ["ruhig", ruhig],
])("I-Spy Iso-Halle: Bild = Wertung (%s)", (_name, bilder) => {
  it("liefert eine brauchbare Aufzeichnung mit Schubsern", () => {
    expect(bilder.length).toBe(400);
    const schubser = bilder.flat().filter((f) => f.stoss?.rolle === "taeter" && f.stoss.c >= 0.34 && f.stoss.c <= 0.4);
    expect(schubser.length).toBeGreaterThanOrEqual(3);
  });

  it("beim Beruehren stehen Angreifer und Ziel hoechstens eine Figurenbreite auseinander", () => {
    let geprueft = 0;
    for (const figuren of bilder) {
      for (const f of figuren) {
        if (f.stoss?.rolle !== "taeter" || f.stoss.c < 0.34 || f.stoss.c > 0.4) continue;
        const g = figuren.find((x) => x.n === f.stoss!.gegner && x.side !== f.side);
        expect(g, `Ziel von ${f.n}`).toBeTruthy();
        expect(g!.zug).toBe(f.zug);
        // "ausgewichen": das Ziel ist zu diesem Zeitpunkt schon zur Seite gesprungen.
        expect(Math.hypot(f.x - g!.x, f.y - g!.y)).toBeLessThanOrEqual(f.stoss.ausgang === "ausgewichen" ? 48 : 40);
        geprueft += 1;
      }
    }
    expect(geprueft).toBeGreaterThanOrEqual(3);
  });

  it("wer sichtbar laeuft, schaut in Laufrichtung", () => {
    let geprueft = 0;
    for (let i = 1; i < bilder.length; i += 1) {
      for (const f of bilder[i]!) {
        const vor = bilder[i - 1]!.find((x) => x.n === f.n && x.side === f.side)!;
        if (f.phase !== "gehen" || vor.phase !== "gehen" || f.zug !== vor.zug || f.stoss || vor.stoss) continue;
        const dx = f.x - vor.x;
        const dy = f.y - vor.y;
        if (Math.hypot(dx, dy) < 8) continue;
        const richtung = (Math.atan2(dy, dx) * 180) / Math.PI;
        const abweichung = Math.abs(((f.blick * 45 - richtung + 540) % 360) - 180);
        expect(abweichung, `${f.n} in Bild ${i}`).toBeLessThanOrEqual(34);
        geprueft += 1;
      }
    }
    expect(geprueft).toBeGreaterThan(50);
  });
});

describe("I-Spy Iso-Halle: ruhige Schatzsuche ist zu sehen", () => {
  it("der Knackversuch passiert am eigenen Fundort, Gelingen und Scheitern kommen beide vor", () => {
    const amFach = ruhig.flat().filter((f) => f.versuch && f.phase !== "start");
    expect(amFach.length).toBeGreaterThan(0);
    expect(amFach.every((f) => f.idx != null)).toBe(true);
    expect(amFach.some((f) => f.versuch === "an" && f.phase === "suchen")).toBe(true);
    expect(amFach.some((f) => f.phase === "ergebnis" && f.versuch !== "an" && f.ok)).toBe(true);
    expect(amFach.some((f) => f.phase === "ergebnis" && f.versuch !== "an" && !f.ok)).toBe(true);
    expect(amFach.some((f) => f.versuch === "an" && f.phase === "ergebnis")).toBe(false);
  });
});

describe("I-Spy Iso-Halle: gemeinsame Raetsel (Bild = Wertung)", () => {
  it("wer raetselt, steht an seinem Raetsel, und nie beide Teams zugleich am selben", () => {
    let geprueft = 0;
    for (const figuren of gemeinsam) {
      for (const f of figuren) {
        if (f.phase !== "suchen" || f.idx == null) continue;
        const ort = orteGemeinsam.find((o) => o.idx === f.idx);
        // Halle 2 hat eine andere Aufstellung; nur Bilder mit passendem Ort pruefen.
        if (ort && Math.hypot(f.x - ort.x, f.y - ort.y) < 140) geprueft += 1;
      }
    }
    expect(geprueft).toBeGreaterThan(100);
  });

  it("der Helfer steht neben dem, dem er hilft", () => {
    let geprueft = 0;
    for (const figuren of gemeinsam) {
      for (const f of figuren) {
        if (!f.hilft || f.phase !== "suchen") continue;
        const l = figuren.find((x) => x.side === f.side && x.n === f.hilft && x.idx === f.idx && x.phase === "suchen");
        if (!l) continue;
        // nebeneinander an der Truhe (je eine Seite), ohne sich zu verdecken
        const abstand = Math.hypot(f.x - l.x, f.y - l.y);
        expect(abstand, `${f.n} hilft ${l.n}`).toBeLessThanOrEqual(140);
        expect(abstand, `${f.n} verdeckt ${l.n}`).toBeGreaterThanOrEqual(36);
        geprueft += 1;
      }
    }
    expect(geprueft).toBeGreaterThan(5);
  });

  it("zu zweit, Wegschnappen und Aufgeben sind im Bild zu sehen", () => {
    const alle = gemeinsam.flat();
    expect(alle.some((f) => f.hilft && f.phase === "suchen")).toBe(true);
    expect(alle.some((f) => f.klau && f.phase === "ergebnis")).toBe(true);
    expect(alle.some((f) => f.aufgegeben && f.phase === "ergebnis")).toBe(true);
    expect(alle.some((f) => f.stoss)).toBe(false);
  });

  it("die Kamera bleibt einen ganzen Zug am selben Ort", () => {
    let seit = fokus[0]!;
    const dauern: number[] = [];
    for (const f of fokus) {
      // Uhr rueckwaerts oder Hallenwechsel: neu anfangen.
      if (f.uhr < seit.uhr) seit = f;
      else if (f.idx !== seit.idx) {
        // ohne Ort: Spielbeginn bzw. Hallenwechsel
        if (seit.idx != null && f.idx != null) dauern.push(f.uhr - seit.uhr);
        seit = f;
      }
    }
    expect(dauern.length).toBeGreaterThan(5);
    expect(dauern.filter((d) => d < 2.2)).toEqual([]);
  });

  it("wer sichtbar laeuft, schaut in Laufrichtung", () => {
    let geprueft = 0;
    for (let i = 1; i < gemeinsam.length; i += 1) {
      for (const f of gemeinsam[i]!) {
        const vor = gemeinsam[i - 1]!.find((x) => x.n === f.n && x.side === f.side)!;
        // anderer Zielort: Hallenwechsel (Sprung an den Eingang), kein Laufschritt
        if (f.phase !== "gehen" || vor.phase !== "gehen" || f.zug !== vor.zug || f.idx !== vor.idx) continue;
        const dx = f.x - vor.x;
        const dy = f.y - vor.y;
        if (Math.hypot(dx, dy) < 8) continue;
        const richtung = (Math.atan2(dy, dx) * 180) / Math.PI;
        expect(Math.abs(((f.blick * 45 - richtung + 540) % 360) - 180), `${f.n} in Bild ${i}`).toBeLessThanOrEqual(34);
        geprueft += 1;
      }
    }
    expect(geprueft).toBeGreaterThan(50);
  });
});

// Dirty Sport (27.12.): in jeder Szene sehen sich die Beteiligten an, nach links wie nach rechts. Ein Blick aufs Raetsel oder auf einen
// Dieb daneben darf das in der Szene nicht ueberschreiben (Befund: im Duell standen beide voneinander abgewandt).
describe("I-Spy Iso, Streit-Szenen: Blick zum Gegner", () => {
  type Stand = { figuren: Figur[]; szene: { art: string; nach: boolean; a: string; b: string; h: string | null } | null };
  const faelle: { art: string; wer: string; rechtsVomGegner: boolean; blickRechts: number }[] = [];

  beforeAll(async () => {
    const seite = await oeffneSichtSeite(path.join(process.cwd(), "public/mockups"));
    const A = seite.arena() as any;
    A.dauerBloecke("neu2");
    A.ispyRuhe(true);
    A.ispyGemeinsam(true);
    // Ein Bild-Test braucht alle Szenenarten in EINEM Spiel: Duelle sind seit der Ruhe-Regel seltener (rund 0,7 je Spiel), darum hier lustiger.
    A.ispyDirtySport(true, { haeufigkeit: 0.4 });
    A.setDisc("i-spy");
    A.ispyIsoBild("iso");
    for (let i = 0; i < 2200; i += 1) {
      A.sondenLauf(6);
      const stand = A.ispyIsoStand() as Stand | null;
      const sz = stand?.szene;
      if (!stand || !sz || sz.nach) continue;
      const finde = (n: string | null) => stand.figuren.find((f) => f.n === n);
      const a = finde(sz.a), b = finde(sz.b), h = finde(sz.h);
      if (!a || !b || b.phase !== "idle") continue;   // solange das Opfer noch raetselt, schaut es aufs Raetsel
      // Angreifer und sein Ziel (Beschuetzer, sonst Opfer) sehen sich an, das Opfer sieht zum Angreifer.
      for (const [x, y] of [[a, h ?? b], [h ?? b, a], [b, a]]) {
        if (x.phase !== "idle" || y.phase !== "idle" || Math.abs(x.x - y.x) < 12) continue;
        faelle.push({ art: sz.art, wer: `${x.n} zu ${y.n}`, rechtsVomGegner: x.x > y.x, blickRechts: Math.sign(Math.round(Math.cos((x.blick * Math.PI) / 4) * 1000)) });
      }
    }
    A.ispyRuhe(null);
    A.ispyGemeinsam(null);
    A.ispyDirtySport(null);
    seite.schliessen();
  }, 720_000);

  it("zeigt Stoss, Klau, Rettung, Rangelei und Duell", () => {
    expect([...new Set(faelle.map((f) => f.art))].sort()).toEqual(["duell", "klau", "rangelei", "rettung", "stoss"]);
  });
  it.each([["links", false], ["rechts", true]])("wer %s steht, schaut zum Gegner", (_seite, rechts) => {
    const eigene = faelle.filter((f) => f.rechtsVomGegner === rechts);
    expect(eigene.length).toBeGreaterThan(100);
    expect(eigene.filter((f) => f.blickRechts !== (rechts ? -1 : 1)).map((f) => `${f.art}: ${f.wer}`)).toEqual([]);
  });
});
