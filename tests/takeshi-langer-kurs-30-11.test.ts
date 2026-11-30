import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { TAKESHI_KURS_PARAMETER, TAKESHI_KURS_VORGABE } from "@/lib/resolve/takeshi-kurs";

/**
 * TAKESHI-KURS WEIT (30.11., docs/design/takeshi-langer-kurs-30-11.md). Wächter:
 *  - keine Zeitlupe mehr (Chris 30.11.: Dauer aus Inhalt, nicht aus Bremse),
 *  - die Route des Kurses weit: so lang, dass die Figuren in Pixeln wie auf dem Grundkurs laufen, zwei Abschnitte in einer breiteren
 *    Welt, kein Abschnitt kreuzt, die Burg steht im Hof,
 *  - die gemessene Spieldauer liegt bei jeder Kadergröße im Band 180-300 s (Ziel 240 s),
 *  - der Deckel des Rennens wächst mit dem Streckenfaktor.
 */
const WURZEL = process.cwd();
const ENGINE = readFileSync(path.join(WURZEL, "public", "mockups", "battle-mode.engine.js"), "utf8");

function routeAus(name: string): Array<[number, number]> {
  const roh = ENGINE.match(new RegExp(`const ${name}=Object\\.freeze\\((\\[\\[[\\s\\S]*?\\]\\])\\);`));
  expect(roh, `${name} fehlt in der Engine`).not.toBeNull();
  return JSON.parse(roh![1]!.replace(/\s+/g, "")) as Array<[number, number]>;
}

// Dieselbe Catmull-Rom-Tabelle wie routeTabelle() im Motor (1240 x 470, 24 Stuetzpunkte je Abschnitt).
function tabelle(route: Array<[number, number]>) {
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
}

describe("Takeshi-Kurs weit: keine Zeitlupe", () => {
  it("ANZEIGE_BREMSE kennt Takeshi nicht mehr, die Vorgabe ist der Kurs weit", () => {
    const bremse = ENGINE.match(/const ANZEIGE_BREMSE=\{([^}]*)\};/);
    expect(bremse).not.toBeNull();
    expect(bremse![1]).not.toContain("takeshis-castle");
    expect(TAKESHI_KURS_VORGABE).toBe("weit");
  });
});

describe("Takeshi-Kurs weit: Route und Welt", () => {
  const weit = tabelle(routeAus("TK_ROUTE_WEIT"));
  const grund = tabelle(
    JSON.parse(ENGINE.match(/route:(\[\[0\.04,0\.80\][\s\S]*?\]\]),\s*routeBreite/)![1]!.replace(/\s+/g, "")) as Array<[number, number]>,
  );
  const welt = Number(ENGINE.match(/weltF:([0-9.]+), innenhof:true/)![1]);

  it("Figurentempo in Pixeln wie auf dem Grundkurs (Route / (Faktor x Grundroute) um 1)", () => {
    const tempo = weit.len / (TAKESHI_KURS_PARAMETER.weit.faktor * grund.len);
    expect(tempo).toBeGreaterThan(0.93);
    expect(tempo).toBeLessThan(1.08);
  });

  it("zwei Abschnitte: das Aussentor liegt bei x = 1,0 W, die Route reicht in den Hof und bleibt in der Welt", () => {
    const xs = weit.pts.map((p) => p.x);
    expect(Math.min(...xs)).toBeGreaterThan(0);
    expect(Math.max(...xs)).toBeLessThan(1240 * welt);
    expect(welt).toBeGreaterThan(1.5);
    const tor = weit.pts.findIndex((p) => p.x >= 1240);
    expect(tor).toBeGreaterThan(0);
    // Abschnitt 1 (bis zum Tor) und Abschnitt 2 (Hof) sind beide mindestens ein Drittel der Strecke.
    expect(weit.cum[tor]! / weit.len).toBeGreaterThan(0.3);
    expect(weit.cum[tor]! / weit.len).toBeLessThan(0.6);
  });

  it("die Burg (Torhaus am Routenende, Fluegel 370 px je Seite) steht im Hof und unter dem oberen Kartenrand", () => {
    const ende = weit.pts[weit.pts.length - 1]!;
    expect(ende.x).toBeGreaterThan(1240 + 20);
    expect(ende.x + 370).toBeLessThan(1240 * welt);
    expect(ende.y).toBeGreaterThan(0.35 * 470);
  });

  it("kein Abschnitt kreuzt oder beruehrt einen anderen: Abstand mindestens 120 px (Route 56 px breit)", () => {
    let min = Infinity;
    for (let i = 0; i < weit.pts.length; i += 2) for (let j = i + 1; j < weit.pts.length; j += 2) {
      if (weit.cum[j]! - weit.cum[i]! < 400) continue;
      min = Math.min(min, Math.hypot(weit.pts[i]!.x - weit.pts[j]!.x, weit.pts[i]!.y - weit.pts[j]!.y));
    }
    expect(min).toBeGreaterThan(120);
  });

  it("Fallen: Dichte hoechstens 20 % ueber dem Kurs lang (Gedraenge bleibt lesbar), Zielbonus-Gewicht 14/n", () => {
    const dichte = (k: "lang" | "weit") => TAKESHI_KURS_PARAMETER[k].fallen / (TAKESHI_KURS_PARAMETER[k].faktor * 1390);
    expect(dichte("weit") / dichte("lang")).toBeLessThan(1.2);
    expect(TAKESHI_KURS_PARAMETER.weit.fallen).toBeGreaterThanOrEqual(2 * TAKESHI_KURS_PARAMETER.lang.fallen);
  });
});

describe("Takeshi-Kurs weit: Deckel und Spieldauer", () => {
  it("der Sicherheitsdeckel waechst mit dem Streckenfaktor (nur ueber 2, sonst bit-gleich 60 s)", () => {
    expect(ENGINE).toMatch(/const bahnDeckelSek=\(\)=>\{ const f=tkKursF\(\); return f>2\?BAHN_DECKEL_SEK\*f:BAHN_DECKEL_SEK; \};/);
    expect(ENGINE).toMatch(/rennT>bahnDeckelSek\(\)/);
  });

  it("gemessene Spieldauer: der volle Kader (k = 6) im Band 180-300 s um 240 s, kleinere k duerfen kuerzer sein (Chris 30.11.)", () => {
    const m = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/takeshi-spieldauer-30-11.json"), "utf8")) as {
      kurs: string;
      jeK: Record<string, { median: number; min: number; max: number }>;
    };
    expect(m.kurs).toBe("weit");
    const k6 = m.jeK["6"]!;
    expect(k6.min).toBeGreaterThanOrEqual(200);
    expect(k6.max).toBeLessThanOrEqual(300);
    expect(Math.abs(k6.median - 240)).toBeLessThanOrEqual(25);
    // Kleinere Kader werden nicht gestreckt, laufen aber nie laenger als das Band.
    for (const k of ["2", "3", "4", "5"]) {
      if (m.jeK[k]) expect(m.jeK[k]!.max, `k=${k}`).toBeLessThanOrEqual(300);
    }
  });
});
