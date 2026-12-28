/**
 * TEIL-SPEICHERN (24.12.): Merken und kleine Klicks schicken nur ihre Änderung. Geprüft gegen die echten Routen und eine echte
 * Datenbank: gleiches Ergebnis wie der alte Weg, nichts verloren bei schnellen Klicks, zwei Tabs, Neuladen, Server-Neustart, im Raum.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { PUT } from "@/app/api/singleplayer-state/route";
import { POST } from "@/app/api/singleplayer-state/teil/route";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ermittleTeilAenderung, mitAltenListen, standInhaltGleich, wendeTeilAenderungAn } from "@/lib/foundation/teil-speichern";
import { sendeTeilAenderung, teamFuerTeil, TeilSpeicherStand } from "@/lib/foundation/teil-speichern-client";
import { istFavorit, leseFavoritenIds, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import { allesOderNichts } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { entsperreSpielstand, sperreSpielstand } from "@/lib/persistence/schreibsperre";
import { getDatabase, resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { reorderTeamTransferWishlist } from "@/lib/scouting/scouting-wishlist-slots";
import { syncWishlistToScoutingWatchlist } from "@/lib/scouting/scouting-watchlist-service";
import { erstelleCoopRaum, schreibKontext } from "@/tests/_helpers/coop-room-harness";

const ZEITGRENZE_MS = 120_000;

const fetchGegenRoute: typeof fetch = async (pfad, init) => POST(new Request(`http://localhost${String(pfad)}`, init));
const lade = (saveId: string) => createPersistenceService().getSaveById(saveId)!.gameState;

function freieSpieler(stand: GameState, anzahl: number) {
  const vergeben = new Set(stand.rosters.map((r) => r.playerId));
  return stand.players.filter((p) => !vergeben.has(p.id)).slice(0, anzahl).map((p) => p.id);
}

/** Wie ein Browser-Tab: geladener Stand, Server-Wissen, Klicks, Senden. */
function oeffneTab(saveId: string, teamId: string, ownerId: string | null = null) {
  const speicher = new TeilSpeicherStand();
  let stand = lade(saveId);
  speicher.uebernimm(stand);
  return {
    speicher,
    get stand() {
      return stand;
    },
    klick(playerId: string, an: boolean) {
      stand = setzeFavorit({ gameState: stand, teamId, ownerId, playerId, an, saveId });
    },
    aendere(aenderung: (s: GameState) => GameState) {
      stand = aenderung(stand);
    },
    neuLaden() {
      ({ stand } = speicher.uebernimmGeladenen(lade(saveId), stand));
    },
    async sende(raum: Parameters<typeof sendeTeilAenderung>[0]["raum"] = null, fetchImpl: typeof fetch = fetchGegenRoute) {
      const offen = speicher.pruefe(stand);
      if (offen?.art !== "teil") return offen?.art ?? "aus";
      const ergebnis = await sendeTeilAenderung({ saveId, teamId: teamFuerTeil(stand, offen.teil)!, teil: offen.teil, raum, fetchImpl });
      if (ergebnis.art === "gespeichert") speicher.bestaetige(offen.teil);
      return ergebnis.art;
    },
  };
}

