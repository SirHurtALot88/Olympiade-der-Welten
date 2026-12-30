import { describe, expect, it } from "vitest";
import { auslandAufAbstiegAktivFuer, stempleAuslandAufAbstieg, stempleAuslandAufAbstiegNeuesSpiel } from "@/lib/resolve/ausland-auf-abstieg";
import { bestimmeAuslandAufAbstieg, ligaDesKlubs, stammDerWelt } from "@/lib/schatten/ausland-liga";
import { erzeugeSchattenWelt, mitLohnKurve, schattenJahresabschluss, tvVielfachesVon, zufall, type LandLohn } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

const rng = zufall(5);
const POOL = Array.from({ length: 2600 }, (_, i) => ({ id: `p${i}`, mw: Math.round((5 + 80 * rng()) * 10) / 10 }));
const MW = new Map(POOL.map((s) => [s.id, s.mw]));
const GEBIETE = ["AUR", "SOL", "BRU", "VES"] as const;
const platzNachRuf = () =>
  new Map(
    GEBIETE.flatMap((k) =>
      [1, 2].flatMap((stufe) =>
        SCHATTEN_STAMM.filter((s) => s.kontinent === k && s.ligaStufe === stufe).map((s, i) => [s.id, i + 1] as const),
      ),
    ),
  );
const spielstand = () => ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

describe("Auf- und Abstieg im Ausland", () => {
  it("nur neue Spiele: Laden macht einen laufenden Spielstand nie neu", () => {
    expect(auslandAufAbstiegAktivFuer(stempleAuslandAufAbstieg(spielstand()))).toBe(false);
    expect(auslandAufAbstiegAktivFuer(stempleAuslandAufAbstieg(stempleAuslandAufAbstiegNeuesSpiel(spielstand())))).toBe(true);
  });

  it("wechselt je Gebiet gleich viele Klubs in beide Richtungen: 2 bis 4 mit Playoff, 3 ohne", () => {
    for (const playoff of [true, false]) {
      const { auf, ab } = bestimmeAuslandAufAbstieg({ stamm: SCHATTEN_STAMM, plaetze: platzNachRuf(), playoff, seasonId: "season-1", staerke: () => 50 });
      for (const k of GEBIETE) {
        const hoch = auf.filter((id) => id.startsWith(k));
        const runter = ab.filter((id) => id.startsWith(k));
        expect(hoch.length).toBe(runter.length);
        if (playoff) expect(hoch.length).toBeGreaterThanOrEqual(2);
        if (playoff) expect(hoch.length).toBeLessThanOrEqual(4);
        else expect(hoch.length).toBe(3);
      }
    }
  });

  it("Jahresabschluss: Liga, Vertraege (x4/3 bzw. x3/4) und Verlauf; die alte Saison behaelt die alte Liga", () => {
    const welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: POOL, unserBestes6: 300, saison: 0, seed: "a", bremse: "neu" });
    const aufAb = bestimmeAuslandAufAbstieg({ stamm: SCHATTEN_STAMM, plaetze: platzNachRuf(), playoff: false, seasonId: "season-1", staerke: () => 50 });
    // Lohn je Land: laufende Vertraege stehen fest, nur die Klausel aendert sie.
    const lohn: LandLohn = { forderung: () => 3, fuellJeMw: 0.1, loyal: () => true, wunschLaufzeit: () => null, handgeld: () => 0 };
    const laufend = { ...welt, teams: welt.teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => ({ ...v, g: 6, e: 4 })) })) };
    const mitRegel = mitLohnKurve(null, () => schattenJahresabschluss({ welt: laufend, stamm: SCHATTEN_STAMM, mwVon: (id) => MW.get(id), freiePool: [], besetzt: new Set(), unserBestes6: 300, faktor: 1, saison: 1, seed: "a", bremse: "neu", geldKreislauf: "neu", aufAb }), false, true, false, false, false, false, false, false, false, lohn).welt;
    for (const [ids, stufe, gehalt] of [[aufAb.auf, 1, 8], [aufAb.ab, 2, 4.5]] as const) {
      const klub = mitRegel.teams.find((t) => t.id === ids[0])!;
      expect(klub.liga).toBe(stufe);
      const alte = new Set(laufend.teams.find((t) => t.id === klub.id)!.spieler.map((v) => v.p));
      const geblieben = klub.spieler.filter((v) => alte.has(v.p) && v.e === 4);
      expect(geblieben.length).toBeGreaterThan(0);
      for (const v of geblieben) expect(v.g).toBe(gehalt);
      const stamm = SCHATTEN_STAMM.find((s) => s.id === klub.id)!;
      expect(ligaDesKlubs(mitRegel, stamm, 1)).toBe(stamm.ligaStufe);
      expect(ligaDesKlubs(mitRegel, stamm, 2)).toBe(stufe);
    }
    const sicht = stammDerWelt(SCHATTEN_STAMM, mitRegel);
    for (const k of GEBIETE) for (const stufe of [1, 2]) expect(sicht.filter((s) => s.kontinent === k && s.ligaStufe === stufe)).toHaveLength(20);
    expect(stammDerWelt(SCHATTEN_STAMM, welt)).toBe(SCHATTEN_STAMM);
  });

  it("TV-Umschichtung: 0,1 von Aurelien und Solmara an Brumeval und Vesperia, Summe gleich", () => {
    const lohn: LandLohn = { forderung: () => 3, fuellJeMw: 0.1, loyal: () => true, wunschLaufzeit: () => null, handgeld: () => 0 };
    const tv = (aufAbTv: boolean) => mitLohnKurve(null, () => GEBIETE.map((k) => tvVielfachesVon(k)), false, true, false, false, false, false, false, false, false, lohn, false, false, false, 0, null, aufAbTv);
    const alt = tv(false);
    const neu = tv(true);
    neu.forEach((w, i) => expect(w - alt[i]!).toBeCloseTo(i < 2 ? -0.1 : 0.1, 6));
    expect(neu.reduce((a, b) => a + b, 0)).toBeCloseTo(alt.reduce((a, b) => a + b, 0), 6);
  });
});
