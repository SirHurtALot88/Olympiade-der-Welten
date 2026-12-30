/**
 * „ECHTE STÄRKE“ = WAS DIE ARENA EINSETZT (Chris 22.12.). Für jeden Spieler des Teams auf jedem Platz beider Disziplinen vergleicht der
 * Test die Zahl der Einsatzliste mit dem, was die Arena-Adapter für genau diese Aufstellung liefern, plus die festen Motor-Anteile
 * (Einsatzstufe, Mutator, Rollenaufschlag).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER } from "@/lib/battle/battle-mutator-organisch";
import type { GameState, LineupDraft } from "@/lib/data/olyDataTypes";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { ARENA_EINSATZ_PUNKTE, arenaMutatorTreffer } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { baueEchteStaerke, standMitSpielerAufPlatz, type EchteStaerkeEingabe } from "@/lib/lineups/echte-staerke";
import { platzZahl } from "@/lib/lineups/einsatzliste-platzkarte";
import { getTeamFormCardOptions } from "@/lib/lineups/legacy-lineup-modifiers";
import { loadLocalLegacyLineupContext } from "@/lib/lineups/legacy-lineup-local-service";
import { berechneSlotAufschlag, resolveSlotRolesForDiscipline } from "@/lib/lineups/matchday-slot-roles";
import { buildFormMoralMultipliers } from "@/lib/morale/form-moral-modifikator";
import { kapitaenRegelFuerNeueSaison } from "@/lib/resolve/kapitaen-regel";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

const SAVE_ID = "test-save";

function createInMemoryPersistence(gameState: GameState): PersistenceService {
  let save = { saveId: SAVE_ID, name: "Test", status: "active", createdAt: "", updatedAt: "", gameState } as PersistedSaveGame;
  return {
    getOrCreateActiveSave: () => ({ save, createdFromSeed: false }),
    getActiveSave: () => save,
    getSaveById: (id: string) => (id === save.saveId ? save : null),
    saveSingleplayerState(_id: string, next: GameState) {
      save = { ...save, gameState: structuredClone(next) };
      return save;
    },
    listSaves: () => [],
    activateSave: () => save,
  } as unknown as PersistenceService;
}

/** Ein frischer Spielstand, dessen Teams eine KI-Aufstellung haben; Team 0 bekommt 13 Spieler. */
function baueStand() {
  const gameState = createFreshSeasonOneGameState();
  const scope = { saveId: SAVE_ID, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId };
  const belegt = new Set(gameState.rosters.map((r) => r.playerId));
  const frei = gameState.players.filter((p) => !belegt.has(p.id));
  let naechster = 0;
  let nummer = gameState.rosters.length;
  for (const team of gameState.teams) {
    const fehlen = 13 - gameState.rosters.filter((r) => r.teamId === team.teamId).length;
    for (let i = 0; i < fehlen; i += 1) {
      const player = frei[naechster++]!;
      nummer += 1;
      gameState.rosters.push({
        id: `test-roster-${nummer}`, teamId: team.teamId, playerId: player.id, contractLength: 3, salary: 1, upkeep: 1,
        purchasePrice: 1, currentValue: 1, joinedSeasonId: gameState.season.id,
      });
    }
  }
  gameState.seasonState.teamControlSettings = Object.fromEntries(
    gameState.teams.map((t) => [t.teamId, { teamId: t.teamId, controlMode: "ai" as const, aiLineupPreviewEnabled: true, aiLineupApplyEnabled: true, aiLineupAutoApplyEnabled: false, aiTransferPreviewEnabled: false, aiTransferAutoApplyEnabled: false, aiSellPreviewEnabled: false, aiSellAutoApplyEnabled: false, notes: null, strategyLock: null }]),
  );
  const persistence = createInMemoryPersistence(gameState);
  const laden = loadLocalLegacyLineupContext({ ...scope, teamId: gameState.teams[0]!.teamId }, persistence);
  if (!laden.ok) throw new Error(laden.errors.join(" | "));
  applyAiLegacyLineupBatchLocally({ ...scope, dryRun: false, includeWarningTeams: true, overwriteExisting: true }, persistence);
  return { gameState: structuredClone(persistence.getSaveById(SAVE_ID)!.gameState), scope };
}

