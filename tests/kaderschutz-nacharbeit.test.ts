/**
 * Nacharbeit an PR #2151 (Kaderschutz am Ganz-Blob-PUT), 13.12.:
 * (1) Der Einstellungen-Knopf schreibt Besitz, KI-Automatik, Identitaet und Strategie ueber die Team-Settings-Routen (nicht mehr per Blob):
 *     mit aktivem Schutz geht ein Besitzwechsel und eine KI-Einstellung durch, ein Mitspieler darf keine fremde KI-Einstellung schreiben.
 * (2) Ersteller auf dem Standard-Platz: dieselbe Regel wie im Schreib-Guard (`ownsTeamAsSaveCreatorOnDefaultSlot`).
 * (3) PUT durch die ECHTE Route: Fremd-Schutz zusammen mit Kassen und Ausruestung.
 * Echte Datenbank und Routen; gemockt ist nur die Sitzungs-Identitaet (`lib/auth/session`).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  DEFAULT_ACTIVE_OWNER_ID,
  FRANKY_OWNER_ID,
  RAMONA_OWNER_ID,
  createChrisFrankyTeamControlSetting,
} from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";

let sitzung: string | null = null;
vi.mock("@/lib/auth/session", () => ({
  resolveAuthoritativeWriteOwnerId: async () => sitzung ?? DEFAULT_ACTIVE_OWNER_ID,
  resolveSessionOwnerId: async () => sitzung,
}));

function post(pfad: string, koerper: Record<string, unknown>) {
  return new Request(`http://localhost/api/${pfad}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(koerper),
  });
}

/**
 * Spielstand, den FRANKY angelegt hat: Team 0 liegt (wie bei jedem Solo-Preset) auf dem Standard-Platz user_local, Team 1 gehoert Ramona,
 * Team 2 ist KI. Damit sind zwei menschliche Besitzer da = Mehrspieler-Schutz aktiv.
 */
function baueFrankysSpielstand() {
  const persistence = createPersistenceService();
  const angelegt = persistence.createFreshSeasonOneSave({ name: "Frankys Mehrspieler-Save", ownerId: FRANKY_OWNER_ID });
  const [eigenes, ramonas, ki] = angelegt.gameState.teams;
  const settings = {
    ...angelegt.gameState.seasonState.teamControlSettings,
    [eigenes!.teamId]: createChrisFrankyTeamControlSetting(eigenes!, "chris"),
    [ramonas!.teamId]: createChrisFrankyTeamControlSetting(ramonas!, "ramona"),
    [ki!.teamId]: createChrisFrankyTeamControlSetting(ki!, "ai"),
  };
  const gespeichert = persistence.saveSingleplayerState(angelegt.saveId, {
    ...angelegt.gameState,
    seasonState: { ...angelegt.gameState.seasonState, teamControlSettings: settings },
  });
  return { saveId: gespeichert.saveId, eigenes: eigenes!.teamId, ramonas: ramonas!.teamId, ki: ki!.teamId };
}

function lade(saveId: string): GameState {
  return createPersistenceService().getSaveById(saveId)!.gameState;
}

