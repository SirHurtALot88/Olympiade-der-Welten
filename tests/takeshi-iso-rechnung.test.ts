/**
 * Wächter "Gezeigt = gebucht" für die Takeshi-Iso-Vorschau (Iso-Bau Scheibe 3c, 18.12.): `arena-engine/61-18-takeshi-iso-rechnung.js` spielt die
 * RECHNUNG (`tkPoolRennen`, 63-11) als Spuren der acht Läufer ab, statt eine feste Szene zu stellen (reine Anzeige, keine Wertung). Geprüft wird ohne
 * Motor und Browser (Module als Text geladen, wie `takeshi-iso-stationsfolge.test.ts`), für 12 Saaten und acht Standardläufer-Fixtures:
 *  (a) die gezeigten Stationsfenster sind die gerechneten (höchstens 0,05 s, Ort höchstens 0,3 m);
 *  (b) die Zielzeit je Läufer im Bild ist die gerechnete;
 *  (c) Nähe: jedes Ereignis mit Akteur und Ziel liegt innerhalb 2 m (Schubsen, Leiter 1,4 m); kein Läuferpaar unter 0,6 m außer echter Hilfe;
 *  (d) keine Überlagerung der Figuren, Tempo höchstens 7,2 m/s;
 *  (e) jeder gerechnete Treffer (Fegearm, Kanone) hat Arm bzw. Einschlag am Läufer, jedes Ausweichen liegt mindestens 1,2 m daneben;
 *  (f) jede gezeigte Ereigniszeile hat Akteur und Ziel zusammen im Kamerabild; fast alle Ereignisse werden gezeigt;
 *  (g) deterministisch je Saat; (h) alle acht kommen über die Ziellinie.
 * Ehrlich dokumentiert: über viele weitere Saaten bleibt bei etwa jeder zehnten eine kurze Berührung (unter 0,6 m, meist unter 0,4 s) übrig (`docs/design/takeshi-iso-bau-18-12.md`).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

const WURZEL = path.resolve(__dirname, "..");
const lies = (n: string) => readFileSync(path.join(WURZEL, "arena-engine", n), "utf8");
const KARTEI = lies("63-10-takeshi-karteiblatt.js");
const MECHANIK = lies("63-11-takeshi-mechanik.js");
const WELT = lies("61-15-takeshi-iso-welt.js");
const ZEIT = lies("61-16-takeshi-iso-zeitplan.js");
const RECHNUNG = lies("61-18-takeshi-iso-rechnung.js");
const NEU = lies("61-19-takeshi-iso-stationen-neu.js");
const NEU2 = lies("61-20-takeshi-iso-stationen-o05-o07.js");

const kernHash = (a: number, b: number, c: number) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

type Pers = { mut: number; geduld: number; hilfe: number; fairness: number; aggression: number };
type Eingabe = { id: string; name: string; team: string; slot: number; werte: Record<string, number>; pers: Pers };
type Ereignis = { id: string; art: string; tK: number; wer: number | null; ziel: number | null; zeigen: boolean };
type Plan = {
  quelle: string;
  saat: number;
  spuren: { K: { t: number; gx: number; gy: number }[] }[];
  ereignisse: Ereignis[];
  szene: { kanone: { schuesse: unknown[] } };
  L: number;
  tReiss: number;
  rechnung: { fehler: unknown[]; zielzeiten: number[]; ziel: number[]; plaetze: number[]; nichtGezeigt: unknown[] };
};
type Pruef = {
  fenster: { dVon: number; dBis: number; ortVon: number; ortBis: number }[];
  naehe: { ok: boolean }[];
  treffer: { ok: boolean }[];
  regie: { zeigen: boolean; imBild: boolean }[];
};
const m = new Function(
  "kernHash",
  `${KARTEI}\n${MECHANIK}\n${WELT}\n${ZEIT}\n${RECHNUNG}\n${NEU}\n${NEU2}\nreturn { tkPoolZufall, tkiRechnungPlanBauen, tkrPlanPruefen, tkiPlanPruefen, tkiKursWaehlen, TKI_KURS };`,
)(kernHash) as {
  tkPoolZufall: (s: number) => () => number;
  tkiRechnungPlanBauen: (o: { saat: number; laeufer: Eingabe[]; kurs?: string }) => Plan;
  tkrPlanPruefen: (p: Plan) => Pruef;
  tkiPlanPruefen: (p: Plan, s: number) => { kontakte: unknown[]; tempo: unknown[] };
  tkiKursWaehlen: (n: string) => void;
  TKI_KURS: { zielLinie: number };
};

const WERTE = ["will", "determination", "charisma", "intelligence", "awareness", "torment", "stamina", "dexterity", "health", "speed"];
const ARTEN: Pers[] = [
  { mut: 0.925, geduld: 0.18, hilfe: 0.16, fairness: 0.3, aggression: 0.82 },
  { mut: 0.35, geduld: 0.75, hilfe: 0.19, fairness: 0.55, aggression: 0.35 },
  { mut: 0.45, geduld: 0.42, hilfe: 0.575, fairness: 0.75, aggression: 0.3 },
  { mut: 0.55, geduld: 0.48, hilfe: 0.395, fairness: 0.6, aggression: 0.52 },
  { mut: 0.5, geduld: 0.5, hilfe: 0.82, fairness: 0.7, aggression: 0.32 },
  { mut: 0.6, geduld: 0.57, hilfe: 0.28, fairness: 0.4, aggression: 0.58 },
];
/** Die acht Standardläufer der Vorschau (zwei Teams zu vier = eine Welle); Werte und Wesen aus der Saat. */
function kader(saat: number): Eingabe[] {
  const z = m.tkPoolZufall(saat * 977 + 13);
  const a: Eingabe[] = [];
  for (let i = 0; i < 8; i++) {
    const werte: Record<string, number> = {};
    for (const k of WERTE) werte[k] = Math.round(2 + z() * 92);
    a.push({ id: "L" + i, name: "L" + i, team: "T" + (i >> 1), slot: (i & 1) + 1, werte, pers: ARTEN[Math.floor(z() * ARTEN.length)] });
  }
  return a;
}
const SAATEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
type PlanZeile = { saat: number; plan: Plan };
// Beide Kurse: kurz (O01 bis O04, Scheibe 3c) und lang (dazu O09 Dornenhecke, O08 Leuchtpfad, O11 Band, Scheibe 4; O07, O06, O05, Scheibe 5)
const KURSE = ["kurz", "lang"] as const;
const planeJeKurs: Record<string, PlanZeile[]> = {};
const STATIONEN: Record<string, number> = { kurz: 4, lang: 10 };
for (const kurs of KURSE) planeJeKurs[kurs] = SAATEN.map((s) => ({ saat: s, plan: m.tkiRechnungPlanBauen({ saat: s, laeufer: kader(s), kurs }) }));

