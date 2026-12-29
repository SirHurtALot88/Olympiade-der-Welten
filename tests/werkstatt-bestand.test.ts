import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { spielerGroesse } from "@/lib/data/playerSizeData";
import { applyNewGameSetup, previewNewGameSetup, type NewGameSetupInput } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { SPIELER_AUSGABE_AKTUELL, spielerAusgabeFuer } from "@/lib/players/spieler-ausgabe";
import { aendereBestand, ladeBestandEintrag, listeBestand, rechneBestand, werteVon } from "@/lib/werkstatt/bestand";
import { spielerMitAenderungen } from "@/lib/werkstatt/bestand-anwenden";
import { leseFreigaben } from "@/lib/werkstatt/freigabe-ablage";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import { werkstattBestand } from "@/lib/werkstatt/listen";

// Prüft die Werkstatt selbst: ohne die gleichmäßige Verteilung neuer Spiele (die hat tests/attribut-verteilung.test.ts).
process.env.OLY_ATTRIBUT_VERTEILUNG = "alt";

// Werkstatt „Alle Spieler“ (26.12.): vorhandene Spieler ändern, nur für neue Spiele, Original bleibt zurückholbar.
const vorher = { pfad: process.env.OLY_APP_SQLITE_PATH, stand: process.env.OLY_WERKSTATT_STAND };
let ordner = "";
const ablage = () => path.join(ordner, "data", "werkstatt", "bestand.json");

beforeAll(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "oly-werkstatt-bestand-"));
  process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "data", "oly-app.sqlite");
  delete process.env.OLY_WERKSTATT_STAND;
  resetDatabaseForTests();
});

afterAll(() => {
  resetDatabaseForTests();
  process.env.OLY_APP_SQLITE_PATH = vorher.pfad;
  if (vorher.stand !== undefined) process.env.OLY_WERKSTATT_STAND = vorher.stand;
  fs.rmSync(ordner, { recursive: true, force: true });
});

function neuesSpiel(): { saveId: string; gameState: GameState } {
  const eingabe: NewGameSetupInput = { presetId: "solo_chris", gameMode: "battle", chrisTeamIds: ["M-M"], frankyTeamIds: [] } as unknown as NewGameSetupInput;
  const vorschau = previewNewGameSetup(eingabe);
  const { save } = applyNewGameSetup({ ...eingabe, confirmToken: vorschau.confirmToken }, createPersistenceService());
  invalidateSaveSessionCache(save.saveId);
  return { saveId: save.saveId, gameState: createSaveRepository().getSaveById(save.saveId)!.gameState };
}
function lade(saveId: string) {
  invalidateSaveSessionCache(saveId);
  return createSaveRepository().getSaveById(saveId)!.gameState;
}
const abbild = (g: GameState) =>
  JSON.stringify({ spieler: g.players, baselines: (g.playerBaselines ?? []).map((b) => [b.playerId, b.checksum]), ausgabe: spielerAusgabeFuer(g) });

const spieler = (name: string) => werkstattBestand().find((p) => p.name === name)!;

