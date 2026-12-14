import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sichereDraftMarke } from "@/app/foundation/draft-modern/draft-tor";
import { naechsterPickText, rundePick } from "@/app/foundation/draft-modern/draft-format";
import { filterSchluessel, liesGemerkt, schreibeGemerkt } from "@/app/foundation/shared/filter-gedaechtnis";
import { pickeAusProfil } from "@/app/foundation/shared/GrossesProfil";
import { MeinKaderListe } from "@/app/foundation/shared/MeinKaderPanel";

function speicher() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

describe("Filter bleiben je Spielstand und Team gespeichert", () => {
  it("Schlüssel trennt Spielstand, Team und Feld", () => {
    const a = filterSchluessel("draft-brett", "save-1", "suche", "team-a");
    expect(a).not.toBe(filterSchluessel("draft-brett", "save-1", "suche", "team-b"));
    expect(a).not.toBe(filterSchluessel("draft-brett", "save-2", "suche", "team-a"));
    expect(a).not.toBe(filterSchluessel("draft-brett", "save-1", "suche"));
    expect(filterSchluessel("markt", "save-1", "suche", "")).toBe(filterSchluessel("markt", "save-1", "suche", null));
  });

  it("alle Filterfelder des Bretts überleben ein Zurück (Schreiben, dann frisches Lesen)", () => {
    const sp = speicher();
    const fk = (f: string) => filterSchluessel("draft-brett", "s1", f, "t1");
    schreibeGemerkt(fk("suche"), "bard", "", sp);
    schreibeGemerkt(fk("leistbar"), true, false, sp);
    schreibeGemerkt(fk("achsenMin"), { pow: 3 }, {}, sp);
    schreibeGemerkt(fk("reiter"), "picks", "frei", sp);
    schreibeGemerkt(fk("blatt"), 2, 0, sp);
    schreibeGemerkt(fk("sortUm"), true, false, sp);
    expect(liesGemerkt(fk("suche"), "", sp)).toBe("bard");
    expect(liesGemerkt(fk("leistbar"), false, sp)).toBe(true);
    expect(liesGemerkt(fk("achsenMin"), {}, sp)).toEqual({ pow: 3 });
    expect(liesGemerkt(fk("reiter"), "frei", sp)).toBe("picks");
    expect(liesGemerkt(fk("blatt"), 0, sp)).toBe(2);
    expect(liesGemerkt(fk("sortUm"), false, sp)).toBe(true);
    // anderes Team sieht davon nichts
    expect(liesGemerkt(filterSchluessel("draft-brett", "s1", "suche", "t2"), "", sp)).toBe("");
  });

  it("gesperrter Speicher wirft nie", () => {
    const kaputt = { getItem: () => { throw new Error("gesperrt"); }, setItem: () => { throw new Error("gesperrt"); }, removeItem: () => { throw new Error("gesperrt"); } };
    expect(liesGemerkt("k", "start", kaputt)).toBe("start");
    expect(() => schreibeGemerkt("k", "x", "start", kaputt)).not.toThrow();
  });
});

describe("Pick als Runde und Platz (R1-P17)", () => {
  it("normaler Pick ohne Nula", () => {
    expect(rundePick({ runde: 1, platz: 17 })).toBe("R1-P17");
    expect(rundePick({ runde: 4, platz: 5 })).toBe("R4-P5");
  });
  it("mit Nula (Versatz 1): Nula ist R1-P1, Runde 1 rückt um eins, ab Runde 2 unverändert", () => {
    expect(rundePick({ runde: 1, platz: 1, quelle: "sonderregel" }, 1)).toBe("R1-P1");
    expect(rundePick({ runde: 1, platz: 1, quelle: "ki" }, 1)).toBe("R1-P2");
    expect(rundePick({ runde: 1, platz: 32 }, 1)).toBe("R1-P33");
    expect(rundePick({ runde: 2, platz: 3 }, 1)).toBe("R2-P3");
  });
  it("Nachzug und fehlender Platz", () => {
    expect(rundePick({ runde: 3, platz: null, quelle: "nachzug" })).toBe("Nachzug");
    expect(rundePick({ runde: 3, platz: null })).toBe("R3");
  });
  it("aktueller Pick aus der Zugfolge", () => {
    expect(naechsterPickText({ naechste: [{ runde: 1, platz: 16 }], anzeigeVersatz: 1 })).toBe("R1-P17");
    expect(naechsterPickText({ naechste: [], anzeigeVersatz: 0 })).toBe("–");
  });
});

