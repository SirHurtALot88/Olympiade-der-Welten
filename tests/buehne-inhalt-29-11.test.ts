import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  BUEHNE_INHALT_BLOCK_LAENGE,
  BUEHNE_INHALT_BLOECKE,
  BUEHNE_INHALT_DISZIPLINEN,
  buehneInhaltAnkerVariante,
  buehneInhaltFuer,
  buehneInhaltStempelNachLaden,
  stempleShowcaseFormat,
  stempleSpeedSchachFormat,
  stempleWettessenFormat,
} from "@/lib/resolve/buehne-inhalt";
import { arenaPpsQuantile, ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";
import { ppSkalaAnker } from "@/lib/resolve/pp-skala";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";

/**
 * BUEHNE MEHR INHALT (29.11., docs/design/buehne-mehr-inhalt-29-11.md): Showcase drei Auftrittsrunden, Wettessen drei Gaenge,
 * Speed-Schach drei Partien je Brett.
 *
 *  1. STEMPEL je Disziplin: neues Spiel / neue Saison "neu", laufende Saison ohne Stempel "alt", Schalter und Notbremse je Disziplin.
 *  2. UMSCHLAG, EINGABE-HASH, ANKER-VARIANTE: nur die drei Disziplinen; die alte Regel liest die alten Referenzen und Anker.
 *  3. RUECKWEG BIT-IDENTISCH: `buehneInhalt("alt")` und der Umschlag "alt" rechnen wie der Motor vor der Aenderung (BUEHNE-INHALT-ALT).
 *  4. DREI BLOECKE: alle Runden werden gezeigt (kein abgeschnittenes Spiel), Uhr je Partie, Mauer je Gang, Zwischenstand-Pausen.
 *  5. EIN MASS (Speed-Schach): das Brett gewinnt, wer mehr Partiepunkte hat; Gleichstand = Remis; der Seitenstand sind die Brettpunkte.
 */

type Teilnehmer = {
  n: string; seite: number; brett: number | null; gezeigt: number; runden: number; summe: number; rundenSumme: number;
  partien?: Array<{ nr: number; vorteil: number; ergebnis: number; wie: string; remisZug: number | null; stand: [number, number] }>;
  matchPunkte?: number; vorteil?: number; uhr?: number[]; gang?: number[];
};
type Sonde = { bloecke: number; rundenN: number; done: boolean; simT: number; grenzen: number; pausen: number; seiten: [number, number]; teilnehmer: Teilnehmer[] };
type Arena = {
  buehneInhalt: (r: unknown) => unknown;
  buehneInhaltStand: () => Record<string, { regel: string; bloecke: number; rundenN: number }>;
  buehneInhaltSonde: (d: string, saat: number) => Sonde;
  spiele: (d: string, saat: number) => unknown;
  spieleBuehneDuell: (d: string, saat: number) => { seiten: [number, number] };
  spieleBuehneAuftritt: (d: string, saat: number) => { seiten: [number, number] };
  wertungsModus: (r: unknown) => unknown;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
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

// Die GESAMT-Zeilen auf main vor dem 29.11. (e27ce647f22b), Saaten 1 / 7 / 42 -- heute BUEHNE-INHALT-ALT.
const SAATEN = [1, 7, 42];
const ALT_SPIELE: Record<string, string[]> = {
  showcase: ["61d876cfb0e4", "a19a14556e7e", "338774e3897f"],
  wettessen: ["e25d2895ca88", "52f8fc3af9bf", "cf9a67ac0500"],
  "speed-schach": ["4ede70b54ce8", "8038d7d0246b", "141084772a5a"],
};
const ALT_DUELL_SCHACH = ["fb574a20938b", "94652c8f11f5", "eef80a947a54"];
// WERTUNGSMODUS-HEUTE-Zeilen (gebuchter Seitenstand) vor dem 29.11.
const ALT_AUFTRITT: Record<string, string[]> = {
  showcase: ["d6a868708e75", "7f03b6c2fc22", "9d8831432893"],
  wettessen: ["ac4ee8c79508", "55c52f7f221d", "fef30e9d5e64"],
};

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

type Regel = { seasonId: string; regel: "alt" | "neu" };
function battleSave(opts: { seasonId: string; gebucht: string[]; stempel?: Partial<Record<"showcaseFormat" | "wettessenFormat" | "speedSchachFormat", Regel>> }) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: opts.seasonId, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: opts.seasonId,
      matchdayResults: opts.gebucht.map((matchdayId) => ({ seasonId: opts.seasonId, matchdayId })),
      ...(opts.stempel ?? {}),
    },
  } as never;
}

