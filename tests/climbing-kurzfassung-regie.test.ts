import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

import { describe, expect, it } from "vitest";

/**
 * Climbing-Kurzfassung (docs/design/climbing-kurzfassung-26-12.md Abschnitt 2, arena-engine/65-06): die Regie-Regeln als Tests gegen kleine
 * erfundene Mitschnitte. Die reinen Funktionen werden aus dem Modultext zwischen KF-REIN-ANFANG und KF-REIN-ENDE herausgeloest (ohne Fenster,
 * ohne localStorage, ohne Engine: was sie brauchen, steht im Mitschnitt).
 */
type Probe = { t: number; seiten: number[]; rang: number[]; l: Record<number, [number, string, number, number, number, number]> };
type Ereignis = { t: number; typ: string; id: number; seite: number; m: number; text: string };
type Mitschnitt = {
  k: number; modus: "solo" | "team"; dehnung: number; proben: Probe[]; ereignisse: Ereignis[];
  laeufer: { id: number; n: string; seite: number; eig: number; ziel: number | null; rang: number }[];
  stand: number[]; sieger: number | null; ende: number;
};
type Szene = {
  nr: number; art: string; arten: string[]; von: number; bis: number; dauer: number; aktionRel: number; reaktionRel: number;
  ereignis: { typ: string; t: number; id: number; m: number } | null; grund: string; pflicht: boolean;
  tafel: { uhr: string; vornName: string; seitdem: string; vorsprungMeter: number };
};
type Drehbuch = { kennung: string; typ: string; dauer: number; sieger: number | null; haupt: { favorit: { id: number }; gegner: { id: number } }; szenen: Szene[] };

const QUELLE = readFileSync(path.resolve(__dirname, "..", "arena-engine", "65-06-climbing-kurzfassung-regie.js"), "utf8");
const REIN = QUELLE.slice(QUELLE.indexOf("// KF-REIN-ANFANG"), QUELLE.indexOf("// KF-REIN-ENDE"));
const { kfDrehbuch, kfWenden, kfEntschieden, kfSiegFest } = new Function(`${REIN}; return { kfDrehbuch, kfWenden, kfEntschieden, kfSiegFest };`)() as {
  kfEntschieden: (m: Mitschnitt, t: number) => number[];
  kfSiegFest: (m: Mitschnitt) => { t: number; id: number } | null;
  kfDrehbuch: (m: Mitschnitt) => Drehbuch;
  kfWenden: (m: Mitschnitt) => { t: number; f: number }[];
};

const Z = 1.6;
/** Vier Kletterer: 0/1 Team 0, 2/3 Team 1. `rang(t)` = Reihenfolge, `stand(t)` = Spielstand, Zeiten in Sim-s. */
function mk(o: {
  ende?: number; ziel?: number[]; eig?: number[]; rang?: (t: number) => number[]; stand?: (t: number) => number[];
  ereignisse?: [number, string, number, number?][]; modus?: "solo" | "team";
}): Mitschnitt {
  const ende = o.ende ?? 150, ziel = o.ziel ?? [90, 120, 100, 150], eig = o.eig ?? [60, 40, 50, 45];
  const rang = o.rang ?? (() => [0, 2, 1, 3]);
  const stand = o.stand ?? (() => [6, 4]);
  const proben: Probe[] = [];
  for (let i = 0; i <= ende * 4; i += 1) {
    const t = i / 4;
    const l: Probe["l"] = {};
    for (let id = 0; id < 4; id += 1) {
      const a = Math.min(1, t / ziel[id]);
      l[id] = [a, "los", 1, Math.min(2, Math.floor(a * 3)), 0, 0];
    }
    proben.push({ t, seiten: t === 0 ? [0, 0] : stand(t), rang: rang(t), l });
  }
  const letzter = stand(ende), reihe = rang(ende);
  return {
    k: 2, modus: o.modus ?? "team", dehnung: Z, proben,
    ereignisse: (o.ereignisse ?? []).map(([t, typ, id, m]) => ({ t, typ, id, seite: id < 2 ? 0 : 1, m: m ?? -1, text: "" })),
    laeufer: [0, 1, 2, 3].map((id) => ({ id, n: ["Ava", "Bo", "Cem", "Dana"][id], seite: id < 2 ? 0 : 1, eig: eig[id], ziel: ziel[id], rang: reihe.indexOf(id) + 1 })),
    stand: letzter, sieger: letzter[0] > letzter[1] ? 0 : letzter[1] > letzter[0] ? 1 : null, ende,
  };
}
/** Team 1 uebernimmt ab `t1` die Fuehrung (Cem zieht an Ava vorbei). */
const kippt = (t1: number, extra: Parameters<typeof mk>[0] = {}) =>
  mk({ rang: (t) => (t < t1 ? [0, 2, 1, 3] : [2, 0, 3, 1]), stand: (t) => (t < t1 ? [6, 4] : [4, 6]), ziel: [95, 130, 90, 150], ...extra });
