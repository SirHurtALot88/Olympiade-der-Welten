import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

import { HEILER_TAGS, heilerAbgleich, heilerFehler, ladeKampfrollen, modulAktuell, tagsStatus } from "../scripts/generiere-kampfrollen.mjs";

/**
 * ARENA-KERN P2 (13.12., docs/design/tdm-benchmark-bau-13-12.md): Rolle und Waffe je Figur als festes Feld
 * (data/generated/kampfrollen.json -> Nachschlagetabelle KAMPFROLLEN in arena-engine/20-01).
 * MISCHROLLEN (Chris, 13.12.): die Tags geben die Heilung, das Bild die Kampfart. Die Wertung bleibt unberuehrt: istHeiler() liest nur die Tags;
 * unter dem Stempel "alt" und fuer Figuren ohne Eintrag gilt das alte Raten bit-gleich.
 */
type Spieler = { n: string; sub: string[]; fern?: boolean };
type Arena = {
  arenaKern: (r: unknown) => unknown;
  kampfRolle: (p: Spieler) => string;
  kampfWaffe: (p: Spieler) => string | null;
  istHeiler: (p: Spieler) => boolean;
  kampfHeilt: (p: Spieler) => boolean;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => unknown;
};

const WURZEL = process.cwd();
const MOCKUPS = path.resolve(WURZEL, "public", "mockups");
const daten = ladeKampfrollen() as {
  rollen: string[];
  waffen: string[];
  figuren: Record<string, { rolle: string; waffe: string; sicher: boolean }>;
};
const stats = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/oly-player-stats.json"), "utf8")) as Array<{ name: string; subclasses: string[] }>;
const sprites = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/figuren-sprites.json"), "utf8")) as Record<string, unknown>;
const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{
  heim: unknown[];
  gast: unknown[];
}>;
const SAATEN = [1, 7, 42, 99, 2024];
const HEILER = new Set(HEILER_TAGS);
const alsSpieler = (s: { name: string; subclasses: string[] }): Spieler => ({ n: s.name, sub: s.subclasses });
const altGeraten = (p: Spieler) => p.sub.some((x) => HEILER.has(x));
const slugVon = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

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

describe("Arena-Kern P2: die Datei kampfrollen.json", () => {
  it("genau fuenf Rollen; jede Figur hat Rolle und Waffe aus den Listen und das Feld sicher", () => {
    expect(daten.rollen).toEqual(["nahkampf", "fernkampf", "magie", "heiler", "assassine"]);
    const namen = Object.keys(daten.figuren);
    expect(namen.length).toBeGreaterThan(700);
    for (const n of namen) {
      expect(daten.rollen, n).toContain(daten.figuren[n]!.rolle);
      expect(daten.waffen, n).toContain(daten.figuren[n]!.waffe);
      expect(typeof daten.figuren[n]!.sicher, n).toBe("boolean");
    }
    // jede der fuenf Rollen kommt vor
    for (const r of daten.rollen) expect(namen.some((n) => daten.figuren[n]!.rolle === r), r).toBe(true);
  });

  it("jeder Schluessel ist ein echter Spielername; jede Figur mit Sprite ist erfasst", () => {
    const echt = new Set(stats.map((s) => s.name));
    for (const n of Object.keys(daten.figuren)) expect(echt.has(n), `unbekannter Spieler ${n}`).toBe(true);
    // Ein Eintrag im Nachtrag zaehlt mit (Cherubino, 30.12.): er wirkt nur unter dem Stempel kampfartNachtrag, ein Umzug nach "figuren" aenderte laufende Spielstaende.
    const nachtrag = (daten as unknown as { nachtrag?: Record<string, unknown> }).nachtrag ?? {};
    const ohne = stats.filter((s) => slugVon(s.name) in sprites && !(s.name in daten.figuren) && !(s.name in nachtrag)).map((s) => s.name);
    expect(ohne).toEqual([]);
  });

  it("das Engine-Modul 20-01 passt zur Datei (Erzeuger scripts/generiere-kampfrollen.mjs)", () => {
    expect(modulAktuell()).toBe(true);
  });
});

