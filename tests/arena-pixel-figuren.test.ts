import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueArenaFigurenQuelle, baueArenaFigurenTabelle, leseArenaFigurenEingaben } from "../scripts/baue-arena-figuren.mjs";

/**
 * PIXEL-FIGUREN IM ARENA-MOTOR (02.11.): zweiter Zeichenpfad in zeichneSprite() fuer Spieler
 * mit eigenem PixelLab-Satz. Die Tests halten die drei Zusagen fest, die die Aenderung
 * ungefaehrlich machen:
 *   1. die Namens-Tabelle (battle-mode.figuren.js) ist aus dem Figuren-Index generiert und
 *      aktuell — keine von Hand gepflegte zweite Wahrheit;
 *   2. der Pfad ist rein zeichnend: kein Zufall, keine Schreibzugriffe auf die Einheit;
 *   3. unter file:// (Headless-Runner, Messskripte) bleibt er aus — dort laeuft der Motor
 *      bit-identisch wie vorher, inklusive aller Leinwand-Messungen.
 */
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const MOTOR = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");
const HUELLE = readFileSync(path.join(MOCKUPS, "battle-mode.html"), "utf8");

function pixelModul(): string {
  const start = MOTOR.indexOf("// PIXEL-FIGUREN (PixelLab, 02.11.)");
  const ende = MOTOR.indexOf("\n  function zeichnePixelFigur(", start);
  const endeFn = MOTOR.indexOf("\n  }\n", ende);
  expect(start).toBeGreaterThan(-1);
  expect(ende).toBeGreaterThan(start);
  // Nur Code, keine Kommentarzeilen (die erklaeren u.a. "kein rr()").
  return MOTOR.slice(start, endeFn)
    .split("\n")
    .filter((zeile) => !zeile.trim().startsWith("//"))
    .join("\n");
}

describe("Arena · PixelLab-Figuren statt Baukasten", () => {
  it("battle-mode.figuren.js ist aus Figuren-Index + Spielerliste generiert und aktuell", () => {
    const { index, spieler } = leseArenaFigurenEingaben();
    const erwartet = baueArenaFigurenQuelle(index, spieler);
    const ist = readFileSync(path.join(MOCKUPS, "battle-mode.figuren.js"), "utf8");
    expect(ist, "veraltet — `node scripts/baue-arena-figuren.mjs` laufen lassen").toBe(erwartet);
  });

  it("jede Figur im Index ist genau einem Spielernamen zugeordnet", () => {
    const { index, spieler } = leseArenaFigurenEingaben();
    const tabelle = baueArenaFigurenTabelle(index, spieler) as Record<string, { s: string }>;
    const slugs = Object.values(tabelle).map((e) => e.s);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(slugs)).toEqual(new Set(Object.keys(index)));
  });

  it("die Huelle laedt die Figuren-Tabelle VOR dem Motor", () => {
    const fig = HUELLE.indexOf('<script src="battle-mode.figuren.js"></script>');
    const motor = HUELLE.indexOf('<script src="battle-mode.engine.js"></script>');
    expect(fig).toBeGreaterThan(-1);
    expect(fig).toBeLessThan(motor);
  });

  it("der Pixel-Pfad ist rein zeichnend: kein Zufall, keine Zuweisung an die Einheit", () => {
    const modul = pixelModul();
    expect(modul).not.toMatch(/\brr\(/);
    expect(modul).not.toMatch(/Math\.random/);
    // Keine Schreibzugriffe der Form `u.feld=` / `u.feld+=` (Vergleiche `u.x===` sind erlaubt).
    expect(modul).not.toMatch(/\bu\.[A-Za-z_]+\s*(?:[+\-*/]?=)(?!=)/);
  });

  it("unter file:// bleibt der Pfad aus (Headless-Runner/Messungen unveraendert)", () => {
    expect(MOTOR).toMatch(/const PIXEL_FIGUR_AKTIV=/);
    expect(MOTOR).toContain("/^https?:$/.test(window.location.protocol)");
    expect(MOTOR).toContain("const PIXEL_FIGUREN=(PIXEL_FIGUR_AKTIV&&");
  });

  it("ohne geladene Figur faellt zeichneSprite() auf den alten Bauplan zurueck", () => {
    const start = MOTOR.indexOf("  function zeichneSprite(ctx,u,x,y,feldspiel){");
    const kopf = MOTOR.slice(start, start + 1500);
    expect(kopf).toContain("const pixFig=pixelFigurBereit(u.n);");
    expect(kopf).toContain("const b=pixFig?BAU_PIXEL:(BAU[u.n]||BAU_STD);");
  });
});

