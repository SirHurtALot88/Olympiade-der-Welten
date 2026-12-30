import path from "node:path";

import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { buildArenaAufstellungBeide } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { baueVorstellungsTafel } from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { duellReihenfolge } from "@/lib/lineups/duell-paarung";
import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

/**
 * BESTER GEGEN BESTEN (29.12., Chris: „nicht die Besten gegeneinander antreten, sondern die Slots“). Ein Spielstand, in dem
 * die Aufstellung die Staerken absichtlich verdreht: Vorschau (Vorstellungs-Tafel) und Feld (Motor) muessen dieselben Paare
 * zeigen, naemlich Rang i gegen Rang i. Mit Stempel "alt" bleibt es bei Slot i gegen Slot i.
 */
const MD = "md-1";
const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const DISZIPLINEN = ["fechten", "tennis", "speed-schach", "basketball", "hockey"] as const;
/** Staerke je Slot: A-Team Slot 1..4, B-Team anders verdreht. */
const HEIM = [30, 80, 45, 65];
const GAST = [70, 35, 85, 50];

function spielstand(disziplin: string, mitRegel: boolean): GameState {
  const teams = { "A-A": HEIM, "B-B": GAST };
  const players = Object.entries(teams).flatMap(([t, werte]) =>
    werte.map((w, i) => ({
      id: `p-${t}-${i}`,
      name: `${t[0]}${i + 1}`,
      className: "Berserker",
      race: "Human",
      traitsPositive: [],
      traitsNegative: [],
      subclasses: [],
      disciplineRatings: Object.fromEntries([...DISZIPLINEN, "tdm", "spurt"].map((d) => [d, w])),
      attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, 50])),
      fatigue: 0,
    })),
  );
  const stempel = { seasonId: "s1", wechsel: [{ ab: null, format: mitRegel ? "neu" : "alt" }], ursprung: "neu" };
  return {
    teams: Object.keys(teams).map((id) => ({ teamId: id, name: `Team ${id}`, shortCode: id })),
    players,
    rosters: players.map((p) => ({ id: `r-${p.id}`, teamId: p.id.slice(2, 5), playerId: p.id })),
    disciplines: [],
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: [MD], currentMatchday: 1 },
    matchdayState: { matchdayId: MD },
    seasonState: {
      seasonId: "s1",
      standings: {},
      duellPaarung: stempel,
      formatVarianten: { seasonId: "s1", ziehung: { [MD]: { basketball: "dreier", hockey: "shootout" } } },
      lineupDrafts: Object.keys(teams).map((t) => ({
        lineupId: `l-${t}`,
        saveId: "save",
        seasonId: "s1",
        matchdayId: MD,
        teamId: t,
        status: "locked",
        entries: [0, 1, 2, 3].map((i) => ({ disciplineId: disziplin, disciplineSide: "d1", slotIndex: i, playerId: `p-${t}-${i}`, activePlayerId: `r-p-${t}-${i}` })),
      })),
    },
  } as unknown as GameState;
}

async function paareImFeld(gs: GameState, disziplin: string): Promise<string[]> {
  const seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"), {
    kader: {
      heim: buildArenaTeam(gs, "A-A"),
      gast: buildArenaTeam(gs, "B-B"),
      aufstellung: buildArenaAufstellungBeide(gs, "A-A", "B-B", MD),
      formatByDisciplineId: { basketballFormat: "dreier", hockeyModus: "shootout" },
    },
  });
  try {
    return (await seite.evaluate((d: string) => {
      const A = (window as unknown as { __arena: Record<string, (d: string, s?: number) => unknown> }).__arena;
      if (d === "basketball" || d === "hockey") {
        A.setDisc!(d); // baut die Buehne und laesst sie stehen (spieleFeldspiel raeumt sie wieder ab)
        if (d === "basketball") {
          const s = A.basketballDreierStand!(d) as { fenster: Array<{ durchgang: number; schuetzen: string[] }> };
          return s.fenster.filter((f) => f.durchgang === 0).map((f) => f.schuetzen.join(" "));
        }
        const s = A.hockeyShootoutStand!(d) as { fenster: Array<{ durchgang: number; seite: number; schuetze: string }> };
        const erste = s.fenster.filter((f) => f.durchgang === 0);
        const gast = erste.filter((f) => f.seite === 1);
        return erste.filter((f) => f.seite === 0).map((f, i) => `${f.schuetze} ${gast[i]!.schuetze}`);
      }
      const r = A.hudDuellProbe!(d, 7) as { leiste: Array<{ brett: number; a: string[]; b: string[] }> };
      // Tennis fasst die letzten zwei Bretter zum Doppel: beide Namen in einer Zeile.
      return r.leiste.flatMap((z) => z.a.map((a, i) => `${a} ${z.b[i]}`));
    }, disziplin)) as string[];
  } finally {
    seite.schliessen();
  }
}