const enthaelt = (s: Szene, t: number) => s.von <= t + 1e-6 && s.bis >= t - 1e-6;

describe("R1 Geschichte", () => {
  it("sensation: das deutlich schwaechere Team gewinnt", () => {
    expect(kfDrehbuch(kippt(40, { eig: [80, 70, 40, 30] })).typ).toBe("sensation");
  });
  it("aufholjagd: der Sieger lag nach der Halbzeit noch hinten", () => {
    expect(kfDrehbuch(kippt(70, { eig: [50, 45, 50, 45] })).typ).toBe("aufholjagd");
  });
  it("machtprobe: durchgehend vorn, Ziele weit auseinander", () => {
    expect(kfDrehbuch(mk({ ziel: [60, 100, 110, 150] })).typ).toBe("machtprobe");
  });
});

describe("R3 Wenden sind Pflicht", () => {
  it("jede stabile Wende hat eine Szene, die ihren Zeitpunkt zeigt", () => {
    const m = mk({ stand: (t) => (t < 30 || t >= 60 ? [6, 4] : [4, 6]), rang: (t) => (t < 30 || t >= 60 ? [0, 2, 1, 3] : [2, 0, 3, 1]) });
    expect(kfWenden(m).map((w) => w.t)).toEqual([30, 60]);
    const db = kfDrehbuch(m);
    for (const w of [30, 60]) expect(db.szenen.some((s) => enthaelt(s, w) && s.arten.some((a) => a === "wende" || a === "entscheidung"))).toBe(true);
  });
  it("ein Zucken unter 8 s ist keine Wende, die letzte Uebernahme des Siegers zaehlt auch kurz", () => {
    const zucken = mk({ stand: (t) => (t >= 30 && t < 32 ? [4, 6] : [6, 4]) });
    expect(kfWenden(zucken).filter((w) => w.f === 1)).toEqual([]);
    const spaet = mk({ stand: (t) => (t < 149 ? [6, 4] : [4, 6]), rang: (t) => (t < 149 ? [0, 2, 1, 3] : [2, 0, 3, 1]) });
    expect(kfWenden(spaet).map((w) => w.t)).toContain(149);
  });
});

describe("R4 Ursache zeigen", () => {
  it("nahe Ursache (<= 9 s) ist die Aktion der Wende-Szene", () => {
    const db = kfDrehbuch(kippt(40, { ereignisse: [[37, "rutsch", 0]] }));
    const w = db.szenen.find((s) => s.arten.includes("wende"))!;
    expect(w.ereignis?.typ).toBe("rutsch");
    expect(enthaelt(w, 37) && enthaelt(w, 40)).toBe(true);
    expect(db.szenen.some((s) => s.arten.includes("ursache"))).toBe(false);
  });
  it("ferne Ursache (> 9 s) bekommt eine eigene Szene davor", () => {
    const db = kfDrehbuch(kippt(60, { ereignisse: [[52.5, "sturz", 0]] }));
    const u = db.szenen.find((s) => s.arten.includes("ursache"))!;
    expect(u).toBeTruthy();
    expect(enthaelt(u, 52.5)).toBe(true);
  });
});

