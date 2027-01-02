import { describe, expect, it } from "vitest";
import type { GameState, Player, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { baueAuslandFinanzen, baueAuslandTeamSeite, baueAuslandTransfers } from "@/lib/foundation/team-ausland-modell";
import { mitAuslandsChronik } from "@/lib/schatten/auslands-chronik";
import { bucheKonto } from "@/lib/schatten/kontobuch";
import { erzeugeSchattenWelt, zufall } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { schattenWertungNachSpieltag } from "@/lib/schatten/schatten-wertung-spielstand";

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
    teams: Array.from({ length: 40 }, (_, t) => ({ teamId: `T${t}`, name: `Team ${t}`, shortCode: `T${t}`, cash: 100 })),
    players,
    rosters,
    transferHistory: [],
    disciplines: DISZIPLINEN.map((id) => ({ id, name: id, category: "power" })),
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

const baue = (gs: GameState, klubId: string) => baueAuslandTeamSeite({ gameState: gs, klubId, meinTeamId: "T0", viewerOwnerId: "user_local" })!;

describe("Teamseite der Auslandsklubs", () => {
  const gs = mitTagen(2);
  const klub = gs.schattenWelt!.teams[0]!;

  it("füllt die Modelle der Teamseite aus der Auslandswelt, ohne den Spielstand zu ändern", () => {
    const vorher = JSON.stringify(gs);
    const seite = baue(gs, klub.id);
    expect(seite.modell.spielerZahl).toBe(klub.spieler.length);
    expect(seite.modell.kader).toHaveLength(klub.spieler.length);
    expect(seite.modell.ligaTeams).toBe(20);
    expect(seite.modell.platz).toBeGreaterThan(0);
    expect(seite.ergebnisse.filter((e) => e.gewertet)).toHaveLength(2);
    // Fremde Kasse nur als Bereich, nie der wahre Wert.
    expect(seite.modell.kasse.exakt).toBe(false);
    expect(seite.modell.kasse.wert).toBeNull();
    const geld = baueAuslandFinanzen(seite);
    expect(geld.saisons).toEqual([]);
    expect(geld.gehaelter).toHaveLength(klub.spieler.length);
    expect(JSON.stringify(gs)).toBe(vorher);
  });

  it("zeigt Wechsel mit unseren Teams aus Sicht des Klubs, mit der Ablöse als Betrag", () => {
    const basis = { seasonId: "season-1", seasonLabel: "S1", happenedAt: "2027-01-01T00:00:00Z", salary: 5, marketValue: 30, remainingContractLength: 2, matchdayId: "md-2" };
    const [a, b] = klub.spieler;
    const mitWechseln: GameState = {
      ...gs,
      transferHistory: [
        // Wir verkaufen an den Klub (ins Ausland steht `toTeamId` leer, der Käufer in `zielKlubId`).
        { ...basis, id: "t1", playerId: a!.p, transferType: "sell", fromTeamId: "T1", toTeamId: null, zielKlubId: klub.id, fee: 40, netCashImpact: 35 },
        // Wir kaufen beim Klub.
        { ...basis, id: "t2", playerId: b!.p, transferType: "buy", fromTeamId: klub.id, toTeamId: "T2", fee: 25, netCashImpact: -25 },
      ] as TransferHistoryEntry[],
    };
    const t = baueAuslandTransfers(baue(mitWechseln, klub.id));
    expect(t.transfers.find((x) => x.id === "t1")).toMatchObject({ zugang: true, betrag: -40 });
    expect(t.transfers.find((x) => x.id === "t2")).toMatchObject({ zugang: false, betrag: 25 });
    expect(t.saldoGesamt).toBe(-15);
  });

  it("schreibt Wechsel und Finanzen mit und zeigt sie, ohne an der Welt etwas zu ändern", () => {
    const welt = gs.schattenWelt!;
    const [von, an] = welt.teams;
    const vertrag = von!.spieler[0]!;
    const rechne = (): GameState => {
      bucheKonto(an!.id, "abloese_gezahlt", -12, { gegenpartei: von!.id, gruppe: `1:ende:${vertrag.p}` });
      bucheKonto(von!.id, "abloese_erhalten", 12, { gegenpartei: an!.id, gruppe: `1:ende:${vertrag.p}` });
      bucheKonto(von!.id, "einnahmen", 100);
      const teams = welt.teams.map((t) =>
        t.id === von!.id ? { ...t, spieler: t.spieler.slice(1) } : t.id === an!.id ? { ...t, spieler: [...t.spieler, vertrag] } : t,
      );
      return { ...gs, schattenWelt: { ...welt, letzterAbschluss: 1, teams } };
    };
    const ohne = rechne();
    const nach = mitAuslandsChronik(gs, "ende", rechne);
    expect({ ...nach.schattenWelt, chronik: undefined }).toEqual({ ...ohne.schattenWelt, chronik: undefined });
    expect(nach.schattenWelt!.chronik!.wechsel).toEqual([[1, 1, vertrag.p, 0, 1, 12, expect.any(Number)]]);

    const seite = baue(nach, von!.id);
    const finanzen = baueAuslandFinanzen(seite);
    expect(finanzen.saisons).toMatchObject([{ saison: 1, einnahmen: 100, abloeseEin: 12, abloeseAus: 0 }]);
    expect(finanzen.saisons[0]!.gehaelter).toBeGreaterThan(0);
    expect(baueAuslandTransfers(seite).transfers).toMatchObject([{ zugang: false, betrag: 12, gegenueberId: an!.id }]);
  });

  it("gibt es nicht ohne Auslandswelt oder für unbekannte Kennungen", () => {
    expect(baueAuslandTeamSeite({ gameState: spielstand({ welt: false }), klubId: klub.id, meinTeamId: "T0", viewerOwnerId: null })).toBeNull();
    expect(baueAuslandTeamSeite({ gameState: gs, klubId: "T1", meinTeamId: "T0", viewerOwnerId: null })).toBeNull();
  });
});
