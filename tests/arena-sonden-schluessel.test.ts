/**
 * Waechter fuer Phase 2, Schritt 3 der Arena-Engine (06.12., arena-engine/CLAUDE.md): die disziplineigenen
 * Sonden und Messhebel von `window.__arena` stehen nicht mehr im einen Objektliteral in
 * `90-03-sonden-export-bootstrap.js`, sondern je Disziplin als `function sondenX(){ return {…}; }` in einem
 * EIGEN-Modul der Disziplin; 90-03 mischt sie mit `...sondenX()` in das Literal.
 *
 * 1. Schluessel: der im Node-Motor geladene Motor hat genau die Schluessel aus
 *    `tests/fixtures/arena-sonden-schluessel.json` (Stand vor dem Umzug), jeder ist eine Funktion.
 *    Die Reihenfolge der Schluessel ist bewusst nicht Teil der Pruefung: kein Aufrufer zaehlt sie auf
 *    (Messskripte, Runner und Tests rufen nur einzelne Sonden beim Namen).
 * 2. Etiketten: jede eingemischte `sondenX()` ist genau einmal deklariert, in einem Modul, dessen Etikett
 *    `disziplinen` ihre Disziplin enthaelt (sonst fehlte das Modul in Leseliste und Messcache-Schluessel).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

import { ladeManifest, leseModule } from "../scripts/lib/engine-module.mjs";

const WURZEL = path.resolve(__dirname, "..");
const MOCKUPS = path.join(WURZEL, "public", "mockups");
const SOLL = JSON.parse(readFileSync(path.join(__dirname, "fixtures", "arena-sonden-schluessel.json"), "utf8")) as {
  anzahl: number;
  schluessel: string[];
};

/** Sondenfunktion -> Disziplin, deren EIGEN-Modul sie tragen muss. */
const SONDEN_JE_DISZIPLIN: Record<string, string> = {
  sondenTdmZustaende: "tdm",
  sondenTdmSkills: "tdm",
  sondenTimeTrial: "time-trial",
  sondenBattlefield: "battlefield",
  sondenClimbing: "climbing",
  sondenMauersturm: "climbing",
  sondenMauersturmBuehne: "climbing",
  sondenSpurt: "spurt",
  sondenIspy: "i-spy",
  sondenStaffel: "staffel",
  sondenStaffelGross: "staffel",
  sondenGewichtheben: "gewichtheben",
  sondenMiniDm: "mini-dm",
  sondenTdm: "tdm",
  sondenTakeshi: "takeshis-castle",
  sondenTkIso: "takeshis-castle",
  sondenBreaking: "breaking",
  sondenHockey: "hockey",
  sondenFootballDs: "football",
  sondenHockeyDs: "hockey",
  sondenShowcase: "showcase",
  sondenEiskunstlauf: "eiskunstlauf",
  sondenWettessen: "wettessen",
  sondenWettessenIso: "wettessen",
  sondenWettessenDs: "wettessen",
  sondenWettessenGerichte: "wettessen",
  sondenBasketball: "basketball",
  sondenBasketballDs: "basketball",
  sondenFootball: "football",
  sondenFechtenPlanke: "fechten",
  sondenFechtIso: "fechten",
  sondenFechtRegie: "fechten",
  sondenZfBestof: "time-trial",
  sondenTennisIso: "tennis",
  sondenSchachIso: "speed-schach",
  sondenSchachDs: "speed-schach",
  sondenHebenIso: "gewichtheben",
  sondenIspyIso: "i-spy",
};

describe("window.__arena: Schluessel nach dem Umzug der Sonden (Node-Motor)", () => {
  it("hat genau die Schluessel von vorher, alle als Funktion", async () => {
    const skripte = ladeMotorSkripte(MOCKUPS);
    const kontext = baueMotorKontext();
    try {
      kontext.fenster.__olyArenaKader = { heim: [], gast: [], aufstellung: {}, mutatoren: [] };
      skripte.rezepte.runInContext(kontext.fenster);
      skripte.engine.runInContext(kontext.fenster);
      for (let i = 0; i < 100 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
      const motor = kontext.fenster.__arena as Record<string, unknown>;
      expect(motor).toBeTruthy();
      const schluessel = Object.keys(motor).sort();
      expect(schluessel).toEqual([...SOLL.schluessel].sort());
      expect(schluessel.length).toBe(SOLL.anzahl);
      expect(schluessel.filter((k) => typeof motor[k] !== "function")).toEqual([]);
    } finally {
      kontext.aufraeumen();
    }
  }, 60_000);
});

describe("window.__arena: Sondenfunktionen liegen im EIGEN-Modul ihrer Disziplin", () => {
  const manifest = ladeManifest();
  const moduleListe = leseModule(manifest).map((m) => ({ ...m, text: m.inhalt.toString("utf8") }));
  const etikett = new Map(manifest.module.map((m) => [m.datei, m.disziplinen ?? []]));
  const bootstrap = moduleListe.find((m) => m.datei.startsWith("90-03-"));

  it("90-03 mischt genau die bekannten Sondenfunktionen je einmal ein", () => {
    expect(bootstrap).toBeTruthy();
    const eingemischt = [...bootstrap!.text.matchAll(/^ {4}\.\.\.(sonden[A-Za-z]+)\(\),$/gm)].map((t) => t[1]);
    expect([...eingemischt].sort()).toEqual(Object.keys(SONDEN_JE_DISZIPLIN).sort());
    expect(new Set(eingemischt).size).toBe(eingemischt.length);
  });

  it("jede Sondenfunktion ist genau einmal deklariert, im Modul mit dem Etikett ihrer Disziplin", () => {
    for (const [funktion, disziplin] of Object.entries(SONDEN_JE_DISZIPLIN)) {
      const deklariert = moduleListe.filter((m) => new RegExp(`^ {2}function ${funktion}\\(\\)\\{ return \\{$`, "m").test(m.text));
      expect(deklariert.map((m) => m.datei), funktion).toHaveLength(1);
      expect(etikett.get(deklariert[0].datei), `${funktion} in ${deklariert[0].datei}`).toContain(disziplin);
      // ausser der Deklaration nur an der einen Stelle in 90-03 genannt (Kommentarzeilen nicht gezaehlt)
      const code = (t: string) => t.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");
      const nennungen = moduleListe.reduce((n, m) => n + (code(m.text).match(new RegExp(`\\b${funktion}\\b`, "g"))?.length ?? 0), 0);
      expect(nennungen, funktion).toBe(2);
    }
  });
});
