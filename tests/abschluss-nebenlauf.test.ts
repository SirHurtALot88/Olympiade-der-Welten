import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { deserialize, serialize } from "node:v8";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PersistedSaveGame } from "@/lib/persistence/types";

/**
 * Der Kindprozess und der Abschluss selbst sind hier Attrappen: geprüft wird, was der Server-Prozess drumherum zusagt (genau einmal
 * schreiben, nur auf unverändertem Stand, Rückfall auf den bisherigen Weg). Der Abschluss im Kindprozess rechnet hier nur „Kasse des ersten Klubs + 100“.
 */
const lauf = vi.hoisted(() => ({
  gestartet: 0,
  verhalten: "rechnet" as "rechnet" | "stuerzt" | "haengt",
  waehrenddessen: null as null | (() => void),
  /** Zweite Meldung nach dem Abschluss: die KI-Aufstellungen (hier „Kasse des zweiten Klubs + 7“). */
  aufstellungen: null as null | "kommen" | "stuerzt" | "haengt",
  /** So viel später als der Abschluss melden sich die Aufstellungen. */
  aufstellungenNachMs: 0,
}));
const speicher = vi.hoisted(() => ({ freiMb: null as number | null }));
const alterWeg = vi.hoisted(() => vi.fn(async () => ({ ok: true, applied: true, auditLogId: "alter-weg" })));

vi.mock("node:child_process", async (original) => {
  const { EventEmitter } = await import("node:events");
  class Attrappe extends EventEmitter {
    pid = undefined;
    private uhren: NodeJS.Timeout[] = [];
    constructor() {
      super();
      lauf.gestartet += 1;
      this.uhren.push(setTimeout(() => this.emit("message", { art: "bereit" }), 1));
    }
    send(auftrag: { saveId: string; stand: Uint8Array }) {
      const save = deserialize(auftrag.stand) as PersistedSaveGame;
      this.emit("message", { art: "schritt", schritt: "Spieltag auswerten" });
      this.uhren.push(setTimeout(() => {
        const dazwischen = lauf.waehrenddessen;
        lauf.waehrenddessen = null;
        dazwischen?.();
        if (lauf.verhalten === "haengt") return;
        if (lauf.verhalten === "stuerzt") return void this.emit("exit", 134, null);
        const gameState = { ...save.gameState, teams: save.gameState.teams.map((team, i) => (i === 0 ? { ...team, cash: team.cash + 100 } : team)) };
        const art = lauf.aufstellungen;
        const ergebnis = { ok: true, applied: true, auditLogId: "nebenlauf" };
        this.emit("message", { art: "fertig", ergebnis, daten: new Uint8Array(serialize(gameState)), folgt: art != null });
        if (art === "stuerzt") return void this.emit("exit", 134, null);
        if (art !== "kommen") return;
        const teams = gameState.teams.map((team, i) => (i === 1 ? { ...team, cash: team.cash + 7 } : team));
        const daten = new Uint8Array(serialize({ ...gameState, teams }));
        const melde = () => this.emit("message", { art: "aufstellungen", matchdayId: "md-neu", summary: { savedTeams: 3 }, daten });
        if (lauf.aufstellungenNachMs === 0) melde();
        else this.uhren.push(setTimeout(melde, lauf.aufstellungenNachMs));
      }, 20));
      return true;
    }
    kill() {
      this.uhren.forEach(clearTimeout);
      return true;
    }
  }
  const echt = await original<typeof import("node:child_process")>();
  const fork = () => new Attrappe();
  return { ...echt, default: { ...echt, fork }, fork };
});

vi.mock("node:os", async (original) => {
  const echt = await original<typeof import("node:os")>();
  const freemem = () => (speicher.freiMb == null ? echt.freemem() : speicher.freiMb * 1024 * 1024);
  return { ...echt, default: { ...echt, freemem }, freemem };
});

