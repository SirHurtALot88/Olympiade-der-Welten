import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Wer gerade anfragt (Login an): Chris und Franky bekommen ihre je eigene, gefilterte Sicht. */
const sitzung = vi.hoisted(() => ({ ownerId: null as string | null }));
vi.mock("@/lib/auth/session", async (original) => ({
  ...(await original<typeof import("@/lib/auth/session")>()),
  resolveSessionOwnerId: async () => sitzung.ownerId,
}));

import { GET } from "@/app/api/singleplayer-state/route";
import { loadSeedData } from "@/lib/data/dataAdapter";
import type { GameState } from "@/lib/data/olyDataTypes";
import { normalizeLoadedFoundationGameState } from "@/lib/foundation/tabs/foundation-page-module-helpers";
import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { erzeugeStandLader, erzeugeUebernahmeMerker, ladeMitZweitemVersuch } from "@/lib/persistence/stand-delta/client";
import { baueStandManifest, baueStandPatch, vergissStandManifeste } from "@/lib/persistence/stand-delta/manifest";
import { wendeStandPatchAn } from "@/lib/persistence/stand-delta/patch";

/**
 * NUR ÄNDERUNGEN NACHLADEN (Umbauplan Schritt 3). Die eine Zusage: was der Browser aus Grundlage + Änderung zusammensetzt, ist
 * zeichengleich mit dem, was ein vollständiges Laden im selben Augenblick geliefert hätte.
 */

const SAVE_ID = "stand-delta";

function zufall(saat: number) {
  let s = saat >>> 0;
  return (n: number) => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s >>> 8) % n;
  };
}

describe("Änderung bauen und zusammensetzen", () => {
  const grosseListe = (anzahl: number, praefix: string) =>
    Array.from({ length: anzahl }, (_, i) => ({ id: `${praefix}${i}`, wert: i, text: `Eintrag ${praefix} ${i} mit etwas Inhalt` }));

  function ausgangsstand(): Record<string, unknown> {
    return {
      players: grosseListe(60, "p"),
      teams: grosseListe(20, "t"),
      zahl: 1,
      leer: undefined,
      seasonState: {
        records: Object.fromEntries(grosseListe(40, "r").map((e) => [e.id, e])),
        liste: grosseListe(30, "l"),
        ligaDraft: { picks: grosseListe(30, "k"), brett: grosseListe(30, "b"), status: "laeuft" },
      },
    };
  }

  function veraendere(stand: any, wuerfel: (n: number) => number) {
    const s = structuredClone(stand);
    for (let i = 0; i < 6; i += 1) {
      const listen = [s.players, s.teams, s.seasonState.liste, s.seasonState.ligaDraft.picks];
      const liste = listen[wuerfel(listen.length)] as any[];
      const art = wuerfel(10);
      if (art === 0) liste.splice(wuerfel(liste.length), 1);
      else if (art === 1) liste.splice(wuerfel(liste.length), 0, { id: `neu${i}`, wert: wuerfel(100) });
      else if (art === 2) liste.reverse();
      else if (art === 3) liste.push(liste[0]); // doppelter Eintrag
      else if (art === 4) liste[wuerfel(liste.length)].wert = 1000 + i;
      else if (art === 5) s.seasonState.records[`z${i}`] = { neu: i };
      else if (art === 6) delete s.seasonState.records[Object.keys(s.seasonState.records)[0]!];
      else if (art === 7) s.seasonState[`feld${i}`] = liste.slice(0, 3);
      else if (art === 8) {
        // Schlüssel in anderer Reihenfolge (Verzeichnis neu aufgebaut).
        s.seasonState.records = Object.fromEntries(Object.entries(s.seasonState.records).reverse());
      } else s.zahl = s.zahl + 1;
    }
    return s;
  }

  it("der zusammengebaute Text ist zeichengleich mit JSON.stringify", () => {
    const stand = ausgangsstand();
    expect(baueStandManifest(stand).json).toBe(JSON.stringify(stand));
  });

  it("viele zufällige Änderungsfolgen ergeben zeichengleich den neuen Stand", () => {
    for (let saat = 1; saat <= 60; saat += 1) {
      const wuerfel = zufall(saat);
      let server: any = ausgangsstand();
      let manifest = baueStandManifest(server);
      let browser = JSON.parse(manifest.json);
      for (let runde = 0; runde < 4; runde += 1) {
        server = veraendere(server, wuerfel);
        const naechstes = baueStandManifest(server);
        const patch = baueStandPatch(manifest.knoten, naechstes.knoten, server) ?? { o: {} };
        browser = wendeStandPatchAn(browser, JSON.parse(JSON.stringify(patch)));
        expect(JSON.stringify(browser), `Saat ${saat}, Runde ${runde}`).toBe(JSON.stringify(server));
        manifest = naechstes;
      }
    }
  });

  it("unveränderte Einträge bleiben dieselben Objekte", () => {
    const server: any = ausgangsstand();
    const alt = baueStandManifest(server);
    const browser = JSON.parse(alt.json);
    const neuerServer = { ...server, players: server.players.map((p: any, i: number) => (i === 3 ? { ...p, wert: 99 } : p)) };
    const neu = baueStandManifest(neuerServer);
    const patch = baueStandPatch(alt.knoten, neu.knoten, neuerServer)!;
    const ergebnis = wendeStandPatchAn(browser, JSON.parse(JSON.stringify(patch))) as any;
    expect(ergebnis.players[2]).toBe(browser.players[2]);
    expect(ergebnis.players[3]).not.toBe(browser.players[3]);
    expect(ergebnis.seasonState).toBe(browser.seasonState);
    expect(JSON.stringify(patch).length).toBeLessThan(400);
  });

  it("passt die Änderung nicht zur Grundlage, gibt es einen Fehler statt eines falschen Stands", () => {
    expect(() => wendeStandPatchAn([1, 2], { a: [[0, 5]], n: 5 })).toThrow(/stand_patch_passt_nicht/);
    expect(() => wendeStandPatchAn({ a: 1 }, { o: {}, r: ["a", "b"] })).toThrow(/stand_patch_passt_nicht/);
    expect(() => wendeStandPatchAn(undefined, { o: {} })).toThrow(/stand_patch_passt_nicht/);
  });
});

