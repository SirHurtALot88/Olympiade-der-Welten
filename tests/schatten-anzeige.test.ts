import { describe, expect, it } from "vitest";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { erzeugeSchattenWelt, zufall } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { schattenTabelle, schattenWertungNachSpieltag } from "@/lib/schatten/schatten-wertung-spielstand";
import { weltDisziplinen, weltGewertetBis, weltKontinente, weltSpieltag, weltSpielerListe, weltTabelle, weltWeg } from "@/lib/schatten/schatten-anzeige";

const DISZIPLINEN = ["spurt", "i-spy", "battlefield", "staffel", "time-trial", "tennis"];
const SLOTS = [2, 5, 3, 4, 6, 3];

/** Kleiner Spielstand: 40 eigene Teams mit je 12 Spielern, ein freier Pool, daraus die Welt; 3 Spieltage mit je zwei Disziplinen. */
function spielstand(opts: { stempel?: "alt" | "neu"; welt?: boolean } = {}): GameState {
  const r = zufall(11);
  const players: Player[] = [];
  const neu = (): string => {
    const id = `sp${players.length}`;
    const basis = 20 + 60 * r();
    players.push({
      id,
      name: id,
      marketValue: Math.round(basis * 10) / 10,
      rating: basis,
      disciplineRatings: Object.fromEntries(DISZIPLINEN.map((d) => [d, Math.max(5, Math.min(99, basis + (r() - 0.5) * 20))])),
    } as unknown as Player);
    return id;
  };
  const rosters = Array.from({ length: 40 }, (_, t) => Array.from({ length: 12 }, () => neu()).map((playerId) => ({ teamId: `T${t}`, playerId }))).flat();
  const pool = Array.from({ length: 2600 }, () => neu()).map((id) => ({ id, mw: players.find((p) => p.id === id)!.marketValue }));
  const matchdayIds = ["md-1", "md-2", "md-3"];
  const gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds },
    teams: Array.from({ length: 40 }, (_, t) => ({ teamId: `T${t}` })),
    players,
    rosters,
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      schattenWertung: { seasonId: "season-1", wechsel: [{ ab: null, format: opts.stempel ?? "neu" }] },
      disciplineSchedule: matchdayIds.map((matchdayId, i) => ({
        matchdayId,
        matchdayIndex: i + 1,
        discipline1: { disciplineId: DISZIPLINEN[i * 2]!, playerCount: SLOTS[i * 2]! },
        discipline2: { disciplineId: DISZIPLINEN[i * 2 + 1]!, playerCount: SLOTS[i * 2 + 1]! },
      })),
    },
    schattenWelt: opts.welt === false ? undefined : erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool, unserBestes6: 300, saison: 0, seed: "w", bremse: "neu" }),
  } as unknown as GameState;
  return gs;
}


function mitTagen(n: number): GameState {
  let gs = spielstand();
  for (let t = 1; t <= n; t++) gs = schattenWertungNachSpieltag(gs, gs.season.matchdayIds[t - 1]!);
  return gs;
}