const ENV = ["OLY_SHOWCASE_FORMAT", "OLY_WETTESSEN_FORMAT", "OLY_SPEED_SCHACH_FORMAT"].flatMap((n) => [n, `NEXT_PUBLIC_${n}`]);

describe("Buehne mehr Inhalt: Stempel je Disziplin", () => {
  const vorher = Object.fromEntries(ENV.map((n) => [n, process.env[n]]));
  afterEach(() => {
    for (const n of ENV) {
      if (vorher[n] === undefined) delete process.env[n];
      else process.env[n] = vorher[n];
    }
  });

  it("neues Spiel drei Bloecke, laufende Saison spielt den Einzelblock zu Ende, naechste Saison drei Bloecke", () => {
    for (const d of BUEHNE_INHALT_DISZIPLINEN) {
      expect(buehneInhaltFuer(battleSave({ seasonId: "season-1", gebucht: [] }), d)).toBe("neu");
      expect(buehneInhaltFuer(battleSave({ seasonId: "season-2", gebucht: ["md-1"] }), d)).toBe("alt");
      const naechste = battleSave({ seasonId: "season-3", gebucht: [], stempel: { showcaseFormat: { seasonId: "season-2", regel: "alt" } } });
      expect(buehneInhaltStempelNachLaden(naechste, d, "neu")).toEqual({ seasonId: "season-3", regel: "neu" });
    }
    const g = stempleSpeedSchachFormat(stempleWettessenFormat(stempleShowcaseFormat(battleSave({ seasonId: "season-2", gebucht: ["md-1"] })))) as {
      seasonState: Record<string, unknown>;
    };
    expect(g.seasonState.showcaseFormat).toEqual({ seasonId: "season-2", regel: "alt" });
    expect(g.seasonState.wettessenFormat).toEqual({ seasonId: "season-2", regel: "alt" });
    expect(g.seasonState.speedSchachFormat).toEqual({ seasonId: "season-2", regel: "alt" });
    // Ein gesetzter Stempel bleibt, auch wenn spaeter Spieltage gebucht werden.
    const s = battleSave({ seasonId: "season-2", gebucht: ["md-1"], stempel: { wettessenFormat: { seasonId: "season-2", regel: "neu" } } });
    expect(buehneInhaltFuer(s, "wettessen")).toBe("neu");
    expect(buehneInhaltFuer(s, "showcase")).toBe("alt");
  });

  it("idempotent und nur fuer Battle-Spielstaende", () => {
    const g = stempleShowcaseFormat(battleSave({ seasonId: "season-1", gebucht: [] }));
    expect(stempleShowcaseFormat(g)).toBe(g);
    const manager = { scenarioMeta: { gameMode: "manager" }, season: { id: "s1" }, seasonState: { seasonId: "s1", matchdayResults: [] } } as never;
    expect(stempleWettessenFormat(manager)).toBe(manager);
  });

  it("Schalter je Disziplin: alt (neue Saisons) und Notbremse aus-sofort, Browser-Variante zuerst", () => {
    process.env.OLY_WETTESSEN_FORMAT = "alt";
    expect(buehneInhaltFuer(battleSave({ seasonId: "season-3", gebucht: [] }), "wettessen")).toBe("alt");
    expect(buehneInhaltFuer(battleSave({ seasonId: "season-3", gebucht: [] }), "showcase")).toBe("neu");
    const neuGestempelt = battleSave({ seasonId: "season-3", gebucht: [], stempel: { wettessenFormat: { seasonId: "season-3", regel: "neu" } } });
    expect(buehneInhaltFuer(neuGestempelt, "wettessen")).toBe("neu");
    process.env.OLY_WETTESSEN_FORMAT = "aus-sofort";
    expect(buehneInhaltFuer(neuGestempelt, "wettessen")).toBe("alt");
    process.env.NEXT_PUBLIC_OLY_SPEED_SCHACH_FORMAT = "alt";
    process.env.OLY_SPEED_SCHACH_FORMAT = "neu";
    expect(buehneInhaltFuer(battleSave({ seasonId: "season-3", gebucht: [] }), "speed-schach")).toBe("alt");
  });
});

