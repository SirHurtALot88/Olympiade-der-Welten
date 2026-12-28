import fs from "node:fs";
import { describe, expect, it } from "vitest";

import type { ErgebnisTeile } from "@/lib/resolve/ergebnis-teile";
import { marke } from "@/lib/zeitung/bausteine-sonder";
import { klartext, klubSatz, disziplin } from "@/lib/zeitung/sprache";
import { bestimmeUrsache, kastenZeilen } from "@/lib/zeitung/warum";
import { alleWarumSaetze } from "@/lib/zeitung/warum-saetze";

const teile = (p: Partial<ErgebnisTeile>): ErgebnisTeile => {
  const t = { quelle: "arena" as const, staerke: 300, form: 0, karte: 0, moral: 0, kapitaen: 0, verletzung: 0, ermuedung: 0, rolle: 0, uebrige: 0, ...p };
  const gesamt = t.staerke + t.form + t.karte + t.moral + t.kapitaen + t.verletzung + t.ermuedung + t.rolle + t.uebrige;
  return { ...t, gesamt: p.gesamt ?? gesamt };
};

describe("Arenabote: Warum", () => {
  it("nennt den groessten Grund aus den gespeicherten Anteilen", () => {
    const u = (w: Partial<ErgebnisTeile>, l: Partial<ErgebnisTeile> = {}, star = false) => bestimmeUrsache(teile(w), teile(l), star).ursache;
    expect(u({ staerke: 340 })).toBe("besetzung");
    expect(u({ staerke: 340 }, {}, true)).toBe("star");
    expect(u({ karte: 30 })).toBe("vorbereitungPlus");
    expect(u({ karte: 0 }, { karte: -30 })).toBe("vorbereitungMinus");
    expect(u({ karte: 20 }, { karte: -20 })).toBe("vorbereitungBeide");
    expect(u({ form: 30 })).toBe("form");
    expect(u({}, { form: -30 })).toBe("formSchwach");
    expect(u({ kapitaen: 20 })).toBe("kapitaen");
    expect(u({}, { verletzung: -30 })).toBe("verletzung");
    expect(u({ staerke: 302 })).toBe("augenhoehe");
    expect(u({ staerke: 270 })).toBe("gedreht");
    expect(u({ staerke: 310, karte: 10, form: 10, kapitaen: 10, rolle: 10 })).toBe("kleinigkeiten");
  });

  it("druckt nie zweimal dieselbe Rekordzahl", () => {
    expect(marke(4.82, 4.78)).toContain("4,82 PP an einem Spieltag, die alte Marke lag bei 4,78.");
    expect(marke(4.801, 4.8)).not.toContain("alte Marke");
    expect(marke(5.2, 4.8)).toContain("5,2 PP");
  });

  it("zeigt Besetzung und Vorbereitung immer und keine genauen Werte", () => {
    const zeilen = kastenZeilen(bestimmeUrsache(teile({ form: 40, kapitaen: 12, rolle: 8, verletzung: 0 }), teile({ verletzung: -20 })));
    expect(zeilen.map((z) => z.posten)).toEqual(expect.arrayContaining(["besetzung", "vorbereitung", "form"]));
    expect(zeilen.length).toBeLessThanOrEqual(4);
    for (const z of zeilen) expect(Math.round(z.anteil * 100) % 5 === 0 || z.anteil === 0.02).toBe(true);
  });
});

/** Chris 28.12.: in der Zeitung steht nie „Formkarte“, „Karte gespielt“ oder ein Kartenspiel-Wortwitz. */
const KARTENWORT = /(karten?(?!\w*haus)|trumpf|joker|ärmel|gestochen|\bsticht\b|ausgereizt|misch|\bpoker|\bass\b|\bblatt\b|bessere hand|anpfiff)/i;
const ohneSchiri = (s: string) => s.replace(/\b(rote|gelbe)[nr]?\s+karten?\b/gi, "");

describe("Arenabote: keine Kartenwoerter", () => {
  it("in keinem Satz des Warum, fuer Ein- und Mehrzahl", () => {
    const saetze = ["Blazing Beasts", "Well Done"].flatMap((name) =>
      alleWarumSaetze({ W: klubSatz("w", name), L: klubSatz("l", name), dz: disziplin("fechten", "Fechten"), P: ["Nytharos"] }).map((s) => klartext(s.text)),
    );
    expect(saetze.length).toBeGreaterThan(400);
    expect(saetze.filter((s) => KARTENWORT.test(ohneSchiri(s)))).toEqual([]);
    expect(saetze.filter((s) => /undefined|\[object| {2}|\.\./.test(s))).toEqual([]);
  });

  it("in keinem Text der Zeitung", () => {
    const funde = fs.readdirSync("lib/zeitung").flatMap((datei) => {
      // Ohne Kommentare: dort darf erklaert werden, was nicht gedruckt wird.
      const code = fs.readFileSync(`lib/zeitung/${datei}`, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
      const texte = code.match(/`[^`]*`|"[^"\n]*"/g) ?? [];
      return texte.filter((t) => /formkarte|karte[n]?\s+(gespielt|gelegt|gestochen)|haben gestochen|auf eine karte|bessere hand|\btrumpf|\bjoker\b/i.test(t)).map((t) => `${datei}: ${t}`);
    });
    expect(funde).toEqual([]);
  });
});
