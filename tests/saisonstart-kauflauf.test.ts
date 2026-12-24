/**
 * KI-Kauffenster zum Saisonstart im Nebenprozess (`lib/season/saisonstart-kauflauf.ts`): ein Lauf je Spielstand, solange er
 * rechnet, schreibt der Server nicht (409 statt 500), und nach einem Abbruch ist der Stand wieder frei.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { saisonstartKaufStand, starteSaisonstartKaufNebenlauf } from "@/lib/season/saisonstart-kauflauf";

vi.mock("@/lib/ai/ai-preseason-background-service", async (original) => ({
  ...(await original<typeof import("@/lib/ai/ai-preseason-background-service")>()),
  pruefeKiSaisonstartKaufLauf: () => ({ ok: true, seasonId: "season-2" }),
}));

let saveId: string;

async function speichereUeberDieRoute() {
  const { PUT } = await import("@/app/api/singleplayer-state/route");
  const save = createPersistenceService().getSaveById(saveId)!;
  return PUT(
    new Request("http://localhost/api/singleplayer-state", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ saveId, gameState: save.gameState, expectedSaveVersion: save.gameState.saveVersion ?? 0 }),
    }),
  );
}

beforeAll(() => {
  resetDatabaseForTests();
  saveId = createPersistenceService().bootstrapSingleplayerSave().save.saveId;
}, 60_000);

describe("Saisonstart im Nebenlauf", () => {
  it("sperrt den Spielstand, startet nur einmal und gibt ihn nach einem Abbruch wieder frei", async () => {
    let beende!: (ergebnis: { ok: boolean; fehler: string | null }) => void;
    let melde!: (text: string) => void;
    const starter = vi.fn(({ zeile }: { zeile: (text: string) => void }) => {
      melde = zeile;
      return new Promise<{ ok: boolean; fehler: string | null }>((resolve) => {
        beende = resolve;
      });
    });
    const scope = { room: null, participant: null, activeOwnerId: "user_local" };
    const onFertig = vi.fn();

    const lauf = starteSaisonstartKaufNebenlauf({ saveId, scope, starter, onFertig })!;
    starteSaisonstartKaufNebenlauf({ saveId, scope, starter, onFertig });
    expect(starter).toHaveBeenCalledTimes(1);

    melde("SAISONSTART_SCHRITT 3");
    expect(saisonstartKaufStand(saveId)).toMatchObject({ status: "laeuft", seasonId: "season-2", schritt: 3 });
    const gesperrt = await speichereUeberDieRoute();
    expect(gesperrt.status).toBe(409);
    expect(await gesperrt.json()).toMatchObject({ code: "save_locked", error: expect.stringContaining("KI-Klubs") });
    // Jede andere Schreibroute antwortet ueber dieselbe Stelle: Hinweissatz statt „Stand veraltet".
    let fehler: unknown = null;
    try {
      createPersistenceService().saveSingleplayerState(saveId, createPersistenceService().getSaveById(saveId)!.gameState);
    } catch (error) {
      fehler = error;
    }
    const antwort = koopSchreibkonfliktAntwort(fehler)!;
    expect(antwort.status).toBe(409);
    expect(await antwort.json()).toMatchObject({ code: "save_locked", error: expect.stringContaining("KI-Klubs") });

    beende({ ok: false, fehler: "abgebrochen" });
    await lauf.fertig;
    expect(saisonstartKaufStand(saveId)).toMatchObject({ status: "fehler", fehler: "abgebrochen" });
    expect(onFertig).not.toHaveBeenCalled();
    expect((await speichereUeberDieRoute()).status).toBe(200);
  }, 60_000);
});
