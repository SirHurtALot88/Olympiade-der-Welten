/**
 * VERHANDLUNGSTISCH (24.12., Scheibe 1): am echten neuen Spiel (Stronghold Crusaders = Antreiber, Wrecking Legionnaires = Kassenwart)
 * und an einem festen Angebot für die Waage (Abnutzung, Ausschlüsse, die zwei Knöpfe).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { startZielText } from "@/lib/board/start-schritte";
import { frischeVerschobenesZielAuf, getTeamObjectives, zaehltInsLaufendeVertrauen } from "@/lib/board/team-season-objectives-service";
import { vorstandAktionAnfrage } from "@/lib/finance/vorstand-aktion-anfrage";
import { ligaGroesseVon } from "@/lib/finance/vereinbartes-ziel";
import { bindeZusagen } from "@/lib/finance/vorstand-gespraech";
import { gezeigteTischPunkte, liesBudgetEntwurf, merkeBudgetEntwurf } from "@/lib/finance/budget-gespraech-entwurf";
import { BUDGET_VORSCHLAG, beurteileBudgetWahl, fuehreKiBudgetGespraech, kiBudgetWahl, lesBudgetVereinbarung, stempleVorschlag, vorstandZielRang, wendeWahl } from "@/lib/finance/vorstand-budget-gespraech";
import {
  beurteileTisch,
  bereinigeTischWahl,
  rechneTisch,
  tischGesperrt,
  tischLage,
  unterschreibeTisch,
  verhandlungstischGilt,
  wasBrauchstDu,
  wasGibstDu,
  type TischLage,
} from "@/lib/finance/verhandlungstisch";
import type { TischPunkt, TischPunktId } from "@/lib/finance/verhandlungstisch-punkte";

const DB = path.join(os.tmpdir(), `oly-tisch-${process.pid}-${Date.now()}.sqlite`);
const vorher = process.env.OLY_APP_SQLITE_PATH;

let gs: GameState;

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  // Der Tisch wird gegen die festen Startziele geprueft; welche Pool-Ziele ein Spiel zieht, ist Zufall (tests/vorstand-ziel-pool.test.ts).
  process.env.OLY_VORSTAND_ZIEL_POOL = "alt";
  const dienst = await import("@/lib/game/new-game-setup-service");
  const persistence = (await import("@/lib/persistence/persistence-service")).createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2026-12-24T12:00:00.000Z" } as const;
  const { confirmToken } = dienst.previewNewGameSetup(eingabe);
  const { save } = dienst.applyNewGameSetup({ ...eingabe, confirmToken }, persistence);
  gs = persistence.getSaveById(save.saveId)!.gameState;
}, 180_000);

afterAll(() => {
  if (vorher === undefined) delete process.env.OLY_APP_SQLITE_PATH;
  else process.env.OLY_APP_SQLITE_PATH = vorher;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

const gewichte = (lage: TischLage, id: TischPunktId) => [...lage.angebot.gib, ...lage.angebot.nimm].find((p) => p.id === id)!.stufen.map((s) => s.gewicht);
const zu = (lage: TischLage, id: TischPunktId) => [...lage.angebot.gib, ...lage.angebot.nimm].find((p) => p.id === id)!.zu;
const ziele = (zustand: GameState, teamId: string) => getTeamObjectives(zustand, teamId);

describe("Verhandlungstisch im echten neuen Spiel", () => {
  it("gilt im neuen Spiel und nennt die Gewichte je Vorstandstyp", () => {
    expect(verhandlungstischGilt(gs)).toBe(true);
    const sc = tischLage(gs, "S-C");
    const wl = tischLage(gs, "W-L");
    expect(sc.angebot.charakter).toBe("antreiber");
    expect(wl.angebot.charakter).toBe("kassenwart");
    expect(gewichte(sc, "rivale")).toEqual([5]);
    expect(gewichte(wl, "rivale")).toEqual([2]);
    expect(gewichte(sc, "star")).toEqual([5, 8]);
    expect(gewichte(wl, "star")).toEqual([2, 3]);
    expect(gewichte(sc, "blamage")).toEqual([3, 5]);
    expect(gewichte(sc, "kasse")).toEqual([1, 2, 3]);
    expect(gewichte(wl, "kasse")).toEqual([2, 4, 6]);
    expect(gewichte(sc, "bau")).toEqual([1, 2, 3]);
    expect(gewichte(wl, "bau")).toEqual([4, 7, 10]);
    expect(gewichte(sc, "haus")).toEqual([5, 3, 3]);
    expect(gewichte(sc, "moral")).toEqual([3, 5]);
    expect(gewichte(sc, "vertrauen")).toEqual([3, 6]);
    expect(gewichte(sc, "tief")).toEqual([16, 24]);
    expect(gewichte(wl, "tief")).toEqual([6, 9]);
    expect(gewichte(sc, "tausch")).toEqual([13, 18, 6]);
    expect(gewichte(wl, "tausch")).toEqual([9, 9, 4]);
  });

  it("vor dem Draft sind Gehalt, Rücklage, Liebling, Freigabe und Verkauf grau, mit Grund", () => {
    const lage = tischLage(gs, "S-C");
    for (const id of ["gehalt", "voll", "liebling", "ruecklage", "freigabe", "verkauf"] as const) expect(zu(lage, id), id).toBeTruthy();
    for (const id of ["rivale", "star", "blamage", "kasse", "bau", "haus", "moral", "vertrauen", "tief", "tausch"] as const) expect(zu(lage, id), id).toBeNull();
  });

  it("Graues zählt nichts, auch nicht über den Server", () => {
    const lage = tischLage(gs, "S-C");
    const wahl = { freigabe: 0, voll: 0, gehalt: 1, ruecklage: 0, verkauf: 0, liebling: 0 };
    expect(bereinigeTischWahl(lage.angebot, wahl)).toEqual({});
    expect(rechneTisch(lage, wahl)).toMatchObject(rechneTisch(lage, {}));
    const u = unterschreibeTisch(gs, "S-C", wahl, "user_local");
    expect(u.ok).toBe(true);
    const z = u.gameState.seasonState.vorstandBudget!["S-C"]!;
    expect(z.tisch!.wahl).toEqual({});
    expect(z.quoteSchritte ?? 0).toBe(0);
    expect(z.ruecklageStufe ?? null).toBeNull();
    expect(z.gehaltsRahmen ?? null).toBeNull();
  });

  it("Waage: nichts auf dem Tisch = sein Vorschlag, zu viel gewünscht = Ablehnung", () => {
    const lage = tischLage(gs, "S-C");
    expect(rechneTisch(lage, {})).toMatchObject({ netto: lage.basis, urteil: "zustimmung" });
    expect(rechneTisch(lage, { tief: 1 }).netto).toBeCloseTo(lage.basis - 24, 5);
    expect(rechneTisch(lage, { tief: 1 }).urteil).toBe("ablehnung");
    expect(unterschreibeTisch(gs, "S-C", { tief: 1 }, "user_local")).toMatchObject({ ok: false, reason: "vorstand_stimmt_nicht_zu" });
  });

  it("unterschriebene Zusagen werden zu Saisonzielen und zählen erst bei der Abrechnung; neu unterschreiben räumt auf", () => {
    const wahl = { rivale: 0, star: 1, haus: 0, moral: 0, tief: 0, vertrauen: 0 };
    const lage = tischLage(gs, "S-C");
    const waage = rechneTisch(lage, wahl);
    expect(waage.urteil).toBe("zustimmung");
    const u = unterschreibeTisch(gs, "S-C", wahl, "user_local");
    expect(u.ok).toBe(true);
    expect(lesBudgetVereinbarung(u.gameState, "S-C")).toMatchObject({ gefuehrtVon: "mensch", ambition: "tief", zusagen: ["budget:vertrauen"] });
    const nachher = ziele(u.gameState, "S-C");
    for (const id of ["vorstand-tisch-rivale", "vorstand-tisch-star", "vorstand-tisch-haus", "vorstand-tisch-moral", "vorstand-gespraech-vertrauen"]) {
      expect(nachher.map((o) => o.objectiveId), id).toContain(id);
      expect(zaehltInsLaufendeVertrauen(id), id).toBe(false);
    }
    expect(nachher.find((o) => o.objectiveId === "vorstand-tisch-rivale")).toMatchObject({ status: "open" });
    // Das leichtere Ziel ist kein eigenes Ziel mehr, es ist das Saisonziel selbst.
    expect(nachher.map((o) => o.objectiveId)).not.toContain("vorstand-budget-ziel-tief");
    // Noch einmal mit leerem Tisch: die Zusagen sind weg.
    const leer = unterschreibeTisch(u.gameState, "S-C", {}, "user_local");
    expect(leer.ok).toBe(true);
    expect(ziele(leer.gameState, "S-C").filter((o) => o.objectiveId.startsWith("vorstand-tisch-") || o.objectiveId === "vorstand-gespraech-vertrauen")).toEqual([]);
    expect(leer.gameState.seasonState.vorstandGespraeche?.["S-C"]?.zusagen ?? []).toEqual([]);
  });

  it("im Office-Gespräch schon eingesetztes Vertrauen zählt am Tisch nicht noch einmal", () => {
    const zusagen = [{ art: "vertrauen" as const, seit: "2026-12-24T12:00:00.000Z" }];
    const office = { seasonId: gs.season.id, genutzt: 1, offen: null, zusagen, lieblingFreigegeben: false, protokoll: [] };
    const mit = { ...gs, seasonState: { ...gs.seasonState, vorstandGespraeche: { ...(gs.seasonState.vorstandGespraeche ?? {}), "S-C": office } } } as GameState;
    const lage = tischLage(mit, "S-C");
    expect(zu(lage, "vertrauen")).toBe("Schon im Gespräch eingesetzt.");
    expect(rechneTisch(lage, { vertrauen: 1 }).netto).toBe(rechneTisch(lage, {}).netto);
  });

  it("Bereichsziel tauschen ersetzt die Zeile und geht beim Neuverhandeln zurück", () => {
    const bereich = (z: GameState) => ziele(z, "S-C").filter((o) => o.source === "start_ziel_bereich");
    const vorherZiel = bereich(gs);
    expect(vorherZiel).toHaveLength(1);
    const u = unterschreibeTisch(gs, "S-C", { tausch: 0, rivale: 0, star: 1, haus: 0, blamage: 1 }, "user_local");
    expect(u.ok, u.meldung).toBe(true);
    const nachher = bereich(u.gameState);
    expect(nachher).toHaveLength(1);
    expect(nachher[0]!.label).toContain("Stimmung ab 60");
    const zurueck = unterschreibeTisch(u.gameState, "S-C", {}, "user_local");
    expect(bereich(zurueck.gameState).map((o) => o.label)).toEqual(vorherZiel.map((o) => o.label));
  });

  const rangZiel = (z: GameState) => ziele(z, "S-C").find((o) => o.objectiveId === "expectation-rank")!;
  const rang = (wert: unknown) => Number(String(wert).replace("Top ", ""));
  const erwartung = (z: GameState) => Number(/#(\d+)\//.exec(rangZiel(z).detail ?? "")![1]);
  const zusatzwetten = (z: GameState) => ziele(z, "S-C").filter((o) => o.objectiveId === "vorstand-budget-ziel-tief" || o.objectiveId === "vorstand-gespraech-zielhoch");
  const tischWahl = { tausch: 0, tief: 0, rivale: 0, star: 1, haus: 0, blamage: 1, kasse: 2, bau: 2, vertrauen: 1 };
  const mitRegelAlt = (z: GameState): GameState => ({ ...z, seasonState: { ...z.seasonState, vorstandEinZiel: { seasonId: z.season.id, wechsel: [{ ab: null, format: "alt" }] } } });

  it("ein ausgehandeltes Ziel ersetzt das alte: Leiste, Vereinbarung und Wertung nennen nur das neue", () => {
    const vorher = startZielText(gs, "S-C")!;
    const altesZiel = rang(rangZiel(gs).targetValue);
    const lage = tischLage(gs, "S-C");
    const neuesZiel = altesZiel + lage.angebot.nimm.find((p) => p.id === "tief")!.stufen[0]!.wert!;
    expect(beurteileTisch(gs, "S-C", lage, tischWahl).zielRang).toBe(neuesZiel);

    const u = unterschreibeTisch(gs, "S-C", tischWahl, "user_local");
    expect(u.ok, u.meldung).toBe(true);
    expect(rang(rangZiel(u.gameState).targetValue)).toBe(neuesZiel);
    expect(rangZiel(u.gameState).vorstandRang).toBe(altesZiel);
    // Die Erwartung, gegen die das Vertrauen zählt, wandert um dieselben Plätze mit; keine Zusatzwette mehr.
    expect(erwartung(u.gameState)).toBe(erwartung(gs) + (neuesZiel - altesZiel));
    expect(zusatzwetten(u.gameState)).toEqual([]);
    const banner = startZielText(u.gameState, "S-C")!;
    expect(banner.rang).toBe(vorher.rang.replace(String(altesZiel), String(neuesZiel)));
    expect(banner.dazu).toBeUndefined();
    expect(banner.bereich).toBe("Stimmung ab 60");
    // Der Vorstand selbst rechnet beim Neuverhandeln wieder von seinem Ziel aus.
    expect(tischLage(u.gameState, "S-C").zielRang).toBe(altesZiel);

    const zurueck = unterschreibeTisch(u.gameState, "S-C", {}, "user_local");
    expect(startZielText(zurueck.gameState, "S-C")).toEqual(vorher);
    expect(rang(rangZiel(zurueck.gameState).targetValue)).toBe(altesZiel);
    expect(rangZiel(zurueck.gameState).vorstandRang).toBeUndefined();
    expect(erwartung(zurueck.gameState)).toBe(erwartung(gs));
  });

  it("schon Unterschriebenes rechnet unverändert weiter, auch wenn die Regel danach gilt", () => {
    const altesZiel = rang(rangZiel(gs).targetValue);
    const u = unterschreibeTisch(mitRegelAlt(gs), "S-C", tischWahl, "user_local");
    expect(u.ok, u.meldung).toBe(true);
    const jetzt: GameState = { ...u.gameState, seasonState: { ...u.gameState.seasonState, vorstandEinZiel: gs.seasonState.vorstandEinZiel } };
    expect(rang(rangZiel(jetzt).targetValue)).toBe(altesZiel);
    expect(zusatzwetten(jetzt)).toHaveLength(1);
    expect(startZielText(jetzt, "S-C")!.dazu).toContain("Dazu vereinbart");
  });

  it("dieselbe Regel im Budget-Gespräch ohne Tisch (auch KI): tiefer und höher ersetzen das Ziel", () => {
    const ohneTisch: GameState = { ...gs, seasonState: { ...gs.seasonState, verhandlungstisch: null } };
    const altesZiel = rang(rangZiel(ohneTisch).targetValue);
    const tief = wendeWahl(ohneTisch, "S-C", { ...BUDGET_VORSCHLAG, ambition: "tief", ambitionSchritt: -1 }, "ki").gameState;
    expect(rang(rangZiel(tief).targetValue)).toBe(altesZiel + 2);
    expect(zusatzwetten(tief)).toEqual([]);
    const hoch = wendeWahl(ohneTisch, "S-C", { ...BUDGET_VORSCHLAG, ambition: "hoch", ambitionSchritt: 1 }, "ki").gameState;
    expect(rang(rangZiel(hoch).targetValue)).toBe(altesZiel - 1);
    expect(erwartung(hoch)).toBe(erwartung(ohneTisch) - 1);
    expect(zusatzwetten(hoch)).toEqual([]);
    expect(beurteileBudgetWahl(ohneTisch, "S-C", { ...BUDGET_VORSCHLAG, ambition: "hoch", ambitionSchritt: 1 }).folge).toMatchObject({ ok: 0, nein: 0 });
  });

  const gespeichert = (z: GameState) => z.seasonState.teamSeasonObjectives!.find((o) => o.seasonId === z.season.id && o.teamId === "S-C" && o.objectiveId === "expectation-rank")!;
  /** Ein laufender Stand, in dem die Ziele schon gespeichert sind. */
  const mitZielen = (): GameState => ({ ...gs, seasonState: { ...gs.seasonState, teamSeasonObjectives: getTeamObjectives(gs, "S-C") } });
  /** Der Stand nach einem Zieltausch im Gespräch: das Saisonziel trägt eine andere Latte. */
  const getauschtAuf = (marke: number): GameState => {
    const z = mitZielen();
    return {
      ...z,
      seasonState: {
        ...z.seasonState,
        teamSeasonObjectives: z.seasonState.teamSeasonObjectives!.map((o) =>
          o.objectiveId === "expectation-rank"
            ? { ...o, targetValue: `Top ${marke}`, label: `Saisonziel (Top ${marke})`, lattenTausch: { richtung: "rang" as const, format: "top" as const, marke, deltaOk: 0.5, deltaFail: 0.5 } }
            : o,
        ),
      },
    };
  };

  it("nach einem Zieltausch bewegt ein höheres Ziel die getauschte Marke, und zurück geht es auch", () => {
    const tausch = getauschtAuf(8);
    const zugesagt = frischeVerschobenesZielAuf(tausch, bindeZusagen(tausch, "S-C", ["zielhoch"]), "S-C");
    expect(zugesagt.seasonState.vorstandGespraeche!["S-C"]!.zusagen.at(-1)).toMatchObject({ art: "zielhoch", zielRang: 7, ersetzt: true });
    expect(gespeichert(zugesagt).targetValue).toBe("Top 7");
    expect(rang(rangZiel(zugesagt).targetValue)).toBe(7);
    expect(startZielText(zugesagt, "S-C")!.rang).toContain(" 7 ");
    expect(vorstandZielRang(zugesagt, "S-C")).toBe(8);
    const tief = wendeWahl(tausch, "S-C", { ...BUDGET_VORSCHLAG, ambition: "tief", ambitionSchritt: -1 }, "mensch").gameState;
    expect(rang(rangZiel(tief).targetValue)).toBe(10);
    const zurueck = wendeWahl(frischeVerschobenesZielAuf(tausch, tief, "S-C"), "S-C", BUDGET_VORSCHLAG, "mensch").gameState;
    expect(rang(rangZiel(zurueck).targetValue)).toBe(8);
  });

  it("nach der Unterschrift steht das neue Ziel sofort im Spielstand (Tisch, Budget)", () => {
    const vor = mitZielen();
    const tisch = unterschreibeTisch(vor, "S-C", { rivale: 0, star: 1, haus: 0, moral: 0, tief: 0, vertrauen: 0 }, "user_local");
    expect(tisch.ok, tisch.meldung).toBe(true);
    expect(rang(gespeichert(tisch.gameState).targetValue)).toBe(rang(rangZiel(tisch.gameState).targetValue));
    expect(rang(gespeichert(tisch.gameState).targetValue)).not.toBe(rang(gespeichert(vor).targetValue));
    const zurueck = unterschreibeTisch(tisch.gameState, "S-C", {}, "user_local");
    expect(gespeichert(zurueck.gameState).targetValue).toBe(gespeichert(vor).targetValue);
    const ohneTisch: GameState = { ...vor, seasonState: { ...vor.seasonState, verhandlungstisch: null } };
    const budget = stempleVorschlag(ohneTisch, "S-C");
    expect(gespeichert(budget).targetValue).toBe(gespeichert(ohneTisch).targetValue);
    const ki = fuehreKiBudgetGespraech(ohneTisch, "S-C");
    expect(rang(gespeichert(ki).targetValue)).toBe(rang(rangZiel(ki).targetValue));
  });

  it("tiefer als der letzte Platz der Liga geht kein Ziel", () => {
    const n = ligaGroesseVon(gs, "S-C");
    const knapp = getauschtAuf(n - 1);
    expect(tischLage(knapp, "S-C").angebot.nimm.find((p) => p.id === "tief")!.stufen).toEqual([]);
    const wahl = { ...BUDGET_VORSCHLAG, ambition: "tief" as const, ambitionSchritt: -1 as const };
    expect(beurteileBudgetWahl(knapp, "S-C", wahl).zielRang).toBeLessThanOrEqual(n);
    expect(wendeWahl(knapp, "S-C", wahl, "mensch").gameState.seasonState.vorstandBudget!["S-C"]!.zielTief!.zielRang).toBe(n);
  });

  it("höher bringt nichts, wenn das Ziel nicht mehr steigen kann", () => {
    const hoch = (s: 1 | 2) => ({ ...BUDGET_VORSCHLAG, ambition: "hoch" as const, ambitionSchritt: s });
    const zusageZiel = (z: GameState, s: 1 | 2) => beurteileBudgetWahl(z, "S-C", hoch(s)).zusagen.filter((p) => p.text.startsWith("Ziel "));
    expect(zusageZiel(getauschtAuf(1), 1)).toEqual([]);
    // Rang 2: auch „zwei Plätze“ zählt nur als der eine, den es noch gibt.
    expect(zusageZiel(getauschtAuf(2), 2).map((p) => p.text)).toEqual(zusageZiel(getauschtAuf(2), 2).length ? ["Ziel einen Platz besser"] : []);
    // Schon im Office-Gespräch zugesagt: das Budget-Gespräch rechnet dafür nichts noch einmal an.
    const schon = bindeZusagen(mitZielen(), "S-C", ["zielhoch"]);
    expect(zusageZiel(schon, 1)).toEqual([]);
    expect(wendeWahl(schon, "S-C", hoch(1), "mensch").gebunden).not.toContain("budget:zielhoch");
  });

  it("die Auswahl kommt im Request an: Punkte, Wahl und Ziel des Teams (sonst wird der leere Vorschlag unterschrieben)", () => {
    const kontext = { saveId: "s", seasonId: "season-1", teamId: "S-C", source: "sqlite" };
    const tisch = JSON.parse(JSON.stringify(vorstandAktionAnfrage({ aktion: "tisch_unterschreiben", punkte: { tief: 0, star: 1 } }, kontext)));
    expect(tisch).toEqual({ aktion: "tisch_unterschreiben", punkte: { tief: 0, star: 1 }, ...kontext });
    const alt = JSON.parse(JSON.stringify(vorstandAktionAnfrage({ aktion: "budget_unterschreiben", wahl: { ...BUDGET_VORSCHLAG, ambition: "tief" } }, kontext)));
    expect(alt.wahl).toEqual({ ...BUDGET_VORSCHLAG, ambition: "tief" });
    // Und genau diese Funktion baut den Request der App.
    const hook = fs.readFileSync(path.join(__dirname, "../lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx"), "utf8");
    expect(hook.slice(hook.indexOf("async function vorstandBudgetAktion"), hook.indexOf("async function ausruestungAktion"))).toContain("vorstandAktionAnfrage(input,");
  });

  it("zwei Manager kommen sich nicht in die Quere", () => {
    const eins = unterschreibeTisch(gs, "S-C", { rivale: 0, star: 0 }, "user_local");
    const zwei = unterschreibeTisch(eins.gameState, "W-L", { kasse: 1 }, "franky");
    expect(zwei.ok, zwei.meldung).toBe(true);
    expect(zwei.gameState.seasonState.vorstandBudget!["S-C"]).toEqual(eins.gameState.seasonState.vorstandBudget!["S-C"]);
    expect(zwei.gameState.seasonState.budgetVereinbarung!["S-C"]).toEqual(eins.gameState.seasonState.budgetVereinbarung!["S-C"]);
  });

  it("die Töpfe der Seite sind die gebuchten", () => {
    const wahl = { bau: 2, rivale: 0 };
    const lage = tischLage(gs, "S-C");
    const u = beurteileTisch(gs, "S-C", lage, wahl);
    const gebucht = unterschreibeTisch(gs, "S-C", wahl, "user_local");
    const danach = beurteileTisch(gebucht.gameState, "S-C", tischLage(gebucht.gameState, "S-C"), wahl);
    expect(danach.stand.investition).toEqual(u.stand.investition);
    expect(danach.stand.hebel?.gebunden).toBe(u.stand.hebel?.gebunden);
  });

  it("die KI wählt mit und ohne Verhandlungstisch dasselbe", () => {
    const ohne: GameState = { ...gs, seasonState: { ...gs.seasonState, verhandlungstisch: null } };
    for (const t of gs.teams.slice(0, 8)) {
      expect(kiBudgetWahl(gs, t.teamId), t.teamId).toEqual(kiBudgetWahl(ohne, t.teamId));
      expect(beurteileBudgetWahl(gs, t.teamId, BUDGET_VORSCHLAG).stand.investition).toEqual(beurteileBudgetWahl(ohne, t.teamId, BUDGET_VORSCHLAG).stand.investition);
    }
  });

  it("Chris 24.12.: auch ein alter Spielstand bekommt den Tisch, nur der Rückweg nimmt ihn weg", () => {
    const alt: GameState = { ...gs, seasonState: { ...gs.seasonState, verhandlungstisch: null } };
    expect(verhandlungstischGilt(alt)).toBe(true);
    expect(unterschreibeTisch(alt, "S-C", {}, "user_local").ok).toBe(true);
    process.env.OLY_VERHANDLUNGSTISCH = "alt";
    try {
      expect(verhandlungstischGilt(alt)).toBe(false);
      expect(unterschreibeTisch(alt, "S-C", {}, "user_local")).toMatchObject({ ok: false, reason: "tisch_nicht_aktiv" });
    } finally {
      delete process.env.OLY_VERHANDLUNGSTISCH;
    }
    process.env.OLY_VERHANDLUNGSTISCH = "alt-sofort";
    try {
      expect(verhandlungstischGilt(gs)).toBe(false);
    } finally {
      delete process.env.OLY_VERHANDLUNGSTISCH;
    }
  });
});

