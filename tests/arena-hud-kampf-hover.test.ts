import { describe, expect, it } from "vitest";

import { KAMPF_STILE, kampfHoverZeilen, kampfLageText, kampfPusteText, kampfStilVon, type HudKampfSpieler } from "@/lib/foundation/battle-arena/arena-hud-kampf";

const basis: HudKampfSpieler = { n: "Valara", seite: 0, rolle: "magie", slot: "Hold Line", ko: 2, gefallen: 0, raus: false, leben: 1, support: null };

describe("Hover-Karte der Spielerkarten im Kampf-HUD", () => {
  it("Lage: wartet am Tor, geschützt, am Boden, sonst im Kampf", () => {
    expect(kampfLageText({ wartet: 3.2, schutz: false, raus: true })).toBe("Rückkehr in 4 s");
    expect(kampfLageText({ wartet: null, schutz: true, raus: false })).toContain("Geschützt");
    expect(kampfLageText({ wartet: null, schutz: false, raus: true })).toBe("Am Boden");
    expect(kampfLageText({})).toBe("Im Kampf");
  });

  it("Puste als Satz mit der Wirkung unter 30, ohne Puste-Regel nichts", () => {
    expect(kampfPusteText(85)).toBe("85 von 100 · bei Atem");
    expect(kampfPusteText(40)).toContain("knapp");
    expect(kampfPusteText(12)).toContain("außer Atem");
    expect(kampfPusteText(12)).toContain("25 %");
    expect(kampfPusteText(null)).toBeNull();
  });

  it("Zeilen übernehmen die fertigen Texte (Nebel schon angewendet) und rechnen nichts", () => {
    const z = kampfHoverZeilen({ k: basis, eignung: "40–50", erwartung: "0,4–0,6", erwartungHinweis: "nicht gescoutet", impact: "1,2", gebucht: false });
    const wert = (l: string) => z.find((r) => r.label === l)?.wert;
    expect(wert("Slot")).toBe("Hold Line");
    expect(wert("Eignung")).toBe("40–50");
    expect(wert("Impact jetzt")).toBe("1,2");
    expect(wert("Erwartet")).toBe("0,4–0,6 · nicht gescoutet");
    expect(wert("Ausschaltungen")).toBe("2");
    expect(wert("Gefallen")).toBe("0×");
    expect(wert("Support")).toBe("–");
    expect(wert("Lage")).toBe("Im Kampf");
  });

  it("Gebucht heißt PP statt Impact; ohne Eignung steht ein Fragezeichen", () => {
    const z = kampfHoverZeilen({ k: { ...basis, support: 1.26, gefallen: 2 }, eignung: null, erwartung: "1,0", erwartungHinweis: null, impact: "1,3", gebucht: true });
    expect(z.find((r) => r.label === "PP")?.wert).toBe("1,3");
    expect(z.find((r) => r.label === "Impact jetzt")).toBeUndefined();
    expect(z.find((r) => r.label === "Eignung")?.wert).toBe("?");
    expect(z.find((r) => r.label === "Support")?.wert).toBe("1,3");
    expect(z.find((r) => r.label === "Erwartet")?.wert).toBe("1,0");
  });

  it("Kampfstil: ein Wort plus eine Zeile, unbekannt oder leer zeigt nichts", () => {
    expect(kampfStilVon("Schleicher")?.name).toBe("Schleicher");
    expect(kampfStilVon("beschuetzer")?.zeile).toContain("Hilfe");
    expect(kampfStilVon(null)).toBeNull();
    expect(kampfStilVon("taktiker")).toBeNull();
    for (const s of Object.values(KAMPF_STILE)) expect(s.zeile.length).toBeLessThanOrEqual(70);
  });

  it("Die Stil-Wörter stimmen mit den Persönlichkeiten des Motors überein", async () => {
    const { readFileSync } = await import("node:fs");
    const js = readFileSync("arena-engine/20-01-kern-skill-schema-kader-archetypen.js", "utf8");
    const block = js.slice(js.indexOf("const PERS={"), js.indexOf("const PERS={") + 600);
    for (const id of Object.keys(KAMPF_STILE)) expect(block).toContain(`${id}:{l:"${KAMPF_STILE[id].name}"`);
    const motor = readFileSync("arena-engine/82-02-tdm-best-of-3-verdrahtung.js", "utf8");
    expect(motor).toContain('pers:(typeof persOf!=="undefined"&&persOf[k.n])||null');
  });
});
