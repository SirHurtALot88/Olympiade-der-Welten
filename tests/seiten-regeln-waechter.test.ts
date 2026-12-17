/**
 * STATISCHE SEITEN-REGELN (Chris, 16.12.): jede Seite hoechstens zwei Ebenen (Navigation links + EINE Reiterzeile), Erklaertexte nie offen
 * sondern als Hover, kein Platzhalter-/Entwicklertext. Pruefung im Quelltext (scripts/lib/seiten-regeln.mjs), Altlasten im Abschnitt
 * "statisch" von scripts/seiten-waechter-altlasten.json. NEUE Funde machen den Test rot; behobene Altlasten stehen in der Meldung
 * und werden gestrichen (`node scripts/seiten-regeln-waechter.mjs --altlasten-schreiben`). Regel: docs/regeln/ui-stil.md.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-ignore reines JS-Modul ohne Typen
import { FLIESSTEXT_AB, pruefeAlleSeiten, pruefeQuelltext, schluesselVon } from "../scripts/lib/seiten-regeln.mjs";

type Fund = { art: string; datei: string; hinweis: string; zeile: number };
const lang = "Dies ist ein langer Erklaertext, der mehrere Saetze braucht und deshalb nie offen im Bild stehen darf, sondern nur im Hover erscheint. ".repeat(2);

describe("Seiten-Regeln: die Pruefung selbst", () => {
  const art = (q: string) => (pruefeQuelltext("x.tsx", q) as Fund[]).map((f) => f.art);
  it("zwei Reiterleisten in einer Datei sind ein Fund, eine nicht", () => {
    expect(art(`export const A = () => <div><NlSubTabs items={[]} /></div>;`)).toEqual([]);
    expect(art(`export const A = () => <div><NlSubTabs items={[]} /><div role="tablist" /></div>;`)).toEqual(["reiter-ebene"]);
  });
  it("langer Erklaertext offen ist ein Fund, im Hover nicht", () => {
    expect(art(`export const A = () => <p>${lang}</p>;`)).toEqual(["fliesstext"]);
    expect(art(`export const A = () => <p title="Erklaerung">${lang}</p>;`)).toEqual([]);
    expect(art(`export const A = () => <Tooltip><p>${lang}</p></Tooltip>;`)).toEqual([]);
    expect(art(`export const A = () => <p className="hilfe-tooltip">${lang}</p>;`)).toEqual([]);
  });
  it("kurzer Text und CSS im style-Tag sind kein Fund", () => {
    expect(lang.length).toBeGreaterThan(FLIESSTEXT_AB);
    expect(art(`export const A = () => <p>Kurz und gut.</p>;`)).toEqual([]);
    expect(art(`export const A = () => <style>{".a{${"x:y;".repeat(60)}}"}</style>;`)).toEqual([]);
  });
  it("Platzhalter- und Entwicklertext ist ein Fund, Kommentare nicht", () => {
    expect(art(`export const A = () => <p>Die Quote erscheint hier, sobald die Stufe live ist.</p>;`)).toEqual(["platzhalter"]);
    expect(art(`export const A = () => <p>TODO Text</p>;`)).toEqual(["platzhalter"]);
    expect(art(`export const A = () => <p>{"Kommt bald"}</p>;`)).toEqual(["platzhalter"]);
    expect(art(`// TODO spaeter\nexport const A = () => <p>Fertig.</p>;`)).toEqual([]);
  });
});

describe("Seiten-Regeln: alle Seiten im Quelltext", () => {
  const liste = JSON.parse(readFileSync("scripts/seiten-waechter-altlasten.json", "utf8")) as { statisch?: string[] };
  const bekannt = new Set(liste.statisch ?? []);
  const funde = pruefeAlleSeiten(process.cwd()) as Fund[];

  it("keine neuen Verstoesse gegen Reiter-Ebenen, Hover-Regel und Platzhalter", () => {
    const neu = funde.filter((f) => !bekannt.has(schluesselVon(f)));
    const text = neu.map((f) => `  ${f.art}  ${f.datei}:${f.zeile}  ${f.hinweis}`).join("\n");
    expect(
      neu,
      `Neue Seiten-Regel-Funde (docs/regeln/ui-stil.md, "Statische Seiten-Regeln"):\n${text}\n` +
        `reiter-ebene = hoechstens EINE Reiterzeile; fliesstext = Erklaerung als Hover (title/Tooltip/Info-Fenster) statt offen; platzhalter = Text fuer Spieler statt Entwicklernotiz.\n` +
        `Nur wenn es gewollt ist: node scripts/seiten-regeln-waechter.mjs --altlasten-schreiben (im PR nennen).`,
    ).toEqual([]);
  });

  it("behobene Altlasten: Liste darf nur schrumpfen (nur Hinweis)", () => {
    const jetzt = new Set(funde.map(schluesselVon));
    const behoben = [...bekannt].filter((k) => !jetzt.has(k));
    if (behoben.length) console.log(`${behoben.length} Seiten-Regel-Altlasten nicht mehr gefunden, bitte streichen:\n  ${behoben.join("\n  ")}`);
    expect(behoben.length).toBeGreaterThanOrEqual(0);
  });
});