describe.each(KURSE)("Takeshi Iso-Rechnung (%s): gezeigt = gebucht", (kurs) => {
  const plaene = planeJeKurs[kurs];
  beforeAll(() => m.tkiKursWaehlen(kurs)); // Prüfungen lesen die Welt des gerade gewählten Kurses
  it("quelle ist die Rechnung, der Bau meldet keinen Fehler", () => {
    for (const { saat, plan } of plaene) {
      expect(plan.quelle, "saat " + saat).toBe("rechnung");
      expect(plan.rechnung.fehler, "saat " + saat).toEqual([]);
      expect(plan.szene.kanone.schuesse.length, "saat " + saat).toBeGreaterThan(0);
    }
  });

  it("(a) gezeigte Stationsfenster = gerechnete (höchstens 0,05 s, Ort höchstens 0,3 m)", () => {
    for (const { saat, plan } of plaene) {
      const f = m.tkrPlanPruefen(plan).fenster;
      expect(f.length, "saat " + saat).toBe(8 * STATIONEN[kurs]);
      for (const q of f) {
        expect(q.dVon, "saat " + saat).toBeLessThanOrEqual(0.05);
        expect(q.dBis, "saat " + saat).toBeLessThanOrEqual(0.05);
        expect(q.ortVon, "saat " + saat).toBeLessThanOrEqual(0.3);
        expect(q.ortBis, "saat " + saat).toBeLessThanOrEqual(0.3);
      }
    }
  });

  it("(b) Zielzeit je Läufer im Bild = gerechnete Zielzeit", () => {
    for (const { saat, plan } of plaene) {
      plan.rechnung.zielzeiten.forEach((z, i) => expect(Math.abs(plan.rechnung.ziel[i] - z), "saat " + saat + " Läufer " + i).toBeLessThanOrEqual(0.05));
      expect(plan.rechnung.plaetze.slice().sort((a, b) => a - b), "saat " + saat).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    }
  });

  it("(c) Nähe: Akteur und Ziel nah beieinander, kein Paar unter 0,6 m außer echter Hilfe", () => {
    for (const { saat, plan } of plaene) {
      const q = m.tkrPlanPruefen(plan);
      expect(q.naehe.filter((x) => !x.ok), "saat " + saat).toEqual([]);
      expect(m.tkiPlanPruefen(plan, 0.05).kontakte, "saat " + saat).toEqual([]);
    }
  });

  it("(d) Tempo höchstens 7,2 m/s", () => {
    for (const { saat, plan } of plaene) expect(m.tkiPlanPruefen(plan, 0.05).tempo, "saat " + saat).toEqual([]);
  });

  it("(e) gerechnete Treffer liegen am Läufer, Ausweichen daneben", () => {
    let treffer = 0;
    for (const { saat, plan } of plaene) {
      const t = m.tkrPlanPruefen(plan).treffer;
      treffer += t.length;
      expect(t.filter((x) => !x.ok), "saat " + saat).toEqual([]);
    }
    expect(treffer).toBeGreaterThan(0);
  });

  it("(f) jede gezeigte Ereigniszeile hat Akteur und Ziel zusammen im Kamerabild; fast alle Ereignisse werden gezeigt", () => {
    let alle = 0;
    let gezeigt = 0;
    for (const { saat, plan } of plaene) {
      const r = m.tkrPlanPruefen(plan).regie;
      expect(r.filter((x) => x.zeigen && !x.imBild), "saat " + saat).toEqual([]);
      alle += r.length;
      gezeigt += r.filter((x) => x.zeigen).length;
    }
    expect(gezeigt / alle).toBeGreaterThanOrEqual(0.95);
  });

  it("(g) deterministisch je Saat, andere Saat gibt anderen Verlauf", () => {
    for (const s of [3, 8]) {
      const b = m.tkiRechnungPlanBauen({ saat: s, laeufer: kader(s), kurs });
      expect(JSON.stringify(b.spuren)).toBe(JSON.stringify(plaene.find((p) => p.saat === s)!.plan.spuren));
      expect(b.rechnung.zielzeiten).toEqual(plaene.find((p) => p.saat === s)!.plan.rechnung.zielzeiten);
    }
    expect(JSON.stringify(plaene[0].plan.rechnung.zielzeiten)).not.toBe(JSON.stringify(plaene[1].plan.rechnung.zielzeiten));
  });

  it("(h) alle acht Läufer kommen über die Ziellinie, die Schleife ist so lang wie die Welle", () => {
    for (const { saat, plan } of plaene) {
      expect(plan.spuren.length).toBe(8);
      for (const sp of plan.spuren) expect(sp.K[sp.K.length - 1].gx, "saat " + saat).toBeGreaterThan(m.TKI_KURS.zielLinie);
      const letzte = Math.max(...plan.spuren.map((sp) => sp.K[sp.K.length - 1].t));
      expect(plan.L, "saat " + saat).toBeGreaterThanOrEqual(letzte);
      expect(plan.L, "saat " + saat).toBeLessThanOrEqual(letzte + 3);
    }
  });
});

describe("Takeshi Iso-Rechnung: reine Anzeige", () => {
  it("eingeklammert und ohne rr() oder Math.random", () => {
    expect(RECHNUNG).toContain("// <hash-aus>");
    expect(RECHNUNG).toContain("// </hash-aus>");
    const code = RECHNUNG.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");
    expect(code).not.toMatch(/\brr\(/);
    expect(code).not.toMatch(/Math\.random/);
  });
});
