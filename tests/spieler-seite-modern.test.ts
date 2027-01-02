/**
 * SPIELER-SEITE IM NEUEN STIL (29.11., Mockup spieler-modern-24-11, Bau docs/design/spieler-seite-bau-29-11.md).
 *
 * Gesichert werden die Zusagen aus der Bauvorgabe: Scouting-Nebel (feste Stufen, Sortieren und Filtern nur nach der Stufe, Gleichstand nach Name),
 * Marktwert immer exakt, kein Finanzwert, Mehrspieler (aktives Team statt "erstes menschliches Team"), die sechs Spalten-Saetze, Gehalt groß je
 * Saison und klein je Spieltag, Verletzt = nicht einsetzbar, Schrift nur ueber Tokens. Die Rechenstelle (`spieler-modell.ts`) laeuft als Einheitentest.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  ATTRIBUT_SCHWELLEN,
  ATTRIBUT_SPALTEN,
  DISZIPLIN_KUERZEL,
  LEER_FILTER,
  MW_KLASSEN,
  VERTRAG_KLASSEN,
  gehaltStufe,
  moralSortWert,
  nebelSortWert,
  nebelText,
  passtFilter,
  stufeAb,
  streuHoehe,
  topDisziplinen,
  vertragsKlasse,
  type SpielerZeile,
} from "@/app/foundation/spieler-modern/spieler-modell";
import { sortiereZeilen } from "@/lib/ui/tabellen-sortierung";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const SEITE = lies("app/foundation/spieler-modern/SpielerModern.tsx");
const MODELL = lies("app/foundation/spieler-modern/spieler-modell.ts");
const CSS = lies("app/foundation/spieler-modern/spieler-modern.css");

function zeile(teil: Partial<SpielerZeile> & { name: string }): SpielerZeile {
  const d = Array.from({ length: 20 }, () => 50 as number | null);
  return {
    id: teil.name,
    name: teil.name,
    stufe: 0,
    d,
    at: Array.from({ length: 12 }, () => 50 as number | null),
    ax: [50, 50, 50, 50],
    ovr: 50,
    mw: 10,
    rest: 1,
    ...teil,
  } as unknown as SpielerZeile;
}

describe("Scouting-Nebel: feste Stufen, Sortieren und Filtern nur nach der Stufe", () => {
  it("unbekannt = 10er-Stufe, beobachtet = 5er-Stufe, gescoutet = exakt (nie ~Zahl)", () => {
    expect(nebelText(67, 0)).toBe("60–69");
    expect(nebelText(67, 1)).toBe("65–69");
    expect(nebelText(67, 2)).toBe("67");
    expect(nebelSortWert(67, 0)).toBe(60);
    expect(nebelSortWert(67, 1)).toBe(65);
    expect(nebelSortWert(67, 2)).toBe(67);
    expect(nebelSortWert(null, 2)).toBeNull();
  });

  it("zwei unbekannte Spieler derselben Stufe sind beim Sortieren gleich, der Name entscheidet", () => {
    const a = zeile({ name: "Zora", ovr: 61 });
    const b = zeile({ name: "Anton", ovr: 68 });
    const c = zeile({ name: "Mira", ovr: 74 });
    // Die Seite ordnet die Zeilen vor dem Sortieren nach Name (stabile Sortierung): Gleichstand bleibt nach Name.
    const nachName = [a, b, c].sort((x, y) => x.name.localeCompare(y.name, "de"));
    const ergebnis = sortiereZeilen(nachName, { wert: (z) => nebelSortWert(z.ovr, z.stufe) }, "ab");
    expect(ergebnis.map((z) => z.name)).toEqual(["Mira", "Anton", "Zora"]);
    // Anton (68) und Zora (61) liegen in derselben 10er-Stufe: die Reihenfolge verraet NICHT, wer von beiden besser ist.
    const umgekehrt = sortiereZeilen([c, b, a].sort((x, y) => x.name.localeCompare(y.name, "de")), { wert: (z) => nebelSortWert(z.ovr, z.stufe) }, "ab");
    expect(umgekehrt.map((z) => z.name)).toEqual(ergebnis.map((z) => z.name));
  });

  it("Schwellenfilter rechnen mit der sichtbaren Stufe, nie mit dem wahren Wert", () => {
    // 68 liegt im Nebel in der Stufe 60-69: "ab 60" trifft, "ab 65" und "ab 70" nicht, obwohl der wahre Wert ueber 65 liegt.
    expect(stufeAb(68, 0, 60)).toBe(true);
    expect(stufeAb(68, 0, 65)).toBe(false);
    expect(stufeAb(68, 1, 65)).toBe(true);
    expect(stufeAb(68, 2, 68)).toBe(true);
    expect(stufeAb(68, 2, 69)).toBe(false);
  });

  it("der Gehaltsfilter-Rest: fremdes Gehalt steht in Vierer-Stufen, exakt erst bei Stufe 2", () => {
    expect(gehaltStufe(13.7, 0)).toEqual({ sort: 12, text: "12–16" });
    expect(gehaltStufe(13.7, 2)).toEqual({ sort: 13.7, text: "13,7" });
  });

  it("Moral: unbekannt nichts, beobachtet nur die 20er-Stufe (das Gesicht), gescoutet exakt", () => {
    expect(moralSortWert(77, 0)).toBeNull();
    expect(moralSortWert(77, 1)).toBe(60);
    expect(moralSortWert(77, 2)).toBe(77);
  });

  it("der Marktwert-Filter und der Vertrags-Filter sind NICHT vom Nebel betroffen (oeffentlich)", () => {
    const z = zeile({ name: "A", stufe: 0, mw: 25, rest: 2 });
    expect(passtFilter(z, { ...LEER_FILTER, mwKlasse: MW_KLASSEN.findIndex((k) => k[2] === "20–30") }, [])).toBe(true);
    expect(passtFilter(z, { ...LEER_FILTER, vertrag: 2 }, [])).toBe(true);
    expect(passtFilter(z, { ...LEER_FILTER, vertrag: 0 }, [])).toBe(false);
  });

  it("Disziplin- und Attribut-Filter laufen ueber die Stufe", () => {
    const unbekannt = zeile({ name: "U", stufe: 0 });
    unbekannt.d[3] = 69;
    unbekannt.at[ATTRIBUT_SPALTEN.findIndex((a) => a.key === "speed")] = 74;
    expect(passtFilter(unbekannt, { ...LEER_FILTER, disziplin: 3, eignungAb: 60 }, [])).toBe(true);
    expect(passtFilter(unbekannt, { ...LEER_FILTER, disziplin: 3, eignungAb: 70 }, [])).toBe(false);
    const speed70 = ATTRIBUT_SCHWELLEN.findIndex(([k, ab]) => k === "speed" && ab === 70);
    expect(passtFilter(unbekannt, { ...LEER_FILTER, attribute: new Set([speed70]) }, [])).toBe(true);
  });

  it("Streudiagramm: ein verdeckter Wert steht als Balken ueber seine Stufe, nie als Punkt", () => {
    const z = zeile({ name: "V", stufe: 0, ovr: 67 });
    const h = streuHoehe(z, "ov", 0)!;
    expect(h.exakt).toBe(false);
    expect([h.von, h.bis]).toEqual([60, 69]);
    const exakt = streuHoehe(zeile({ name: "E", stufe: 2, ovr: 67 }), "ov", 0)!;
    expect(exakt.exakt).toBe(true);
    expect(exakt.wert).toBe(67);
  });

  it("die besten Disziplinen: die drei hoechsten, Gleichstand nach Reihenfolge", () => {
    const d = Array.from({ length: 20 }, () => 10 as number | null);
    d[4] = 90;
    d[9] = 80;
    d[1] = 80;
    expect(topDisziplinen(d)).toEqual([4, 1, 9]);
  });
});

describe("Vertrag: die eine Auslauf-Regel der App", () => {
  it("laeuft aus = Restlaufzeit 0, eine 1 heisst noch eine ganze Saison", () => {
    expect(vertragsKlasse(0)).toBe(0);
    expect(vertragsKlasse(1)).toBe(1);
    expect(vertragsKlasse(2)).toBe(2);
    expect(vertragsKlasse(5)).toBe(3);
    expect(vertragsKlasse(null)).toBeNull();
    expect(VERTRAG_KLASSEN.map((v) => v[1])).toEqual(["läuft aus", "nächstes Ende", "übernächstes Ende", "später"]);
  });
});

describe("Aufbau der Seite", () => {
  it("fuehrt genau die sechs festen Spalten-Saetze", () => {
    for (const titel of ["Überblick", "Leistung", "Eignung", "Vertrag & Geld", "Training & Entwicklung", "Attribute"]) {
      expect(SEITE, titel).toContain(`"${titel}"`);
    }
    expect(SEITE).toMatch(/ueber: \[[^\]]*"traits"/);
    // Entscheidung 3 (Chris, 24.11.): Traits bekommen eine eigene Spalte, gestapelt.
    expect(SEITE).toContain('traits: { key: "traits"');
    expect(CSS).toContain(".spm-traits { display: flex; flex-direction: column");
    expect(SEITE).toMatch(/eig: \["ov", "e20", "pps"\]/);
    expect(SEITE).toMatch(/attr: \["ov", "a12", "st", "pot", "pps"\]/);
    // Chris 22.12.: neben dem Potenzial steht die Stärke auf derselben Skala (der Gesamtwert ist etwas anderes).
    expect(SEITE).toMatch(/train: \["ov", "st", "pot"/);
  });

  it("zeigt alle 20 Disziplinen und alle 12 Attribute als Waermefeld", () => {
    expect(Object.keys(DISZIPLIN_KUERZEL)).toHaveLength(20);
    expect(ATTRIBUT_SPALTEN).toHaveLength(12);
  });

  it("hat die drei Ansichten Liste, Vergleich (2 bis 4) und Streudiagramm", () => {
    expect(SEITE).toContain('type Ansicht = "liste" | "vergleich" | "streu"');
    expect(SEITE).toContain("v.length >= 4 ? v : [...v, id]");
    expect(SEITE).toContain('data-testid="spieler-vergleich"');
    expect(SEITE).toContain('data-testid="spieler-streu"');
  });

  it("jede Spalte sortiert, Rang 1 ist der beste (Zahlen absteigend, Namen und Kosten aufsteigend)", () => {
    expect(SEITE).toContain("role=\"columnheader\"");
    expect(SEITE).toContain('["name", "team", "ziel", "vor", "vform", "traits", "geh", "dem", "kauf", "vt"].includes(key)');
    expect(SEITE).toContain("richtung: auf ? \"auf\" : \"ab\"");
  });

  it("Klassen stehen in Klassenfarbe mit Icon", () => {
    expect(SEITE).toContain("klassenKartenfarbe(klasse)");
    expect(SEITE).toContain("getClassIconSrc(klasse)");
    expect(CSS).toContain("border: 1px solid var(--kf");
  });

  it("Gehalt steht gross je Saison und klein je Spieltag", () => {
    expect(SEITE).toContain("gehaltJeSpieltag");
    expect(SEITE).toMatch(/<b className="t">\{g\.text\}<\/b>\s*<small>\{de\(gehaltJeSpieltag/);
    expect(CSS).toMatch(/\.spm-gh b \{ font-size: calc\(1\.15/);
    expect(CSS).toMatch(/\.spm-gh small \{ font-size: calc\(0\.68/);
  });

  it("MW laeuft ueber resolveMwVkAnzeige, Form und Moral ueber baueFormMoralAnzeige und das Gesicht BcMoralGesicht", () => {
    expect(MODELL).toContain("resolveMwVkAnzeige(");
    expect(MODELL).toContain("baueFormMoralAnzeige(gameState, player.id, { index: fmIndex })");
    expect(SEITE).toContain("BcMoralGesicht");
    expect(SEITE).toContain("BcFormPfeil");
  });

  it("Marktwert, PP, Form, Verletzung und Vertragsende sind oeffentlich (nicht im Nebel)", () => {
    expect(SEITE).toContain("Marktwert, PP, Form, Verletzung, Vertragsende");
    expect(SEITE).toContain("return z.mwAnzeige.zahl;");
    // Die MW-Zelle kennt keine Nebel-Stufe.
    const mw = SEITE.slice(SEITE.indexOf('    mw: {\n      key: "mw"'), SEITE.indexOf("    geh: {"));
    expect(mw).not.toContain("stufe");
  });

  it("Trainingsziel und Vorlieben gehoeren zum Nebel (verdeckt bis zum Scouting)", () => {
    const ziel = SEITE.slice(SEITE.indexOf('    ziel: {'), SEITE.indexOf("    vor: {"));
    expect(ziel).toContain("z.stufe < 2");
    expect(ziel).toContain("verdeckt()");
    expect(MODELL).toContain("vorliebenSichtFuerStufe(");
    expect(MODELL).toContain("const zielId = stufe >= 2");
  });

  it("der Finanzwert eines Teams kommt auf der Seite nirgends vor", () => {
    const ohneKommentare = (q: string) => q.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const quelle of [ohneKommentare(SEITE), ohneKommentare(MODELL)]) {
      expect(quelle).not.toMatch(/finanzwert|financeRating|financeValue|teamMatrix|finance_value/i);
    }
  });

  it("die Nebel-Einstellung kann den Nebel ganz ausschalten", () => {
    expect(MODELL).toContain("isScoutingNebelAus(gameState)");
    expect(SEITE).toContain("Nebel ist ausgeschaltet");
  });

  it("Mehrspieler: das aktive Team kommt aus viewerTeamId, nie aus 'dem ersten menschlichen Team'", () => {
    expect(SEITE).not.toMatch(/humanControlled|teams\[0\]|user_local|"Chris"/);
    expect(MODELL).not.toMatch(/humanControlled|teams\[0\]|user_local|"Chris"/);
    expect(MODELL).toContain("roster.teamId === viewerTeamId");
    const scope = lies("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx");
    expect(scope).toContain("viewerTeamId: activeManagerTeamId ?? null");
    // Die Merkliste gilt je Manager (Besitzer des aktiven Managers, normalisiert), sie schreibt nie in eine fremde Liste.
    expect(SEITE).toContain("normalisiereMerklistenBesitzer(props.activeOwnerId)");
    // Ein Stern, eine Merkliste (23.12.): geschrieben wird für das betrachtete Team und diesen Besitzer.
    expect(SEITE).toContain("const sicht = { teamId: viewerTeamId, ownerId: merkBesitzer };");
    expect(SEITE).toContain("setzeFavorit({ ...sicht,");
  });

  it("Verletzt ist nicht einsetzbar und sichtbar markiert", () => {
    expect(SEITE).toContain("Verletzt: nicht einsetzbar, in der Verletzungs-Disziplin nur 50 %");
    expect(SEITE).toContain('data-verletzt="1"');
    expect(CSS).toContain(".spm-tr.verl");
  });

  it("Schrift nur ueber die Tokens, kein eigenes Georgia oder system-ui", () => {
    expect(CSS).not.toMatch(/Georgia|system-ui|Arial|Roboto/i);
    expect(CSS).toContain("var(--bc-haus)");
    expect(CSS).toContain("var(--bc-zahl)");
  });

  it("nutzt den Bildschirm: Hoehe nach dem Fenster, Blattgroesse nach der Hoehe, keine feste Pixelbreite fuer den Inhalt", () => {
    expect(CSS).toContain("height: max(640px, var(--fb-seiten-h, calc(100dvh");
    // Breite des Fensters ohne die Menüleiste (`--rw`), Höhe wie gehabt
    expect(CSS).toContain("--spu: clamp(12px, min(calc((100vw - var(--rw, 0px)) * 0.0078), 1.36vh), 30px)");
    expect(SEITE).toContain("ResizeObserver");
  });

  it("die Seite setzt Umfang, Team und Klasse der Shell auf alle (sie filtert selbst)", () => {
    expect(SEITE).toContain('props.onChangeScope("all")');
    expect(SEITE).toContain('props.onChangeTeamFilter("ALL")');
  });
});