describe("Abkürzen und zweiter Versuch", () => {
  it("abgekürzt wird nur, wenn noch genau der übernommene Stand gezeigt wird", () => {
    const uebernommen = { kasse: 10 };
    const merker = erzeugeUebernahmeMerker<{ kasse: number }>(null, uebernommen);
    merker.merke("k1", uebernommen);
    expect(merker.unveraendert("k1", uebernommen)).toBe(true);
    expect(merker.unveraendert("k2", uebernommen)).toBe(false);
    expect(merker.unveraendert(null, uebernommen)).toBe(false);
    // Im Browser vorgegriffen (Schreiben danach gescheitert) oder ein alter Stand kam zurück: normal übernehmen.
    expect(merker.unveraendert("k1", { ...uebernommen, kasse: 7 })).toBe(false);
    expect(merker.unveraendert("k1", { ...uebernommen })).toBe(false);
  });

  it("gescheitertes Nachladen: einmal wiederholen, dann melden; eine überholte Ladung ist kein Fehler", async () => {
    async function lauf(ergebnisse: Array<"gut" | "fehler" | "ueberholt">, nachladen = true) {
      let rufe = 0;
      const antwort = await ladeMitZweitemVersuch(
        async (meldeFehler) => {
          const art = ergebnisse[rufe++]!;
          if (art === "fehler") meldeFehler();
          return art === "gut" ? "stand" : null;
        },
        () => nachladen,
        async () => {},
      );
      return { ...antwort, rufe };
    }
    expect(await lauf(["gut"])).toEqual({ ergebnis: "stand", fehlgeschlagen: false, rufe: 1 });
    expect(await lauf(["fehler", "gut"])).toEqual({ ergebnis: "stand", fehlgeschlagen: false, rufe: 2 });
    expect(await lauf(["fehler", "fehler"])).toEqual({ ergebnis: null, fehlgeschlagen: true, rufe: 2 });
    expect(await lauf(["ueberholt"])).toEqual({ ergebnis: null, fehlgeschlagen: false, rufe: 1 });
    expect(await lauf(["fehler"], false)).toEqual({ ergebnis: null, fehlgeschlagen: false, rufe: 1 });
  });
});

