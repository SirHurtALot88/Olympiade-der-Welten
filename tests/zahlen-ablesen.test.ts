import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error -- reines .mjs-Werkzeug ohne Typen
import { AUSNAHMEN, ausnahmeSelektor, normReiter, altlastSchluessel, baueAbbildung, gruppiereUndVergleiche, leseZahl, normBeschriftung, vergleicheZwei, zusatzSchluessel } from "../scripts/lib/zahlen-ablesen.mjs";

const abbildung = baueAbbildung([
  { id: "marktwert", ebene: "spieler", beschriftungen: ["Marktwert", "MW"] },
  { id: "teamwert", ebene: "team", beschriftungen: ["Marktwert", "Kaderwert"] },
]);

function lies(seite: string, beschriftung: string, text: string, extra: Record<string, unknown> = {}) {
  return { seite, reiter: "", ebene: "spieler", wer: "Anna", beschriftung, text, quelle: "kachel", zusatzKey: "", ...leseZahl(text), ...extra };
}

describe("leseZahl", () => {
  it("liest deutsche Schreibweisen", () => {
    expect(leseZahl("1.234,5").wert).toBe(1234.5);
    expect(leseZahl("38 %")).toMatchObject({ wert: 38, einheit: "%" });
    expect(leseZahl("−4,3")).toMatchObject({ wert: -4.3, nachkommastellen: 1 });
    expect(leseZahl("12,5 Mio. C")).toMatchObject({ wert: 12_500_000, einheit: "C" });
    expect(leseZahl("#3")).toMatchObject({ wert: 3, einheit: "Platz" });
    expect(leseZahl("15.")).toMatchObject({ wert: 15, einheit: "Platz" });
    expect(leseZahl("23 J.")).toMatchObject({ wert: 23, einheit: "Jahre" });
  });

  it("liest Spannen", () => {
    expect(leseZahl("30 bis 40")).toMatchObject({ von: 30, bis: 40 });
    expect(leseZahl("5–15 C")).toMatchObject({ von: 5, bis: 15, einheit: "C" });
  });

  it("raet nicht bei Bilanz, Bruch, Datum und Woertern", () => {
    for (const t of ["2-5-0-9", "12/14", "02.01., 15:19", "verletzt", "", "S3"]) expect(leseZahl(t), t).toBeNull();
  });
});

describe("vergleicheZwei", () => {
  const z = (t: string) => leseZahl(t);

  it("Gegenprobe: eine absichtlich verschiedene Zahl wird gefunden", () => {
    expect(vergleicheZwei(z("38,4"), z("38,4"))).toBeNull();
    expect(vergleicheZwei(z("38,4"), z("38,5"))).toBe("wert");
    expect(vergleicheZwei(z("5,7"), z("5,2"))).toBe("wert");
  });

  it("trennt reine Rundung und Abschneiden von echten Abweichungen", () => {
    expect(vergleicheZwei(z("38,4"), z("38"))).toBe("rundung");
    expect(vergleicheZwei(z("28,86"), z("28,9"))).toBe("rundung");
    expect(vergleicheZwei(z("38,6"), z("38"))).toBe("rundung");
    expect(vergleicheZwei(z("40,2"), z("38"))).toBe("wert");
  });

  it("prueft Spannen nur darauf, ob der genaue Wert darin liegt", () => {
    expect(vergleicheZwei(z("30 bis 40"), z("37,5"))).toBeNull();
    expect(vergleicheZwei(z("30 bis 40"), z("41"))).toBe("spanne");
    expect(vergleicheZwei(z("90–100"), z("−97,2 C"))).toBeNull();
  });
});

describe("zusatzSchluessel", () => {
  it("haelt Zeitraeume und Disziplinen auseinander", () => {
    expect(zusatzSchluessel(["Karriere"])).toBe("karriere");
    expect(zusatzSchluessel(["Saisonende (Prognose)"])).toBe("prognose");
    expect(zusatzSchluessel(["Bestenliste · Schach"], { disziplinen: ["Schach", "Takeshi"] })).toBe("disz:schach");
    expect(zusatzSchluessel(["Schach Takeshi"], { disziplinen: ["Schach", "Takeshi"] })).toBe("");
  });
});

