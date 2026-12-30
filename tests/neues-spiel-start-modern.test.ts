/**
 * START, SPIELSTÄNDE, NEUES SPIEL, WARTERAUM im neuen Stil (30.11., Chris: „Ja, bau die Mockups ein, mit Review“).
 * Vorlage: public/mockups/neues-spiel-modern-30-11.html, Erklärung docs/design/neues-spiel-modern-30-11.md, Bau docs/design/neues-spiel-modern-bau-30-11.md.
 *
 * Drei Teile: (1) die reinen Regeln der Oberfläche (Klubwahl, Liste), (2) was beim Anlegen wirklich im Spielstand landet (Delegationsstufe, Fog of War,
 * Regelstand aus dem echten Setup) und (3) ein Struktur-Wächter, der die alte Fassung draußen und die neue Fassung im Mockup-Stil hält.
 */
import { lesBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  FLOW_SCHRITTE,
  MAX_KLUBS_JE_MENSCH,
  bereicheDerStufe,
  filtereSpielstaende,
  klubKlick,
  menschenTeamAnzahl,
  saisonSpieltagText,
  sortiereSpielstaende,
  spielstandMarken,
  teamIdsVon,
  zaehleBesitz,
  type KlubBesitz,
} from "@/app/start-modern/start-modern-model";
import { DELEGATION_BEREICHE, DELEGATION_STUFEN } from "@/lib/foundation/team-delegation";
import { buildNewGameStateFromBaseline, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import type { SaveSummary } from "@/lib/persistence/types";
import { LEAGUE_SIZE } from "@/lib/season/league-split";

const lesen = (relativ: string) => readFileSync(join(process.cwd(), relativ), "utf8");

function zeile(partial: Partial<SaveSummary> & { name: string; updatedAt: string }): SaveSummary {
  return { saveId: partial.name, status: "archived", createdAt: partial.updatedAt, ...partial } as SaveSummary;
}

describe("Klub-Verteilung (Mockup „4 · Klubs verteilen“)", () => {
  it("ein Klick gibt den Klub dem gewählten Menschen, ein zweiter gibt ihn an die KI zurück", () => {
    const leer: KlubBesitz = {};
    const a = klubKlick(leer, "M-M", "chris");
    expect(a.besitz["M-M"]).toBe("chris");
    const b = klubKlick(a.besitz, "M-M", "chris");
    expect(b.besitz["M-M"]).toBe("ki");
  });

  it("höchstens vier Klubs je Mensch, der fünfte Klick sagt warum nichts passiert", () => {
    let besitz: KlubBesitz = {};
    for (const id of ["A-A", "B-B", "B-P", "C-C"]) besitz = klubKlick(besitz, id, "franky").besitz;
    expect(zaehleBesitz(besitz, "franky")).toBe(MAX_KLUBS_JE_MENSCH);
    const fuenf = klubKlick(besitz, "C-S", "franky");
    expect(fuenf.besitz).toBe(besitz);
    expect(fuenf.grund).toContain("Franky");
  });

  it("ein Klub, der jemand anderem gehört, wird umgehängt, nicht verdoppelt", () => {
    const erst = klubKlick({}, "D-P", "chris").besitz;
    const dann = klubKlick(erst, "D-P", "ramona").besitz;
    expect(teamIdsVon(dann, "ramona")).toEqual(["D-P"]);
    expect(teamIdsVon(dann, "chris")).toEqual([]);
  });
});

describe("Spielstand-Liste (Mockup „Spielstände“)", () => {
  const liste = [
    zeile({ name: "Bravo", updatedAt: "2026-11-02T10:00:00Z", saveMode: "solo_1", scenarioMeta: { activeSeasonId: "season-2", activeMatchday: 3, gameMode: "battle" } as SaveSummary["scenarioMeta"] }),
    zeile({ name: "Alpha", updatedAt: "2026-11-05T10:00:00Z", saveMode: "online_4v4", scenarioMeta: { activeSeasonId: "season-1", activeMatchday: 12 } as SaveSummary["scenarioMeta"] }),
    zeile({ name: "Charlie", updatedAt: "2026-11-01T10:00:00Z", saveMode: "solo_1", scenarioMeta: { scenarioType: "sandbox_multiseason_test", allowTestWrites: true, isStableTestPoint: true, containsFinalStandings: true } as SaveSummary["scenarioMeta"] }),
  ];

  it("sortiert nach Name, Saison und Spieltag, Zeit; Gleichstand nach Name", () => {
    expect(sortiereSpielstaende(liste, "name", false).map((s) => s.name)).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(sortiereSpielstaende(liste, "zeit", true).map((s) => s.name)).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(sortiereSpielstaende(liste, "saison", true).map((s) => s.name)[0]).toBe("Bravo");
  });

  it("filtert nach Bereich (Solo, Multiplayer)", () => {
    expect(filtereSpielstaende(liste, "all")).toHaveLength(3);
    expect(filtereSpielstaende(liste, "online_4v4").map((s) => s.name)).toEqual(["Alpha"]);
    expect(filtereSpielstaende(liste, "solo_1").map((s) => s.name).sort()).toEqual(["Bravo", "Charlie"]);
  });

  it("zeigt Marken und Saison nur aus echten Feldern, „Menschen“ nur wenn der Spielstand es sagt", () => {
    expect(spielstandMarken(liste[2]!).map((m) => m.text)).toEqual(["Testspiel", "Stable Testpoint", "S1-Endstand"]);
    expect(saisonSpieltagText(liste[0]!, 20)).toBe("Saison 2 · Spieltag 3 / 20");
    expect(menschenTeamAnzahl(liste[0]!)).toBeNull();
    expect(menschenTeamAnzahl({ ...liste[0]!, menschenTeams: 2 })).toBe(2);
  });
});

describe("Delegationsstufen und Bereiche (Mockup „Wer steuert was“)", () => {
  it("zeigt je Stufe genau die Bereiche aus team-delegation.ts, nichts nachgebaut", () => {
    for (const stufe of ["voll_selbst", "halbautomatik", "voll_ki"] as const) {
      const zeilen = bereicheDerStufe(stufe);
      expect(zeilen.map((z) => z.bereich)).toEqual([...DELEGATION_BEREICHE]);
      for (const z of zeilen) expect(z.ki).toBe(DELEGATION_STUFEN[stufe][z.bereich as keyof (typeof DELEGATION_STUFEN)["voll_ki"]] === "ki");
    }
  });
});

describe("Was beim Anlegen im Spielstand landet", () => {
  it("Delegationsstufe je Mensch: Voreinstellung = bytegleich, Abweichung steht im bekannten Feld", () => {
    const standard = buildNewGameStateFromBaseline({ presetId: "custom", chrisTeamIds: ["M-M"], frankyTeamIds: ["M-S"], ramonaTeamIds: ["R-R"] });
    const einst = standard.gameState.seasonState.teamControlSettings ?? {};
    expect(einst["M-M"]?.delegation).toBeUndefined();
    expect(einst["M-S"]?.delegation).toBeUndefined();
    expect(einst["R-R"]?.delegation?.stufe).toBe("halbautomatik");

    const gewaehlt = buildNewGameStateFromBaseline({
      presetId: "custom",
      chrisTeamIds: ["M-M"],
      frankyTeamIds: ["M-S"],
      ramonaTeamIds: ["R-R"],
      delegationByOwner: { chris: "voll_ki", franky: "halbautomatik", ramona: "voll_selbst" },
    });
    const g = gewaehlt.gameState.seasonState.teamControlSettings ?? {};
    expect(g["M-M"]?.delegation?.stufe).toBe("voll_ki");
    expect(g["M-S"]?.delegation?.stufe).toBe("halbautomatik");
    expect(g["R-R"]?.delegation?.stufe).toBe("voll_selbst");
    expect(gewaehlt.preview.delegationByOwner).toEqual({ chris: "voll_ki", franky: "halbautomatik", ramona: "voll_selbst" });
    // KI-Teams bekommen nie eine Delegation.
    expect(g["A-A"]?.delegation).toBeUndefined();
  }, 120_000);

  it("Delegation je Team: geht der Stufe je Mensch vor, nur Abweichungen von der Stufe bleiben als Einzelschalter", () => {
    const stand = buildNewGameStateFromBaseline({
      presetId: "custom",
      chrisTeamIds: ["M-M", "M-S", "R-R"],
      delegationByTeam: {
        "M-M": { stufe: "voll_selbst" },
        "M-S": { stufe: "halbautomatik" },
        "R-R": { stufe: "halbautomatik", bereiche: { training: "selbst", sponsor: "ki" } },
        "A-A": { stufe: "voll_ki" },
      },
    });
    const g = stand.gameState.seasonState.teamControlSettings ?? {};
    expect(g["M-M"]?.delegation).toBeUndefined();
    expect(g["M-S"]?.delegation).toEqual({ stufe: "halbautomatik" });
    expect(g["R-R"]?.delegation).toEqual({ stufe: "halbautomatik", bereiche: { training: "selbst" } });
    // Fremde (KI-)Teams lassen sich nicht delegieren.
    expect(g["A-A"]?.delegation).toBeUndefined();
    // Vorstand ist schon beim Anlegen delegiert: das Gespraech der KI steht, das selbst gefuehrte fehlt.
    expect(lesBudgetVereinbarung(stand.gameState, "M-S")).not.toBeNull();
    expect(lesBudgetVereinbarung(stand.gameState, "M-M")).toBeNull();
  }, 120_000);

  it("Fog of War: nur wenn aus, wird das Feld geschrieben; Standard lässt es weg", () => {
    const an = buildNewGameStateFromBaseline({ presetId: "custom", chrisTeamIds: ["M-M"] });
    const aus = buildNewGameStateFromBaseline({ presetId: "custom", chrisTeamIds: ["M-M"], scoutingNebelAus: true });
    expect(an.gameState.scenarioMeta?.scoutingNebelAus).toBeUndefined();
    expect(aus.gameState.scenarioMeta?.scoutingNebelAus).toBe(true);
    expect(aus.preview.scoutingNebelAus).toBe(true);
  }, 120_000);

  describe("und bleibt dort (Speichern und Laden)", () => {
    let ordner: string | null = null;
    const vorherigerPfad = process.env.OLY_APP_SQLITE_PATH;

    beforeEach(() => {
      ordner = mkdtempSync(join(tmpdir(), "oly-neues-spiel-nebel-"));
      process.env.OLY_APP_SQLITE_PATH = join(ordner, "data", "oly-app.sqlite");
      resetDatabaseForTests();
    });
    afterEach(() => {
      resetDatabaseForTests();
      if (vorherigerPfad === undefined) delete process.env.OLY_APP_SQLITE_PATH;
      else process.env.OLY_APP_SQLITE_PATH = vorherigerPfad;
      if (ordner && existsSync(ordner)) rmSync(ordner, { recursive: true, force: true });
    });

    it("Fog of War aus überlebt den ersten Schreibvorgang (Fund beim Bau: `scenarioMeta` wurde bei jedem Speichern aus einer festen Liste neu gebaut)", () => {
      const saveId = "nebel-runde";
      const aus = buildNewGameStateFromBaseline({ presetId: "custom", chrisTeamIds: ["M-M"], scoutingNebelAus: true, saveId }).gameState;
      const repository = createSaveRepository();
      repository.saveGameState({ saveId, name: saveId, gameState: aus });
      expect(repository.getSaveById(saveId)?.gameState.scenarioMeta?.scoutingNebelAus).toBe(true);
      // Ein zweiter, gewöhnlicher Schreibvorgang (Spielzug) behält das Feld.
      const geladen = repository.getSaveById(saveId)!.gameState;
      repository.saveGameState({ saveId, name: saveId, gameState: { ...geladen, saveVersion: (geladen.saveVersion ?? 0) + 1 } });
      expect(repository.getSaveById(saveId)?.gameState.scenarioMeta?.scoutingNebelAus).toBe(true);
    }, 180_000);

    it("Anlege-Felder (Preset, Menschen, Raum, Besitz) überleben das Speichern, Standard bleibt ohne Zusatzfelder", () => {
      const saveId = "meta-runde";
      const gebaut = buildNewGameStateFromBaseline({ presetId: "online_4v4", chrisTeamIds: ["M-M"], frankyTeamIds: ["M-S"], saveId }).gameState;
      const repository = createSaveRepository();
      repository.saveGameState({ saveId, name: saveId, gameState: gebaut });
      const meta = repository.getSaveById(saveId)?.gameState.scenarioMeta;
      expect(meta?.newGamePresetId).toBe("online_4v4");
      expect(meta?.humanControlledTeamCount).toBe(2);
      expect(meta?.roomCode).toBe(gebaut.scenarioMeta?.roomCode);
      expect(meta?.teamOwnership).toEqual(gebaut.scenarioMeta?.teamOwnership);
      // Ohne diese Felder im Eingang werden keine geschrieben.
      const schlicht = { ...gebaut, scenarioMeta: { ...gebaut.scenarioMeta!, newGamePresetId: undefined, humanControlledTeamCount: undefined, roomId: undefined, roomCode: undefined, roomParticipants: undefined, teamOwnership: undefined } };
      repository.saveGameState({ saveId: "schlicht", name: "schlicht", gameState: schlicht as typeof gebaut });
      const m2 = repository.getSaveById("schlicht")?.gameState.scenarioMeta as Record<string, unknown>;
      for (const k of ["newGamePresetId", "humanControlledTeamCount", "roomId", "roomCode", "roomParticipants", "teamOwnership", "scoutingNebelAus"]) expect(m2[k]).toBeUndefined();
    }, 180_000);

    it("Klon und Snapshot mit activate:false lassen den aktiven Spielstand unberührt", async () => {
      const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
      const persistence = createPersistenceService();
      const quelle = persistence.createFreshSeasonOneSave({ saveId: "quelle", name: "quelle", ownerId: null });
      expect(persistence.getActiveSave(null)?.saveId).toBe(quelle.saveId);
      const klon = persistence.cloneSave(quelle.saveId, "Sicherung", null, { activate: false });
      expect(klon.saveId).not.toBe(quelle.saveId);
      expect(persistence.getActiveSave(null)?.saveId).toBe(quelle.saveId);
      const mitWechsel = persistence.cloneSave(quelle.saveId, "Kopie", null);
      expect(persistence.getActiveSave(null)?.saveId).toBe(mitWechsel.saveId);
    }, 180_000);
  });

  it("Regelstand kommt aus dem gebauten Spiel und stimmt mit den Resolvern überein", () => {
    const battle = previewNewGameSetup({ presetId: "custom", gameMode: "battle", chrisTeamIds: ["M-M"] });
    const manager = previewNewGameSetup({ presetId: "custom", gameMode: "manager", chrisTeamIds: ["M-M"] });
    const text = (r: typeof battle) => r.regelstand.gruppen.map((g) => `${g.titel}: ${g.punkte.join(" | ")}`).join("\n");

    expect(battle.regelstand.modus).toBe("battle");
    expect(manager.regelstand.modus).toBe("manager");
    // Battle: Formate und Dauer sind gestempelt und stehen im Regelstand, Manager kennt sie nicht.
    expect(battle.regelstand.gruppen.map((g) => g.titel)).toEqual(expect.arrayContaining(["Wertung", "Formkarten", "Formate", "Dauer", "Spieler", "Geld", "Vorstand", "Liga"]));
    expect(manager.regelstand.gruppen.map((g) => g.titel)).not.toContain("Formate");
    // Gezeigt = gebucht: die Wertungs-Zeile folgt dem Stempel des gebauten Spiels.
    const gebaut = buildNewGameStateFromBaseline({ presetId: "custom", gameMode: "battle", chrisTeamIds: ["M-M"] }).gameState;
    expect(text(battle)).toContain(ppSkalaModus(gebaut) === "an" ? "PP-Skala C2" : "PP-Skala alt");
    // Kader-Regel: die Startkasse steht im Regelstand und in der Klubkachel.
    const plus = kaderPlusFuer(gebaut);
    expect(plus).toBeGreaterThan(0);
    expect(text(battle)).toContain("Startkasse");
    const kasse = battle.teams.map((t) => (t.startkasse ?? t.budget) - t.budget);
    expect(Math.min(...kasse)).toBeGreaterThan(0);
    // Liga: 16 / 16, auch im Preview selbst (das Raster zeigt sie so).
    const ligen = Object.values(battle.ligaByTeamId);
    expect(ligen.filter((l) => l === "liga1")).toHaveLength(LEAGUE_SIZE);
    expect(ligen.filter((l) => l === "liga2")).toHaveLength(LEAGUE_SIZE);
  }, 180_000);

  it("die acht Schritte des Blatts sind die acht Schritte des newGameFlow, in derselben Reihenfolge", () => {
    const gebaut = buildNewGameStateFromBaseline({ presetId: "custom", chrisTeamIds: ["M-M"] }).gameState;
    expect(FLOW_SCHRITTE.map((f) => f.stepId)).toEqual((gebaut.seasonState.newGameFlow?.steps ?? []).map((s) => s.stepId));
  }, 120_000);
});

describe("Struktur-Wächter: neue Fassung drin, alte Fassung draußen", () => {
  const dateien = ["StartRahmen.tsx", "SpielstaendeSicht.tsx", "NeuesSpielSicht.tsx", "KlubRaster.tsx", "RegelstandListe.tsx", "OnlineRaumKarte.tsx"].map((d) => `app/start-modern/${d}`);
  const tsx = [...dateien, "app/HomePageClient.tsx", "app/room/[roomCode]/RoomPageClient.tsx"].map((d) => [d, lesen(d)] as const);
  const css = `${lesen("app/start-modern/start-modern.css")}\n${lesen("app/start-modern/start-modern-app.css")}`;

  it("die alte Startseite (Solo-Karte, LobbyCard-Raster) und der Assistent der Einstellungen sind entfernt", () => {
    const home = lesen("app/HomePageClient.tsx");
    expect(home).not.toContain("LobbyCard");
    expect(home).toContain("StartRahmen");
    const einstellungen = lesen("app/foundation/einstellungen-modern/EinstellungenModern.tsx");
    expect(einstellungen).not.toContain("runNewGameSetup");
    expect(einstellungen).not.toContain("toggleNewGameTeam");
    expect(einstellungen).not.toContain('{ id: "spielstaende"');
    const scope = lesen("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx");
    expect(scope).not.toContain("async function runNewGameSetup");
    expect(scope).not.toContain("function toggleNewGameTeam");
    expect(lesen("lib/foundation/tabs/foundation-page-types.ts")).not.toContain("NEW_GAME_PRESET_DEFAULTS");
  });

  it("jede im Markup benutzte `sm-`-Klasse ist im Stylesheet definiert", () => {
    const fehlend: string[] = [];
    for (const [datei, quelle] of tsx) {
      const klassen = new Set<string>();
      for (const m of quelle.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
        for (const t of `${m[1] ?? ""} ${m[2] ?? ""}`.split(/\s+/)) if (/^sm-[a-z0-9-]+$/.test(t)) klassen.add(t);
      }
      for (const k of klassen) if (!new RegExp(`\\.${k}(?![a-z0-9-])`).test(css)) fehlend.push(`${datei}: ${k}`);
    }
    expect(fehlend).toEqual([]);
  });

  it("alle Selektoren des Stylesheets sind mit `sm-` abgesichert, damit nichts in andere Seiten leckt", () => {
    const regeln = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/:where\((?!\.sm\))[^)]*\)/g, ":where(X)").match(/[^{}]+(?=\{)/g) ?? [];
    const lecks = regeln
      .flatMap((r) => r.split(","))
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith("@") && !/^\d/.test(s))
      .filter((s) => !/(^|[\s>+~(])\.sm(?![a-z0-9-])|\.sm-|:where\(\.sm\)|^body:has\(\.sm\)/.test(s));
    expect(lecks).toEqual([]);
  });

  it("Schrift nur über die Tokens (RaniraSeason für Namen, Barlow Condensed für Zahlen), kein eigenes Georgia oder system-ui", () => {
    expect(css).toContain("var(--schrift-haus)");
    expect(css).toContain("var(--schrift-zahl)");
    expect(css).not.toMatch(/Georgia|system-ui|Arial|Roboto|font-family:\s*["']/);
  });

  it("Masse hängen an `--u` (waechst mit dem Fenster), keine festen Pixelbreiten für den Hauptinhalt", () => {
    const ohneKommentare = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(ohneKommentare).not.toMatch(/(?<![\d.-])\d{3,}px/);
    expect(ohneKommentare).toContain("--u: clamp(");
  });

  it("Mehrspieler: kein harter Chris, kein `user_local`, kein erstes Team als Standard in der neuen Fassung", () => {
    for (const [datei, quelle] of tsx) {
      expect(quelle, datei).not.toMatch(/user_local|teams\[0\]|activeManagerTeamId = "/);
    }
    // Chris, Franky und Ramona sind alle drei wählbar, mit eigener Delegationsstufe.
    const neu = lesen("app/start-modern/NeuesSpielSicht.tsx");
    expect(neu).toContain('const MENSCHEN: MenschWer[] = ["chris", "franky", "ramona"];');
    expect(neu).toContain("neues-spiel-stufe-");
  });

  it("jeder Schreibweg läuft über eine vorhandene Route, keine neue Schreib-Route", () => {
    const routen = readdirSync(join(process.cwd(), "app/api/singleplayer-state/uebersicht"));
    expect(routen).toEqual(["route.ts"]);
    const route = lesen("app/api/singleplayer-state/uebersicht/route.ts");
    expect(route).toContain("export async function GET");
    expect(route).not.toMatch(/export async function (POST|PUT|PATCH|DELETE)/);
    const home = lesen("app/HomePageClient.tsx");
    expect(home).toContain("/api/singleplayer-state?source=sqlite");
    expect(home).toContain("/api/singleplayer-state/season-start-reset");
    expect(lesen("app/start-modern/use-neues-spiel.ts")).toContain('"/api/new-game"');
  });
});
