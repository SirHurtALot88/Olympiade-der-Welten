/** Chris 23.12.: an offenen Antworten steht nichts, was Plus oder Minus verraet (lib/ereignisse/vor-der-wahl.ts). */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { EreignisFolge } from "@/lib/ereignisse/typen";
import { gemischteOptionen, markenVorDerWahl, textVorDerWahl, VERRAETER } from "@/lib/ereignisse/vor-der-wahl";

const ordner = "lib/ereignisse";
const katalog = readdirSync(ordner)
  .filter((d) => d.startsWith("katalog"))
  .map((d) => readFileSync(`${ordner}/${d}`, "utf8"))
  .join("\n");
/** Katalogtexte mit gefuellten Platzhaltern, damit die Muster wie auf dem Bildschirm greifen. */
const zeilen = katalog.split("\n").map((z) => z.replace(/\$\{[^}]*\}/g, "X"));

describe("Vor der Wahl", () => {
  it("zeigt nur Taten, Versprechen und den eigenen Preis, alles in einer Farbe", () => {
    const folgen: EreignisFolge[] = [
      { art: "moral", spielerIds: ["a"], punkte: 5, wer: "Ada", grund: "fühlt sich gesehen" },
      { art: "fans", prozent: -2 },
      { art: "vertrauen", punkte: 0.1 },
      { art: "regel", wer: "Kader", punkte: -3, dauer: "2 Spieltage" },
      { art: "beziehung", wer: "Ada und Bo", paare: [{ a: "a", b: "b", punkte: 4 }] },
      { art: "zustand", facilityId: "x", punkte: -5, wer: "Arena" },
      { art: "kasse", betrag: -1, an: "aus dem Liga-Topf" },
      { art: "kasse", betrag: 0.3, an: "an die Stadt" },
      { art: "merken", spielerIds: ["c"], wer: "Cleo" },
      { art: "zusage", spielerId: "a", wer: "Ada", einsaetze: 2, spieltage: 3, gehalten: 3, gebrochen: -8 },
      { art: "wette", wette: { art: "rang", bisSpieltag: 15, zielRang: 8, gehalten: 0.2, gebrochen: -0.5 }, satz: "gehalten Vertrauen +0,2" },
    ];
    const marken = markenVorDerWahl(folgen);
    expect(marken.map((m) => m.text)).toEqual([
      "Beziehung wächst: Ada und Bo",
      "kostet 0,3 C an die Stadt",
      "Cleo auf die Merkliste",
      "Zusage: 2 Einsätze in 3 Spieltagen",
      "Zusage: Rang 8 nach Spieltag 15",
    ]);
    expect(new Set(marken.map((m) => m.ton))).toEqual(new Set(["n"]));
    expect(marken.map((m) => m.text).join(" ")).not.toMatch(/[+−]|Moral|Fans|Vertrauen/);
    // Zerstreiten sie sich, ist das die Ueberraschung: davon steht vorher nichts da.
    expect(markenVorDerWahl([{ art: "beziehung", wer: "Ada und Bo:", paare: [{ a: "a", b: "b", punkte: -5 }] }])).toEqual([]);
  });

  it("kennt nur Saetze, die noch in einem Katalog stehen, und entfernt sie", () => {
    for (const [muster] of VERRAETER) {
      const treffer = zeilen.filter((z) => muster.test(z));
      // Der Preis des Kapitaenswechsels wird zur Laufzeit aus Teilen gebaut.
      if (muster.source.includes("Wer neu übernimmt")) expect(katalog).toContain("Wer neu übernimmt, bekommt Moral");
      else expect(treffer.length, muster.source).toBeGreaterThan(0);
    }
    expect(textVorDerWahl("Die Binde geht an den Vize. Wer neu übernimmt, bekommt Moral +6, Ada verliert durch die Absetzung 5 Moral.")).toBe("Die Binde geht an den Vize.");
    expect(textVorDerWahl("Ein Abend außer der Reihe könnte helfen. Er kostet Geld, und beim zweiten Mal wirkt er nur noch halb so stark.")).toBe("Ein Abend außer der Reihe könnte helfen. Er kostet Geld.");
  });

  it("mischt die Antworten je Brief fest, ohne welche zu verlieren", () => {
    const optionen = ["a", "b", "c", "d"].map((id) => ({ id, label: id, detail: "", folgen: [] }));
    const ids = (brief: string) => gemischteOptionen(brief, optionen).map((o) => o.id).join("");
    expect(ids("s1:4:W-D:L18")).toBe(ids("s1:4:W-D:L18"));
    expect([...ids("s1:4:W-D:L18")].sort().join("")).toBe("abcd");
    expect(new Set(Array.from({ length: 40 }, (_, i) => ids(`brief-${i}`)[0])).size).toBeGreaterThan(1);
  });
});