describe("Pick aus dem Spielerprofil", () => {
  it("schließt das Profil nach erfolgreichem Pick", async () => {
    const zu = vi.fn();
    await expect(pickeAusProfil(async () => true, zu, "p1", "Corven")).resolves.toBe(true);
    expect(zu).toHaveBeenCalledTimes(1);
    await pickeAusProfil(() => undefined, zu, "p1", "Corven");
    expect(zu).toHaveBeenCalledTimes(2);
  });
  it("lässt das Profil bei Fehler offen", async () => {
    const zu = vi.fn();
    await expect(pickeAusProfil(async () => false, zu, "p1", "Corven")).resolves.toBe(false);
    await expect(pickeAusProfil(async () => { throw new Error("x"); }, zu, "p1", "Corven")).resolves.toBe(false);
    expect(zu).not.toHaveBeenCalled();
  });
});

describe("Marke „Draft offen“ am History-Eintrag", () => {
  const alt = globalThis.window;
  afterEach(() => {
    (globalThis as { window?: unknown }).window = alt;
  });
  function falschesFenster(state: unknown) {
    const fenster = {
      history: { state, replaceState: vi.fn((s: unknown) => { fenster.history.state = s; }), pushState: vi.fn() },
      location: { href: "http://x/foundation" },
    };
    (globalThis as { window?: unknown }).window = fenster;
    return fenster;
  }
  it("beschriftet einen Eintrag ohne Marke und lässt einen markierten in Ruhe", () => {
    const f = falschesFenster({ a: 1 });
    expect(sichereDraftMarke("s1")).toBe(true);
    expect(f.history.replaceState).toHaveBeenCalledTimes(1);
    expect(sichereDraftMarke("s1")).toBe(false);
    expect(f.history.replaceState).toHaveBeenCalledTimes(1);
    expect(sichereDraftMarke("anderer")).toBe(true);
  });
});

describe("Klassen in Klassenfarbe im Kader", () => {
  it("Mein Kader färbt die Klasse (auch bei verletzt und raus aus Top 6)", () => {
    const html = renderToStaticMarkup(
      createElement(MeinKaderListe, {
        disziplinName: "Basketball",
        eigene: [
          { playerId: "a", name: "Anna", className: "Bard", portraitUrl: null, wert: 80 },
          { playerId: "b", name: "Bert", className: "Rogue", portraitUrl: null, wert: 70, verletzt: true },
        ],
        kandidat: { playerId: "c", name: "Cora", className: "Sprinter", portraitUrl: null, wert: 75, text: "75" },
        kader: 2,
        pflicht: 6,
        wunsch: null,
        max: 8,
        onProfil: () => undefined,
      }),
    );
    for (const k of ["Bard", "Rogue", "Sprinter"]) expect(html).toMatch(new RegExp(`data-testid="klasse-farbe"[^>]*>(<img[^>]*>)?${k}`));
    expect(html).not.toMatch(/<small>\s*(Bard|Rogue|Sprinter)\s*<\/small>/);
  });
});

import { renderToStaticMarkup as rts } from "react-dom/server";
import WeitereFilterPanel from "@/app/foundation/transfermarkt-modern/WeitereFilterPanel";
import { LEERE_FILTER, setzeAttributFilterZurueck, zaehleAktiveFilter } from "@/lib/market/transfermarkt-weitere-filter";

describe("Attribute-Filter zurücksetzen", () => {
  const gesetzt = { ...LEERE_FILTER, farben: ["pow"] as never, mwMin: 5, attributMin: { speed: 4, dexterity: 3 } as never };
  it("löscht nur die Mindestnoten je Attribut", () => {
    const neu = setzeAttributFilterZurueck(gesetzt);
    expect(neu.attributMin).toEqual({});
    expect(neu.farben).toEqual(["pow"]);
    expect(neu.mwMin).toBe(5);
    expect(zaehleAktiveFilter(neu)).toBe(zaehleAktiveFilter(gesetzt) - 2);
    expect(gesetzt.attributMin).not.toEqual({});
  });
  it("Knopf nur sichtbar, wenn eine Mindestnote gesetzt ist", () => {
    expect(rts(createElement(WeitereFilterPanel, { filter: gesetzt, onChange: () => undefined }))).toContain("tm-attribute-zuruecksetzen");
    expect(rts(createElement(WeitereFilterPanel, { filter: LEERE_FILTER, onChange: () => undefined }))).not.toContain("tm-attribute-zuruecksetzen");
  });
});
