/**
 * Ende einer Kalenderwoche im Nebenprozess (`lib/season/wochen-nebenlauf.ts`): Sperre während des Laufs, frei nach Erfolg und
 * Fehler, alter Weg nur, wenn nichts geschrieben wurde, nie ein zweites Rechnen.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import { GET as versionGet } from "@/app/api/singleplayer-state/version/route";
import { beginneLauf, wochenLaufSchluessel } from "@/lib/season/laufende-laeufe";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { entsperreSpielstand, schreibsperreGrund } from "@/lib/persistence/schreibsperre";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { rechneWocheImNebenlauf, WOCHEN_LAUF_MELDUNG, wochenNebenlaufAktiv } from "@/lib/season/wochen-nebenlauf";

const woche = { art: "winterpause", imBlock: 1 } as const;
let saveId: string;
const version = () => createSaveRepository().getSaveVersionMetadata(saveId)!.saveVersion;

/** Schreibt wie das Kind: an der Sperre dieses Prozesses vorbei (das Kind hat sie nicht). */
function schreibeWieDasKind() {
  entsperreSpielstand(saveId);
  const save = createPersistenceService().getSaveById(saveId)!;
  createSaveRepository().saveGameState({ saveId, gameState: { ...save.gameState, saveVersion: (save.gameState.saveVersion ?? 0) + 1 } });
}

beforeAll(() => {
  resetDatabaseForTests();
  saveId = createPersistenceService().bootstrapSingleplayerSave().save.saveId;
}, 60_000);

describe("Wochenende im Nebenlauf", () => {
  it("ist außerhalb der Produktion aus und lässt sich abschalten", async () => {
    expect(wochenNebenlaufAktiv({ NODE_ENV: "production" })).toBe(true);
    expect(wochenNebenlaufAktiv({ NODE_ENV: "production", OLY_WOCHEN_NEBENLAUF: "aus" })).toBe(false);
    expect(wochenNebenlaufAktiv({ NODE_ENV: "test" })).toBe(false);
    expect(await rechneWocheImNebenlauf({ saveId, woche })).toBeNull();
  });

  it("sperrt den Spielstand während des Laufs und gibt die Meldungen zurück", async () => {
    let waehrend: string | null = null;
    const meldungen = await rechneWocheImNebenlauf({
      saveId,
      woche,
      starter: async () => {
        waehrend = schreibsperreGrund(saveId);
        return { ok: true, fehler: null, meldungen: ["x"] };
      },
    });
    expect(waehrend).toBe(WOCHEN_LAUF_MELDUNG);
    expect(meldungen).toEqual(["x"]);
    expect(schreibsperreGrund(saveId)).toBeNull();
  });

  it("nimmt den alten Weg, wenn das Kind scheitert oder wirft, ohne geschrieben zu haben", async () => {
    expect(await rechneWocheImNebenlauf({ saveId, woche, starter: async () => ({ ok: false, fehler: "abgebrochen" }) })).toBeNull();
    expect(await rechneWocheImNebenlauf({ saveId, woche, starter: () => Promise.reject(new Error("kein Prozess")) })).toBeNull();
    expect(schreibsperreGrund(saveId)).toBeNull();
  });

  it("rechnet nicht noch einmal, wenn das Kind geschrieben hat und erst danach stirbt", async () => {
    const starter = vi.fn(async () => {
      schreibeWieDasKind();
      return { ok: false, fehler: "abgebrochen (Code null)" };
    });
    expect(await rechneWocheImNebenlauf({ saveId, woche, starter })).toEqual([]);
    expect(starter).toHaveBeenCalledTimes(1);
    expect(schreibsperreGrund(saveId)).toBeNull();
  });

  it("rechnet wirklich im Kind, schreibt einmal und lässt den Server frei", async () => {
    // Ein Mensch mit auslaufenden Verträgen: die Winterwoche notiert seine Zeilen, es gibt also etwas zu schreiben.
    const persistence = createPersistenceService();
    const { gameState } = persistence.getSaveById(saveId)!;
    const teamId = gameState.teams[0]!.teamId;
    persistence.saveSingleplayerState(saveId, {
      ...gameState,
      rosters: gameState.rosters.map((r) => (r.teamId === teamId ? { ...r, contractLength: 1 } : r)),
      seasonState: {
        ...gameState.seasonState,
        teamControlSettings: { ...gameState.seasonState.teamControlSettings, [teamId]: { teamId, controlMode: "manual" } as never },
      },
    });
    vi.stubEnv("OLY_WOCHEN_NEBENLAUF", "an");
    vi.stubEnv("OLY_WOCHEN_NEBENLAUF_MIN_FREI_MB", "0");
    const vorher = version()!;
    let takte = 0;
    const puls = setInterval(() => (takte += 1), 20);
    try {
      expect(await rechneWocheImNebenlauf({ saveId, woche })).toEqual([]);
    } finally {
      clearInterval(puls);
      vi.unstubAllEnvs();
    }
    expect(version()).toBe(vorher + 1);
    expect(createPersistenceService().getSaveById(saveId)!.gameState.seasonState.winterpause).toBeDefined();
    expect(takte).toBeGreaterThan(5);
    expect(schreibsperreGrund(saveId)).toBeNull();
  }, 180_000);

  it("sagt den Browsern, dass die Woche noch rechnet, damit sie den halben Stand nicht zeigen", async () => {
    const rechnet = async () =>
      ((await (await versionGet(new Request(`http://localhost/api/singleplayer-state/version?saveId=${saveId}`))).json()) as { wocheRechnet: boolean }).wocheRechnet;
    const frei = beginneLauf(wochenLaufSchluessel(saveId));
    expect(await rechnet()).toBe(true);
    frei?.();
    expect(await rechnet()).toBe(false);
  });
});
