import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  andereSpieleFertigBei,
  eignungImNebel,
  eignungsLage,
  erwartungAusEignung,
  erwartungImNebel,
  erwartungMitMindestwert,
  erwartungsSatz,
  erwartungsHinweis,
  eignungsRang,
  typischerTagesFaktor,
  tagesPpQuantile,
  impactImSpieltag,
  quantilVonWert,
  wertAusQuantil,
  HUD_ERWARTUNG_MINDEST_PP,
  hochrechnung,
  HUD_RANGTREUE_JE_SPIEL,
  hudWertungsMass,
  hudZustand,
  parseStand,
  duellVorn,
  siegerStandZahlen,
} from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { arenaPpsQuantile, ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";
import { weicheKappe } from "@/lib/resolve/pp-tagesanker";
import { baueArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import { computeIndividualBoxscorePpsFromFixtureResults } from "@/lib/resolve/battle-mode-arena-team-points";
import { wertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";
import type { ArenaFixtureResult } from "@/lib/battle/arena-headless-runner";
import { FORTSETZUNG_PIXEL, planeFortsetzung } from "@/app/foundation/battle-arena/arena-szenen-fortsetzung";

/**
 * ARENA-HUD „SPIELERLEBNIS“ (28.11., docs/design/arena-hud-bau-28-11.md): die Rechnung hinter dem HUD.
 *  1. Impact-Endwert = gebuchte PP (dieselbe Rechenstelle wie die Buchung, fuer C2 und eine alte Saison).
 *  2. On-Fire-Regel (gegen die EIGENE Erwartung, nicht fallend, obere Haelfte).
 *  3. Scouting-Nebel der Gegner-Erwartung (nur grob, keine exakte Eignung sickert durch).
 *  4. Eine Bedienleiste (das HUD haengt sich in die vorhandene, baut keine zweite).
 */

type Eintrag = { playerId: string; wert: number; torwart?: boolean; duelle?: number };

function fixture(eintraege: Eintrag[]): ArenaFixtureResult {
  return {
    homeTeamId: "A",
    awayTeamId: "B",
    seiten: [1, 0],
    boxscore: eintraege.map((e, i) => ({
      name: `S${i}`,
      side: i % 2 === 0 ? 0 : 1,
      playerId: e.playerId,
      wert: e.wert,
      ...(e.torwart ? { torwart: true } : {}),
      ...(e.duelle != null ? { duelle: e.duelle } : {}),
    })),
  } as unknown as ArenaFixtureResult;
}

describe("Impact-Endwert = gebuchte PP", () => {
  const faelle: Array<{ disc: string; n: number; eintraege: Eintrag[] }> = [
    { disc: "hockey", n: 5, eintraege: [{ playerId: "h1", wert: 41.3 }, { playerId: "h2", wert: 12.2 }, { playerId: "h3", wert: 9.4, torwart: true }, { playerId: "h4", wert: 88 }] },
    { disc: "tennis", n: 3, eintraege: [{ playerId: "t1", wert: 1012 }, { playerId: "t2", wert: 640 }, { playerId: "t3", wert: 1210 }] },
    { disc: "time-trial", n: 4, eintraege: [{ playerId: "z1", wert: 7.6 }, { playerId: "z2", wert: 1 }, { playerId: "z3", wert: 4.25 }] },
    { disc: "spurt", n: 6, eintraege: [{ playerId: "s1", wert: 9, duelle: 3 }, { playerId: "s2", wert: 2, duelle: 0 }] },
    { disc: "fechten", n: 5, eintraege: [{ playerId: "f1", wert: 930 }, { playerId: "f2", wert: 455 }] },
  ];
  for (const modus of ["an", "aus"] as const) {
    for (const f of faelle) {
      it(`${f.disc} (Skala ${modus}): am Spielende ist die Hochrechnung der Rohwert, und dessen PP sind die gebuchten`, () => {
        const gebucht = computeIndividualBoxscorePpsFromFixtureResults([fixture(f.eintraege)], f.n, f.disc, modus, "neu", false);
        for (const e of f.eintraege) {
          // Hochrechnung bei Fortschritt 1: unabhaengig von der Erwartung genau der Rohwert.
          for (const art of ["summe", "stand"] as const) expect(hochrechnung({ wert: e.wert, fortschritt: 1, erwartet: 999, art })).toBe(e.wert);
          const hud = ppFuerArenaBoxscoreEintrag({ disciplineId: f.disc, wert: e.wert, torwart: e.torwart, duelle: e.duelle, playerCount: f.n, ppSkala: modus });
          expect(hud).toBe(gebucht.get(e.playerId));
        }
      });
    }
  }

  it("C2: die Hochrechnung bleibt auf der Skala Top um 5 (nie ueber 5)", () => {
    for (const wert of [0, 10, 50, 100, 500, 5000]) {
      const pp = ppFuerArenaBoxscoreEintrag({ disciplineId: "hockey", wert, playerCount: 5, ppSkala: "an" });
      expect(pp).toBeGreaterThanOrEqual(0);
      expect(pp).toBeLessThanOrEqual(5);
    }
  });

  it("vor dem Ende: Summen bekommen den erwarteten Rest, Zwischenstaende werden mit der Erwartung gemischt", () => {
    expect(hochrechnung({ wert: 10, fortschritt: 0.25, erwartet: 40, art: "summe" })).toBeCloseTo(40);
    expect(hochrechnung({ wert: 6, fortschritt: 0.5, erwartet: 2, art: "stand" })).toBeCloseTo(4);
    expect(hochrechnung({ wert: 0, fortschritt: 0, erwartet: 3, art: "summe" })).toBe(3);
  });

  it("das HUD zeigt am Ende die gebuchte Zahl, sobald sie vorliegt (auch mit PP-Tagesanker) -- Quelltext-Vertrag", () => {
    const quelle = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
    // Replay auf dem heutigen Spielstand (06.12., docs/design/replay-gebucht-06-12.md): dort keine gebuchten Zahlen neben dem anderen Spiel.
    expect(quelle).toContain('stand.done && playerId && kontext && wiedergabe !== "heute" ? kontext.gebuchtePp[playerId]');
    expect(quelle).toContain("ppFuerArenaBoxscoreEintrag({ disciplineId: disc, wert, torwart, playerCount, ppSkala, regel");
  });
});

describe("Erwartung aus der reinen Eignung", () => {
  const quantile = arenaPpsQuantile("hockey", 5)!;
  const pp = (w: number) => ppFuerArenaBoxscoreEintrag({ disciplineId: "hockey", wert: w, playerCount: 5, ppSkala: "an" });
  it("liest die Quantile der gezogenen Referenz derselben Feldgroesse", () => {
    expect(quantile.length).toBeGreaterThanOrEqual(10);
    expect(quantile.map((q) => q[0])).toEqual([...quantile.map((q) => q[0])].sort((a, b) => a - b));
  });
  it("steigt mit der Lage der Eignung und bleibt auf der PP-Skala", () => {
    const werte = [0.05, 0.25, 0.5, 0.75, 0.95].map((lage) => erwartungAusEignung({ lage, rho: 0.8, quantile, ppAusWert: pp }).pp);
    for (let i = 1; i < werte.length; i += 1) expect(werte[i]!).toBeGreaterThan(werte[i - 1]!);
    expect(werte[0]!).toBeGreaterThanOrEqual(0);
    expect(werte[4]!).toBeLessThanOrEqual(5);
  });
  it("Lage einer Eignung: Mittelrang in der Gruppe der Eingesetzten", () => {
    expect(eignungsLage(50, [10, 20, 30, 40, 60, 70, 80, 90])).toBeCloseTo(0.5, 5);
    expect(eignungsLage(99, [10, 20, 30])).toBeGreaterThan(0.8);
  });
  it("die Rangtreue-Tabelle ist die gemessene (data/generated/disziplin-abnahme.json)", () => {
    const abnahme = JSON.parse(readFileSync(join(process.cwd(), "data/generated/disziplin-abnahme.json"), "utf8")) as {
      disziplinen: Record<string, { rhoJeSpiel?: number }>;
    };
    for (const [d, rho] of Object.entries(HUD_RANGTREUE_JE_SPIEL)) expect(rho, d).toBe(abnahme.disziplinen[d]?.rhoJeSpiel);
  });
});

describe("On-Fire-Regel", () => {
  const z = (impact: number, erwartung: number, trend = 0.1, obereHaelfte = true) => hudZustand({ impact, erwartung, trend, obereHaelfte });
  it("On Fire ab +0,8 ueber der EIGENEN Erwartung, nicht fallend, in der oberen Haelfte des Spiels", () => {
    expect(z(2.0, 1.2)).toBe("fire");
    expect(z(1.6, 0.8)).toBe("fire");
    // Absolut hoch, aber nur wie erwartet: kein On Fire.
    expect(z(4.6, 4.5)).toBe("norm");
  });
  it("fallend oder untere Haelfte: nur „stark“", () => {
    expect(z(2.0, 1.2, -0.2)).toBe("gut");
    expect(z(2.0, 1.2, 0.1, false)).toBe("gut");
  });
  it("laeuft nicht ab -0,8; stark ab +0,35; unter Wert ab -0,35", () => {
    expect(z(0.4, 1.2)).toBe("kalt");
    expect(z(1.6, 1.2)).toBe("gut");
    expect(z(0.8, 1.2)).toBe("schw");
    expect(z(1.3, 1.2)).toBe("norm");
  });
});

describe("Scouting-Nebel der Gegner-Erwartung", () => {
  it("Stufen: unbekannt 10er, beobachtet 5er, gescoutet exakt", () => {
    expect(eignungImNebel(67.3, 0)).toEqual({ von: 60, bis: 70, mitte: 65, exakt: false });
    expect(eignungImNebel(67.3, 1)).toEqual({ von: 65, bis: 70, mitte: 67.5, exakt: false });
    expect(eignungImNebel(67.3, 2)).toEqual({ von: 67.3, bis: 67.3, mitte: 67.3, exakt: true });
  });
  it("zwei Gegner in derselben Stufe haben dieselbe Erwartung und dieselbe Spanne -- die exakte Eignung sickert nicht durch", () => {
    const quantile = arenaPpsQuantile("tennis", 3)!;
    const gruppe = Array.from({ length: 60 }, (_, i) => 30 + i);
    const erw = (e: number | null) =>
      erwartungAusEignung({
        lage: e == null ? 0.5 : eignungsLage(e, gruppe),
        rho: 0.86,
        quantile,
        ppAusWert: (w) => ppFuerArenaBoxscoreEintrag({ disciplineId: "tennis", wert: w, playerCount: 3, ppSkala: "an" }),
      });
    const a = erwartungImNebel(61.2, 0, erw);
    const b = erwartungImNebel(68.9, 0, erw);
    expect(a.erwartung).toEqual(b.erwartung);
    expect(a.spanne).toEqual(b.spanne);
    expect(a.spanne![0]).toBeLessThan(a.spanne![1]);
    // gescoutet: exakt, ohne Spanne, und verschieden
    const c = erwartungImNebel(61.2, 2, erw);
    const d = erwartungImNebel(68.9, 2, erw);
    expect(c.spanne).toBeNull();
    expect(c.erwartung.pp).not.toBe(d.erwartung.pp);
  });
  it("das HUD rechnet Erwartung und Zustand eines Gegners mit der groben Erwartung (Quelltext-Vertrag)", () => {
    const quelle = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
    expect(quelle).toContain("erwartungImNebel(eignung, stufe,");
    expect(quelle).toContain("nebelStufeFuer(gameState, ownTeamId, playerId)");
    // eigenes Team immer exakt
    expect(quelle).toMatch(/teamId === ownTeamId \|\| !playerId \? 2 :/);
  });
});

describe("Wertungsmass und Stand", () => {
  it("Marke und Satz kommen aus derselben Quelle wie Einsatzliste und Spielplan", () => {
    for (const [d, m] of [["tennis", "team"], ["tennis", "solo"], ["time-trial", "team"], ["hockey", "team"], ["spurt", "solo"]] as const) {
      const a = wertungsModusAnzeige(d, m, 4)!;
      const h = hudWertungsMass(d, m, 4, false);
      expect(h.marke).toBe(a.marke);
      expect(h.satz).toContain(a.erklaerung);
      expect(h.art).toBe(m === "solo" ? "duell" : "summe");
    }
    expect(hudWertungsMass("battlefield", null, 4, true).art).toBe("pod");
  });
  it("liest den Stand des Motors", () => {
    expect(parseStand("3 : 1")).toEqual([3, 1]);
    expect(parseStand("29,8 : 39,5")).toEqual([29.8, 39.5]);
    expect(parseStand("bereit")).toBeNull();
  });
  it("andere Spiele zeigen ihr Ergebnis fest zwischen 55 % und 95 % des eigenen Spiels", () => {
    for (const [a, b] of [["A-A", "B-B"], ["D-P", "S-C"], ["X", "Y"]] as const) {
      const p = andereSpieleFertigBei(a, b);
      expect(p).toBeGreaterThanOrEqual(0.55);
      expect(p).toBeLessThanOrEqual(0.95);
      expect(andereSpieleFertigBei(a, b)).toBe(p);
    }
  });
});

describe("Eine Bedienleiste", () => {
  const html = readFileSync(join(process.cwd(), "public/mockups/battle-mode.html"), "utf8");
  const quelle = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
  const css = readFileSync(join(process.cwd(), "app/foundation/battle-arena/arena-hud-erlebnis.css"), "utf8");
  it("das HUD haengt seine Knoepfe in die vorhandene Leiste des Motors (.ctrl bzw. .mdffa-ctrl), keine eigene", () => {
    expect(html.match(/class="ctrl"/g)?.length).toBe(1);
    // Seit 07.12. zieht das HUD genau diese Leiste in die oberste Leiste der Buehne (bedienNachOben), es baut keine zweite.
    expect(quelle).toContain('wurzel.querySelector<HTMLElement>(".mdffa-ctrl") : wurzel.querySelector<HTMLElement>(".arenaraum>.ctrl")');
    expect(quelle).toContain('".arenaraum > .ctrl"');
    expect(quelle).toContain("createPortal(bedien, ziele.leiste)");
    // Im HUD selbst gibt es keine Leiste mit Start/Tempo und kein #play.
    expect(quelle).not.toMatch(/className="[^"]*\b(bed|ctrl)\b/);
    expect(quelle).not.toContain('id="play"');
  });
  it("im HUD-Modus liegt die Leiste oben neben „Du steuerst“ (07.12.), unten steht das Impact-Rating; die alte Stand-Leiste und das Dock sind aus", () => {
    expect(css).toMatch(/\.oly-arena-buehne-bedien>\.ctrl,\.oly-arena-buehne-bedien>\.mdffa-ctrl\{position:static;/);
    expect(css).not.toContain("--hud-unten-px");
    for (const alt of [".scoreline", ".hpbars", ".hud-kopf", ".hud-dock", ".kaderleiste", ".bbug", ".livestand", "#lsKnopf"]) expect(css).toContain(alt);
    expect(css).toContain(".untenraum{display:none}");
  });
});

describe("Keine Verdeckung, eine Meldung zur Zeit (PM-Sichtpruefung 28.11.)", () => {
  const quelle = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
  const css = readFileSync(join(process.cwd(), "app/foundation/battle-arena/arena-hud-erlebnis.css"), "utf8");
  const motor = readFileSync(join(process.cwd(), "public/mockups/battle-mode.engine.js"), "utf8");
  it("die Leinwand steht ueber die volle Breite, die Spielerkarten liegen als Overlay darueber (Chris 29.11., ersetzt die Raender vom 28.11.)", () => {
    expect(quelle).toContain('wurzel.toggleAttribute("data-hud-karten", !s.pod && s.spieler.length > 0)');
    // Keine Raender mehr fuer die Kartenspalten: die Leinwand schrumpft nicht, wenn Karten da sind.
    expect(css).not.toMatch(/\[data-hud-karten\][^{]*#p2 \.arenaHaupt\{[^}]*padding-(left|right)/);
    expect(css).not.toMatch(/#p2 \.arenaHaupt\{[^}]*padding-(left|right):calc\((?!0)/);
    // Die Szene setzt sich hinter Stand und Leisten fort (unter der Leinwand, ueber der Buehne).
    expect(quelle).toContain('ziel.className = "oly-arena-fortsetzung"');
    expect(css).toMatch(/#p2 \.frame>\.oly-arena-fortsetzung\{[^}]*position:absolute[^}]*z-index:0[^}]*pointer-events:none/);
    expect(css).toMatch(/#p2 \.frame>\.arenaHaupt\{position:relative;z-index:1;background:transparent\}/);
  });
  it("Spielerkarten ein-/ausblendbar: Taste S und Knopf in der Bedienleiste, je Betrachter gemerkt, Standard eingeblendet", () => {
    expect(quelle).toContain('export const SPIELERKARTEN_TASTE = "s";');
    expect(quelle).toContain("k === SPIELERKARTEN_TASTE && !ev.repeat");
    expect(quelle).toMatch(/knopf\("spieler", "spl", stand\.zf \? "Rangliste" : "Spieler", "S", karten,/);
    expect(quelle).toContain('<symbol id="ohe-spl"');
    expect(quelle).toContain('${karten ? "" : "ohne-karten"}');
    expect(css).toContain(".oly-hud-erlebnis.ohne-karten .kol{display:none!important}");
    // Browser-Speicher nur in try/catch; ohne Eintrag (oder ohne Speicher) sind die Karten an.
    expect(quelle).toMatch(/try \{\s*return window\.localStorage\.getItem\(SPIELERKARTEN_SPEICHER\) !== "aus";\s*\} catch \{\s*return true;/);
    expect(quelle).toMatch(/try \{\s*window\.localStorage\.setItem\(SPIELERKARTEN_SPEICHER/);
    // S ist frei: weder die Tasten des HUD (1-4, H, F, Esc, Leertaste, T) noch die des Motors (L, 0-9, T, F, K, Pfeile) belegen es.
    expect(quelle).not.toMatch(/k === "s"|ev\.key === "s"|ev\.key === "S"/);
    expect(motor).not.toMatch(/k===\s*"s"|k==="S"|ev\.key==="s"|ev\.key==="S"/);
  });
  it("Fortsetzung: die Streifen ringsum und das Bild fuellen den Puffer genau (kein Rand bleibt leer)", () => {
    for (const [rw, rh, bild] of [
      [1848, 1024, { x: 0, y: 192, w: 1848, h: 700 }],
      [2488, 1384, { x: 0, y: 256, w: 2488, h: 943 }],
      [1638, 1056, { x: 0, y: 171, w: 1638, h: 621 }],
      [3000, 900, { x: 400, y: 100, w: 2200, h: 834 }],
    ] as const) {
      const f = 1 / FORTSETZUNG_PIXEL;
      const p = planeFortsetzung({ w: rw, h: rh }, bild, f);
      expect(p.oben + p.bild.h + p.unten).toBeCloseTo(Math.round(rh * f), 6);
      expect(p.links + p.bild.w + p.rechts).toBeCloseTo(Math.round(rw * f), 6);
      expect(Math.min(p.oben, p.unten, p.links, p.rechts)).toBeGreaterThanOrEqual(0);
    }
  });
  it("das Banner des Motors steht ueber der Leinwand und rutscht darunter, solange der eigene Einblender laeuft (nie uebereinander)", () => {
    expect(css).toMatch(/\.arenaraum>\.bbugcallout\{\s*top:calc\(\.6\*var\(--r\)\)!important;bottom:auto;/);
    expect(css).toMatch(/\[data-hud-einb\] #p2 \.arenaraum>\.bbugcallout\{top:calc\(5\.6\*var\(--r\)\)!important\}/);
    expect(css).not.toMatch(/\[data-hud-einb\][^{]*\.bbugcallout\{visibility:hidden/);
    expect(quelle).toContain('toggleAttribute("data-hud-einb", !!einblender)');
  });
  it("Tennis nennt den Ballwechsel-Stand (dieselbe Zaehlung wie die Duell-Kachel), nie mehr den Vorsprung als \"Punkt -32\"", () => {
    expect(motor).toContain('"Ballwechsel "+tennisStand.eigen+":"+tennisStand.gegn');
    expect(motor).toContain('const tennisStand=BB().tennis?tennisRubberPunkte(u,false):null;');
    expect(motor).toContain('schrift(pz.eigen+(pz.eigen===1?" Punkt":" Punkte")');
    expect(motor).not.toContain('schrift((v>0?"+":"")+v+" Punkt"');
  });
});

describe("Abgleich Arena-HUD, Runde 2 (29.11.)", () => {
  const quelle = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
  const css = readFileSync(join(process.cwd(), "app/foundation/battle-arena/arena-hud-erlebnis.css"), "utf8");
  const motor = readFileSync(join(process.cwd(), "public/mockups/battle-mode.engine.js"), "utf8");
  it("1. Zeitfahren: der Stand steht im gebuchten Mass (Punktesumme), Zeitsummen nur als Info", () => {
    // Der Motor sagt dem HUD, welches Mass gilt; Buchung (spieleBahn) und HUD lesen dieselben `seiten` aus bahnTeamstand().
    expect(motor).toContain("basis.einMass=!!(st&&st.einMass);");
    expect(motor).toContain('basis.zeitMass=BA().wertung==="zeit"&&!(st&&st.einMass);');
    expect(quelle).toContain('const zahlA = stand.zeitMass ? (zeitSummen ? zeitSummen[1]!.trim() : "–") : zahlen ? zahlText(zahlen[0]) : "–";');
    expect(quelle).toContain("`${fuehrtKurz} führt · ${de1(Math.abs(zahlen[0] - zahlen[1]))} Pkt`");
    expect(quelle).toContain('className="zinfo"');
  });
  it("2. Team-Score-Band: Balkenlaenge nach dem gebuchten Mass, Abschnitte als Anteil am Impact beschriftet", () => {
    expect(quelle).toContain("(zahlen![t]! / mxMass) * 100");
    expect(quelle).toContain("Balken = Stand der Wertung · Abschnitte = Anteil am Impact des Teams");
  });
  it("3. Tennis: Doppel heisst Doppel, Leinwand zaehlt Duelle wie das HUD, beide Seiten zeigen dasselbe Duell gross", () => {
    expect(quelle).toContain('duell.a.length > 1 || duell.b.length > 1 ? "Doppel"');
    expect(quelle).toContain("if (fokusBrett != null) return l.find((x) => x.brett === fokusBrett)?.key ?? null;");
    expect(motor).toContain('(tnDoppel?"Doppel · ":"")+"Duell "+(Math.max(0,tnSchluessel.indexOf(tnDuell))+1)+" von "+tnSchluessel.length');
  });
  it("4. Wertungsband: der Satz bricht (bis dreizeilig) um statt abgeschnitten zu werden", () => {
    expect(css).toMatch(/\.mass \.satz\{white-space:normal;[^}]*-webkit-line-clamp:3/);
  });
  it("5. Spieler ohne Portraet: Initialen statt leerem Feld", () => {
    expect(quelle).toContain('<span className={`por leerb ini ${cls ?? ""}`} aria-hidden="true"><i>{initialen(name)}</i></span>');
    expect(quelle).not.toContain('style.visibility = "hidden"');
    expect(quelle).not.toMatch(/<Por src=\{[^}]+\} \/>/);
  });
  it("6. Leistungsblatt: Spaltenbreiten in --r (Kopf und Zeilen gleich), volle Breite, Zustands-Chips", () => {
    // Seit 07.12. steht das Leistungsblatt in ArenaOverlayBlaetter.tsx (docs/design/arena-overlays-live-07-12.md).
    const blaetter = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaOverlayBlaetter.tsx"), "utf8");
    expect(blaetter).toContain('["imp", fertig ? "PP" : "Impact", true]');
    expect(blaetter).toContain('"calc(4.4*var(--r))"');
    expect(blaetter).not.toMatch(/calc\([\d.]+\*var\(--r\)\)"[^\n]*"[\d.]+em"/);
    expect(css).toContain('.oly-hud-erlebnis .bogen[data-blatt="leistung"]{left:calc(.8*var(--r));right:calc(.8*var(--r))}');
  });
  it("7. wer sein Duell gewinnt oder vorn liegt, laeuft nicht \"nicht\" (hoechstens unter Wert)", () => {
    expect(duellVorn({ status: "fertig", stand: [8, 2], punkte: 1 }, 0)).toBe(true);
    expect(duellVorn({ status: "fertig", stand: [8, 2], punkte: 1 }, 1)).toBe(false);
    expect(duellVorn({ status: "live", stand: [2, 6], punkte: 0 }, 1)).toBe(true);
    expect(duellVorn({ status: "live", stand: [3, 3], punkte: 0.5 }, 0)).toBe(false);
    expect(duellVorn({ status: "offen", stand: null, punkte: null }, 0)).toBe(false);
    expect(quelle).toContain('if (d && duellVorn(d, x.seite)) x.zustand = "schw";');
  });
  it("8. Bahn: Schwebetexte werden ausgeduennt (hoechstens 4, je Text 2), nur beim Zeichnen", () => {
    expect(motor).toContain("const BAHN_FLOAT_MAX=4,BAHN_FLOAT_JE_TEXT=2;");
    expect(motor).toContain("if(!bahnFloatZeigen.has(f))continue;");
  });
  it("9. Zeitfahren: Rampenuhr und Hot Seat stehen mittig oben, nicht in den Ecken unter den Kartenspalten", () => {
    expect(motor).toContain("const x0=Math.max(10,W/2-(w+(hsT?12+tw:0))/2);");
    expect(motor).not.toContain("zfRundRechteck(10,ky,w,24,6)");
  });
});

describe("Mindesterwartung (Chris, 13.12.: von keinem Spieler erwartet man 0)", () => {
  it("hebt eine Erwartung nahe null auf den Mindestwert, laesst hoehere und den Rohwert unveraendert", () => {
    expect(erwartungMitMindestwert({ pp: 0.04, wert: 1 })).toEqual({ pp: HUD_ERWARTUNG_MINDEST_PP, wert: 1 });
    expect(erwartungMitMindestwert({ pp: 0, wert: 0 }).pp).toBe(HUD_ERWARTUNG_MINDEST_PP);
    expect(erwartungMitMindestwert({ pp: 1.4, wert: 7 })).toEqual({ pp: 1.4, wert: 7 });
    expect(HUD_ERWARTUNG_MINDEST_PP).toBeGreaterThan(0);
  });
  it("der Einblender-Satz nennt Impact und den Abstand zur Erwartung in Klammern", () => {
    expect(erwartungsSatz(3.4, 0.5)).toBe("Impact 3,4 (+2,9)");
    expect(erwartungsSatz(0.2, 1.4)).toBe("Impact 0,2 (−1,2)");
  });
  it("die Quelle wendet den Mindestwert in der Erwartung an, auch ohne Quantile", () => {
    const quelle = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
    expect(quelle).toContain("erwartungMitMindestwert(");
    expect(quelle).not.toContain("zur Erwartung\n");
  });
});

describe("Erwartung auf der Skala der Buchung und Erklaer-Satz (13.12., „Erwartete Punkte erklaeren“)", () => {
  it("Tagesfaktor: die besten drei des Tages landen bei 5,5; ohne Quantile/Anker bleibt er neutral", () => {
    const q = arenaPpsQuantile("hockey", 5, "feld", "neu", null)!;
    const u = (w: number) => ppFuerArenaBoxscoreEintrag({ disciplineId: "hockey", wert: w, playerCount: 5, ppSkala: "an", regel: "neu", deckel: false });
    const f = typischerTagesFaktor({ quantile: q, ppUngedeckelt: u, feldGroesse: 160 });
    expect(f).toBeGreaterThan(1.2);
    expect(f).toBeLessThan(1.7);
    expect(typischerTagesFaktor({ quantile: q, ppUngedeckelt: () => 0, feldGroesse: 160 })).toBe(1);
  });
  it("die Erwartung auf Tagesskala liegt in Hockey ueber der alten (Deckel-5-)Erwartung und reicht nicht an 5 heran", () => {
    const q = arenaPpsQuantile("hockey", 5, "feld", "neu", null)!;
    const ppAlt = (w: number) => ppFuerArenaBoxscoreEintrag({ disciplineId: "hockey", wert: w, playerCount: 5, ppSkala: "an", regel: "neu", deckel: true });
    const u = (w: number) => ppFuerArenaBoxscoreEintrag({ disciplineId: "hockey", wert: w, playerCount: 5, ppSkala: "an", regel: "neu", deckel: false });
    const f = typischerTagesFaktor({ quantile: q, ppUngedeckelt: u, feldGroesse: 160 });
    const ppNeu = (w: number) => weicheKappe(Math.max(0, u(w)) * f);
    const alt = erwartungAusEignung({ lage: 0.5, rho: 0.8, quantile: q, ppAusWert: ppAlt }).pp;
    const neu = erwartungAusEignung({ lage: 0.5, rho: 0.8, quantile: q, ppAusWert: ppNeu }).pp;
    expect(neu).toBeGreaterThan(alt * 1.2);
    expect(erwartungAusEignung({ lage: 0.999, rho: 0.8, quantile: q, ppAusWert: ppNeu }).pp).toBeLessThan(5);
  });
  it("Rang in der Eignung: 1 = beste, Gleichstand teilt den besseren Rang", () => {
    expect(eignungsRang(70, [70, 65, 61, 61, 40])).toBe(1);
    expect(eignungsRang(61, [70, 65, 61, 61, 40])).toBe(3);
    expect(eignungsRang(40, [70, 65, 61, 61, 40])).toBe(5);
  });
  it("Hinweis: exakt mit Rang und uebliche PP, unter Nebel nur die Stufe (kein Rang), ohne Eignung neutral", () => {
    const gruppe = [70, 65, 61, 61, 40];
    expect(erwartungsHinweis({ eignung: 61, nebel: { von: 61, bis: 61, exakt: true }, gruppe, erwartung: 1.94, erwartungSpanne: null })).toBe("Eignung 61 = Rang 3 von 5 → üblich 1,9 PP");
    expect(erwartungsHinweis({ eignung: 40, nebel: { von: 40, bis: 40, exakt: true }, gruppe, erwartung: HUD_ERWARTUNG_MINDEST_PP, erwartungSpanne: null })).toContain("(Untergrenze)");
    const nebel = erwartungsHinweis({ eignung: 61, nebel: { von: 60, bis: 70, exakt: false }, gruppe, erwartung: 2, erwartungSpanne: [1.2, 3.1] });
    expect(nebel).toBe("Eignung 60–70 (nicht gescoutet) → üblich 1,2–3,1 PP");
    expect(nebel).not.toContain("Rang");
    expect(erwartungsHinweis({ eignung: 25, nebel: { von: 20, bis: 30, exakt: false }, gruppe, erwartung: 0.5, erwartungSpanne: [0.5, 0.52] })).toBe("Eignung 20–30 (nicht gescoutet) → üblich 0,5 PP");
    expect(erwartungsHinweis({ eignung: null, nebel: null, gruppe, erwartung: 1.4, erwartungSpanne: null })).toContain("unbekannt");
  });
  it("Kontext traegt die Einsatzliste des Tages (beide Ligen) fuer die Vergleichsgruppe", () => {
    const eintrag = (id: string) => ({ playerId: id, pointsAwarded: 1 });
    const preview = {
      disciplinePreviews: [
        { disciplineId: "tdm", teamResults: [{ teamId: "A", entries: [eintrag("p1"), eintrag("p2")] }, { teamId: "B", entries: [eintrag("p3"), eintrag("p1")] }] },
        { disciplineId: "climbing", teamResults: [{ teamId: "A", entries: [eintrag("p9")] }] },
      ],
    };
    const k = baueArenaHudKontext({
      gameState: { teams: [], seasonState: { schedule: [], standings: {} }, season: { id: "s", currentMatchday: 1 } } as never,
      preview: preview as never,
      matchdayId: "matchday-1",
      disciplineId: "tdm",
      heimTeamId: "A",
      gastTeamId: "B",
      disziplinNr: 1,
      disziplinAnzahl: 2,
      danachName: null,
      bereitsGewertet: false,
    });
    expect([...(k.eingesetzteIds ?? [])].sort()).toEqual(["p1", "p2", "p3"]);
  });
  it("Erwartung aus dem gebuchten Spieltag liegt im Mittel bei dem, was gebucht wurde (22.12.)", () => {
    // schiefe Verteilung wie im Schnellschach: viele kleine Werte, wenige Spitzen
    const tag = Array.from({ length: 120 }, (_, i) => Math.round(4.8 * ((i + 0.5) / 120) ** 3 * 100) / 100);
    const q = tagesPpQuantile(tag)!;
    const erw = Array.from({ length: 120 }, (_, i) => erwartungAusEignung({ lage: (i + 0.5) / 120, rho: 0.8, quantile: q, ppAusWert: (w) => w }).pp);
    const mittel = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(Math.abs(mittel(erw) - mittel(tag))).toBeLessThan(0.05);
    expect(erw[119]!).toBeGreaterThan(erw[0]!);
    expect(tagesPpQuantile(tag.slice(0, 8))).toBeNull();
    expect(tagesPpQuantile(Array.from({ length: 40 }, () => 0))).toBeNull();
  });
  it("laufender Impact startet auf der Erwartung und endet an der Stelle des Rohwerts in der Tagesverteilung", () => {
    const quantile: Array<[number, number]> = [[0, 0], [0.5, 10], [1, 30]];
    const tagQuantile: Array<[number, number]> = [[0, 0], [0.5, 1], [1, 5]];
    for (const w of [2, 10, 22]) expect(wertAusQuantil(quantilVonWert(w, quantile), quantile)).toBeCloseTo(w, 6);
    const start = impactImSpieltag({ hochgerechnet: 12, erwartetRoh: 12, erwartung: 1.7, fortschritt: 0, quantile, tagQuantile });
    expect(start).toBeCloseTo(1.7, 6);
    const ende = impactImSpieltag({ hochgerechnet: 30, erwartetRoh: 12, erwartung: 1.7, fortschritt: 1, quantile, tagQuantile });
    expect(ende).toBeCloseTo(5, 6);
  });
  it("Kontext sammelt fuer die Tagesverteilung nur Motor-PP", () => {
    const k = baueArenaHudKontext({
      gameState: { teams: [], seasonState: { schedule: [], standings: {} }, season: { id: "s", currentMatchday: 1 } } as never,
      preview: {
        disciplinePreviews: [
          { disciplineId: "tdm", teamResults: [{ teamId: "A", entries: [{ playerId: "p1", pointsAwarded: 2.5, arenaBoxscoreImpactApplied: true }, { playerId: "p2", pointsAwarded: 9 }] }] },
        ],
      } as never,
      matchdayId: "matchday-1",
      disciplineId: "tdm",
      heimTeamId: "A",
      gastTeamId: "B",
      disziplinNr: 1,
      disziplinAnzahl: 2,
      danachName: null,
      bereitsGewertet: false,
    });
    expect(k.tagesPp).toEqual([2.5]);
  });
  it("Quelle: HUD und Spielende zeigen den Hinweis (Tooltip, sichtbare Erklaerzeile), die Buchung bleibt unberuehrt", () => {
    const hud = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
    const ende = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaSpielende.tsx"), "utf8");
    expect(hud).toContain("erwartungsHinweis(");
    expect(hud).toContain("ppTagesankerFuer(gameState, matchdayId)");
    expect(ende).toContain("arena-spielende-erwartung-erklaert");
    expect(ende).toContain("title={x.erwartungHinweis}");
  });
});

describe("Endstand: die Zahl des Siegers steht zuerst", () => {
  it("dreht Heim und Gast, wenn der Gast gewinnt", () => {
    const fmt = (v: number) => v.toFixed(1).replace(".", ",");
    expect(siegerStandZahlen([25.1, 29.9], fmt)).toBe("29,9 : 25,1");
    expect(siegerStandZahlen([29.9, 25.1], fmt)).toBe("29,9 : 25,1");
  });
});
