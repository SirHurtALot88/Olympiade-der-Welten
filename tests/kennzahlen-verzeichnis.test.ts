// Wächter zum Kennzahlen-Verzeichnis (Chris, 02.01.). Regel und Bedienung: docs/regeln/kennzahlen.md.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { KENNZAHLEN } from "@/lib/kennzahlen/verzeichnis";
// @ts-expect-error reines Skriptmodul ohne Typen
import { ohneDefinition, sammleAlle, sammleBeschriftungen, schluesselVon } from "../scripts/lib/kennzahlen-regeln.mjs";

type Fund = { datei: string; beschriftung: string; zeile: number };

const wurzel = process.cwd();
const altlasten: string[] = JSON.parse(readFileSync(path.join(wurzel, "scripts/kennzahlen-altlasten.json"), "utf8")).ohneDefinition ?? [];
const funde: Fund[] = ohneDefinition(sammleAlle(wurzel), KENNZAHLEN);

const doppelte = (werte: string[]) => [...new Set(werte.filter((w, i) => werte.indexOf(w) !== i))];

describe("Kennzahlen-Verzeichnis", () => {
  it("jede Kennung und jeder Name ist eindeutig, jede Beschriftung je Ebene nur einmal, alle Felder gefüllt", () => {
    expect(doppelte(KENNZAHLEN.map((k) => k.id)), "doppelte id").toEqual([]);
    expect(doppelte(KENNZAHLEN.map((k) => k.name)), "doppelter Name").toEqual([]);
    expect(doppelte(KENNZAHLEN.flatMap((k) => k.beschriftungen.map((b) => `${k.ebene}: ${b}`))), "Beschriftung doppelt").toEqual([]);
    for (const k of KENNZAHLEN) {
      expect(k.id, "id klein mit Bindestrich").toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      for (const feld of ["name", "bedeutung", "warum", "rechenstelle"] as const) expect(k[feld].trim(), `${k.id}.${feld}`).not.toBe("");
      expect(["spieler", "team", "liga", "spiel", "welt"], `${k.id}.ebene`).toContain(k.ebene);
      expect(typeof k.einheit, `${k.id}.einheit`).toBe("string");
      expect(Number.isInteger(k.nachkommastellen) && k.nachkommastellen >= 0, `${k.id}.nachkommastellen`).toBe(true);
      expect(k.beschriftungen.length, `${k.id}.beschriftungen`).toBeGreaterThan(0);
    }
  });

  it("jede Rechenstelle gibt es: Datei da und Funktion exportiert", () => {
    const fehlt = KENNZAHLEN.filter((k) => {
      const [datei, funktion] = k.rechenstelle.split("#");
      if (!funktion || !existsSync(path.join(wurzel, datei))) return true;
      const text = readFileSync(path.join(wurzel, datei), "utf8");
      return !new RegExp(`^export\\s+(async\\s+)?(function|const)\\s+${funktion}\\b`, "m").test(text);
    }).map((k) => `${k.id}: ${k.rechenstelle}`);
    expect(fehlt, "Rechenstelle in lib/kennzahlen/verzeichnis.json anpassen").toEqual([]);
  });

  it("keine neue Beschriftung ohne Definition", () => {
    const bekannt = new Set(altlasten);
    const neu = funde.filter((f) => !bekannt.has(schluesselVon(f))).map((f) => `${f.datei}:${f.zeile} „${f.beschriftung}“`);
    expect(
      neu,
      "Neue Zahl ohne Definition. Entweder die Beschriftung bei der passenden Kennzahl in lib/kennzahlen/verzeichnis.json unter " +
        "`beschriftungen` eintragen oder dort eine neue Kennzahl anlegen. Ist es gar keine Zahl (Textspalte, Überschrift), das Wort in " +
        "KEINE_KENNZAHL in scripts/lib/kennzahlen-regeln.mjs aufnehmen. Regel: docs/regeln/kennzahlen.md",
    ).toEqual([]);
  });

  it("die Altlastenliste hat keine doppelten Einträge; Erledigtes wird zum Streichen genannt", () => {
    expect(doppelte(altlasten)).toEqual([]);
    // Nur Hinweis, nicht rot (wie beim Seiten-Regeln-Wächter): sonst kippt jeder Seiten-Umbau die CI, der eine alte Spalte entfernt.
    const gefunden = new Set(funde.map(schluesselVon));
    const weg = altlasten.filter((s) => !gefunden.has(s));
    if (weg.length) console.warn(`Erledigt, bitte streichen (node scripts/kennzahlen-regeln.mjs --altlasten-schreiben):\n${weg.join("\n")}`);
  });

  it("Gegenprobe: eine erfundene Spalte wird gefunden, Reiter und Textspalten nicht", () => {
    const quelle = `const SPALTEN = [{ k: "q", kopf: "Quatschwert", wert: 1 }, { k: "n", kopf: "Name" }];
      const REITER = [{ id: "a", label: "Ein Reiter" }];
      export const X = () => <table><thead><tr><th>Quatschzahl</th></tr></thead><KennzahlKachel label="Unsinnsquote" /></table>;`;
    const neu = ohneDefinition(sammleBeschriftungen("app/foundation/x.tsx", quelle), KENNZAHLEN).map((f: Fund) => f.beschriftung);
    expect(neu).toEqual(["Quatschwert", "Quatschzahl", "Unsinnsquote"]);
  });
});