describe("R5 Aufbau", () => {
  it("Anlauf, Aktion, Reaktion; 8 bis 20 s", () => {
    const db = kfDrehbuch(kippt(60, { ereignisse: [[57, "rutsch", 0]] }));
    const w = db.szenen.find((s) => s.art === "wende")!;
    expect(w.aktionRel).toBeGreaterThanOrEqual(4);
    expect(w.aktionRel).toBeLessThanOrEqual(5);
    expect(w.dauer - w.reaktionRel).toBeGreaterThanOrEqual(3);
    expect(w.dauer).toBeGreaterThanOrEqual(8);
    expect(w.dauer).toBeLessThanOrEqual(20);
  });
});

describe("R7 Vorstellung, Finale, Entscheidung, Schluss", () => {
  it("gibt es immer, an den richtigen Stellen", () => {
    const db = kfDrehbuch(mk({ ziel: [60, 100, 62, 150] }));
    expect(db.szenen[0].art).toBe("vorstellung");
    expect(db.szenen[0].von).toBe(0);
    expect(db.szenen[0].dauer).toBeCloseTo(16, 1);
    const f = db.szenen.find((s) => s.arten.includes("finale"))!;
    expect(f.von).toBeLessThanOrEqual(60 - 12 / Z + 1e-6);
    expect(enthaelt(f, 60)).toBe(true);
    const s = db.szenen[db.szenen.length - 1];
    expect(s.arten).toContain("schluss");
    expect(s.bis).toBe(150);
    expect((s.bis - s.von) * Z).toBeGreaterThanOrEqual(6 - 1e-6);
  });
  it("kippt der Stand erst nach dem Finale, gibt es die Szene Entscheidung", () => {
    const db = kfDrehbuch(kippt(120, { ziel: [60, 140, 70, 150] }));
    expect(db.szenen.some((s) => s.arten.includes("entscheidung") && enthaelt(s, 120))).toBe(true);
  });
  it("Unentschieden und frueh entschieden: Finale und Schluss stehen trotzdem", () => {
    const db = kfDrehbuch(mk({ stand: () => [5, 5] }));
    expect(db.sieger).toBeNull();
    for (const a of ["vorstellung", "finale", "schluss"]) expect(db.szenen.some((s) => s.arten.includes(a))).toBe(true);
  });
});

describe("R8 Laenge und Verschmelzen", () => {
  const viele: [number, string, number, number?][] = [];
  for (let t = 8; t < 145; t += 3) viele.push([t, ["sturz", "rutsch", "fehlgriff", "lippe", "wackel"][t % 5], t % 4]);
  it("sortiert, mindestens 4 s Abstand, nie ueber 180 s, nahe an der Ziellaenge", () => {
    const db = kfDrehbuch(mk({ ereignisse: viele }));
    db.szenen.forEach((s, i) => {
      expect(s.bis).toBeGreaterThan(s.von);
      if (i) expect((s.von - db.szenen[i - 1].bis) * Z).toBeGreaterThanOrEqual(4 - 1e-6);
    });
    expect(db.dauer).toBeLessThanOrEqual(180);
    expect(db.dauer).toBeGreaterThan(80);
    expect(db.dauer).toBeLessThanOrEqual(130);
  });
  it("Wenden dicht hintereinander werden eine Szene, keine faellt weg", () => {
    // vier Fuehrungswechsel im Abstand von 9,6 s (6 Sim-s): die Fenster beruehren sich
    const stand = (t: number) => (t >= 30 && t < 54 && Math.floor((t - 30) / 6) % 2 === 0 ? [4, 6] : [6, 4]);
    const m = mk({ stand, rang: (t) => (stand(t)[0] > 5 ? [0, 2, 1, 3] : [2, 0, 3, 1]) });
    const db = kfDrehbuch(m);
    expect(kfWenden(m).length).toBe(4);
    for (const w of kfWenden(m)) expect(db.szenen.some((s) => enthaelt(s, w.t) && s.arten.includes("wende"))).toBe(true);
    expect(db.dauer).toBeLessThanOrEqual(180);
  });
});

