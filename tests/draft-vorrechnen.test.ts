/**
 * DRAFT VORRECHNEN (24.12.): während der Mensch überlegt, rechnet der Server die KI-Züge nach seinem ausgewählten Pick vor und der echte
 * Lauf übernimmt sie (`draft-lauf-uebernahme.ts`) oder schlägt wenigstens die Bewertungen nach.
 * Gepinnt: mit und ohne Vorrechnen dieselben Picks und Kassen; das Vorrechnen schreibt nichts; ein anderer Pick oder ein anderer
 * Schreibvorgang dazwischen nutzt nichts davon; und die Bewertung eines KI-Teams liest die Konditionen des Menschen nicht (sonst dürfte
 * ein ausgehandeltes Gehalt die vorgerechneten Werte nicht treffen).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

const DB = path.join(os.tmpdir(), `oly-draft-vorrechnen-${process.pid}-${Date.now()}.sqlite`);
const REGELN = { maxRunden: 2, maxPicksJeTeam: 2 };

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let ki: typeof import("@/lib/draft/liga-draft-ki");
let modell: typeof import("@/lib/draft/liga-draft-modell");
let rechnen: typeof import("@/lib/draft/draft-vorrechnen");
let speicher: typeof import("@/lib/draft/draft-vorrechnen-speicher");
let uebernahme: typeof import("@/lib/draft/draft-lauf-uebernahme");

let saveId = "";
let team = "";
let vorschlag: string[] = [];
/** Der Stand, an dem der Mensch am Zug ist. */
let amZug: GameState;

const lade = (): GameState => persistence.getSaveById(saveId)!.gameState;
const zurueck = () => {
  speicher.verwirfDraftVorrechnung();
  persistence.saveSingleplayerState(saveId, { ...amZug, saveVersion: lade().saveVersion }, { restoresPreviousState: true });
};

/** Pick des Menschen und alle KI-Züge danach, als vergleichbare Zeilen. */
function spieleWeiter(playerId: string) {
  dienst.bucheMenschPick({ persistence, saveId, teamId: team, playerId });
  dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 });
  const stand = lade();
  return {
    verlauf: stand.seasonState.ligaDraft!.verlauf.map((e) => [e.teamId, e.art, e.playerId ?? null, e.abloese ?? null, e.gehalt ?? null, e.grund ?? null, e.top3 ?? null]),
    kassen: stand.teams.map((t) => [t.teamId, t.cash]),
  };
}

function seit(vorher: { getroffen: number; gerechnet: number }) {
  const jetzt = speicher.draftVorrechnungZaehler();
  return { getroffen: jetzt.getroffen - vorher.getroffen, gerechnet: jetzt.gerechnet - vorher.gerechnet };
}
const merke = () => ({ ...speicher.draftVorrechnungZaehler() });

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  process.env.OLY_DRAFT_VORRECHNEN_MIN_FREI_MB = "0";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  ki = await import("@/lib/draft/liga-draft-ki");
  modell = await import("@/lib/draft/liga-draft-modell");
  rechnen = await import("@/lib/draft/draft-vorrechnen");
  speicher = await import("@/lib/draft/draft-vorrechnen-speicher");
  uebernahme = await import("@/lib/draft/draft-lauf-uebernahme");
  const { baueLigaDraftAnsicht } = await import("@/lib/draft/liga-draft-ansicht");
  persistence = createPersistenceService();

  const frisch = persistence.createFreshSeasonOneSave({ name: "vorrechnen" });
  saveId = frisch.saveId;
  team = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[team] = { ...settings[team]!, controlMode: "manual", ownerId: "user_local" };
  // Wie ein neu angelegtes Spiel: Vertragslänge, Handgeld und damit der Verhandlungstisch im Draft gelten.
  const neu = { seasonId: frisch.gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } as never;
  persistence.saveSingleplayerState(saveId, {
    ...frisch.gameState,
    seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings, draftLaufzeit: neu, handgeldRegel: neu, handgeldAufschlag: neu, draftVerhandlung: undefined },
  });
  dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [team], regeln: REGELN });
  expect(dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 }).halt).toBe("mensch_am_zug");
  // Die ersten Schreibvorgänge über die Route gleichen den frischen Stand an (Strategieprofile); in einem gespielten Stand ist das längst geschehen.
  await protokolliere(lade().players[0]!.id, lade());
  await protokolliere(lade().players[1]!.id, lade());
  amZug = lade();
  expect(dienst.draftVerhandlungsLage(amZug, team, amZug.players[0]!.id)).not.toBeNull();
  vorschlag = baueLigaDraftAnsicht({ gameState: amZug, saveId, betrachterTeamId: team, vorschau: 0 })!.mein!.vorschlag;
}, 240_000);

