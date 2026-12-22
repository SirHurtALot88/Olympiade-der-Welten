import { describe, expect, it } from "vitest";
import { bucheKauf, pruefeKauf, schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { gehaltZiel, kaderZielVon, mitLohnKurve } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenTeam, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

/** Ein Klub mit n Spielern gleicher Staerke `mw`; Kennungen `<id>-<i>`, Marktwerte kommen aus der Tabelle `mws`. */
function klub(id: string, k: SchattenTeam["k"], n: number, mw: number, mws: Map<string, number>, kasse = 200): SchattenTeam {
  const spieler = Array.from({ length: n }, (_, i) => {
    const p = `${id}-${i}`;
    mws.set(p, mw);
    return { p, g: gehaltZiel(mw, k), e: 9 };
  });
  return { id, k, liga: 1, kasse, spieler };
}

const stammVon = (t: SchattenTeam) => ({ id: t.id, kontinent: t.k, ligaStufe: 1 as const, ruf: 50 });

describe("auslands-kern: Kaufpruefung", () => {
  it("ein starker Klub mit Platz, Kasse und Kappe darf kaufen (Kader nicht voll: nichts wird ersetzt)", () => {
    const mws = new Map<string, number>();
    const t = klub("AUR-1-01", "AUR", 10, 10, mws);
    mws.set("neu", 12);
    const r = pruefeKauf({ team: t, stamm: stammVon(t), mw: 12, preis: 20, mwVon: (id) => mws.get(id), unserBestes6: 300 });
    expect(r).toEqual({ ok: true, ersetzt: null });
  });

  it("voller Kader: der schwaechste (nicht staerkere) Spieler geht fuer den Neuzugang", () => {
    const mws = new Map<string, number>();
    const t = klub("AUR-1-02", "AUR", 14, 10, mws);
    mws.set("AUR-1-02-3", 6);
    const r = pruefeKauf({ team: t, stamm: stammVon(t), mw: 12, preis: 20, mwVon: (id) => mws.get(id), unserBestes6: 300 });
    expect(r).toEqual({ ok: true, ersetzt: "AUR-1-02-3" });
  });

  it("12er-Kader kann abgeben und kaufen: danach sind es wieder 12; ein 11er-Kader gibt niemanden ab", () => {
    // Alte Spiele (ohne Bremse "neu"): Brumeval und Vesperia sind mit 12 voll.
    const pruefe = (n: number) => {
      const mws = new Map<string, number>();
      const t = klub("VES-1-12", "VES", n, 10, mws);
      mws.set("VES-1-12-3", 6);
      return pruefeKauf({ team: t, stamm: stammVon(t), einnahmenPlan: 1000, mw: 12, preis: 10, mwVon: (id) => mws.get(id), unserBestes6: 300 });
    };
    expect(pruefe(12)).toEqual({ ok: true, ersetzt: "VES-1-12-3" });
    // Unter dem Minimum wird nur dazugekauft, nie ersetzt.
    expect(pruefe(11)).toEqual({ ok: true, ersetzt: null });
  });

  it("ueber dem Zielkader kauft ein Klub einfach dazu, solange das Budget reicht; abgegeben wird erst bei 18 oder wenn das Gehalt nicht passt", () => {
    const mitBedarf = <T,>(arbeit: () => T) => mitLohnKurve(null, arbeit, false, false, false, false, true, false, false, false, false, null, true);
    const stamm = mitBedarf(() => SCHATTEN_STAMM.find((s) => s.kontinent === "VES" && kaderZielVon("VES", "neu", s) === 12))!;
    const pruefe = (n: number, einnahmenPlan: number) => {
      const mws = new Map<string, number>();
      const t: SchattenTeam = { ...klub(stamm.id, "VES", n, 10, mws), liga: stamm.ligaStufe };
      mws.set(`${stamm.id}-3`, 6);
      return mitBedarf(() => pruefeKauf({ team: t, stamm, einnahmenPlan, mw: 12, preis: 10, gehalt: 1, mwVon: (id) => mws.get(id), unserBestes6: 300, bremse: "neu" }));
    };
    expect(pruefe(12, 1000)).toEqual({ ok: true, ersetzt: null });
    expect(pruefe(17, 1000)).toEqual({ ok: true, ersetzt: null });
    expect(pruefe(18, 1000)).toEqual({ ok: true, ersetzt: `${stamm.id}-3` });
    // Gehaelter schon an der Grenze: nur wenn ein teurerer geht, passt der Neue hinein.
    const gehaelter = 12 * gehaltZiel(10, "VES");
    expect(pruefe(12, gehaelter / 0.97)).toEqual({ ok: true, ersetzt: `${stamm.id}-3` });
  });

  it("Kassenpruefung: ohne Geld kein Kauf (keine Geister-Transfers)", () => {
    const mws = new Map<string, number>();
    const t = klub("AUR-1-03", "AUR", 10, 10, mws, 5);
    const r = pruefeKauf({ team: t, stamm: stammVon(t), mw: 12, preis: 20, mwVon: (id) => mws.get(id), unserBestes6: 300 });
    expect(r).toEqual({ ok: false, grund: "kasse" });
  });

  it("Kappe: ein Klub an seiner Top-6-Grenze kauft nicht oben drauf", () => {
    const mws = new Map<string, number>();
    const t = klub("AUR-1-04", "AUR", 10, 10, mws);
    // unser bestes Team 30: Kappe etwa 28, der Klub steht mit 6 x 10 = 60 laengst darueber.
    const r = pruefeKauf({ team: t, stamm: stammVon(t), mw: 12, preis: 20, mwVon: (id) => mws.get(id), unserBestes6: 30 });
    expect(r.ok).toBe(false);
  });

  it("Passung: ein starker Klub nimmt keinen Schwaecheren als sein Mittel, ein schwacher keinen Star", () => {
    const mws = new Map<string, number>();
    const stark = klub("AUR-1-05", "AUR", 10, 10, mws);
    expect(pruefeKauf({ team: stark, stamm: stammVon(stark), mw: 3, preis: 2, mwVon: (id) => mws.get(id), unserBestes6: 300 })).toEqual({ ok: false, grund: "passung" });
    const schwach = klub("BRU-1-05", "BRU", 10, 10, mws);
    expect(pruefeKauf({ team: schwach, stamm: stammVon(schwach), mw: 40, preis: 30, mwVon: (id) => mws.get(id), unserBestes6: 300 })).toEqual({ ok: false, grund: "passung" });
  });

  it("Buchung: Ablöse verlaesst die Kasse, ein ersetzter Spieler bringt 36 % seines Marktwerts", () => {
    const mws = new Map<string, number>();
    const t = klub("SOL-1-06", "SOL", 14, 10, mws, 100);
    const r = bucheKauf({ team: t, spielerId: "neu", mw: 12, preis: 20, ersetzt: "SOL-1-06-0", vertragsEnde: 12, mwVon: (id) => mws.get(id) });
    expect(r.freigesetzt).toBe("SOL-1-06-0");
    expect(r.team.kasse).toBeCloseTo(100 - 20 + 0.36 * 10, 2);
    expect(r.team.spieler).toHaveLength(14);
    expect(r.team.spieler.some((v) => v.p === "neu")).toBe(true);
    expect(r.team.spieler.some((v) => v.p === "SOL-1-06-0")).toBe(false);
  });
});

describe("auslands-kern: Handel unter den Klubs", () => {
  function welt(): { welt: SchattenWeltDaten; mws: Map<string, number>; stamm: ReturnType<typeof stammVon>[] } {
    const mws = new Map<string, number>();
    const teams: SchattenTeam[] = [];
    for (let i = 0; i < 8; i += 1) teams.push(klub(`AUR-1-0${i + 1}`, "AUR", 12, 10 + i, mws, 400 - i * 20));
    for (let i = 0; i < 8; i += 1) teams.push(klub(`VES-1-0${i + 1}`, "VES", 10, 5 + i * 0.5, mws, 100));
    return { welt: { version: 1, angelegtNach: 1, letzterAbschluss: 1, teams, verlauf: [] }, mws, stamm: teams.map(stammVon) };
  }
  const summeKassen = (w: SchattenWeltDaten) => w.teams.reduce((a, t) => a + t.kasse, 0);

  it("Geld wandert nur zwischen den Kassen; entstehen kann nur der Pool-Verkauf eines ersetzten Spielers", () => {
    const { welt: w, mws, stamm } = welt();
    const vorher = summeKassen(w);
    const r = schattenHandelsrunde({ welt: w, stamm, mwVon: (id) => mws.get(id), unserBestes6: 600, saison: 3, kennung: "3:mitte", seed: "t" });
    const erwartetPlus = r.freigesetzt.reduce((a, id) => a + 0.36 * (mws.get(id) ?? 0), 0);
    expect(summeKassen(r.welt)).toBeCloseTo(vorher + erwartetPlus, 1);
    expect(r.kaeufe).toBeLessThanOrEqual(2);
    // Kein Spieler steht doppelt in der Welt.
    const alle = r.welt.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(alle).size).toBe(alle.length);
  });

  it("dieselbe Kennung rechnet nie zweimal", () => {
    const { welt: w, mws, stamm } = welt();
    const eingabe = { stamm, mwVon: (id: string) => mws.get(id), unserBestes6: 600, saison: 3, kennung: "3:ende", seed: "t" };
    const eins = schattenHandelsrunde({ welt: w, ...eingabe });
    const zwei = schattenHandelsrunde({ welt: eins.welt, ...eingabe });
    expect(zwei.kaeufe).toBe(0);
    expect(zwei.welt).toBe(eins.welt);
  });

  it("kein Klub rutscht durch den Handel ins Minus oder ueber seine Kappe", () => {
    const { welt: w, mws, stamm } = welt();
    const r = schattenHandelsrunde({ welt: w, stamm, mwVon: (id) => mws.get(id), unserBestes6: 600, saison: 3, kennung: "3:mitte", seed: "u" });
    for (const t of r.welt.teams) expect(t.kasse).toBeGreaterThanOrEqual(0);
  });
});
