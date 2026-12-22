/**
 * DRAFT-ANZEIGE (22.12., Rundgang 4): das Gehalt im Draft ist genau das gebuchte (Gehaltskurve), der eigene Pick-Abstand stimmt auch
 * ueber die kurze Vorschau hinaus, und die Tutorialtexte kennen keine Uhr (der Draft hat kein Zeitlimit).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { mitDraftGehalt } from "@/app/foundation/shared/GrossesProfil";
import type { GameState } from "@/lib/data/olyDataTypes";
import { draftGehaltFuer } from "@/lib/draft/draft-gehalt";
import type { PersistenceService } from "@/lib/persistence/types";
import { KAPITEL } from "@/lib/tutorial/touren";

const DB = path.join(os.tmpdir(), `oly-draft-gehalt-${process.pid}.sqlite`);
const REGELN = { maxRunden: 3, minKader: 3, maxPicksJeTeam: 4 };

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let ansicht: typeof import("@/lib/draft/liga-draft-ansicht");
let modell: typeof import("@/lib/draft/liga-draft-modell");
let saveId = "";
let teamId = "";

const lade = (): GameState => persistence.getSaveById(saveId)!.gameState;
const sicht = () => ansicht.baueLigaDraftAnsicht({ gameState: lade(), saveId, betrachterTeamId: teamId, vorschau: 0, verlaufLimit: 0 })!;

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  ansicht = await import("@/lib/draft/liga-draft-ansicht");
  modell = await import("@/lib/draft/liga-draft-modell");
  persistence = createPersistenceService();
  const frisch = persistence.createFreshSeasonOneSave({ name: "draft-gehalt-anzeige" });
  saveId = frisch.saveId;
  teamId = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[teamId] = { ...settings[teamId]!, controlMode: "manual", ownerId: "user_local" };
  persistence.saveSingleplayerState(saveId, { ...frisch.gameState, seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings } });
  dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [teamId], regeln: REGELN, wahlOffen: true });
}, 240_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Draft: gezeigtes Gehalt = gebuchtes Gehalt", () => {
  it("die Brett-Rechnung trifft den Pick auf den Cent und liegt neben dem Grundgehalt ohne Kurve", () => {
    dienst.setzeMenschStartWahl({ persistence, saveId, teamId, wahl: "spielen" });
    dienst.laufeKiZuege({ persistence, saveId, maxPicks: 500 });
    const gs = lade();
    const vorher = sicht();
    // Der Draft zieht je Lauf andere Spieler. Liegt die Kurve bei einem zufällig fast genau beim Grundgehalt (10 gegen 10,04),
    // sagt der Vergleich unten nichts aus. Darum der erste Vorschlag, bei dem sich beide Zahlen sichtbar unterscheiden.
    const playerId = vorher.mein!.vorschlag.find((id) => {
      const p = gs.players.find((x) => x.id === id)!;
      return Math.abs(draftGehaltFuer(gs, p, vorher.gehaltNorm)! - (p.salaryDemand ?? 0)) >= 0.1;
    })!;
    expect(playerId).toBeDefined();
    const spieler = gs.players.find((p) => p.id === playerId)!;
    const gezeigt = draftGehaltFuer(gs, spieler, vorher.gehaltNorm)!;
    // Die Seite rechnet mit ihrem eigenen Stand, deren Kader hinterherhinken koennen; die Normierung kommt vom Server.
    expect(draftGehaltFuer({ ...gs, rosters: [] }, spieler, vorher.gehaltNorm)!).toBeCloseTo(gezeigt, 1);
    const ergebnis = dienst.bucheMenschPick({ persistence, saveId, teamId, playerId, erwarteteNr: vorher.stand });
    expect(ergebnis.gehalt).toBeCloseTo(gezeigt, 2);
    expect(lade().rosters.find((r) => r.teamId === teamId && r.playerId === playerId)!.salary).toBeCloseTo(gezeigt, 2);
    expect(vorher.spieler[playerId]!.gehalt).toBeCloseTo(gezeigt, 2);
    // Ohne diese Rechnung zeigte das Brett das Grundgehalt.
    expect(gezeigt).not.toBeCloseTo(spieler.salaryDemand ?? 0, 1);
  }, 240_000);

  it("Profil: ein freier Spieler zeigt das Draft-Gehalt, ein Spieler unter Vertrag seinen Vertrag", () => {
    const frei = { teamId: null, salary: null, normalSalary: 33.8 } as never;
    expect(mitDraftGehalt(frei, 36.1)).toMatchObject({ salary: 36.1, normalSalary: 36.1 });
    const vertrag = { teamId: "T1", salary: 12, normalSalary: 11 } as never;
    expect(mitDraftGehalt(vertrag, 36.1)).toBe(vertrag);
    expect(mitDraftGehalt(frei, null)).toBe(frei);
  });
});

describe("Draft: Abstand zum eigenen Pick", () => {
  it("kommt auch weiter als die Vorschau zurueck als Zahl, nicht als „nicht in der Reihenfolge“", () => {
    // Nach dem eigenen Pick liegt der naechste eigene Zug in der naechsten Runde.
    const draft = lade().seasonState.ligaDraft!;
    const s = sicht();
    const erwartet = modell.naechsteZuege(draft, lade(), draft.reihenfolge.length * 2).findIndex((z) => z.teamId === teamId);
    expect(erwartet).toBeGreaterThan(12);
    expect(s.mein!.picksBisZug).toBe(erwartet);
  }, 120_000);
});

describe("Tutorial Draft", () => {
  it("spricht nicht von Uhr oder Zeitablauf und nennt den Knopf, der wirklich da ist", () => {
    const kapitel = KAPITEL.find((k) => k.id === "draft")!;
    const texte = JSON.stringify(kapitel.schritte);
    expect(texte).not.toMatch(/Uhr ab|Zeit hast|bezahlbar/);
    expect(texte).toContain("kein Zeitlimit");
  });
});