// Zweimal: ohne und mit der staerkeren Form-/Moral-Kurve (Teil "staerke", M10) — Liste und Arena muessen beide Male dieselbe Zahl zeigen.
describe.each([false, true])("Einsatzliste: echte Stärke = Arena-Wert (mehr Gewicht: %s)", (mehrGewicht) => {
  const { gameState, scope } = baueStand();
  gameState.seasonState.menschenRegel = mehrGewicht
    ? { seasonId: scope.seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: ["staerke"] }
    : null;
  const teamId = gameState.teams[0]!.teamId;
  const entwurf = gameState.seasonState.lineupDrafts!.find((d) => d.teamId === teamId && d.matchdayId === scope.matchdayId)!;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  // Alles einschalten, was wirken kann: Kapitän-Regel, Form und Moral, Karten, Einsatzstufen, Mutator.
  gameState.seasonState.kapitaenRegel = kapitaenRegelFuerNeueSaison(scope.seasonId);
  gameState.playerFormState = kader.map((r, i) => ({ playerId: r.playerId, form: 20 + ((i * 13) % 70) }) as never);
  gameState.playerMoraleState = kader.map((r, i) => ({ playerId: r.playerId, teamId, morale: 25 + ((i * 17) % 70) }) as never) as GameState["playerMoraleState"];
  const karten = getTeamFormCardOptions({ gameState, seasonId: scope.seasonId, teamId, lineupId: entwurf.lineupId }).filter((c) => !c.isUsed && c.value > 0);

  const slots = entwurf.entries.map((e) => ({ key: `${e.disciplineSide}-${e.slotIndex}`, disciplineId: e.disciplineId, disciplineSide: e.disciplineSide, slotIndex: e.slotIndex }));
  const auswahl = Object.fromEntries(entwurf.entries.map((e) => [`${e.disciplineSide}-${e.slotIndex}`, e.activePlayerId!]));
  const anzahl = (seite: "d1" | "d2") => slots.filter((s) => s.disciplineSide === seite).length;
  const rolleVon = (key: string) => {
    const s = slots.find((x) => x.key === key)!;
    return resolveSlotRolesForDiscipline(s.disciplineId, null, anzahl(s.disciplineSide), "alt")[s.slotIndex] ?? null;
  };
  const erster = (seite: "d1" | "d2") => entwurf.entries.find((e) => e.disciplineSide === seite)!.activePlayerId!;
  const mutatoren = { d1: ["Disciplined", "Cool"], d2: ["Loyal", "Ambitious"] };
  const formMoral = buildFormMoralMultipliers(gameState, teamId);
  const spielerIdVon = (aid: string) => kader.find((r) => r.id === aid)?.playerId;
  const eingabe: EchteStaerkeEingabe = {
    gameState,
    teamId,
    seasonId: scope.seasonId,
    matchdayId: scope.matchdayId,
    slots,
    auswahl,
    kapitaene: { d1: erster("d1"), d2: erster("d2") },
    karten: { d1: { primaer: karten[0]?.id ?? null, sekundaer: karten[1]?.id ?? null }, d2: { primaer: karten[2]?.id ?? null, sekundaer: null } },
    intensitaet: { d1: "push", d2: "conserve" },
    mutatoren,
    formMoral,
    heuteVerletzt: new Set([spielerIdVon(erster("d2"))!]),
    spielerIdVon,
    attributeVon: (aid) => gameState.players.find((p) => p.id === spielerIdVon(aid))?.attributeSheetStats,
    rolleVon,
  };
  const echt = baueEchteStaerke(eingabe);

  /** Was die Arena für diesen Spieler auf diesem Platz bekäme: Kader-Adapter + Aufstellungs-Adapter + feste Motor-Anteile. */
  function arenaWert(aid: string, slotKey: string): number {
    const stand = standMitSpielerAufPlatz(eingabe, aid, slotKey);
    const slot = slots.find((s) => s.key === slotKey)!;
    const playerId = spielerIdVon(aid)!;
    const spieler = gameState.players.find((p) => p.id === playerId)!;
    const verletzt = { gesperrt: new Set<`${string}::${string}`>(), heuteVerletzt: new Set([...eingabe.heuteVerletzt].map((id) => `${teamId}::${id}` as const)) };
    const imKader = buildArenaTeam(stand, teamId, undefined, verletzt).find((s) => s.id === playerId)!;
    const platz = buildArenaAufstellung(stand, teamId, scope.matchdayId, verletzt)[spieler.name]!;
    const rolle = rolleVon(slotKey);
    const skala = slot.disciplineId === "football" ? 0.35 : 1;
    return (
      imKader.d[slot.disciplineId]! +
      (platz.form ?? 0) +
      ARENA_EINSATZ_PUNKTE[platz.intensitaet ?? "normal"] +
      arenaMutatorTreffer(spieler, mutatoren[slot.disciplineSide]) * BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER +
      (berechneSlotAufschlag(rolle, imKader.a as never, skala) ?? 0)
    );
  }

  it("der Aufbau ist nicht leer: 13 Spieler, zwei Disziplinen, alle Plätze besetzt", () => {
    expect(kader).toHaveLength(13);
    expect(new Set(slots.map((s) => s.disciplineSide))).toEqual(new Set(["d1", "d2"]));
    expect(slots.length).toBeGreaterThan(3);
    expect(karten.length).toBeGreaterThan(2);
  });

  it("jeder der 13 Spieler auf jedem Platz beider Disziplinen: Liste = Arena", () => {
    let paare = 0;
    for (const zeile of kader) {
      for (const slot of slots) {
        const a = echt(zeile.id, slot.key);
        expect(a, `${zeile.playerId} auf ${slot.key}`).not.toBeNull();
        expect(platzZahl(a!), `${zeile.playerId} auf ${slot.key}`).toBeCloseTo(arenaWert(zeile.id, slot.key), 6);
        paare += 1;
      }
    }
    expect(paare).toBe(13 * slots.length);
  });

  it("wer schon steht, bekommt dort genau den Wert aus der gespeicherten Aufstellung", () => {
    // Ohne jeden Umbau: der Entwurf mit denselben Karten, Kapitänen und Stufen, wie er gespeichert würde.
    const gespeichert: LineupDraft = {
      ...entwurf,
      entries: entwurf.entries.map((e) => ({ ...e, isCaptain: e.activePlayerId === eingabe.kapitaene[e.disciplineSide] })),
      modifiers: {
        d1: { ...entwurf.modifiers?.d1, intensity: "push", primaryFormCardId: karten[0]?.id ?? null, secondaryFormCardId: karten[1]?.id ?? null },
        d2: { ...entwurf.modifiers?.d2, intensity: "conserve", primaryFormCardId: karten[2]?.id ?? null, secondaryFormCardId: null },
      },
    };
    const stand: GameState = { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts: [gespeichert], formCardPlans: [] } };
    for (const e of gespeichert.entries) {
      const playerId = spielerIdVon(e.activePlayerId!)!;
      const spieler = gameState.players.find((p) => p.id === playerId)!;
      const platz = buildArenaAufstellung(stand, teamId, scope.matchdayId)[spieler.name]!;
      const a = echt(e.activePlayerId!, `${e.disciplineSide}-${e.slotIndex}`)!;
      const formkanal = a.schritte.filter((s) => ["formkarte", "kapitaen", "ausruestung", "saisonKapitaen"].includes(s.art)).reduce((n, s) => n + s.delta, 0);
      if (!eingabe.heuteVerletzt.has(playerId)) expect(formkanal).toBeCloseTo(platz.form ?? 0, 6);
      expect(a.schritte.find((s) => s.art === "einsatz")?.delta).toBe(e.disciplineSide === "d1" ? 4 : -2.5);
    }
  });

  it("Erschöpfung zählt nicht, die Karte eines Bankspielers zählt wie auf dem Platz", () => {
    const bank = kader.find((r) => !Object.values(auswahl).includes(r.id))!;
    const mueder: GameState = {
      ...gameState,
      seasonState: { ...gameState.seasonState, playerAvailabilityState: [{ playerId: bank.playerId, teamId, fatigue: 90, injuryStatus: "healthy" }] as never },
    };
    const slot = slots[0]!;
    expect(platzZahl(baueEchteStaerke({ ...eingabe, gameState: mueder })(bank.id, slot.key)!)).toBeCloseTo(platzZahl(echt(bank.id, slot.key)!), 6);
    const ohneKarten = baueEchteStaerke({ ...eingabe, karten: { d1: { primaer: null, sekundaer: null }, d2: { primaer: null, sekundaer: null } } });
    expect(ohneKarten(bank.id, slot.key)!.schritte.find((s) => s.art === "formkarte")!.delta).toBe(0);
    for (const seite of ["d1", "d2"]) {
      const s0 = slots.find((s) => s.disciplineSide === seite)!;
      expect(echt(bank.id, s0.key)!.schritte.find((s) => s.art === "formkarte")!.delta).toBeGreaterThan(0);
    }
  });

  it("vor der ersten Speicherung zählt die eben gelegte Karte auf der Kachel mit", () => {
    const ohneEntwurf: GameState = {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        lineupDrafts: gameState.seasonState.lineupDrafts!.filter((d) => !(d.teamId === teamId && d.matchdayId === scope.matchdayId)),
        formCardPlans: [],
      },
    };
    const slot = slots.find((s) => s.disciplineSide === "d1")!;
    const a = baueEchteStaerke({ ...eingabe, gameState: ohneEntwurf })(auswahl[slot.key]!, slot.key)!;
    expect(a.schritte.find((s) => s.art === "formkarte")!.delta).toBeGreaterThan(0);
  });

  it("vor der Abgabe (kein gespeicherter Entwurf) zählt die gelegte Karte schon auf jedem Platz (Spieltest 22.12.)", () => {
    const ohneEntwurf: GameState = { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts: gameState.seasonState.lineupDrafts!.filter((d) => d !== entwurf) } };
    const rechner = baueEchteStaerke({ ...eingabe, gameState: ohneEntwurf });
    for (const slot of slots) {
      const aid = auswahl[slot.key]!;
      const karte = (a: ReturnType<typeof rechner>) => a!.schritte.find((s) => s.art === "formkarte")!.delta;
      expect(karte(rechner(aid, slot.key)), slot.key).toBeCloseTo(karte(echt(aid, slot.key)), 6);
      expect(karte(rechner(aid, slot.key)), slot.key).toBeGreaterThan(0);
    }
  });

  it("die Einsatzstufen sind die des Motors (arena-engine/20-03)", () => {
    const motor = readFileSync("arena-engine/20-03-kern-slots-traits-mutator-formkarten.js", "utf8");
    const block = motor.slice(motor.indexOf("const INTENSITAET={"), motor.indexOf("let STUFE="));
    for (const [stufe, punkte] of Object.entries(ARENA_EINSATZ_PUNKTE)) {
      const treffer = new RegExp(`${stufe}:\\s*\\{[^}]*wert:(-?[\\d.]+)`).exec(block);
      expect(Number(treffer?.[1])).toBe(punkte);
    }
  });
});

describe("Aufstellen wählt wie vorher, nur die gezeigte Zahl ist neu", () => {
  const quelle = readFileSync("app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx", "utf8");

  it("„Beste Aufstellung“, „Lücken füllen“ und die Gold-Marke rechnen mit den Platzwerten samt Erschöpfungsabzug", () => {
    expect(quelle).toContain("const werteListe = useMemo(() => [...playerBestSlotSummaryByActivePlayerId.entries()]");
    expect(quelle).toContain("slotWerteJeSpieler: playerBestSlotSummaryByActivePlayerId.entries()");
    expect(quelle).toMatch(/berechneVerteilung\(\{[\s\S]{0,200}werte: werteListe,/);
  });

  it("die Vorschläge je Platz stehen in derselben Reihenfolge", () => {
    expect(quelle).toContain("auswahlWert(b.id, slotKey) - auswahlWert(a.id, slotKey)");
  });
});