function paareInDerVorschau(gs: GameState, disziplin: string): string[] {
  const t = baueVorstellungsTafel({ gameState: gs, teamIds: ["A-A", "B-B"], ownTeamId: "A-A", disciplineId: disziplin, matchdayId: MD, art: "duell" });
  return t.teams[0]!.zellen.flatMap((z, i) => (z && t.teams[1]!.zellen[i] ? [`${z.name} ${t.teams[1]!.zellen[i]!.name}`] : []));
}

const sortiert = (p: string[]) => [...p].sort();
/**
 * Tennis: Bretter 3 und 4 sind EIN Doppel; wer dort in der Liste wem gegenuebersteht, ist ohne Bedeutung.
 * `paare` in Brett-Reihenfolge (A-Spieler nach Rang bzw. Slot), `doppel` = die zwei A-Spieler im Doppel.
 */
const bretter = (d: string, paare: string[], doppel: readonly string[]) => {
  if (d !== "tennis") return sortiert(paare);
  const im = paare.filter((p) => doppel.includes(p.split(" ")[0]!));
  const seite = (i: number) => sortiert(im.map((p) => p.split(" ")[i]!)).join("+");
  return sortiert([...paare.filter((p) => !im.includes(p)), `${seite(0)} ${seite(1)}`]);
};

describe("Bester gegen Besten: Vorschau und Feld", () => {
  it("Paarungsfunktion: Staerke, dann Slot, dann Id", () => {
    expect(duellReihenfolge([{ id: "c", staerke: 50, slotIndex: 2 }, { id: "a", staerke: 70, slotIndex: 1 }, { id: "b", staerke: 50, slotIndex: 0 }, { id: "d", staerke: null, slotIndex: 3 }])).toEqual(["a", "b", "c", "d"]);
  });

  // Rang gegen Rang: A2(80)-B3(85), A4(65)-B1(70), A3(45)-B4(50), A1(30)-B2(35).
  const RANGPAARE = ["A2 B3", "A4 B1", "A3 B4", "A1 B2"];
  const SLOTPAARE = ["A1 B1", "A2 B2", "A3 B3", "A4 B4"];

  it.each(DISZIPLINEN)("%s: Feld und Vorschau zeigen Rang gegen Rang", async (d) => {
    const gs = spielstand(d, true);
    const feld = await paareImFeld(gs, d);
    const vorschau = paareInDerVorschau(gs, d);
    // Hockey: ein Torwart je Seite steht fuer sich, gepaart werden die Schuetzen.
    const schuetzen = d === "hockey" ? vorschau.slice(0, feld.length) : vorschau;
    const doppel = ["A3", "A1"];
    expect(bretter(d, feld, doppel)).toEqual(bretter(d, schuetzen, doppel));
    if (d !== "hockey") expect(bretter(d, feld, doppel)).toEqual(bretter(d, RANGPAARE, doppel));
  }, 120000);

  // Basketball-Dreier und Hockey-Shootout paarten bisher weder nach Slot noch nach Disziplinstaerke, sondern in der
  // Reihenfolge des Kaders; mit "alt" bleibt das so, geprueft wird hier nur die Slot-Paarung der drei Duell-Disziplinen.
  it.each(["fechten", "tennis", "speed-schach"] as const)("%s: mit Stempel alt bleibt Slot gegen Slot", async (d) => {
    const gs = spielstand(d, false);
    const doppel = ["A3", "A4"];
    expect(bretter(d, await paareImFeld(gs, d), doppel)).toEqual(bretter(d, SLOTPAARE, doppel));
    expect(bretter(d, paareInDerVorschau(gs, d), doppel)).toEqual(bretter(d, SLOTPAARE, doppel));
  }, 120000);
});