vi.mock("@/lib/season/matchday-progress-service", () => ({
  ADVANCE_MATCHDAY_CONFIRM_TOKEN: "ADVANCE_LOCAL_MATCHDAY",
  previewMatchdayAdvance: vi.fn(async () => ({ canApply: true })),
  executeMatchdayAdvance: alterWeg,
}));
vi.mock("@/lib/ai/ai-preseason-background-service", () => ({ starteKiMittelFensterLaufImHintergrund: vi.fn() }));

const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
const { createSaveRepository } = await import("@/lib/persistence/save-repository");
const {
  abschlussFortschritt,
  bestaetigeAbschlussVoraus,
  fuehreAbschlussAus,
  gebauteSchalter,
  rechneAbschlussVor,
  rechneAbschlussVoraus,
  uebernimmAufstellungen,
} = await import("@/lib/season/abschluss-nebenlauf");

const { letzterAbschluss } = await import("@/lib/season/abschluss-verlauf");
const { nimmRechenPlatz, nimmRechenPlatzSofort, rechenPlatzBesetzt } = await import("@/lib/season/rechen-reihe");

const persistence = createPersistenceService();
const { save } = persistence.bootstrapSingleplayerSave();
const spiel = { saveId: save.saveId, seasonId: save.gameState.season.id };
const klick = () => fuehreAbschlussAus({ ...spiel, source: "sqlite", execute: true, confirm: "ADVANCE_LOCAL_MATCHDAY" });
const aufDerPlatte = () => createSaveRepository().getSaveById(save.saveId)!.gameState;
const stand = () => persistence.getSaveById(save.saveId)!.gameState;
const setzeKasse = (index: number, cash: number) => {
  const gs = stand();
  persistence.saveSingleplayerState(save.saveId, { ...gs, teams: gs.teams.map((team, i) => (i === index ? { ...team, cash } : team)) });
};

