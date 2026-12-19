import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// TDM B4 (15.12.): Beziehungen im Kampf-Motor. Nachlese (Support-Feld im Boxscore ausgenommen, 16.12.) (`begegnungen`) mit Abstand, nichts bewegt sich ohne Daten, mit Daten wird der Rivale oefter angegriffen und der Freund eher gedeckt.
describe("TDM: Beziehungen im Node-Motor", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  it("die Nachlese aendert Seiten und Boxscore nicht und meldet nur echte Naehe (hoechstens 2 m), je Paar und Art einmal", async () => {
    const aus = await seite.evaluate(() => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      let gleich = 0, n = 0, max = 0;
      const arten: Record<string, number> = {};
      let doppelt = 0;
      for (let s = 0; s < 6; s += 1) {
        const mit = A.spieleTdmGefechtMitBeziehungen("tdm", 100 + s * 17);
        const ohne = A.spieleTdmGefecht("tdm", 100 + s * 17);
        n += 1;
        if (JSON.stringify(mit.seiten) === JSON.stringify(ohne.seiten) && JSON.stringify(mit.boxscore.map(({ support: _s, ...rest }: any) => rest)) === JSON.stringify(ohne.boxscore)) gleich += 1;
        const gesehen = new Set<string>();
        for (const b of mit.begegnungen ?? []) {
          arten[b.art] = (arten[b.art] ?? 0) + 1;
          max = Math.max(max, b.abstandM);
          const k = `${b.art}|${b.a}|${b.b}`;
          if (gesehen.has(k)) doppelt += 1;
          gesehen.add(k);
        }
      }
      return { gleich, n, max, arten, doppelt };
    });
    expect(aus.gleich).toBe(aus.n);
    expect(aus.max).toBeLessThanOrEqual(2.0);
    expect(aus.doppelt).toBe(0);
    expect(Object.keys(aus.arten).length).toBeGreaterThanOrEqual(2);
    for (const art of Object.keys(aus.arten)) expect(["ausgeschaltet", "hilfe", "rettung"]).toContain(art);
  }, 120_000);

  it("ohne Beziehungsdaten (leeres Feld oder gar keins) rechnet der Motor Zeichen fuer Zeichen gleich", async () => {
    const aus = await seite.evaluate((fam: any[]) => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      let gleich = 0;
      for (let n = 0; n < 3; n += 1) {
        const f = fam[n % fam.length];
        const heim = f.heim.slice(0, 6), gast = f.gast.slice(0, 6);
        const a = A.tdmGefecht([heim, gast], 7 + n, 6);
        const b = A.tdmGefecht([heim.map((p: any) => ({ ...p, beziehungen: {} })), gast.map((p: any) => ({ ...p, beziehungen: {} }))], 7 + n, 6);
        if (JSON.stringify(a.gefecht.takte) === JSON.stringify(b.gefecht.takte)) gleich += 1;
      }
      return gleich;
    }, familie);
    expect(aus).toBe(3);
  }, 120_000);

  it("mit Daten: der Rivale wird oefter angegriffen, der Freund eher abgefangen; die Ausschaltungen bleiben im Rahmen", async () => {
    const aus = await seite.evaluate((fam: any[]) => {
      const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
      A.tdmKnaeuel("alt");   // P8f: dieser Test misst die Beziehungen (Stand von P8e), nicht den Gedraenge-Abzug; die Zaehlwerte sind klein
      const lauf = (mitDaten: boolean) => {
        const z = { rivale: 0, andere: 0, freundAbfang: 0, abfang: 0, ko: 0 };
        for (let n = 0; n < 8; n += 1) {
          const f = fam[n % fam.length];
          const heim = f.heim.slice(0, 6).map((p: any) => ({ ...p })), gast = f.gast.slice(0, 6).map((p: any) => ({ ...p }));
          if (mitDaten) {
            heim.forEach((p: any, i: number) => { p.beziehungen = { [gast[i].n]: -1 }; });
            gast.forEach((p: any, i: number) => { p.beziehungen = { [heim[i].n]: -1 }; });
            heim[0].beziehungen[heim[1].n] = 1; heim[1].beziehungen[heim[0].n] = 1;
          }
          const g = A.tdmGefecht([heim, gast], [1, 7, 22, 42, 99, 2024, 5, 11][n] + n, 6);
          z.ko += g.teams.reduce((s: number, t: any) => s + t.punkte, 0);
          for (const tk of g.gefecht.takte) for (const e of tk.ereignisse) {
            if ((e.typ === "treffer" || e.typ === "schwachstelle") && e.wer != null) { if (e.ziel === e.wer + 6 || e.wer === e.ziel + 6) z.rivale += 1; else z.andere += 1; }
            if (e.typ === "abfang") { z.abfang += 1; if ((e.wer === 0 && e.ziel === 1) || (e.wer === 1 && e.ziel === 0)) z.freundAbfang += 1; }
          }
        }
        return z;
      };
      try { return { ohne: lauf(false), mit: lauf(true) }; } finally { A.tdmKnaeuel(null); }
    }, familie);
    const anteil = (z: { rivale: number; andere: number }) => z.rivale / (z.rivale + z.andere);
    expect(anteil(aus.mit)).toBeGreaterThan(anteil(aus.ohne));
    expect(aus.mit.freundAbfang).toBeGreaterThan(aus.ohne.freundAbfang);
    // die Beziehung schiebt nur Neigungen: der Gesamtschlag bleibt ungefaehr gleich
    expect(Math.abs(aus.mit.ko - aus.ohne.ko) / aus.ohne.ko).toBeLessThan(0.15);
  }, 240_000);
});
