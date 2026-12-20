import { describe, expect, it } from "vitest";
import { auslandTopfRechnung, einnahmenStartVon, einnahmenVon, erzeugeSchattenWelt, gehaltZiel, schattenJahresabschluss, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { AUSLAND_TOPF, GELDKRAFT_TOPF } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

function pool(): SpielerMw[] {
  const r = zufall(11);
  const klassen: Array<[number, number, number]> = [[0, 10, 139], [10, 20, 591], [20, 30, 723], [30, 40, 460], [40, 50, 279], [50, 60, 132], [60, 70, 66], [70, 100, 58]];
  const liste: SpielerMw[] = [];
  for (const [von, bis, n] of klassen) for (let i = 0; i < n; i += 1) liste.push({ id: `p${liste.length}`, mw: Math.round((von + (bis - von) * r()) * 10) / 10 + 2.5 * (von === 0 ? 1 : 0) });
  return liste;
}
const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
const BEZUG = 300;

describe("Auslands-Topf (Stempel auslandTopf)", () => {
  it("alt: nichts aendert sich (ohne topf-Angabe bit-gleich, kein Topf im Spielstand)", () => {
    const a = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: BEZUG, saison: 0, seed: "t", bremse: "neu" });
    const b = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: BEZUG, saison: 0, seed: "t", bremse: "neu", topf: "alt" });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.topf).toBeUndefined();
    expect(einnahmenStartVon(SCHATTEN_STAMM[0]!, "alt")).toBe(einnahmenVon(SCHATTEN_STAMM[0]!, 1));
    expect(gehaltZiel(40, "AUR")).toBeGreaterThan(gehaltZiel(40, "AUR", "neu"));
  });

  it("neu: Gehalt haengt nur bei armen Kontinenten an der Geldkraft, Reiche zahlen nicht mehr", () => {
    expect(gehaltZiel(40, "AUR", "neu")).toBe(gehaltZiel(40, "SOL", "neu"));
    expect(gehaltZiel(40, "BRU", "neu")).toBeLessThan(gehaltZiel(40, "SOL", "neu"));
    expect(gehaltZiel(40, "VES", "neu")).toBeLessThan(gehaltZiel(40, "BRU", "neu"));
  });

  it("neu: Topf je Liga = Ligagehaelter, Einnahmen folgen ihm; Weltfaktor wirkt auf Topf und Ueberschuss", () => {
    const welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: BEZUG, saison: 0, seed: "t", bremse: "neu", topf: "neu" });
    expect(welt.topf).toBeDefined();
    expect(Object.keys(welt.topf!).sort()).toEqual(["AUR-1", "AUR-2", "BRU-1", "BRU-2", "SOL-1", "SOL-2", "VES-1", "VES-2"]);
    const gehaltAur1 = welt.teams.filter((t) => t.k === "AUR" && t.liga === 1).reduce((a, t) => a + t.spieler.reduce((b, v) => b + v.g, 0), 0);
    expect(welt.topf!["AUR-1"]).toBeCloseTo(gehaltAur1, 0);
    const eins = auslandTopfRechnung({ teams: welt.teams, stammVon, faktor: 1 });
    const klein = auslandTopfRechnung({ teams: welt.teams, stammVon, faktor: 0.82 });
    const summe = (r: typeof eins) => [...r.ein.values()].reduce((a, b) => a + b, 0);
    expect(summe(klein)).toBeLessThan(summe(eins));
    // Faktor 0,82 senkt die Einnahmen um 18 % (Topf) bis 13 % (Ueberschuss, Elastizitaet 0,7): dazwischen.
    expect(summe(klein) / summe(eins)).toBeGreaterThan(0.81);
    expect(summe(klein) / summe(eins)).toBeLessThan(0.88);
  });

  it("neu: Bremse haelt den Topf je Saison auf +-6 %", () => {
    const welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: BEZUG, saison: 0, seed: "t", bremse: "neu", topf: "neu" });
    const hoch = Object.fromEntries(Object.entries(welt.topf!).map(([k, v]) => [k, v * 0.5]));
    const runter = Object.fromEntries(Object.entries(welt.topf!).map(([k, v]) => [k, v * 2]));
    const a = auslandTopfRechnung({ teams: welt.teams, stammVon, faktor: 1, topfAlt: hoch });
    const b = auslandTopfRechnung({ teams: welt.teams, stammVon, faktor: 1, topfAlt: runter });
    for (const k of Object.keys(welt.topf!)) {
      expect(a.topf[k]).toBeCloseTo(hoch[k]! * (1 + AUSLAND_TOPF.bremse), 1);
      expect(b.topf[k]).toBeCloseTo(runter[k]! * (1 - AUSLAND_TOPF.bremse), 1);
    }
  });

  it("neu: Rangfolge der Kontinente bei Einnahmen (AUR > SOL > BRU > VES) und Start-Kader nach Zielkader", () => {
    const welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: BEZUG, saison: 0, seed: "t", bremse: "neu", topf: "neu" });
    const r = auslandTopfRechnung({ teams: welt.teams, stammVon, faktor: 1 });
    const mittel = (k: string) => {
      const ids = welt.teams.filter((t) => t.k === k).map((t) => t.id);
      return ids.reduce((a, id) => a + r.ein.get(id)!, 0) / ids.length;
    };
    expect(mittel("AUR")).toBeGreaterThan(mittel("SOL"));
    expect(mittel("SOL")).toBeGreaterThan(mittel("BRU"));
    expect(mittel("BRU")).toBeGreaterThan(mittel("VES"));
    expect(GELDKRAFT_TOPF.AUR).toBeLessThan(1.5);
  });

  it("neu: Jahresabschluss schreibt Topf und Plan fort, Geld bleibt in der Welt erhalten (keine Pleiten)", () => {
    const p = pool();
    const welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 0, seed: "t", bremse: "neu", topf: "neu" });
    const vergeben = new Set(welt.teams.flatMap((t) => t.spieler.map((v) => v.p)));
    const mw = new Map(p.map((s) => [s.id, s.mw] as const));
    const ergebnis = schattenJahresabschluss({
      welt,
      stamm: SCHATTEN_STAMM,
      mwVon: (id) => mw.get(id),
      freiePool: p.filter((s) => !vergeben.has(s.id)),
      besetzt: new Set(),
      unserBestes6: BEZUG,
      faktor: 1,
      saison: 1,
      seed: "t",
      geldKreislauf: "neu",
      bremse: "neu",
      topf: "neu",
    });
    expect(ergebnis.welt.letzterAbschluss).toBe(1);
    expect(Object.keys(ergebnis.welt.einPlan ?? {}).length).toBe(160);
    const alt = welt.topf!["AUR-1"]!;
    expect(ergebnis.welt.topf!["AUR-1"]!).toBeGreaterThanOrEqual(alt * (1 - AUSLAND_TOPF.bremse) - 0.1);
    expect(ergebnis.welt.topf!["AUR-1"]!).toBeLessThanOrEqual(alt * (1 + AUSLAND_TOPF.bremse) + 0.1);
    expect(ergebnis.welt.teams.filter((t) => t.kasse < 0).length).toBe(0);
  });
});
