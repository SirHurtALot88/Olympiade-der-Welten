import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { geld } from "@/app/foundation/spielerprofil/bausteine";

/** Runde 5 (20.12.): Kürzel bekommen Hover-Text oder Langform, Gehalt ist überall gleich gerundet, die Maximum-Bremse sagt, was sie meint. */
const lies = (pfad: string) => readFileSync(pfad, "utf8");

describe("Gehalt überall gleich gerundet", () => {
  it("geld() zeigt immer die verlangten Nachkommastellen (6,0 C statt 6 C, nie 5,95)", () => {
    expect(geld(6, 1)).toBe("6,0 C");
    expect(geld(5.95, 1)).toBe("6,0 C");
    expect(geld(0.3, 2)).toBe("0,30 C");
  });

  it("der Profil-Kopf rundet das Gehalt je Saison auf eine Stelle", () => {
    const kopf = lies("app/foundation/spielerprofil/start/StartKopf.tsx");
    expect(kopf).toContain("formatNlNumber(data.salary, 1, 1)");
    expect(kopf).not.toContain("zahl(data.salary, 2)");
  });
});

describe("Kürzel mit Langform oder Hover-Text", () => {
  it("Käufliche Spieler heißen „Käuflich“ statt „Merc“", () => {
    for (const datei of ["app/foundation/shared/FitMarke.tsx", "app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx"]) {
      expect(lies(datei)).not.toMatch(/>Merc<|"Merc"/);
    }
    expect(lies("app/foundation/shared/FitMarke.tsx")).toContain("Käuflich");
  });

  it("CA und PO tragen einen Hover-Text", () => {
    const sterne = lies("components/foundation/velo-ui/NlAbilityStars.tsx");
    expect(sterne).toContain("CA = Fähigkeit");
    expect(sterne).toContain("PO = Potenzial");
  });

  it("Transfermarkt schreibt Spieltag aus und erklärt die Zahl hinter der Saison-PP", () => {
    expect(lies("app/foundation/transfermarkt-modern/TransfermarktModern.tsx")).toContain('.replace(/^ST /, "Spieltag ")');
    expect(lies("app/foundation/transfermarkt-modern/KaderAnsichten.tsx")).toContain("Platz in der Liga nach Saison-PP");
  });

  it("Training sagt ausgeschrieben Attributpunkte, weder AP (Chris, 25.12.) noch SP Kader", () => {
    const training = lies("app/foundation/training-modern/TrainingModern.tsx");
    expect(training).toContain("Attributpunkte");
    expect(training).not.toMatch(/\bAP\b/);
    expect(training).not.toContain("<em>SP Kader</em>");
    expect(training).not.toContain("Setpoints");
  });

  it("Maximum-Bremse nennt Zuwachs und Bedeutung", () => {
    const training = lies("app/foundation/training-modern/TrainingModern.tsx");
    expect(training).toContain("Maximum-Bremse");
    expect(training).toContain("% Zuwachs</b>");
    expect(training).toContain("Der Weg bringt");
    expect(lies("app/foundation/spielerprofil/SpielerKurzprofilTabs.tsx")).toContain("% Zuwachs`");
  });
});
