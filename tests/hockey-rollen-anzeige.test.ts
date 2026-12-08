/**
 * HOCKEY-ROLLEN „bringt / kostet“ IN DER EINSATZLISTE (06.12., 07.12.; lib/lineups/hockey-rollen-anzeige.ts).
 *
 * Gezeigt = gebucht:
 *  1. Die Anzeige-Tafel gleicht der Rollen-Tabelle des Arena-Motors (`feldspielRollen().hockey`) Eintrag fuer Eintrag, die
 *     Werte der Defensiven (`HOCKEY_DEFENSIVE_MOTOR`) gleichen `hockeyRollenKonstante()` (Koerper-Rezept und -Anteil, xgvLeer,
 *     Schwelle und Pass je Feldgroesse).
 *  2. Die Anzeige erscheint nur, wenn `hockeyFormatFuer` fuer diesen Spieltag "rollen" liefert, also dieselbe Regel, die den
 *     Kader-Umschlag und damit den Motor fuettert; unter "neu" (laufender Spielstand) und "alt" (Rueckweg) bleibt sie leer.
 *  3. Nur der Platz der Defensiven bekommt einen Block (Chris 07.12.: nur was wirklich einen Unterschied macht), und nur die
 *     Zeilen, die in dieser Feldgroesse gelten.
 */
import path from "node:path";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import {
  HOCKEY_DEFENSIVE_MOTOR,
  HOCKEY_ROLLEN_TAFEL,
  hockeyDefensiveVerhalten,
  hockeyRollenAnzeigeFuer,
} from "@/lib/lineups/hockey-rollen-anzeige";

const IDS = ["md-1", "md-2", "md-3", "md-4"];
function spielstand(gebucht: string[], extra: Record<string, unknown> = {}) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: IDS },
    seasonState: { seasonId: "s1", matchdayResults: gebucht.map((matchdayId) => ({ seasonId: "s1", matchdayId })), ...extra },
  } as never;
}

const SCHALTER = ["OLY_HOCKEY_ROLLEN", "NEXT_PUBLIC_OLY_HOCKEY_ROLLEN", "OLY_HOCKEY_TORWART", "NEXT_PUBLIC_OLY_HOCKEY_TORWART", "OLY_FORMAT_VARIANTEN"] as const;
const vorher = Object.fromEntries(SCHALTER.map((k) => [k, process.env[k]]));
beforeAll(() => {
  for (const k of SCHALTER) delete process.env[k];
  process.env.OLY_FORMAT_VARIANTEN = "aus";
});
afterEach(() => {
  for (const k of SCHALTER) if (k !== "OLY_FORMAT_VARIANTEN") delete process.env[k];
});
afterAll(() => {
  for (const k of SCHALTER) {
    if (vorher[k] === undefined) delete process.env[k];
    else process.env[k] = vorher[k];
  }
});

type MotorKonstante = {
  koerper: Record<string, number>;
  koerperMix: number;
  xgvLeer: number;
  dSchwelle: number;
  dPass: number;
  dSchwelle2: number;
  dPass2: number;
  dJe: Record<string, { dSchwelle?: number; dPass?: number }>;
};

describe("Hockey-Rollen-Anzeige gegen den Motor", () => {
  let arena: {
    feldspielRollen: () => Record<string, Record<string, Record<string, string>>>;
    hockeyRollenKonstante: () => MotorKonstante;
  };
  beforeAll(async () => {
    const kontext = baueMotorKontext();
    const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
    arena = kontext.fenster.__arena as typeof arena;
  });

  it("die Tafel gleicht FELDSPIEL_ROLLEN.hockey des Motors", () => {
    const motor = arena.feldspielRollen().hockey;
    expect(Object.keys(HOCKEY_ROLLEN_TAFEL).sort()).toEqual(Object.keys(motor).sort());
    for (const [slot, e] of Object.entries(HOCKEY_ROLLEN_TAFEL)) {
      expect({ fokus: e.fokus, marke: e.marke, primaer: e.primaer, neben: e.neben }).toEqual({
        fokus: motor[slot]!.fokus,
        marke: motor[slot]!.marke,
        primaer: motor[slot]!.primaer,
        neben: motor[slot]!.neben,
      });
    }
  });

  it("die Werte der Defensiven gleichen HK_ROLLEN_KONSTANTE", () => {
    const k = arena.hockeyRollenKonstante();
    expect(HOCKEY_DEFENSIVE_MOTOR.koerper).toEqual(k.koerper);
    expect(HOCKEY_DEFENSIVE_MOTOR.koerperMix).toBe(k.koerperMix);
    expect(HOCKEY_DEFENSIVE_MOTOR.xgvLeer).toBe(k.xgvLeer);
    expect(HOCKEY_DEFENSIVE_MOTOR.dSchwelle2).toBe(k.dSchwelle2);
    expect(HOCKEY_DEFENSIVE_MOTOR.dPass2).toBe(k.dPass2);
    // Je Feldgroesse dasselbe Verhalten, das der Motor ueber hkDJeWert liest (Schluessel = Feldspieler ohne Torwart).
    for (let jeSeite = 3; jeSeite <= 6; jeSeite += 1) {
      const je = k.dJe[String(jeSeite - 1)] ?? {};
      expect(hockeyDefensiveVerhalten(jeSeite)).toEqual({
        mitTorwart: true,
        schwelle: je.dSchwelle ?? k.dSchwelle,
        pass: je.dPass ?? k.dPass,
      });
    }
    expect(hockeyDefensiveVerhalten(2)).toEqual({ mitTorwart: false, schwelle: k.dSchwelle2, pass: k.dPass2 });
  });
});

