import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  kampfAnkerVariante,
  kampfRegelFuer,
  kampfRegelStempelNachLaden,
  stempleKampfRegel,
} from "@/lib/resolve/kampf-regel";
import { resolveMiniDmFfaMargeReferenz, resolveMiniDmFfaSpielerPpReferenz } from "@/lib/resolve/mini-dm-pod-resolve";
import { ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";
import { ppSkalaAnker } from "@/lib/resolve/pp-skala";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";

/**
 * KAMPF-ZIELWAHL TDM / MINI-DM (28.11., docs/design/kampf-tdm-minidm-28-11.md).
 *
 *  1. STEMPEL: neues Spiel / neue Saison "neu", laufende Saison ohne Stempel "alt", Schalter und Notbremse.
 *  2. RUECKWEG BIT-IDENTISCH: `kampfRegel("alt")` rechnet TDM-Gefecht und Mini-DM-FFA wie der Motor vor der Aenderung
 *     (Fingerabdruck-Zeilen `spieleTdmGefecht/alt`, `spiele tdm/alt`, `miniDmFfaEvent/alt`).
 *  3. NEUE REGEL: Orte im Protokoll, nur wer in Reichweite steht, schlaegt; niemand steht auf einem anderen; Mini-DM kennt
 *     Orte je Takt und die alte Gang-Up-Falle (Schwachstelle im ersten Takt) ist weg.
 *  4. ANKER JE REGEL: alte Regel liest die alten Referenzen und Anker.
 */

type Arena = {
  kampfRegel: (r: unknown) => unknown;
  gastRueckfall: (r: unknown) => unknown;
  spieleTdmGefecht: (d: string, saat: number) => unknown;
  spiele: (d: string, saat: number) => unknown;
  miniDmFfaEvent: (teams: unknown[], saat: number, platz: unknown, opt: Record<string, unknown>) => MdffaEvent;
  tdmGefechtSonde: (kader: unknown[], opt: Record<string, unknown>) => { events: Array<{ teilnehmer: unknown[] }> };
};
type MdffaEvent = {
  runden: Array<{ start?: Array<{ side: number; x: number; y: number }>; takte: Array<{ t: number; ereignisse: Array<{ typ: string; wer?: number; ziel?: number }>; stand: Array<{ side: number; x?: number; y?: number; raus: boolean }> }> }>;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{
  heim: Array<{ d: Record<string, number> }>;
  gast: Array<{ d: Record<string, number> }>;
}>;
const vierKader = [familie[0]!.heim, familie[0]!.gast, familie[1]!.heim, familie[1]!.gast];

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

// Ohne Umschlag wie der Fingerabdruck (scripts/pruefe-wertung-fingerabdruck.mjs --node): Motor mit seinem eigenen Beispielkader.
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

function battleSave(opts: { seasonId: string; gebucht: string[]; stempel?: { seasonId: string; regel: "alt" | "neu" } }) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: opts.seasonId, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: opts.seasonId,
      matchdayResults: opts.gebucht.map((matchdayId) => ({ seasonId: opts.seasonId, matchdayId })),
      ...(opts.stempel ? { kampfRegel: opts.stempel } : {}),
    },
  } as never;
}

