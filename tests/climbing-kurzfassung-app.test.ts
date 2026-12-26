/**
 * CLIMBING-KURZFASSUNG, BEDIENUNG (26.12., docs/design/climbing-kurzfassung-26-12.md Abschnitt 4): die drei Wege in der Vorstellung,
 * die Fassungs-Wahl am Motor und der gemeinsame Raum-Zustand zu zweit (Gastgeber waehlt, Gast folgt).
 */
import { readFileSync } from "node:fs";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ArenaVorstellung } from "@/app/foundation/battle-arena/ArenaVorraum";
import { festeFassung, kurzfassungSpielKennung, liesKurzfassung, setzeKurzfassung, starteVonSelbst, zeigeGanzesSpiel } from "@/app/foundation/battle-arena/arena-kurzfassung";
import type { VorstellungTafel } from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { createRoomArenaState, normalizeRoomArenaState, setRoomArenaKurzfassung, startRoomArena } from "@/lib/room/arena-sync-state";
import { createRoom, joinRoom, setRoomArenaKurzfassungState } from "@/lib/room/room-store";

function tafel(disciplineId: string): VorstellungTafel {
  return {
    disciplineId,
    art: "duell",
    k: 1,
    siegPunkte: 2,
    teams: [],
    slots: [],
    vergleich: [],
    mutatoren: [],
    playoff: false,
    zeilenName: "Slot",
    zeilenHinweis: null,
    kapitaensMoment: null,
  } as unknown as VorstellungTafel;
}

function zeige(disciplineId: string, extra: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    createElement(ArenaVorstellung, {
      disziplinName: disciplineId,
      disziplinNr: 1,
      disziplinAnzahl: 2,
      tafel: tafel(disciplineId),
      hinweis: "Hinweis",
      onStart: () => undefined,
      onGanz: () => undefined,
      onQuickSim: () => undefined,
      quickSimGesperrt: false,
      ...extra,
    }),
  );
}