describe("Teil-Speichern", () => {
  let saveId: string;
  let teamId: string;
  let spieler: string[];

  beforeAll(() => {
    resetDatabaseForTests();
    const save = createPersistenceService().createFreshSeasonOneSave({ name: "Teil-Speichern-Probe" });
    saveId = save.saveId;
    teamId = save.gameState.teams[0]!.teamId;
    const settings = save.gameState.seasonState.teamControlSettings ?? {};
    createPersistenceService().saveSingleplayerState(saveId, {
      ...save.gameState,
      seasonState: {
        ...save.gameState.seasonState,
        teamControlSettings: { ...settings, [teamId]: { ...settings[teamId]!, controlMode: "manual", ownerId: "user_local" } },
      },
    });
    spieler = freieSpieler(lade(saveId), 20);
  }, ZEITGRENZE_MS);

  afterEach(() => vi.unstubAllEnvs());

  it("Merken und Entfernen: der Server landet beim selben Stand wie der Browser", async () => {
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[0]!, true);
    expect(tab.speicher.pruefe(tab.stand)?.art).toBe("teil");
    expect(await tab.sende()).toBe("gespeichert");
    expect(istFavorit(lade(saveId), { teamId }, spieler[0]!)).toBe(true);
    const server = lade(saveId);
    for (const feld of ["transferWishlist", "scoutingWatchlist"] as const) {
      expect(server.seasonState[feld]?.map((e) => e.playerId).sort()).toEqual(tab.stand.seasonState[feld]?.map((e) => e.playerId).sort());
    }
    expect(server.seasonState.scoutIntelByTeamId?.[teamId]?.map((e) => e.playerId).sort()).toEqual(
      tab.stand.seasonState.scoutIntelByTeamId?.[teamId]?.map((e) => e.playerId).sort(),
    );
    expect(tab.speicher.pruefe(tab.stand)?.art).toBe("nichts");

    tab.klick(spieler[0]!, false);
    expect(await tab.sende()).toBe("gespeichert");
    expect(istFavorit(lade(saveId), { teamId }, spieler[0]!)).toBe(false);
  }, ZEITGRENZE_MS);

  it("schnelle Klicks werden gebündelt; an und gleich wieder aus schickt nichts", async () => {
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[1]!, true);
    tab.klick(spieler[1]!, false);
    expect(tab.speicher.pruefe(tab.stand)?.art).toBe("nichts");
    tab.klick(spieler[1]!, true);
    tab.klick(spieler[2]!, true);
    tab.klick(spieler[3]!, true);
    tab.klick(spieler[2]!, false);
    expect(await tab.sende()).toBe("gespeichert");
    const gemerkt = leseFavoritenIds(lade(saveId), { teamId });
    expect([spieler[1], spieler[2], spieler[3]].map((id) => gemerkt.has(id!))).toEqual([true, false, true]);
  }, ZEITGRENZE_MS);

  it("Klick während des Sendens geht in der nächsten Runde mit", async () => {
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[4]!, true);
    const offen = tab.speicher.pruefe(tab.stand);
    if (offen?.art !== "teil") throw new Error("keine Änderung");
    const unterwegs = sendeTeilAenderung({ saveId, teamId, teil: offen.teil, raum: null, fetchImpl: fetchGegenRoute });
    tab.klick(spieler[4]!, false);
    tab.klick(spieler[5]!, true);
    expect((await unterwegs).art).toBe("gespeichert");
    tab.speicher.bestaetige(offen.teil);
    expect(await tab.sende()).toBe("gespeichert");
    const gemerkt = leseFavoritenIds(lade(saveId), { teamId });
    expect([gemerkt.has(spieler[4]!), gemerkt.has(spieler[5]!)]).toEqual([false, true]);
  }, ZEITGRENZE_MS);

  it("Umsortieren der Wunschliste kommt an", async () => {
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[6]!, true);
    tab.klick(spieler[7]!, true);
    await tab.sende();
    tab.aendere((s) =>
      syncWishlistToScoutingWatchlist(
        { ...s, seasonState: { ...s.seasonState, transferWishlist: reorderTeamTransferWishlist(s.seasonState.transferWishlist ?? [], teamId, spieler[6]!, 0) } },
        teamId,
      ),
    );
    expect(await tab.sende()).toBe("gespeichert");
    const rang = (s: GameState) =>
      (s.seasonState.transferWishlist ?? [])
        .filter((e) => e.teamId === teamId)
        .sort((a, b) => (a.priorityRank ?? 0) - (b.priorityRank ?? 0))
        .map((e) => e.playerId);
    expect(rang(lade(saveId))).toEqual(rang(tab.stand));
    expect(rang(lade(saveId))[0]).toBe(spieler[6]);
  }, ZEITGRENZE_MS);

  it("zwei Tabs: keiner überschreibt den anderen, auch nach Neuladen", async () => {
    const a = oeffneTab(saveId, teamId);
    const b = oeffneTab(saveId, teamId);
    a.klick(spieler[8]!, true);
    b.klick(spieler[9]!, true);
    expect(await a.sende()).toBe("gespeichert");
    expect(await b.sende()).toBe("gespeichert");
    const gemerkt = leseFavoritenIds(lade(saveId), { teamId });
    expect([gemerkt.has(spieler[8]!), gemerkt.has(spieler[9]!)]).toEqual([true, true]);
    b.neuLaden();
    expect(istFavorit(b.stand, { teamId }, spieler[8]!)).toBe(true);
    expect(b.speicher.pruefe(b.stand)?.art).toBe("nichts");
  }, ZEITGRENZE_MS);

  it("Server-Neustart: die Änderung bleibt offen, übersteht ein Neuladen und kommt beim nächsten Versuch an (auch doppelt gesendet)", async () => {
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[10]!, true);
    const serverWeg: typeof fetch = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await tab.sende(null, serverWeg)).toBe("spaeter");
    expect(await tab.sende(null, async () => new Response("Bad Gateway", { status: 502 }))).toBe("spaeter");
    expect(istFavorit(lade(saveId), { teamId }, spieler[10]!)).toBe(false);
    tab.neuLaden();
    expect(istFavorit(tab.stand, { teamId }, spieler[10]!)).toBe(true);
    // Antwort verloren: der Server hat schon gespeichert, der Browser schickt noch einmal.
    const antwortVerloren: typeof fetch = async (pfad, init) => {
      await fetchGegenRoute(pfad, init);
      throw new TypeError("fetch failed");
    };
    expect(await tab.sende(null, antwortVerloren)).toBe("spaeter");
    expect(await tab.sende()).toBe("gespeichert");
    expect((lade(saveId).seasonState.transferWishlist ?? []).filter((e) => e.playerId === spieler[10])).toHaveLength(1);
  }, ZEITGRENZE_MS);

  it("ändert sich sonst etwas, gilt der alte Weg über den ganzen Spielstand", () => {
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[11]!, true);
    tab.aendere((s) => ({ ...s, teams: s.teams.map((t) => (t.teamId === teamId ? { ...t, cash: t.cash + 1 } : t)) }));
    expect(tab.speicher.pruefe(tab.stand)?.art).toBe("ganz");
  });

  it("Zurücknehmen einer abgelehnten Änderung lässt nichts Offenes zurück (auch nicht im Scouting-Wissen)", () => {
    const tab = oeffneTab(saveId, teamId);
    const serverWissen = tab.speicher.bekannt!;
    tab.klick(spieler[11]!, true);
    tab.aendere((s) => mitAltenListen(s, serverWissen));
    expect(tab.speicher.pruefe(tab.stand)?.art).toBe("nichts");
  });

  it("Rückweg: OLY_TEIL_SPEICHERN=aus, die Route lehnt ab und der Browser nimmt den alten Weg", async () => {
    vi.stubEnv("OLY_TEIL_SPEICHERN", "aus");
    const vorher = lade(saveId).saveVersion;
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[11]!, true);
    expect(await tab.sende()).toBe("ganz");
    expect(lade(saveId).saveVersion).toBe(vorher);
  });

  it("Zeilen, die nicht zu ihrem Schlüssel passen, werden abgewiesen", async () => {
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[11]!, true);
    const offen = tab.speicher.pruefe(tab.stand);
    if (offen?.art !== "teil") throw new Error("keine Änderung");
    const gefaelscht = {
      ...offen.teil,
      ops: offen.teil.ops.map((op) => ({ ...op, zeilen: op.zeilen.map((z) => ({ ...z, teamId: "anderes-team" })) })),
    };
    const antwort = await fetchGegenRoute("/api/singleplayer-state/teil", { method: "POST", body: JSON.stringify({ saveId, teamId, teil: gefaelscht }) });
    expect(antwort.status).toBe(400);
  });

  it("ein nicht-JSON-Schlüssel bei leeren Zeilen (Entfernen-Op) fällt sauber ab, statt die Route mit SyntaxError abstürzen zu lassen (bug-qk8q0x)", async () => {
    // `zeilen: []` (ein Entfernen) läuft an der Zeilen-Schlüssel-Prüfung in istTeilAenderung() vorbei (every() auf []
    // ist immer wahr) — der Schlüssel selbst bleibt ungeprüft. teilDerOp() rief vor dem Fix ungeschützt JSON.parse(schluessel)
    // auf und ließ eine SyntaxError bis zum generischen 500-Fang durchschlagen.
    const teil = { saisonId: lade(saveId).season.id, ops: [{ liste: "merkliste" as const, schluessel: "franky_remote", zeilen: [] }] };
    const antwort = await fetchGegenRoute("/api/singleplayer-state/teil", { method: "POST", body: JSON.stringify({ saveId, teamId, teil }) });
    expect(antwort.status).not.toBe(500);
    expect(antwort.status).toBe(403);
  });

  /** Etwas, das der Server nebenher bucht (wie ein KI-Kauf): Kasse eines anderen Teams und eine KI-Zeile in der Kaufliste. */
  function kiBucht(stand: GameState): GameState {
    const fremd = stand.teams[1]!;
    return {
      ...stand,
      teams: stand.teams.map((team) => (team.teamId === fremd.teamId ? { ...team, cash: 42.5 } : team)),
      logs: [...stand.logs, { ...stand.logs[0]!, id: "ki-buchung", message: "KI bucht" }],
    };
  }
  const kiHatGebucht = (stand: GameState) => stand.teams[1]!.cash === 42.5 && stand.logs.some((log) => log.id === "ki-buchung");
  const zuruecksetzen = () => {
    const stand = lade(saveId);
    createPersistenceService().saveSingleplayerState(saveId, {
      ...stand,
      teams: stand.teams.map((team, i) => (i === 1 ? { ...team, cash: 1 } : team)),
    });
  };

  it("KI bucht zwischen Klick und Senden: ihre Buchung und der Stern bleiben beide", async () => {
    zuruecksetzen();
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[12]!, true);
    createPersistenceService().saveSingleplayerState(saveId, kiBucht(lade(saveId)));
    expect(await tab.sende()).toBe("gespeichert");
    expect(kiHatGebucht(lade(saveId))).toBe(true);
    expect(istFavorit(lade(saveId), { teamId }, spieler[12]!)).toBe(true);
  }, ZEITGRENZE_MS);

  it("während eines Saisonwechsels (alles oder nichts) wartet der Klick und bricht nichts ab", async () => {
    zuruecksetzen();
    const tab = oeffneTab(saveId, teamId);
    let weiter!: () => void;
    const tor = new Promise<void>((resolve) => (weiter = resolve));
    const lauf = allesOderNichts(saveId, async () => {
      const persistence = createPersistenceService();
      persistence.saveSingleplayerState(saveId, kiBucht(persistence.getSaveById(saveId)!.gameState));
      await tor;
      return "fertig";
    });
    await new Promise((resolve) => setImmediate(resolve));
    tab.klick(spieler[13]!, true);
    expect(await tab.sende()).toBe("spaeter");
    weiter();
    await expect(lauf).resolves.toBe("fertig");
    await new Promise((resolve) => setImmediate(resolve));
    expect(await tab.sende()).toBe("gespeichert");
    expect(kiHatGebucht(lade(saveId))).toBe(true);
    expect(istFavorit(lade(saveId), { teamId }, spieler[13]!)).toBe(true);
  }, ZEITGRENZE_MS);

  it("Schreibsperre (Transferfenster rechnet): der Klick kommt danach an", async () => {
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[14]!, true);
    sperreSpielstand(saveId, "Fenster rechnet");
    expect(await tab.sende()).toBe("spaeter");
    expect(istFavorit(lade(saveId), { teamId }, spieler[14]!)).toBe(false);
    entsperreSpielstand(saveId);
    expect(await tab.sende()).toBe("gespeichert");
    expect(istFavorit(lade(saveId), { teamId }, spieler[14]!)).toBe(true);
  }, ZEITGRENZE_MS);

  it("Abbruch mitten im Schreiben: nichts halb gespeichert, der nächste Versuch klappt", async () => {
    const vorher = lade(saveId);
    const tab = oeffneTab(saveId, teamId);
    tab.klick(spieler[15]!, true);
    // Bricht die Schreib-Transaktion ab, nachdem Kopfzeile und Saisonstand schon geschrieben waren.
    const db = getDatabase();
    db.exec("CREATE TRIGGER abbruch_i BEFORE INSERT ON game_metadata BEGIN SELECT RAISE(ABORT, 'abbruch'); END");
    db.exec("CREATE TRIGGER abbruch_u BEFORE UPDATE ON game_metadata BEGIN SELECT RAISE(ABORT, 'abbruch'); END");
    try {
      expect(await tab.sende()).toBe("spaeter");
    } finally {
      db.exec("DROP TRIGGER abbruch_i");
      db.exec("DROP TRIGGER abbruch_u");
    }
    const danach = lade(saveId);
    expect(danach.saveVersion).toBe(vorher.saveVersion);
    expect(istFavorit(danach, { teamId }, spieler[15]!)).toBe(false);
    expect(danach.seasonState.transferWishlist?.some((e) => e.playerId === spieler[15])).toBeFalsy();
    expect(await tab.sende()).toBe("gespeichert");
    expect(istFavorit(lade(saveId), { teamId }, spieler[15]!)).toBe(true);
  }, ZEITGRENZE_MS);
});