describe("Kampf-Regel: Stempel je Saison", () => {
  const altEnv = { a: process.env.OLY_KAMPF_REGEL, b: process.env.NEXT_PUBLIC_OLY_KAMPF_REGEL };
  afterEach(() => {
    process.env.OLY_KAMPF_REGEL = altEnv.a;
    process.env.NEXT_PUBLIC_OLY_KAMPF_REGEL = altEnv.b;
    if (altEnv.a === undefined) delete process.env.OLY_KAMPF_REGEL;
    if (altEnv.b === undefined) delete process.env.NEXT_PUBLIC_OLY_KAMPF_REGEL;
  });

  it("neues Spiel (nichts gebucht) rechnet neu, eine laufende Saison ohne Stempel alt", () => {
    expect(kampfRegelFuer(battleSave({ seasonId: "season-1", gebucht: [] }))).toBe("neu");
    expect(kampfRegelFuer(battleSave({ seasonId: "season-2", gebucht: ["md-1", "md-2"] }))).toBe("alt");
    const gestempelt = stempleKampfRegel(battleSave({ seasonId: "season-2", gebucht: ["md-1"] })) as { seasonState: { kampfRegel: unknown } };
    expect(gestempelt.seasonState.kampfRegel).toEqual({ seasonId: "season-2", regel: "alt" });
  });

  it("ein gueltiger Stempel bleibt; der naechste Saisonwechsel stempelt neu", () => {
    const save = battleSave({ seasonId: "season-2", gebucht: ["md-1"], stempel: { seasonId: "season-2", regel: "neu" } });
    expect(kampfRegelFuer(save)).toBe("neu");
    expect(stempleKampfRegel(save)).toBe(save);
    const naechste = battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-2", regel: "alt" } });
    expect(kampfRegelStempelNachLaden(naechste, "neu")).toEqual({ seasonId: "season-3", regel: "neu" });
  });

  it("Rueckweg OLY_KAMPF_REGEL=alt fuer neue Saisons, Notbremse aus-sofort sofort", () => {
    process.env.OLY_KAMPF_REGEL = "alt";
    expect(kampfRegelFuer(battleSave({ seasonId: "season-3", gebucht: [] }))).toBe("alt");
    expect(kampfRegelFuer(battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-3", regel: "neu" } }))).toBe("neu");
    process.env.OLY_KAMPF_REGEL = "aus-sofort";
    expect(kampfRegelFuer(battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-3", regel: "neu" } }))).toBe("alt");
  });

  it("Kader-Umschlag und Anker-Variante", () => {
    const neu = battleSave({ seasonId: "season-1", gebucht: [] });
    const alt = battleSave({ seasonId: "season-2", gebucht: ["md-1"] });
    expect(arenaFormatByDisciplineId(neu, "md-1", "tdm")).toMatchObject({ kampf: "neu", dauer: "neu2" });
    expect(arenaFormatByDisciplineId(alt, "md-2", "mini-dm")).toMatchObject({ kampf: "alt", dauer: "alt" });
    expect(arenaFormatByDisciplineId(neu, "md-1", "mini-dm")).toMatchObject({ kampf: "neu", dauer: "neu2" });
    expect(arenaFormatByDisciplineId(neu, "md-1", "alle")?.kampf).toBe("neu");
    expect(kampfAnkerVariante(alt, "tdm")).toBe("kampfAlt");
    expect(kampfAnkerVariante(neu, "tdm")).toBeUndefined();
    expect(kampfAnkerVariante(alt, "basketball")).toBeUndefined();
  });

  it("Anker je Regel: die alte Regel liest die alten Referenzen", () => {
    expect(ppSkalaAnker("tdm", 6, "kampfAlt")).toEqual(ppSkalaAnker("tdm", 6));
    expect(ergebnisSkalaAnker("tdm", "duell", 6, "kampfAlt")).toEqual(ergebnisSkalaAnker("tdm", "duell", 6));
    expect(ergebnisSkalaAnker("mini-dm", "pod", 4, "kampfAlt")).toEqual(ergebnisSkalaAnker("mini-dm", "pod", 4));
    const json = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/mini-dm-ffa-referenz.json"), "utf8"));
    expect(resolveMiniDmFfaSpielerPpReferenz(4, "alt")).toEqual({ p50: json.feldgroessenKampfAlt["4"].spieler.p50, p995: json.feldgroessenKampfAlt["4"].spieler.p995, stichprobe: json.feldgroessenKampfAlt["4"].spieler.stichprobe });
    expect(resolveMiniDmFfaMargeReferenz(4, "alt")).toEqual(resolveMiniDmFfaMargeReferenz(4, "neu"));
    // TDM: dieselbe Rohzahl gibt je Regel die PP ihrer Referenz.
    const pp = (regel: "alt" | "neu") => ppFuerArenaBoxscoreEintrag({ disciplineId: "tdm", wert: 20, playerCount: 4, ppSkala: "an", regel });
    expect(pp("alt")).not.toBe(pp("neu"));
  });
});

describe("Kampf-Regel im Motor", () => {
  let A: Arena;
  beforeAll(async () => {
    ({ A } = await oeffne());
  });

  it("Rueckweg bit-identisch: alte Regel trifft die Fingerabdruck-Zeilen vor der Aenderung", () => {
    A.kampfRegel("alt");
    // Ein Spieltag unter der alten Kampf-Regel liegt vor dem 07.12. und damit auch unter dem alten Gast-Rueckfall
    // (lib/resolve/gast-rueckfall.ts): die Zeilen von damals rechnen mit beiden Rueckwegen.
    const gastVorher = A.gastRueckfall("alt");
    try {
      expect([1, 7, 42].map((s) => h(A.spieleTdmGefecht("tdm", s)))).toEqual(["036b01e5a577", "572dd51c8621", "4a0b24df9c4f"]);
      expect(h(A.spiele("tdm", 1))).toBe("60140c4709fa");
      expect([1, 7, 42].map((s) => h(A.miniDmFfaEvent(vierKader, s, null, { k: 4 })))).toEqual(["52f159b823f8", "df0998fe0fcd", "bce1a34cde3b"]);
      // Die Event-Option schlaegt den Messhebel nicht -- aber sie wirkt allein: { kampf: "alt" } ohne Hebel ebenso.
    } finally {
      A.kampfRegel(null);
      A.gastRueckfall(gastVorher);
    }
    expect(h(A.miniDmFfaEvent(vierKader, 1, null, { k: 4, kampf: "alt" }))).toBe("52f159b823f8");
    expect(h(A.miniDmFfaEvent(vierKader, 1, null, { k: 4 }))).not.toBe("52f159b823f8");
  });

  it("Kader-Umschlag kampf: alt schaltet den gebuchten Spieltag auf die alte Regel (gezeigt = gebucht)", async () => {
    // Umschlag eines Spieltags vor dem 07.12.: alte Kampf-Regel und alter Gast-Rueckfall reisen gemeinsam mit.
    const { A: B, kontext } = await oeffne({ kampf: "alt", gastRueckfall: "alt" });
    try {
      expect(h(B.spieleTdmGefecht("tdm", 1))).toBe("036b01e5a577");
    } finally {
      kontext.aufraeumen();
    }
  });

  it("Mini-DM neu: Orte je Takt, Schlaege nur aus Reichweite, kein Stapeln", () => {
    const ev = A.miniDmFfaEvent(vierKader, 7, null, { k: 4 });
    for (const r of ev.runden) {
      expect(r.start).toHaveLength(4);
      for (const tk of r.takte) {
        const stehend = tk.stand.filter((s) => !s.raus);
        for (const s of tk.stand) {
          expect(typeof s.x).toBe("number");
          expect(Math.hypot(s.x!, s.y!)).toBeLessThanOrEqual(201);
        }
        for (let i = 0; i < stehend.length; i += 1)
          for (let j = i + 1; j < stehend.length; j += 1) {
            const a = stehend[i]!, b = stehend[j]!;
            expect(Math.hypot(a.x! - b.x!, (a.y! - b.y!) * 1.6)).toBeGreaterThan(18);
          }
        for (const e of tk.ereignisse) {
          if (e.typ !== "treffer" && e.typ !== "schwachstelle" && e.typ !== "zange") continue;
          const a = tk.stand.find((s) => s.side === e.wer)!, z = tk.stand.find((s) => s.side === e.ziel)!;
          // direkter Angriff: der Angreifer steht am Ende des Taktes beim Ziel (Reichweite + Toleranz + Abstandsschub).
          expect(Math.hypot(a.x! - z.x!, a.y! - z.y!)).toBeLessThan(140);
        }
      }
    }
  });

  it("Mini-DM neu: im ersten Takt liest die Schwachstelle niemanden (alle stehen voll)", () => {
    let schwachImErsten = 0;
    for (const s of [1, 7, 42, 99, 123]) {
      const ev = A.miniDmFfaEvent(vierKader, s, null, { k: 4 });
      for (const r of ev.runden) schwachImErsten += r.takte[0]!.ereignisse.filter((e) => e.typ === "schwachstelle").length;
    }
    expect(schwachImErsten).toBe(0);
  });

  it("TDM neu: Rangtreue je Gefecht bleibt ueber der Schranke (kaderfest, k=4)", () => {
    const topK = vierKader.map((t) => [...t].sort((x, y) => (y.d.tdm || 0) - (x.d.tdm || 0)).slice(0, 4));
    const r = A.tdmGefechtSonde(topK, { gruppen: [[0, 1], [2, 3], [0, 2], [1, 3]], n: 6, jeSeite: 4 }) as {
      events: Array<{ teilnehmer: Array<{ eig: number; wert: number }> }>;
    };
    const rk = (v: number[]) => {
      const s = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
      const o = new Array<number>(v.length);
      let i = 0;
      while (i < s.length) {
        let j = i;
        while (j + 1 < s.length && s[j + 1]![0] === s[i]![0]) j += 1;
        for (let k = i; k <= j; k += 1) o[s[k]![1]] = (i + j) / 2;
        i = j + 1;
      }
      return o;
    };
    const rho = (t: Array<{ eig: number; wert: number }>) => {
      const a = rk(t.map((x) => x.eig)), b = rk(t.map((x) => x.wert));
      const m = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length;
      const ma = m(a), mb = m(b);
      let n = 0, da = 0, db = 0;
      for (let i = 0; i < a.length; i += 1) { n += (a[i]! - ma) * (b[i]! - mb); da += (a[i]! - ma) ** 2; db += (b[i]! - mb) ** 2; }
      return n / Math.sqrt(da * db);
    };
    const werte = r.events.map((e) => rho(e.teilnehmer));
    expect(werte.reduce((x, y) => x + y, 0) / werte.length).toBeGreaterThan(0.75);
  });
});
