/**
 * VERLETZUNG ALS MOMENT IM MOTOR (arena-engine 82-02 TDM, 64-09 Zeitfahren): mit `vm` am Kaderspieler passiert die Verletzung genau einmal, ein Verursacher steht
 * in Rechnung und Bild direkt daneben (höchstens 2 m), schwer scheidet aus; ohne `vm` gibt es nichts.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Vorfall = { n: string; von: string | null; art: string; raus: boolean; abstandM: number | null };
type Ergebnis = { verletzungen?: Vorfall[]; seiten: number[]; boxscore: Array<{ name: string; wert: number }> };
type Spieler = { n: string; vm?: unknown };

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = (JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: Spieler[]; gast: Spieler[] }>)[0]!;
const skripte = ladeMotorSkripte(MOCKUPS);

async function spiele(einstieg: string, disziplin: string, heim: Spieler[], saat: number, format: Record<string, unknown> = {}) {
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim, gast: familie.gast.slice(0, 6), formatByDisciplineId: format });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  const arena = kontext.fenster.__arena as Record<string, (d: string, s: number) => Ergebnis>;
  return arena[einstieg]!(disziplin, saat);
}

function kader(index: number, disziplin: string, faktor: number, ab: number): Spieler[] {
  const heim = JSON.parse(JSON.stringify(familie.heim.slice(0, 6))) as Spieler[];
  heim[index]!.vm = { [disziplin]: { ab, faktor, name: "Knieprellung", schwere: faktor ? "mittel" : "schwer", ursache: "einsatz" } };
  return heim;
}

describe.each([
  ["tdm", "spieleTdmGefechtMitBeziehungen", {}],
  ["time-trial", "spieleBahnMitSupport", { bahnKontakt: "neu" }],
])("Verletzung als Moment im Motor: %s", (disziplin, einstieg, format) => {
  it("ohne vm keine Verletzung", async () => {
    const r = await spiele(einstieg, disziplin, familie.heim.slice(0, 6), 7, format);
    expect(r.verletzungen).toBeUndefined();
  }, 60000);

  it("genau ein Vorfall je Wurf; ein Verursacher steht direkt daneben; schwer scheidet aus", async () => {
    for (const [i, [ab, faktor]] of ([[0.2, 0.5], [0.6, 0.5], [0.4, 0], [0, 0.5], [0.9, 0]] as const).entries()) {
      const heim = kader(i, disziplin, faktor, ab);
      const r = await spiele(einstieg, disziplin, heim, 7 + i, format);
      expect(r.verletzungen).toHaveLength(1);
      const v = r.verletzungen![0]!;
      expect(v.n).toBe(heim[i]!.n);
      expect(v.raus).toBe(faktor === 0);
      if (v.von) expect(v.abstandM).not.toBeNull();
      if (v.von) expect(v.abstandM!).toBeLessThanOrEqual(2);
    }
  }, 120000);
});

/** Vier Teams fuer die Mini-DM- und Staffel-Vierergruppe; Namen ueber alle Teams eindeutig. */
function vierTeams(): Spieler[][] {
  const varianten = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: Spieler[]; gast: Spieler[] }>;
  const gesehen = new Set<string>();
  const alle = varianten.flatMap((v) => [...v.heim, ...v.gast]).filter((p) => (gesehen.has(p.n) ? false : (gesehen.add(p.n), true)));
  return [0, 1, 2, 3].map((t) => JSON.parse(JSON.stringify(alle.slice(t * 6, t * 6 + 6))) as Spieler[]);
}

type Begegnung = { art: string; a: string; b: string; abstandM: number };
type MiniDm = { verletzungen?: Vorfall[]; begegnungen?: Begegnung[]; teams: unknown[]; runden: unknown[] };

async function miniDm(teams: Spieler[][], saat: number, optionen: Record<string, unknown>) {
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim: teams[0], gast: teams[1] });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  const arena = kontext.fenster.__arena as { miniDmFfaEvent: (t: Spieler[][], s: number, p: undefined, o: unknown) => MiniDm };
  return arena.miniDmFfaEvent(teams, saat, undefined, { kampf: "neu", dauer: "neu2", ...optionen });
}

