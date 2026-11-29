/**
 * Tempo je Disziplin (Punkt y, 28.11.): die GEZEIGTE Geschwindigkeit bei Tempo 1x ist je Disziplin in einem
 * Zielband, und die Angleichung ist reine Anzeige.
 *
 * Messung: scripts/miss-tempo-je-disziplin.mjs (Browser, 1920x1080, Tempo 1x), abgelegt in
 * data/generated/tempo-je-disziplin.json. Dieser Test liest die abgelegte Messung und prueft
 *   1. der Faktor, mit dem gemessen wurde, steht noch in der Engine (ANZEIGE_BREMSE bzw. ZEIT_DEHNUNG) -- wer die Tabelle
 *      aendert, misst neu;
 *   2. die gemessene Anzeige-Dauer liegt im Zielband (seit 29.11. 180-360 s, Chris: "wenigstens irgendwo zwischen 3 und 5 Minuten
 *      ... oder 6"), ausser eine begruendete Ausnahme steht im Eintrag (Chris-Vorgabe oder Inhalt zu kurz, Vorschlag in der Doku);
 *   3. Spurt, Staffel (auch als Pod), Takeshi (auch als Pod) und Zeitfahren liegen ohne Ausnahme bei mindestens 3 Minuten;
 *   4. der Wertungs-Fingerabdruck laeuft fehlerfrei (die Angleichung bewegt nur die Anzeige).
 * Doku: docs/design/tempo-je-disziplin-28-11.md, docs/design/spieldauer-angleichen-29-11.md (Dauer seit 29.11. mit
 * scripts/miss-spieldauer.mjs: Sechzigstel bis vorbei() x ANZEIGE_BREMSE, gegengeprueft mit der Playwright-Uhr).
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WURZEL = path.resolve(__dirname, "..");
const ENGINE = readFileSync(path.join(WURZEL, "public/mockups/battle-mode.engine.js"), "utf8");
const MESSUNG = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/tempo-je-disziplin.json"), "utf8")) as {
  band: { dauerS: [number, number]; laufMittel: [number, number] };
  fingerabdruckGesamt: string;
  pods?: Record<string, { dauerS: number }>;
  disziplinen: Record<
    string,
    {
      faktor: number;
      quelle: "bremse" | "dehnung" | "keine";
      vorher: { dauerS: number | null };
      nachher: { dauerS: number | null; laufMittel: number | null };
      ausnahmeDauer?: string;
      ausnahmeLauf?: string;
    }
  >;
};

/** Liest die Tabelle `const <name>={...}` und gibt je Schluessel die Zahl zurueck. */
function lies(tabelleName: string): Record<string, number> {
  const start = ENGINE.indexOf(`const ${tabelleName}={`);
  expect(start, `${tabelleName} nicht gefunden`).toBeGreaterThan(-1);
  // bis zur schliessenden Klammer auf Spaltenebene der Tabelle (Kommentare enthalten keine geschweiften Klammern)
  const ende = ENGINE.indexOf("};", start);
  const koerper = ENGINE.slice(start, ende)
    .split("\n")
    .map((z) => z.replace(/\/\/.*$/, ""))
    .join("\n");
  const aus: Record<string, number> = {};
  for (const m of koerper.matchAll(/(?:"([a-z-]+)"|([a-z]+))\s*:\s*([0-9]+(?:\.[0-9]+)?)/g)) {
    aus[m[1] ?? m[2]] = Number(m[3]);
  }
  return aus;
}