/* ------------------------------------------------------------ Waage und Knöpfe an einem festen Angebot */

const p = (id: TischPunktId, gewichtswerte: number[], extra: Partial<TischPunkt> = {}): TischPunkt => ({
  id,
  seite: "gib",
  gruppe: "Erfolg",
  titel: id,
  hinweis: "",
  stufen: gewichtswerte.map((g) => ({ text: String(g), gewicht: g, folge: "", kurz: id })),
  zu: null,
  abnutzung: false,
  schliesstAus: [],
  ...extra,
});

const lageFest = (basis = 0): TischLage => ({
  vertrauen: 5,
  basis,
  spanne: 12,
  q0: 0.8,
  zielRang: 6,
  sperre: null,
  angebot: {
    charakter: "antreiber",
    gib: [
      p("rivale", [8], { abnutzung: true }),
      p("star", [8], { abnutzung: true }),
      p("blamage", [8], { abnutzung: true }),
      p("kasse", [8], { abnutzung: true }),
      p("haus", [8], { abnutzung: true }),
      p("gehalt", [3, 6]),
      p("vertrauen", [3, 6]),
      p("voll", [2], { schliesstAus: ["ruecklage"] }),
      p("moral", [3], { abnutzung: true }),
      p("liebling", [3], { schliesstAus: ["verkauf"] }),
    ],
    nimm: [
      p("ruecklage", [4, 8], { seite: "nimm" }),
      p("freigabe", [14], { seite: "nimm" }),
      p("tausch", [13], { seite: "nimm", stufen: [{ text: "Stimmung", gewicht: 13, folge: "", kurz: "", id: "stimmung" }] }),
      p("verkauf", [9], { seite: "nimm" }),
    ],
  },
});

