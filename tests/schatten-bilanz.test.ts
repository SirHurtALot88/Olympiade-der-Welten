import { describe, expect, it } from "vitest";
import { schattenBilanz, bilanzAlsText } from "@/lib/schatten/schatten-bilanz";
import { schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { erzeugeSchattenWelt, schattenJahresabschluss, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { AUSLAND_MAX_VERKAUF_LIGA } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { AuslandsAngebotRecord, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

/**
 * WÄCHTER „Ausland bleibt ehrlich“ (Chris 20.12.): kein Klub über dem Kaderziel, kein Spieler doppelt vergeben, Kappen eingehalten,
 * Angebote an unsere Teams im Deckel, die Stars verteilen sich nicht alle auf einen Kontinent. Läuft über mehrere Saisons MIT Handelsrunden.
 */
function pool(n = 2400): SpielerMw[] {
  const r = zufall(7);
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
}
const UNSER_BESTES6 = 300;
const ALLE = pool();
const MW = new Map(ALLE.map((s) => [s.id, s.mw] as const));
const mwVon = (id: string) => MW.get(id);

function bilanzVon(welt: SchattenWeltDaten, extra: Partial<Parameters<typeof schattenBilanz>[0]> = {}) {
  return schattenBilanz({ welt, stamm: SCHATTEN_STAMM, spieler: ALLE, besetzt: new Set(), unserBestes6: UNSER_BESTES6, ...extra });
}

describe("Schatten-Bilanz: Wächter über mehrere Saisons", () => {
  it("hält Kaderziel, Einmaligkeit und Kappen über sechs Jahresabschlüsse mit Handel", () => {
    let welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "w" });
    expect(bilanzVon(welt).verstoesse).toEqual([]);
    for (let saison = 2; saison <= 7; saison += 1) {
      const belegt = new Set(welt.teams.flatMap((t) => t.spieler.map((v) => v.p)));
      const abschluss = schattenJahresabschluss({
        welt,
        stamm: SCHATTEN_STAMM,
        mwVon,
        freiePool: ALLE.filter((s) => !belegt.has(s.id)),
        besetzt: new Set(),
        unserBestes6: UNSER_BESTES6,
        faktor: 1,
        saison,
        seed: "w",
      });
      welt = schattenHandelsrunde({ welt: abschluss.welt, stamm: SCHATTEN_STAMM, mwVon, unserBestes6: UNSER_BESTES6, saison, kennung: `${saison}:ende`, seed: "w" }).welt;
      welt = schattenHandelsrunde({ welt, stamm: SCHATTEN_STAMM, mwVon, unserBestes6: UNSER_BESTES6, saison, kennung: `${saison}:mitte`, seed: "w" }).welt;
      const b = bilanzVon(welt);
      expect(b.verstoesse, `Saison ${saison}\n${bilanzAlsText(b)}`).toEqual([]);
      for (const z of b.zeilen) expect(z.kaderMax).toBeLessThanOrEqual(16);
      expect(b.insgesamt.AUR + b.insgesamt.SOL + b.insgesamt.BRU + b.insgesamt.VES + b.insgesamt.frei).toBe(ALLE.length);
    }
  });

  it("verteilt die Spitze nicht auf einen einzigen Kontinent", () => {
    const welt = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "s" });
    const b = bilanzVon(welt, { topGroessen: [100] });
    const z = b.top[100]!;
    for (const k of ["AUR", "SOL", "BRU", "VES"] as const) expect(z[k]).toBeLessThanOrEqual(50);
    // Die Allerbesten bleiben in unserem Markt oder ohne Verein: nicht alles Gute wandert ab.
    expect(z.AUR + z.SOL + z.BRU + z.VES).toBeLessThan(100);
  });
});

