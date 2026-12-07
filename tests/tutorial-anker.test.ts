import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ERSTE_SAISON_TOUR, HILFE_SCHRITT, alleTourAnker, schrittFuerId } from "@/lib/tutorial/touren";
import { DELEGATION_BEREICHE } from "@/lib/foundation/team-delegation";

/**
 * WAECHTER (Konzept Abschnitt 4): jeder Ziel-Anker aus `lib/tutorial/touren.ts` muss im Quelltext der Seiten vorkommen, an einem Element mit
 * `data-tutorial`. Wer beim Umbau einer Seite einen Anker loescht, bekommt einen roten Test statt einer stillen, kaputten Tour.
 * Dazu die Datenform der Touren: eindeutige IDs, Texte da, Bereiche gueltig, Formkarten-Text stimmt mit der Regel ueberein.
 */
const WURZELN = ["app", "components"];

function dateien(dir: string, aus: string[] = []): string[] {
  for (const eintrag of readdirSync(dir)) {
    const voll = path.join(dir, eintrag);
    const info = statSync(voll);
    if (info.isDirectory()) {
      if (eintrag === "node_modules" || eintrag === ".next") continue;
      dateien(voll, aus);
    } else if (/\.tsx$/.test(eintrag)) {
      aus.push(voll);
    }
  }
  return aus;
}

function gefundeneAnker(): Map<string, string[]> {
  const gefunden = new Map<string, string[]>();
  for (const wurzel of WURZELN) {
    for (const datei of dateien(path.join(process.cwd(), wurzel))) {
      const text = readFileSync(datei, "utf8");
      if (!text.includes("data-tutorial") && !text.includes("tutorialAnker") && !text.includes("tutorial=")) continue;
      for (const treffer of text.matchAll(/["'`]([a-z][a-z0-9-]*\.[a-z][a-z0-9-]*)["'`]/g)) {
        const liste = gefunden.get(treffer[1]) ?? [];
        liste.push(path.relative(process.cwd(), datei));
        gefunden.set(treffer[1], liste);
      }
    }
  }
  return gefunden;
}

describe("Tutorial: Anker-Waechter", () => {
  it("jeder Anker der Touren kommt im Quelltext der Seiten vor", () => {
    const da = gefundeneAnker();
    const fehlend = alleTourAnker().filter((anker) => !da.has(anker));
    expect(fehlend).toEqual([]);
  });

  it("Anker haben die Form <seite>.<name> (kleingeschrieben)", () => {
    for (const anker of alleTourAnker()) expect(anker).toMatch(/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/);
  });
});

describe("Tutorial: Datenform der Touren", () => {
  const alle = [...ERSTE_SAISON_TOUR, HILFE_SCHRITT];

  it("Schritt-IDs sind eindeutig und findbar", () => {
    const ids = alle.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(schrittFuerId(id)?.id).toBe(id);
  });

  it("jeder Schritt hat Titel und die drei Zeilen Was ist das, Was tust du, Was bewirkt es", () => {
    for (const s of alle) {
      expect(s.titel.trim().length, s.id).toBeGreaterThan(3);
      expect(s.was.trim().length, s.id).toBeGreaterThan(10);
      expect(s.tun.trim().length, s.id).toBeGreaterThan(5);
      expect(s.wirkt.trim().length, s.id).toBeGreaterThan(5);
    }
  });

  it("Bereiche sind echte Delegations-Bereiche, Kapitel 1 bis 10, Pflicht-Schritte mit Pflicht-ID", () => {
    for (const s of alle) {
      if (s.bereich) expect(DELEGATION_BEREICHE).toContain(s.bereich);
      expect(s.kapitel).toBeGreaterThanOrEqual(1);
      expect(s.kapitel).toBeLessThanOrEqual(10);
    }
    for (const s of ERSTE_SAISON_TOUR.filter((x) => x.art === "pflicht" && x.id !== "draft-startwahl")) expect(s.pflichtId, s.id).toBeTruthy();
  });

  it("die Tour hat 30 Schritte in zehn Kapiteln, Kapitel 1 bis 10 sind in der Liste aufsteigend", () => {
    expect(ERSTE_SAISON_TOUR).toHaveLength(30);
    const kapitel = ERSTE_SAISON_TOUR.map((s) => s.kapitel);
    expect([...kapitel].sort((a, b) => a - b)).toEqual(kapitel);
    expect(new Set(kapitel).size).toBe(10);
  });

  it("Formkarten-Text stimmt mit der Regel ueberein (Chris, 07.12.): je Disziplin, zwei Plaetze, nicht auf einzelne Spieler", () => {
    const text = schrittFuerId("einsatz-formkarten");
    const alles = `${text?.was} ${text?.tun} ${text?.wirkt}`;
    expect(alles).toMatch(/Disziplin/);
    expect(alles).toMatch(/nicht für einzelne Spieler/);
    expect(alles).toMatch(/Platz 1 nimmt Plus- oder Minuskarten, Platz 2 nur Pluskarten/);
    expect(alles).toMatch(/Farbbonus/);
    expect(alles).not.toMatch(/auf einen gesetzten Spieler ziehen|zählt die Karte doppelt|für einen Gegner/);
  });

  it("keine Er/Sie-Anrede und keine Ich-Form in den Texten (neutrale Du-Form)", () => {
    for (const s of alle) {
      const alles = `${s.titel} ${s.was} ${s.tun} ${s.wirkt}`;
      expect(alles, s.id).not.toMatch(/\b(Sie|Ihnen|Ihr|ich|mein|meine)\b/);
    }
  });
});