describe("Kaderschutz-Nacharbeit", () => {
  beforeEach(() => {
    resetDatabaseForTests();
    sitzung = null;
  });

  it("Besitzwechsel per Route (Standard-Besitzer, ohne Raum, Solo-Grenzen): gilt im Spielstand", async () => {
    const { saveId, eigenes, ramonas, ki } = baueFrankysSpielstand();
    sitzung = DEFAULT_ACTIVE_OWNER_ID;
    const { POST } = await import("@/app/api/team-settings/ownership/route");
    const antwort = await POST(post("team-settings/ownership", { saveId, chrisTeamIds: [ki], frankyTeamIds: [], ramonaTeamIds: [] }));
    const antwortKoerper = await antwort.clone().json();
    expect(antwortKoerper.error ?? null).toBeNull();
    expect(antwort.status).toBe(200);
    const nachher = lade(saveId).seasonState.teamControlSettings!;
    expect(nachher[ki]!.controlMode).toBe("manual");
    expect(nachher[ki]!.ownerId).toBe(DEFAULT_ACTIVE_OWNER_ID);
    expect(nachher[ramonas]!.controlMode).toBe("ai");
    expect(nachher[eigenes]!.controlMode).toBe("ai");
  });

  it("KI-Einstellung per Route: Host darf die Automatik eines KI-Teams stellen, ein Mitspieler nicht", async () => {
    const { saveId, ki } = baueFrankysSpielstand();
    const { POST } = await import("@/app/api/team-settings/control/route");

    sitzung = RAMONA_OWNER_ID;
    const fremd = await POST(post("team-settings/control", { saveId, teamId: ki, control: { aiTransferAutoApplyEnabled: true } }));
    expect(fremd.status).toBe(403);
    expect(lade(saveId).seasonState.teamControlSettings![ki]!.aiTransferAutoApplyEnabled).not.toBe(true);

    sitzung = DEFAULT_ACTIVE_OWNER_ID;
    const host = await POST(post("team-settings/control", { saveId, teamId: ki, control: { aiTransferAutoApplyEnabled: true, notes: "Host-Notiz" } }));
    expect(host.status).toBe(200);
    const gespeichert = lade(saveId).seasonState.teamControlSettings![ki]!;
    expect(gespeichert.aiTransferAutoApplyEnabled).toBe(true);
    expect(gespeichert.notes).toBe("Host-Notiz");
    // Besitz-Felder bleiben unberuehrt (kein Weg, sich ueber diese Route ein Team zu nehmen).
    expect(gespeichert.controlMode).toBe("ai");
  });

  it("Ersteller (Franky) darf die Identitaet und das Strategy-Profil seines user_local-Teams schreiben; das Team von Ramona nicht", async () => {
    const { saveId, eigenes, ramonas } = baueFrankysSpielstand();
    sitzung = FRANKY_OWNER_ID;
    const { POST } = await import("@/app/api/team-settings/identity/route");
    const eigen = await POST(post("team-settings/identity", { saveId, teamId: eigenes, identity: { pow: 12 } }));
    expect(eigen.status).toBe(200);
    const fremd = await POST(post("team-settings/identity", { saveId, teamId: ramonas, identity: { pow: 3 } }));
    expect(fremd.status).toBe(403);
  });

  it("Einzelspieler ohne Login (Standard-Besitzer) schreibt weiter alles an seinem Team", async () => {
    const persistence = createPersistenceService();
    const angelegt = persistence.createFreshSeasonOneSave({ name: "Solo ohne Login" });
    const team = angelegt.gameState.teams[0]!;
    persistence.saveSingleplayerState(angelegt.saveId, {
      ...angelegt.gameState,
      seasonState: {
        ...angelegt.gameState.seasonState,
        teamControlSettings: {
          ...angelegt.gameState.seasonState.teamControlSettings,
          [team.teamId]: createChrisFrankyTeamControlSetting(team, "chris"),
        },
      },
    });
    sitzung = null;
    const identity = await import("@/app/api/team-settings/identity/route");
    const control = await import("@/app/api/team-settings/control/route");
    const a = await identity.POST(post("team-settings/identity", { saveId: angelegt.saveId, teamId: team.teamId, identity: { pow: 11 } }));
    const b = await control.POST(post("team-settings/control", { saveId: angelegt.saveId, teamId: team.teamId, control: { notes: "Solo" } }));
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
  });

  it("PUT durch die Route: Fremd-Schutz, Kassen und Ausruestung zusammen; das user_local-Team des Erstellers bleibt schreibbar", async () => {
    const { saveId, eigenes, ramonas, ki } = baueFrankysSpielstand();
    const server = lade(saveId);
    const ausruestungServer = { marker: "server" } as unknown as GameState["ausruestung"];
    createPersistenceService().saveSingleplayerState(saveId, { ...server, ausruestung: ausruestungServer });
    const stand = lade(saveId);

    const client = structuredClone(stand) as GameState;
    client.teams = client.teams.map((t) => {
      if (t.teamId === eigenes) return { ...t, name: "Eigenes (Browser)" };
      if (t.teamId === ramonas) return { ...t, name: "Ramona (Browser)", cash: 999999 };
      if (t.teamId === ki) return { ...t, name: "KI (Browser)" };
      return t;
    });
    client.ausruestung = { marker: "browser" } as unknown as GameState["ausruestung"];

    sitzung = FRANKY_OWNER_ID;
    const { PUT } = await import("@/app/api/singleplayer-state/route");
    const antwort = await PUT(
      new Request("http://localhost/api/singleplayer-state", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ saveId, gameState: client, expectedSaveVersion: stand.saveVersion ?? 0 }),
      }),
    );
    expect(antwort.status).toBe(200);

    const nachher = lade(saveId);
    const name = (id: string) => nachher.teams.find((t) => t.teamId === id)!.name;
    const vorher = (id: string) => stand.teams.find((t) => t.teamId === id)!;
    expect(name(eigenes)).toBe("Eigenes (Browser)");
    expect(name(ramonas)).toBe(vorher(ramonas).name);
    expect(name(ki)).toBe(vorher(ki).name);
    expect(nachher.teams.find((t) => t.teamId === ramonas)!.cash).toBe(vorher(ramonas).cash);
    expect(nachher.ausruestung).toEqual(ausruestungServer);
  });
});
