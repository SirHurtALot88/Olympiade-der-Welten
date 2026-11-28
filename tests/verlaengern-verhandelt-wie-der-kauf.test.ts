/**
 * GEMELDET VON CHRIS: „und wieso gibts beim verlängern kein angebot senden knopf? der spieler muss
 * wie beim kauf ja auch verhandeln können."
 *
 * Der Befund war unangenehmer als die Frage klang. Die Verlaengerung laeuft laengst durch DIESELBE
 * Engine wie der Kauf — `buildNegotiationPreviewForRoster` ruft `buildContractNegotiationPreview`.
 * Verdikt und Gegenangebots-Betrag wurden also die ganze Zeit berechnet. Zwei Stellen liessen sie
 * fallen: der Client-Typ fuehrte die Felder nicht, und das Fenster zeigte nur die drei
 * Prozentbalken und bestaetigte danach unabhaengig davon. Die Chancen waren Deko.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Seit 28.11. (Chris: „ÜBERALL … die gleichen vertragsverlängerung + vertragsangebot fenster“) verhandelt die Verlängerung im
 * Verhandlungstisch des Transfermarkts — derselbe Dialog wie der Kauf. Die Zusagen dieses Tests gelten jetzt dort.
 */
const TISCH = readFileSync(join(process.cwd(), "app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx"), "utf8");
const TYPEN = readFileSync(join(process.cwd(), "lib/foundation/tabs/foundation-page-types.ts"), "utf8");
const RENEWAL = readFileSync(join(process.cwd(), "lib/contracts/contract-renewal-service.ts"), "utf8");

describe("Verlängern verhandelt wie der Kauf", () => {
  it("hat einen Knopf zum Senden des Angebots", () => {
    expect(TISCH).toContain('data-testid="tm-verhandeln"');
  });

  it("unterschreibt erst nach einer Zusage", () => {
    expect(TISCH).toContain('const kannAbschliessen = antwort?.art === "ja"');
  });

  it("entscheidet am Verdikt und nicht an den Prozentbalken", () => {
    expect(TISCH).toContain('const verdikt = (neg.verdict ?? "accept") as Verdikt;');
    expect(TISCH).not.toContain("acceptChance > counterChance");
  });

  it("kennt alle sechs Verdikte", () => {
    for (const verdict of ["reject_lowball", "reject_not_about_money", "reject_affront", "counter_money", "counter_conditions"]) {
      expect(TISCH, `Verdikt ${verdict} nicht behandelt`).toContain(verdict);
    }
  });

  it("lässt ein Gegenangebot einschlagen, statt es nur anzuzeigen", () => {
    expect(TISCH).toContain("function gegenangebotAnnehmen()");
    expect(TISCH).toContain(">Einschlagen</button>");
  });

  it("behandelt das eingeschlagene Gegenangebot als Zusage", () => {
    const block = TISCH.slice(TISCH.indexOf("function gegenangebotAnnehmen()"), TISCH.indexOf("async function ziehenLassen()"));
    expect(block).toContain('art: "ja"');
  });

  it("verwirft das Ergebnis, sobald Laufzeit oder Form sich ändern", () => {
    expect(TISCH).toContain("onClick={() => { setLaenge(n); setAntwort(null); }}");
    expect(TISCH).toContain("onClick={() => { setForm(f); setAntwort(null); }}");
  });

  it("zeigt die Antwort des Spielers an", () => {
    expect(TISCH).toContain('data-testid="tm-antwort"');
  });
});

describe("Das Verdikt kommt vom Server und wird nicht unterwegs verloren", () => {
  it("die Verlängerung liest dieselbe Engine wie der Kauf", () => {
    expect(RENEWAL).toContain("buildContractNegotiationPreview({");
  });

  it("der Client-Typ führt Verdikt und Gegenangebot", () => {
    // Genau hier fielen die Felder vorher heraus — berechnet, aber für den Dialog nicht vorhanden.
    expect(TYPEN).toContain("verdict?:");
    expect(TYPEN).toContain("counterSalary?: number | null;");
    expect(TYPEN).toContain("counterConditions?: { contractLength: number; contractShape: ContractShape } | null;");
  });
});
