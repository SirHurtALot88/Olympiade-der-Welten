/**
 * Ein über den normalen Weg „Neues Spiel“ angelegtes Spiel bekommt die chronischen Leiden wirklich (23.12.).
 *
 * Die Stempel-Tests (`spieler-leiden-stempel.test.ts`) prüfen nur die Stempel-Funktionen. Ob der
 * Anlege-Weg sie auch aufruft und ob der Stempel Schreiben und Laden übersteht, sieht nur dieser Test:
 * Er ruft dieselbe Route wie der Assistent (`POST /api/new-game`, Vorschau und dann Anlegen) und liest
 * den Spielstand danach frisch aus der Datenbank.
 */
import { describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/new-game/route";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { leidenBehandlungAktivFuer } from "@/lib/resolve/leiden-behandlung";
import { spielerLeidenAktivFuer } from "@/lib/resolve/spieler-leiden";

// Der Draft läuft sonst losgelöst im Hintergrund weiter; für den Stempel wird er nicht gebraucht.
vi.mock("@/lib/game/league-setup-draft-service", () => ({ kickoffLeagueSetupDraft: vi.fn() }));

async function anlegen(body: Record<string, unknown>) {
  const antwort = await POST(new Request("http://localhost/api/new-game", { method: "POST", body: JSON.stringify(body) }));
  expect(antwort.status).toBe(200);
  return antwort.json();
}

describe("Neues Spiel über die Route: chronische Leiden sind an", () => {
  it("Battle-Spiel trägt den Stempel nach Anlegen, Laden und erneutem Schreiben", async () => {
    process.env.OLY_APP_SQLITE_PATH = `/tmp/oly-leiden-neues-spiel-${Math.random().toString(36).slice(2)}.sqlite`;
    delete process.env.OLY_SPIELER_LEIDEN;
    delete process.env.OLY_LEIDEN_BEHANDLUNG;
    const persistence = createPersistenceService();
    persistence.bootstrapSingleplayerSave();

    // So schickt es der Assistent: „battle“ ist dort voreingestellt.
    const input = { presetId: "solo_1", gameMode: "battle" };
    const { preview } = await anlegen(input);
    const { result } = await anlegen({ ...input, dryRun: false, confirmToken: preview.confirmToken });

    const geladen = persistence.getSaveById(result.save.saveId)!.gameState;
    const saisonId = geladen.season.id;
    expect(geladen.seasonState.spielerLeiden).toEqual({ seasonId: saisonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(spielerLeidenAktivFuer(geladen)).toBe(true);
    // Behandlung mit Kosten (24.12.) gehört zum neuen Spiel dazu.
    expect(geladen.seasonState.leidenBehandlung).toEqual(geladen.seasonState.spielerLeiden);
    expect(leidenBehandlungAktivFuer(geladen)).toBe(true);
    expect(spielerLeidenAktivFuer(geladen, geladen.season.matchdayIds[0])).toBe(true);

    persistence.saveSingleplayerState(result.save.saveId, geladen);
    expect(spielerLeidenAktivFuer(persistence.getSaveById(result.save.saveId)!.gameState)).toBe(true);
  }, 120_000);
});