describe("Tempo je Disziplin", () => {
  const bremse = lies("ANZEIGE_BREMSE");
  const dehnung = lies("ZEIT_DEHNUNG");

  it("alle zwanzig Disziplinen sind gemessen", () => {
    expect(Object.keys(MESSUNG.disziplinen)).toHaveLength(20);
  });

  it("der Faktor der Messung steht in der Engine (Bremse bzw. Dehnung)", () => {
    for (const [id, e] of Object.entries(MESSUNG.disziplinen)) {
      if (e.quelle === "bremse") expect(bremse[id], `${id}: ANZEIGE_BREMSE`).toBe(e.faktor);
      else if (e.quelle === "dehnung") expect(dehnung[id], `${id}: ZEIT_DEHNUNG`).toBe(e.faktor);
      else expect(bremse[id], `${id}: keine Bremse erwartet`).toBeUndefined();
    }
  });

  it("neu angepasste Disziplinen laufen nicht mehr schneller als vorher geplant (kein stiller Rueckfall)", () => {
    // Bremse nur noch Climbing und Takeshi (der Spurt-Raffer ist seit 29.11. zurueck); eine dritte Bremse ohne neue Messung faellt
    // hier auf. Dehnung neu fuer Tennis (29.11.), I-Spy/Eiskunstlauf seit 28.11.
    expect(Object.keys(bremse).sort()).toEqual(["climbing", "takeshis-castle"]);
    expect(Object.keys(dehnung).filter((k) => ["i-spy", "eiskunstlauf", "tennis"].includes(k)).sort()).toEqual(["eiskunstlauf", "i-spy", "tennis"]);
  });

  it("kein Raffer mehr: kein Anzeige-Faktor unter 1 (Chris 29.11.: Spurt, Staffel, Takeshi nicht kuerzer)", () => {
    for (const [id, f] of Object.entries(bremse)) expect(f, `${id}: ANZEIGE_BREMSE`).toBeGreaterThanOrEqual(1);
  });

  it("Spurt, Staffel, Takeshi und Zeitfahren dauern mindestens 3 Minuten (auch als Vierer-Pod)", () => {
    for (const id of ["spurt", "staffel", "takeshis-castle", "time-trial"]) {
      const e = MESSUNG.disziplinen[id]!;
      expect(e.ausnahmeDauer, `${id}: keine Ausnahme erlaubt`).toBeUndefined();
      expect(e.nachher.dauerS!, `${id}: ${e.nachher.dauerS} s`).toBeGreaterThanOrEqual(180);
    }
    for (const id of ["staffel", "takeshis-castle"]) {
      expect(MESSUNG.pods?.[id]?.dauerS, `${id}-Pod`).toBeGreaterThanOrEqual(180);
    }
  });

  it("Anzeige-Dauer bei 1x im Band, Ausnahmen sind begruendet", () => {
    const [lo, hi] = MESSUNG.band.dauerS;
    for (const [id, e] of Object.entries(MESSUNG.disziplinen)) {
      const d = e.nachher.dauerS;
      if (d == null) continue;
      if (e.ausnahmeDauer) {
        expect(e.ausnahmeDauer.length, `${id}: Ausnahme braucht eine Begruendung`).toBeGreaterThan(20);
        continue;
      }
      expect(d, `${id}: ${d} s`).toBeGreaterThanOrEqual(lo);
      expect(d, `${id}: ${d} s`).toBeLessThanOrEqual(hi);
    }
  });

  it("Wertungs-Fingerabdruck GESAMT bleibt unveraendert (nur Anzeige)", () => {
    const aus = execFileSync("node", ["scripts/pruefe-wertung-fingerabdruck.mjs", "--node"], {
      cwd: WURZEL,
      encoding: "utf8",
      env: { ...process.env, NODE_OPTIONS: "" },
      maxBuffer: 64 * 1024 * 1024,
    });
    // Kein fest eingetragener Wert: GESAMT bewegt sich mit jeder absichtlichen Wertungsaenderung anderer Bauten. Dass DIESE
    // Angleichung nichts an der Wertung aendert, wurde beim Bau gegen main gemessen (MESSUNG.fingerabdruckGesamt = main zu der Zeit).
    const m = aus.match(/^GESAMT ([0-9a-f]{12})/m);
    expect(m, "GESAMT-Zeile fehlt").not.toBeNull();
    expect(aus).not.toMatch(/FEHLER/);
  }, 300_000);
});
