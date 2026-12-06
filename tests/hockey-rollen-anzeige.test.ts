/**
 * HOCKEY-ROLLEN „bringt / kostet“ IN DER EINSATZLISTE (06.12., lib/lineups/hockey-rollen-anzeige.ts).
 *
 * Gezeigt = gebucht:
 *  1. Die Anzeige-Tafel gleicht der Rollen-Tabelle des Arena-Motors (`feldspielRollen().hockey`) Eintrag fuer Eintrag.
 *  2. Die Anzeige erscheint nur, wenn `hockeyFormatFuer` fuer diesen Spieltag "rollen" liefert, also dieselbe Regel, die den
 *     Kader-Umschlag und damit den Motor fuettert; unter "neu" (laufender Spielstand) und "alt" (Rueckweg) bleibt sie leer.
 *  3. Je Slot-Zahl 2 bis 6 liefert sie die Rolle, die der Motor dem Slot gibt (Torwart nur ab 3, Zwei-gegen-Zwei-Zeile nur bei 2).
 */
import path from "node:path";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { HOCKEY_ROLLEN_TAFEL, hockeyRollenAnzeigeFuer } from "@/lib/lineups/hockey-rollen-anzeige";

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

describe("Hockey-Rollen-Anzeige gegen den Motor", () => {
  it("die Tafel gleicht FELDSPIEL_ROLLEN.hockey des Motors", async () => {
    const kontext = baueMotorKontext();
    const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
    const arena = kontext.fenster.__arena as { feldspielRollen: () => Record<string, Record<string, Record<string, string>>> };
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
});

describe("Hockey-Rollen-Anzeige: gezeigt = gebucht", () => {
  it("Regel 'rollen' (neues Spiel): Anzeige da", () => {
    expect(hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, 6)?.fokus).toBe("abwehr");
  });
  it("Regel 'neu' (laufender Spielstand ohne Stempel): keine Anzeige", () => {
    expect(hockeyRollenAnzeigeFuer(spielstand(["md-1"]), "md-2", 1, 6)).toBeNull();
  });
  it("Rueckweg OLY_HOCKEY_ROLLEN=alt fuer neue Saison und OLY_HOCKEY_TORWART=alt: keine Anzeige", () => {
    process.env.OLY_HOCKEY_ROLLEN = "alt";
    expect(hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, 6)).toBeNull();
    delete process.env.OLY_HOCKEY_ROLLEN;
    process.env.OLY_HOCKEY_TORWART = "alt";
    expect(hockeyRollenAnzeigeFuer(spielstand([]), "md-1", 1, 6)).toBeNull();
  });
  it("kein Spielstand: keine Anzeige, kein Absturz", () => {
    expect(() => hockeyRollenAnzeigeFuer(null, null, 0, 6)).not.toThrow();
  });
});

describe("Hockey-Rollen-Anzeige: Rolle je Slot-Zahl wie im Motor", () => {
  it("6 je Seite: Scorer, Defensive, Torwart, Playmaker, Transition, Scorer", () => {
    const f = Array.from({ length: 6 }, (_, i) => hockeyRollenAnzeigeFuer(spielstand([]), "md-1", i, 6)?.marke);
    expect(f).toEqual(["O", "D", "T", "P", "P", "O"]);
  });
  it("2 je Seite: kein Torwart, Zwei-gegen-Zwei-Zeile; ab 3 Torwart, keine Zeile", () => {
    const zwei = [0, 1].map((i) => hockeyRollenAnzeigeFuer(spielstand([]), "md-1", i, 2));
    expect(zwei.map((a) => a?.fokus)).toEqual(["abschluss", "abwehr"]);
    expect(zwei.every((a) => a?.zweiGegenZwei)).toBe(true);
    for (const k of [3, 4, 5, 6]) {
      const marken = Array.from({ length: k }, (_, i) => hockeyRollenAnzeigeFuer(spielstand([]), "md-1", i, k));
      expect(marken.filter((a) => a?.marke === "T")).toHaveLength(1);
      expect(marken.every((a) => a && a.zweiGegenZwei === null)).toBe(true);
    }
  });
});
