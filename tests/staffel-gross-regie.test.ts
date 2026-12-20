import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// DIE GROSSE STAFFEL, SCHEIBE 3 (18.12.): Regie-Kamera (arena-engine/84-05, ueber die Kern-Regie 61-10), Kommentar- und HUD-Daten. Reine Funktionen im Node-Motor,
// kein Chromium. Gemessen wird ueber ein ganzes Rennen (16 Teams, k=6, Saat 11): der Gefilmte steht in mindestens 95 % der Messbilder (alle 0,05 s) im sichtbaren Bild
// (links der Rangturm, wie lib/battle/feld-kamera-waechter.ts), die Schnitte flackern nicht (mindestens 3 s zwischen harten Schnitten, jede Einstellung mindestens 2 s).
type Messung = {
  mess: number; drin: number; alle: { n: number; f: number }; schnitte: Array<{ t: number; name: string }>; ansagen: number; dauer: number;
  kaputt: { mess: number; drin: number }; proEin: Record<string, { n: number; ok: number }>;
};

function teamsN(n: number): unknown[][] {
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"));
  const m = new Map<string, unknown[]>();
  for (const v of familie.varianten) { if (!m.has(v.heimName)) m.set(v.heimName, v.heim); if (!m.has(v.gastName)) m.set(v.gastName, v.gast); }
  const basis = [...m.values()] as Array<Array<Record<string, unknown>>>;
  const aus: unknown[][] = [];
  for (let i = 0; i < n; i++) {
    const b = basis[i % basis.length]!;
    const suf = i >= basis.length ? " " + "I".repeat(Math.floor(i / basis.length)) : "";
    aus.push(b.map((p) => ({ ...p, n: `${p.n}${suf}`, id: `${p.id}${suf}` })));
  }
  return aus;
}