/**
 * ANGRIFF-SPERRFRAMES (10.11., Backlog #52 "Enforcer greift nur mit Fluegeln an"): Enforcers und
 * Lumen Serenes Angriff-Blaetter brechen an bestimmten Spalten in ein vom Charakter abgekoppeltes
 * Fluegel-Aufleuchten um (Bildbefund, s. Kommentar bei PIXEL_ANGRIFF_SPERRFRAMES im Motor) -- die
 * Auswahllogik selbst war nie der Fehler. angriffFrameSicher() faengt genau diese Spalten ab und
 * faellt auf die naechstniedrigere GUTE Spalte desselben, bereits vorhandenen Blatts zurueck,
 * ohne irgendetwas an u.lunge/der Simulation zu aendern. Die Funktion ist eine reine
 * Index-Abbildung ohne DOM-Abhaengigkeit, deshalb hier direkt aus dem Motor-Quelltext extrahiert
 * und ausgewertet statt ueber eine Leinwand/einen Browser.
 */
function angriffFrameSicherModul(): { angriffFrameSicher: (name: string | null, dir: string, f: number) => number; sperrframes: Record<string, Record<string, number[]>> } {
  const start = MOTOR.indexOf("const PIXEL_ANGRIFF_SPERRFRAMES=");
  const ende = MOTOR.indexOf("\n  function zeichnePixelFigur(", start);
  expect(start, "PIXEL_ANGRIFF_SPERRFRAMES nicht gefunden").toBeGreaterThan(-1);
  expect(ende).toBeGreaterThan(start);
  const quelle = MOTOR.slice(start, ende);
  const fabrik = new Function(`${quelle}\nreturn {angriffFrameSicher, sperrframes: PIXEL_ANGRIFF_SPERRFRAMES};`);
  return fabrik();
}

describe("Arena · PixelLab-Figuren · Angriff-Sperrframes (Backlog #52)", () => {
  it("Enforcer Sueden: die kaputte Spalte 15 faellt auf die letzte gute Spalte 14 zurueck", () => {
    const { angriffFrameSicher } = angriffFrameSicherModul();
    expect(angriffFrameSicher("Enforcer", "south", 15)).toBe(14);
  });

  it("Enforcer: unbetroffene Spalten/Richtungen bleiben unveraendert", () => {
    const { angriffFrameSicher } = angriffFrameSicherModul();
    expect(angriffFrameSicher("Enforcer", "south", 16)).toBe(16);
    expect(angriffFrameSicher("Enforcer", "south", 0)).toBe(0);
    expect(angriffFrameSicher("Enforcer", "south", 14)).toBe(14);
    expect(angriffFrameSicher("Enforcer", "east", 16)).toBe(16);
    expect(angriffFrameSicher("Enforcer", "north", 16)).toBe(16);
  });

  it("Lumen Serene Sueden: jede kaputte Spalte (7-13) faellt auf die letzte gute Spalte 6 zurueck", () => {
    const { angriffFrameSicher } = angriffFrameSicherModul();
    for (let f = 7; f <= 13; f++) {
      expect(angriffFrameSicher("Lumen Serene", "south", f), `Spalte ${f}`).toBe(6);
    }
    expect(angriffFrameSicher("Lumen Serene", "south", 6)).toBe(6);
    expect(angriffFrameSicher("Lumen Serene", "south", 16)).toBe(16);
    expect(angriffFrameSicher("Lumen Serene", "east", 10)).toBe(10);
  });

  it("jede andere Figur (kein Tabelleneintrag) ist unveraendert -- kein globaler Seiteneffekt", () => {
    const { angriffFrameSicher } = angriffFrameSicherModul();
    expect(angriffFrameSicher("Draco", "south", 16)).toBe(16);
    expect(angriffFrameSicher(null, "south", 16)).toBe(16);
    expect(angriffFrameSicher(undefined as unknown as string, "east", 9)).toBe(9);
  });

  it("die Tabelle selbst sperrt nie Spalte 0 (sonst gaebe es keine garantiert gute Ersatzspalte)", () => {
    const { sperrframes } = angriffFrameSicherModul();
    for (const [name, richtungen] of Object.entries(sperrframes)) {
      for (const [dir, spalten] of Object.entries(richtungen)) {
        expect(spalten, `${name}/${dir}`).not.toContain(0);
      }
    }
  });
});