describe("Buehne mehr Inhalt: Umschlag, Eingabe-Hash, Anker", () => {
  const neu = battleSave({ seasonId: "season-1", gebucht: [] });
  const alt = battleSave({ seasonId: "season-2", gebucht: ["md-1"] });

  it("Umschlag nur fuer die drei Disziplinen (und 'alle')", () => {
    // (Der Wertungsmodus der Saison kann zusaetzlich mitreisen, s. lib/resolve/wertungs-modus.ts.)
    expect(arenaFormatByDisciplineId(neu, "md-1", "showcase")?.showcase).toBe("neu");
    expect(arenaFormatByDisciplineId(alt, "md-2", "wettessen")).toMatchObject({ wettessen: "alt" });
    expect(arenaFormatByDisciplineId(neu, "md-1", "speed-schach")).toMatchObject({ speedSchach: "neu" });
    const a = arenaFormatByDisciplineId(neu, "md-1", "alle");
    expect(a?.showcase).toBe("neu");
    expect(a?.wettessen).toBe("neu");
    expect(a?.speedSchach).toBe("neu");
    expect(arenaFormatByDisciplineId(neu, "md-1", "football")).toBeUndefined();
    expect(arenaFormatByDisciplineId(neu, "md-1", "fechten")?.showcase).toBeUndefined();
  });

  it("Eingabe-Hash: nur die drei Disziplinen tragen die Regel (jede andere behaelt ihren Hash)", () => {
    const quelle = readFileSync(path.resolve("lib/battle/arena-eingabe-hash.ts"), "utf8");
    expect(quelle).toContain("...(istBuehneInhaltDisziplin(input.disciplineId) ? { buehneInhalt: buehneInhaltFuer(input.gameState, input.disciplineId, input.matchdayId) } : {})");
  });

  it("Anker je Regel: der Einzelblock liest die bisherigen Werte, drei Bloecke die skalierten", () => {
    expect(buehneInhaltAnkerVariante(alt, "showcase")).toBe("inhaltAlt");
    expect(buehneInhaltAnkerVariante(neu, "showcase")).toBeUndefined();
    expect(buehneInhaltAnkerVariante(alt, "tennis")).toBeUndefined();
    for (const d of BUEHNE_INHALT_DISZIPLINEN) {
      for (const n of [2, 3, 4, 5, 6]) {
        expect(ppSkalaAnker(d, n, "inhaltAlt")).toEqual(ppSkalaAnker(d, n));
        const qNeu = arenaPpsQuantile(d, n, "feld", "neu")!, qAlt = arenaPpsQuantile(d, n, "feld", "alt")!;
        const p50 = (q: typeof qNeu) => q.find(([l]) => l === 0.5)![1];
        // Rohwert ~ dreimal so gross (Summe ueber drei Bloecke), gemessen 2,9-3,1.
        expect(p50(qNeu) / p50(qAlt)).toBeGreaterThan(2.7);
        expect(p50(qNeu) / p50(qAlt)).toBeLessThan(3.3);
      }
      expect(ergebnisSkalaAnker(d, "duell", 4, "inhaltAlt")).not.toBeNull();
      // Gleicher RANG in der Verteilung -> gleiche PP: der Median-Rohwert jeder Regel bringt dieselben PP.
      const p50Alt = arenaPpsQuantile(d, 4, "feld", "alt")!.find(([l]) => l === 0.5)![1];
      const p50Neu = arenaPpsQuantile(d, 4, "feld", "neu")!.find(([l]) => l === 0.5)![1];
      const ppAlt = ppFuerArenaBoxscoreEintrag({ disciplineId: d, wert: p50Alt, playerCount: 4, ppSkala: "an", regel: "alt" });
      const ppNeu = ppFuerArenaBoxscoreEintrag({ disciplineId: d, wert: p50Neu, playerCount: 4, ppSkala: "an", regel: "neu" });
      expect(ppNeu).toBeCloseTo(ppAlt, 1);
    }
    // Showcase-Marge in Punkten waechst etwa um den Faktor 3; Speed-Schach (Brettpunkte) bleibt gleich.
    const sNeu = ergebnisSkalaAnker("showcase", "duell", null)!, sAlt = ergebnisSkalaAnker("showcase", "duell", null, "inhaltAlt")!;
    expect(sNeu.knoten[6]! / sAlt.knoten[6]!).toBeGreaterThan(2.5);
    expect(ergebnisSkalaAnker("speed-schach", "duell", 4)).toEqual(ergebnisSkalaAnker("speed-schach", "duell", 4, "inhaltAlt"));
    expect(ergebnisSkalaAnker("showcase", "duell", 4, "modusAndersInhaltAlt")).toEqual(ergebnisSkalaAnker("showcase", "duell", 4, "modusAnders"));
  });
});

