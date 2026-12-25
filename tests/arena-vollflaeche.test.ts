import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  berechneLeinwandBreite,
  messeNavigationsKante,
  messeRechtsFrei,
} from "@/app/foundation/battle-arena/ArenaVollflaecheBuehne";

/**
 * ARENA-VOLLFLAECHE (Chris 18.11., docs/design/arena-vollbild-18-11/): die Arena liegt als feste
 * Buehne ueber dem Fenster, die Leinwand nutzt die volle Breite und zeichnet scharf nach. Hier die
 * reinen Rechenregeln und die Vertraege zwischen Host, CSS und Motor.
 */

type Rechteck = { left: number; right: number; top: number; width: number; height: number };
function fakeDoc(elemente: Record<string, { rect: Rechteck; attrs?: Record<string, string> } | undefined>): Document {
  return {
    querySelector: (sel: string) => {
      const e = elemente[sel];
      if (!e) return null;
      return {
        getBoundingClientRect: () => e.rect,
        getAttribute: (name: string) => e.attrs?.[name] ?? null,
      };
    },
  } as unknown as Document;
}

describe("berechneLeinwandBreite", () => {
  it("16:9 (2560x1440 mit Icon-Schiene): volle Breite, die Hoehe reicht", () => {
    expect(berechneLeinwandBreite({ hauptBreite: 2488, rahmenHoehe: 1400, andereZeilenHoehe: 220 })).toBe(2488);
  });

  it("sehr breites, flaches Fenster: Breite folgt der Hoehe (1240:470), Rest bleibt Kulisse", () => {
    const b = berechneLeinwandBreite({ hauptBreite: 3000, rahmenHoehe: 800, andereZeilenHoehe: 200, untenMin: 130 });
    expect(b).toBe(Math.floor((800 - 200 - 130) * (1240 / 470)));
    expect(b).toBeLessThan(3000);
  });

  it("nie unter 320 px", () => {
    expect(berechneLeinwandBreite({ hauptBreite: 1200, rahmenHoehe: 200, andereZeilenHoehe: 300 })).toBe(320);
  });
});

describe("messeNavigationsKante", () => {
  it("Seitenleiste links: rechte Kante", () => {
    const doc = fakeDoc({ ".foundation-sidebar": { rect: { left: 0, right: 64, top: 0, width: 64, height: 1440 } } });
    expect(messeNavigationsKante(doc)).toBe(64);
  });

  it("ausgefahrene Icon-Schiene (Hover-Ueberlagerung) wird nicht nachgezogen", () => {
    const doc = fakeDoc({
      ".foundation-sidebar": { rect: { left: 0, right: 288, top: 0, width: 288, height: 1440 }, attrs: { "data-rail": "open" } },
    });
    expect(messeNavigationsKante(doc)).toBeNull();
  });

  it("Handy-Leiste oben (flach) oder keine Leiste: 0", () => {
    expect(messeNavigationsKante(fakeDoc({}))).toBe(0);
    const flach = fakeDoc({ ".foundation-sidebar": { rect: { left: 0, right: 412, top: 0, width: 412, height: 56 } } });
    expect(messeNavigationsKante(flach)).toBe(0);
  });
});

describe("messeRechtsFrei", () => {
  it("haelt die Ecke fuer Anmelde-Badge und Fehler-Flagge frei", () => {
    const doc = fakeDoc({
      ".oly-auth-status-badge": { rect: { left: 2300, right: 2548, top: 10, width: 248, height: 26 } },
      ".oly-bug-report-flag": { rect: { left: 2522, right: 2548, top: 44, width: 26, height: 26 } },
    });
    expect(messeRechtsFrei(doc, 2560)).toBe(2560 - 2300 + 8);
  });

  it("nichts oben rechts: 0", () => {
    expect(messeRechtsFrei(fakeDoc({}), 1920)).toBe(0);
  });
});