describe("R9 Tafel", () => {
  it("Uhr, Vorderster und hoechstens zwei Punkte seit der Luecke", () => {
    const db = kfDrehbuch(kippt(100, { ereignisse: [[30, "fehlgriff", 1], [34, "lippe", 3], [38, "wackel", 2], [97, "rutsch", 0]] }));
    expect(db.szenen[0].tafel.seitdem).toBe("");
    for (const s of db.szenen) {
      expect(s.tafel.uhr).toMatch(/^\d+:\d\d$/);
      expect(s.tafel.vorsprungMeter).toBeGreaterThanOrEqual(0);
      expect(s.tafel.seitdem === "" || s.tafel.seitdem.startsWith("Seitdem: ")).toBe(true);
      expect(s.tafel.seitdem.split(". ").length).toBeLessThanOrEqual(2);
    }
  });
});

describe("R11 Begruendung", () => {
  const evs: [number, string, number, number?][] = [[30, "rutsch", 0], [45, "sturz", 1], [70, "zieht", 2, 3]];
  it("jede Szene traegt einen Satz mit Namen, im Solo-Modus ohne Seil", () => {
    const team = kfDrehbuch(mk({ ereignisse: evs })), solo = kfDrehbuch(mk({ ereignisse: evs, modus: "solo" }));
    for (const s of [...team.szenen, ...solo.szenen]) expect(s.grund).toMatch(/(Ava|Bo|Cem|Dana|Stand)/);
    expect(team.szenen.map((s) => s.grund).join(" ")).toContain("Seil");
    expect(solo.szenen.map((s) => s.grund + s.tafel.seitdem).join(" ")).not.toMatch(/Seil|\b[Ee]r\b|\b[Ss]ie\b/);
  });
});

describe("R12 nichts verraten", () => {
  it("vor der letzten Szene steht weder Endstand noch Sieger noch Szenenzahl", () => {
    const db = kfDrehbuch(kippt(70, { ereignisse: [[65, "rutsch", 0]] }));
    for (const s of db.szenen.slice(0, -1)) expect(`${s.grund} ${s.tafel.seitdem}`).not.toMatch(/Endstand|Sieg|gewinnt das Spiel|Sensation|Aufholjagd|Szene/);
    expect(db.szenen[db.szenen.length - 1].grund).toContain("Endstand");
  });
});

describe("gleiches Spiel, gleiches Drehbuch", () => {
  const evs: [number, string, number, number?][] = [[30, "rutsch", 0], [65, "rangel", 2, 0], [110, "sturz", 3]];
  it("gleiche Eingabe ergibt dieselbe kennung, andere Eingabe eine andere", () => {
    const a = kfDrehbuch(kippt(70, { ereignisse: evs })), b = kfDrehbuch(kippt(70, { ereignisse: evs }));
    expect(a.kennung).toBe(b.kennung);
    expect(kfDrehbuch(kippt(70, { ereignisse: evs.slice(1) })).kennung).not.toBe(a.kennung);
  });
  it("haengt nicht daran, wer zuschaut: vertauschte Seiten ergeben dieselben Fenster", () => {
    const m = kippt(70, { ereignisse: evs });
    const gespiegelt: Mitschnitt = {
      ...m, sieger: m.sieger === null ? null : 1 - m.sieger, stand: [...m.stand].reverse(),
      laeufer: m.laeufer.map((u) => ({ ...u, seite: 1 - u.seite })),
      proben: m.proben.map((p) => ({ ...p, seiten: [...p.seiten].reverse() })),
      ereignisse: m.ereignisse.map((e) => ({ ...e, seite: 1 - e.seite })),
    };
    const fenster = (d: Drehbuch) => d.szenen.map((s) => [s.art, s.von, s.bis]);
    expect(fenster(kfDrehbuch(gespiegelt))).toEqual(fenster(kfDrehbuch(m)));
    expect(REIN).not.toMatch(/Math\.random|Date\.now|performance\.now|localStorage|activeManagerTeamId|echterKader|\brr\(\)/);
  });
});

