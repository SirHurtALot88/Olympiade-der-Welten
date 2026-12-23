import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { abloeseGrenze, pruefeKaufGegenRahmen, type KaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { gehaltPufferAktivFuer, gehaltPufferFuer, stempleGehaltPuffer, stempleGehaltPufferNeuesSpiel } from "@/lib/resolve/gehalt-puffer";
import { pruefeKauf } from "@/lib/schatten/auslands-kern";
import { auslandVerlaengerungSinnvoll, einnahmenVon, gehaltZiel, mitLohnKurve, pufferRaum, pufferTraegtKauf } from "@/lib/schatten/schatten-kern";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

const ENV = ["OLY_GEHALT_PUFFER", "NEXT_PUBLIC_OLY_GEHALT_PUFFER"] as const;
const gemerkt: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

function spielstand(saison = 1, rest: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`] },
    seasonState: { seasonId: id, matchdayResults: [], ...rest },
  } as never;
}

describe("gehaltPuffer: Stempel, nur neue Spiele, Rueckweg", () => {
  it("neues Spiel stempelt neu und traegt die Marke in die naechste Saison", () => {
    const s1 = stempleGehaltPufferNeuesSpiel(spielstand());
    expect(gehaltPufferAktivFuer(s1)).toBe(true);
    const s2 = stempleGehaltPuffer(spielstand(2, { gehaltPuffer: (s1 as { seasonState: { gehaltPuffer: unknown } }).seasonState.gehaltPuffer }));
    expect(gehaltPufferFuer(s2)).toBe("neu");
  });

  it("laufender Spielstand ohne Marke bleibt alt, auch nach dem Stempeln", () => {
    const gs = spielstand(3);
    expect(gehaltPufferAktivFuer(gs)).toBe(false);
    expect(gehaltPufferAktivFuer(stempleGehaltPuffer(gs))).toBe(false);
  });

  it("Notbremse alt-sofort wirkt sofort", () => {
    const gs = stempleGehaltPufferNeuesSpiel(spielstand());
    process.env.OLY_GEHALT_PUFFER = "alt-sofort";
    expect(gehaltPufferAktivFuer(gs)).toBe(false);
  });
});

/** Klub mit n Spielern gleicher Staerke. */
function klub(n: number, mw: number, mws: Map<string, number>, kasse: number): SchattenTeam {
  const spieler = Array.from({ length: n }, (_, i) => {
    mws.set(`k-${i}`, mw);
    return { p: `k-${i}`, g: gehaltZiel(mw, "AUR"), e: 9 };
  });
  return { id: "AUR-1-01", k: "AUR", liga: 1, kasse, spieler };
}

describe("gehaltPuffer im Ausland", () => {
  const ohne = <T>(arbeit: () => T): T => mitLohnKurve(null, arbeit, false, true);
  const mit = <T>(arbeit: () => T): T => mitLohnKurve(null, arbeit, false, true, false, false, false, true);

  it("ohne Regel kein zusaetzlicher Spielraum, mit Regel alles ueber der Ruecklage", () => {
    expect(ohne(() => pufferRaum(100, 80))).toBe(0);
    expect(mit(() => pufferRaum(100, 80))).toBeCloseTo(100 - 0.25 * 80, 6);
    expect(mit(() => pufferRaum(100, 80, 90))).toBe(0);
  });

  it("Kauf mit Abloese: Abloese plus Mehrgehalt dieses Jahres muss aus dem Geld ueber der Ruecklage kommen", () => {
    // feste Einnahmen = 0,9 x 100 = 90; Gehalt 100 -> 10 ueber den festen, Ruecklage 25.
    expect(pufferTraegtKauf(100, 100, 65, 100)).toBe(true);
    expect(pufferTraegtKauf(100, 100, 66, 100)).toBe(false);
  });

  it("ein reicher Klub darf ueber die alte Gehaltssperre kaufen, ein leerer nicht", () => {
    const mws = new Map<string, number>([["neu", 45]]);
    const basis = klub(10, 40, mws, 1000);
    const stamm = { id: basis.id, kontinent: basis.k, ligaStufe: 1 as const, ruf: 50 };
    // Kader, der schon beim Zehnfachen eines Zehntels seiner Einnahmen liegt: der Zugang sprengt die alte 97-%-Sperre.
    const einnahmen = ohne(() => einnahmenVon(stamm, 1));
    const reich = { ...basis, spieler: basis.spieler.map((v) => ({ ...v, g: einnahmen / 10 })) };
    const eingabe = { team: reich, stamm, mw: 45, preis: 40, mwVon: (id: string) => mws.get(id), unserBestes6: 1000 };
    expect(ohne(() => pruefeKauf({ ...eingabe, team: { ...reich, kasse: 1_000_000 } }))).toEqual({ ok: false, grund: "gehalt" });
    expect(mit(() => pruefeKauf({ ...eingabe, team: { ...reich, kasse: 1_000_000 } })).ok).toBe(true);
    expect(mit(() => pruefeKauf({ ...eingabe, team: { ...reich, kasse: 50 } })).ok).toBe(false);
  });

  it("Verlaengern wird nie gesperrt: Kern, Mindestkader und guenstige Vertraege gehen immer, nur ein teurer Bankspieler kann auslaufen", () => {
    const knapp = { imKern: false, kader: 13, gehaltBisher: 100, gehaltNeu: 12, schnitt: 8, tragbar: 100 };
    expect(auslandVerlaengerungSinnvoll(knapp)).toBe(false);
    expect(auslandVerlaengerungSinnvoll({ ...knapp, imKern: true })).toBe(true);
    expect(auslandVerlaengerungSinnvoll({ ...knapp, kader: 11 })).toBe(true);
    expect(auslandVerlaengerungSinnvoll({ ...knapp, gehaltNeu: 8 })).toBe(true);
    expect(auslandVerlaengerungSinnvoll({ ...knapp, tragbar: 120 })).toBe(true);
  });
});

describe("gehaltPuffer: Kreditraten und Gebaeudeunterhalt nur bei Kaeufen mit Abloese", () => {
  const rahmen = {
    gedeckelt: true,
    pflichtKader: 8,
    abloeseFrei: 30,
    gehaltFrei: 30,
    grenzeFuer: () => ({ fee: 0, salary: 0 }),
    stand: { investition: { pufferFixkosten: 12 }, gehalt: { ausgegeben: 0 } },
  } as unknown as KaufRahmen;
  const kauf = { fee: 25, salary: 5, rosterBefore: 12 };

  it("Kauf von einem Klub zieht sie ab, Vertragslose und Verlaengerungen nicht", () => {
    expect(abloeseGrenze(rahmen, 12, true)).toBe(18);
    expect(abloeseGrenze(rahmen, 12, false)).toBe(30);
    expect(pruefeKaufGegenRahmen(rahmen, "t", kauf).reason).toBe("vorstand_transferbudget_nicht_freigegeben");
    expect(pruefeKaufGegenRahmen(rahmen, "t", { ...kauf, vereinslosMarktwert: 20 }).ok).toBe(true);
    expect(pruefeKaufGegenRahmen(rahmen, "t", { ...kauf, vereinslos: true }).ok).toBe(true);
    expect(pruefeKaufGegenRahmen(rahmen, "t", { fee: 0, salary: 5, rosterBefore: 12 }).ok).toBe(true);
  });
});
