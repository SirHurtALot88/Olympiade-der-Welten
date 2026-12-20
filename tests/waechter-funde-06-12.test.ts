import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lies = (p: string) => readFileSync(p, "utf8");

describe("Waechter-Funde 06.12.: Plus/Minus ueber den Delta-Baustein", () => {
  it("Ruhm je Spieltag setzt Plus-Zahlen mit Delta, nicht von Hand", () => {
    const q = lies("app/foundation/ausruestung/RuhmTruhenAnsicht.tsx");
    expect(q).toContain('from "@/components/foundation/broadcast/Delta"');
    expect(q).not.toMatch(/>\+\{RUHM_ANTRITT\}</);
    expect(q).not.toMatch(/>\+\{t\.summe\}</);
    expect(q).toMatch(/<Delta wert=\{RUHM_ANTRITT\}/);
  });
  it("Transfers zeigt die Wertaenderung ueber Delta", () => {
    expect(lies("app/foundation/team-modern/TeamTransfers.tsx")).toMatch(/<Delta wert=\{z\.aenderung\}/);
  });
  it("Delta-Farben lesen die Richtungs-Tokens (:root in globals.css, auch ausserhalb von .bc), Plus mit Rueckfallwert", () => {
    const css = lies("components/foundation/broadcast/broadcast.css");
    expect(css).toMatch(/\.bc-delta\.bc-plus \{\s*color: var\(--richtung-gut, #62d394\)/);
    expect(css).toMatch(/\.bc-delta\.bc-minus \{\s*color: var\(--richtung-schlecht\)/);
  });
});

describe("Waechter-Funde 06.12.: kein abgeschnittener Text", () => {
  it("Marketing-Spalte Vermarktbarkeit ist breit genug fuer den Kopf", () => {
    const q = lies("app/foundation/marketing/MarketingModern.tsx");
    const m = q.match(/const cols = "([^"]+)"/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain("clamp(132px,6.9vw,190px)");
    expect(m![1]).not.toContain(" 62px ");
  });
  it("Home-Kachelkopf traegt den vollen Text als Tooltip", () => {
    expect(lies("app/foundation/home-v2/HomeModern.tsx")).toContain("<small title={kopfText}>");
  });
});