describe("Spieltagsabschluss im Nebenlauf", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF", "an");
    vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF_MIN_FREI_MB", "0");
    lauf.gestartet = 0;
    lauf.verhalten = "rechnet";
    lauf.waehrenddessen = null;
    lauf.aufstellungen = null;
    lauf.aufstellungenNachMs = 0;
    speicher.freiMb = null;
    alterWeg.mockClear();
    setzeKasse(0, 1);
  });

  it("schreibt beim Vorrechnen nichts, der Klick uebernimmt ohne neue Rechnung", async () => {
    expect(await rechneAbschlussVor(spiel)).toBe(true);
    expect(aufDerPlatte().teams[0]!.cash).toBe(1);
    expect((await klick()).auditLogId).toBe("nebenlauf");
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    expect(lauf.gestartet).toBe(1);
  });

  it("rechnet neu, wenn nach dem Vorrechnen jemand schreibt, und behaelt dessen Aenderung", async () => {
    await rechneAbschlussVor(spiel);
    setzeKasse(1, 55);
    await klick();
    expect(aufDerPlatte().teams[1]!.cash).toBe(55);
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    expect(lauf.gestartet).toBe(2);
  });

  it("rechnet neu, wenn waehrend der Rechnung jemand schreibt", async () => {
    lauf.waehrenddessen = () => setzeKasse(1, 77);
    await klick();
    expect(aufDerPlatte().teams[1]!.cash).toBe(77);
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    expect(lauf.gestartet).toBe(2);
    expect(alterWeg).not.toHaveBeenCalled();
  });

  it("schreibt beim Doppelklick genau einmal", async () => {
    const [a, b] = await Promise.all([klick(), klick()]);
    expect(a).toBe(b);
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    expect(lauf.gestartet).toBe(1);
  });

  it("nimmt den bisherigen Weg, wenn der Kindprozess abstuerzt, haengt oder der Speicher knapp ist", async () => {
    lauf.verhalten = "stuerzt";
    expect((await klick()).auditLogId).toBe("alter-weg");
    lauf.verhalten = "haengt";
    vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF_TIMEOUT_MS", "50");
    expect((await klick()).auditLogId).toBe("alter-weg");
    lauf.verhalten = "rechnet";
    vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF_MIN_FREI_MB", "999999999");
    lauf.gestartet = 0;
    expect((await klick()).auditLogId).toBe("alter-weg");
    expect(lauf.gestartet).toBe(0);
    expect(aufDerPlatte().teams[0]!.cash).toBe(1);
  });

  it("rechnet auch zur Saisonmitte und am Saisonende im Nebenlauf und meldet den Schritt", async () => {
    const spieltage = stand().season.matchdayIds;
    for (const matchdayId of [spieltage[Math.floor(spieltage.length / 2) - 1]!, spieltage.at(-1)!]) {
      const gs = stand();
      persistence.saveSingleplayerState(save.saveId, { ...gs, matchdayState: { ...gs.matchdayState, matchdayId } });
      let gesehen: ReturnType<typeof abschlussFortschritt> = null;
      lauf.waehrenddessen = () => (gesehen = abschlussFortschritt(save.saveId));
      expect((await klick()).auditLogId).toBe("nebenlauf");
      expect(gesehen).toEqual({ schritt: "Spieltag auswerten", wartet: true });
      expect(abschlussFortschritt(save.saveId)).toBeNull();
      setzeKasse(0, 1);
    }
    expect(alterWeg).not.toHaveBeenCalled();
    const gs = stand();
    persistence.saveSingleplayerState(save.saveId, { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: spieltage[0]! } });
  });

  it("vermerkt fuer /api/health, welchen Weg der Klick genommen hat und warum den alten", async () => {
    await rechneAbschlussVor(spiel);
    await klick();
    expect(letzterAbschluss()).toMatchObject({ weg: "vorgerechnet", grund: null });
    setzeKasse(0, 1);
    await klick();
    expect(letzterAbschluss()).toMatchObject({ weg: "nebenlauf", grund: null });
    vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF_MIN_FREI_MB", "999999999");
    setzeKasse(0, 1);
    await klick();
    expect(letzterAbschluss()).toMatchObject({ weg: "alter-weg", grund: "zu wenig Speicher" });
    expect(typeof letzterAbschluss()!.dauerSekunden).toBe("number");
  });

  it("verlangt am Fensterspieltag mehr freien Speicher als sonst", async () => {
    vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF_MIN_FREI_MB", "");
    speicher.freiMb = 1400;
    expect((await klick()).auditLogId).toBe("nebenlauf");
    const spieltage = stand().season.matchdayIds;
    const gs = stand();
    persistence.saveSingleplayerState(save.saveId, { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: spieltage.at(-1)! } });
    expect((await klick()).auditLogId).toBe("alter-weg");
    speicher.freiMb = 1600;
    expect((await klick()).auditLogId).toBe("nebenlauf");
    const danach = stand();
    persistence.saveSingleplayerState(save.saveId, { ...danach, matchdayState: { ...danach.matchdayState, matchdayId: spieltage[0]! } });
  });

  it("rechnet an normalen Spieltagen ab 1000 MB und zur Saisonmitte ab 1200 MB", async () => {
    vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF_MIN_FREI_MB", "");
    speicher.freiMb = 950;
    expect((await klick()).auditLogId).toBe("alter-weg");
    speicher.freiMb = 1050;
    expect((await klick()).auditLogId).toBe("nebenlauf");
    const spieltage = stand().season.matchdayIds;
    const gs = stand();
    persistence.saveSingleplayerState(save.saveId, { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: spieltage[Math.floor(spieltage.length / 2) - 1]! } });
    setzeKasse(0, 1);
    expect((await klick()).auditLogId).toBe("alter-weg");
    speicher.freiMb = 1250;
    expect((await klick()).auditLogId).toBe("nebenlauf");
    const danach = stand();
    persistence.saveSingleplayerState(save.saveId, { ...danach, matchdayState: { ...danach.matchdayState, matchdayId: spieltage[0]! } });
  });

  it("beendet den Kindprozess, wenn waehrend der Rechnung der Speicher knapp wird", async () => {
    lauf.verhalten = "haengt";
    lauf.waehrenddessen = () => (speicher.freiMb = 100);
    expect((await klick()).auditLogId).toBe("alter-weg");
    expect(aufDerPlatte().teams[0]!.cash).toBe(1);
  });

  it("schreibt die mitgerechneten Aufstellungen erst auf Nachfrage und nur einmal", async () => {
    lauf.aufstellungen = "kommen";
    const kasseZwei = stand().teams[1]!.cash;
    expect(await rechneAbschlussVor(spiel)).toBe(true);
    expect((await klick()).auditLogId).toBe("nebenlauf");
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    expect(aufDerPlatte().teams[1]!.cash).toBe(kasseZwei);
    expect(await uebernimmAufstellungen(spiel)).toEqual({ matchdayId: "md-neu", summary: { savedTeams: 3 } });
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    expect(aufDerPlatte().teams[1]!.cash).toBe(kasseZwei + 7);
    expect(await uebernimmAufstellungen(spiel)).toBeNull();
    expect(lauf.gestartet).toBe(1);
    setzeKasse(1, kasseZwei);
  });

  it("verwirft die Aufstellungen, wenn seit dem Abschluss jemand gespeichert hat", async () => {
    lauf.aufstellungen = "kommen";
    await klick();
    setzeKasse(1, 55);
    expect(await uebernimmAufstellungen(spiel)).toBeNull();
    expect(aufDerPlatte().teams[1]!.cash).toBe(55);
  });

  it("behaelt den Abschluss, wenn erst die Aufstellungen scheitern", async () => {
    for (const art of ["stuerzt", "haengt"] as const) {
      lauf.aufstellungen = art;
      vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF_TIMEOUT_MS", "1500");
      setzeKasse(0, 1);
      expect((await klick()).auditLogId).toBe("nebenlauf");
      expect(await uebernimmAufstellungen(spiel)).toBeNull();
      expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    }
    expect(alterWeg).not.toHaveBeenCalled();
  });

  it("wartet beim Klick nicht auf die Aufstellungen, das Uebernehmen schon", async () => {
    lauf.aufstellungen = "kommen";
    lauf.aufstellungenNachMs = 150;
    speicher.freiMb = 4000;
    const kasseZwei = stand().teams[1]!.cash;
    expect((await klick()).auditLogId).toBe("nebenlauf");
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    expect(aufDerPlatte().teams[1]!.cash).toBe(kasseZwei);
    const [erster, zweiter] = await Promise.all([uebernimmAufstellungen(spiel), uebernimmAufstellungen(spiel)]);
    expect(erster).toEqual({ matchdayId: "md-neu", summary: { savedTeams: 3 } });
    expect(zweiter).toBeNull();
    expect(aufDerPlatte().teams[1]!.cash).toBe(kasseZwei + 7);
    setzeKasse(1, kasseZwei);
  });

  it("schreibt bei wenig freiem Speicher erst, wenn der Kindprozess fertig ist", async () => {
    lauf.aufstellungen = "kommen";
    lauf.aufstellungenNachMs = 150;
    // Wenig (unter 600 MB), aber ueber der Abbruchgrenze des Kindprozesses.
    speicher.freiMb = 300;
    const beginn = Date.now();
    await klick();
    expect(Date.now() - beginn).toBeGreaterThanOrEqual(140);
    expect(await uebernimmAufstellungen(spiel)).not.toBeNull();
    setzeKasse(1, 0);
  });

  it("nimmt das Vorausgerechnete nach dem Schreiben der Buchung", async () => {
    const vorBuchung = createPersistenceService().getSaveById(save.saveId)!;
    const gebucht = { ...vorBuchung, gameState: { ...vorBuchung.gameState, teams: vorBuchung.gameState.teams.map((t, i) => (i === 1 ? { ...t, cash: 33 } : t)) } };
    expect(await rechneAbschlussVoraus(spiel, gebucht, "buchung-1", () => true)).toBe(true);
    expect(aufDerPlatte().teams[0]!.cash).toBe(1);
    createSaveRepository().saveGameState({ saveId: save.saveId, gameState: gebucht.gameState });
    bestaetigeAbschlussVoraus(save.saveId, "buchung-1");
    expect((await klick()).auditLogId).toBe("nebenlauf");
    expect(lauf.gestartet).toBe(1);
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    expect(aufDerPlatte().teams[1]!.cash).toBe(33);
    expect(letzterAbschluss()).toMatchObject({ weg: "vorgerechnet" });
    setzeKasse(1, 0);
  });

  it("verwirft das Vorausgerechnete, wenn die Buchung nie geschrieben oder eine andere geschrieben wird", async () => {
    const vorBuchung = createPersistenceService().getSaveById(save.saveId)!;
    await rechneAbschlussVoraus(spiel, vorBuchung, "buchung-2", () => true);
    setzeKasse(1, 44);
    bestaetigeAbschlussVoraus(save.saveId, "buchung-anders");
    await klick();
    expect(lauf.gestartet).toBe(2);
    expect(aufDerPlatte().teams[1]!.cash).toBe(44);
    expect(aufDerPlatte().teams[0]!.cash).toBe(101);
    setzeKasse(1, 0);
  });

  it("rechnet nicht voraus, wenn die Buchung schon geschrieben ist oder der Schalter aus ist", async () => {
    const vorBuchung = createPersistenceService().getSaveById(save.saveId)!;
    expect(await rechneAbschlussVoraus(spiel, vorBuchung, "buchung-3", () => false)).toBe(false);
    vi.stubEnv("OLY_ABSCHLUSS_VORAUS", "aus");
    expect(await rechneAbschlussVoraus(spiel, vorBuchung, "buchung-4", () => true)).toBe(false);
    expect(lauf.gestartet).toBe(0);
  });

  it("wartet, solange eine andere große Rechnung läuft; das Vorrechnen stellt sich nicht an", async () => {
    const frei = nimmRechenPlatzSofort()!;
    expect(await rechneAbschlussVor(spiel)).toBe(false);
    const antwort = klick();
    await new Promise((r) => setTimeout(r, 60));
    expect(lauf.gestartet).toBe(0);
    // Was in der Wartezeit geschrieben wird, zählt mit.
    setzeKasse(1, 555);
    frei();
    expect(await antwort).toMatchObject({ auditLogId: "nebenlauf" });
    expect(lauf.gestartet).toBe(1);
    expect(aufDerPlatte().teams[1]!.cash).toBe(555);
    expect(rechenPlatzBesetzt()).toBe(false);
  });

  it("eine Vorausrechnung ohne Buchung macht den Platz frei, sobald jemand wartet", async () => {
    lauf.verhalten = "haengt";
    const voraus = rechneAbschlussVoraus(spiel, persistence.getSaveById(save.saveId)!, "buchung-x", () => true);
    await vi.waitFor(() => expect(lauf.gestartet).toBe(1));
    const frei = await nimmRechenPlatz();
    expect(await voraus).toBe(false);
    frei();
  });

  it("laesst sich abschalten", async () => {
    vi.stubEnv("OLY_ABSCHLUSS_NEBENLAUF", "aus");
    expect(await rechneAbschlussVor(spiel)).toBe(false);
    expect((await klick()).auditLogId).toBe("alter-weg");
    expect(lauf.gestartet).toBe(0);
  });

  it("reicht dem Thread jeden NEXT_PUBLIC-Schalter weiter, den der Server-Code liest", () => {
    const gelesen = new Set<string>();
    const suche = (ordner: string) => {
      for (const eintrag of readdirSync(ordner, { withFileTypes: true })) {
        const pfad = path.join(ordner, eintrag.name);
        if (eintrag.isDirectory()) suche(pfad);
        else if (/\.tsx?$/.test(eintrag.name)) {
          for (const treffer of readFileSync(pfad, "utf8").matchAll(/process\.env\.(NEXT_PUBLIC_OLY_[A-Z0-9_]+)/g)) gelesen.add(treffer[1]!);
        }
      }
    };
    suche(path.resolve(process.cwd(), "lib"));
    gelesen.delete("NEXT_PUBLIC_OLY_BUILD_SHA");
    gelesen.delete("NEXT_PUBLIC_OLY_BUILD_DATE");
    const weitergereicht = new Set(Object.keys(gebauteSchalter()));
    expect([...gelesen].filter((name) => !weitergereicht.has(name))).toEqual([]);
  });
});