describe("Auslandsligen anzeigen (nur Lesen, gezeigt = gebucht)", () => {
  it("ohne Auslandswelt gibt es keine Welt-Auswahl", () => {
    expect(weltKontinente(spielstand({ welt: false }))).toEqual([]);
  });

  it("vier Kontinente mit je zwei benannten Ligen", () => {
    const k = weltKontinente(spielstand());
    expect(k.map((x) => x.id)).toEqual(["AUR", "SOL", "BRU", "VES"]);
    for (const x of k) expect(x.ligen.map((l) => l.stufe)).toEqual([1, 2]);
    expect(k[0]!.ligen[0]!.name).toBe("Kronenliga");
  });

  it("vor dem ersten Spieltag: alle 20 Klubs mit Nullen in der Reihenfolge des Rufs, gewertet=false", () => {
    const gs = spielstand();
    const t = weltTabelle(gs, "AUR", 1);
    expect(t.gewertet).toBe(false);
    expect(t.zeilen).toHaveLength(20);
    expect(t.zeilen.every((z) => z.punkte === 0 && z.spiele === 0)).toBe(true);
    expect(weltGewertetBis(gs)).toBe(0);
  });

  it("nach drei Spieltagen: Tabelle ist EXAKT die gebuchte Tabelle der Schnell-Wertung", () => {
    const gs = mitTagen(3);
    const t = weltTabelle(gs, "SOL", 2);
    expect(t.gewertet).toBe(true);
    expect(t.zeilen).toEqual(schattenTabelle(gs, "SOL", 2));
    expect(weltGewertetBis(gs)).toBe(3);
  });

  it("Spieltag: Paarungen aus dem Plan, Punkte je Paarung = Summe der Duell-Punkte, Siege zaehlen nach Plaetzen (5 oder 6 = 3 Punkte)", () => {
    const gs = mitTagen(3);
    const tag = weltSpieltag(gs, "AUR", 1, 2);
    expect(tag.gewertet).toBe(true);
    expect(tag.paarungen).toHaveLength(10);
    expect(tag.disziplinen).toEqual(weltDisziplinen(gs, 2));
    for (const p of tag.paarungen) {
      expect(p.duelle).toHaveLength(2);
      expect(p.punkteHeim).toBe(p.duelle.reduce((s, d) => s + d.punkteHeim, 0));
      for (const d of p.duelle) {
        const sieg = tag.disziplinen[d.disziplinNr]!.siegPunkte;
        if (d.gewinner === "heim") expect([d.punkteHeim, d.punkteGast]).toEqual([sieg, 0]);
        if (d.gewinner === "gast") expect([d.punkteHeim, d.punkteGast]).toEqual([0, sieg]);
        if (d.gewinner === "remis") expect([d.punkteHeim, d.punkteGast]).toEqual([1, 1]);
      }
    }
    // Alle Paarungen eines Spieltags nennen jeden Klub der Liga genau einmal.
    const ids = tag.paarungen.flatMap((p) => [p.heim.id, p.gast.id]);
    expect(new Set(ids).size).toBe(20);
  });

  it("offener Spieltag zeigt Paarungen ohne Ergebnis", () => {
    const gs = mitTagen(1);
    const tag = weltSpieltag(gs, "AUR", 1, 3);
    expect(tag.gewertet).toBe(false);
    expect(tag.paarungen.length).toBeGreaterThan(0);
    expect(tag.paarungen.every((p) => p.duelle.length === 0)).toBe(true);
  });

  it("Weg eines Klubs: Summe der Wegpunkte = Punkte der Tabelle", () => {
    const gs = mitTagen(3);
    const z = weltTabelle(gs, "BRU", 1).zeilen[0]!;
    const weg = weltWeg(gs, z.klubId).filter((w) => w.gewertet);
    expect(weg).toHaveLength(3);
    expect(weg.reduce((s, w) => s + w.punkte, 0)).toBe(z.punkte);
  });

  it("Bestenliste: absteigend nach PP, nur Spieler mit Einsatz, Liga-Filter greift, kein OVR im Ergebnis", () => {
    const gs = mitTagen(3);
    const liste = weltSpielerListe(gs, "AUR", 1, 30);
    expect(liste.length).toBeGreaterThan(0);
    for (let i = 1; i < liste.length; i++) expect(liste[i - 1]!.summe).toBeGreaterThanOrEqual(liste[i]!.summe);
    expect(liste.every((z) => z.einsaetze > 0 && z.kontinent === "AUR" && z.stufe === 1)).toBe(true);
    expect(Object.keys(liste[0]!)).not.toContain("ovr");
    const beide = weltSpielerListe(gs, "AUR", null, 500);
    expect(beide.some((z) => z.stufe === 2)).toBe(true);
  });
});