describe("Schatten-Bilanz: Wächter schlägt an", () => {
  const welt = () => erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "x" });

  it("meldet einen Klub mit 40 Spielern", () => {
    const w = welt();
    const frei = ALLE.filter((s) => !new Set(w.teams.flatMap((t) => t.spieler.map((v) => v.p))).has(s.id)).slice(0, 40);
    const teams = w.teams.map((t, i) => (i === 0 ? { ...t, spieler: frei.map((s) => ({ p: s.id, g: 1, e: 5 })) } : t));
    const b = bilanzVon({ ...w, teams });
    expect(b.verstoesse.some((v) => v.includes("40 Spieler"))).toBe(true);
    expect(b.zeilen.find((z) => z.kontinent === w.teams[0]!.k && z.liga === w.teams[0]!.liga)!.ueberMax).toBe(1);
  });

  it("meldet einen doppelt vergebenen Spieler und einen, der auch bei uns steht", () => {
    const w = welt();
    const teams = w.teams.map((t, i) => (i === 1 ? { ...t, spieler: [...t.spieler, w.teams[0]!.spieler[0]!] } : t));
    expect(bilanzVon({ ...w, teams }).verstoesse.some((v) => v.includes("doppelt"))).toBe(true);
    const bei = w.teams[2]!.spieler[0]!.p;
    expect(bilanzVon(w, { besetzt: new Set([bei]) }).verstoesse.some((v) => v.includes("bei uns"))).toBe(true);
  });

  it("meldet Gehalt über den Einnahmen und eine Schuldenspirale", () => {
    const w = welt();
    const teams = w.teams.map((t, i) => (i === 0 ? { ...t, kasse: -1000 } : i === 1 ? { ...t, spieler: t.spieler.map((v) => ({ ...v, g: 100 })) } : t));
    const v = bilanzVon({ ...w, teams }).verstoesse;
    expect(v.some((x) => x.includes("Schuldenspirale"))).toBe(true);
    expect(v.some((x) => x.includes("über den Einnahmen"))).toBe(true);
  });

  it("meldet eine überschrittene Kappe", () => {
    const w = welt();
    const stars = [...ALLE].sort((a, b) => b.mw - a.mw).slice(0, 8);
    const belegt = new Set(w.teams.flatMap((t) => t.spieler.map((v) => v.p)));
    const teams = w.teams.map((t) => (t.id === "VES-2-20" ? { ...t, spieler: stars.filter((s) => !belegt.has(s.id)).map((s) => ({ p: s.id, g: 1, e: 5 })) } : t));
    const b = bilanzVon({ ...w, teams: teams.map((t) => (t.id === "VES-2-20" && t.spieler.length < 10 ? { ...t, spieler: [...t.spieler, ...ALLE.filter((s) => !belegt.has(s.id) && !stars.includes(s)).slice(0, 10 - t.spieler.length).map((s) => ({ p: s.id, g: 1, e: 5 }))] } : t)) });
    expect(b.zeilen.some((z) => z.ueberKappe > 0)).toBe(true);
    // Die Kappe ist ein Hinweis, kein harter Verstoß (Chris 20.12.: Stars brauchen ein Zuhause, begrenzt durch Wirtschaft).
    expect(b.verstoesse.some((v) => v.includes("Kappe"))).toBe(false);
  });

  it("meldet die Deckel der Angebote an unsere Teams als Hinweis (nicht als Verstoß)", () => {
    const w = welt();
    const a = (i: number, team: string, status: AuslandsAngebotRecord["status"] = "vollzogen"): AuslandsAngebotRecord => ({
      id: `a${i}`, seasonId: "season-2", teamId: team, activePlayerId: `x${i}`, playerId: `y${i}`, kaeuferId: "AUR-1-01", kontinent: "AUR", kaeuferName: "K", kontinentName: "Aurelien",
      betrag: 10, vk: 8, restgehalt: 0, mw: 8, gehaltDort: 1, gehaltJetzt: 1, vertragsEnde: 4, status, erstelltSpieltag: 3,
    });
    const ok = bilanzVon(w, { angebote: [a(1, "t1"), a(2, "t2")], unsereKaderSumme: 10000 });
    expect(ok.verstoesse).toEqual([]);
    expect(ok.angebote[0]!.verkaeufe).toBe(2);
    const zuViele = Array.from({ length: AUSLAND_MAX_VERKAUF_LIGA + 1 }, (_, i) => a(i, `t${i}`));
    expect(bilanzVon(w, { angebote: zuViele, unsereKaderSumme: 100000 }).verstoesse).toEqual([]);
    expect(bilanzVon(w, { angebote: zuViele, unsereKaderSumme: 100000 }).warnungen.some((v) => v.includes("Deckel"))).toBe(true);
    expect(bilanzVon(w, { angebote: [a(1, "t1"), a(2, "t1")], unsereKaderSumme: 100000 }).warnungen.some((v) => v.includes("ein Team verkauft"))).toBe(true);
    expect(bilanzVon(w, { angebote: [a(1, "t1")], unsereKaderSumme: 100 }).warnungen.some((v) => v.includes("Volumen"))).toBe(true);
  });
});