describe("Vertraege Host / CSS / Motor", () => {
  const wurzel = path.resolve(__dirname, "..");
  const css = readFileSync(path.join(wurzel, "public/mockups/battle-mode.css"), "utf8");
  const motor = readFileSync(path.join(wurzel, "public/mockups/battle-mode.engine.js"), "utf8");
  const host = readFileSync(path.join(wurzel, "app/foundation/battle-arena/FoundationBattleArenaHost.tsx"), "utf8");
  const html = readFileSync(path.join(wurzel, "public/mockups/battle-mode.html"), "utf8");

  it("CSS kennt die Buehne und die Leinwandbreite des Hosts", () => {
    expect(css).toContain('.oly-arena-buehne[data-voll="1"]{position:fixed');
    expect(css).toContain("var(--arena-cv-breite,100%)");
    expect(css).toContain("var(--arena-links,0px)");
  });

  it("der Host legt beide Ansichten (Test und Spieltag) in die Buehne", () => {
    expect(host.match(/<ArenaVollflaecheBuehne/g)?.length).toBe(2);
  });

  // Chris 07.12.: „basketball plötzlich mit altem HUD?“ -- nach „Zur Seite (Wertung)“ und „Weiter zu Disziplin 2“ blieb die
  // Vorliebe „Seite“ stehen (Host ohne key), Basketball oeffnete im alten Seitenlayout. Jetzt: jedes neue Spiel wieder Vollflaeche,
  // kein alter Kasten ueber der Buehne, der Seitenmodus im Spieltag zeigt kein eingebettetes Alt-Layout mehr.
  const buehne = readFileSync(path.join(wurzel, "app/foundation/battle-arena/ArenaVollflaecheBuehne.tsx"), "utf8");
  const stage = readFileSync(path.join(wurzel, "app/foundation/discipline-stage/DisciplineStageArena.tsx"), "utf8");
  it("neues Spiel (Spieltag + Disziplin) legt die Arena wieder als Vollflaeche", () => {
    expect(buehne).toMatch(/if \(vorliebeFuer !== spielKennung\) \{\s*setVorliebeFuer\(spielKennung\);\s*setVorliebe\(true\);/);
    // Ohne Sprung zum Ergebnisbild bleibt die Kennung je Spiel; „Genauer ansehen“ haengt seine Nummer an und holt die Vollflaeche zurueck.
    expect(host).toContain("spielKennung={spieltag.direktZumErgebnis ? `${vorstellungsSchluessel}#${spieltag.direktZumErgebnis}` : vorstellungsSchluessel}");
  });
  it("kein alter Kasten „Battle Arena · …“ mit eigenem Quick-Sim ueber der Buehne", () => {
    expect(host).not.toContain("oly-arena-spieltag-quicksim");
    expect(host).not.toContain("oly-arena-spieltag-kopf");
    // Quick-Sim steht seit 16.12. als Knopf in der Bedienleiste des HUD (Spieltag und Testansicht), der Host reicht nur die Funktion.
    const hud = readFileSync(path.join(wurzel, "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
    expect(hud).toContain('data-testid="oly-arena-buehne-quicksim"');
    expect(host).toContain("onQuickSim={quickSimMitStart}");
    expect(host).toContain("onQuickSim={starteQuickSim}");
  });
  it("Seitenmodus im Spieltag klappt die Arena zu einer Zeile zusammen (kein eingebettetes Alt-Layout)", () => {
    expect(buehne).toContain('data-seite-zu={seiteZu ? "1" : "0"}');
    expect(css).toContain('.oly-arena-buehne[data-seite-zu="1"]>.oly-arena-buehne-koerper{height:0;overflow:hidden;visibility:hidden');
  });
  it("Weiter zu Disziplin 2 haengt an der Kopfleiste der Vollflaeche (erst nach dem Spielende)", () => {
    // Seit 13.12. sitzt der Knopf in ArenaSpielende (Hauptknopf nach dem Spielende), der Host haengt ihn nur ein.
    const spielende = readFileSync(path.join(wurzel, "app/foundation/battle-arena/ArenaSpielende.tsx"), "utf8");
    expect(spielende).toContain('const kennung = unten ? "oly-arena-seite" : "oly-arena-buehne";');
    expect(spielende).toContain("data-testid={`${kennung}-weiter`}");
    expect(host).toContain("<SpielendeWeiterKnopf");
    expect(host).toMatch(/const spielEnde = endeInfo != null && endeInfo\.disziplin === disziplin;/);
    expect(host).toMatch(/const weiterKnopf = spielEnde \? \(spieltag\.weiter \?\? null\) : null;/);
    expect(stage).toContain("weiter: weiterKnopfEingabe,");
  });

  it("Motor: scharfe Leinwand fuer #cv und die Mini-DM-Buehne, logische Groesse bleibt 1240x470", () => {
    expect(motor).toContain("const cvScharf=leinwandScharf(cv,ctx);");
    expect(motor).toContain("scharf=cx?leinwandScharf(cv,cx):null;");
    expect(motor).toContain("cvScharf.pruefe()");
    expect(html).toContain('<canvas id="cv" width="1240" height="470">');
  });
  // 16.12. (Chris): Startkamera, einzeilige Leiste und Karte ohne Ueberdeckung in der Testansicht (Zeitfahren)
  it("Zeitfahren-Kamera steht vor dem Start auf der Aufstellung, die Karte weicht der Spielerkarten-Spalte, die Testleiste bleibt einzeilig", () => {
    const wurzel2 = path.resolve(__dirname, "..");
    const iso = readFileSync(path.join(wurzel2, "arena-engine/61-09-zeitfahren-iso-welt.js"), "utf8");
    expect(iso).toContain("if(rennT<=0&&LAEUFER&&LAEUFER.length)zfIsoKameraUpdate(1);");
    expect(iso).toContain("zfIsoKartenSpalteUnten()");
    expect(iso).toContain('.oly-hud-erlebnis .hud.kol.l');
    const css = readFileSync(path.join(wurzel2, "app/foundation/battle-arena/arena-hud-erlebnis.css"), "utf8");
    expect(css).toContain("flex-wrap:nowrap;white-space:nowrap");
    expect(css).toContain("@media (max-width:2300px)");
  });
});

describe("Ersatzweg ohne Motor (22.12.)", () => {
  it("die Buehne laedt ihre Gestaltung selbst, mit derselben Datei wie die Motor-Huelle", () => {
    const lies = (datei: string) => readFileSync(path.join(process.cwd(), datei), "utf8");
    const buehne = lies("app/foundation/battle-arena/ArenaVollflaecheBuehne.tsx");
    // Seit 25.12. haengt sie der gemeinsame Vorlader ein (laedt frueh, gilt erst in der Arena).
    expect(buehne).toContain("if (ohneMotor || vorraum) haengeBuehnenStilEin();");
    expect(lies("lib/foundation/battle-arena/arena-vorladen.ts")).toContain('const BUEHNE_STYLESHEET = "/mockups/battle-mode.css"');
    expect(buehne).toContain('import "./arena-hud-erlebnis.css"');
    expect(lies("public/mockups/battle-mode.html")).toContain('href="battle-mode.css"');
  });
});