afterAll(() => {
  speicher.verwirfDraftVorrechnung();
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  delete process.env.OLY_DRAFT_VORRECHNEN_MIN_FREI_MB;
  delete process.env.OLY_DRAFT_LAUF_UEBERNEHMEN;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Draft vorrechnen", () => {
  it("gleiches Ergebnis wie ohne Vorrechnen, alle Bewertungen nachgeschlagen; anderer Pick und fremder Schreibvorgang nutzen nichts", async () => {
    const ohne = spieleWeiter(vorschlag[0]!);
    zurueck();

    const kennung = speicher.draftStandKennung(saveId);
    expect(rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! })).toBe(true);
    await rechnen.draftVorrechnungFertig();
    // Vorrechnen schreibt nichts.
    expect(speicher.draftStandKennung(saveId)).toBe(kennung);
    const vorgerechnet = speicher.laufendeDraftVorrechnung()!.bewertungen.size;
    expect(vorgerechnet).toBeGreaterThan(0);
    let vorher = merke();
    expect(spieleWeiter(vorschlag[0]!)).toEqual(ohne);
    // Statt je Zug nachzuschlagen, wird der fertige Lauf übernommen.
    expect(seit(vorher)).toEqual({ getroffen: 0, gerechnet: 0 });
    expect(speicher.draftVorrechnungZaehler().uebernommen - vorher.uebernommen).toBe(vorgerechnet);

    // Die Preisfrage direkt vor dem Pick (so macht es die Seite) schreibt zwar, lässt das Vorgerechnete aber gelten.
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    await rechnen.draftVorrechnungFertig();
    dienst.frageDraftPreis({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    vorher = merke();
    expect(spieleWeiter(vorschlag[0]!)).toEqual(ohne);
    expect(seit(vorher)).toEqual({ getroffen: 0, gerechnet: 0 });
    expect(speicher.draftVorrechnungZaehler().uebernommen - vorher.uebernommen).toBe(vorgerechnet);

    // Anderer Pick als angenommen.
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    await rechnen.draftVorrechnungFertig();
    vorher = merke();
    spieleWeiter(vorschlag[1]!);
    expect(seit(vorher).getroffen).toBe(0);
    expect(seit(vorher).gerechnet).toBeGreaterThan(0);

    // Dazwischen ändert jemand den Spielstand (Merkliste): das Vorgerechnete wird verworfen.
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    await rechnen.draftVorrechnungFertig();
    dienst.setzeDraftWunschliste({ persistence, saveId, teamId: team, playerId: vorschlag[1]!, an: true });
    vorher = merke();
    spieleWeiter(vorschlag[0]!);
    expect(seit(vorher)).toEqual({ getroffen: 0, gerechnet: 0 });
    expect(speicher.laufendeDraftVorrechnung()).toBeNull();
  }, 600_000);

  it("das Protokoll vom Verhandlungstisch (Route) lässt das Vorgerechnete gelten", async () => {
    zurueck();
    const ohne = spieleWeiter(vorschlag[0]!);
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    await rechnen.draftVorrechnungFertig();
    const vorgerechnet = speicher.laufendeDraftVorrechnung()!.bewertungen.size;
    const kennung = speicher.draftStandKennung(saveId);
    const { POST } = await import("@/app/api/singleplayer-state/route");
    const spieler = amZug.players.find((p) => p.id === vorschlag[0])!;
    const antwort = await POST(
      new Request("http://test/api/singleplayer-state?source=sqlite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "contract-negotiation-outcome",
          saveId,
          activeManagerTeamId: team,
          status: "accepted_pending_confirm",
          summary: { team: { id: team }, player: { id: spieler.id, name: spieler.name }, contractLength: 2 },
        }),
      }),
    );
    expect(antwort.status).toBe(200);
    // Geschrieben wurde wirklich, nur bleibt die Vorrechnung am neuen Stand.
    expect(speicher.draftStandKennung(saveId)).not.toBe(kennung);
    const vorher = merke();
    expect(spieleWeiter(vorschlag[0]!)).toEqual(ohne);
    expect(seit(vorher)).toEqual({ getroffen: 0, gerechnet: 0 });
    expect(speicher.draftVorrechnungZaehler().uebernommen - vorher.uebernommen).toBe(vorgerechnet);
  }, 600_000);

  it("nur für das Team am Zug", () => {
    zurueck();
    const fremd = amZug.teams.find((t) => t.teamId !== team)!.teamId;
    expect(rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: fremd, playerId: vorschlag[0]! })).toBe(false);
  });

  it("die KI-Bewertung liest Gehalt und Länge im Vertrag des Menschen nicht", () => {
    zurueck();
    dienst.bucheMenschPick({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    const stand = lade();
    const draft = stand.seasonState.ligaDraft!;
    const zug = modell.werIstDran(draft)!;
    expect(zug.automatisch).toBe(true);
    const anders: GameState = {
      ...stand,
      rosters: stand.rosters.map((r) => (r.teamId === team ? { ...r, salary: (r.salary ?? 0) * 3 + 5, contractLength: 5 } : r)),
      transferHistory: stand.transferHistory.map((t) => (t.playerId === vorschlag[0] ? { ...t, salary: (t.salary ?? 0) * 3 + 5, contractLength: 5 } : t)),
    };
    // Mehrere Teams: jede Liga und jede Kasse soll vorkommen.
    for (const teamId of Object.keys(draft.teams).filter((id) => id !== team).slice(0, 8)) {
      expect(ki.bewerteKiPick({ gameState: anders, saveId, draft, teamId, topN: 3 })).toEqual(ki.bewerteKiPick({ gameState: stand, saveId, draft, teamId, topN: 3 }));
    }
  }, 240_000);
});