describe("Buehne mehr Inhalt im Motor", () => {
  let A: Arena;
  beforeAll(async () => {
    ({ A } = await oeffne());
  }, 60_000);

  it("Motor-Konstanten = TS-Quelle, Vorgabe ohne Umschlag: drei Bloecke", () => {
    // Die Dauer-Regel (30.11., Blockzahl nach k) hat eine eigene Pruefung (dauer-nach-kadergroesse-30-11.test.ts); hier der Stand davor.
    (A as unknown as { dauerBloecke: (r: unknown) => void }).dauerBloecke("alt");
    for (const d of BUEHNE_INHALT_DISZIPLINEN) A.spiele(d, 1);
    const st = A.buehneInhaltStand();
    for (const d of BUEHNE_INHALT_DISZIPLINEN) {
      expect(st[d]!.regel).toBe("neu");
      expect(st[d]!.bloecke).toBe(BUEHNE_INHALT_BLOECKE.neu);
      expect(st[d]!.rundenN).toBe(BUEHNE_INHALT_BLOCK_LAENGE[d] * BUEHNE_INHALT_BLOECKE.neu);
    }
    A.buehneInhalt("alt");
    A.spiele("showcase", 1);
    expect(A.buehneInhaltStand().showcase!.rundenN).toBe(BUEHNE_INHALT_BLOCK_LAENGE.showcase);
    A.buehneInhalt(null);
    (A as unknown as { dauerBloecke: (r: unknown) => void }).dauerBloecke(null);
  });

  it("Rueckweg ueber den Messhebel bit-identisch zum Einzelblock", () => {
    // Showcase rechnet hier die alte Talentshow (Doppelbuehne S2, 18.12.: Rueckweg OLY_SHOWCASE=alt, Messhebel showcaseRegel("alt")); die Einzelblock-Werte stammen aus der Zeit davor.
    const scRegel = (A as unknown as { showcaseRegel: (r: unknown) => void }).showcaseRegel;
    scRegel("alt");
    A.buehneInhalt("alt");
    try {
      SAATEN.forEach((s, i) => {
        for (const d of BUEHNE_INHALT_DISZIPLINEN) expect(h(A.spiele(d, s))).toBe(ALT_SPIELE[d]![i]);
        expect(h(A.spieleBuehneDuell("speed-schach", s))).toBe(ALT_DUELL_SCHACH[i]);
        for (const d of ["showcase", "wettessen"]) expect(h(A.spieleBuehneAuftritt(d, s))).toBe(ALT_AUFTRITT[d]![i]);
      });
    } finally {
      A.buehneInhalt(null);
      scRegel(null);
    }
  }, 120_000);

  it("drei Bloecke: jede Runde wird gezeigt, Summe = Seitenstand (Team-Score), zwei Zwischenstand-Pausen", () => {
    (A as unknown as { dauerBloecke: (r: unknown) => void }).dauerBloecke("alt");
    // Showcase: alte Talentshow (Acts nacheinander), die Doppelbuehne hat eigene Pruefungen (showcase-doppelbuehne-s2.test.ts)
    (A as unknown as { showcaseRegel: (r: unknown) => void }).showcaseRegel("alt");
    for (const d of ["showcase", "wettessen"]) {
      const s = A.buehneInhaltSonde(d, 7);
      expect(s.done).toBe(true);
      expect(s.bloecke).toBe(3);
      for (const t of s.teilnehmer) {
        expect(t.gezeigt).toBe(s.rundenN);
        expect(t.summe).toBe(t.rundenSumme);
      }
      const summe = (seite: number) => s.teilnehmer.filter((t) => t.seite === seite).reduce((a, t) => a + t.summe, 0);
      expect(s.seiten).toEqual([summe(0), summe(1)]);
      expect(s.pausen).toBe(2);
      // Spieldauer bei Tempo 1x: 180-360 s (Sim-Zeit = Anzeige, keine Dehnung).
      expect(s.simT).toBeGreaterThan(180);
      expect(s.simT).toBeLessThan(360);
    }
    (A as unknown as { showcaseRegel: (r: unknown) => void }).showcaseRegel(null);
  }, 120_000);

  it("Wettessen: jeder Gang hat seine eigene Mauer (Fuellstand beginnt je Gang bei null)", () => {
    const s = A.buehneInhaltSonde("wettessen", 42);
    for (const t of s.teilnehmer) {
      expect(t.gang).toEqual([...Array(10).fill(0), ...Array(10).fill(1), ...Array(10).fill(2)]);
    }
  }, 60_000);

  it("Speed-Schach: drei Partien je Brett, Uhr je Partie, Brett nach Partiepunkten, Gleichstand = Remis", () => {
    for (const saat of SAATEN) {
      const s = A.buehneInhaltSonde("speed-schach", saat);
      expect(s.done).toBe(true);
      const heim = s.teilnehmer.filter((t) => t.seite === 0 && t.brett != null);
      let brettpunkte0 = 0, brettpunkte1 = 0;
      for (const a of heim) {
        const b = s.teilnehmer.find((t) => t.seite === 1 && t.brett === a.brett)!;
        expect(a.gezeigt).toBe(30);
        expect(a.partien).toHaveLength(3);
        // Uhr: zu Beginn jeder Partie wieder voll (180 s minus der erste Zug), innerhalb einer Partie faellt sie nur.
        for (const start of [0, 10, 20]) {
          expect(a.uhr![start]!).toBeGreaterThan(100);
          for (let i = start + 1; i < start + 10; i++) expect(a.uhr![i]!).toBeLessThanOrEqual(a.uhr![i - 1]!);
        }
        const pa = a.partien!.reduce((x, p) => x + p.ergebnis, 0);
        const pb = b.partien!.reduce((x, p) => x + p.ergebnis, 0);
        expect(pa + pb).toBe(3);
        expect(a.matchPunkte).toBe(pa);
        expect(Math.sign(a.vorteil!)).toBe(Math.sign(pa - pb));
        const brett = pa > pb ? 1 : pa < pb ? 0 : 0.5;
        brettpunkte0 += brett; brettpunkte1 += 1 - brett;
        for (const p of a.partien!) expect([0, 0.5, 1]).toContain(p.ergebnis);
      }
      expect(s.seiten).toEqual([brettpunkte0, brettpunkte1]);
      expect(A.spieleBuehneDuell("speed-schach", saat).seiten).toEqual(s.seiten);
      // Zwei Partiewechsel je Welle (zwei Bretter gleichzeitig, 23.12.) -> zwei Pausen je Welle.
      expect(s.pausen).toBe(2 * Math.ceil(heim.length / 2));
      expect(s.simT).toBeGreaterThan(180);
      expect(s.simT).toBeLessThan(360);
    }
  }, 120_000);

  it("Wertungsmodus: Showcase/Wettessen in Solo-Duellen zaehlen gewonnene Paarungen nach der Summe aller drei Bloecke", () => {
    A.wertungsModus("anders");
    try {
      for (const d of ["showcase", "wettessen"]) {
        const s = A.buehneInhaltSonde(d, 7);
        const w = (seite: number) => s.teilnehmer.filter((t) => t.seite === seite).map((t) => t.summe).sort((x, y) => y - x);
        const a = w(0), b = w(1);
        let p0 = 0;
        for (let i = 0; i < Math.min(a.length, b.length); i++) p0 += a[i]! > b[i]! ? 1 : a[i]! < b[i]! ? 0 : 0.5;
        expect(s.seiten[0]).toBe(p0);
        expect(A.spieleBuehneAuftritt(d, 7).seiten).toEqual(s.seiten);
      }
    } finally {
      A.wertungsModus(null);
    }
  }, 120_000);
});