describe("Waage, Abnutzung, Ausschlüsse, Knöpfe", () => {
  it("Zusatzversprechen: zwei voll, dann halb, ab dem fünften ein Viertel", () => {
    const l = lageFest();
    expect(rechneTisch(l, { rivale: 0 }).gewicht).toBe(8);
    expect(rechneTisch(l, { rivale: 0, star: 0 }).gewicht).toBe(16);
    expect(rechneTisch(l, { rivale: 0, star: 0, blamage: 0, kasse: 0 }).gewicht).toBe(24);
    expect(rechneTisch(l, { rivale: 0, star: 0, blamage: 0, kasse: 0, haus: 0 }).gewicht).toBe(26);
    // Feste Punkte nutzen sich nicht ab.
    expect(rechneTisch(l, { rivale: 0, star: 0, blamage: 0, kasse: 0, haus: 0, gehalt: 1 }).gewicht).toBe(32);
  });

  it("Ausschlüsse: Rücklage beides, Liebling, Stimmung", () => {
    const l = lageFest();
    expect(bereinigeTischWahl(l.angebot, { voll: 0, ruecklage: 0 })).toEqual({ voll: 0 });
    expect(bereinigeTischWahl(l.angebot, { liebling: 0, verkauf: 0 })).toEqual({ liebling: 0 });
    expect(bereinigeTischWahl(l.angebot, { moral: 0, tausch: 0 })).toEqual({ moral: 0 });
    expect([...tischGesperrt(l.angebot, { moral: 0, voll: 0 })].sort()).toEqual(["ruecklage", "tausch"]);
  });

  it("„Was brauchst du dafür?“: kleinster einzelner Zusatz, sonst mehrere, nie Vertrauen", () => {
    const l = lageFest();
    expect(wasBrauchstDu(l, { ruecklage: 0 })).toEqual({ wahl: { ruecklage: 0, gehalt: 1 }, neu: ["gehalt"] });
    const gross = wasBrauchstDu(l, { freigabe: 0 })!;
    expect(gross.neu.length).toBeGreaterThan(1);
    expect(gross.neu).not.toContain("vertrauen");
    expect(rechneTisch(l, gross.wahl).netto).toBeGreaterThanOrEqual(0);
  });

  it("„Was gibst du mir dafür?“: das Größte, das noch passt; aus, wenn die Waage nicht aufgeht", () => {
    const l = lageFest();
    expect(wasGibstDu(l, { rivale: 0 })).toEqual({ wahl: { rivale: 0, ruecklage: 1 }, neu: ["ruecklage"] });
    expect(wasGibstDu(l, { gehalt: 1 })).toEqual({ wahl: { gehalt: 1, ruecklage: 0 }, neu: ["ruecklage"] });
    expect(wasGibstDu(l, { freigabe: 0 })).toBeNull();
    expect(wasGibstDu(l, {})).toBeNull();
  });
});