describe("Werkstatt: vorhandene Spieler", () => {
  it("Ansehen schreibt nichts und die Klasse springt nicht um", () => {
    const liste = listeBestand();
    expect(liste).toHaveLength(werkstattBestand().length);
    const abweichend = werkstattBestand().find((p) => klasseAusWerten(werteVon(p)) !== p.className)!;
    const eintrag = ladeBestandEintrag(abweichend.id)!;
    expect(eintrag.bestand!.klasse).toBe(abweichend.className);
    expect(eintrag.werte).toEqual(eintrag.vorschlag);
    expect(rechneBestand(abweichend.id, eintrag.werte)!.marktwert).toBe(abweichend.marketValue);
    expect(liste.find((s) => s.id === abweichend.id)!.klasse).toBe(abweichend.className);
    // Unverändert „gespeichert“ legt keinen Eintrag an.
    expect(aendereBestand(abweichend.id, "speichern", eintrag.werte, "chris").ok).toBe(true);
    expect(JSON.parse(fs.readFileSync(ablage(), "utf8")).spieler).toEqual({});
    expect(leseFreigaben().stand).toBe(0);
    expect(spielerMitAenderungen(abweichend, {})).toMatchObject({ className: abweichend.className, rating: abweichend.rating, marketValue: abweichend.marketValue, disciplineRatings: abweichend.disciplineRatings });
  }, 120_000);

  it("ein höherer Wert hebt Disziplinen und Marktwert, ein Widerspruch wird abgelehnt, alte Eigenheiten sperren nicht", () => {
    const p = spieler("Umbros");
    const w = werteVon(p);
    const hoeher = { ...w, attributes: { ...w.attributes, power: Math.min(99, w.attributes.power + 15), health: Math.min(99, w.attributes.health + 15), stamina: Math.min(99, w.attributes.stamina + 15) } };
    const s = spielerMitAenderungen(p, { attributes: hoeher.attributes });
    expect(s.rating).toBeGreaterThan(p.rating);
    expect(s.marketValue).toBeGreaterThan(p.marketValue);
    for (const [d, wert] of Object.entries(s.disciplineRatings)) expect(wert).toBeGreaterThanOrEqual(p.disciplineRatings[d]!);

    expect(aendereBestand(p.id, "speichern", { ...w, traitsPositive: ["Fair"], traitsNegative: ["Cheater"] }, "chris").ok).toBe(false);
    const ohne = werkstattBestand().find((x) => (x.subclasses ?? []).length === 0)!;
    expect(aendereBestand(ohne.id, "speichern", { ...werteVon(ohne), height: 7 }, "chris").ok).toBe(true);
    expect(aendereBestand(ohne.id, "original", undefined, "chris").ok).toBe(true);
  }, 120_000);

  it("Änderung kommt nur nach Freischalten in neue Spiele; alte bleiben, Original holt zurück", () => {
    const p = spieler("Umbros");
    const w = werteVon(p);
    const neu = {
      ...w,
      height: 9,
      alignment: "C-G",
      attributes: { ...w.attributes, speed: 99, dexterity: 99 },
      kurztext: "Umbros hat seine Flügel wieder und fliegt jeden Morgen eine Runde über den Markt.",
      persoenlichkeit: { FUE: 93 },
      start: { alter: 21 },
    };
    const alt = neuesSpiel();
    const altAbbild = abbild(lade(alt.saveId));

    expect(aendereBestand(p.id, "speichern", neu, "chris").ok).toBe(true);
    expect(listeBestand().find((s) => s.id === p.id)!.stand).toBe("geaendert");
    // Gespeichert, aber nicht freigeschaltet: ein neues Spiel kennt die Änderung nicht.
    expect(neuesSpiel().gameState.players.find((x) => x.id === p.id)!.attributeSheetStats!.speed).toBe(p.attributeSheetStats!.speed);

    const frei = aendereBestand(p.id, "freischalten", neu, "chris");
    expect(frei.ok && frei.eintrag.freigabe).toMatchObject({ veraltet: false });
    const spiel = neuesSpiel();
    const geladen = lade(spiel.saveId);
    expect(spielerAusgabeFuer(geladen)).toBe(SPIELER_AUSGABE_AKTUELL + leseFreigaben().stand);
    expect(geladen.players).toHaveLength(alt.gameState.players.length);
    const s = geladen.players.find((x) => x.id === p.id)!;
    expect([s.attributeSheetStats!.speed, s.attributeSheetStats!.dexterity, s.alignment, spielerGroesse(s), s.lore?.text, s.persoenlichkeit?.FUE]).toEqual([99, 99, "C-G", 9, neu.kurztext, 93]);
    expect(s.className).toBe(klasseAusWerten(neu));
    expect(geladen.playerBaselines!.find((b) => b.playerId === p.id)!.attributes.speed).toBe(99);
    expect(geladen.playerLifecycle!.find((l) => l.playerId === p.id)!.alterBasis).toBe(21);

    createSaveRepository().saveGameState({ saveId: alt.saveId, gameState: lade(alt.saveId) });
    expect(abbild(lade(alt.saveId))).toBe(altAbbild);

    expect(aendereBestand(p.id, "original", undefined, "chris").ok).toBe(true);
    expect(listeBestand().find((x) => x.id === p.id)!.stand).toBe("");
    const danach = neuesSpiel().gameState.players.find((x) => x.id === p.id)!;
    expect([danach.attributeSheetStats!.speed, danach.marketValue, danach.lore]).toEqual([p.attributeSheetStats!.speed, p.marketValue, undefined]);
    // Das Spiel dazwischen behält den geänderten Spieler.
    expect(lade(spiel.saveId).players.find((x) => x.id === p.id)!.attributeSheetStats!.speed).toBe(99);
  }, 600_000);
});