/** Der ganze Spielstand; Kennungen nach Reihenfolge ihres Auftretens ersetzt (so fiele auch ein falscher Verweis auf), Zeiten und Version weg. */
function ganzerStand(): unknown {
  const kennungen = new Map<string, string>();
  const nenne = (uuid: string) => kennungen.get(uuid) ?? kennungen.set(uuid, `uuid-${kennungen.size}`).get(uuid)!;
  return JSON.parse(
    JSON.stringify(lade(), (feld, wert) =>
      /^(saveVersion|happenedAt|zeit|aktualisiertAm|updatedAt|createdAt|at)$/.test(feld)
        ? "_"
        : typeof wert === "string"
          ? feld === "contentSignature"
            ? wert.split("|").filter((_, teil) => teil !== 2).join("|") // enthält die saveVersion
            : wert.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, nenne).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "_").replace(/^(wishlist-.+)-\d{13}$/, "$1")
          : wert,
    ),
  );
}

type Konditionen = import("@/lib/draft/draft-vorrechnen").DraftKonditionen;

/** Das Protokoll, das der Verhandlungstisch vor dem Pick schreibt. */
async function protokolliere(playerId: string, stand: GameState = amZug) {
  const { POST } = await import("@/app/api/singleplayer-state/route");
  const spieler = stand.players.find((p) => p.id === playerId)!;
  const antwort = await POST(
    new Request("http://test/api/singleplayer-state?source=sqlite", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "contract-negotiation-outcome",
        saveId,
        activeManagerTeamId: team,
        status: "accepted_pending_confirm",
        summary: { team: { id: team }, player: { id: spieler.id, name: spieler.name }, contractLength: 2 },
      }),
    }),
  );
  expect(antwort.status).toBe(200);
}

type Ablauf = {
  konditionen?: Konditionen;
  idempotencyKey?: string;
  protokoll?: boolean;
  /** Ohne: kein Vorrechnen. Zahl: nach so vielen Zügen picken (Teilstand). */
  vorrechnen?: "ganz" | number;
};

