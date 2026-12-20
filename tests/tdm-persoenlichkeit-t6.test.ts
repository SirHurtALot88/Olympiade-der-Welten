import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * TDM T6 (20.12., Sichtung Runde 3): PERSOENLICHKEITSWORTE AUF DER PLAKETTE und FADEN ZUM GESCHUETZTEN. Reine Anzeige (82-02, 82-05).
 *  - Das Persoenlichkeitswort (`pers`) ist eine Aktion (Plakette, 16 px, nach allen anderen Aktionswoertern), die Kurzwoerter (Weicht aus, Neues Ziel, Rueckzug) werden 13 px kraeftig.
 *  - Beschuetzer-Aktion (Abfangen, Heilen durch Beschuetzer/Bollwerk): goldener Faden vom Beschuetzer zum Geschuetzten, nur bei echter Naehe.
 */
type Antwort = { txt: string; k: "aktion" | "status" | "zahl"; p: number; weg: boolean; h: number };
type Eintrag = { x: number; fy: number; txt: string; crit?: boolean; status?: boolean; pers?: boolean };
type Arena = { tdmTextblasenProbe: (l: Eintrag[], h?: unknown[]) => Antwort[] };

let A: Arena;
beforeAll(async () => {
  const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  A = kontext.fenster.__arena as Arena;
});

describe("TDM T6: Persoenlichkeitsworte und Schutz-Faden", () => {
  it("Persoenlichkeitswort ist eine Aktion auf der Plakette (16 px), die Kurzwoerter bleiben Status (13 px)", () => {
    const r = A.tdmTextblasenProbe([
      { x: 300, fy: 300, txt: "Beschützer: wirft sich dazwischen", status: true, pers: true },
      { x: 700, fy: 300, txt: "Weicht aus", status: true },
      { x: 1000, fy: 300, txt: "Neues Ziel: Lys", status: true },
    ]);
    const pers = r.find((x) => x.txt.startsWith("Beschützer"))!;
    expect(pers.k).toBe("aktion");
    expect(pers.p).toBe(4);
    expect(pers.h).toBe(16);
    expect(pers.weg).toBe(false);
    for (const t of ["Weicht aus", "Neues Ziel: Lys"]) {
      const x = r.find((y) => y.txt === t)!;
      expect(x.k).toBe("status");
      expect(x.h).toBe(13);
    }
  });

  it("Persoenlichkeitswort steht neben einem Aktionswort an derselben Figur, ohne es zu verdraengen", () => {
    const r = A.tdmTextblasenProbe([
      { x: 600, fy: 420, txt: "Abgefangen!", crit: true },
      { x: 600, fy: 420, txt: "Bollwerk: hält stand", status: true, pers: true },
    ]);
    expect(r.every((x) => !x.weg)).toBe(true);
  });

  it("Beschuetzer-Aktion: Faden zum Geschuetzten bei Abfangen und bei Heilen durch Beschuetzer/Bollwerk (nur nah)", () => {
    const q = readFileSync(path.join(process.cwd(), "arena-engine", "82-02-tdm-best-of-3-verdrahtung.js"), "utf8");
    expect(q).toMatch(/function tdmSchutzFaden\(a,b\)\{[\s\S]*?kzwDist\(A,B\)>88\)return;/);
    expect(q).toMatch(/tdmPersWort\(D,"abfang"\);\s*tdmSchutzFaden\(e\.wer,e\.ziel\);/);
    expect(q).toMatch(/pw==="beschuetzer"\|\|pw==="bollwerk"\)tdmSchutzFaden\(e\.wer,e\.ziel\)/);
    expect(q).toMatch(/txt:w,life:1\.8,status:true,pers:true/);
  });

  it("Einblender-Tafeln sind Hindernisse (Texte stehen nie darunter) und die KO-Tafel nennt den Satz nur einmal", () => {
    const q82_5 = readFileSync(path.join(process.cwd(), "arena-engine", "82-05-tdm-schiri.js"), "utf8");
    expect(q82_5).toMatch(/const TDM_TB_TAFELN=\["hudEinblender","bbugcallout","bbug","lsBand"\]/);
    expect(q82_5).toMatch(/for\(const r of tdmTbTafelHind\(\)\)hind\.push\(r\)/);
    const q82_2 = readFileSync(path.join(process.cwd(), "arena-engine", "82-02-tdm-best-of-3-verdrahtung.js"), "utf8");
    expect(q82_2).toMatch(/const caption=rueckSek===undefined\?waehleCaption\(CAPTION_KO,tg\.n\):undefined;/);
    // ein gesetztes Hindernis (Tafel) haelt die Plakette fern
    const tafel = { x0: 600, x1: 1000, y0: 60, y1: 200 };
    const r = A.tdmTextblasenProbe([{ x: 800, fy: 150, txt: "Abgefangen!", crit: true }], [tafel]) as unknown as Array<{ weg: boolean; x: number; fy: number | null; hb: number; h: number }>;
    const t = r[0]!;
    if (!t.weg) expect(t.fy! - t.h * 0.85 > tafel.y1 || t.fy! + t.h * 0.25 < tafel.y0 || t.x + t.hb < tafel.x0 || t.x - t.hb > tafel.x1).toBe(true);
  });

  it("Schutz-Faden (T6b, 20.12.): breites Band mit Perlen, Pfeil, Schild und Ringen; Rückweg tdmSchutzFadenModus(\"alt\") zeichnet dünn wie bisher", () => {
    const q = readFileSync(path.join(process.cwd(), "arena-engine", "82-02-tdm-best-of-3-verdrahtung.js"), "utf8");
    expect(q).toMatch(/function tdmSchutzFadenZeichnen\(f,p0,p1,ms,aus,kr\)/);
    expect(q).toMatch(/if\(f\.schutz&&sf\)\{ tdmSchutzFadenZeichnen\(f,p0,p1,ms,aus,kr\); continue; \}/);
    expect(q).toMatch(/const tdmSchutzFadenNeu=\(\)=>TDM_SCHUTZ_FADEN_EXPLIZIT!=="alt";/);
    expect(q).toMatch(/dauer=tdmSchutzFadenNeu\(\)\?2000:1600/);
    const arena = A as unknown as { tdmSchutzFadenModus: (v?: string) => string | null; tdmSchutzAbstaende: () => number[] };
    expect(arena.tdmSchutzFadenModus("alt")).toBeNull();
    expect(arena.tdmSchutzFadenModus(undefined)).toBe("alt");
    expect(Array.isArray(arena.tdmSchutzAbstaende())).toBe(true);
  });
});
