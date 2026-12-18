/**
 * MONATSDECKEL des Claude-Drafts: Zaehler, Monatswechsel, Deckel, Preise (lib/draft/claude-draft-budget.ts).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bucheAufruf, deckelErreicht, deckelUsd, kostenUsd, leseVerbrauch, monatsSchluessel } from "@/lib/draft/claude-draft-budget";

let ordner = "";
const ENV = ["OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI", "OLY_KI_DRAFT_CLAUDE_DECKEL_USD", "OLY_KI_DRAFT_CLAUDE_PREIS_EIN", "OLY_KI_DRAFT_CLAUDE_PREIS_AUS"] as const;
const gemerkt: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const n of ENV) gemerkt[n] = process.env[n];
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "claude-draft-budget-"));
  process.env.OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI = path.join(ordner, "verbrauch.json");
  delete process.env.OLY_KI_DRAFT_CLAUDE_DECKEL_USD;
  delete process.env.OLY_KI_DRAFT_CLAUDE_PREIS_EIN;
  delete process.env.OLY_KI_DRAFT_CLAUDE_PREIS_AUS;
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
  fs.rmSync(ordner, { recursive: true, force: true });
});

describe("Claude-Draft: Monatszaehler", () => {
  it("Sonnet 5.5 kostet 2 $ je Mio Eingabe und 10 $ je Mio Ausgabe", () => {
    expect(kostenUsd("claude-sonnet-5-5", 1_000_000, 100_000)).toBeCloseTo(3, 6);
    // 1 Pick im Vergleichslauf: ~4400 Token ein, ~150 aus -> rund 1 Cent
    expect(kostenUsd("claude-sonnet-5-5", 4400, 150)).toBeCloseTo(0.0103, 4);
  });

  it("Deckel Standard 100 $, einstellbar", () => {
    expect(deckelUsd()).toBe(100);
    process.env.OLY_KI_DRAFT_CLAUDE_DECKEL_USD = "5";
    expect(deckelUsd()).toBe(5);
    process.env.OLY_KI_DRAFT_CLAUDE_DECKEL_USD = "kaputt";
    expect(deckelUsd()).toBe(100);
  });

  it("bucht Aufrufe, Token und Fehler und schreibt sie in die Datei", () => {
    const jetzt = new Date("2026-12-18T10:00:00Z");
    expect(leseVerbrauch(jetzt).ausgegebenUsd).toBe(0);
    bucheAufruf({ modell: "claude-sonnet-5-5", tokensEin: 4000, tokensAus: 200 }, jetzt);
    const stand = bucheAufruf({ modell: "claude-sonnet-5-5", tokensEin: 0, tokensAus: 0, fehler: true }, jetzt);
    expect(stand).toMatchObject({ monat: "2026-12", aufrufe: 2, fehler: 1, tokensEin: 4000, tokensAus: 200 });
    expect(stand.ausgegebenUsd).toBeCloseTo(0.01, 5);
    expect(JSON.parse(fs.readFileSync(process.env.OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI!, "utf8")).aufrufe).toBe(2);
    expect(leseVerbrauch(jetzt).aufrufe).toBe(2);
  });

  it("Deckel: erreicht ab dem Betrag, mit Zeitpunkt; neuer Monat beginnt bei 0", () => {
    process.env.OLY_KI_DRAFT_CLAUDE_DECKEL_USD = "0.02";
    const jetzt = new Date("2026-12-31T23:00:00Z");
    expect(deckelErreicht(jetzt).erreicht).toBe(false);
    bucheAufruf({ modell: "claude-sonnet-5-5", tokensEin: 5000, tokensAus: 100 }, jetzt);
    expect(deckelErreicht(jetzt).erreicht).toBe(false);
    bucheAufruf({ modell: "claude-sonnet-5-5", tokensEin: 5000, tokensAus: 100 }, jetzt);
    const stand = deckelErreicht(jetzt);
    expect(stand.erreicht).toBe(true);
    expect(stand.verbrauch.deckelErreichtAm).toBe(jetzt.toISOString());
    const naechster = new Date("2027-01-01T00:30:00Z");
    expect(monatsSchluessel(naechster)).toBe("2027-01");
    expect(deckelErreicht(naechster).erreicht).toBe(false);
    expect(leseVerbrauch(naechster).aufrufe).toBe(0);
  });

  it("kaputte Datei: Monat beginnt bei 0, nichts bricht", () => {
    fs.writeFileSync(process.env.OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI!, "{kaputt");
    expect(leseVerbrauch().ausgegebenUsd).toBe(0);
  });
});