async function ablauf({ konditionen, idempotencyKey, protokoll, vorrechnen }: Ablauf) {
  zurueck();
  const playerId = vorschlag[0]!;
  if (vorrechnen != null) {
    expect(rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId, konditionen })).toBe(true);
    if (vorrechnen === "ganz") await rechnen.draftVorrechnungFertig();
    else while ((speicher.laufendeDraftVorrechnung()?.lauf?.zuege ?? 0) < vorrechnen) await new Promise((r) => setTimeout(r, 1));
  }
  if (protokoll) await protokolliere(playerId);
  const zaehler = merke();
  dienst.bucheMenschPick({ persistence, saveId, teamId: team, playerId, idempotencyKey, ...konditionen });
  const { eintraege } = dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 });
  return { stand: ganzerStand(), zuege: eintraege.length, uebernommen: speicher.draftVorrechnungZaehler().uebernommen - zaehler.uebernommen };
}

/** Ein verhandeltes Gehalt, das von der Forderung abweicht. */
function verhandelt(faktor: number): Konditionen {
  const spieler = amZug.players.find((p) => p.id === vorschlag[0])!;
  return { contractLength: 2, verhandelt: { offeredSalary: Math.round((spieler.displaySalary ?? 5) * faktor * 100) / 100 } };
}

