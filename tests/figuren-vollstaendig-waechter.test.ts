import { describe, expect, it } from "vitest";

import { AUSNAHMEN_ORDNER, KATEGORIEN, leseEingaben, pngMasse, pruefeStruktur } from "../scripts/pruefe-figuren-vollstaendig.mjs";

/**
 * WAECHTER FIGUREN-VOLLSTAENDIGKEIT (07.12., docs/design/figuren-vollstaendig-07-12.md).
 *
 * Chris am 07.12.: „gucken dass am ende alle chars die da sind welche haben“. Jede Figur im Index
 * data/generated/figuren-sprites.json hat ihre vier Grundposen und die vier Kanon-Arten walk/angriff/
 * treffer/tod in Sued, Ost und Nord; jede Datei liegt im Repo, Bildzahl und Streifenbreite passen, und
 * Index, Ordner, Arten-Datei, Fussabdruck und battle-mode.figuren.js stimmen ueberein.
 *
 * Nur die Strukturstufe (PNG-Koepfe, keine Dekodierung). Die Bildpruefung (leere Bilder, Drehung zur
 * Kamera) laeuft per `node scripts/pruefe-figuren-vollstaendig.mjs --pixel`.
 */

describe("Figuren-Vollstaendigkeit (Waechter)", () => {
  const ergebnis = pruefeStruktur(leseEingaben());
  const fehler = ergebnis.befunde.filter((b: { schwere: string }) => b.schwere === "fehler");

  it("prueft alle Figuren des Index (rund 375 Spielerfiguren plus Schiedsrichter)", () => {
    expect(ergebnis.figuren.length).toBeGreaterThanOrEqual(370);
    expect(ergebnis.streifen.length).toBeGreaterThanOrEqual(370 * 12);
  });

  it("keine Strukturfehler: Grundposen, Kanon-Arten je Richtung, Dateien, Bildzahl, Fussabdruck, Arena-Tabelle", () => {
    const text = fehler.map((b: { slug: string; kategorie: string; detail: string }) => `${b.slug}: ${b.kategorie} ${b.detail}`);
    expect(text).toEqual([]);
  });

  it("jede Spielerfigur hat walk/angriff/treffer/tod in Sued, Ost und Nord im Motor", () => {
    const { index } = leseEingaben();
    const ohne: string[] = [];
    for (const [slug, e] of Object.entries(index as Record<string, { animationen: { kind: string; dirs: string[] }[] }>)) {
      if (slug.startsWith("__")) continue;
      for (const art of ["walk", "angriff", "treffer", "tod"]) {
        for (const r of ["south", "east", "north"]) {
          if (!e.animationen.some((g) => g.kind === art && g.dirs.includes(r))) ohne.push(`${slug} ${art} ${r}`);
        }
      }
    }
    expect(ohne).toEqual([]);
  });

  it("die Ausnahmeliste ist nicht veraltet", () => {
    const gemeldet = new Set(
      ergebnis.befunde.filter((b: { kategorie: string }) => b.kategorie === "ordner-ausnahme").map((b: { slug: string }) => b.slug),
    );
    for (const a of AUSNAHMEN_ORDNER.keys()) expect(gemeldet.has(a), `${a} steht in AUSNAHMEN_ORDNER, liegt aber nicht mehr als Ordner ohne Eintrag vor`).toBe(true);
  });

  it("Kategorien und PNG-Kopf-Leser sind stimmig", () => {
    for (const b of ergebnis.befunde) expect(KATEGORIEN).toHaveProperty(b.kategorie);
    const s = ergebnis.streifen[0];
    const m = pngMasse(`${leseEingaben().ordner}/${s.slug}/${s.datei}`);
    expect(m && m.w % s.frames).toBe(0);
  });
});