describe("Entwurf übers Neuladen", () => {
  it("merkt sich den Tisch je Spielstand, Saison und Team", () => {
    const ablage = new Map<string, string>();
    const speicher = { getItem: (k: string) => ablage.get(k) ?? null, setItem: (k: string, v: string) => void ablage.set(k, v), removeItem: (k: string) => void ablage.delete(k) };
    const ort = { saveId: "s", seasonId: "season-1", teamId: "S-C" };
    merkeBudgetEntwurf(ort, { schritt: 2, wahl: BUDGET_VORSCHLAG, punkte: { rivale: 0 } }, speicher);
    expect(liesBudgetEntwurf(ort, BUDGET_VORSCHLAG, speicher)?.punkte).toEqual({ rivale: 0 });
    expect(liesBudgetEntwurf({ ...ort, teamId: "W-L" }, BUDGET_VORSCHLAG, speicher)).toBeNull();
  });
});

describe("Ohne Änderung akzeptieren: offene Bitten verfallen (Testlauf 02.01.)", () => {
  const offen: Array<[TischPunktId, number]> = [["ruecklage", 0], ["freigabe", 0], ["tief", 0], ["tausch", 0], ["verkauf", 0]];

  it("stempelt nur den Vorschlag und zeigt danach keine der Bitten", () => {
    const u = unterschreibeTisch(gs, "S-C", {}, "user_local");
    expect(u.ok).toBe(true);
    expect(vorstandZielRang(u.gameState, "S-C")).toBe(vorstandZielRang(gs, "S-C"));
    const lage = tischLage(u.gameState, "S-C");
    const gestempelt = u.gameState.seasonState.vorstandBudget!["S-C"]!.tisch!.wahl;
    expect(gestempelt).toEqual({});
    for (const [id, stufe] of offen) {
      const gezeigt = gezeigteTischPunkte(3, gestempelt, { [id]: stufe });
      const urteil = beurteileTisch(u.gameState, "S-C", lage, gezeigt);
      expect(urteil.bitten, id).toEqual([]);
      expect(urteil.urteil, id).toBe("zustimmung");
      expect(urteil.zielRang, id).toBe(vorstandZielRang(gs, "S-C"));
    }
  });

  it("zeigt in Schritt 2 weiter den Entwurf und ohne Stempel auch in Schritt 3", () => {
    expect(gezeigteTischPunkte(2, {}, { tief: 0 })).toEqual({ tief: 0 });
    expect(gezeigteTischPunkte(3, null, { tief: 0 })).toEqual({ tief: 0 });
  });

  it("die Seite liest die Vereinbarung über die gezeigten Punkte", () => {
    const seite = fs.readFileSync("app/foundation/office/BudgetGespraech.tsx", "utf8");
    expect(seite).toContain("tischZeilen(lageTisch.angebot.gib, gezeigtePunkte)");
    expect(seite).toContain("tischZeilen(lageTisch.angebot.nimm, gezeigtePunkte)");
    expect(seite).toContain("beurteileTisch(gameState, teamId, lageTisch, gezeigtePunkte)");
  });
});
