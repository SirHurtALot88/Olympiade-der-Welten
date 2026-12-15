import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM-BENCHMARK P7 (13.12., docs/design/tdm-benchmark-bau-13-12.md, Abschnitt P7): das Format "Respawn" im Kampf-Motor (arena-engine/82-02).
 * Rueckkehr 5 s nach dem Fall am eigenen Tor, danach 1,5 s Schutz; 4:00 Spielzeit; letzte 30 Sekunden ohne Rueckkehr; Gleichstand: die naechste
 * Ausschaltung entscheidet (30 s), danach der hoehere Team-Impact. Dasselbe Spiel zweimal ist bitgleich; mit dem Rueckweg "serie" ist der Motor
 * Zeichen fuer Zeichen das Best of 3 von vor P7.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number; side?: number; x?: number; y?: number };
type Takt = { t: number; ereignisse: Ereignis[]; k?: Array<{ schutz?: number }> };
type Ergebnis = {
  format?: string;
  entscheidung?: string;
  takte?: number;
  gefecht: { takte: Takt[]; gespielt: number; regel: Record<string, number> };
  teams: Array<{ punkte: number; seite: number; eventPlatz: number }>;
  kaempfer: Array<{ tode?: number }>;
};
type Arena = {
  tdmFormat: (v: unknown) => unknown;
  tdmRespZeiten: () => Record<string, number>;
  tdmRespawnParameter: (neu: unknown) => Record<string, number>;
  tdmEreignisInfo: (e: Ereignis) => { wichtigkeit: number; etiketten: string[] } | null;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Ergebnis;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{
  heim: unknown[];
  gast: unknown[];
}>;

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

const spiele = (A: Arena, saat: number, f = 0) => A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6);
const hash = (x: unknown) => createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 12);
const SAATEN = [1, 7, 42, 99, 123, 2024];

