import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { bahnPodFormatUmschlag } from "@/lib/battle/arena-headless-runner";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  TAKESHI_KURS_PARAMETER,
  stempleTakeshiKurs,
  takeshiKursAnkerVariante,
  takeshiKursFuer,
  takeshiKursStempelNachLaden,
} from "@/lib/resolve/takeshi-kurs";
import { resolveBahnPodMargeReferenz, resolveBahnPodSpielerPpReferenz } from "@/lib/resolve/bahn-pod-resolve";
import { ppSkalaAnker } from "@/lib/resolve/pp-skala";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";

/**
 * TAKESHI-KURS (29.11., docs/design/spieldauer-runde2-29-11.md).
 *
 *  1. STEMPEL: neues Spiel / neue Saison "lang", laufende Saison ohne Stempel "alt", Schalter und Notbremse; Umschlag und Anker-Variante.
 *  2. RUECKWEG BIT-IDENTISCH: `takeshiKurs("alt")` (Messhebel) und der Umschlag `takeshiKurs: "alt"` rechnen Takeshi wie der Motor vor
 *     der Aenderung (die frueheren GESAMT-Zeilen, heute `TAKESHI-KURS-ALT`).
 *  3. LANGER KURS: Faktor und Fallenzahl wie in der TS-Quelle, Fallen in derselben Dichte je Meter, Route so lang, dass die Figuren in
 *     Pixeln so schnell laufen wie vorher, Burgpunkte auf der alten Skala; mindestens 3 Minuten bei Bremse 2.
 *  4. ANKER JE REGEL: der alte Kurs liest Kopien der alten Referenzen und Anker.
 *  5. GEBUCHT = GEZEIGT: der Bahn-Pod-Runner reicht den Kurs im Umschlag; compose/Dockerfile/Workflow kennen den Schalter.
 */

type Arena = {
  takeshiKurs: (r: unknown) => { explizit: unknown; konstante: Record<string, { faktor: number; fallen: number; nervenNorm?: number }> };
  takeshiKursStand: () => { waehlt: { regel: string; faktor: number; fallen: number }; rennen: { regel: string }; hindernisse: number[] };
  spiele: (d: string, saat: number) => unknown;
  spieleBahn: (d: string, saat: number) => { seiten: [number, number]; boxscore: Array<{ name: string; wert: number }> };
  spieleBahnPod: (d: string, teams: unknown[], saat: unknown, platz: unknown, opt: unknown) => unknown;
};

const WURZEL = process.cwd();
const MOCKUPS = path.resolve(WURZEL, "public", "mockups");
const sicher = (x: unknown) => {
  const auf = new WeakSet();
  return JSON.stringify(x, (_k, w) => {
    if (w && typeof w === "object") {
      if (auf.has(w)) return "[verweis]";
      auf.add(w);
    }
    return w;
  });
};
const h = (x: unknown) => createHash("sha256").update(sicher(x)).digest("hex").slice(0, 12);

// Die GESAMT-Zeilen von Takeshi vor dem 29.11. (`eef83f8b7a61`, PR #1799), Saaten 1 / 7 / 42, und der Vier-Team-Pod.
const ALT_SPIELE = ["805eb59fb17d", "d908e2967e81", "c2f0477dfcb8"];
const ALT_POD = "a8854467ebc5";
// Der Kurs vom 29.11. (1,7, 24 Fallen), bis zum 30.11. GESAMT, seitdem Rueckweg `lang` (Fingerabdruck `TAKESHI-KURS-LANG`).
const LANG_SPIELE = ["c5f37a82eceb", "d10d4644811f", "05009ac2e412"];
const LANG_POD = "b254561cc8f7";
const SAATEN = [1, 7, 42];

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
  return { kontext, A: kontext.fenster.__arena as Arena };
}

// Dieselben vier Kader wie scripts/pruefe-wertung-fingerabdruck.mjs (`vierKader`): die ersten zwei Paarungen der Kader-Familie.
function vierKader(): unknown[] {
  const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
  return [v[0].heim, v[0].gast, v[1].heim, v[1].gast];
}

function battleSave(opts: { seasonId: string; gebucht: string[]; stempel?: { seasonId: string; regel: "alt" | "lang" | "weit" } }) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: opts.seasonId, matchdayIds: ["md-1", "md-2"] },
    matchdayState: { matchdayId: "md-2" },
    seasonState: {
      seasonId: opts.seasonId,
      matchdayResults: opts.gebucht.map((matchdayId) => ({ seasonId: opts.seasonId, matchdayId })),
      ...(opts.stempel ? { takeshiKurs: opts.stempel } : {}),
    },
  } as never;
}

