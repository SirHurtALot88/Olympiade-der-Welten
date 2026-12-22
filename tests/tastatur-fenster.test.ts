/**
 * TASTATURSTEUERUNG ÜBERALL (Chris, 21.12.): die reinen Regeln des einen Bausteins.
 */
import { describe, expect, it } from "vitest";

import { hauptListe, istEingabeZiel, istSichtbar, naechsteZeile, naechstesFenster, tastenListe } from "@/lib/foundation/tastatur-fenster";

describe("Eingabefelder behalten ihre Tasten", () => {
  it("Feld, Auswahlliste, Textbereich und eigene Bedien-Elemente sind ausgenommen", () => {
    for (const tag of ["INPUT", "TEXTAREA", "SELECT"]) expect(istEingabeZiel({ tag })).toBe(true);
    expect(istEingabeZiel({ tag: "DIV", editierbar: true })).toBe(true);
    for (const rolle of ["combobox", "listbox", "slider", "menuitem"]) expect(istEingabeZiel({ tag: "DIV", rolle })).toBe(true);
  });
  it("Zeilen, Knöpfe und der Seitengrund nicht", () => {
    expect(istEingabeZiel({ tag: "DIV", rolle: "button" })).toBe(false);
    expect(istEingabeZiel({ tag: "BUTTON" })).toBe(false);
    expect(istEingabeZiel({ tag: "BODY" })).toBe(false);
  });
});

describe("Grenzen der Liste", () => {
  it("bleibt am Rand stehen", () => {
    expect(naechsteZeile(3, 2, "ArrowDown")).toBe(2);
    expect(naechsteZeile(3, 0, "ArrowUp")).toBe(0);
    expect(naechsteZeile(3, 1, "ArrowDown")).toBe(2);
  });
  it("ohne Wahl: runter nimmt die erste, hoch die letzte; leere Liste tut nichts", () => {
    expect(naechsteZeile(3, -1, "ArrowDown")).toBe(0);
    expect(naechsteZeile(3, -1, "ArrowUp")).toBe(2);
    expect(naechsteZeile(0, -1, "ArrowDown")).toBeNull();
  });
  it("links und rechts gehören einer Liste nicht", () => {
    expect(naechsteZeile(3, 1, "ArrowRight")).toBeNull();
    expect(naechsteZeile(3, 1, "ArrowLeft")).toBeNull();
  });
  it("Kartenraster: hoch/runter eine Reihe, links/rechts eine Karte", () => {
    // 7 Karten, 3 je Reihe
    expect(naechsteZeile(7, 1, "ArrowDown", 3)).toBe(4);
    expect(naechsteZeile(7, 4, "ArrowUp", 3)).toBe(1);
    expect(naechsteZeile(7, 4, "ArrowRight", 3)).toBe(5);
    expect(naechsteZeile(7, 4, "ArrowDown", 3)).toBe(6);
    expect(naechsteZeile(7, 6, "ArrowDown", 3)).toBe(6);
    expect(naechsteZeile(7, 1, "ArrowUp", 3)).toBe(1);
  });
});

describe("Tab durch die Fenster", () => {
  it("läuft im Kreis, rückwärts mit Umschalt", () => {
    expect(naechstesFenster(3, -1, false)).toBe(0);
    expect(naechstesFenster(3, -1, true)).toBe(2);
    expect(naechstesFenster(3, 2, false)).toBe(0);
    expect(naechstesFenster(3, 0, true)).toBe(2);
    expect(naechstesFenster(0, -1, false)).toBe(-1);
  });
  it("versteckte Fenster zählen nicht", () => {
    const element = (teil: { isConnected?: boolean; rects?: number; versteckt?: boolean }) => ({
      isConnected: teil.isConnected ?? true,
      getClientRects: () => Array.from({ length: teil.rects ?? 1 }),
      closest: () => (teil.versteckt ? {} : null),
    });
    expect(istSichtbar(element({}))).toBe(true);
    expect(istSichtbar(element({ rects: 0 }))).toBe(false); // display:none
    expect(istSichtbar(element({ versteckt: true }))).toBe(false); // hidden / inert
    expect(istSichtbar(element({ isConnected: false }))).toBe(false);
    expect(istSichtbar(element({}), "hidden")).toBe(false);
  });
});

describe("Hauptliste", () => {
  it("die mit Wahl, sonst die markierte, sonst die erste", () => {
    expect(hauptListe([{ mitWahl: false, haupt: true }, { mitWahl: true, haupt: false }])).toBe(1);
    expect(hauptListe([{ mitWahl: false, haupt: false }, { mitWahl: false, haupt: true }])).toBe(1);
    expect(hauptListe([{ mitWahl: false, haupt: false }])).toBe(0);
    expect(hauptListe([])).toBe(-1);
  });
  it("die Markierung einer Liste ist mit wenigen Zeilen gesetzt", () => {
    expect(tastenListe(".zeile", { haupt: true })).toMatchObject({ "data-tasten-fenster": "liste", "data-tasten-zeilen": ".zeile", "data-tasten-haupt": "1", tabIndex: -1 });
  });
});
