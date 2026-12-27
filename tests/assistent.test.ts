/**
 * Assistent fuer die Routine (P12, `lib/assistent/`): nur neue Spiele, nur eigene Grenzen, Grenzfaelle bleiben beim Menschen,
 * an die KI abgegebene Bereiche fasst er nicht an.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import { fuehreAssistentAus } from "@/lib/assistent/assistent-lauf";
import {
  assistentFuer,
  assistentinSatz,
  erledigtZeilen,
  geschonteSpielerIds,
  merkeHandStufeBeimAssistenten,
  mitAssistentStand,
  normalisiereVorgaben,
  offeneFaelle,
  wendeSchonungAn,
} from "@/lib/assistent/assistent-stand";
import type { AssistentVorgaben, GameState, RosterEntry, TeamDelegation } from "@/lib/data/olyDataTypes";
import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";

const resolveAuthoritativeWriteOwnerId = vi.fn(async (): Promise<string> => DEFAULT_ACTIVE_OWNER_ID);
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId }));

const ZEIT = 120_000;
const AN: AssistentVorgaben = { reparierenBisC: 30, vertragBisC: 20, vertragSaisons: 2, muedeLeicht: true, anfragenAbProzent: 0 };

let saveId = "";
let teamId = "";
let ausgang: GameState;

function eintrag(gs: GameState, playerId: string, nr: number, contractLength = 1): RosterEntry {
  return {
    id: `assistent-r${nr}`,
    teamId,
    playerId,
    contractLength,
    salary: 1,
    upkeep: 1,
    purchasePrice: 5,
    currentValue: 5,
    joinedSeasonId: gs.season.id,
  } as RosterEntry;
}

beforeAll(() => {
  resetDatabaseForTests();
  const persistence = createPersistenceService();
  saveId = persistence.createFreshSeasonOneSave({ name: "Assistent" }).saveId;
  const gs = persistence.getSaveById(saveId)!.gameState;
  teamId = gs.teams[0]!.teamId;
  // Vier schwache Spieler ohne Klub, auslaufend: sie sind die „kleinen Vertraege“.
  const vergeben = new Set(gs.rosters.map((r) => r.playerId));
  const kader = gs.players
    .filter((p) => !vergeben.has(p.id))
    .sort((a, b) => (a.marketValue ?? 0) - (b.marketValue ?? 0))
    .slice(0, 4)
    .map((p) => p.id);
  const rosters = [...gs.rosters.filter((r) => r.teamId !== teamId), ...kader.map((id, i) => eintrag(gs, id, i))];
  const teamControlSettings = {
    ...gs.seasonState.teamControlSettings,
    [teamId]: { ...gs.seasonState.teamControlSettings?.[teamId], teamId, controlMode: "manual" as const, ownerId: DEFAULT_ACTIVE_OWNER_ID, delegation: null },
  };
  ausgang = stempleSaisonKalenderNeuesSpiel({
    ...gs,
    rosters,
    teams: gs.teams.map((t) => (t.teamId === teamId ? { ...t, cash: 200 } : t)),
    players: gs.players.map((p) => (kader.includes(p.id) ? { ...p, fatigue: 10, trainingMode: "hart" as const } : p)),
    seasonState: {
      ...gs.seasonState,
      saisonKalender: null,
      teamControlSettings,
      teamFacilities: { ...gs.seasonState.teamFacilities, [teamId]: { facilities: { training_center: { level: 1, enabled: true, conditionPct: 40 } } } },
    },
  } as GameState);
}, ZEIT);

const speichere = (gs: GameState) => createPersistenceService().saveSingleplayerState(saveId, gs);
const lies = () => createPersistenceService().getSaveById(saveId)!.gameState;
const vorgabe = (gs: GameState, v: Partial<AssistentVorgaben>) => mitAssistentStand(gs, teamId, { vorgaben: { ...AN, ...v } });
const meine = (gs: GameState) => gs.rosters.filter((r) => r.teamId === teamId);
const zustand = (gs: GameState) => gs.seasonState.teamFacilities![teamId]!.facilities.training_center!.conditionPct;

describe("Vorgaben", () => {
  it("ohne Zutun tut er nichts, unsinnige Werte werden gerastet und geklemmt", () => {
    expect(normalisiereVorgaben(null)).toEqual({ reparierenBisC: 0, vertragBisC: 0, vertragSaisons: 2, muedeLeicht: false, anfragenAbProzent: 0 });
    expect(normalisiereVorgaben({ reparierenBisC: 999, vertragBisC: 1.3, vertragSaisons: 1, muedeLeicht: "ja" })).toEqual({
      reparierenBisC: 30,
      vertragBisC: 1.5,
      vertragSaisons: 2,
      muedeLeicht: false, anfragenAbProzent: 0
    });
  });

  it("gibt es nur in neuen Spielen und nur fuer Menschen-Teams", () => {
    const ohneStempel = { ...ausgang, seasonState: { ...ausgang.seasonState, saisonKalender: null } };
    expect(assistentFuer(ohneStempel, teamId)).toBeNull();
    const kiTeam = ausgang.teams.find((t) => ausgang.seasonState.teamControlSettings?.[t.teamId]?.controlMode !== "manual")!;
    expect(assistentFuer(ausgang, kiTeam.teamId)).toBeNull();
    expect(assistentFuer(ausgang, teamId)).not.toBeNull();
  });
});

describe("Lauf", () => {
  it("repariert und verlaengert innerhalb der Grenzen und berichtet", () => {
    speichere(vorgabe(ausgang, {}));
    const ergebnis = fuehreAssistentAus({ saveId });
    const nachher = lies();
    expect(ergebnis.teams).toBe(1);
    expect(zustand(nachher)).toBe(100);
    const stand = assistentFuer(nachher, teamId)!.stand;
    expect(stand.woche!.repariert.map((r) => r.facilityId)).toEqual(["training_center"]);
    // Jeder auslaufende Vertrag ist entweder verlaengert oder mit Grund beim Menschen, keiner faellt unter den Tisch.
    expect(stand.woche!.verlaengert.length + stand.woche!.offen.filter((o) => o.art === "vertrag").length).toBe(4);
    expect(stand.woche!.verlaengert.length).toBeGreaterThan(0);
    for (const zeile of stand.woche!.verlaengert) {
      expect(zeile.gehaltC).toBeLessThanOrEqual(20);
      expect(meine(nachher).find((r) => r.playerId === zeile.playerId)!.contractLength).toBe(2);
    }
    const zeilen = erledigtZeilen(nachher, stand, { spieler: (id) => id, gebaeude: () => "Trainingszentrum" });
    expect(zeilen[0]).toMatch(/^Trainingszentrum repariert, /);

    // Ein zweiter Lauf in derselben Woche unterschreibt und bucht nichts doppelt.
    const cash = nachher.teams.find((t) => t.teamId === teamId)!.cash;
    fuehreAssistentAus({ saveId });
    expect(lies().teams.find((t) => t.teamId === teamId)!.cash).toBe(cash);
    expect(assistentFuer(lies(), teamId)!.stand.woche!.verlaengert).toEqual(stand.woche!.verlaengert);
  }, ZEIT);

  it("ueber der Grenze bleibt alles beim Menschen", () => {
    speichere(vorgabe(ausgang, { reparierenBisC: 1, vertragBisC: 0.5, muedeLeicht: false }));
    fuehreAssistentAus({ saveId });
    const nachher = lies();
    const stand = assistentFuer(nachher, teamId)!.stand;
    expect(meine(nachher).every((r) => r.contractLength === 1)).toBe(true);
    expect(stand.woche!.verlaengert).toEqual([]);
    expect(offeneFaelle(nachher, teamId, stand).filter((f) => f.grund === "Gehalt über deiner Grenze").length).toBeGreaterThan(0);
  }, ZEIT);

  it("an die KI abgegebene Bereiche fasst er nicht an", () => {
    const delegation: TeamDelegation = { stufe: "voll_ki" };
    const alle = ausgang.seasonState.teamControlSettings!;
    speichere(
      vorgabe({ ...ausgang, seasonState: { ...ausgang.seasonState, teamControlSettings: { ...alle, [teamId]: { ...alle[teamId]!, delegation } } } }, {}),
    );
    fuehreAssistentAus({ saveId });
    const nachher = lies();
    expect(zustand(nachher)).toBe(40);
    expect(meine(nachher).every((r) => r.contractLength === 1)).toBe(true);
    expect(geschonteSpielerIds(nachher, assistentFuer(nachher, teamId)!.stand)).toEqual([]);
  }, ZEIT);

  it("ohne Vorgaben ist der Lauf ein No-Op", () => {
    speichere(ausgang);
    expect(fuehreAssistentAus({ saveId })).toEqual({ teams: 0, repariert: 0, verlaengert: 0 });
    expect(zustand(lies())).toBe(40);
  }, ZEIT);
});

describe("muede trainieren leicht", () => {
  const spieler = () => meine(ausgang)[0]!.playerId;
  const mitMuedigkeit = (gs: GameState, fatigue: number) => ({ ...gs, players: gs.players.map((p) => (p.id === spieler() ? { ...p, fatigue } : p)) });
  const stufe = (gs: GameState) => gs.players.find((p) => p.id === spieler())!.trainingMode;
  const geschont = (gs: GameState) => geschonteSpielerIds(gs, assistentFuer(gs, teamId)!.stand);

  it("stellt Muede auf leicht und Frische zurueck auf den Plan", () => {
    const muede = wendeSchonungAn(mitMuedigkeit(vorgabe(ausgang, {}), 70), teamId);
    expect(stufe(muede)).toBe("leicht");
    expect(geschont(muede)).toEqual([spieler()]);
    const frisch = wendeSchonungAn(mitMuedigkeit(muede, 20), teamId);
    expect(stufe(frisch)).toBe("hart");
    expect(geschont(frisch)).toEqual([]);
  });

  it("der Mensch behaelt recht, bis der Spieler wieder frisch ist", () => {
    const muede = wendeSchonungAn(mitMuedigkeit(vorgabe(ausgang, {}), 70), teamId);
    const vonHand = merkeHandStufeBeimAssistenten(
      { ...muede, players: muede.players.map((p) => (p.id === spieler() ? { ...p, trainingMode: "mittel" as const } : p)) },
      teamId,
      spieler(),
    );
    const danach = wendeSchonungAn(vonHand, teamId);
    expect(stufe(danach)).toBe("mittel");
    expect(geschont(danach)).toEqual([]);
    const frisch = wendeSchonungAn(mitMuedigkeit(danach, 20), teamId);
    expect(stufe(frisch)).toBe("mittel");
    expect(stufe(wendeSchonungAn(mitMuedigkeit(frisch, 70), teamId))).toBe("leicht");
  });

  it("ausgeschaltet gibt er sofort alles zurueck", () => {
    const muede = wendeSchonungAn(mitMuedigkeit(vorgabe(ausgang, {}), 70), teamId);
    const aus = wendeSchonungAn(mitAssistentStand(muede, teamId, { ...assistentFuer(muede, teamId)!.stand, vorgaben: { ...AN, muedeLeicht: false } }), teamId);
    expect(stufe(aus)).toBe("hart");
  });
});

describe("der Satz der Assistentin", () => {
  it("passt zur Lage", () => {
    expect(assistentinSatz({ aktiv: false, erledigt: 0, offen: [] })).toMatch(/Grenzen/);
    expect(assistentinSatz({ aktiv: true, erledigt: 2, offen: [] })).toBe("Alles Kleine ist erledigt.");
    expect(assistentinSatz({ aktiv: true, erledigt: 2, offen: [{ art: "vertrag", name: "Runenhuhn" }] })).toBe("Alles Kleine ist erledigt. Runenhuhn will dich selbst sprechen.");
    const drei = [1, 2, 3].map((i) => ({ art: "vertrag" as const, name: `S${i}` }));
    expect(assistentinSatz({ aktiv: true, erledigt: 0, offen: drei })).toBe("Drei Verträge gehören dir selbst.");
  });
});

describe("POST /api/assistent", () => {
  async function sende(team: string, vorgaben: unknown) {
    const { POST } = await import("@/app/api/assistent/route");
    const antwort = await POST(
      new Request("http://localhost/api/assistent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ saveId, teamId: team, vorgaben }),
      }),
    );
    return { status: antwort.status, body: await antwort.json() };
  }

  it("speichert Grenzen nur fuers eigene Team und unterschreibt beim Klick nichts", async () => {
    speichere(ausgang);
    const ok = await sende(teamId, { ...AN, muedeLeicht: false });
    expect(ok.status).toBe(200);
    expect(lies().seasonState.assistent![teamId]!.vorgaben.vertragBisC).toBe(20);
    expect(meine(lies()).every((r) => r.contractLength === 1)).toBe(true);
    expect(zustand(lies())).toBe(40);

    resolveAuthoritativeWriteOwnerId.mockResolvedValueOnce("fremder_mensch");
    const fremd = await sende(teamId, { ...AN, vertragBisC: 1 });
    expect(fremd.status).toBeGreaterThanOrEqual(400);
    expect(lies().seasonState.assistent![teamId]!.vorgaben.vertragBisC).toBe(20);
  }, ZEIT);
});
