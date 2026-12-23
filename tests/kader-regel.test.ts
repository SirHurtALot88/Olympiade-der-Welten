/**
 * KADER-REGEL (29.11., lib/resolve/kader-regel.ts, docs/design/kader-plus2-regel-29-11.md): Kadergroesse +2 und +40 C Startkasse als Spielregel
 * mit Stempel im Spielstand (Chris 29.11.: „+2 und +40 mio zum standard fuer alle teams“).
 *
 *  1. STEMPEL: neues Spiel ab Saison 1 "plus2", Manager-Spiel nie, Schalter `OLY_KADER_REGEL=alt`, Mess-Schalter, Notbremse `aus-sofort`;
 *     laufender Spielstand rechnet "alt" zu Ende und bekommt "plus2" zum Saisonwechsel (einmalig +40 C je Team).
 *  2. GRENZEN: Pflichtkader 10, Team-Opt + 2, Maximum 16, Liga-Draft 18 / 16 / 10 -- aus derselben Regel.
 *  3. STARTKASSE: +40 C nur auf der Kasse (nicht auf `team.budget`), ueber die Startbudget-Staffel.
 *  4. AUFFUELLEN bis Opt und harte Sperre rechnen mit derselben Zahl (`kaufRahmen.pflichtKader`).
 *  5. ANZEIGE LIEST DIESELBE ZAHL: `deriveRosterTargets` (Kader-, Team-, Transferseite), `pflichtKaderFuer` (Finanz-, Verkaufsseite).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import teamIdentitiesSource from "@/data/source/team-identities.json";
import type { GameState, TeamIdentity } from "@/lib/data/olyDataTypes";
import { baueLigaDraftStart } from "@/lib/draft/liga-draft-dienst";
import { kaderpflichtZuschlag, kaufRahmen, pflichtKaderFuer, pruefeKaufGegenRahmen, type KaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { deriveRosterTargets, getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { withNormalizedTeamIdentityOverrides } from "@/lib/foundation/team-identity-settings";
import { buildNewGameStateFromBaseline } from "@/lib/game/new-game-setup-service";
import {
  bucheKaderRegelZumSaisonwechsel,
  kaderFuelltBisOpt,
  kaderGrenzenFuer,
  kaderMinExtraFuer,
  kaderMinPlusFuer,
  kaderOptUntergrenze,
  MINDESTKADER,
  kaderPlusFuer,
  kaderRegelFuer,
  kaderRegelFuerNeueSaison,
  kaderRegelFuerNeuesSpiel,
  kaderStartkassePlusFuer,
  stempleKaderRegel,
  verschiebeIdentitaetsOpt,
} from "@/lib/resolve/kader-regel";
import { startbudgetStaffelFuerNeuesSpiel } from "@/lib/resolve/startbudget-staffel";

// Fast jeder Test legt neue Spiele an (lokal 2 bis 4 s, auf dem Prüfrechner 10 bis 13 s). Neben rechenschweren Nachbarn im selben Shard
// riss das die 20 s aus der Grundeinstellung (23.12., Lauf zu #3172).
vi.setConfig({ testTimeout: 120_000 });

// Die Quelle enthaelt seit dem Liga-Format 40 auch die acht neuen Teams; ein Spiel im bisherigen Format
// (32 Teams) traegt sie nicht. Verglichen wird deshalb nur, was im jeweiligen Spiel wirklich steht.
const QUELLE_ALLE = teamIdentitiesSource as TeamIdentity[];
const QUELLE = QUELLE_ALLE;
const imSpiel = (gs: GameState): TeamIdentity[] => QUELLE.filter((q) => gs.teamIdentities.some((x) => x.teamId === q.teamId));

function neuesSpiel(gameMode: "battle" | "manager" = "battle"): GameState {
  return buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode, sandbox: true }).gameState as GameState;
}

describe("Kader-Regel: Stempel", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("neues Battle-Spiel: Saison 1 mit plus2, Zusatzkasse im Startbudget, Identitaeten und Teams tragen die Verschiebung", () => {
    const gs = neuesSpiel();
    expect(gs.seasonState.kaderRegel).toEqual({ seasonId: "season-1", version: "plus2", startkasseGebucht: true, minExtra: 2 });
    expect(kaderRegelFuer(gs)).toBe("plus2");
    expect(kaderPlusFuer(gs)).toBe(2);
    expect(gs.teamIdentities.every((i) => i.kaderPlus === 2)).toBe(true);
    expect(gs.teams.every((t) => t.kaderPlus === 2)).toBe(true);
    for (const q of imSpiel(gs)) {
      const i = gs.teamIdentities.find((x) => x.teamId === q.teamId)!;
      expect(i.playerMin).toBe(Math.max(q.playerMin + 2, 12));
      expect(i.playerOpt).toBe(Math.max(q.playerOpt + 2, i.playerMin, 14));
    }
  });

  it("Startkasse +40 C nur auf der Kasse: team.budget unveraendert, Aufschlag der Staffel traegt die 40 C", () => {
    const gs = neuesSpiel();
    const staffel = gs.seasonState.startbudgetStaffel!;
    expect(staffel.kaderStartkasse).toBe(40);
    const alt = startbudgetStaffelFuerNeuesSpiel(gs.teams, 0);
    for (const team of gs.teams) {
      expect(staffel.aufschlag[team.teamId]).toBe((alt.aufschlag[team.teamId] ?? 0) + 40);
      expect(team.cash).toBeCloseTo(team.budget + staffel.aufschlag[team.teamId]!, 6);
    }
  });

  it("Manager-Spiel: keine Regel, keine Zusatzkasse, Grenzen wie vorher", () => {
    const gs = neuesSpiel("manager");
    expect(gs.seasonState.kaderRegel).toBeUndefined();
    expect(kaderPlusFuer(gs)).toBe(0);
    expect(gs.seasonState.startbudgetStaffel).not.toHaveProperty("kaderStartkasse");
    expect(gs.teamIdentities.some((i) => i.kaderPlus != null)).toBe(false);
  });

  it("Rueckweg OLY_KADER_REGEL=alt: neue Spiele ohne Verschiebung und ohne Zusatzkasse", () => {
    vi.stubEnv("OLY_KADER_REGEL", "alt");
    const gs = neuesSpiel();
    expect(gs.seasonState.kaderRegel?.version).toBe("alt");
    expect(kaderPlusFuer(gs)).toBe(0);
    expect(gs.seasonState.startbudgetStaffel).not.toHaveProperty("kaderStartkasse");
    for (const q of imSpiel(gs)) expect(gs.teamIdentities.find((x) => x.teamId === q.teamId)!.playerOpt).toBe(q.playerOpt);
  });

  it("Notbremse aus-sofort: ein gestempeltes plus2 rechnet sofort alt, auch ueber die Identitaeten", () => {
    const gs = neuesSpiel();
    vi.stubEnv("OLY_KADER_REGEL", "aus-sofort");
    expect(kaderRegelFuer(gs)).toBe("alt");
    expect(kaderPlusFuer(gs)).toBe(0);
    expect(kaderFuelltBisOpt(gs)).toBe(false);
    const normal = withNormalizedTeamIdentityOverrides(gs);
    expect(normal.teamIdentities.some((i) => i.kaderPlus != null)).toBe(false);
    expect(normal.teams.some((t) => t.kaderPlus != null)).toBe(false);
    for (const q of imSpiel(normal)) expect(normal.teamIdentities.find((x) => x.teamId === q.teamId)!.playerOpt).toBe(q.playerOpt);
  });

  it("Mess-Schalter OLY_MESS_KADER_PLUS geht durch dieselbe Funktion: 0 = alt, 2 = plus2, 4 = plus4 (Pflichtkader 12, Kasse 80 C)", () => {
    vi.stubEnv("OLY_MESS_KADER_PLUS", "0");
    expect(kaderRegelFuerNeuesSpiel("season-1").version).toBe("alt");
    vi.stubEnv("OLY_MESS_KADER_PLUS", "4");
    const gs = neuesSpiel();
    expect(kaderRegelFuer(gs)).toBe("plus4");
    expect(pflichtKaderFuer(gs)).toBe(12); // 8 + 4: die Verschiebung allein reicht für den Mindestkader
    expect(gs.seasonState.startbudgetStaffel?.kaderStartkasse).toBe(80);
    expect([0, 2, 4, -2].map(kaderStartkassePlusFuer)).toEqual([0, 40, 80, 0]);
  });

  it("laufender Spielstand: ohne Stempel alt (Lade-Migration), plus2 erst zum Saisonwechsel, dort einmalig +40 C je Team", () => {
    vi.stubEnv("OLY_KADER_REGEL", "alt");
    const alt = neuesSpiel();
    vi.unstubAllEnvs();
    // Spielstand von vor der Regel: kein Stempel.
    const ohneStempel: GameState = { ...alt, seasonState: { ...alt.seasonState, kaderRegel: undefined } };
    expect(kaderRegelFuer(ohneStempel)).toBe("alt");
    const geladen = stempleKaderRegel(ohneStempel);
    expect(geladen.seasonState.kaderRegel).toEqual({ seasonId: "season-1", version: "alt", startkasseGebucht: true });
    expect(stempleKaderRegel(geladen)).toBe(geladen);

    // Saisonwechsel: der neue Stempel traegt plus2, die Kasse ist noch offen.
    const neuerStempel = kaderRegelFuerNeueSaison(geladen, "season-2")!;
    expect(neuerStempel).toEqual({ seasonId: "season-2", version: "plus2", startkasseGebucht: false, minExtra: 2 });
    const naechste: GameState = {
      ...geladen,
      season: { ...geladen.season, id: "season-2" },
      seasonState: {
        ...geladen.seasonState,
        seasonId: "season-2",
        kaderRegel: neuerStempel,
        teamStrategyProfiles: { [geladen.teams[0]!.teamId]: { rosterMinTarget: 8, rosterOptTarget: 11 } as never },
      },
    };
    const gebucht = bucheKaderRegelZumSaisonwechsel(geladen, naechste);
    expect(gebucht.seasonState.kaderRegel?.startkasseGebucht).toBe(true);
    geladen.teams.forEach((t, i) => expect(gebucht.teams[i]!.cash).toBeCloseTo(t.cash + 40, 6));
    // Budget bleibt, gespeicherte Strategieziele ruecken um dieselben 2 Plaetze.
    geladen.teams.forEach((t, i) => expect(gebucht.teams[i]!.budget).toBe(t.budget));
    const profil = gebucht.seasonState.teamStrategyProfiles![geladen.teams[0]!.teamId]!;
    expect([profil.rosterMinTarget, profil.rosterOptTarget]).toEqual([10, 13]);
    // Einmalig: ist die Kasse gebucht und die Regel gleich geblieben, bucht ein weiterer Durchlauf nichts mehr.
    expect(bucheKaderRegelZumSaisonwechsel(gebucht, gebucht)).toBe(gebucht);
    // Auch mit der alten Vorsaison als Quelle (zweiter Durchlauf desselben Wechsels): keine zweite Verschiebung der Ziele.
    expect(bucheKaderRegelZumSaisonwechsel(geladen, gebucht)).toBe(gebucht);
    // Die neue Saison rechnet plus2, die Identitaeten folgen beim Normalisieren.
    expect(kaderPlusFuer(gebucht)).toBe(2);
    expect(withNormalizedTeamIdentityOverrides(gebucht).teamIdentities.every((i) => i.kaderPlus === 2)).toBe(true);
  });

  it("zweiter Saisonwechsel unter plus2: kein weiterer Zuschlag", () => {
    const gs = neuesSpiel();
    const stempel = kaderRegelFuerNeueSaison(gs, "season-2")!;
    expect(stempel).toEqual({ seasonId: "season-2", version: "plus2", startkasseGebucht: true, minExtra: 2 });
    const naechste: GameState = { ...gs, seasonState: { ...gs.seasonState, seasonId: "season-2", kaderRegel: stempel } };
    expect(bucheKaderRegelZumSaisonwechsel(gs, naechste).teams).toBe(naechste.teams);
  });

  it("Stempel einer anderen Saison zaehlt nicht; Manager-Spielstaende bekommen nie einen Stempel", () => {
    const gs = neuesSpiel();
    const fremd: GameState = { ...gs, seasonState: { ...gs.seasonState, seasonId: "season-5" } };
    expect(kaderRegelFuer(fremd)).toBe("alt");
    expect(kaderRegelFuerNeueSaison(neuesSpiel("manager"), "season-2")).toBeUndefined();
  });
});

describe("Kader-Regel: Grenzen 12 / Opt + 2 / 16", () => {
  it("Pflichtkader, Maximum, Liga-Draft aus der Regel; ohne Regel 8 / 14 / 16-14-8", () => {
    const plus2 = neuesSpiel();
    expect(kaderGrenzenFuer(plus2)).toMatchObject({ pflichtkader: 12, maximum: 16, ligaDraftRunden: 18, ligaDraftPicks: 16, ligaDraftMin: 12 });
    expect(kaderGrenzenFuer(neuesSpiel("manager"))).toMatchObject({ pflichtkader: 8, maximum: 14, ligaDraftRunden: 16, ligaDraftPicks: 14, ligaDraftMin: 8 });
    expect(pflichtKaderFuer(plus2)).toBe(12);
  });

  it("deriveRosterTargets / getTeamPlayerMax lesen die Verschiebung aus Team und Identitaet", () => {
    const gs = neuesSpiel();
    for (const team of gs.teams) {
      const identity = gs.teamIdentities.find((i) => i.teamId === team.teamId)!;
      const quelle = QUELLE.find((q) => q.teamId === team.teamId)!;
      const z = deriveRosterTargets(team, identity);
      expect(z.playerMin).toBe(12);
      expect(z.playerMax).toBe(16);
      // KI-Ziel 14 bis 16 (Spielerschnitt 14 bis 15).
      expect(z.playerOpt).toBe(Math.max(Math.min(16, quelle.playerOpt + 2), 14));
      expect(getTeamPlayerMax(team, identity)).toBe(16);
      // Team allein (Kader-Seite, Team-Profil) liest dieselbe Zahl.
      expect(deriveRosterTargets(team).playerMin).toBe(12);
      expect(getTeamPlayerMax(team)).toBe(16);
    }
    // Ohne Regel unveraendert 8 / 14.
    const alt = neuesSpiel("manager");
    const z = deriveRosterTargets(alt.teams[0], alt.teamIdentities[0]);
    expect([z.playerMin, z.playerMax]).toEqual([8, 14]);
  });

  it("verschiebeIdentitaetsOpt: ohne Verschiebung dieselbe Liste, mit Verschiebung Opt und Minimum + 2", () => {
    const zeilen = [{ playerOpt: 11, playerMin: 8 }];
    expect(verschiebeIdentitaetsOpt(zeilen, 0)).toBe(zeilen);
    expect(verschiebeIdentitaetsOpt(zeilen, 2)).toEqual([{ playerOpt: 13, playerMin: 10, kaderPlus: 2 }]);
  });

  // Zwei neue Spiele samt Liga-Draft: lokal ~11 s, auf einem belasteten CI-Shard 26 s (Grenze war 20 s).
  it("Liga-Draft legt Runden, Picks und Mindestkader aus der Regel in den Draft-Zustand", { timeout: 90_000 }, () => {
    const plus2 = neuesSpiel();
    const draft = baueLigaDraftStart({ gameState: plus2, saveId: "kader-regel-test", seed: "s", jetzt: "2026-11-29T00:00:00.000Z" });
    expect(draft.regeln).toEqual({ maxRunden: 18, maxPicksJeTeam: 16, minKader: 12 });
    const alt = neuesSpiel("manager");
    const draftAlt = baueLigaDraftStart({ gameState: alt, saveId: "kader-regel-test", seed: "s", jetzt: "2026-11-29T00:00:00.000Z" });
    expect(draftAlt.regeln).toEqual({ maxRunden: 16, maxPicksJeTeam: 14, minKader: 8 });
  });
});

describe("Kader-Regel: Auffuellen und harte Sperre rechnen mit derselben Zahl", () => {
  it("Auffuell-Regel nur mit der Regel; Plaetze bis Opt aus der Kasse UEBER der Notruecklage", () => {
    expect(kaderFuelltBisOpt(neuesSpiel())).toBe(true);
    expect(kaderFuelltBisOpt(neuesSpiel("manager"))).toBe(false);
    const basis = { kaderIst: 10, kaderMin: 10, kaderOpt: 13, platzAbloese: 25, platzGehalt: 8, cash: 100, notruecklage: 40 };
    expect(kaderpflichtZuschlag({ ...basis, bisOpt: false })).toEqual({ abloese: 0, gehalt: 0 });
    expect(kaderpflichtZuschlag({ ...basis, bisOpt: true })).toEqual({ abloese: 60, gehalt: 24 });
    expect(kaderpflichtZuschlag({ ...basis, cash: 35, bisOpt: true })).toEqual({ abloese: 0, gehalt: 24 });
    expect(kaderpflichtZuschlag({ ...basis, kaderIst: 13, bisOpt: true })).toEqual({ abloese: 0, gehalt: 0 });
  });

  it("kaufRahmen: Pflichtkader 10 -- dieselbe Zahl wie die Anzeige; Kaeufe darunter nie gesperrt, ab 10 gilt der Rahmen", () => {
    const gs = neuesSpiel();
    const teamId = gs.teams[0]!.teamId;
    expect(kaufRahmen(gs, teamId).pflichtKader).toBe(pflichtKaderFuer(gs));
    expect(pflichtKaderFuer(gs)).toBe(deriveRosterTargets(gs.teams[0], gs.teamIdentities[0]).playerMin);
    const rahmen = { ...kaufRahmen(gs, teamId), gedeckelt: true, pflichtKader: 10, abloeseFrei: 1, gehaltFrei: 1, grenzeFuer: () => ({ fee: 1, salary: 1 }) } as KaufRahmen;
    expect(pruefeKaufGegenRahmen(rahmen, teamId, { fee: 500, salary: 50, rosterBefore: 9 }).ok).toBe(true);
    expect(pruefeKaufGegenRahmen(rahmen, teamId, { fee: 500, salary: 50, rosterBefore: 10 }).ok).toBe(false);
  });
});

describe("Mindestkader 12 (Stempelfeld minExtra, Chris 22.12.: „ÜBERALL auf 12“)", () => {
  const battle = (minExtra?: number) =>
    ({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1" },
      seasonState: { seasonId: "season-1", kaderRegel: { seasonId: "season-1", version: "plus2", startkasseGebucht: true, ...(minExtra ? { minExtra } : {}) } },
    }) as never;

  it("neues Spiel stempelt minExtra 2: Pflichtkader und Draft-Minimum 12, Maximum und Opt-Verschiebung unverändert", () => {
    const stempel = kaderRegelFuerNeuesSpiel("season-1", "plus2");
    expect(stempel.minExtra).toBe(2);
    const g = battle(stempel.minExtra);
    expect(kaderMinExtraFuer(g)).toBe(2);
    expect(kaderGrenzenFuer(g).pflichtkader).toBe(MINDESTKADER);
    expect(kaderGrenzenFuer(g).ligaDraftMin).toBe(12);
    expect(kaderGrenzenFuer(g).maximum).toBe(16);
    expect(kaderPlusFuer(g)).toBe(2);
    expect(kaderMinPlusFuer(g)).toBe(4);
  });

  it("alter Stempel ohne Feld und Version alt: in der laufenden Saison kein Zusatz", () => {
    expect(kaderMinExtraFuer(battle())).toBe(0);
    expect(kaderGrenzenFuer(battle()).pflichtkader).toBe(10);
    expect(kaderRegelFuerNeuesSpiel("season-1", "alt").minExtra).toBeUndefined();
  });

  it("Rückweg OLY_KADER_MIN=alt: neues Spiel ohne Zusatz; aus-sofort rechnet sofort ohne", () => {
    const vorher = process.env.OLY_KADER_MIN;
    try {
      process.env.OLY_KADER_MIN = "alt";
      expect(kaderRegelFuerNeuesSpiel("season-1", "plus2").minExtra).toBeUndefined();
      process.env.OLY_KADER_MIN = "aus-sofort";
      expect(kaderMinExtraFuer(battle(2))).toBe(0);
    } finally {
      if (vorher === undefined) delete process.env.OLY_KADER_MIN;
      else process.env.OLY_KADER_MIN = vorher;
    }
  });

  it("Saisonwechsel: auch laufende Spiele (Minimum 10 oder 11) bekommen die 12", () => {
    expect(kaderRegelFuerNeueSaison(battle(1), "season-2", "plus2")?.minExtra).toBe(2);
    expect(kaderRegelFuerNeueSaison(battle(), "season-2", "plus2")?.minExtra).toBe(2);
  });

  it("Identitäten: Team-Minimum wandert mit, Opt nie unter 14", () => {
    const zeilen = verschiebeIdentitaetsOpt([{ playerMin: 8, playerOpt: 8 }, { playerMin: 8, playerOpt: 13 }], 2, 2);
    expect(zeilen[0]).toMatchObject({ playerMin: 12, playerOpt: 14, kaderPlus: 2, kaderMinExtra: 2 });
    expect(zeilen[1]).toMatchObject({ playerMin: 12, playerOpt: 15 });
    expect(kaderOptUntergrenze(2, 2)).toBe(14);
    expect(kaderOptUntergrenze(2, 0)).toBe(10);
    expect(deriveRosterTargets({ rosterLimit: 14, kaderPlus: 2, kaderMinExtra: 2 }, { playerMin: 12, playerOpt: 14, kaderPlus: 2, kaderMinExtra: 2 }).playerMin).toBe(12);
  });

  it("Vorstand: der zwölfte Platz rechnet zum billigen Vertragslosen, nicht zum Marktmedian", () => {
    const basis = { kaderMin: 12, kaderOpt: 14, platzAbloese: 20, platzGehalt: 8, billigAbloese: 6, billigGehalt: 2, cash: 1000, notruecklage: 40 };
    expect(kaderpflichtZuschlag({ ...basis, kaderIst: 9 })).toEqual({ abloese: 2 * 20 + 6, gehalt: 2 * 8 + 2 });
    expect(kaderpflichtZuschlag({ ...basis, kaderIst: 11 })).toEqual({ abloese: 6, gehalt: 2 });
    // Ohne Mindestkader 12 bleibt jeder Pflichtplatz beim Marktmedian.
    expect(kaderpflichtZuschlag({ ...basis, kaderMin: 11, kaderIst: 9 })).toEqual({ abloese: 40, gehalt: 16 });
  });
});