describe("Nachladen über die Route, Zwei-Spieler", () => {
  let eigen = "";
  let fremd = "";

  beforeEach(() => {
    resetDatabaseForTests();
    vergissStandManifeste();
    sitzung.ownerId = null;
    const repository = createSaveRepository();
    const save = repository.createSaveFromSeed({ saveId: SAVE_ID, name: SAVE_ID, status: "active", seedData: loadSeedData() });
    repository.setActiveSave(SAVE_ID, DEFAULT_ACTIVE_OWNER_ID);
    [eigen, fremd] = [save.gameState.teams[0]!.teamId, save.gameState.teams[1]!.teamId];
    const ctrl = (teamId: string, ownerId: string) => ({ ...save.gameState.seasonState.teamControlSettings![teamId]!, teamId, controlMode: "manual" as const, ownerId, ownerSlot: ownerId });
    aendere((gameState) => ({
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        teamControlSettings: { ...gameState.seasonState.teamControlSettings, [eigen]: ctrl(eigen, DEFAULT_ACTIVE_OWNER_ID), [fremd]: ctrl(fremd, FRANKY_OWNER_ID) },
      },
    }));
  });

  afterEach(() => {
    resetDatabaseForTests();
    vergissStandManifeste();
    vi.unstubAllEnvs();
  });

  function aendere(schritt: (stand: GameState) => GameState) {
    const persistence = createPersistenceService();
    persistence.saveSingleplayerState(SAVE_ID, schritt(persistence.getSaveById(SAVE_ID)!.gameState));
  }

  const setzeKasse = (teamId: string, cash: number) =>
    aendere((stand) => ({ ...stand, teams: stand.teams.map((team) => (team.teamId === teamId ? { ...team, cash } : team)) }));

  async function rufe(owner: string, pfad: string) {
    sitzung.ownerId = owner;
    const antwort = await GET(new Request(`http://localhost${pfad}`));
    const text = await antwort.text();
    return { text, data: JSON.parse(text) as { save: { saveId: string; gameState?: GameState }; stand?: { kennung: string; basis?: string } } };
  }

  const PFAD = `/api/singleplayer-state?saveId=${SAVE_ID}&compact=foundation-initial`;

  /** Der Vergleichswert: vollständiges Laden ohne Kennung (der alte Weg). */
  const vollstaendig = async (owner: string) => JSON.stringify((await rufe(owner, PFAD)).data.save.gameState);

  /** Ein Browser-Fenster eines Mitspielers. `letzter` = was zuletzt über die Leitung ging. */
  function fenster(owner: string) {
    const lader = erzeugeStandLader();
    const protokoll: string[] = [];
    return {
      lader,
      protokoll,
      async lade() {
        const { ergebnis } = await lader.lade(PFAD, SAVE_ID, async (pfad: string) => {
          const roh = await rufe(owner, pfad);
          protokoll.push(roh.text);
          return { ok: true as const, data: roh.data };
        });
        return ergebnis.data.save.gameState!;
      },
    };
  }

  const nurAenderung = (text: string) => text.includes('"delta":');

  it("Chris und Franky bekommen nach Änderungen nur das Geänderte, jeder zeichengleich mit seinem vollen Laden", async () => {
    const chris = fenster(DEFAULT_ACTIVE_OWNER_ID);
    const franky = fenster(FRANKY_OWNER_ID);
    await chris.lade();
    await franky.lade();
    expect(nurAenderung(chris.protokoll[0]!)).toBe(false);

    setzeKasse(eigen, 45.67);
    // Franky verpasst mehrere Änderungen am Stück.
    aendere((stand) => ({ ...stand, rosters: stand.rosters.slice(1) }));
    aendere((stand) => ({ ...stand, transferListings: [...(stand.transferListings ?? [])].reverse() }));
    setzeKasse(fremd, 67.89);

    const chrisStand = await chris.lade();
    const frankyStand = await franky.lade();
    expect(nurAenderung(chris.protokoll.at(-1)!)).toBe(true);
    expect(nurAenderung(franky.protokoll.at(-1)!)).toBe(true);
    expect(JSON.stringify(chrisStand)).toBe(await vollstaendig(DEFAULT_ACTIVE_OWNER_ID));
    expect(JSON.stringify(frankyStand)).toBe(await vollstaendig(FRANKY_OWNER_ID));
    expect(chris.protokoll.at(-1)!.length).toBeLessThan(chris.protokoll[0]!.length / 10);

    // Nebel: die Änderung trägt nie die exakte Kasse des anderen.
    expect(chris.protokoll.at(-1)!).not.toContain('"cash":67.89');
    expect(franky.protokoll.at(-1)!).not.toContain('"cash":45.67');
    expect(frankyStand.teams.find((team) => team.teamId === fremd)!.cash).toBe(67.89);
    expect(chrisStand.teams.find((team) => team.teamId === eigen)!.cash).toBe(45.67);
  });

  it("zweiter Tab, Stand ohne Änderung und Server-Neustart", async () => {
    const tab1 = fenster(DEFAULT_ACTIVE_OWNER_ID);
    const tab2 = fenster(DEFAULT_ACTIVE_OWNER_ID);
    await tab1.lade();
    await tab2.lade();
    setzeKasse(eigen, 12.5);
    expect(JSON.stringify(await tab1.lade())).toBe(await vollstaendig(DEFAULT_ACTIVE_OWNER_ID));
    setzeKasse(eigen, 13.5);
    expect(JSON.stringify(await tab2.lade())).toBe(await vollstaendig(DEFAULT_ACTIVE_OWNER_ID));
    expect(JSON.stringify(await tab1.lade())).toBe(await vollstaendig(DEFAULT_ACTIVE_OWNER_ID));

    const kennung = tab1.lader.kennung();
    await tab1.lade();
    expect(tab1.lader.kennung()).toBe(kennung);
    expect(tab1.protokoll.at(-1)!).toContain('"delta":{"o":{}}');

    vergissStandManifeste();
    setzeKasse(eigen, 14.5);
    const nachNeustart = await tab1.lade();
    expect(nurAenderung(tab1.protokoll.at(-1)!)).toBe(false);
    expect(JSON.stringify(nachNeustart)).toBe(await vollstaendig(DEFAULT_ACTIVE_OWNER_ID));
  });

  it("passt die Grundlage im Browser nicht zur Kennung, wird vollständig geladen", async () => {
    const tab = fenster(DEFAULT_ACTIVE_OWNER_ID);
    const erster = await tab.lade();
    // Grundlage beschädigen: gleiche Kennung, anderer Inhalt.
    tab.lader.merke(SAVE_ID, tab.lader.kennung()!, { ...erster, players: erster.players.slice(0, 3) });
    setzeKasse(eigen, 21);
    aendere((stand) => ({ ...stand, players: stand.players.slice(0, -1) }));
    const warnung = vi.spyOn(console, "warn").mockImplementation(() => {});
    const danach = await tab.lade();
    expect(warnung).toHaveBeenCalled();
    warnung.mockRestore();
    expect(nurAenderung(tab.protokoll.at(-1)!)).toBe(false);
    expect(JSON.stringify(danach)).toBe(await vollstaendig(DEFAULT_ACTIVE_OWNER_ID));
  });

  it("umsortieren im angezeigten Stand verfälscht die nächste Änderung nicht", async () => {
    const tab = fenster(DEFAULT_ACTIVE_OWNER_ID);
    const gezeigt = await tab.lade();
    gezeigt.players.reverse();
    gezeigt.rosters.splice(0, 5);
    setzeKasse(eigen, 31);
    expect(JSON.stringify(await tab.lade())).toBe(await vollstaendig(DEFAULT_ACTIVE_OWNER_ID));
    expect(nurAenderung(tab.protokoll.at(-1)!)).toBe(true);
  });

  it("auch tiefes Schreiben im angezeigten Stand verfälscht die nächste Änderung nicht", async () => {
    aendere((stand) => ({
      ...stand,
      seasonState: {
        ...stand.seasonState,
        ligaDraft: { status: "laeuft", picks: Array.from({ length: 40 }, (_, i) => ({ nummer: i, teamId: eigen, playerId: stand.players[i]!.id })) },
      } as unknown as GameState["seasonState"],
    }));
    const tab = fenster(DEFAULT_ACTIVE_OWNER_ID);
    const gezeigt = await tab.lade();
    const tief = gezeigt as unknown as { seasonState: { ligaDraft: { picks: Array<{ nummer: number }> } }; players: Array<{ name: string }> };
    tief.seasonState.ligaDraft.picks.reverse();
    tief.seasonState.ligaDraft.picks[0]!.nummer = 999;
    tief.players[0]!.name = "verfälscht";
    // Die Änderung trifft dieselbe Liste: die unveränderten Einträge kommen aus der Grundlage.
    aendere((stand) => {
      const draft = (stand.seasonState as unknown as { ligaDraft: { picks: unknown[] } }).ligaDraft;
      return { ...stand, seasonState: { ...stand.seasonState, ligaDraft: { ...draft, picks: [...draft.picks, { nummer: 40 }] } } as unknown as GameState["seasonState"] };
    });
    const danach = await tab.lade();
    expect(nurAenderung(tab.protokoll.at(-1)!)).toBe(true);
    expect(JSON.stringify(danach)).toBe(await vollstaendig(DEFAULT_ACTIVE_OWNER_ID));
    expect(JSON.stringify(danach)).not.toContain("verfälscht");
  });

  it("die Aufbereitung im Browser verändert den geladenen Stand nicht", async () => {
    const tab = fenster(DEFAULT_ACTIVE_OWNER_ID);
    const geladen = await tab.lade();
    const vorher = JSON.stringify(geladen);
    const friere = (wert: unknown) => {
      if (wert && typeof wert === "object") {
        Object.values(wert).forEach(friere);
        Object.freeze(wert);
      }
    };
    friere(geladen);
    normalizeLoadedFoundationGameState(geladen, { compactInitial: true });
    expect(JSON.stringify(geladen)).toBe(vorher);
  });

  it("Schalter OLY_SPIELSTAND_DELTA=aus: keine Kennung, immer alles", async () => {
    vi.stubEnv("OLY_SPIELSTAND_DELTA", "aus");
    const tab = fenster(DEFAULT_ACTIVE_OWNER_ID);
    await tab.lade();
    setzeKasse(eigen, 41);
    const stand = await tab.lade();
    expect(tab.protokoll.every((text) => !nurAenderung(text) && !text.includes('"stand":{'))).toBe(true);
    expect(tab.lader.kennung()).toBeNull();
    expect(stand.teams.find((team) => team.teamId === eigen)!.cash).toBe(41);
  });
});