describe("Grosse Staffel, Regie (Scheibe 3)", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  const T = teamsN(20);
  beforeAll(async () => { seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups")); }, 120_000);
  afterAll(() => seite?.schliessen?.());

  const messen = (k: number, saat: number, n = 16) =>
    seite.evaluate(([teams, k2, saat2]: [unknown[][], number, number]) => {
      type A = { regie: Record<string, (...a: never[]) => unknown>; lauf: (t: unknown[][], s: number, o: unknown) => unknown; kommentarEreignisse: () => unknown; hudDaten: () => unknown };
      const H = (window as unknown as { __arena: { staffelGross: A } }).__arena.staffelGross as never as {
        regie: { neu: (a: unknown) => any; ansicht: (w: number, h: number) => unknown; schritt: (r: unknown, s: unknown, dt: number) => unknown; projektion: (r: unknown, s: unknown, id: number) => any; imBild: (r: unknown, p: unknown) => boolean };
        lauf: (t: unknown[][], s: number, o: unknown) => unknown;
      };
      const R = H.regie, rg = R.neu(R.ansicht(1920, 1080)), kaputt = R.neu(R.ansicht(1920, 1080));
      let tick = 0, mess = 0, drin = 0, nextM = 0, km = 0, kd = 0;
      const alle = { n: 0, f: 0 }, proEin: Record<string, { n: number; ok: number }> = {};
      const erg = H.lauf(teams.map((t) => t.slice(0, k2)), saat2, { k: k2, formSaat: saat2, beiSchritt: (S: { t: number }) => {
        if (++tick % 2) return;
        R.schritt(rg, S, 1 / 30);
        if (S.t < nextM) return;
        nextM = S.t + 0.05;
        const info = rg.info; if (info.frei) return;
        const ok = R.imBild(rg, R.projektion(rg, S, info.fokus));
        mess++; if (ok) drin++;
        const e = info.einstellung; proEin[e] = proEin[e] || { n: 0, ok: 0 }; proEin[e].n++; if (ok) proEin[e].ok++;
        const ids: number[] = rg.anzeigeFiguren || [];
        if (ids.length > 1) { let n = 0; for (const id of ids) { const q = R.projektion(rg, S, id); if (q && R.imBild(rg, q)) n++; } alle.n++; alle.f += n / ids.length; }
        // Selbsttest: dieselbe Messung mit einer Kamera, die nie bewegt wird (Bild bleibt am Start), muss durchfallen
        const p = R.projektion(kaputt, S, info.fokus); km++; if (R.imBild(kaputt, p)) kd++;
      } }) as { dauerGesamt: number };
      return { mess, drin, alle, schnitte: rg.schnitte, ansagen: rg.ansagen.length, dauer: erg.dauerGesamt, kaputt: { mess: km, drin: kd }, proEin };
    }, [T.slice(0, n), k, saat] as never) as Promise<Messung>;

  it("der Gefilmte steht in mindestens 95 % der Messbilder im Bild, Schnitte flackern nicht (Saat 11, k=6)", async () => {
    const r = await messen(6, 11);
    expect(r.mess).toBeGreaterThan(4000);
    expect(r.drin / r.mess).toBeGreaterThanOrEqual(0.95);
    // Selbsttest: eine stehende Kamera haelt den Test nicht
    expect(r.kaputt.drin / r.kaputt.mess).toBeLessThan(0.5);
    // Schnitte: mindestens 3 s Abstand, nicht zu wenige und nicht zu viele (je Minute)
    const ts = r.schnitte.map((s) => s.t);
    for (let i = 1; i < ts.length; i++) expect(ts[i]! - ts[i - 1]!).toBeGreaterThanOrEqual(3 - 0.05);
    const jeMinute = r.schnitte.length / (r.dauer / 60);
    expect(jeMinute).toBeGreaterThan(2);
    expect(jeMinute).toBeLessThan(15);
    expect(r.ansagen).toBeGreaterThanOrEqual(r.schnitte.length);
    // mehrere Einstellungen kommen vor, mehrfigurige zeigen mindestens 80 % ihrer Figuren
    expect(Object.keys(r.proEin).length).toBeGreaterThanOrEqual(3);
    expect(r.alle.n).toBeGreaterThan(100);
    expect(r.alle.f / r.alle.n).toBeGreaterThanOrEqual(0.8);
    // Mindestdauer: zwei aufeinanderfolgende Schnitte liegen nie unter 2 s auseinander (die Kern-Regel 3 s gilt strenger)
  }, 300_000);

  it("N=20: der Gefilmte steht in mindestens 95 % der Messbilder im Bild, Schnitte flackern nicht (Saat 11, k=6)", async () => {
    const r = await messen(6, 11, 20);
    expect(r.mess).toBeGreaterThan(4000);
    expect(r.drin / r.mess).toBeGreaterThanOrEqual(0.95);
    expect(r.kaputt.drin / r.kaputt.mess).toBeLessThan(0.5);
    const ts = r.schnitte.map((s) => s.t);
    for (let i = 1; i < ts.length; i++) expect(ts[i]! - ts[i - 1]!).toBeGreaterThanOrEqual(3 - 0.05);
    const jeMinute = r.schnitte.length / (r.dauer / 60);
    expect(jeMinute).toBeGreaterThan(2);
    expect(jeMinute).toBeLessThan(15);
    expect(Object.keys(r.proEin).length).toBeGreaterThanOrEqual(3);
    expect(r.alle.n).toBeGreaterThan(100);
    expect(r.alle.f / r.alle.n).toBeGreaterThanOrEqual(0.8);
  }, 300_000);

  // STABUEBERGABE (20.12.): die Kamera zeigt die Uebergabe der Spitzenteams. Gemessen wird in dem Moment, in dem der Motor den Wechsel bucht (Ereignis "wechsel"):
  // ist die Einstellung "Stabuebergabe" und ist das gefilmte Paar genau dieses Team, stehen Gebender und Uebernehmender beide im sichtbaren Bild, und beide stehen laut
  // Rechnung hoechstens 1,4 m auseinander (Rechnung = Bild). Die Kamera haelt mindestens 2 s.
  it("Stabuebergabe der Spitzenteams: Gebender und Uebernehmender zusammen im Bild, Kamera haelt drauf (Saat 11 und 12)", async () => {
    for (const [n, saat] of [[16, 11], [20, 11], [16, 12]] as const) {
      const r = (await seite.evaluate(([teams, saat2]: [unknown[][], number]) => {
        const H = (window as unknown as { __arena: { staffelGross: any } }).__arena.staffelGross, R = H.regie, rg = R.neu(R.ansicht(1920, 1080));
        let tick = 0, pos = 0, imBildN = 0, imBildMessbilder = 0; const gef: Array<{ t: number; beide: boolean; abstand: number }> = [];
        const erg = H.lauf(teams.map((t) => t.slice(0, 6)), saat2, { k: 6, formSaat: saat2, beiSchritt: (S: any) => {
          if (++tick % 2) return;
          R.schritt(rg, S, 1 / 30);
          if (rg.info.einstellung === "Stabübergabe" && !rg.info.frei) { imBildMessbilder++; if (R.imBild(rg, R.projektion(rg, S, rg.info.fokus))) imBildN++; }
          while (pos < S.ereignisse.length) {
            const e = S.ereignisse[pos++]; if (e.art !== "wechsel") continue;
            if (rg.info.einstellung !== "Stabübergabe" || !(rg.anzeigeFiguren || []).includes(e.einId) || !(rg.anzeigeFiguren || []).includes(e.ausId)) continue;
            const a = R.projektion(rg, S, e.ausId), b = R.projektion(rg, S, e.einId);
            gef.push({ t: e.t, beide: !!(a && b && R.imBild(rg, a) && R.imBild(rg, b)), abstand: e.abstandM });
          }
        } });
        const st = rg.schnitte as Array<{ t: number; name: string }>, haelt: number[] = [];
        st.forEach((s2, i) => { if (s2.name === "Stabübergabe" && st[i + 1]) haelt.push(st[i + 1]!.t - s2.t); });
        return { gef, haelt, nSchnitte: st.filter((s2) => s2.name === "Stabübergabe").length, imBildN, imBildMessbilder, dauer: erg.dauerGesamt };
      }, [T.slice(0, n), saat] as never)) as { gef: Array<{ t: number; beide: boolean; abstand: number }>; haelt: number[]; nSchnitte: number; imBildN: number; imBildMessbilder: number; dauer: number };
      // die Kamera schneidet auf Uebergaben, und jede gefilmte Uebergabe hat beide Laeufer im Bild
      expect(r.nSchnitte).toBeGreaterThanOrEqual(3);
      expect(r.gef.length).toBeGreaterThanOrEqual(3);
      expect(r.gef.filter((g) => !g.beide)).toEqual([]);
      for (const g of r.gef) expect(g.abstand).toBeLessThanOrEqual(1.4);
      // der Gefilmte steht in der ganzen Einstellung im Bild; jede Einstellung haelt mindestens 2 s
      expect(r.imBildN / r.imBildMessbilder).toBeGreaterThanOrEqual(0.95);
      for (const h of r.haelt) expect(h).toBeGreaterThanOrEqual(2 - 0.05);
    }
  }, 300_000);

  it("Kommentar-Daten und HUD-Daten sind reine Funktionen des Standes", async () => {
    const r = (await seite.evaluate(([teams]: [unknown[][]]) => {
      const H = (window as unknown as { __arena: { staffelGross: any } }).__arena.staffelGross;
      let kom: any = null, hud: any = null, hud0: any = null;
      H.lauf(teams.map((t) => t.slice(0, 6)), 11, { k: 6, formSaat: 11, maxT: 400, beiSchritt: (S: { t: number; fertig: boolean }) => {
        if (!hud0 && S.t > 40) hud0 = H.hudDaten();
        if (S.fertig) { kom = H.kommentarEreignisse(); hud = H.hudDaten(); }
      } });
      return { kom, hud, hud0 };
    }, [T.slice(0, 16)] as never)) as { kom: Array<{ t: number; key: string; ctx: Record<string, unknown> }>; hud: any; hud0: any };
    const keys = new Set(r.kom.map((e) => e.key));
    expect(r.kom.length).toBeGreaterThan(3);
    expect(r.kom.map((e) => e.t)).toEqual([...r.kom.map((e) => e.t)].sort((a, b) => a - b));
    for (const k of ["sg_ansage", "allg_ergebnis", "allg_verabschiedung"]) expect(keys.has(k)).toBe(true);
    expect(r.hud0.pod.teams).toHaveLength(16);
    expect(r.hud0.pod.teams[0].anzeige).toBe("führt");
    expect(r.hud0.pod.teams[0].ligaVorschau).toBe(4.5);
    expect(r.hud0.pod.teams[15].ligaVorschau).toBe(0.5);
    expect(r.hud0.pod.teams.map((t: { bilanz: string }) => t.bilanz).slice(0, 5)).toEqual(["3P", "3P", "3P", "3P", "2P"]);
    expect(r.hud.done).toBe(true);
    expect(r.hud.fortschritt).toBe(1);
    expect(r.hud.pod.teams[0].liga).toBe(4.5);
    expect(r.hud.pod.teams[0].anzeige).toMatch(/^\d:\d\d,\d$/);
  }, 120_000);

  it("HUD-Daten bei 20 Teams: Leiter 20 (Chris 18.12.) und Bilanz 3P-2P-U-N, 20 Zeilen", async () => {
    const r = (await seite.evaluate(([teams]: [unknown[][]]) => {
      const H = (window as unknown as { __arena: { staffelGross: any } }).__arena.staffelGross;
      let hud: any = null;
      H.lauf(teams.map((t) => t.slice(0, 6)), 11, { k: 6, formSaat: 11, maxT: 60, beiSchritt: (S: { t: number }) => { if (!hud && S.t > 40) hud = H.hudDaten(); } });
      return hud;
    }, [T.slice(0, 20)] as never)) as any;
    // Leiter 20 aus dem Motor (arena-engine/84-02, Chris 18.12.): 5 / 4,5 / 4 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 / 0 / 0.
    const leiter20 = [5, 4.5, 4, 4, 3.5, 3.5, 3, 3, 2.5, 2.5, 2, 2, 1.5, 1.5, 1, 1, 0.5, 0.5, 0, 0];
    expect(r.pod.teams).toHaveLength(20);
    expect(r.teams).toBe(20);
    expect(r.punkteVorhanden).toBe(true);
    expect(r.punkteLeiter).toEqual(leiter20);
    expect(r.bilanzSpalte).toEqual(["3P", "2P", "U", "N"]);
    // Jeder Rangplatz zeigt den Leiter-Wert seines Platzes (Vorschau) und den Bilanz-Eintrag (8 x 3P, 4 x 2P, 4 x U, 4 x N).
    const vorschau = r.pod.teams.map((t: { ligaVorschau: number | null }) => t.ligaVorschau).sort((a: number, b: number) => b - a);
    expect(vorschau).toEqual([...leiter20].sort((a, b) => b - a));
    const bilanz = r.pod.teams.map((t: { bilanz: string | null }) => t.bilanz);
    const erwartetBilanz: Record<string, number> = { "3P": 8, "2P": 4, U: 4, N: 4 };
    for (const e of Object.keys(erwartetBilanz)) expect(bilanz.filter((b: string | null) => b === e)).toHaveLength(erwartetBilanz[e]!);
    for (const t of r.pod.teams) expect(t.ligaVorschau).not.toBeNull();
    expect(new Set(r.pod.teams.map((t: { seite: number }) => t.seite)).size).toBe(20);
  }, 120_000);
});