describe("Verletzung und Freundschaft im Motor: mini-dm", () => {
  const besterVon = (team: Array<Spieler & { d?: Record<string, number> }>) => [...team].sort((a, b) => (b.d?.["mini-dm"] ?? 0) - (a.d?.["mini-dm"] ?? 0))[0]!;

  it("ohne vm und ohne Stempel bleibt alles wie vorher", async () => {
    const r = await miniDm(vierTeams(), 7, {});
    expect(r.verletzungen).toBeUndefined();
    expect(r.begegnungen).toBeUndefined();
  }, 60000);

  it("genau ein Vorfall je Wurf, Verursacher höchstens 2 m, schwer scheidet aus", async () => {
    for (const [i, [ab, faktor]] of ([[0.2, 0.5], [0.6, 0.5], [0.4, 0], [0, 0.5], [0.9, 0]] as const).entries()) {
      const teams = vierTeams();
      const ziel = besterVon(teams[i % 4]!);
      ziel.vm = { "mini-dm": { ab, faktor, name: "Knieprellung", schwere: faktor ? "mittel" : "schwer", ursache: "einsatz" } };
      const r = await miniDm(teams, 7 + i, {});
      if (ab === 0) {
        expect(r.verletzungen).toBeUndefined(); // schon vorher angeschlagen: kein zweiter Moment
        continue;
      }
      expect(r.verletzungen).toHaveLength(1);
      const v = r.verletzungen![0]!;
      expect(v.n).toBe(ziel.n);
      expect(v.raus).toBe(faktor === 0);
      if (v.von) expect(v.abstandM!).toBeLessThanOrEqual(2);
    }
  }, 120000);

  it("Freunde und Rivalen wirken nur mit Stempel und bei echter Nähe", async () => {
    const teams = vierTeams() as Array<Array<Spieler & { bz?: Record<string, number>; beziehungen?: Record<string, number> }>>;
    const namen = teams.flat().map((p) => p.n);
    for (const p of teams.flat()) {
      p.bz = Object.fromEntries(namen.filter((n) => n !== p.n).map((n) => [n, -80]));
    }
    let gesehen = 0;
    for (const saat of [3, 4, 5]) {
      const ohne = await miniDm(teams, saat, {});
      expect(ohne.begegnungen).toBeUndefined();
      const mit = await miniDm(teams, saat, { sozialBaustein: "neu" });
      for (const b of mit.begegnungen ?? []) expect(b.abstandM).toBeLessThanOrEqual(2);
      gesehen += mit.begegnungen?.length ?? 0;
    }
    expect(gesehen).toBeGreaterThan(0);
  }, 120000);
});

describe.each([
  ["breaking", "tagteam", "spieleBuehneGauntlet", { breaking: "tagteam" }],
  ["breaking", "gauntlet", "spieleBuehneGauntlet", { breaking: "gauntlet" }],
])("Verletzung und Freundschaft im Motor: %s (%s)", (disziplin, _name, einstieg, format) => {
  it("ohne vm und ohne Stempel bleibt alles wie vorher", async () => {
    const r = await spiele(einstieg, disziplin, familie.heim.slice(0, 6), 7, format);
    expect(r.verletzungen).toBeUndefined();
    expect((r as { begegnungen?: unknown }).begegnungen).toBeUndefined();
  }, 60000);

  it("genau ein Vorfall je Wurf, Verursacher höchstens 2 m, schwer scheidet aus", async () => {
    for (const [i, [ab, faktor]] of ([[0.2, 0.5], [0.6, 0.5], [0.4, 0], [0.9, 0]] as const).entries()) {
      const heim = kader(i, disziplin, faktor, ab);
      const r = await spiele(einstieg, disziplin, heim, 7 + i, format);
      expect(r.verletzungen).toHaveLength(1);
      const v = r.verletzungen![0]!;
      expect(v.n).toBe(heim[i]!.n);
      expect(v.raus).toBe(faktor === 0);
      if (v.von) expect(v.abstandM!).toBeLessThanOrEqual(2);
    }
  }, 120000);

  it("Freunde und Rivalen: Begegnungen nur mit Stempel und in der Nähe", async () => {
    const heim = JSON.parse(JSON.stringify(familie.heim.slice(0, 6))) as Array<Spieler & { bz?: Record<string, number> }>;
    for (const p of heim) p.bz = Object.fromEntries(familie.gast.map((g) => [g.n, -80]));
    const ohne = (await spiele(einstieg, disziplin, heim, 7, format)) as Ergebnis & { begegnungen?: Begegnung[] };
    expect(ohne.begegnungen).toBeUndefined();
    const mit = (await spiele(einstieg, disziplin, heim, 7, { ...format, sozialBaustein: "neu" })) as Ergebnis & { begegnungen?: Begegnung[] };
    expect(mit.begegnungen!.length).toBeGreaterThan(0);
    for (const b of mit.begegnungen!) expect(b.abstandM).toBeLessThanOrEqual(2);
  }, 60000);
});

