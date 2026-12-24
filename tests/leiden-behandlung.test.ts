/**
 * BEHANDLUNG DER LEIDEN (24.12., Stempel `leidenBehandlung`): Wahl, Preis, Kasse, Buchung mit den Spieltagsfinanzen, Spezialtrakt, KI und Verweigerung.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState, Player, PlayerLeidenRecord, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { istEinsetzbar } from "@/lib/fatigue/fatigue-injury-service";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { behandlungsAngebot, setzeLeidenBehandlung } from "@/lib/leiden/leiden-angebot";
import { buildLeidenMeldungen } from "@/lib/leiden/leiden-meldungen";
import { bucheLeidenNachSpieltag } from "@/lib/leiden/leiden-spieltag";
import { verweigerungsFall } from "@/lib/leiden/leiden-verweigerung";

const ENV = ["OLY_SPIELER_LEIDEN", "NEXT_PUBLIC_OLY_SPIELER_LEIDEN", "OLY_LEIDEN_BEHANDLUNG", "NEXT_PUBLIC_OLY_LEIDEN_BEHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of ENV) {
    gemerkt[k] = process.env[k];
    delete process.env[k];
  }
});
afterEach(() => {
  for (const k of ENV) {
    if (gemerkt[k] === undefined) delete process.env[k];
    else process.env[k] = gemerkt[k];
  }
});

const BOGEN = { health: 60, stamina: 60, will: 60, determination: 60, dexterity: 60, awareness: 60, speed: 60, power: 60, intelligence: 60, charisma: 60, spirit: 60, torment: 40 };
const KADER = 16;
const SPIELTAGE = 20;
const GEHALT = 4;

const leiden = (teil: Partial<PlayerLeidenRecord> = {}): PlayerLeidenRecord => ({
  id: "grobmotorik",
  stufe: 2,
  start: 2,
  seit: { seasonId: "season-1", matchdayId: "md-1" },
  ausloeser: "Folge von „Kreuzbandriss“.",
  dauer: 12,
  rest: 12,
  ...teil,
});

type Gebaeude = { reha?: number; trakt?: [string, number] };

/** Zwei Teams: `M` führt ein Mensch, `K` die KI. */
function liga(opts: { kasse?: number; gebaeude?: Gebaeude; kranke?: Record<string, PlayerLeidenRecord[]> } = {}): GameState {
  const teams: Team[] = [];
  const players: Player[] = [];
  const rosters: RosterEntry[] = [];
  const facilities: Record<string, unknown> = {};
  const { reha = 2, trakt } = opts.gebaeude ?? {};
  for (const teamId of ["M", "K"]) {
    teams.push({ teamId, shortCode: teamId, name: teamId, cash: opts.kasse ?? 50 } as unknown as Team);
    facilities[teamId] = {
      teamId,
      facilities: {
        recovery_center: { level: reha, enabled: reha > 0, conditionPct: 100 },
        ...(trakt ? { specialist_wing: { level: trakt[1], enabled: true, conditionPct: 100, activeVariant: trakt[0] } } : {}),
      },
    };
    for (let i = 0; i < KADER; i += 1) {
      const id = `${teamId}-${i}`;
      players.push({
        id,
        name: id,
        rating: 60,
        marketValue: 20,
        className: "Hero",
        traitsPositive: [],
        traitsNegative: [],
        coreStats: { pow: 60, spe: 60, men: 60, soc: 60 },
        disciplineRatings: {},
        fatigue: 0,
        form: 50,
        potential: 50,
        attributeSheetStats: { ...BOGEN },
        ...(opts.kranke?.[id] ? { leiden: opts.kranke[id] } : {}),
      } as unknown as Player);
      rosters.push({ id: `r-${id}`, teamId, playerId: id, joinedSeasonId: "season-1", salary: GEHALT, contractLength: 2 } as unknown as RosterEntry);
    }
  }
  const neu = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 1, matchdayIds: Array.from({ length: SPIELTAGE }, (_, i) => `md-${i + 1}`) },
    matchdayState: { matchdayId: "md-1" },
    disciplines: [],
    teams,
    players,
    rosters,
    playerMoraleState: [],
    transferHistory: [],
    logs: [],
    seasonState: {
      seasonId: "season-1",
      spielerLeiden: neu,
      leidenBehandlung: neu,
      finanzenJeSpieltag: { seasonId: "season-1", version: "v1" },
      teamFacilities: facilities,
      teamControlSettings: {
        M: { teamId: "M", controlMode: "manual", ownerId: "user_local" },
        K: { teamId: "K", controlMode: "ai", ownerId: "ai" },
      },
    },
  } as unknown as GameState;
}

const buche = (gs: GameState, md: string) => bucheLeidenNachSpieltag(gs, { saveId: "s", seasonId: "season-1", matchdayId: md });
const fall = (gs: GameState, id: string) => gs.players.find((p) => p.id === id)!.leiden![0]!;
const kosten = (gs: GameState, md: string, team: string) => gs.seasonState.leidenStand?.kosten?.[md]?.[team] ?? 0;