describe("Ausnahmen", () => {
  it("gelten nur auf ihrer Ansicht, haben einen Grund und ihr Bauteil gibt es noch", () => {
    expect(ausnahmeSelektor("teams")).toBe("");
    expect(ausnahmeSelektor("ausruestung")).toContain(".preis");
    for (const a of AUSNAHMEN as { selektor: string; grund: string; quelle: string }[]) {
      expect(a.grund.length, a.selektor).toBeGreaterThan(20);
      const quelltext = readFileSync(a.quelle, "utf8");
      for (const s of a.selektor.split(", ")) expect(quelltext, s).toContain(s.replace(/^\.|^\[data-testid\^=|\]$/g, ""));
    }
  });
});

describe("gruppiereUndVergleiche", () => {
  it("meldet eine Kopfleiste, die auf zwei Seiten Verschiedenes zeigt", () => {
    const kopf = (t: string) => lies("kopfzeile", "Marktwert", t, { quelle: "kopfzeile" });
    const e = gruppiereUndVergleiche([kopf("1"), kopf("2")], abbildung);
    expect(e.abweichungen.map((a: { schluessel: string }) => a.schluessel)).toEqual(["marktwert|wert|kopfzeile>-|kopfzeile>-"]);
  });

  it("haelt Reiter derselben Seite im Schluessel auseinander", () => {
    const e = gruppiereUndVergleiche([lies("teams", "Marktwert", "1", { reiter: "vertraege" }), lies("teams", "Marktwert", "2", { reiter: "transfers" })], abbildung);
    expect(e.abweichungen.map((a: { schluessel: string }) => a.schluessel)).toEqual(["marktwert|wert|teams>transfers|teams>vertraege"]);
  });

  it("meldet dieselbe Kennzahl derselben Person auf zwei Seiten", () => {
    const e = gruppiereUndVergleiche([lies("teams", "MW ▼", "28,4"), lies("playerProfile", "MARKTWERT:", "27,9 C")], abbildung);
    expect(e.paare).toBe(1);
    expect(e.abweichungen.map((a: { schluessel: string }) => a.schluessel)).toEqual(["marktwert|wert|playerProfile>-|teams>-"]);
  });

  it("vergleicht weder verschiedene Personen noch verschiedene Zeitraeume", () => {
    const e = gruppiereUndVergleiche(
      [lies("a", "Marktwert", "10"), lies("b", "Marktwert", "20", { wer: "Bert" }), lies("c", "Marktwert", "30", { zusatzKey: "karriere" })],
      abbildung,
    );
    expect(e.paare).toBe(0);
    expect(e.abweichungen).toEqual([]);
  });

  it("weist Beschriftungen ohne Definition getrennt aus und zaehlt sie nicht als Abweichung", () => {
    const e = gruppiereUndVergleiche([lies("a", "Glanz", "1"), lies("b", "Glanz", "2")], abbildung);
    expect(e.abweichungen).toEqual([]);
    expect(e.verdacht).toHaveLength(1);
    expect(e.ohneDefinition[0]).toMatchObject({ beschriftung: "glanz", seiten: ["a", "b"] });
  });

  it("baut den Altlast-Schluessel ohne Namen und unabhaengig von der Reihenfolge", () => {
    expect(altlastSchluessel({ kennzahl: "k", art: "wert", seiteA: "z", seiteB: "a", reiterA: "Merkliste35" })).toBe("k|wert|a>-|z>merkliste");
    expect(normReiter("team-reiter-depth")).toBe("team-reiter-depth");
    expect(normBeschriftung(" Marktwert ▲ ")).toBe("marktwert");
  });
});