describe("Buehne mehr Inhalt ueber den Kader-Umschlag (gezeigt = gebucht)", () => {
  it("Umschlag alt = Einzelblock, Umschlag neu = drei Bloecke", async () => {
    const { A: alt, kontext: k1 } = await oeffne({ showcase: "alt", wettessen: "alt", speedSchach: "alt" });
    try {
      expect(h(alt.spiele("showcase", 1))).toBe(ALT_SPIELE.showcase![0]);
      expect(h(alt.spieleBuehneDuell("speed-schach", 1))).toBe(ALT_DUELL_SCHACH[0]);
      expect(alt.buehneInhaltStand().wettessen!.regel).toBe("alt");
    } finally {
      (k1 as { aufraeumen?: () => void }).aufraeumen?.();
    }
    const { A: neu, kontext: k2 } = await oeffne({ showcase: "neu", wettessen: "alt", speedSchach: "neu" });
    try {
      expect(neu.buehneInhaltStand().showcase!.regel).toBe("neu");
      expect(neu.buehneInhaltStand().wettessen!.regel).toBe("alt");
      expect(h(neu.spiele("showcase", 1))).not.toBe(ALT_SPIELE.showcase![0]);
      expect(h(neu.spiele("wettessen", 1))).toBe(ALT_SPIELE.wettessen![0]);
    } finally {
      (k2 as { aufraeumen?: () => void }).aufraeumen?.();
    }
  }, 120_000);
});

describe("Deploy: Schalter in compose, Dockerfile und Image-Workflow", () => {
  it("alle drei Schalter als Laufzeit-Variable und NEXT_PUBLIC-Build-Arg", () => {
    const compose = readFileSync(path.resolve("deploy/hetzner/docker-compose.yml"), "utf8");
    const docker = readFileSync(path.resolve("Dockerfile"), "utf8");
    const wf = readFileSync(path.resolve(".github/workflows/oly-image.yml"), "utf8");
    for (const n of ["OLY_SHOWCASE_FORMAT", "OLY_WETTESSEN_FORMAT", "OLY_SPEED_SCHACH_FORMAT"]) {
      expect(compose).toContain(`      ${n}: \${${n}:-}`);
      expect(compose).toContain(`NEXT_PUBLIC_${n}: \${NEXT_PUBLIC_${n}:-\${${n}:-}}`);
      expect(docker).toContain(`ARG NEXT_PUBLIC_${n}=""`);
      expect(wf).toContain(`NEXT_PUBLIC_${n}=\${{ vars.${n} }}`);
    }
  });
});