describe("Hockey-Rollen-Anzeige: gezeigt = gebucht", () => {
  it("Regel 'rollen' (neues Spiel): Block auf dem Platz der Defensiven", () => {
    expect(hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, 6)?.fokus).toBe("abwehr");
  });
  it("Regel 'neu' (laufender Spielstand ohne Stempel): kein Block", () => {
    expect(hockeyRollenAnzeigeFuer(spielstand(["md-1"]), "md-2", 1, 6)).toBeNull();
  });
  it("Rueckweg OLY_HOCKEY_ROLLEN=alt fuer neue Saison und OLY_HOCKEY_TORWART=alt: kein Block", () => {
    process.env.OLY_HOCKEY_ROLLEN = "alt";
    expect(hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, 6)).toBeNull();
    delete process.env.OLY_HOCKEY_ROLLEN;
    process.env.OLY_HOCKEY_TORWART = "alt";
    expect(hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, 6)).toBeNull();
  });
  it("kein Spielstand: kein Absturz", () => {
    expect(() => hockeyRollenAnzeigeFuer(null, null, 0, 6)).not.toThrow();
  });
});

describe("Hockey-Rollen-Anzeige: nur was gilt", () => {
  const bloecke = (k: number) => Array.from({ length: k }, (_, i) => hockeyRollenAnzeigeFuer(spielstand([]), "md-1", i, k));

  it("je Feldgroesse genau ein Block, auf dem Slot der Defensiven; Scorer, Playmaker und Torwart ohne Block", () => {
    for (let k = 2; k <= 6; k += 1) {
      const b = bloecke(k);
      expect(b.filter(Boolean)).toHaveLength(1);
      const d = b.find(Boolean)!;
      expect(d.slotId).toBe("defensivewall");
      expect(HOCKEY_ROLLEN_TAFEL[d.slotId]!.fokus).toBe("abwehr");
    }
  });

  it("Koerper-Rezept und Anteil als Zahl aus der Motor-Konstante", () => {
    const d = hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, 6)!;
    expect(d.koerperPct + d.abwehrPct).toBe(100);
    expect(d.koerper).toEqual([
      { attribut: "health", gewichtPct: 50 },
      { attribut: "power", gewichtPct: 35 },
      { attribut: "torment", gewichtPct: 15 },
    ]);
  });

  it("5 und 6 je Seite: hinten, nur frei schiessen; keine Torwart- und keine Mitschiess-Zeile", () => {
    for (const k of [5, 6]) {
      const t = hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, k)!.zeilen.map((z) => z.text).join(" | ");
      expect(t).toMatch(/schießt nur frei/);
      expect(t).not.toMatch(/Kein Torwart|schießt mit/);
    }
  });

  it("3 und 4 je Seite: rueckt auf und schiesst mit; keine Nur-frei-Zeile", () => {
    for (const k of [3, 4]) {
      const z = hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, k)!.zeilen;
      const t = z.map((x) => x.text).join(" | ");
      expect(t).toMatch(new RegExp(`Bei ${k} je Seite rückt er im Angriff auf`));
      expect(t).not.toMatch(/nur frei|Kein Torwart/);
      expect(z.every((x) => x.art === "bringt")).toBe(true);
    }
  });

  it("2 je Seite: kein Torwart mit xgvLeer-fachen verhinderten Toren, schiesst mit", () => {
    const t = hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, 2)!.zeilen.map((z) => z.text).join(" | ");
    expect(t).toMatch(/Kein Torwart: letzter Mann auf dem Eis, verhinderte Tore zählen 2,5-fach\./);
    expect(t).toMatch(/schießt mit/);
    expect(t).not.toMatch(/nur frei/);
  });
});
