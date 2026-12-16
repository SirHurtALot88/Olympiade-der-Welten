/**
 * Fuehrung in der Kapitaenswahl (16.12., Chris: „Fuehrung koennte man mit einarbeiten in die Auswahl vom Team-Captain“).
 * Die Wahl (`kapitaensVorschlag`, Mensch-Vorschlag und KI) addiert mit Regel "neu" einen Zuschlag aus Fuehrung und Teamgeist; mit "alt"
 * rechnet sie wie bisher.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/rivalries/team-rivalries", async (orig) => ({
  ...(await orig<typeof import("@/lib/rivalries/team-rivalries")>()),
  getActiveTeamRivalTeamIds: () => new Set<string>(),
}));

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { kapitaensVorschlag } from "@/lib/morale/kapitaens-binde";
import { kapitaensFuehrungsZuschlag, persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { persoenlichkeitsRegelFuer } from "@/lib/resolve/persoenlichkeits-regel";

import { kapitaensStand } from "./kapitaens-hilfe";

afterEach(() => {
  delete process.env.OLY_PERSOENLICHKEIT;
});

function mitRegel(g: GameState, format: "alt" | "neu"): GameState {
  return { ...g, seasonState: { ...g.seasonState, persoenlichkeitsRegel: { seasonId: g.seasonState!.seasonId, wechsel: [{ ab: null, format }] } } } as unknown as GameState;
}

/**
 * Drei gleiche Spielerinnen im Kader von T-H1 (gleiche Attribute und Traits, also gleiche Wirkungsstufen); Zeta traegt zusaetzlich die
 * Unterklassen Lord und God (Fuehrung +8, vom Kapitaens-Profil nicht gelesen). Bei Gleichstand entscheidet der Name: alt waehlt Anna.
 */
function dreiGleiche(): GameState {
  const g = kapitaensStand();
  const vorlage = g.players.find((p) => p.id === "p-vision")!;
  const klon = (name: string, subclasses: string[]): Player =>
    ({ ...vorlage, id: `p-${name.toLowerCase()}`, name, subclasses, traitsPositive: ["Flexible"], traitsNegative: [] }) as Player;
  const neue = [klon("Anna", []), klon("Berta", []), klon("Zeta", ["Lord", "God"])];
  const fremde = g.players.filter((p) => !g.rosters.some((r) => r.teamId === "T-H1" && r.playerId === p.id));
  const rosters = [
    ...g.rosters.filter((r) => r.teamId !== "T-H1"),
    ...neue.map((p) => ({ id: `r-${p.id}`, teamId: "T-H1", playerId: p.id, contractLength: 2, salary: 1 })),
  ];
  return { ...g, players: [...fremde, ...neue], rosters } as unknown as GameState;
}

describe("Kapitaenswahl: Fuehrung zaehlt nur mit Regel neu", () => {
  it("Mit alt wird nichts addiert: bei Gleichstand der Wirkungen entscheidet der Name (Anna)", () => {
    const v = kapitaensVorschlag(mitRegel(dreiGleiche(), "alt"), "T-H1")!;
    expect(v.kapitaen.name).toBe("Anna");
  });

  it("Mit neu gewinnt, wer deutlich ueber der Mitte fuehrt, auch wenn die Wirkungsstufen gleich sind (Zeta)", () => {
    const g = dreiGleiche();
    const zeta = g.players.find((p) => p.name === "Zeta")!;
    const anna = g.players.find((p) => p.name === "Anna")!;
    expect(persoenlichkeitVon(zeta).werte.FUE).toBeGreaterThan(persoenlichkeitVon(anna).werte.FUE + 7);
    expect(kapitaensFuehrungsZuschlag(zeta)).toBeGreaterThan(kapitaensFuehrungsZuschlag(anna));
    expect(kapitaensVorschlag(mitRegel(g, "neu"), "T-H1")!.kapitaen.name).toBe("Zeta");
  });

  it("Rueckweg OLY_PERSOENLICHKEIT=alt: ein neu gestempeltes Spiel wird ab dem Spieltag ohne Stempel-Eintrag wieder alt", () => {
    process.env.OLY_PERSOENLICHKEIT = "alt";
    const g = dreiGleiche();
    expect(persoenlichkeitsRegelFuer(g)).toBe("alt");
    expect(kapitaensVorschlag(g, "T-H1")!.kapitaen.name).toBe("Anna");
  });
});