describe("Behandlung wählen", () => {
  it("ohne Wahl läuft beim Menschen nichts und kostet nichts", () => {
    const gs = buche(liga({ kranke: { "M-0": [leiden()] } }), "md-1");
    expect(kosten(gs, "md-1", "M")).toBe(0);
    expect(fall(gs, "M-0").rest).toBe(11);
  });

  it("zeigt vorher Preis und Dauer, bucht genau diesen Preis und heilt schneller", () => {
    const start = liga({ kranke: { "M-0": [leiden()] } });
    const p = start.players.find((x) => x.id === "M-0")!;
    const angebot = behandlungsAngebot(start, "M", p, p.leiden![0]!)!;
    // Reha 2: 14 % vom Tagesgehalt 4/20, Tempo 1,24.
    expect(angebot.preisJeSpieltag).toBeCloseTo((GEHALT / SPIELTAGE) * 0.14, 6);
    expect(angebot.spieltageOhne).toBeNull();
    expect(angebot.spieltageMit).toBe(10);
    expect(angebot.kostenGesamt).toBeCloseTo(angebot.preisJeSpieltag! * 10, 6);

    const an = setzeLeidenBehandlung(start, "M", "M-0", "grobmotorik", true);
    expect(an.ok).toBe(true);
    const gs = buche((an as { gameState: GameState }).gameState, "md-1");
    expect(fall(gs, "M-0").rest).toBeCloseTo(12 - 1.24, 2);
    expect(kosten(gs, "md-1", "M")).toBeCloseTo(angebot.preisJeSpieltag!, 4);

    // Die Spieltagsfinanzen buchen die Kosten; Kasse = Summe der Buchung (Rest wird vorgetragen, bis 0,1 voll sind).
    let stand = gs;
    for (let n = 1; n <= 6; n += 1) stand = bucheSpieltagFinanzen(n === 1 ? stand : buche(stand, `md-${n}`), `md-${n}`);
    const zeilen = stand.seasonState.spieltagFinanzen!.filter((z) => z.teamId === "M");
    const gebucht = -zeilen.reduce((s, z) => s + (z.leidenBehandlung ?? 0), 0);
    const geschuldet = Object.values(stand.seasonState.leidenStand!.kosten!).reduce((s, t) => s + (t.M ?? 0), 0);
    expect(gebucht).toBeGreaterThan(0);
    expect(Math.abs(gebucht - geschuldet)).toBeLessThanOrEqual(0.05 + 1e-9);
    expect(stand.teams.find((t) => t.teamId === "M")!.cash).toBeCloseTo(50 + zeilen.reduce((s, z) => s + z.cashDelta, 0), 6);
  });

  it("verweigert den Beginn ohne Gebäude und ohne Geld, und pausiert bei leerer Kasse", () => {
    expect(setzeLeidenBehandlung(liga({ gebaeude: { reha: 0 }, kranke: { "M-0": [leiden()] } }), "M", "M-0", "grobmotorik", true)).toEqual({ ok: false, grund: "kein_gebaeude" });
    // Kopf braucht den Psychologischen Dienst (Reha 3).
    expect(setzeLeidenBehandlung(liga({ kranke: { "M-0": [leiden({ id: "depression" })] } }), "M", "M-0", "depression", true)).toEqual({ ok: false, grund: "kein_gebaeude" });
    // Kadergehalt 64 C: ein Spieltagsgehalt (3,2 C) bleibt immer liegen.
    expect(setzeLeidenBehandlung(liga({ kasse: 3.2, kranke: { "M-0": [leiden()] } }), "M", "M-0", "grobmotorik", true)).toEqual({ ok: false, grund: "kasse" });

    const an = setzeLeidenBehandlung(liga({ kranke: { "M-0": [leiden()] } }), "M", "M-0", "grobmotorik", true) as { gameState: GameState };
    const pleite = { ...an.gameState, teams: an.gameState.teams.map((t) => ({ ...t, cash: 0 })) };
    const gs = buche(pleite, "md-1");
    expect(kosten(gs, "md-1", "M")).toBe(0);
    expect(fall(gs, "M-0").rest).toBe(11);
  });

  it("Spezialtrakt: eigener, günstigerer Platz für passende Leiden", () => {
    const gs = liga({ gebaeude: { reha: 2, trakt: ["agility_track", 4] }, kranke: { "M-0": [leiden()], "M-1": [leiden({ id: "kreislaufschwaeche" })] } });
    const p = gs.players.find((x) => x.id === "M-0")!;
    const angebot = behandlungsAngebot(gs, "M", p, p.leiden![0]!)!;
    expect(angebot.ort).toBe("Spezialtrakt (Parcours) Stufe 4");
    expect(angebot.preisJeSpieltag).toBeCloseTo((GEHALT / SPIELTAGE) * 0.095, 6);
    // Reha 2 hat nur einen Platz: mit dem Trakt passen beide Fälle.
    let an = (setzeLeidenBehandlung(gs, "M", "M-0", "grobmotorik", true) as { gameState: GameState }).gameState;
    const zweiter = setzeLeidenBehandlung(an, "M", "M-1", "kreislaufschwaeche", true);
    expect(zweiter.ok).toBe(true);
    an = (zweiter as { gameState: GameState }).gameState;
    const gebucht = buche(an, "md-1");
    expect(fall(gebucht, "M-0").rest).toBeCloseTo(12 - 1.48, 2);
    expect(kosten(gebucht, "md-1", "M")).toBeCloseTo((GEHALT / SPIELTAGE) * (0.095 + 0.14), 3);
  });

  it("die KI behandelt, wenn die Kasse reicht, und lässt es sonst", () => {
    const reich = buche(liga({ kranke: { "K-0": [leiden()] } }), "md-1");
    expect(fall(reich, "K-0").behandlung).toEqual({ teamId: "K", an: true, von: "ki" });
    expect(kosten(reich, "md-1", "K")).toBeGreaterThan(0);
    const arm = buche(liga({ kasse: 3.3, kranke: { "K-0": [leiden()] } }), "md-1");
    expect(fall(arm, "K-0").behandlung?.an).toBe(false);
    expect(kosten(arm, "md-1", "K")).toBe(0);
  });

  it("ohne Stempel läuft die Behandlung wie am 23.12.: von selbst und ohne Kosten", () => {
    const gs = liga({ kranke: { "M-0": [leiden()] } });
    delete (gs.seasonState as { leidenBehandlung?: unknown }).leidenBehandlung;
    const gebucht = buche(gs, "md-1");
    expect(fall(gebucht, "M-0").rest).toBeCloseTo(12 - 1.24, 2);
    expect(gebucht.seasonState.leidenStand?.kosten).toBeUndefined();
  });
});