describe("Kampfsystem K1: Tags Ruestung und Element in kampfrollen.json", () => {
  const tags = daten as unknown as {
    ruestungen: string[];
    elemente: string[];
    figuren: Record<string, { rolle: string; waffe: string; ruestung?: string; element?: string; tagsSicher?: boolean }>;
  };

  it("die Listen stehen fest; armbrust ist als Waffe erlaubt", () => {
    expect(tags.ruestungen).toEqual(["keine", "leicht", "mittel", "schwer"]);
    expect(tags.elemente).toEqual(["feuer", "eis", "blitz", "gift", "schatten", "licht", "arkan", "natur"]);
    expect(daten.waffen).toContain("armbrust");
  });

  it("jede gesichtete Figur hat eine erlaubte Ruestung und tagsSicher; Elemente nur bei Zauberern", () => {
    const gesichtet = Object.entries(tags.figuren).filter(([, e]) => e.ruestung !== undefined);
    expect(gesichtet.length, "jede Figur ist gesichtet").toBe(Object.keys(tags.figuren).length);
    for (const [n, e] of gesichtet) {
      expect(tags.ruestungen, n).toContain(e.ruestung);
      expect(typeof e.tagsSicher, n).toBe("boolean");
      if (e.element !== undefined) {
        expect(tags.elemente, n).toContain(e.element);
        expect(e.rolle === "magie" || e.rolle === "heiler" || e.waffe === "stab" || e.waffe === "zauber", `${n}: Element ohne Zauberer`).toBe(true);
      }
    }
    expect(Object.values(tags.figuren).filter((e) => e.ruestung === undefined && (e.element !== undefined || e.tagsSicher !== undefined))).toEqual([]);
  });

  it("alle vier Ruestungsstufen kommen vor; der Status zaehlt richtig", () => {
    const st = tagsStatus();
    expect(st.figuren).toBe(Object.keys(tags.figuren).length);
    for (const r of tags.ruestungen) expect(st.jeRuestung[r], r).toBeGreaterThan(0);
    expect(Object.values(st.jeRuestung).reduce((a, b) => a + b, 0)).toBe(st.gesichtet);
  });

  it("die Tags haengen nicht am Motor: Modul 20-01 enthaelt weder Ruestung noch Element", () => {
    const modul = readFileSync(path.join(WURZEL, "arena-engine/20-01-kern-skill-schema-kader-archetypen.js"), "utf8");
    expect(modul.includes("ruestung")).toBe(false);
  });
});