describe("Takeshi-Kurs: Stempel je Saison", () => {
  const altEnv = { a: process.env.OLY_TAKESHI_KURS, b: process.env.NEXT_PUBLIC_OLY_TAKESHI_KURS };
  afterEach(() => {
    process.env.OLY_TAKESHI_KURS = altEnv.a;
    process.env.NEXT_PUBLIC_OLY_TAKESHI_KURS = altEnv.b;
    if (altEnv.a === undefined) delete process.env.OLY_TAKESHI_KURS;
    if (altEnv.b === undefined) delete process.env.NEXT_PUBLIC_OLY_TAKESHI_KURS;
  });

  it("neues Spiel weit, laufende Saison laeuft ihren Kurs zu Ende, naechste Saison weit (30.11.)", () => {
    expect(takeshiKursFuer(battleSave({ seasonId: "season-1", gebucht: [] }))).toBe("weit");
    expect(takeshiKursFuer(battleSave({ seasonId: "season-2", gebucht: ["md-1", "md-2"] }))).toBe("alt");
    const gestempelt = stempleTakeshiKurs(battleSave({ seasonId: "season-2", gebucht: ["md-1"] })) as { seasonState: { takeshiKurs: unknown } };
    expect(gestempelt.seasonState.takeshiKurs).toEqual({ seasonId: "season-2", regel: "alt" });
    const save = battleSave({ seasonId: "season-2", gebucht: [], stempel: { seasonId: "season-2", regel: "lang" } });
    expect(takeshiKursFuer(save)).toBe("lang");
    // Eine Saison, die schon den Kurs lang gestempelt hat, behaelt ihn (gebuchte Spieltage behalten ihren Kurs); die naechste nimmt weit.
    const lang1 = battleSave({ seasonId: "season-2", gebucht: ["md-1"], stempel: { seasonId: "season-2", regel: "lang" } });
    expect(takeshiKursFuer(lang1)).toBe("lang");
    const naechste = battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-2", regel: "lang" } });
    expect(takeshiKursStempelNachLaden(naechste)).toEqual({ seasonId: "season-3", regel: "weit" });
    expect(takeshiKursStempelNachLaden(naechste, "lang")).toEqual({ seasonId: "season-3", regel: "lang" });
    expect(takeshiKursStempelNachLaden(naechste, "alt")).toEqual({ seasonId: "season-3", regel: "alt" });
  });

  it("idempotent und nur fuer Battle-Spielstaende", () => {
    const g = stempleTakeshiKurs(battleSave({ seasonId: "season-1", gebucht: [] }));
    expect(stempleTakeshiKurs(g)).toBe(g);
    const manager = { scenarioMeta: { gameMode: "manager" }, season: { id: "s1" }, seasonState: { seasonId: "s1", matchdayResults: [] } } as never;
    expect(stempleTakeshiKurs(manager)).toBe(manager);
  });

  it("Schalter alt (neue Saisons) und Notbremse aus-sofort", () => {
    process.env.OLY_TAKESHI_KURS = "alt";
    expect(takeshiKursFuer(battleSave({ seasonId: "season-3", gebucht: [] }))).toBe("alt");
    expect(takeshiKursFuer(battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-3", regel: "lang" } }))).toBe("lang");
    process.env.OLY_TAKESHI_KURS = "aus-sofort";
    expect(takeshiKursFuer(battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-3", regel: "lang" } }))).toBe("alt");
    delete process.env.OLY_TAKESHI_KURS;
    process.env.NEXT_PUBLIC_OLY_TAKESHI_KURS = "alt";
    expect(takeshiKursFuer(battleSave({ seasonId: "season-4", gebucht: [] }))).toBe("alt");
  });

  it("Kader-Umschlag, Bahn-Pod-Umschlag und Anker-Variante", () => {
    const lang = battleSave({ seasonId: "season-1", gebucht: [] });
    const alt = battleSave({ seasonId: "season-2", gebucht: ["md-1"] });
    const lang29 = battleSave({ seasonId: "season-2", gebucht: ["md-1"], stempel: { seasonId: "season-2", regel: "lang" } });
    expect(arenaFormatByDisciplineId(lang, "md-1", "takeshis-castle")?.takeshiKurs).toBe("weit");
    expect(arenaFormatByDisciplineId(lang29, "md-2", "takeshis-castle")?.takeshiKurs).toBe("lang");
    expect(arenaFormatByDisciplineId(alt, "md-2", "takeshis-castle")?.takeshiKurs).toBe("alt");
    expect(arenaFormatByDisciplineId(lang, "md-1", "alle")?.takeshiKurs).toBe("weit");
    // Jede andere Disziplin traegt das Feld nicht (Umschlag Zeichen fuer Zeichen wie vorher).
    expect(arenaFormatByDisciplineId(lang, "md-1", "staffel")?.takeshiKurs).toBeUndefined();
    expect(arenaFormatByDisciplineId(lang, "md-1", "time-trial")?.takeshiKurs).toBeUndefined();
    expect(arenaFormatByDisciplineId(lang, "md-1", "football")).toBeUndefined();
    // Der Bahn-Pod-Runner (Liga-Buchung) bekommt denselben Wert; die Staffel bleibt ohne Umschlag.
    expect(bahnPodFormatUmschlag(alt, "takeshis-castle", "md-2")).toEqual({ takeshiKurs: "alt" });
    expect(bahnPodFormatUmschlag(lang, "takeshis-castle", "md-1")).toEqual({ takeshiKurs: "weit" });
    expect(bahnPodFormatUmschlag(lang29, "takeshis-castle", "md-2")).toEqual({ takeshiKurs: "lang" });
    expect(bahnPodFormatUmschlag(lang, "staffel", "md-1")).toBeUndefined();
    expect(takeshiKursAnkerVariante(alt, "takeshis-castle")).toBe("kursAlt");
    expect(takeshiKursAnkerVariante(lang, "takeshis-castle")).toBeUndefined();
    expect(takeshiKursAnkerVariante(lang29, "takeshis-castle")).toBe("kursLang");
    expect(takeshiKursAnkerVariante(alt, "staffel")).toBeUndefined();
  });
});

describe("Takeshi-Kurs: Anker je Regel", () => {
  it("alter Kurs liest Kopien der bisherigen Anker, der lange Kurs eigene", () => {
    const kalib = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/bahn-pod-referenz.json"), "utf8")).disziplinen;
    for (const k of [2, 3, 4, 5, 6]) {
      expect(resolveBahnPodMargeReferenz("takeshis-castle", k, "kursAlt")).toEqual({ m90: kalib["takeshis-castleKursAlt"].feldgroessen[String(k)].m90 });
      expect(resolveBahnPodSpielerPpReferenz("takeshis-castle", k, "kursAlt")).toMatchObject({
        p50: kalib["takeshis-castleKursAlt"].feldgroessen[String(k)].spieler.p50,
        p995: kalib["takeshis-castleKursAlt"].feldgroessen[String(k)].spieler.p995,
      });
      expect(resolveBahnPodSpielerPpReferenz("takeshis-castle", k)).not.toBeNull();
      // Die Staffel kennt keine Variante: dieselbe Referenz mit und ohne.
      expect(resolveBahnPodMargeReferenz("staffel", k, "kursAlt")).toEqual(resolveBahnPodMargeReferenz("staffel", k));
    }
    for (const k of [2, 3, 5]) {
      expect(ppSkalaAnker("takeshis-castle", k, "kursAlt")).not.toBeNull();
      expect(ergebnisSkalaAnker("takeshis-castle", "pod", k, "kursAlt")).not.toBeNull();
      expect(ppSkalaAnker("takeshis-castle", k, "kursLang")).not.toBeNull();
      expect(ergebnisSkalaAnker("takeshis-castle", "pod", k, "kursLang")).not.toBeNull();
    }
    // Der Kurs lang (29.11.) liest die Anker, die bis 30.11. ohne Suffix standen (Kopie unter `...KursLang`), der Kurs weit die neuen.
    for (const k of [2, 3, 4, 5, 6]) {
      expect(resolveBahnPodSpielerPpReferenz("takeshis-castle", k, "kursLang")).toMatchObject({
        p50: kalib["takeshis-castleKursLang"].feldgroessen[String(k)].spieler.p50,
        p995: kalib["takeshis-castleKursLang"].feldgroessen[String(k)].spieler.p995,
      });
      expect(resolveBahnPodSpielerPpReferenz("takeshis-castle", k)).toMatchObject({
        p50: kalib["takeshis-castle"].feldgroessen[String(k)].spieler.p50,
      });
    }
  });
});

describe("Takeshi-Kurs im Motor", () => {
  let A: Arena;
  beforeAll(async () => {
    ({ A } = await oeffne());
  }, 60_000);

  it("Motor-Konstanten = TS-Quelle, Vorgabe weit", () => {
    const { konstante } = A.takeshiKurs(null);
    for (const r of ["alt", "lang", "weit"] as const) {
      expect(konstante[r]!.faktor).toBe(TAKESHI_KURS_PARAMETER[r].faktor);
      expect(konstante[r]!.fallen).toBe(TAKESHI_KURS_PARAMETER[r].fallen);
      expect(konstante[r]!.nervenNorm ?? 1).toBe(TAKESHI_KURS_PARAMETER[r].nervenNorm);
    }
    expect(A.takeshiKursStand().waehlt.regel).toBe("weit");
  });

  it("Rueckweg lang ueber den Messhebel bit-identisch zum Kurs vom 29.11.", () => {
    A.takeshiKurs("lang");
    try {
      SAATEN.forEach((s, i) => expect(h(A.spiele("takeshis-castle", s))).toBe(LANG_SPIELE[i]));
      expect(h(A.spieleBahnPod("takeshis-castle", vierKader(), "save:s1:md7:takeshis-castle", null, { formSaat: "save:s1:md7:takeshis-castle" }))).toBe(LANG_POD);
    } finally {
      A.takeshiKurs(null);
    }
  }, 120_000);

  it("Rueckweg ueber den Messhebel bit-identisch zum alten Kurs", () => {
    A.takeshiKurs("alt");
    try {
      SAATEN.forEach((s, i) => expect(h(A.spiele("takeshis-castle", s))).toBe(ALT_SPIELE[i]));
      expect(h(A.spieleBahnPod("takeshis-castle", vierKader(), "save:s1:md7:takeshis-castle", null, { formSaat: "save:s1:md7:takeshis-castle" }))).toBe(ALT_POD);
    } finally {
      A.takeshiKurs(null);
    }
  }, 120_000);

  it("langer Kurs: 24 Fallen in derselben Dichte je Meter, Route so lang wie die Strecke, Burgpunkte auf der alten Skala", () => {
    A.takeshiKurs("lang");
    const stand = A.takeshiKursStand();
    const p = TAKESHI_KURS_PARAMETER.lang;
    expect(stand.waehlt.regel).toBe("lang");
    expect(stand.hindernisse).toHaveLength(p.fallen);
    // Abstand je Meter (Anteil x Faktor) wie auf dem Grundkurs (0,07), die letzte Falle 0,04 alter Strecke vor dem Tor.
    const abstaende = stand.hindernisse.slice(1).map((x, i) => (x - stand.hindernisse[i]!) * p.faktor);
    for (const a of abstaende) expect(a).toBeGreaterThan(0.065), expect(a).toBeLessThan(0.075);
    expect(stand.hindernisse[stand.hindernisse.length - 1]!).toBeCloseTo((p.faktor - 0.04) / p.faktor, 3);
    // Die Burgpunkte bleiben auf der alten Skala: der beste Laeufer liegt in derselben Groessenordnung wie auf dem Grundkurs.
    const lang = Math.max(...A.spieleBahn("takeshis-castle", 7).boxscore.map((b) => b.wert));
    A.takeshiKurs("alt");
    const alt = Math.max(...A.spieleBahn("takeshis-castle", 7).boxscore.map((b) => b.wert));
    A.takeshiKurs(null);
    expect(lang / alt).toBeGreaterThan(0.7);
    expect(lang / alt).toBeLessThan(1.3);
  }, 120_000);

  it("Route: Bogenlaenge ~ Faktor x alte Route (Figuren laufen in Pixeln so schnell wie vorher), kein Abschnitt kreuzt", () => {
    const quelle = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");
    const roh = quelle.match(/const TK_ROUTE_LANG=Object\.freeze\((\[\[[\s\S]*?\]\])\);/);
    expect(roh).not.toBeNull();
    const lang = JSON.parse(roh![1]!.replace(/\s+/g, "")) as Array<[number, number]>;
    const altRoh = quelle.match(/route:(\[\[0\.04,0\.80\][\s\S]*?\]\]),\s*routeBreite/);
    expect(altRoh).not.toBeNull();
    const alt = JSON.parse(altRoh![1]!.replace(/\s+/g, "")) as Array<[number, number]>;
    // Dieselbe Catmull-Rom-Tabelle wie routeTabelle() im Motor (1240 x 470, 24 Stuetzpunkte je Abschnitt).
    const tabelle = (route: Array<[number, number]>) => {
      const P = route.map(([fx, fy]) => ({ x: fx * 1240, y: fy * 470 }));
      const at = (i: number) => P[Math.max(0, Math.min(P.length - 1, i))]!;
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < P.length - 1; i++) {
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
        for (let k = 0; k < 24; k++) {
          const t = k / 24, t2 = t * t, t3 = t2 * t;
          pts.push({
            x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
            y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
          });
        }
      }
      pts.push(P[P.length - 1]!);
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
      return { pts, cum, len: cum[cum.length - 1]! };
    };
    const L = tabelle(lang), R = tabelle(alt);
    const tempo = L.len / (TAKESHI_KURS_PARAMETER.lang.faktor * R.len);
    expect(tempo).toBeGreaterThan(0.97);
    expect(tempo).toBeLessThan(1.08);
    // Abstand zwischen zwei Stellen, die auf der Route mehr als 260 px auseinanderliegen: mindestens 120 px (Route 56 px breit).
    let min = Infinity;
    for (let i = 0; i < L.pts.length; i++) for (let j = i + 1; j < L.pts.length; j++) {
      if (L.cum[j]! - L.cum[i]! < 260) continue;
      min = Math.min(min, Math.hypot(L.pts[i]!.x - L.pts[j]!.x, L.pts[i]!.y - L.pts[j]!.y));
    }
    expect(min).toBeGreaterThan(120);
  });
});

describe("Takeshi-Kurs ueber den Kader-Umschlag (gezeigt = gebucht)", () => {
  it("Umschlag alt = alter Kurs, Umschlag lang = Kurs vom 29.11., Umschlag weit = Kurs weit", async () => {
    const { A: alt, kontext: k1 } = await oeffne({ takeshiKurs: "alt" });
    try {
      expect(alt.takeshiKursStand().waehlt.regel).toBe("alt");
      expect(h(alt.spiele("takeshis-castle", 1))).toBe(ALT_SPIELE[0]);
    } finally {
      (k1 as { aufraeumen?: () => void }).aufraeumen?.();
    }
    const { A: lang, kontext: k2 } = await oeffne({ takeshiKurs: "lang" });
    try {
      expect(lang.takeshiKursStand().waehlt.regel).toBe("lang");
      expect(h(lang.spiele("takeshis-castle", 1))).toBe(LANG_SPIELE[0]);
    } finally {
      (k2 as { aufraeumen?: () => void }).aufraeumen?.();
    }
    const { A: weit, kontext: k3 } = await oeffne({ takeshiKurs: "weit" });
    try {
      expect(weit.takeshiKursStand().waehlt.regel).toBe("weit");
      expect(h(weit.spiele("takeshis-castle", 1))).not.toBe(LANG_SPIELE[0]);
    } finally {
      (k3 as { aufraeumen?: () => void }).aufraeumen?.();
    }
  }, 120_000);
});

describe("Takeshi-Kurs: Schalter bis in den Container und den Browser", () => {
  it("compose, Dockerfile und Image-Workflow reichen OLY_TAKESHI_KURS / NEXT_PUBLIC_OLY_TAKESHI_KURS durch", () => {
    const compose = readFileSync(path.join(WURZEL, "deploy/hetzner/docker-compose.yml"), "utf8");
    const docker = readFileSync(path.join(WURZEL, "Dockerfile"), "utf8");
    const wf = readFileSync(path.join(WURZEL, ".github/workflows/oly-image.yml"), "utf8");
    expect(compose).toContain("OLY_TAKESHI_KURS: ${OLY_TAKESHI_KURS:-}");
    expect(compose).toContain("NEXT_PUBLIC_OLY_TAKESHI_KURS: ${NEXT_PUBLIC_OLY_TAKESHI_KURS:-${OLY_TAKESHI_KURS:-}}");
    expect(docker).toContain("ENV NEXT_PUBLIC_OLY_TAKESHI_KURS=$NEXT_PUBLIC_OLY_TAKESHI_KURS");
    expect(wf).toContain("NEXT_PUBLIC_OLY_TAKESHI_KURS=");
  });
});