describe("Verweigerung", () => {
  const schwer = leiden({ id: "depression", stufe: 3, start: 3, dauer: 200, rest: 200, ausloeser: "Dauerbank." });

  it("nur schwere Depression und Sucht, die Angststörung nur bei passendem Charakter", () => {
    const p = (l: PlayerLeidenRecord, traits: string[] = []) => ({ id: "x", leiden: [l], traitsPositive: [], traitsNegative: traits }) as unknown as Player;
    expect(verweigerungsFall(p(schwer))).not.toBeNull();
    expect(verweigerungsFall(p({ ...schwer, stufe: 2 }))).toBeNull();
    expect(verweigerungsFall(p({ ...schwer, id: "grobmotorik" }))).toBeNull();
    expect(verweigerungsFall(p({ ...schwer, id: "angststoerung" }))).toBeNull();
    expect(verweigerungsFall(p({ ...schwer, id: "angststoerung" }, ["Timid"]))).not.toBeNull();
  });

  it("kommt selten, mit Grund im Postfach, sperrt den nächsten Spieltag und nie zweimal hintereinander", () => {
    let gs = liga({ kranke: { "M-0": [schwer] } });
    let treffer = 0;
    let zuletzt = -2;
    for (let i = 1; i < SPIELTAGE; i += 1) {
      gs = buche(gs, `md-${i}`);
      const heute = (gs.seasonState.leidenStand?.verweigert ?? []).filter((v) => v.matchdayId === `md-${i + 1}`);
      if (!heute.length) continue;
      treffer += 1;
      expect(i - zuletzt).toBeGreaterThan(1);
      zuletzt = i;
      expect(istEinsetzbar(gs, "M-0", "M", `md-${i + 1}`)).toBe(false);
      const post = buildLeidenMeldungen({ saveId: "s", gameState: { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: `md-${i + 1}` } }, teamId: "M", createdAt: "x" }).find((m) => m.title.includes("nicht an"))!;
      expect(post.title).toBe(`M-0 tritt an Spieltag ${i + 1} nicht an`);
      expect(post.description).toContain("Die Depression ist zurzeit zu schwer");
      expect(post.status).toBe("open");
    }
    expect(treffer).toBeLessThan(SPIELTAGE / 4);
  });

  it("die Aufstellung bleibt lösbar: kein Ausfall bei knappem Kader", () => {
    let gs = liga({ kranke: { "M-0": [schwer] } });
    gs = { ...gs, rosters: gs.rosters.filter((r) => !(r.teamId === "M" && Number(r.playerId.split("-")[1]) >= 13)) };
    for (let i = 1; i < SPIELTAGE; i += 1) gs = buche(gs, `md-${i}`);
    expect(gs.seasonState.leidenStand?.verweigert ?? []).toEqual([]);
  });
});