/**
 * SCHIEDSRICHTER ALS PIXELLAB-FIGUR (17.11., Chris: "hud Effekte und schiri auch über Pixel lab").
 * Der Schiri steht unter dem Nicht-Spieler-Schluessel "__schiri" im Figuren-Index; Kader, Scouting
 * und Sprite-Galerie sehen ihn nie. Im Motor ist er reine Anzeige: fsSchiri bekommt keine neuen
 * Felder (Wertungs-Fingerabdruck), der Anpfiff wartet nicht auf sein Bild, und ohne Bild bleibt die
 * Canvas-Figur.
 */
describe("Arena · Schiedsrichter als PixelLab-Figur", () => {
  it("__schiri steht in der Motor-Tabelle unter seinem Slug, mit Grundposen, Pfiff und Laufzyklus Sued/Ost/Nord", () => {
    const { index, spieler } = leseArenaFigurenEingaben();
    const tabelle = baueArenaFigurenTabelle(index, spieler) as Record<
      string,
      { s: string; r: string[]; a: Record<string, Record<string, unknown>> }
    >;
    expect(tabelle.__schiri?.s).toBe("__schiri");
    // Seit 14.12. mit Schraegbildern (acht Richtungen), Lauf zusaetzlich Suedost/Nordost.
    expect(new Set(tabelle.__schiri!.r)).toEqual(
      new Set(["south", "east", "west", "north", "south-east", "south-west", "north-east", "north-west"]),
    );
    expect(Object.keys(tabelle.__schiri!.a.pfiff ?? {}).sort()).toEqual(["east", "north", "south"]);
    expect(Object.keys(tabelle.__schiri!.a.walk ?? {}).sort()).toEqual(["east", "north", "north-east", "south", "south-east"]);
    expect((spieler as { name: string }[]).some((p) => p.name.startsWith("__"))).toBe(false);
  });

  it("Galerie und Spieler-Lookup fuehren den Schiri nicht als Spieler", async () => {
    const { listFigurSprites, getFigurSpriteBySlug } = await import("../lib/data/figurenSprites");
    expect(listFigurSprites().some((f) => f.slug.startsWith("__"))).toBe(false);
    expect(getFigurSpriteBySlug("__schiri")).toBeNull();
  });

  it("fsSchiri bleibt bei seinen fuenf Feldern; Anzeige ueber Stellvertreter mit Canvas-Rueckfall", () => {
    expect(MOTOR).toContain("fsSchiri={x:ruhe.x,y:ruhe.y,zielX:ruhe.x,zielY:ruhe.y,pfiffT:0};");
    const start = MOTOR.indexOf("  function zeichneSchiriPixel(s,pfeift){");
    const ende = MOTOR.indexOf("\n  // Kuerzester Abstand eines Punkts", start);
    const block = MOTOR.slice(start, ende);
    expect(start).toBeGreaterThan(-1);
    // Im ganzen Schiri-Zeichenblock keine Zuweisung an s.<feld> (s = fsSchiri).
    expect(block).not.toMatch(/\bs\.[A-Za-z_]+\s*(?:[+\-*/]?=)(?!=)/);
    expect(block).toContain("if(zeichneSchiriPixel(s,pfeift)){");
    expect(block).toContain("const z=pixelFigurBereit(SCHIRI_FIGUR);\n    if(!z)return false;");
    // Der Anpfiff wartet nur auf pixelFigurenImSpiel -- der Schiri wird dort nie angemeldet.
    expect(MOTOR).not.toMatch(/pixelFigurVorladen\([^)]*SCHIRI_FIGUR/);
  });
});