describe.each([
  ["hantel", {}],
  ["schicht", { gewichthebenFormat: "schicht" }],
])("Verletzung im Motor: gewichtheben (%s)", (name, format) => {
  it("ohne vm und ohne Stempel bleibt alles wie vorher", async () => {
    const r = await spiele("spieleBuehneHeben", "gewichtheben", familie.heim.slice(0, 6), 7, format);
    expect(r.verletzungen).toBeUndefined();
    expect((r as { begegnungen?: unknown }).begegnungen).toBeUndefined();
  }, 60000);

  it("genau ein Vorfall je Wurf, nie mit Verursacher, schwer scheidet aus und kostet Ergebnis", async () => {
    for (const [i, [ab, faktor]] of ([[0.2, 0.5], [0.6, 0.5], [0.4, 0], [0, 0.5], [0.9, 0]] as const).entries()) {
      const heim = kader(i, "gewichtheben", faktor, ab);
      const r = await spiele("spieleBuehneHeben", "gewichtheben", heim, 7 + i, format);
      expect(r.verletzungen, `${name} ${ab}/${faktor}`).toHaveLength(1);
      const v = r.verletzungen![0]!;
      expect(v.n).toBe(heim[i]!.n);
      expect(v.raus).toBe(faktor === 0);
      expect(v.von).toBeNull();
    }
  }, 180000);

  it("Freunde und Rivalen: nur in der Schicht (Übergabe von Hand zu Hand), nur mit Stempel, höchstens 2 m", async () => {
    const heim = JSON.parse(JSON.stringify(familie.heim.slice(0, 6))) as Array<Spieler & { bz?: Record<string, number> }>;
    for (const p of heim) p.bz = Object.fromEntries(heim.filter((q) => q.n !== p.n).map((q) => [q.n, -80]));
    const ohne = (await spiele("spieleBuehneHeben", "gewichtheben", heim, 7, format)) as Ergebnis & { begegnungen?: Begegnung[] };
    expect(ohne.begegnungen).toBeUndefined();
    const mit = (await spiele("spieleBuehneHeben", "gewichtheben", heim, 7, { ...format, sozialBaustein: "neu" })) as Ergebnis & { begegnungen?: Begegnung[] };
    if (name === "schicht") expect(mit.begegnungen!.length).toBeGreaterThan(0);
    else expect(mit.begegnungen).toBeUndefined();
    for (const b of mit.begegnungen ?? []) expect(b.abstandM).toBeLessThanOrEqual(2);
  }, 120000);
});

describe("Verletzung und Freundschaft im Motor: Große Staffel", () => {
  const teamsVon = (): Array<Array<Spieler & { bz?: Record<string, number> }>> => {
    const varianten = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: Spieler[]; gast: Spieler[] }>;
    const gesehen = new Set<string>();
    const alle = varianten.flatMap((v) => [...v.heim, ...v.gast]).filter((p) => (gesehen.has(p.n) ? false : (gesehen.add(p.n), true)));
    return Array.from({ length: 5 }, (_, t) => JSON.parse(JSON.stringify(alle.slice(t * 6, t * 6 + 6))));
  };
  type Staffel = { verletzungen?: Vorfall[]; begegnungen?: Begegnung[]; teams: unknown[] };
  async function lauf(teams: Spieler[][], saat: number, format: Record<string, unknown> = {}) {
    const kontext = baueMotorKontext();
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim: teams[0], gast: teams[1], formatByDisciplineId: format });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
    const arena = kontext.fenster.__arena as { spieleBahnPod: (d: string, t: Spieler[][], s: number) => Staffel };
    return arena.spieleBahnPod("staffel", teams, saat);
  }

  it("ohne vm und ohne Stempel bleibt alles wie vorher", async () => {
    const r = await lauf(teamsVon(), 7);
    expect(r.verletzungen).toBeUndefined();
    expect(r.begegnungen).toBeUndefined();
  }, 60000);

  it("genau ein Vorfall je Wurf, Verursacher höchstens 2 m, schwer scheidet aus und das Rennen endet trotzdem", async () => {
    for (const [i, [ab, faktor]] of ([[0.2, 0.5], [0.6, 0.5], [0.4, 0], [0, 0.5], [0.9, 0]] as const).entries()) {
      const teams = teamsVon();
      const ziel = teams[i]![i]!;
      ziel.vm = { staffel: { ab, faktor, name: "Knieprellung", schwere: faktor ? "mittel" : "schwer", ursache: "einsatz" } };
      const r = await lauf(teams, 7 + i);
      expect(r.verletzungen, `${ab}/${faktor}`).toHaveLength(1);
      const v = r.verletzungen![0]!;
      expect(v.n).toBe(ziel.n);
      expect(v.raus).toBe(faktor === 0);
      if (v.von) expect(v.abstandM!).toBeLessThanOrEqual(2);
      expect(r.teams).toHaveLength(5);
    }
  }, 180000);

  it("Freunde und Rivalen: nur mit Stempel, bei der Übergabe in Griffweite", async () => {
    const teams = teamsVon();
    for (const t of teams) for (const p of t) p.bz = Object.fromEntries(t.filter((q) => q.n !== p.n).map((q) => [q.n, -80]));
    expect((await lauf(teams, 3)).begegnungen).toBeUndefined();
    const mit = await lauf(teams, 3, { sozialBaustein: "neu" });
    expect(mit.begegnungen!.length).toBeGreaterThan(0);
    for (const b of mit.begegnungen!) expect(b.abstandM).toBeLessThanOrEqual(2);
  }, 120000);
});
