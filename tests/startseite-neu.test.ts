/** Neue Startseite (23.12.): Tabellen-Ausschnitt „rund um dich“ und Liste „Was zu tun ist“. */
import { describe, expect, it } from "vitest";

import { baueZuTun, waehleTabellenZeilen } from "@/lib/foundation/startseite-neu";

const zeilen = Array.from({ length: 20 }, (_, i) => ({
  teamId: `t${i + 1}`,
  rang: i + 1,
  zone: i >= 18 ? "abstieg" : null,
  istEigen: i + 1 === 13,
  istGegner: i + 1 === 17,
}));

describe("waehleTabellenZeilen", () => {
  it("zeigt Führung, Vorstandsziel, Sponsor-Soll, dich mit Nachbarn, Gegner und Abstieg in Rang-Reihenfolge", () => {
    const aus = waehleTabellenZeilen(zeilen, { vorstandRang: 8, sollRang: 12 });
    const raenge = aus.map((a) => a.zeile.rang);
    for (const r of [1, 8, 12, 13, 14, 15, 17, 19]) expect(raenge).toContain(r);
    expect(raenge).toEqual([...raenge].sort((a, b) => a - b));
    expect(aus.length).toBeLessThanOrEqual(11);
    expect(aus.find((a) => a.zeile.rang === 8)!.luecke).toBe(true);
  });

  it("Liga 2: die erste Zeile unter den Aufstiegsrängen ist dabei, damit die Linie dort stehen kann", () => {
    const liga2 = zeilen.map((z) => ({ ...z, zone: z.rang! <= 2 ? "aufstieg" : z.rang! <= 4 ? "playoff" : null }));
    const raenge = waehleTabellenZeilen(liga2, { vorstandRang: null, sollRang: null }).map((a) => a.zeile.rang);
    expect(raenge).toContain(3);
    expect(raenge).toContain(5);
  });

  it("kommt auch ohne Wertung und bei kleinem Feld zurecht", () => {
    const klein = zeilen.slice(0, 3).map((z) => ({ ...z, rang: null }));
    expect(waehleTabellenZeilen(klein, { vorstandRang: 8, sollRang: null })).toHaveLength(3);
  });
});

describe("baueZuTun", () => {
  const schritt = { titel: "Spieltagsergebnis anschauen", detail: "", ziel: "matchdayArena", blockiert: false };
  const inbox = [
    { id: "a", title: "Trainingswunsch: leicht", detail: "", severity: "info" as const, targetView: "trainingCompact" },
    { id: "b", title: "13 Verträge laufen aus", detail: "", severity: "warning" as const, targetView: "teams" },
    { id: "c", title: "Spieltagsergebnis ansehen", detail: "", severity: "warning" as const, targetView: "matchdayArena" },
  ];

  it("nächster Schritt zuerst, dann wichtig, dann hat Zeit; gleiche Aussage nur einmal", () => {
    const aus = baueZuTun({ naechsterSchritt: schritt, entscheidungen: [], inbox });
    expect(aus.map((z) => z.art)).toEqual(["jetzt", "warn", "zeit"]);
    expect(aus.map((z) => z.titel)).toEqual(["Spieltagsergebnis anschauen", "13 Verträge laufen aus", "Trainingswunsch: leicht"]);
  });

  it("ohne nächsten Schritt bleibt die Liste ohne blaue Zeile", () => {
    expect(baueZuTun({ naechsterSchritt: null, entscheidungen: [], inbox }).every((z) => z.art !== "jetzt")).toBe(true);
  });
});