/** Der Knopf mit dieser Kennung: ganzes Start-Tag und sein Text. */
function knopf(html: string, kennung: string): { tag: string; text: string } | null {
  const treffer = new RegExp(`<button[^>]*data-testid="${kennung}"[^>]*>(.*?)</button>`, "s").exec(html);
  return treffer ? { tag: treffer[0].slice(0, treffer[0].indexOf(">") + 1), text: treffer[1]!.replace(/<[^>]+>/g, "") } : null;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function motorStellen(arena: unknown) {
  vi.stubGlobal("window", { __arena: arena });
}

describe("Vorstellung", () => {
  it("Climbing: Kurzfassung als Hauptknopf, Ganzes Spiel und Nur Ergebnis daneben", () => {
    const html = zeige("climbing");
    expect(knopf(html, "arena-vorstellung-start")!.text).toBe("Kurzfassung ansehendie entscheidenden Szenen, rund 2 Minuten");
    expect(knopf(html, "arena-vorstellung-ganz")!.text).toBe("Ganzes Spiel");
    expect(knopf(html, "arena-vorstellung-quicksim")!.text).toBe("Nur Ergebnis");
  });

  it("andere Disziplinen und ein Motor ohne Kurzfassung: unveraendert", () => {
    for (const html of [zeige("tdm"), zeige("climbing", { kurzfassungFehlt: true })]) {
      expect(knopf(html, "arena-vorstellung-start")!.text).toBe("Zur Arena");
      expect(knopf(html, "arena-vorstellung-quicksim")!.text).toBe("Quick-Sim");
      expect(knopf(html, "arena-vorstellung-ganz")).toBeNull();
    }
  });

  it("Gast: folgt der Wahl des Gastgebers", () => {
    const ganz = zeige("climbing", { festeFassung: "ganz" });
    expect(knopf(ganz, "arena-vorstellung-start")!.text).toBe("Ganzes Spiel ansehen");
    expect(knopf(ganz, "arena-vorstellung-ganz")).toBeNull();
    expect(knopf(zeige("climbing", { festeFassung: "kurz" }), "arena-vorstellung-ganz")!.tag).toContain("disabled");
  });
});

describe("Motor-Vertrag", () => {
  it("ohne Funktion oder nicht verfuegbar: keine Kurzfassung", () => {
    motorStellen(undefined);
    expect(liesKurzfassung()).toBeNull();
    expect(setzeKurzfassung("ganz")).toBe(false);
    motorStellen({ kurzfassung: () => ({ modus: "kurz", verfuegbar: false }) });
    expect(liesKurzfassung()).toBeNull();
  });

  it("Ganzes Spiel: stellt um und startet nur ein noch beendetes Spiel ueber #play neu", () => {
    const kurzfassung = vi.fn(() => ({ modus: "ganz", verfuegbar: true }));
    const motor = { kurzfassung, hudErlebnis: () => ({ done: true }) };
    motorStellen(motor);
    const klick = vi.fn();
    const buehne = { querySelector: () => ({ disabled: false, click: klick }) } as unknown as ParentNode;
    expect(zeigeGanzesSpiel(buehne)).toBe(true);
    expect(kurzfassung).toHaveBeenCalledWith("ganz");
    expect(klick).toHaveBeenCalledTimes(1);
    motor.hudErlebnis = () => ({ done: false });
    zeigeGanzesSpiel(buehne);
    expect(klick).toHaveBeenCalledTimes(1);
  });

  it("Ein Klick genuegt: das Spiel laeuft nach der Vorstellung von selbst an, aber nie doppelt", () => {
    const klick = vi.fn();
    const knopf = { disabled: true, click: klick };
    const buehne = { querySelector: () => knopf } as unknown as ParentNode;
    motorStellen(null);
    expect(starteVonSelbst(buehne)).toBe(false);
    const stand = { done: false, laeuft: false };
    const wahl = { modus: "kurz", verfuegbar: true, bilder: false };
    motorStellen({ hudErlebnis: () => stand, kurzfassung: () => wahl });
    expect(starteVonSelbst(buehne)).toBe(false);
    knopf.disabled = false;
    expect(starteVonSelbst(buehne, true)).toBe(false);
    expect(starteVonSelbst(buehne)).toBe(true);
    expect(klick).toHaveBeenCalledTimes(1);
    stand.laeuft = true;
    expect(starteVonSelbst(buehne)).toBe(true);
    expect(klick).toHaveBeenCalledTimes(1);
  });

  it("Vollflaeche: der Startknopf liegt in der Leiste ueber der Buehne und wird dort gefunden", () => {
    const klick = vi.fn();
    motorStellen({ hudErlebnis: () => ({ done: false, laeuft: false }) });
    vi.stubGlobal("document", { querySelector: (sel: string) => (sel.includes("oly-arena-buehne-bedien") ? { disabled: false, click: klick } : null) });
    try {
      expect(starteVonSelbst({ querySelector: () => null } as unknown as ParentNode)).toBe(true);
    } finally {
      Reflect.deleteProperty(globalThis, "document");
    }
    expect(klick).toHaveBeenCalledTimes(1);
  });
});

describe("zu zweit", () => {
  it("die Wahl gilt nur fuer ihr Spiel; solo waehlt jeder selbst", () => {
    expect(kurzfassungSpielKennung("matchday-3", "climbing")).toBe("matchday-3|climbing");
    expect(festeFassung(null)).toBeNull();
    expect(festeFassung({ folgtGastgeber: false, gastgeberModus: "ganz", melde: null })).toBeNull();
    expect(festeFassung({ folgtGastgeber: true, gastgeberModus: null, melde: null })).toBe("kurz");
    expect(festeFassung({ folgtGastgeber: true, gastgeberModus: "ganz", melde: null })).toBe("ganz");
  });

  it("Raum-Zustand: alte Staende ohne Feld gueltig, die Wahl ueberlebt den Start der Raum-Arena, Unsinn wird verworfen", () => {
    const alt = createRoomArenaState({ saveId: "s" });
    delete alt.kurzfassung;
    expect(normalizeRoomArenaState(alt).kurzfassung).toBeNull();
    const gewaehlt = setRoomArenaKurzfassung({ arenaState: alt, participantId: "h", fuer: "matchday-1|climbing", modus: "ganz" });
    expect(gewaehlt.kurzfassung).toEqual({ fuer: "matchday-1|climbing", modus: "ganz" });
    expect(gewaehlt.version).toBe(alt.version + 1);
    expect(setRoomArenaKurzfassung({ arenaState: gewaehlt, participantId: "h", fuer: "", modus: "kurz" }).version).toBe(gewaehlt.version);
    const gestartet = startRoomArena({
      state: { arenaSyncState: gewaehlt, roomParticipants: [], teamOwnership: [], multiplayerRoom: { saveId: "s", activeSeasonId: null, activeMatchday: 1 } } as never,
      participantId: "h",
    });
    expect(gestartet.kurzfassung).toEqual(gewaehlt.kurzfassung);
  });

  it("nur der Gastgeber darf waehlen", () => {
    const raum = createRoom("socket-kf-a", { displayName: "Gastgeber", preset: "chris_4_rest_ai", saveId: "kurzfassung-test" });
    const gast = joinRoom(raum.room.roomCode, "socket-kf-b", { displayName: "Gast" });
    if (!gast.ok) throw new Error(gast.error);
    expect(setRoomArenaKurzfassungState(raum.room.roomCode, gast.seat.seatToken, "matchday-1|climbing", "ganz").ok).toBe(false);
    const ok = setRoomArenaKurzfassungState(raum.room.roomCode, raum.seat.seatToken, "matchday-1|climbing", "ganz");
    expect(ok.ok && ok.room.state.arenaSyncState.kurzfassung?.modus).toBe("ganz");
  });

  it("der Server-Socket und der Host sind angeschlossen; die zweite Ende-Meldung bucht nicht", () => {
    expect(readFileSync("lib/socket/server.ts", "utf8")).toContain('socket.on("setRoomArenaKurzfassung"');
    const host = readFileSync("app/foundation/battle-arena/FoundationBattleArenaHost.tsx", "utf8");
    const ende = host.slice(host.indexOf("const beimEnde"), host.indexOf('window.addEventListener("oly-arena:ende"'));
    expect(ende.indexOf("wiederholungRef.current")).toBeGreaterThan(0);
    expect(ende.indexOf("wiederholungRef.current")).toBeLessThan(ende.indexOf("onEndeRef.current"));
  });
});
