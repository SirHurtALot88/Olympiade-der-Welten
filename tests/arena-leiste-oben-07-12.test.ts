import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { impactRatingGruppen } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";

/**
 * STEUERLEISTE OBEN, IMPACT-RATING UNTEN (07.12., Chris: „die steuerelemente … nach ganz oben machen neben das du steuerst Death Peaches!
 * dann ist da platz für kompaktes impact rating der gegner“).
 */
const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

describe("impactRatingGruppen: links das eigene Team, rechts der Gegner, nach Impact", () => {
  const spieler = [
    { n: "A", seite: 0 as const, impact: 2.1 },
    { n: "B", seite: 1 as const, impact: 4.4 },
    { n: "C", seite: 0 as const, impact: 3.7 },
    { n: "D", seite: 1 as const, impact: 0.3 },
    { n: "E", seite: 0 as const, impact: 2.1 },
  ];
  it("eigenes Team Heim: Heim links, Rang 1 zuerst, Gleichstand in Motor-Reihenfolge", () => {
    const g = impactRatingGruppen(spieler, { ownTeamId: "D-P", heimTeamId: "D-P", gastTeamId: "X-X" });
    expect(g.map((x) => [x.seite, x.eigen])).toEqual([[0, true], [1, false]]);
    expect(g[0]!.spieler.map((x) => x.n)).toEqual(["C", "A", "E"]);
    expect(g[1]!.spieler.map((x) => x.n)).toEqual(["B", "D"]);
  });
  it("eigenes Team Gast: Gast steht links (nie hart Heim, nie hart ein Teamname)", () => {
    const g = impactRatingGruppen(spieler, { ownTeamId: "R-C", heimTeamId: "D-P", gastTeamId: "R-C" });
    expect(g.map((x) => [x.seite, x.eigen])).toEqual([[1, true], [0, false]]);
    expect(g[0]!.spieler.map((x) => x.n)).toEqual(["B", "D"]);
  });
  it("Zuschauer (eigenes Team nicht dabei, oder keins): Heim links, keine Gruppe ist eigen", () => {
    for (const own of ["Z-Z", null]) {
      const g = impactRatingGruppen(spieler, { ownTeamId: own, heimTeamId: "D-P", gastTeamId: "R-C" });
      expect(g.map((x) => [x.seite, x.eigen])).toEqual([[0, false], [1, false]]);
    }
  });
  it("verändert die Eingabe nicht", () => {
    const kopie = JSON.stringify(spieler);
    impactRatingGruppen(spieler, { ownTeamId: "D-P", heimTeamId: "D-P", gastTeamId: "X-X" });
    expect(JSON.stringify(spieler)).toBe(kopie);
  });
});

describe("Vertrag Host / HUD / CSS", () => {
  const hud = lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx");
  const buehne = lies("app/foundation/battle-arena/ArenaVollflaecheBuehne.tsx");
  const css = lies("app/foundation/battle-arena/arena-hud-erlebnis.css");
  it("die oberste Leiste der Bühne trägt den Platz für die Steuerung, direkt vor der Lücke", () => {
    expect(buehne).toMatch(/oly-arena-buehne-bedien[^>]*data-testid="arena-bedien-oben"[\s\S]*?oly-arena-buehne-luecke/);
  });
  it("das HUD zieht denselben Knoten der Motor-Leiste nach oben und bringt ihn zurück (keine zweite Leiste, keine neue Schnittstelle)", () => {
    expect(hud).toContain("slot.appendChild(neu)");
    expect(hud).toContain("u.eltern.insertBefore(u.el");
    expect(hud).toContain('".arenaraum > .ctrl"');
    expect(hud).toContain('".mdffa-leinwand > .mdffa-ctrl"');
    expect(hud).toContain("bedienZurueck(umzuege, slot)");
    // Verlassen des HUD-Modus (nicht aktiv) und Abbau geben die Leiste zurück.
    expect(hud.match(/bedienZurueck\(umzuege, slot\)/g)?.length).toBeGreaterThanOrEqual(2);
  });
  it("unten steht das Impact-Rating beider Teams statt Top 3 und Rückstand; die Zahlen sind die der Spielerkarten", () => {
    expect(hud).toContain('data-testid="arena-hud-rating"');
    expect(hud).toContain("impactRatingGruppen(alle, { ownTeamId, heimTeamId, gastTeamId })");
    expect(hud).not.toContain('className="hud top glas"');
    expect(hud).not.toContain("Größter Rückstand auf die eigene Erwartung");
    // dieselbe Anzeigezahl wie die Spielerkarte: de1(x.impact), vorzeichen1(x.delta)
    expect(hud).toMatch(/<strong className="t">\{de1\(x\.impact\)\}<\/strong>/);
    expect(hud).toMatch(/vorzeichen1\(x\.delta\)\}<\/em>/);
  });
  it("CSS: Hauptknopf gold, Reiter in einer Zeile, untere Reserve schlank, Rating-Leiste statt Top 3", () => {
    expect(css).toMatch(/:is\(#play,#mdffaStart\)\{background:var\(--gold\)/);
    expect(css).toContain(".oly-arena-buehne-bedien .oly-hud-erlebnis-bedien");
    expect(css).toMatch(/padding-bottom:calc\(3\.2\*var\(--r\)\)/);
    expect(css).toMatch(/\.oly-hud-erlebnis \.rating\{/);
    expect(css).not.toMatch(/\.oly-hud-erlebnis \.top\{/);
  });
});
