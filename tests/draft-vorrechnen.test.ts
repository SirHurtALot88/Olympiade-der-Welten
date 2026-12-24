/**
 * DRAFT VORRECHNEN (24.12.): während der Mensch überlegt, rechnet der Server die KI-Bewertungen nach seinem ausgewählten Pick vor.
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
  const { baueLigaDraftAnsicht } = await import("@/lib/draft/liga-draft-ansicht");
  persistence = createPersistenceService();

  const frisch = persistence.createFreshSeasonOneSave({ name: "vorrechnen" });
  saveId = frisch.saveId;
  team = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[team] = { ...settings[team]!, controlMode: "manual", ownerId: "user_local" };
  persistence.saveSingleplayerState(saveId, { ...frisch.gameState, seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings } });
  dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [team], regeln: REGELN });
  expect(dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 }).halt).toBe("mensch_am_zug");
  amZug = lade();
  vorschlag = baueLigaDraftAnsicht({ gameState: amZug, saveId, betrachterTeamId: team, vorschau: 0 })!.mein!.vorschlag;
}, 240_000);

afterAll(() => {
  speicher.verwirfDraftVorrechnung();
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  delete process.env.OLY_DRAFT_VORRECHNEN_MIN_FREI_MB;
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
    expect(seit(vorher)).toEqual({ getroffen: vorgerechnet, gerechnet: 0 });

    // Die Preisfrage direkt vor dem Pick (so macht es die Seite) schreibt zwar, lässt das Vorgerechnete aber gelten.
    zurueck();
    rechnen.starteDraftVorrechnung({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    await rechnen.draftVorrechnungFertig();
    dienst.frageDraftPreis({ persistence, saveId, teamId: team, playerId: vorschlag[0]! });
    vorher = merke();
    expect(spieleWeiter(vorschlag[0]!)).toEqual(ohne);
    expect(seit(vorher)).toEqual({ getroffen: vorgerechnet, gerechnet: 0 });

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
    expect(seit(vorher)).toEqual({ getroffen: vorgerechnet, gerechnet: 0 });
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