describe("Arena-Kern P2: Zugriffe im Motor", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  });

  it("kampfRolle/kampfWaffe liefern fuer jede erfasste Figur genau den Eintrag der Datei", () => {
    for (const s of stats) {
      const e = daten.figuren[s.name];
      if (!e) continue;
      expect(A.kampfRolle(alsSpieler(s)), s.name).toBe(e.rolle);
      expect(A.kampfWaffe(alsSpieler(s)), s.name).toBe(e.waffe);
    }
  });

  it("ohne Eintrag gilt das alte Raten: Heiler per Unterklasse, Fernkampf per p.fern, sonst Nahkampf, Waffe null", () => {
    expect(A.kampfRolle({ n: "Gibt es nicht", sub: ["Druid"] })).toBe("heiler");
    expect(A.kampfRolle({ n: "Gibt es nicht", sub: ["Warrior"], fern: true })).toBe("fernkampf");
    expect(A.kampfRolle({ n: "Gibt es nicht", sub: ["Warrior"] })).toBe("nahkampf");
    expect(A.kampfWaffe({ n: "Gibt es nicht", sub: [] })).toBeNull();
    // Namen wie Prototyp-Eigenschaften duerfen nichts treffen
    expect(A.kampfRolle({ n: "constructor", sub: [] })).toBe("nahkampf");
    expect(A.kampfWaffe({ n: "__proto__", sub: [] })).toBeNull();
  });

  it("bekannte Figuren: Amber Nahkampf mit Schwert, Cassandra Fernkampf mit Bogen, Akali Assassine mit Dolch, Faith Heilerin", () => {
    const hole = (n: string) => alsSpieler(stats.find((s) => s.name === n)!);
    expect([A.kampfRolle(hole("Amber")), A.kampfWaffe(hole("Amber"))]).toEqual(["nahkampf", "schwert"]);
    expect([A.kampfRolle(hole("Cassandra")), A.kampfWaffe(hole("Cassandra"))]).toEqual(["fernkampf", "bogen"]);
    expect([A.kampfRolle(hole("Akali")), A.kampfWaffe(hole("Akali"))]).toEqual(["assassine", "dolch"]);
    expect(A.kampfRolle(hole("Faith"))).toBe("heiler");
  });

  it("Stempel alt (Messhebel und Umschlag): nur das alte Raten, keine Waffe", async () => {
    const B = await oeffne();
    B.arenaKern("alt");
    const C = await oeffne({ arenaKern: "alt" });
    for (const s of stats) {
      const p = alsSpieler(s);
      const alt = altGeraten(p) ? "heiler" : "nahkampf";
      expect(B.kampfRolle(p), s.name).toBe(alt);
      expect(C.kampfRolle(p), s.name).toBe(alt);
      expect(B.kampfWaffe(p)).toBeNull();
      expect(C.kampfWaffe(p)).toBeNull();
    }
  });

  it("istHeiler: nur die Tags, wie vor P2, fuer ALLE Spieler (auch mit Stempel neu; kein Schalter mehr)", () => {
    for (const s of stats) expect(A.istHeiler(alsSpieler(s)), s.name).toBe(altGeraten(alsSpieler(s)));
  });

  it("Mischrollen: Heiler-Tag = heilt, egal welche Kampfart das Bild sagt (Paladin-Fall); reiner Heiler = Rolle heiler mit Tag", () => {
    const hole = (n: string) => alsSpieler(stats.find((s) => s.name === n)!);
    // Sir Percival: Bild Nahkampf mit Schwert, Tag heilt -> Nahkampf, der heilt
    expect([A.kampfRolle(hole("Sir Percival")), A.kampfWaffe(hole("Sir Percival"))]).toEqual(["nahkampf", "schwert"]);
    expect(A.kampfHeilt(hole("Sir Percival"))).toBe(true);
    expect(A.istHeiler(hole("Sir Percival"))).toBe(true);
    // Elyssa Nightclaw: Assassine, die heilt
    expect([A.kampfRolle(hole("Elyssa Nightclaw")), A.kampfHeilt(hole("Elyssa Nightclaw"))]).toEqual(["assassine", true]);
    // Faith: reine Heilerin
    expect([A.kampfRolle(hole("Faith")), A.kampfHeilt(hole("Faith"))]).toEqual(["heiler", true]);
    // Medibull: Bild Heiler, kein Tag -> Rolle heiler, heilt im Kampf nicht (Wertung unveraendert)
    expect([A.kampfRolle(hole("Medibull")), A.kampfHeilt(hole("Medibull"))]).toEqual(["heiler", false]);
    // Amber: kein Tag, kein Heiler
    expect(A.kampfHeilt(hole("Amber"))).toBe(false);
  });

  it("die Datei folgt der Regel: Rolle heiler nur mit Tag (Ausnahmen stehen in heilerOhneTag), 38 Mischrollen, Motor und Skript haben dieselbe Tag-Liste", () => {
    expect(heilerFehler()).toEqual([]);
    const r = heilerAbgleich();
    expect(r.ohneTag).toEqual(["Medibull"]);
    expect(r.mischrollen.length).toBe(38);
    expect(r.reinHeiler.length).toBeGreaterThan(50);
    for (const [, rolle] of r.mischrollen) expect(rolle).not.toBe("heiler");
    expect(["Cleric", "Healer", "Shaman", "Druid"]).toEqual(HEILER_TAGS);
  });

  it("Gefechte sind bit-gleich: Stempel neu = alt (Standard) und Rueckweg per Umschlag", async () => {
    const jeSeite = 6;
    const spiele = (X: Arena, saat: number) => JSON.stringify(X.tdmGefecht([familie[0]!.heim.slice(0, jeSeite), familie[0]!.gast.slice(0, jeSeite)], saat, jeSeite));
    const neu = SAATEN.map((s) => spiele(A, s));
    const B = await oeffne();
    B.arenaKern("alt");
    expect(SAATEN.map((s) => spiele(B, s))).toEqual(neu);
    const C = await oeffne({ arenaKern: "alt" });
    expect(SAATEN.map((s) => spiele(C, s))).toEqual(neu);
    for (const j of neu) {
      expect(j).not.toContain("kampfRolle");
      expect(j).not.toContain("waffe");
    }
  });
});

/**
 * KAMPFART-NACHTRAG (30.12.): die nachgetragenen Figuren wirken nur mit Umschlag-Feld; ohne Feld rechnet der Motor wie vorher.
 */
describe("Kampfart-Nachtrag im Motor", () => {
  const nachtrag = (daten as unknown as { nachtrag: Record<string, { rolle: string; waffe: string }> }).nachtrag;
  const [name, eintrag] = Object.entries(nachtrag).find(([, e]) => e.rolle === "magie")!;
  const figur: Spieler = { n: name, sub: [] };
  const neuling: Spieler = { n: "Nicht In Der Datei", sub: [] };

  it("ohne Feld altes Raten, mit Feld die nachgetragene Kampfart; eigene Kampfart aus dem Spielstand reist mit", async () => {
    const ohne = await oeffne({});
    expect(ohne.kampfRolle(figur)).toBe("nahkampf");
    const mit = await oeffne({ kampfartNachtrag: "an", kampfartEigen: { [neuling.n]: ["fernkampf", "bogen", 1, null] } });
    expect([mit.kampfRolle(figur), mit.kampfWaffe(figur)]).toEqual([eintrag.rolle, eintrag.waffe]);
    expect([mit.kampfRolle(neuling), mit.kampfWaffe(neuling)]).toEqual(["fernkampf", "bogen"]);
  }, 60_000);
});