describe("R6/R7 Zusatzregeln: Sieg steht fest, echte Naehe, Folgen, roter Faden", () => {
  const mitOrt = (m: Mitschnitt, ort: (id: number, t: number) => [number, number]) => {
    for (const p of m.proben) for (const id of [0, 1, 2, 3]) { const [x, y] = ort(id, p.t); p.l[id][4] = x; p.l[id][5] = y; }
    return m;
  };
  it("Solo-Duelle: der Moment, in dem der Sieg feststeht, ist immer im Bild", () => {
    // Team 0 gewinnt beide Paare: Ava 60, Bo 80 vor Cem 100, Dana 150 -> mit Bos Glocke steht der Sieg fest
    const db = kfDrehbuch(mk({ modus: "solo", ziel: [60, 80, 100, 150], rang: () => [0, 1, 2, 3], stand: () => [2, 0] }));
    const s = db.szenen.find((x) => /Damit steht der Sieg fest: 2 : 0/.test(x.grund));
    expect(s && enthaelt(s, 80)).toBe(true);
  });
  it("Kontakte zaehlen nur bei echter Naehe, Hochziehen im Solo-Duell gar nicht", () => {
    const e: [number, string, number, number][] = [[50, "rangel", 1, 3]];
    const da = (abstand: number, typ = "rangel", modus: "solo" | "team" = "team") =>
      kfDrehbuch(mitOrt(mk({ modus, ereignisse: [[e[0][0], typ, 1, typ === "zieht" ? 0 : 3]] }), (id) => [id === 1 ? 0 : abstand, 0]))
        .szenen.some((s) => s.ereignis?.typ === typ);
    expect(da(30)).toBe(true);
    expect(da(500)).toBe(false);
    expect(da(30, "zieht")).toBe(true);
    expect(da(30, "zieht", "solo")).toBe(false);
  });
  it("ein Fehlgriff ist nur eine Szene, wenn er einen Platz kostet", () => {
    const ohne = kfDrehbuch(mk({ ereignisse: [[45, "fehlgriff", 1]] }));
    expect(ohne.szenen.some((s) => s.ereignis?.typ === "fehlgriff")).toBe(false);
    const mit = kfDrehbuch(mk({ ereignisse: [[45, "fehlgriff", 1]], rang: (t) => (t < 47 ? [0, 2, 1, 3] : [0, 2, 3, 1]) }));
    expect(mit.szenen.some((s) => /Folge: Dana liegt jetzt vor Bo/.test(s.grund))).toBe(true);
  });
  it("ohne sichtbares Ueberholen der Hauptfiguren gibt es ihren Zwischenstand, und die Wette ist einer Szene zugeordnet", () => {
    const db = kfDrehbuch(mk({})) as Drehbuch & { haupt: { entscheid: { nr: number; sieger: number } } };
    expect(db.szenen.some((s) => /Zwischenstand im Duell der Hauptfiguren/.test(s.grund))).toBe(true);
    expect(db.szenen.find((s) => s.nr === db.haupt.entscheid.nr)!.arten).toContain("finale");
  });
});

