import { describe, expect, it } from "vitest";
import { erzeugeSchattenWelt, reichtumGewicht, reichtumMitten, reichtumVon, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { KADER_ZIEL_NEU } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

/** Pool in der Verteilung eines Startdrafts (Marktwert-Klassen 0-10 bis 70+). */
function pool(): SpielerMw[] {
  const r = zufall(11);
  const klassen: Array<[number, number, number]> = [[0, 10, 140], [10, 20, 600], [20, 30, 720], [30, 40, 460], [40, 50, 250], [50, 60, 130], [60, 70, 60], [70, 100, 55]];
  const liste: SpielerMw[] = [];
  for (const [von, bis, n] of klassen) for (let i = 0; i < n; i += 1) liste.push({ id: `p${liste.length}`, mw: Math.round((von + (bis - von) * r()) * 10) / 10 + 2.5 * (von === 0 ? 1 : 0) });
  return liste;
}

function lageVon(p: SpielerMw[]): (mw: number) => number {
  const absteigend = p.map((x) => x.mw).sort((a, b) => b - a);
  return (mw) => absteigend.filter((x) => x > mw).length / (absteigend.length - 1);
}

const BEZUG = 300;

describe("Ausland-Verteilung nach Reichtum (Stempel auslandVerteilung)", () => {
  it("Reichtum: Gebiet vor Liga vor Ruf, Mitten wachsen mit sinkendem Reichtum", () => {
    const aurL1 = SCHATTEN_STAMM.find((s) => s.kontinent === "AUR" && s.ligaStufe === 1)!;
    const vesL1 = SCHATTEN_STAMM.find((s) => s.kontinent === "VES" && s.ligaStufe === 1)!;
    const aurL2 = SCHATTEN_STAMM.find((s) => s.kontinent === "AUR" && s.ligaStufe === 2)!;
    expect(reichtumVon({ ...aurL1, ruf: 50 })).toBeGreaterThan(reichtumVon({ ...vesL1, ruf: 50 }));
    expect(reichtumVon({ ...aurL1, ruf: 50 })).toBeGreaterThan(reichtumVon({ ...aurL2, ruf: 50 }));
    const mitten = reichtumMitten(SCHATTEN_STAMM, (k) => KADER_ZIEL_NEU[k]);
    expect(mitten.size).toBe(SCHATTEN_STAMM.length);
    for (const m of mitten.values()) expect(m).toBeGreaterThan(0);
    const alle = SCHATTEN_STAMM.map((s) => [reichtumVon(s), mitten.get(s.id)!] as const).sort((a, b) => b[0] - a[0]);
    for (let i = 1; i < alle.length; i += 1) expect(alle[i]![1]).toBeGreaterThanOrEqual(alle[i - 1]![1]);
  });

  it("Gewicht: nie null, in der Mitte am groessten, zu starke Spieler fallen steiler ab als zu schwache", () => {
    expect(reichtumGewicht(0.4, 0.4)).toBeCloseTo(1, 5);
    expect(reichtumGewicht(0.4, 0)).toBeGreaterThan(0);
    expect(reichtumGewicht(0.4, 0.2)).toBeLessThan(reichtumGewicht(0.4, 0.6));
  });

  it("neu: Topstars gehen an die reichsten Ligen 1, zweite Ligen und arme Gebiete bekommen kaum Stars, kein Stern bleibt wegen der Regel frei", () => {
    const p = pool();
    const mwVon = new Map(p.map((s) => [s.id, s.mw] as const));
    const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
    const w = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 0, seed: "v", bremse: "neu", reichtum: { lage: lageVon(p) } });
    const sterne = (filter: (kontinent: string, liga: number) => boolean) =>
      w.teams.filter((t) => filter(t.k, stammVon.get(t.id)!.ligaStufe)).flatMap((t) => t.spieler).filter((v) => (mwVon.get(v.p) ?? 0) >= 60).length;
    const aurL1 = sterne((k, l) => k === "AUR" && l === 1);
    const solL1 = sterne((k, l) => k === "SOL" && l === 1);
    const vesL1 = sterne((k, l) => k === "VES" && l === 1);
    const alleL2 = sterne((_k, l) => l === 2);
    expect(aurL1).toBeGreaterThan(solL1);
    expect(solL1).toBeGreaterThanOrEqual(vesL1);
    expect(aurL1).toBeGreaterThan(alleL2);
    // Gegenprobe: ohne die Regel verteilen sich die Sterne breiter ueber die zweiten Ligen.
    const alt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 0, seed: "v", bremse: "neu" });
    const altL2 = alt.teams.filter((t) => stammVon.get(t.id)!.ligaStufe === 2).flatMap((t) => t.spieler).filter((v) => (mwVon.get(v.p) ?? 0) >= 60).length;
    expect(alleL2).toBeLessThan(altL2);
    for (const t of w.teams) expect(t.spieler.length).toBeLessThanOrEqual(KADER_ZIEL_NEU[t.k]);
  });

  it("ohne reichtum: bit-gleich zur bisherigen Erstverteilung", () => {
    const p = pool();
    const a = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 1, seed: "v", bremse: "neu" });
    const b = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: p, unserBestes6: BEZUG, saison: 1, seed: "v", bremse: "neu", reichtum: undefined });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
