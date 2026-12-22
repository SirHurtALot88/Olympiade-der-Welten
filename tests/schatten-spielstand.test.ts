import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { baueSchattenPassung, schattenHandschriftSaisonwechselAktiv, schattenSaisonende, schattenSaisonwechselAktiv, schattenSpielerIds, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
import { zufall } from "@/lib/schatten/schatten-kern";

const ENV = "OLY_SCHATTEN_WELT";
const ENV_H = "OLY_SCHATTEN_HANDSCHRIFT";
let gemerkt: string | undefined;
let gemerktH: string | undefined;
beforeEach(() => {
  gemerkt = process.env[ENV];
  gemerktH = process.env[ENV_H];
  delete process.env[ENV];
  delete process.env[ENV_H];
});
afterEach(() => {
  if (gemerkt === undefined) delete process.env[ENV];
  else process.env[ENV] = gemerkt;
  if (gemerktH === undefined) delete process.env[ENV_H];
  else process.env[ENV_H] = gemerktH;
});

/** Kleiner Spielstand: 40 Teams mit je 14 Spielern (starke Marktwerte), dazu ein freier Pool. Nur die Felder, die der Schatten-Schritt liest. */
function spielstand(modus = "battle") {
  const r = zufall(3);
  const players = Array.from({ length: 2900 }, (_, i) => ({ id: `p${i}`, marketValue: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
  const nachMw = [...players].sort((a, b) => b.marketValue - a.marketValue);
  // Unsere 40 Teams nehmen Spieler aus der oberen Haelfte der Liste im Wechsel (wie ein Draft).
  const rosters = [] as Array<{ teamId: string; playerId: string }>;
  for (let i = 0; i < 40 * 14; i += 1) rosters.push({ teamId: `T${i % 40}`, playerId: nachMw[i * 2]!.id });
  return {
    scenarioMeta: { gameMode: modus },
    season: { id: "season-3", matchdayIds: [] },
    seasonState: { seasonId: "season-3", seasonEconomyFactors: [{ seasonId: "season-3", factor: 1.1 }] },
    teams: Array.from({ length: 40 }, (_, i) => ({ teamId: `T${i}` })),
    players,
    rosters,
  } as never as Parameters<typeof schattenSaisonende>[0];
}

describe("Schatten-Welt im Spielstand", () => {
  it("Schalter: nur Battle-Spielstaende, Standard an, alt/aus = Rueckweg", () => {
    expect(schattenSaisonwechselAktiv({ scenarioMeta: { gameMode: "battle" } } as never)).toBe(true);
    expect(schattenSaisonwechselAktiv({ scenarioMeta: { gameMode: "manager" } } as never)).toBe(false);
    process.env[ENV] = "alt";
    expect(schattenSaisonwechselAktiv({ scenarioMeta: { gameMode: "battle" } } as never)).toBe(false);
  });

  it("legt die Welt am ersten Saisonende an, versteckt ihre Spieler und bucht danach einen Jahresabschluss", () => {
    const gs0 = spielstand();
    expect(schattenSpielerIds(gs0).size).toBe(0);
    const gs1 = schattenSaisonende(gs0);
    expect(gs1.schattenWelt?.teams).toHaveLength(160);
    expect(gs1.schattenWelt?.letzterAbschluss).toBe(3);
    const ids = schattenSpielerIds(gs1);
    expect(ids.size).toBeGreaterThan(1300);
    const eigene = new Set(gs1.rosters.map((r) => r.playerId));
    expect([...ids].filter((id) => eigene.has(id))).toHaveLength(0);
    expect(schattenSpielerIds(gs1)).toBe(ids);
    const gs2 = schattenSaisonende({ ...gs1, season: { ...gs1.season, id: "season-4" } as never, seasonState: { ...gs1.seasonState, seasonId: "season-4" } as never });
    expect(gs2.schattenWelt?.letzterAbschluss).toBe(4);
    expect(gs2.schattenWelt?.verlauf.length).toBe(4);
    expect(gs2.schattenWelt?.verlauf[0]?.faktor).toBe(1);
  });

  it("Ausbau am Saisonende nur mit Stempel geldVerteilung", () => {
    const lauf = (rest: Record<string, unknown>) => {
      const start = spielstand();
      const gs1 = schattenSaisonende({ ...start, seasonState: { ...start.seasonState, ...rest } } as never);
      const reich = { ...gs1.schattenWelt!, teams: gs1.schattenWelt!.teams.map((t) => ({ ...t, kasse: 500 })) };
      const gs2 = schattenSaisonende({ ...gs1, schattenWelt: reich, season: { ...gs1.season, id: "season-4" }, seasonState: { ...gs1.seasonState, seasonId: "season-4" } } as never);
      return gs2.schattenWelt!.teams.filter((t) => (t.ausbau ?? 0) > 0).length;
    };
    expect(lauf({})).toBe(0);
    expect(lauf({ geldVerteilung: { seasonId: "season-3", wechsel: [{ abSaison: 1, abSpieltag: 1, wert: "neu" }], ursprung: "neu" } })).toBeGreaterThan(0);
  });

  it("Rueckweg: bei alt wird die Welt am Saisonwechsel aufgeloest, ihre Spieler sind wieder frei", () => {
    const gs1 = schattenSaisonende(spielstand());
    expect(gs1.schattenWelt).toBeTruthy();
    process.env[ENV] = "alt";
    const gs2 = schattenSaisonende(gs1);
    expect(gs2.schattenWelt).toBeUndefined();
    expect(schattenSpielerIds(gs2).size).toBe(0);
  });

  it("legt in Spielen ohne volle Kader (Bezug unter 50) keine Welt an, im Manager-Modus nie", () => {
    const klein = { ...spielstand(), rosters: [] } as never as Parameters<typeof schattenSaisonende>[0];
    expect(schattenSaisonende(klein).schattenWelt).toBeUndefined();
    expect(schattenSaisonende(spielstand("manager")).schattenWelt).toBeUndefined();
    expect(unserBestes6Von(spielstand())).toBeGreaterThan(50);
  });
});

describe("Schatten-Handschrift im Spielstand", () => {
  it("Schalter: nur Battle-Spielstaende, Standard an, alt = Rueckweg ohne Passungs-Funktion", () => {
    const battle = { scenarioMeta: { gameMode: "battle" }, players: [] } as never;
    expect(schattenHandschriftSaisonwechselAktiv(battle)).toBe(true);
    expect(baueSchattenPassung(battle)).toBeTypeOf("function");
    expect(schattenHandschriftSaisonwechselAktiv({ scenarioMeta: { gameMode: "manager" } } as never)).toBe(false);
    process.env[ENV_H] = "alt";
    expect(schattenHandschriftSaisonwechselAktiv(battle)).toBe(false);
    expect(baueSchattenPassung(battle)).toBeUndefined();
  });

  it("die Passungs-Funktion kennt Klubs und Spieler, unbekannte liefern 0", () => {
    const spieler = { id: "x1", race: "Aqua", className: "Sprinter", subclasses: ["Pirate"], traitsPositive: ["Fearless"], traitsNegative: [], alignment: "C-N", coreStats: { pow: 10, spe: 80, men: 10, soc: 10 } };
    const fn = baueSchattenPassung({ scenarioMeta: { gameMode: "battle" }, players: [spieler] } as never)!;
    expect(fn("VES-1-01", "x1")).toBeGreaterThan(0.8);
    expect(fn("VES-1-01", "unbekannt")).toBe(0);
    expect(fn("gibt-es-nicht", "x1")).toBe(0);
  });

  it("mit und ohne Handschrift entsteht eine vollstaendige Welt (160 Klubs, kein Doppelbesitz)", () => {
    for (const modus of ["neu", "alt"]) {
      process.env[ENV_H] = modus;
      const gs = schattenSaisonende(spielstand());
      expect(gs.schattenWelt?.teams).toHaveLength(160);
      const ids = gs.schattenWelt!.teams.flatMap((t) => t.spieler.map((v) => v.p));
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