describe("Teil-Speichern im Zwei-Spieler-Raum", () => {
  let saveId: string;
  let raum: ReturnType<typeof erstelleCoopRaum>;

  beforeAll(() => {
    resetDatabaseForTests();
    saveId = createPersistenceService().createFreshSeasonOneSave({ name: "Teil-Speichern-Raum" }).saveId;
    raum = erstelleCoopRaum(saveId);
  }, ZEITGRENZE_MS);

  it("alter Weg: Merken geht im Raum verloren, weil der ganze Spielstand mit 409 abgewiesen wird", async () => {
    const stand = lade(saveId);
    const playerId = freieSpieler(stand, 1)[0]!;
    const gemerkt = setzeFavorit({ gameState: stand, teamId: raum.frankysTeam, playerId, an: true, saveId });
    const antwort = await PUT(
      new Request("http://localhost/api/singleplayer-state", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ saveId, gameState: gemerkt, expectedSaveVersion: stand.saveVersion ?? 0 }),
      }),
    );
    expect(antwort.status).toBe(409);
    expect(((await antwort.json()) as { error: string }).error).toBe("room_save_generic_write_forbidden");
    expect(istFavorit(lade(saveId), { teamId: raum.frankysTeam }, playerId)).toBe(false);
  }, ZEITGRENZE_MS);

  it("beide Spieler merken gleichzeitig, beide Sterne stehen auf dem Server", async () => {
    const [a, b] = freieSpieler(lade(saveId), 3).slice(1);
    const chris = oeffneTab(saveId, raum.chrisTeam, "user_local");
    const franky = oeffneTab(saveId, raum.frankysTeam, "franky_remote_placeholder");
    chris.klick(a!, true);
    franky.klick(b!, true);
    expect(await chris.sende(schreibKontext(raum, raum.chris))).toBe("gespeichert");
    expect(await franky.sende(schreibKontext(raum, raum.franky))).toBe("gespeichert");
    const server = lade(saveId);
    expect(istFavorit(server, { teamId: raum.chrisTeam, ownerId: "user_local" }, a!)).toBe(true);
    expect(istFavorit(server, { teamId: raum.frankysTeam, ownerId: "franky_remote_placeholder" }, b!)).toBe(true);
    expect(istFavorit(server, { teamId: raum.chrisTeam, ownerId: "user_local" }, b!)).toBe(false);
  }, ZEITGRENZE_MS);

  it("Franky darf weder auf Chris' Team noch in Chris' Merkliste schreiben, und ohne Raum-Kontext niemand", async () => {
    const playerId = freieSpieler(lade(saveId), 4)[3]!;
    const fremdesTeam = oeffneTab(saveId, raum.chrisTeam, "user_local");
    fremdesTeam.klick(playerId, true);
    expect(await fremdesTeam.sende(schreibKontext(raum, raum.franky))).toBe("ganz");
    expect(await fremdesTeam.sende(null)).toBe("ganz");

    const fremdeListe = oeffneTab(saveId, raum.frankysTeam, "user_local");
    fremdeListe.klick(playerId, true);
    expect(await fremdeListe.sende(schreibKontext(raum, raum.franky))).toBe("ganz");
    expect(istFavorit(lade(saveId), { teamId: raum.chrisTeam, ownerId: "user_local" }, playerId)).toBe(false);
  }, ZEITGRENZE_MS);
});

describe("Teil-Speichern, reine Funktionen", () => {
  it("zweimal anwenden ist einmal anwenden", () => {
    const basis = {
      season: { id: "season-1" },
      seasonState: {},
      merkliste: [],
      teams: [],
      rosters: [],
      players: [],
    } as unknown as GameState;
    const aktuell = { ...basis, merkliste: [{ art: "team" as const, id: "T1", ownerId: "user_local", angelegtAm: "2026-01-01" }] };
    const offen = ermittleTeilAenderung(basis, aktuell);
    if (offen.art !== "teil") throw new Error("keine Änderung");
    const einmal = wendeTeilAenderungAn(basis, offen.teil);
    expect(standInhaltGleich(einmal, aktuell)).toBe(true);
    expect(wendeTeilAenderungAn(einmal, offen.teil)).toBe(einmal);
  });
});