describe("Draft: vorgerechneten KI-Lauf übernehmen", () => {
  const faelle: Array<[string, () => Ablauf]> = [
    ["zu Festkonditionen", () => ({})],
    ["mit verhandeltem Gehalt", () => ({ konditionen: verhandelt(1.3) })],
    ["mit Protokoll vom Verhandlungstisch dazwischen", () => ({ konditionen: verhandelt(1.3), protokoll: true })],
    ["mit idempotencyKey", () => ({ konditionen: verhandelt(1.2), idempotencyKey: "klick-1" })],
  ];
  it.each(faelle)("gleicher ganzer Spielstand: %s", async (_name, fall) => {
    const ohne = await ablauf(fall());
    const mit = await ablauf({ ...fall(), vorrechnen: "ganz" });
    expect(mit.uebernommen).toBe(ohne.zuege);
    expect(mit.stand).toEqual(ohne.stand);
    process.env.OLY_DRAFT_LAUF_UEBERNEHMEN = "aus";
    const aus = await ablauf({ ...fall(), vorrechnen: "ganz" });
    delete process.env.OLY_DRAFT_LAUF_UEBERNEHMEN;
    expect(aus.uebernommen).toBe(0);
    expect(aus.stand).toEqual(ohne.stand);
  }, 900_000);

  it("teilweise vorgerechnet: der Rest wird normal gebucht", async () => {
    const ohne = await ablauf({ konditionen: verhandelt(1.3) });
    const mit = await ablauf({ konditionen: verhandelt(1.3), vorrechnen: 3 });
    expect(mit.uebernommen).toBeGreaterThanOrEqual(3);
    expect(mit.uebernommen).toBeLessThan(ohne.zuege);
    expect(mit.stand).toEqual(ohne.stand);
  }, 900_000);

  it("Stand zwischen Pick und KI-Lauf neu aus der Datenbank gelesen (andere Reihenfolge): trotzdem übernehmen, gleicher Inhalt", async () => {
    const { invalidateSaveSessionCache } = await import("@/lib/persistence/save-session-cache");
    const sortiert = (stand: ReturnType<typeof ganzerStand>) => {
      // Die Nummern der Kennungen folgen der Reihenfolge, die hier gerade nicht zählt.
      const { rosters, transferHistory, ...rest } = JSON.parse(JSON.stringify(stand).replace(/uuid-\d+/g, "uuid")) as GameState;
      const zeilen = (liste: unknown[]) => liste.map((eintrag) => JSON.stringify(eintrag)).sort();
      return { ...rest, rosters: zeilen(rosters), transferHistory: zeilen(transferHistory) };
    };
    // Wie auf dem Server nach einem Neustart: schon der Ausgangsstand kommt aus der Datenbank (Stempel vom Laden inklusive).
    const spiele = async (vorrechnen: boolean) => {
      zurueck();
      invalidateSaveSessionCache(saveId);
      if (vorrechnen) rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
      await rechnen.draftVorrechnungFertig();
      dienst.bucheMenschPick({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
      invalidateSaveSessionCache(saveId);
      return dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 }).eintraege;
    };
    await spiele(false);
    const ohne = sortiert(ganzerStand());
    const zaehler = merke();
    const eintraege = await spiele(true);
    expect(speicher.draftVorrechnungZaehler().uebernommen - zaehler.uebernommen).toBe(eintraege.length);
    expect(sortiert(ganzerStand())).toEqual(ohne);
  }, 900_000);

  it("anderes Gehalt als angenommen: nicht übernehmen, gleiches Ergebnis", async () => {
    const ohne = await ablauf({ konditionen: verhandelt(1.3) });
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]!, konditionen: verhandelt(1.6) });
    await rechnen.draftVorrechnungFertig();
    const zaehler = merke();
    dienst.bucheMenschPick({ persistence, saveId, teamId: team, playerId: vorschlag[0]!, ...verhandelt(1.3) });
    dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 });
    expect(speicher.draftVorrechnungZaehler().uebernommen).toBe(zaehler.uebernommen);
    expect(ganzerStand()).toEqual(ohne.stand);
  }, 900_000);

  it("Grenzen des Aufrufs: passt der Block nicht hinein, wird Zug für Zug gebucht", async () => {
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    await rechnen.draftVorrechnungFertig();
    dienst.bucheMenschPick({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    const zaehler = merke();
    expect(dienst.laufeKiZuege({ persistence, saveId, maxPicks: 2 }).eintraege).toHaveLength(2);
    expect(speicher.draftVorrechnungZaehler().uebernommen).toBe(zaehler.uebernommen);
  }, 600_000);

  it("fremder Schreibvorgang oder ein verändertes Feld tief im Stand: nicht übernehmen", async () => {
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    await rechnen.draftVorrechnungFertig();
    dienst.bucheMenschPick({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    const lauf = speicher.laufendeDraftVorrechnung()!.lauf!;
    const h = lade();
    const pruefe = (stand: GameState) => uebernahme.uebernehmeVorgerechnetenLauf(stand, lauf, new Date().toISOString());
    expect(pruefe(h)).toMatchObject({ ok: true });

    const spieler = structuredClone(h);
    spieler.players[spieler.players.length - 1]!.coreStats.pow += 0.001;
    expect(pruefe(spieler)).toEqual({ ok: false, grund: `gameState.players.${h.players.length - 1}.coreStats.pow` });
    const kasse = structuredClone(h);
    kasse.teams[1]!.cash += 0.01;
    expect(pruefe(kasse)).toEqual({ ok: false, grund: "gameState.teams.1.cash" });
    const neuesFeld = structuredClone(h);
    (neuesFeld.seasonState as unknown as Record<string, unknown>).irgendwas = 1;
    expect(pruefe(neuesFeld)).toEqual({ ok: false, grund: "gameState.seasonState.irgendwas" });

    // Fremder Schreibvorgang (Kasse eines Teams) zwischen Pick und KI-Lauf: die ganze Vorrechnung fällt.
    const fremd = h.teams.find((t) => t.teamId !== team)!.teamId;
    persistence.saveSingleplayerState(saveId, { ...h, teams: h.teams.map((t) => (t.teamId === fremd ? { ...t, cash: t.cash + 1 } : t)) });
    const zaehler = merke();
    dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 });
    expect(speicher.draftVorrechnungZaehler().uebernommen).toBe(zaehler.uebernommen);
    expect(speicher.laufendeDraftVorrechnung()).toBeNull();
  }, 600_000);

  it("die Vorschau am Tisch stößt mit ihren Konditionen an; eine Anfrage ohne Konditionen ersetzt sie nicht", async () => {
    zurueck();
    const { POST } = await import("@/app/api/transfermarkt/buy/route");
    const playerId = vorschlag[0]!;
    const vorschau = async (mehr: Record<string, unknown>) => {
      const antwort = await POST(
        new Request("http://test/api/transfermarkt/buy", {
          method: "POST",
          body: JSON.stringify({ saveId, seasonId: amZug.season.id, teamId: team, playerId, contractLength: 2, activeManagerTeamId: team, ...mehr }),
        }),
      );
      const koerper = (await antwort.json()) as { success: boolean; summary: { offeredSalary?: number; salary?: number } };
      expect(koerper.success).toBe(true);
      await new Promise((r) => setImmediate(r));
      return koerper.summary;
    };
    const summary = await vorschau({});
    const auftrag = speicher.laufendeDraftVorrechnung()!.auftrag!;
    expect(auftrag).toMatchObject({ playerId, teamId: team });
    expect(auftrag.konditionen).not.toBeNull();
    // Nennt die nächste Vorschau das Forderungsgehalt ausdrücklich, läuft derselbe Auftrag weiter.
    await vorschau({ offeredSalary: summary.offeredSalary ?? summary.salary });
    expect(speicher.laufendeDraftVorrechnung()!.auftrag).toBe(auftrag);
    // Die Seite meldet die Auswahl danach noch einmal ohne Konditionen.
    expect(rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId })).toBe(true);
    expect(speicher.laufendeDraftVorrechnung()!.auftrag).toBe(auftrag);
    await rechnen.draftVorrechnungFertig();

    // Gebucht wird über dieselbe Route mit denselben Konditionen: der Lauf wird übernommen.
    const zaehler = merke();
    await vorschau({ offeredSalary: summary.offeredSalary ?? summary.salary, dryRun: false });
    // Der schnelle Takt der Seite fragt 6 Züge an und bekommt den ganzen fertigen Lauf.
    const { POST: draftPost } = await import("@/app/api/draft/route");
    const schritt = await draftPost(
      new Request("http://test/api/draft", {
        method: "POST",
        body: JSON.stringify({ saveId, teamId: team, activeManagerTeamId: team, aktion: "ki_schritt", maxPicks: 6, erwarteteNr: lade().seasonState.ligaDraft!.verlauf.length }),
      }),
    );
    const { eintraege } = (await schritt.json()) as { eintraege: unknown[] };
    expect(eintraege.length).toBeGreaterThan(6);
    expect(speicher.draftVorrechnungZaehler().uebernommen - zaehler.uebernommen).toBe(eintraege.length);
    // Ein anderes Gehalt beginnt neu.
    zurueck();
    await vorschau({});
    const vorher = speicher.laufendeDraftVorrechnung()!.auftrag;
    await vorschau({ offeredSalary: (summary.offeredSalary ?? summary.salary!) * 1.3 });
    expect(speicher.laufendeDraftVorrechnung()!.auftrag).not.toBe(vorher);
    speicher.verwirfDraftVorrechnung();
    await rechnen.draftVorrechnungFertig();
  }, 900_000);
});

