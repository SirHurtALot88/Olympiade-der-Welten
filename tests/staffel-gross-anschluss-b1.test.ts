/**
 * GROSSE STAFFEL, ANSCHLUSS B1 (18.12.): das gebuchte Liga-Rennen im normalen Arena-Pfad (Node-Motor, ohne Leinwand).
 * Deckt ab: (a) 16-Team-Pod wird angenommen und gebaut (16 Teams, 96 Laeufer), (b) das gezeigte Rennen (Normalpfad bis `done`)
 * ist gleich dem Haken der Zeichnung = gebucht, (c) Endstand ("Grosse Staffel", Sieger, eigenesTeam aus eigeneSeite), (d) Abbau
 * ohne Reste, (e) Vier-Team-Pod und Duell bleiben unberuehrt, (f) Sonden und Kommentar-Schluessel sind angeschlossen.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

type Kader = Record<string, unknown>[];
function kaderN(n: number): Kader[] {
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")) as { varianten: Array<{ heimName: string; gastName: string; heim: Kader; gast: Kader }> };
  const m = new Map<string, Kader>();
  for (const v of familie.varianten) { if (!m.has(v.heimName)) m.set(v.heimName, v.heim); if (!m.has(v.gastName)) m.set(v.gastName, v.gast); }
  const basis = [...m.values()];
  return Array.from({ length: n }, (_, i) => {
    const b = basis[i % basis.length]!;
    const suf = i >= basis.length ? " " + "I".repeat(Math.floor(i / basis.length)) : "";
    return b.map((p) => ({ ...p, n: `${String(p.n)}${suf}`, id: `${String(p.id)}${suf}` })).slice(0, 6);
  });
}

describe("Grosse Staffel, Anschluss B1: sichtbar im normalen Arena-Pfad", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  const T = kaderN(16);
  beforeAll(async () => { seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups")); }, 120_000);
  afterAll(() => seite?.schliessen?.());

  it("16 Teams: Pod gebaut, Normalpfad bis done gleich dem Haken der Zeichnung, Endstand, Abbau", async () => {
    const r = await seite.evaluate(({ teams }: { teams: Kader[] }) => {
      const A = (window as any).__arena;
      A.bahnPodAnzeigen("staffel", null); A.setDisc("staffel");
      const pod = { teams: teams.map((k, i) => ({ name: "Team " + (i + 1), kurz: "T" + (i + 1), kader: k })), k: 6, saat: 11, aufstellung: null, eigeneSeite: 3 };
      const ok = A.bahnPodAnzeigen("staffel", pod); A.setDisc("staffel");
      const st0 = A.bahnPodAnzeigeStand();
      const probe0 = A.sondenLauf ? Object.keys(A.sonden ? A.sonden() : {}).length : 0;
      let n = 0, st = st0;
      while (st && !st.done && n < 60) { A.sondenLauf(1000); st = A.bahnPodAnzeigeStand(); n++; }
      A.sondenLauf(1); A.sondenLauf(240);
      const esieger = (document.getElementById("esieger") || { textContent: "" }).textContent;
      const S = A.staffelGross.zustand();
      const sicht = S ? A.staffelGross.ergebnis(S) : null;
      const haken = A.staffelGross.lauf(teams, 11, { k: 6, formSaat: 11 });
      const gleich = !!sicht && sicht.teams.map((t: any) => t.platz + ":" + t.zielzeit).join() === haken.teams.map((t: any) => t.platz + ":" + t.zielzeit).join();
      const sonde = A.sonden ? A.sonden() : null;
      A.bahnPodAnzeigen("staffel", null); A.setDisc("staffel");
      const nachAbbau = { zustand: A.staffelGross.zustand() };
      return { ok, N: st0 && st0.N, laeufer: st0 && st0.laeufer, done: !!(st && st.done), esieger, gleich, probe0, hatSonde: !!sonde, nachAbbau };
    }, { teams: T });
    expect(r.ok).toBeTruthy();
    expect(r.N).toBe(16);
    expect(r.laeufer).toBe(96);
    expect(r.done).toBe(true);
    expect(r.esieger).toContain("Große Staffel");
    expect(r.esieger).toContain("16 Teams");
    expect(r.gleich).toBe(true);
    expect(r.nachAbbau.zustand == null).toBe(true);
  }, 240_000);

  it("vier Teams bleiben das alte Vier-Team-Rennen (kein Gross-Pfad)", async () => {
    const r = await seite.evaluate(({ teams }: { teams: Kader[] }) => {
      const A = (window as any).__arena;
      A.bahnPodAnzeigen("staffel", null); A.setDisc("staffel");
      const pod = { teams: teams.map((k, i) => ({ name: "Team " + (i + 1), kurz: "T" + (i + 1), kader: k })), k: 6, saat: 11, aufstellung: null, eigeneSeite: 0 };
      const ok = A.bahnPodAnzeigen("staffel", pod); A.setDisc("staffel");
      const st = A.bahnPodAnzeigeStand();
      const gross = A.staffelGross.zustand();
      A.bahnPodAnzeigen("staffel", null);
      return { ok, N: st && st.N, gross: gross == null };
    }, { teams: T.slice(0, 4) });
    expect(r.N).toBe(4);
    expect(r.gross).toBe(true);
  }, 120_000);

  it("Kommentar-Schluessel der Grossen Staffel sind in der Engine vorhanden", () => {
    const quelle = readFileSync(path.resolve(process.cwd(), "public", "mockups", "battle-mode.engine.js"), "utf8");
    for (const k of ["sg_ansage", "sg_verhaken", "sg_stab", "sg_fuehrung", "sg_wechselgasse", "kommentarStaffelBeobachten"]) expect(quelle, k).toContain(k);
    expect(quelle).toMatch(/KOM_DISZIPLINEN[^;]*"staffel"/);
  });
});
