import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Wächter für die Layout-Funde der Sichtprüfung 07.12. (docs/design/sichtpruefung-funde-layout-07-12/).
 * Reine Anzeige: prüft nur, dass die Quelltext-Entscheidungen nicht stillschweigend zurückgedreht werden.
 * Das eigentliche Maß ist der Seiten-Wächter am Prod-Build (`npm run seiten-waechter`).
 */
const lies = (datei: string) => readFileSync(path.resolve(__dirname, "..", datei), "utf8");

describe("Sichtprüfung 07.12.: Layout", () => {
  it("Einsatzliste: Kader-Zahlenspalten bleiben schmal genug, damit der Name Platz hat", () => {
    const quelle = lies("app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx");
    const start = quelle.indexOf("const spalten: BcTableColumn<KaderZeile>[]");
    const ende = quelle.indexOf("/* ---- Kontext: Rolle ---- */");
    const block = quelle.slice(start, ende);
    const breiten = [...block.matchAll(/breite: "(\d+)px"/g)].map((m) => Number(m[1]));
    const summe = breiten.reduce((a, b) => a + b, 0);
    // Fund 2: 430 px Zahlenspalten waren bei einem 28vw breiten Kader zu viel für die Namen. Seit den ausgeschriebenen
    // Spaltenköpfen (21.12.) brauchen die Spalten wieder bis 430 px, dafür ist der Kader mindestens 34vw breit.
    expect(summe).toBeLessThanOrEqual(430);
    expect(lies("app/foundation/legacy-lineup-lab/einsatzliste-optik.css")).toContain("clamp(430px, 34vw, 720px)");
    expect(block).toContain("bc-delta");
  });

  it("Slot-Tipp „Beste: …“ bricht um statt mit Ellipsis zu enden", () => {
    const css = lies("app/foundation/legacy-lineup-lab/einsatzliste-modern.css");
    const regel = css.slice(css.indexOf(".elm-slot__tipp {"), css.indexOf(".elm-slot__tipp b"));
    expect(regel).toContain("-webkit-line-clamp: 2");
    expect(regel).not.toContain("text-overflow: ellipsis");
  });

  it("Historie: Regieband rückt enger, wenn Kennzahlen im Band stehen", () => {
    const css = lies("components/foundation/historie/historie-modern.css");
    expect(css).toContain(".fb-band:has(.hi-bandkpis) .foundation-subnav-item");
  });

  it("Saisonstand: Höhe hängt am Fenster unter dem Band (kein Seitenscroll)", () => {
    const css = lies("app/foundation/season-v2/saisonstand-modern.css");
    expect(css).toContain("height: max(600px, var(--fb-seiten-h,");
    expect(css).not.toContain("calc(100vh - 215px)");
  });

  it("Plus/Minus laufen über den Delta-Baustein (Bilanz, Fit, Heat, Abstand)", () => {
    expect(lies("components/foundation/historie/historie-bits.tsx")).toContain("deltaKlasse");
    expect(lies("app/foundation/shared/FitMarke.tsx")).toContain("deltaKlasse");
    expect(lies("app/foundation/training-modern/PlanR2.tsx")).toContain("deltaKlasse");
    expect(lies("app/foundation/season-v2/SeasonStandingsModern.tsx")).toMatch(/ssm-abst bc-delta/);
  });
});
