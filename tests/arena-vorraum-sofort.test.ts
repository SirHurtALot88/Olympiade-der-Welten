/**
 * DER VORRAUM STEHT SOFORT (25.12., Chris: „nach 30-60 sekunden kommt nun der screen mit den teams -> der sollte eigentlich vorher da sein“):
 * die Bögen beider Teams werden einmal geholt und geteilt, ein Fehler meldet sich statt still zu bleiben, fehlende Gegnerzahlen bleiben offen,
 * und der Gebäude-Kontext rechnet die Liga-Beliebtheit nur noch, wenn sie jemand liest.
 */
import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import * as arenaStand from "@/lib/arena/arena-stand";
import { geldGebaeudeKontextFuer } from "@/lib/facilities/geld-gebaeude-kontext";
import { bogenKarte, gemerkteBoegen, holeTeamBogen } from "@/lib/foundation/battle-arena/arena-boegen";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";

const antwort = (playerId: string) => new Response(JSON.stringify({ ok: true, sheets: [{ playerId, attributeSheetStats: { power: 50 } }] }), { status: 200 });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Bögen der Teams", () => {
  it("gleichzeitige Anfragen teilen sich einen Abruf, das Ergebnis steht danach sofort bereit", async () => {
    const abruf = vi.fn(async () => antwort("p1"));
    vi.stubGlobal("fetch", abruf);
    const anfrage = { saveId: "s1", matchdayId: "m1", teamId: "A", requestingTeamId: "A" };
    expect(gemerkteBoegen([anfrage])).toBeNull();
    const [eins, zwei] = await Promise.all([holeTeamBogen(anfrage), holeTeamBogen(anfrage)]);
    expect(abruf).toHaveBeenCalledTimes(1);
    expect(eins).toBe(zwei);
    expect(gemerkteBoegen([anfrage])).toEqual(bogenKarte([eins]));
    // Anderer Spieltag oder ein zweites, noch fehlendes Team: nichts Altes zeigen.
    expect(gemerkteBoegen([{ ...anfrage, matchdayId: "m2" }])).toBeNull();
    expect(gemerkteBoegen([anfrage, { ...anfrage, teamId: "B" }])).toBeNull();
    // Für das Spiel selbst wird immer frisch geholt.
    await holeTeamBogen(anfrage);
    expect(abruf).toHaveBeenCalledTimes(2);
  });

  it("wiederholt einen Aussetzer und meldet erst den dritten Fehlschlag", async () => {
    vi.useFakeTimers();
    const abruf = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", abruf);
    const lauf = holeTeamBogen({ saveId: "s2", matchdayId: "m1", teamId: "A" }).then(
      () => "da",
      () => "gescheitert",
    );
    await vi.runAllTimersAsync();
    expect(await lauf).toBe("gescheitert");
    expect(abruf).toHaveBeenCalledTimes(3);
    abruf.mockImplementation(async () => antwort("p2"));
    expect(await holeTeamBogen({ saveId: "s2", matchdayId: "m1", teamId: "A" })).toHaveLength(1);
  });
});

describe("Gebäude-Kontext", () => {
  it("fragt die Fanbasis der Liga erst, wenn der Fan-Faktor gelesen wird", () => {
    const g = createSingleplayerGameState();
    const stand = vi.spyOn(arenaStand, "holeArenaStand");
    const kontexte = g.teams.map((t) => geldGebaeudeKontextFuer(g, t.teamId));
    expect(stand).not.toHaveBeenCalled();
    for (const k of kontexte) expect(k.fanFaktor).toBeGreaterThan(0);
    expect(stand).toHaveBeenCalled();
  });
});

describe("Verdrahtung", () => {
  const lies = (pfad: string) => readFileSync(pfad, "utf8");
  it("während des Vorlaufs wird nichts vorgerechnet, das den Server aufhält", () => {
    expect(lies("app/foundation/discipline-stage/DisciplineStageArena.tsx")).toContain('!preview || arenaVorlaufStatus === "in_progress"');
  });
  it("Host und Arena-Seite geben dem Vorraum den Weg zum Neuversuch mit", () => {
    expect(lies("app/foundation/battle-arena/FoundationBattleArenaHost.tsx").match(/stoerung=\{stoerung\}/g)).toHaveLength(2);
    expect(lies("app/foundation/discipline-stage/DisciplineStageArena.tsx")).toContain("onErneut={ladeVorraumNeu}");
  });
});