/** Zwei Menschen in einem Draft: vorgerechnet wird immer nur für den, der am Zug ist; der andere kann jederzeit etwas schreiben. */
describe("Draft vorrechnen: zwei Menschen", () => {
  let zweiter = "";
  let wunsch = "";
  const amZugIst = () => modell.werIstDran(lade().seasonState.ligaDraft!);
  const fremdeMerkliste = () => dienst.setzeDraftWunschliste({ persistence, saveId, teamId: zweiter, playerId: wunsch, an: true });
  const gehalt = (playerId: string, faktor: number): Konditionen => ({
    contractLength: 2,
    verhandelt: { offeredSalary: Math.round((lade().players.find((p) => p.id === playerId)!.displaySalary ?? 5) * faktor * 100) / 100 },
  });

  beforeAll(async () => {
    const { baueLigaDraftAnsicht } = await import("@/lib/draft/liga-draft-ansicht");
    speicher.verwirfDraftVorrechnung();
    const frisch = persistence.createFreshSeasonOneSave({ name: "vorrechnen-zu-zweit" });
    saveId = frisch.saveId;
    const nachKasse = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0));
    const menschen = [nachKasse[0]!.teamId, nachKasse[Math.floor(nachKasse.length / 2)]!.teamId];
    const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
    for (const id of menschen) settings[id] = { ...settings[id]!, controlMode: "manual", ownerId: "user_local" };
    const neu = { seasonId: frisch.gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } as never;
    persistence.saveSingleplayerState(saveId, {
      ...frisch.gameState,
      seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings, draftLaufzeit: neu, handgeldRegel: neu, handgeldAufschlag: neu, draftVerhandlung: undefined },
    });
    dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: menschen, regeln: REGELN });
    dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 });
    team = amZugIst()!.teamId;
    zweiter = menschen.find((id) => id !== team)!;
    // Wer zuerst dran ist, steht erst jetzt fest: er gehört dem lokalen Besitzer (die Route unten prüft das).
    const stand = lade();
    const besitz = { ...stand.seasonState.teamControlSettings! };
    besitz[team] = { ...besitz[team]!, ownerId: "user_local" };
    besitz[zweiter] = { ...besitz[zweiter]!, ownerId: "franky_local" };
    persistence.saveSingleplayerState(saveId, { ...stand, seasonState: { ...stand.seasonState, teamControlSettings: besitz } });
    await protokolliere(lade().players[0]!.id, lade());
    await protokolliere(lade().players[1]!.id, lade());
    amZug = lade();
    vorschlag = baueLigaDraftAnsicht({ gameState: amZug, saveId, betrachterTeamId: team, vorschau: 0 })!.mein!.vorschlag;
    wunsch = amZug.players.find((p) => !vorschlag.includes(p.id) && !amZug.rosters.some((r) => r.playerId === p.id))!.id;
  }, 240_000);

  /** Beide picken nacheinander; `stoerung` schreibt der Zweite, während der Erste am Zug ist bzw. zwischen dessen Pick und den KI-Zügen. */
  async function runde(vorrechnen: boolean, stoerung?: "beim_rechnen" | "nach_dem_pick") {
    zurueck();
    const zaehler = speicher.draftVorrechnungZaehler();
    const uebernommen: number[] = [];
    const zuege: number[] = [];
    const picke = async (teamId: string, playerId: string, angenommen: Konditionen, gebucht: Konditionen, stoert?: typeof stoerung) => {
      if (vorrechnen) {
        expect(rechnen.starteDraftVorrechnung({ persistence, saveId, teamId, playerId, konditionen: angenommen })).toBe(true);
        if (stoert === "beim_rechnen") while (!speicher.laufendeDraftVorrechnung()?.lauf?.zuege) await new Promise((r) => setTimeout(r, 1));
        else await rechnen.draftVorrechnungFertig();
      }
      if (stoert === "beim_rechnen") fremdeMerkliste();
      dienst.bucheMenschPick({ persistence, saveId, teamId, playerId, ...gebucht });
      if (stoert === "nach_dem_pick") fremdeMerkliste();
      const vorher = zaehler.uebernommen;
      zuege.push(dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 }).eintraege.length);
      uebernommen.push(zaehler.uebernommen - vorher);
      await rechnen.draftVorrechnungFertig();
    };
    await picke(team, vorschlag[0]!, gehalt(vorschlag[0]!, 1.3), gehalt(vorschlag[0]!, 1.3), stoerung);
    expect(amZugIst()).toMatchObject({ teamId: zweiter, automatisch: false });
    const frei = vorschlag.find((id) => id !== wunsch && !lade().rosters.some((r) => r.playerId === id))!;
    // Der Zweite ändert sein Gehalt noch nach dem Vorrechnen.
    await picke(zweiter, frei, gehalt(frei, 1.2), gehalt(frei, stoerung ? 1.5 : 1.2));
    return { stand: ganzerStand(), zuege, uebernommen };
  }

  it("beide nacheinander: jeder übernimmt seinen eigenen Lauf, gleicher ganzer Spielstand", async () => {
    const ohne = await runde(false);
    const mit = await runde(true);
    expect(Math.min(...ohne.zuege)).toBeGreaterThan(2);
    expect(mit.uebernommen).toEqual(ohne.zuege);
    expect(mit.stand).toEqual(ohne.stand);
  }, 900_000);

  it.each(["beim_rechnen", "nach_dem_pick"] as const)("der Zweite schreibt dazwischen (%s) und ändert selbst sein Gehalt: verworfen, gleicher ganzer Spielstand", async (stoerung) => {
    const ohne = await runde(false, stoerung);
    const mit = await runde(true, stoerung);
    expect(mit.uebernommen).toEqual([0, 0]);
    expect(mit.stand).toEqual(ohne.stand);
  }, 900_000);

  it("wer nicht am Zug ist, kann weder picken noch das Vorrechnen des anderen ersetzen", async () => {
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    const auftrag = speicher.laufendeDraftVorrechnung()!.auftrag;
    expect(rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: zweiter, playerId: wunsch })).toBe(false);
    expect(speicher.laufendeDraftVorrechnung()!.auftrag).toBe(auftrag);
    const vorher = speicher.draftStandKennung(saveId);
    expect(() => dienst.bucheMenschPick({ persistence, saveId, teamId: zweiter, playerId: wunsch })).toThrow();
    expect(speicher.draftStandKennung(saveId)).toBe(vorher);
    speicher.verwirfDraftVorrechnung();
    await rechnen.draftVorrechnungFertig();
  }, 240_000);
});