/** Echte Mitschnitte aus dem Spiel (4 Saaten je 2 und 6 Kletterer, Proben auf 1 Sim-s ausgeduennt). */
const ECHT = JSON.parse(gunzipSync(readFileSync(path.resolve(__dirname, "fixtures", "climbing-kurzfassung-mitschnitte.json.gz"))).toString("utf8")) as Mitschnitt[];
const zahlen = (s: number[]) => `${s[0]} : ${s[1]}`;

describe("Solo-Duelle: grosser Stand nur aus entschiedenen Duellen", () => {
  it("beginnt bei 0:0, zaehlt mit der fruehen Glocke und endet beim Endstand", () => {
    for (const m of ECHT) {
      expect(m.modus).toBe("solo");
      expect(kfEntschieden(m, 0)).toEqual([0, 0]);
      expect(kfEntschieden(m, m.ende)).toEqual(m.stand);
      let vor = [0, 0];
      for (const p of m.proben) {
        const s = kfEntschieden(m, p.t);
        expect(s[0]).toBeGreaterThanOrEqual(vor[0]);
        expect(s[1]).toBeGreaterThanOrEqual(vor[1]);
        vor = s;
      }
    }
  });
  it("gleiche Zielzeit: der Rang entscheidet, und das Duell zaehlt erst mit der Glocke", () => {
    const m = mk({ modus: "solo", ziel: [60, 90, 60, 150], rang: () => [2, 0, 1, 3], stand: () => [1, 1] });
    expect(kfEntschieden(m, 59)).toEqual([0, 0]);
    expect(kfEntschieden(m, 60)).toEqual([0, 1]);
    expect(kfEntschieden(m, 90)).toEqual([1, 1]);
    expect(kfEntschieden(m, m.ende)).toEqual([1, 1]);
  });
});

describe("Solo-Duelle: nach dem sicheren Sieg nur noch der Schluss", () => {
  it("hoechstens eine Szene nach der Szene, in der der Sieg feststeht; kein Finale, keine Wende, keine Kuer danach", () => {
    for (const m of ECHT) {
      const fest = kfSiegFest(m)!;
      expect(fest).toBeTruthy();
      const db = kfDrehbuch(m);
      const i = db.szenen.findIndex((s) => enthaelt(s, fest.t));
      expect(i).toBeGreaterThanOrEqual(0);
      const danach = db.szenen.slice(i + 1);
      expect(danach.length).toBeLessThanOrEqual(1);
      for (const s of danach) {
        expect(s.arten).toEqual(["schluss"]);
        expect((s.bis - s.von) * m.dehnung).toBeLessThanOrEqual(8 + 1e-6);
      }
      for (const s of db.szenen) if (s.ereignis) expect(s.ereignis.t).toBeLessThan(fest.t);
      const paar = [db.haupt.favorit.id, db.haupt.gegner.id].map((id) => m.laeufer.find((u) => u.id === id)!.ziel ?? Infinity);
      expect(Math.min(...paar)).toBeLessThanOrEqual(fest.t + 1e-3);
      expect(db.dauer).toBeLessThanOrEqual(180);
    }
  });
  it("Saetze und Tafel nennen nur den entschiedenen Stand", () => {
    for (const m of ECHT) {
      const fest = kfSiegFest(m)!, db = kfDrehbuch(m);
      const texte = db.szenen.map((s) => `${s.grund} ${s.tafel.seitdem}`).join(" ");
      expect(texte).toContain(`Damit steht der Sieg fest: ${zahlen(kfEntschieden(m, fest.t))}.`);
      let vorige: number | null = null;
      for (const s of db.szenen) {
        const t = /Stand von (\S+ : \S+) auf (\S+ : \d+)/.exec(s.tafel.seitdem);
        if (t) expect([t[1], t[2]]).toEqual([zahlen(kfEntschieden(m, vorige!)), zahlen(kfEntschieden(m, s.von))]);
        vorige = s.bis;
      }
    }
  });
});