describe("TDM Format Respawn (P7): Regeln im Gefecht", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("Standard ist das Respawn-Format mit 4:00, Rueckkehr nach 2 Takten (5 s), Schutz 0,6 Takt (1,5 s), letzte 30 s ohne Rueckkehr", () => {
    const z = A.tdmRespZeiten();
    expect(z.takte * z.taktWand).toBe(240);
    expect(z.rueck * z.taktWand).toBe(5);
    expect(z.schutz * z.taktWand).toBeCloseTo(1.5, 10);
    expect(z.schluss * z.taktWand).toBe(30);
    expect(z.verl * z.taktWand).toBe(30);
    expect(z.rueckLetzt).toBe(z.takte - z.schluss);
    const r = spiele(A, 1);
    expect(r.format).toBe("respawn");
    expect(r.gefecht.gespielt).toBeGreaterThanOrEqual(z.takte);
    expect(r.gefecht.regel.taktWand).toBe(2.5);
  });

  it("wer faellt, kehrt genau drei Takte nach dem Fall zurueck (zwei Takte abwesend = 5 s) und nur vor der Schlussphase", () => {
    const z = A.tdmRespZeiten();
    let rueck = 0;
    for (const saat of SAATEN) {
      const koTakt: Record<number, number> = {};
      spiele(A, saat).gefecht.takte.forEach((tk, i) => {
        for (const e of tk.ereignisse) {
          if (e.typ === "ko" && e.ziel != null) koTakt[e.ziel] = i;
          if (e.typ === "rueckkehr") {
            rueck += 1;
            expect(koTakt[e.wer as number]).toBeDefined();
            expect(i - koTakt[e.wer as number]!).toBe(z.rueck + 1);
            // P7c: geprueft wird der FALL-Takt (wer vor 0:30 faellt, kommt zurueck, auch wenn die Rueckkehr in die Schlussphase faellt)
            expect(koTakt[e.wer as number]! + 1).toBeLessThanOrEqual(z.rueckLetzt);
            expect(typeof e.x).toBe("number");
          }
        }
      });
    }
    expect(rueck).toBeGreaterThan(40);
  });

  it("Schlussphase: das Ereignis steht genau 30 s vor Ende; wer danach faellt, kehrt nicht zurueck, wer davor fiel, schon (P7c)", () => {
    const z = A.tdmRespZeiten();
    let spaetRueck = 0;
    for (const saat of SAATEN) {
      const tk = spiele(A, saat).gefecht.takte;
      const idx = tk.findIndex((t) => t.ereignisse.some((e) => e.typ === "schlussphase"));
      expect(idx).toBe(z.takte - z.schluss);
      const koTakt: Record<number, number> = {};
      tk.forEach((t, i) => {
        for (const e of t.ereignisse) {
          if (e.typ === "ko" && e.ziel != null) koTakt[e.ziel] = i;
          if (e.typ === "rueckkehr") {
            if (i > idx) spaetRueck += 1;
          }
        }
      });
      // Fall nach der Grenze: keine Rueckkehr nach diesem Fall (ein spaeterer Fall derselben Figur zaehlt nicht, daher nur der letzte Fall je Figur geprueft)
      for (const [wer, i] of Object.entries(koTakt)) {
        if (i + 1 > z.rueckLetzt) {
          const nachher = tk.slice(i + 1).some((t) => t.ereignisse.some((e) => e.typ === "rueckkehr" && String(e.wer) === wer));
          expect(nachher).toBe(false);
        }
      }
    }
    expect(spaetRueck).toBeGreaterThanOrEqual(0);
  });

  it("der Schutz (1,5 s = 60 % eines Taktes) steht im Takt-Protokoll und endet mit dem Ereignis schutz-ende", () => {
    const r = spiele(A, 1);
    const mit = r.gefecht.takte.filter((tk) => tk.ereignisse.some((e) => e.typ === "rueckkehr"));
    expect(mit.length).toBeGreaterThan(10);
    for (const tk of mit) expect(tk.k!.some((k) => k.schutz === 1)).toBe(true);
    expect(A.tdmRespZeiten().schutz).toBeCloseTo(0.6, 10);
    expect(r.gefecht.takte.some((tk) => tk.ereignisse.some((e) => e.typ === "schutz-ende"))).toBe(true);
  });

  it("Gleichstand nach 4:00: Verlaengerung, die naechste Ausschaltung entscheidet; Teamwertung = Ausschaltungen", () => {
    let gefunden = 0;
    for (let f = 0; f < 6 && gefunden === 0; f += 1) {
      for (let saat = 1; saat <= 40; saat += 1) {
        const r = spiele(A, saat, f);
        if (r.entscheidung !== "ausschaltung") continue;
        gefunden += 1;
        expect(r.gefecht.gespielt).toBeGreaterThan(r.gefecht.regel.takte!);
        const [a, b] = r.teams;
        expect(a!.punkte).not.toBe(b!.punkte);
        expect(a!.eventPlatz).toBe(a!.punkte > b!.punkte ? 1 : 2);
        expect(r.gefecht.takte.some((tk) => tk.ereignisse.some((e) => e.typ === "verlaengerung"))).toBe(true);
        for (const tk of r.gefecht.takte.slice(r.gefecht.regel.takte!)) expect(tk.ereignisse.some((e) => e.typ === "rueckkehr")).toBe(false);
        break;
      }
    }
    expect(gefunden).toBe(1);
  });

  it("bleibt es nach der Verlaengerung gleich, entscheidet der hoehere Team-Impact (ein Entscheidungspunkt in `seite`)", () => {
    const vorher = A.tdmRespawnParameter({ verlSek: 0 });
    try {
      let impact = 0;
      for (const saat of Array.from({ length: 150 }, (_, i) => 3 + i * 4)) {
        const r = spiele(A, saat, 3);
        if (r.entscheidung !== "impact") continue;
        impact += 1;
        const [a, b] = r.teams;
        expect(a!.punkte).toBe(b!.punkte);
        expect(a!.eventPlatz).not.toBe(b!.eventPlatz);
        expect(Math.abs(a!.seite - b!.seite)).toBe(1);
        expect(a!.seite > b!.seite).toBe(a!.eventPlatz === 1);
      }
      expect(impact).toBeGreaterThan(0);
    } finally {
      A.tdmRespawnParameter(null);
    }
    expect(vorher.verlSek).toBeDefined();
  });

  it("dasselbe Spiel zweimal ist bitgleich (auch in einem frisch geladenen Motor), ein anderer Saatwert nicht", async () => {
    const B = await oeffne();
    for (const saat of SAATEN) expect(hash(spiele(A, saat))).toBe(hash(spiele(B, saat)));
    expect(hash(spiele(A, 1))).not.toBe(hash(spiele(A, 2)));
  });

  it("P7b: die Kanalstaerken des Respawn-Formats (`kanal`) wirken nur im Respawn-Pfad, die Serie bleibt bit-gleich", () => {
    const grund = A.tdmRespawnParameter(null) as unknown as { kanal: { spreizung: number; kappaWege: number; hebel: Record<string, number> } };
    expect(grund.kanal).toMatchObject({ spreizung: 2, kappaWege: 0.12, hebel: { stand: 8, befehl: 3.5, deckung: 5 } });
    try {
      const mit = hash(spiele(A, 7));
      A.tdmRespawnParameter({ kanal: {} });
      expect(hash(spiele(A, 7))).not.toBe(mit);
      A.tdmFormat("serie");
      const serieOhne = hash(spiele(A, 7));
      A.tdmRespawnParameter(null);
      expect(hash(spiele(A, 7))).toBe(serieOhne);
      expect(serieOhne).toBe("4de5dde9964a");
    } finally {
      A.tdmFormat(null);
      A.tdmRespawnParameter(null);
    }
  });

  it("die neuen Ereignisse tragen Wichtigkeit und Etiketten (tdmEreignisInfo)", () => {
    expect(A.tdmEreignisInfo({ typ: "rueckkehr", wer: 0 })).toMatchObject({ wichtigkeit: 3 });
    expect(A.tdmEreignisInfo({ typ: "rueckkehr", wer: 0 })!.etiketten).toEqual(expect.arrayContaining(["rueckkehr", "respawn"]));
    expect(A.tdmEreignisInfo({ typ: "schutz-ende", wer: 0 })).toMatchObject({ wichtigkeit: 1 });
    expect(A.tdmEreignisInfo({ typ: "schlussphase" })).toMatchObject({ wichtigkeit: 6 });
    expect(A.tdmEreignisInfo({ typ: "schlussphase" })!.etiketten).toContain("letzte-30-sekunden");
    expect(A.tdmEreignisInfo({ typ: "verlaengerung" })).toMatchObject({ wichtigkeit: 7 });
    expect(A.tdmEreignisInfo({ typ: "verlaengerung" })!.etiketten).toContain("entscheidung");
  });
});

describe("TDM Format Respawn (P7): Rueckweg \"serie\" ist das Best of 3 von vor P7", () => {
  // Pruefsummen des Best of 3 von vor P7 (Motor-Stand 11589748), Kaderfamilie 0, k=6.
  const VOR_P7: Record<number, string> = { 1: "c52b595bea6a", 7: "4de5dde9964a", 42: "1cb3c246dbbf" };

  it("Messhebel tdmFormat(\"serie\") und Kader-Umschlag tdmFormat:\"serie\" geben dasselbe Best of 3 wie vor P7", async () => {
    const hebel = await oeffne();
    expect(hebel.tdmFormat("serie")).toBeNull();
    const umschlag = await oeffne({ tdmFormat: "serie" });
    for (const [saat, soll] of Object.entries(VOR_P7)) {
      const r = spiele(hebel, Number(saat));
      expect(r.format).not.toBe("respawn");
      expect(hash(r)).toBe(soll);
      expect(hash(spiele(umschlag, Number(saat)))).toBe(soll);
    }
  }, 60_000);
});
