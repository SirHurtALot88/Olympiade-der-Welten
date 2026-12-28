/**
 * WINTER-NACHBESSERUNG (27.12.): eine genannte Gehaltsforderung gilt (auch im Ausland), „Unterschreiben“ zeigt die gebuchten Werte,
 * Gekauftes bleibt als „Geholt“ auf dem Brett, kein Rohcode als Grund, jede Kontoauszug-Art hat einen Namen.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

const speicher = vi.hoisted(() => ({ dienst: null as null | Record<string, (...a: unknown[]) => unknown> }));
vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => new Proxy({}, { get: (_ziel, name: string) => (...a: unknown[]) => speicher.dienst![name]!(...a) }),
}));
vi.mock("@/lib/market/transfer-mitte-fenster", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  istMittelFensterOffen: () => true,
}));

import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { KONTOAUSZUG_ART_TEXT } from "@/lib/finance/kontoauszug-art-text";
import { winterpauseBrett } from "@/lib/foundation/saison-woche/winterpause-brett";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { angebotGrundText } from "@/lib/market/angebot-lesen";
import { angebotBuchungsKonditionen, angebotPaketFuer, fuehreAngeboteAus, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { spielerGespraechLesen, spielerGespraechRunde } from "@/lib/market/spieler-gespraech";
import { wunschGehaelterFuer } from "@/lib/market/transfermarkt-local-service";
import { mindestGehaltFuerSpieler } from "@/lib/market/wechsel-gehalt";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";
import { stempleAuslandDirektkaufNeuesSpiel } from "@/lib/resolve/ausland-direktkauf";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const klub = SCHATTEN_STAMM[0]!;
const regel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

/** Ein Auslandsklub mit günstigen freien Spielern; `gehalt` = sein heutiges Gehalt dort. */
function auslandsSpiel(gehalt: number): { gameState: GameState; playerId: string; teamId: string } {
  const basis = createFreshSeasonOneGameState();
  const vergeben = new Set(basis.rosters.map((r) => r.playerId));
  const frei = basis.players.filter((p) => !vergeben.has(p.id) && p.marketValue >= 20).sort((a, b) => a.marketValue - b.marketValue).slice(0, 14);
  const team = [...basis.teams].sort((a, b) => b.cash - a.cash)[0]!;
  const schattenWelt = { teams: [{ id: klub.id, k: klub.kontinent, liga: 1, kasse: 100, spieler: frei.map((p) => ({ p: p.id, g: gehalt, e: 3 })) }] } as unknown as SchattenWeltDaten;
  let gameState: GameState = { ...basis, schattenWelt, teams: basis.teams.map((t) => (t.teamId === team.teamId ? { ...t, cash: 500, humanControlled: true } : t)) };
  gameState = stempleAuslandDirektkaufNeuesSpiel(stempleAngebotVorgang(gameState));
  gameState = { ...gameState, seasonState: { ...gameState.seasonState, wechselGehalt: regel, verhandlungRegel: regel, verhandlungGeduld: regel, verhandlungSpielraum: regel, verhandlungSpieler: regel, teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(gameState.teams, [team.teamId], [], null, []) } as GameState["seasonState"] };
  return { gameState, playerId: frei[0]!.id, teamId: team.teamId };
}

let lauf = 0;
function inMemory(gameState: GameState): PersistenceService {
  const zeit = () => new Date(Date.UTC(2026, 11, 27, 0, 0, ++lauf)).toISOString();
  let save = { saveId: "s", name: "t", status: "active", createdAt: zeit(), updatedAt: zeit(), gameState: structuredClone(gameState) } as PersistedSaveGame;
  const dienst = {
    bootstrapSingleplayerSave: () => ({ save, createdFromSeed: false }),
    getActiveSave: () => save,
    getSaveById: (id: string) => (id === "s" ? save : null),
    getSaveVersionMetadata: () => null,
    saveSingleplayerState: (_id: string, next: GameState) => {
      save = { ...save, updatedAt: zeit(), gameState: structuredClone(next) };
      return save;
    },
    listSaves: () => [],
  } as unknown as PersistenceService;
  speicher.dienst = dienst as unknown as typeof speicher.dienst;
  return dienst;
}

function angenommen(gameState: GameState, kaeuferTeamId: string, playerId: string): GameState {
  const r = legeAngebotAn(gameState, { kaeuferTeamId, playerId, betrag: 25 });
  if (!r.ok) throw new Error(r.grund);
  const angebote = (r.gameState.seasonState.angebote ?? []).map((a) => ({ ...a, status: "angenommen" as const }));
  return { ...r.gameState, seasonState: { ...r.gameState.seasonState, angebote } };
}

