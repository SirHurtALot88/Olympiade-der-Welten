import { describe, expect, it } from "vitest";
import { kiTypGewicht, leistungsFaktor, mitBoden, sponsorTypenVerteilen, sponsorTypWerte } from "@/lib/sponsors/sponsor-typen-modell";
import { vertragsformZahlen } from "@/lib/sponsors/sponsor-vertragsform-modell";

const stark = { werbewert: 1.8, schwach: false };
const arm = { werbewert: 0.4, schwach: true };

describe("sponsor-typen", () => {
  it("drei verschiedene Typen; schwache Haelfte bekommt den Foerderer statt Sicher", () => {
    const angebote = [
      { sterne: 4, los: 0.2, werbeblick: false },
      { sterne: 2, los: 0.5, werbeblick: false },
      { sterne: 3, los: 0.9, werbeblick: false },
    ];
    expect(sponsorTypenVerteilen(angebote, false)).toEqual(["ziel", "sicher", "werbe"]);
    expect(sponsorTypenVerteilen(angebote, true)).toEqual(["ziel", "foerderer", "werbe"]);
  });

  it("Leistungsstufe: gute Vorjahresplaetze mehr, in Liga 2 deutlicher und unten nur wenig weniger", () => {
    expect(leistungsFaktor(null, 2)).toBe(1);
    expect(leistungsFaktor(0.5, 1)).toBe(1);
    expect(leistungsFaktor(0, 2)).toBeGreaterThan(leistungsFaktor(0, 1));
    expect(leistungsFaktor(0, 2) - 1).toBeGreaterThan(1 - leistungsFaktor(1, 2));
    expect(leistungsFaktor(1, 2)).toBeCloseTo(0.95);
  });

  it("Werbewert hebt nur den Werbepartner, gedeckelt bei 2", () => {
    expect(sponsorTypWerte("werbe", stark).fest).toBeGreaterThan(sponsorTypWerte("werbe", { ...stark, werbewert: 0.5 }).fest);
    expect(sponsorTypWerte("werbe", { ...stark, werbewert: 9 })).toEqual(sponsorTypWerte("werbe", { ...stark, werbewert: 2 }));
    expect(sponsorTypWerte("ziel", stark)).toEqual(sponsorTypWerte("ziel", { ...stark, werbewert: 0.1 }));
  });

  it("Boden: wenig Marketing bekommt mindestens das beste Angebot ohne Typen, gute Vermarkter nicht angehoben", () => {
    const werte = sponsorTypWerte("foerderer", arm);
    const mit = mitBoden(werte, arm, 1.1, 0.92, 0.68);
    const z = vertragsformZahlen(10, 2, "sicher", true, mit);
    expect(z.fest + 0.68 * z.bonusMax).toBeGreaterThanOrEqual(11 - 1e-9);
    expect(mitBoden(sponsorTypWerte("sicher", stark), stark, 1.1, 0.92, 0.68)).toEqual(sponsorTypWerte("sicher", stark));
  });

  it("Zahlen: fest haengt an den Sternen, der Bonus nur an der Basis; 1 Stern darf ein Ziel haben", () => {
    const z = vertragsformZahlen(20, 1, "risiko", true, { fest: 0.7, bonus: 0.5 });
    expect(z.bonusMax).toBeCloseTo(10);
    expect(z.fest).toBeLessThan(14);
  });

  it("KI: mutige Klubs gewichten den Bonus staerker", () => {
    expect(kiTypGewicht(0.9, 0.5)).toBeGreaterThan(kiTypGewicht(0.2, 0.5));
  });
});
