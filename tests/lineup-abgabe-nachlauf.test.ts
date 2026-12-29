import { beforeEach, describe, expect, it, vi } from "vitest";

// Die Vorausrechnung läuft NACH der Antwort: hier wird `after` eingesammelt und von Hand ausgelöst.
const nachlauf: (() => void)[] = [];
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (aufgabe: () => void) => nachlauf.push(aufgabe),
}));

const ablauf: string[] = [];
let weiterrechnen = false;

vi.mock("@/lib/persistence/gesammelt-speichern", () => ({
  allesOderNichtsLaeuft: () => weiterrechnen,
  gesammeltSpeichern: (_saveId: string, lauf: () => unknown) => {
    const ergebnis = lauf();
    ablauf.push("geschrieben");
    return ergebnis;
  },
}));
vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => ({
    getSaveById: () => ({ saveId: "save-1", gameState: { gamePhase: "season_active", season: { id: "season-1" }, seasonState: {}, matchdayState: { matchdayId: "matchday-1", status: "open" } } }),
    getSaveVersionMetadata: () => ({ saveVersion: 2, contentSignature: "sig" }),
    saveSingleplayerState: vi.fn(),
  }),
}));
vi.mock("@/lib/lineups/legacy-lineup-local-service", () => ({
  getLocalLegacyLineupDraft: vi.fn(),
  saveLocalLegacyLineupDraft: () => (ablauf.push("aufstellung"), { ok: true, draft: { lineupId: "l", entries: [] }, warnings: [] }),
}));
vi.mock("@/lib/ai/ai-legacy-lineup-batch-apply-service", () => ({
  applyAiLegacyLineupBatchLocally: () => ablauf.push("ki"),
  ergaenzeDelegierteFormkarten: () => undefined,
}));
vi.mock("@/lib/ai/ki-mittelrunde", () => ({ mittelRundeOffen: () => false }));
vi.mock("@/lib/foundation/matchday-resolve-snapshot", () => ({ ensureMatchdayResolveSnapshot: () => ablauf.push("vorausrechnung") }));
vi.mock("@/lib/battle/arena-vorlauf-service", () => ({ kickoffArenaVorlauf: () => ablauf.push("arena-vorlauf") }));
vi.mock("@/lib/room/server-authoritative-write-guard", () => ({ authorizeServerRoomWrite: () => ({ allowed: true, warnings: [] }) }));
vi.mock("@/lib/room/room-gameplay-write-notifier", () => ({ notifyRoomGameplayWrite: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId: async () => "user_local" }));
vi.mock("@/lib/foundation/game-phase-action-policy", () => ({ evaluateGamePhaseAction: () => ({ allowed: true, warnings: [] }) }));

async function abgeben() {
  const { PUT } = await import("@/app/api/lineups/legacy/route");
  return PUT(
    new Request("http://localhost/api/lineups/legacy?saveId=save-1&seasonId=season-1&matchdayId=matchday-1&teamId=A-A", {
      method: "PUT",
      body: JSON.stringify({ entries: [], confirmLock: true }),
    }),
  );
}

describe("Aufstellung abgeben: Vorausrechnung erst nach der Antwort", () => {
  beforeEach(() => {
    nachlauf.length = 0;
    ablauf.length = 0;
    weiterrechnen = false;
    delete process.env.OLY_ABGABE_NACHLAUF;
  });

  it("antwortet, wenn Aufstellung und KI gespeichert sind, und rechnet erst danach", async () => {
    expect((await abgeben()).status).toBe(200);
    expect(ablauf).toEqual(["aufstellung", "ki", "geschrieben"]);
    nachlauf.forEach((aufgabe) => aufgabe());
    expect(ablauf.slice(3)).toEqual(["vorausrechnung", "arena-vorlauf", "geschrieben"]);
  });

  it("zwei Abgaben hintereinander rechnen beide danach, jede auf dem dann gespeicherten Stand", async () => {
    await abgeben();
    await abgeben();
    expect(ablauf).not.toContain("vorausrechnung");
    nachlauf.forEach((aufgabe) => aufgabe());
    expect(ablauf.filter((schritt) => schritt === "vorausrechnung")).toHaveLength(2);
  });

  it("schreibt nicht dazwischen, wenn gerade alles-oder-nichts weitergerechnet wird", async () => {
    await abgeben();
    weiterrechnen = true;
    ablauf.length = 0;
    nachlauf.forEach((aufgabe) => aufgabe());
    expect(ablauf).toEqual([]);
  });

  it("OLY_ABGABE_NACHLAUF=aus rechnet wie bisher vor der Antwort", async () => {
    process.env.OLY_ABGABE_NACHLAUF = "aus";
    await abgeben();
    expect(nachlauf).toHaveLength(0);
    expect(ablauf).toContain("vorausrechnung");
  });
});