describe("Winterkauf beim Auslandsklub: die Forderung gilt", () => {
  it("Gespräch, Standardpaket und Marktliste nennen nie weniger als die Untergrenze, gebucht wird genau das Gezeigte", () => {
    const { gameState, playerId, teamId } = auslandsSpiel(8);
    const persistence = inMemory(angenommen(gameState, teamId, playerId));
    const stand = () => persistence.getSaveById("s")!.gameState;
    const mindest = mindestGehaltFuerSpieler(stand(), playerId);
    expect(mindest).toBeGreaterThan(8);
    const angebot = stand().seasonState.angebote![0]!;
    const lesen = spielerGespraechLesen(stand(), "s", teamId, angebot.id);
    if (!lesen.ok) throw new Error(lesen.grund);
    expect(lesen.gespraech.wunsch.gehalt!).toBeGreaterThanOrEqual(mindest);
    expect(angebotPaketFuer(stand(), "s", teamId, playerId, 25)!.gehalt).toBeGreaterThanOrEqual(mindest);
    expect(wunschGehaelterFuer({ saveId: "s", teamId, playerIds: [playerId] })[playerId]!.jeSaison).toBeGreaterThanOrEqual(mindest - 0.005);

    const laufzeit = lesen.gespraech.wunsch.laufzeit;
    let runde = spielerGespraechRunde({ saveId: "s", persistence, kaeuferTeamId: teamId, angebotId: angebot.id }, { art: "bieten", gehalt: Math.round(mindest * 95) / 100, laufzeit, rolle: lesen.gespraech.erwartet });
    if (!runde.ok) throw new Error(runde.grund);
    expect(runde.gespraech.einig).toBeNull();
    expect(runde.gespraech.gegen!.gehalt!).toBeGreaterThanOrEqual(mindest);
    runde = spielerGespraechRunde({ saveId: "s", persistence, kaeuferTeamId: teamId, angebotId: angebot.id }, { art: "gegen_annehmen" });
    if (!runde.ok) throw new Error(runde.grund);

    const gezeigt = angebotBuchungsKonditionen(stand(), "s", stand().seasonState.angebote![0]!)!;
    const [ergebnis] = fuehreAngeboteAus({ saveId: "s", persistence, abschluss: false });
    expect(ergebnis).toMatchObject({ ergebnis: "ausgefuehrt" });
    const eintrag = stand().rosters.find((r) => r.teamId === teamId && r.playerId === playerId)!;
    expect(eintrag.negotiatedAnnualSalary).toBeCloseTo(gezeigt.gehalt, 2);
    expect(eintrag.salary).toBeCloseTo(gezeigt.ersteSaison, 2);
    expect(eintrag.contractLength).toBe(gezeigt.laufzeit);
  }, 120_000);
});

describe("Winterbrett: Gekauftes bleibt stehen", () => {
  it("auch ein Kauf ohne gemerkte Bahn (über „Zu haben“) steht als „Geholt“ da", () => {
    const gs = {
      season: { id: "s1" },
      matchdayState: { matchdayId: "md-11" },
      teams: [{ teamId: "A", name: "A", cash: 50 }, { teamId: "B", name: "B", cash: 50 }],
      players: [{ id: "p", name: "Pia", gender: "female" }],
      rosters: [{ id: "r", teamId: "A", playerId: "p", contractLength: 2, salary: 3 }],
      seasonState: { angebote: [{ id: "a", seasonId: "s1", kaeuferTeamId: "A", verkaeuferTeamId: "B", playerId: "p", betrag: 8, status: "ausgefuehrt", aktualisiertAm: "md-11" } as AngebotVorgangRecord] },
    } as unknown as GameState;
    const bahn = winterpauseBrett(gs, "A", 1).bahnen.find((b) => b.playerId === "p")!;
    expect(bahn.stand).toMatchObject({ typ: "erledigt", titel: "Geholt", text: "Gehört jetzt dir." });
  });
});

describe("Gründe und Buchungsarten", () => {
  it("jeder Grund aus dem Angebots-Vorgang hat einen deutschen Satz, nie den Rohcode", () => {
    const quelle = ["lib/market/angebot-vorgang.ts", "lib/market/unverkaeuflich.ts"].map((f) => readFileSync(f, "utf8")).join("\n");
    const codes = new Set<string>();
    for (const m of quelle.matchAll(/(?:grund:|GRUND =|return)\s*\(?"([a-z]+(?:_[a-z]+)+|ueberboten|unverkaeuflich|abmachung|verletzt)"/g)) codes.add(m[1]!);
    for (const typ of quelle.matchAll(/export type Angebot(?:Anlegen|Aenderung)Grund =([^;]+);/g)) for (const m of typ[1]!.matchAll(/"([a-z_]+)"/g)) codes.add(m[1]!);
    expect(codes.has("gehalt_zu_niedrig")).toBe(true);
    for (const code of codes) {
      const text = angebotGrundText(code);
      expect(text, code).not.toBe("Das Geschäft kam nicht zustande");
      expect(text, code).not.toContain("_");
    }
    expect(angebotGrundText("ein_neuer_code")).toBe("Das Geschäft kam nicht zustande");
  });

  it("Klubgespräch und Leihe haben Namen im Kontoauszug", () => {
    expect(KONTOAUSZUG_ART_TEXT.klubgespraech_geld).toBe("Klubgespräch");
    expect(KONTOAUSZUG_ART_TEXT.leihe_geld).toBe("Leihe");
    for (const text of Object.values(KONTOAUSZUG_ART_TEXT)) expect(text).not.toContain("_");
  });
});
