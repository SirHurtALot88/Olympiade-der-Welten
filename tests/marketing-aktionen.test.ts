/**
 * MARKETING-AKTIONEN MIT FOLGEN (26.12., docs/regeln/marketing-aktionen.md): Bloecke, Wahl (gezeigt = gebucht, nur einmal), Anlaesse,
 * Werbetopf (je Liga Summe null), KI-Wahl (deterministisch), Gehaltsaufschlag nach dem Sondertrikot, Delegation und Hinweis.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import { forderungAufschlagEingabeFuer, wendeForderungAufschlagAn } from "@/lib/contracts/forderung-aufschlag";
import { ereignisEintraege, ereignisMoralPunkte, ereignisKasseJeTeam } from "@/lib/ereignisse/buch";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { aktionsGesichter } from "@/lib/marketing/marketing-aktionen-gesichter";
import { marketingAktionenNachSpieltag, kiWaehltAktionen, rechneWerbetopfAb } from "@/lib/marketing/marketing-aktionen-takt";
import { aktionsLage, marketingAngebote, werbetopfJeLiga, waehleMarketingAktion } from "@/lib/marketing/marketing-aktionen";
import { blockEnde, blockVon, marketingGehaltsAufschlagFuer } from "@/lib/marketing/marketing-aktionen-buch";
import { buildMarketingAktionMeldungen } from "@/lib/marketing/marketing-aktionen-meldung";
import { stempleMarketingBeimAnlegen } from "@/lib/marketing/marketing-regel";
import { stempleMarketingAktionen, stempleMarketingAktionenNeuesSpiel } from "@/lib/resolve/marketing-aktionen";

const anlass = vi.hoisted(() => ({
  punkte: [] as Array<{ performanceId: string; teamId: string; playerId: string; disciplineId: string; matchdayId: string; points: number }>,
  derby: new Set<string>(),
}));
vi.mock("@/lib/foundation/season-points-ledger", async (original) => {
  const echt = await original<typeof import("@/lib/foundation/season-points-ledger")>();
  return { ...echt, buildSeasonPointsLedger: (...args: Parameters<typeof echt.buildSeasonPointsLedger>) => ({ ...echt.buildSeasonPointsLedger(...args), pointEntries: anlass.punkte }) };
});
vi.mock("@/lib/arena/arena-stand", async (original) => ({
  ...(await original<typeof import("@/lib/arena/arena-stand")>()),
  derbyIntensitaetZwischen: (_gs: unknown, a: string, b: string) => (anlass.derby.has(`${a}|${b}`) ? 3 : 0),
}));

function stand(): GameState {
  const gs = createFreshSeasonOneGameState(null, { seasonDisciplineRepeat: 2 });
  const used = new Set(gs.rosters.map((r) => r.playerId));
  const frei = gs.players.filter((p) => !used.has(p.id));
  let z = 0;
  const teams = gs.teams.slice(0, 6).map((t, i) => ({ ...t, cash: i === 1 ? 2 : 30 }));
  const rosters: GameState["rosters"] = [];
  for (const team of teams) {
    for (let i = 0; i < 8; i += 1) {
      const p = frei[(z++ * 41) % frei.length]!;
      rosters.push({ id: `ma-${team.teamId}-${i}`, teamId: team.teamId, playerId: p.id, contractLength: 2, salary: 8, upkeep: 8, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id });
    }
  }
  const basis: GameState = {
    ...gs,
    teams,
    rosters,
    scenarioMeta: { ...gs.scenarioMeta, gameMode: "battle" } as GameState["scenarioMeta"],
    gamePhase: "season_active",
    seasonState: {
      ...gs.seasonState,
      // Erste drei Teams Liga 1, die anderen Liga 2; Team 0 fuehrt ein Mensch.
      leagueByTeamId: Object.fromEntries(teams.map((t, i) => [t.teamId, i < 3 ? "liga1" : "liga2"])) as never,
      teamControlSettings: Object.fromEntries(teams.map((t, i) => [t.teamId, { teamId: t.teamId, controlMode: i === 0 ? "manual" : "ai", ownerId: i === 0 ? "user_local" : null }])) as never,
    },
  };
  const gestempelt = stempleMarketingBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(basis));
  return stempleMarketingAktionenNeuesSpiel(stempleArenaBeimAnlegen(gestempelt));
}

const amTag = (gs: GameState, tag: number): GameState => ({ ...gs, matchdayState: { ...gs.matchdayState, matchdayId: gs.season.matchdayIds![tag - 1]! } });
const teamVon = (gs: GameState, i: number) => gs.teams[i]!.teamId;
const kasse = (gs: GameState, teamId: string) => gs.teams.find((t) => t.teamId === teamId)!.cash!;
const summeKasse = (gs: GameState, teamIds: string[]) => Math.round(teamIds.reduce((s, id) => s + kasse(gs, id) * 100, 0));

const waehle = (gs: GameState, teamId: string, aktion: string, playerId?: string) => {
  const r = waehleMarketingAktion(gs, { teamId, aktion, playerId });
  if (!r.ok) throw new Error(r.fehler);
  return r.gameState;
};

beforeEach(() => {
  anlass.punkte.length = 0;
  anlass.derby.clear();
  delete process.env.OLY_MARKETING_AKTIONEN;
});
afterEach(() => {
  delete process.env.OLY_MARKETING_AKTIONEN;
});

describe("Bloecke und Regel", () => {
  it("vier Spieltage je Block, der letzte endet mit der Saison", () => {
    expect([1, 4, 5, 8, 13, 16, 17, 20].map(blockVon)).toEqual([1, 1, 2, 2, 4, 4, 5, 5]);
    expect(blockEnde(4, 20)).toBe(16);
    expect(blockEnde(3, 10)).toBe(10);
  });

  it("vier feste Aktionen, Rueckweg und Notbremse schalten die Wahl ab", () => {
    const gs = stand();
    const a = teamVon(gs, 0);
    expect(marketingAngebote(gs, a).map((x) => x.id)).toEqual(["gesicht", "familientag", "sponsorenabend", "schulen"]);
    expect(aktionsLage(gs, a)).toMatchObject({ block: 1, bis: 4, offen: true });
    process.env.OLY_MARKETING_AKTIONEN = "alt-sofort";
    expect(aktionsLage(gs, a)).toBeNull();
    process.env.OLY_MARKETING_AKTIONEN = "alt";
    const alt = stempleMarketingAktionen({ ...gs, seasonState: { ...gs.seasonState, marketingAktionen: undefined } });
    expect(aktionsLage(alt, a)).toBeNull();
  });

  it("laufender Spielstand bleibt ohne Aktionen (nur neue Spiele)", () => {
    const gs = stand();
    const ohne = { ...gs, seasonState: { ...gs.seasonState, marketingAktionen: undefined } };
    expect(aktionsLage(stempleMarketingAktionen(ohne), teamVon(gs, 0))).toBeNull();
    expect(aktionsLage(ohne, teamVon(gs, 0))).toBeNull();
  });
});

describe("Wahl", () => {
  it("gezeigt = gebucht: Kasse, Moral, Buch und Kontoauszug-Summe; eine zweite Wahl im Block wird abgewiesen", () => {
    const gs = stand();
    const a = teamVon(gs, 0);
    const angebot = marketingAngebote(gs, a).find((x) => x.id === "sponsorenabend")!;
    const nach = waehle(gs, a, "sponsorenabend");
    // Liga 1: 1,6 C mal 1,75.
    expect(kasse(nach, a)).toBeCloseTo(kasse(gs, a) + 2.8, 2);
    const eintrag = ereignisEintraege(nach)[0]!;
    expect(eintrag).toMatchObject({ katalogNr: "MA-sponsorenabend", art: "bericht", nachtrag: true, platz: "nachtrag", pflicht: false, teamId: a });
    expect(eintrag.antwort!.wirkung).toEqual(angebot.folgen);
    const spieler = nach.rosters.find((r) => r.teamId === a)!.playerId;
    expect(ereignisMoralPunkte(nach, spieler)).toBe(-2);
    expect(ereignisKasseJeTeam(nach).get(a)).toBeCloseTo(2.8, 2);
    for (const aktion of ["sponsorenabend", "familientag"]) {
      const zweite = waehleMarketingAktion(nach, { teamId: a, aktion });
      expect(zweite.ok).toBe(false);
      expect(zweite.gameState).toBe(nach);
    }
    expect(aktionsLage(nach, a)).toMatchObject({ offen: false });
  });

  it("Kosten sind nie gesperrt, auch bei leerer Kasse; Liga 2 ohne Aufschlag", () => {
    const gs = stand();
    const d = teamVon(gs, 3);
    const leer = { ...gs, teams: gs.teams.map((t) => (t.teamId === d ? { ...t, cash: 0 } : t)) };
    expect(kasse(waehle(leer, d, "familientag"), d)).toBeCloseTo(-0.8, 2);
  });

  it("Gesicht: nur eigene Spieler; beim zweiten Mal halb, ab dem dritten Mal ein Viertel", () => {
    let gs = stand();
    const d = teamVon(gs, 3);
    const fremd = gs.rosters.find((r) => r.teamId !== d)!.playerId;
    expect(waehleMarketingAktion(gs, { teamId: d, aktion: "gesicht", playerId: fremd }).ok).toBe(false);
    const eigener = gs.rosters.find((r) => r.teamId === d)!.playerId;
    const geld: number[] = [];
    const fans: number[] = [];
    for (const tag of [1, 5, 9]) {
      gs = amTag(gs, tag);
      const wahl = marketingAngebote(gs, d)[0]!.spielerWahl!.find((w) => w.playerId === eigener)!;
      geld.push(-(wahl.folgen.find((f) => f.art === "kasse") as { betrag: number }).betrag);
      fans.push((wahl.folgen.find((f) => f.art === "fans") as { prozent: number }).prozent);
      gs = waehle(gs, d, "gesicht", eigener);
    }
    expect(geld[0]).toBeGreaterThanOrEqual(0.5);
    // Werbegeld kann sich zwischen den Abschnitten aendern (Moral); die Groessenordnung zaehlt.
    expect(geld[1]!).toBeCloseTo(geld[0]! / 2, 0);
    expect(geld[2]!).toBeCloseTo(geld[0]! / 4, 0);
    expect(fans[1]).toBeCloseTo(fans[0]! / 2, 1);
    expect(fans[2]).toBeCloseTo(fans[0]! / 4, 1);
  });
});

describe("Anlaesse", () => {
  it("Sondertrikot nur bei Sensation im vorigen oder laufenden Block", () => {
    const gs = amTag(stand(), 9);
    const a = teamVon(gs, 0);
    const spieler = gs.rosters.find((r) => r.teamId === a)!.playerId;
    const zeile = { id: "p1", erwartetePp: 1 };
    const mit = { ...gs, seasonState: { ...gs.seasonState, playerDisciplinePerformances: [zeile] as never } };
    anlass.punkte.push({ performanceId: "p1", teamId: a, playerId: spieler, disciplineId: "basketball", matchdayId: gs.season.matchdayIds![5]!, points: 4.6 });
    const angebot = marketingAngebote(mit, a).find((x) => x.id === "trikot")!;
    expect(angebot).toMatchObject({ nurJetzt: true, spielerId: spieler });
    expect(angebot.titel).toContain("Basketball");
    // Zwei Bloecke spaeter ist der Anlass vorbei; knapp unter der Schwelle gibt es keinen.
    expect(marketingAngebote(amTag(mit, 17), a).some((x) => x.id === "trikot")).toBe(false);
    anlass.punkte[0]!.points = 4.4;
    expect(marketingAngebote({ ...mit, seasonState: { ...mit.seasonState, playerDisciplinePerformances: [{ ...zeile }] as never } }, a).some((x) => x.id === "trikot")).toBe(false);
  });

  it("Derbyfest nur, wenn im Block noch ein Derby-Heimspiel ansteht", () => {
    const gs = stand();
    const a = teamVon(gs, 0);
    const b = teamVon(gs, 1);
    const spielplan = { ...gs, seasonState: { ...gs.seasonState, schedule: [{ matchdayId: gs.season.matchdayIds![2]!, homeTeamId: a, awayTeamId: b }] as never } };
    expect(marketingAngebote(spielplan, a).some((x) => x.id === "derbyfest")).toBe(false);
    anlass.derby.add(`${a}|${b}`);
    const angebot = marketingAngebote(spielplan, a).find((x) => x.id === "derbyfest");
    // Nur wenn die Arena den Spieltag auch als Heimspiel fuehrt.
    expect(angebot?.titel ?? "").toContain("Derby");
    expect(marketingAngebote(amTag(spielplan, 4), a).some((x) => x.id === "derbyfest")).toBe(false);
  });
});

describe("Gesicht und Gehalt", () => {
  it("jede Wahl hat einen Preis: 5 % mehr Gehaltsforderung beim eigenen Klub", () => {
    const gs = stand();
    const a = teamVon(gs, 0);
    const spieler = gs.rosters.find((r) => r.teamId === a)!.playerId;
    const angebot = marketingAngebote(gs, a).find((x) => x.id === "gesicht")!;
    expect(angebot.spielerWahl!.every((w) => w.preisZusatz.includes("5 % mehr Gehalt"))).toBe(true);
    const nach = waehle(gs, a, "gesicht", spieler);
    expect(ereignisEintraege(nach)[0]!.text![1]).toContain("5 % mehr Gehalt");
    expect(marketingGehaltsAufschlagFuer(nach, a, spieler)).toBe(0.05);
    expect(marketingGehaltsAufschlagFuer(nach, teamVon(gs, 1), spieler)).toBe(0);
  });
});

describe("Werbetopf-Anzeige", () => {
  it("Stand jetzt ist genau das, was der Ausgleich bucht", () => {
    const gs = stand();
    const a = teamVon(gs, 0);
    const nach = waehle(gs, a, "sponsorenabend");
    const liga = werbetopfJeLiga(nach, 1).find((l) => l.teamIds.includes(a))!;
    const erwartet = liga.centJeKlub[liga.teamIds.indexOf(a)]! / 100;
    const fertig = rechneWerbetopfAb(nach, { block: 1 });
    expect(kasse(fertig, a)).toBeCloseTo(kasse(nach, a) - erwartet, 2);
  });
});

describe("Sondertrikot und Gehalt", () => {
  it("10 % mehr beim naechsten Vertrag mit dem Klub, auch im Saisonwechsel danach, auch ohne Forderungs-Stempel", () => {
    const gs = amTag(stand(), 9);
    const a = teamVon(gs, 0);
    const player = gs.players.find((p) => p.id === gs.rosters.find((r) => r.teamId === a)!.playerId)!;
    const mit = { ...gs, seasonState: { ...gs.seasonState, playerDisciplinePerformances: [{ id: "p1", erwartetePp: 0.5 }] as never } };
    anlass.punkte.push({ performanceId: "p1", teamId: a, playerId: player.id, disciplineId: "basketball", matchdayId: gs.season.matchdayIds![5]!, points: 4.6 });
    const nach = waehle(mit, a, "trikot");
    expect(marketingGehaltsAufschlagFuer(nach, a, player.id)).toBe(0.1);
    expect(marketingGehaltsAufschlagFuer(nach, teamVon(gs, 1), player.id)).toBe(0);
    const eingabe = forderungAufschlagEingabeFuer(nach, player, { teamId: a, marketingTeamId: a })!;
    const erg = wendeForderungAufschlagAn(10, eingabe);
    expect(erg.forderung).toBeCloseTo(10 * wendeForderungAufschlagAn(1, { ...eingabe, marketing: 0 }).faktor * 1.1, 6);
    expect(erg.zeilen.at(-1)).toMatchObject({ key: "marketing", label: "Bekannter Name", pct: 0.1 });
    // Kauf-Forderung (ohne Verlaengerung) bleibt unberuehrt.
    expect(forderungAufschlagEingabeFuer(nach, player, { teamId: a })?.marketing).toBeUndefined();
    const neueSaison = { ...nach, season: { ...nach.season, id: "season-2" }, seasonState: { ...nach.seasonState, seasonId: "season-2", matchdayResults: [] } };
    expect(marketingGehaltsAufschlagFuer(neueSaison, a, player.id)).toBe(0.1);
    const gestartet = { ...neueSaison, seasonState: { ...neueSaison.seasonState, matchdayResults: [{ seasonId: "season-2" }] as never } };
    expect(marketingGehaltsAufschlagFuer(gestartet, a, player.id)).toBe(0);
  });
});

describe("KI, Delegation, Hinweis", () => {
  it("KI-Klubs waehlen deterministisch je einmal, der Mensch nicht; knappe Kasse waehlt Geld", () => {
    const gs = stand();
    const eins = kiWaehltAktionen(gs, { saveId: "s", spieltag: 1, auchDelegierte: true });
    const zwei = kiWaehltAktionen(gs, { saveId: "s", spieltag: 1, auchDelegierte: true });
    expect(ereignisEintraege(eins)).toEqual(ereignisEintraege(zwei));
    expect(ereignisEintraege(eins).map((e) => e.teamId)).toEqual(gs.teams.slice(1).map((t) => t.teamId));
    expect(kiWaehltAktionen(eins, { saveId: "s", spieltag: 1, auchDelegierte: true })).toBe(eins);
    const knapp = ereignisEintraege(eins).find((e) => e.teamId === teamVon(gs, 1))!;
    expect((knapp.antwort!.wirkung.find((f) => f.art === "kasse") as { betrag: number }).betrag).toBeLessThan(0);
  });

  it("delegiert: die KI waehlt nie etwas, das Geld kostet; der Hinweis erscheint nur ohne Delegation und ohne Wahl", () => {
    const gs = stand();
    const a = teamVon(gs, 0);
    const hinweis = (s: GameState) => buildMarketingAktionMeldungen({ saveId: "s", gameState: s, teamId: a, controlMode: "manual", createdAt: "t" });
    expect(hinweis(gs)).toHaveLength(1);
    expect(hinweis(gs)[0]).toMatchObject({ targetView: "marketing", severity: "info", title: "Marketing: Wähle deine Aktion bis Spieltag 4" });
    expect(hinweis(waehle(gs, a, "schulen"))).toHaveLength(0);
    const delegiert = {
      ...gs,
      seasonState: { ...gs.seasonState, teamControlSettings: { ...gs.seasonState.teamControlSettings, [a]: { teamId: a, controlMode: "manual", ownerId: "user_local", delegation: { stufe: "voll_ki" } } } as never },
    };
    expect(hinweis(delegiert)).toHaveLength(0);
    for (const tag of [1, 5, 9, 13, 17]) {
      const nach = kiWaehltAktionen(amTag(delegiert, tag), { saveId: "s", spieltag: tag, auchDelegierte: true });
      const eigene = ereignisEintraege(nach).find((e) => e.teamId === a)!;
      expect(["sponsorenabend", "schulen"]).toContain(eigene.antwort!.optionId);
      for (const f of eigene.antwort!.wirkung) if (f.art === "kasse") expect(f.betrag).toBeLessThan(0);
    }
  });
});

describe("Werbetopf", () => {
  it("je Liga auf den Cent null, einmal gebucht, der Rest geht an den letzten Klub", () => {
    const gs = stand();
    const ligen = [gs.teams.slice(0, 3), gs.teams.slice(3)].map((l) => l.map((t) => t.teamId));
    let s = waehle(gs, teamVon(gs, 0), "sponsorenabend");
    s = kiWaehltAktionen(s, { saveId: "s", spieltag: 1, auchDelegierte: true });
    const vorher = ligen.map((ids) => summeKasse(gs, ids));
    const nach = marketingAktionenNachSpieltag(amTag(s, 5), { saveId: "s", gewertet: 4, naechster: 5 });
    const topf = ereignisEintraege(nach).filter((e) => e.katalogNr === "MA-topf");
    expect(topf.length).toBeGreaterThan(0);
    for (const ids of ligen) {
      const block1 = ereignisEintraege(nach).filter((e) => ids.includes(e.teamId) && /:ma(-topf)?:1:/.test(e.id));
      const cent = block1.reduce((x, e) => x + e.antwort!.wirkung.reduce((y, f) => y + (f.art === "kasse" ? Math.round(f.betrag * 100) : 0), 0), 0);
      expect(cent).toBe(0);
    }
    // Die Kassen der Liga stehen nach Aktionen und Ausgleich wie vorher (Block 2 bringt neue Aktionen, die erst an Spieltag 8 ausgeglichen werden).
    const ohneBlock2 = ligen.map((ids) =>
      summeKasse(nach, ids) + ereignisEintraege(nach).filter((e) => ids.includes(e.teamId) && e.id.includes(":ma:2:")).reduce((x, e) => x + e.antwort!.wirkung.reduce((y, f) => y + (f.art === "kasse" ? Math.round(f.betrag * 100) : 0), 0), 0),
    );
    expect(ohneBlock2).toEqual(vorher);
    // Block 2: die KI hat schon gewaehlt, der Mensch noch nicht.
    expect(ereignisEintraege(nach).filter((e) => e.id.includes(":ma:2:"))).toHaveLength(5);
    expect(rechneWerbetopfAb(nach, { block: 1 })).toBe(nach);
  });

  it("gleicht auch aus, wenn die Regel inzwischen abgeschaltet ist; Saisonende schliesst den letzten Block", () => {
    const gs = amTag(stand(), 20);
    const a = teamVon(gs, 0);
    const s = waehle(gs, a, "sponsorenabend");
    process.env.OLY_MARKETING_AKTIONEN = "alt-sofort";
    const nach = marketingAktionenNachSpieltag({ ...s, gamePhase: "season_completed" }, { saveId: "s", gewertet: 20, naechster: null });
    const liga = gs.teams.slice(0, 3).map((t) => t.teamId);
    expect(summeKasse(nach, liga)).toBe(summeKasse(gs, liga));
    expect(kasse(nach, a)).toBeCloseTo(kasse(gs, a) + 2.8 - 0.93, 2);
    expect(kasse(nach, teamVon(gs, 2))).toBeCloseTo(kasse(gs, teamVon(gs, 2)) - 0.94, 2);
  });
});

describe("Gesichter der Kader-Aktionen (nur Anzeige)", () => {
  it("je Aktion ein anderer eigener Spieler, im Block gleichbleibend", () => {
    const gs = stand();
    const a = teamVon(gs, 0);
    const kader = gs.rosters.filter((r) => r.teamId === a).map((r) => r.playerId);
    const eins = aktionsGesichter(gs, a, 1, [kader[0]!]);
    const ids = Object.values(eins).map((g) => g!.playerId);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    expect(ids.every((id) => kader.includes(id) && id !== kader[0])).toBe(true);
    expect(aktionsGesichter(amTag(gs, 3), a, 1, [kader[0]!])).toEqual(eins);
  });
});
