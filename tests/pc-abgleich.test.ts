/**
 * PC-Abgleich (`docs/regeln/pc-abgleich.md`): Server und PC sind hier zwei eigene Datenbankdateien in EINEM Prozess. Der
 * PC ruft die echte Route auf; vor jedem Aufruf wird auf die Server-Datei umgeschaltet, danach zurueck.
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository, vergissZwischenstaende } from "@/lib/persistence/save-repository";
import { closeDatabaseForMaintenance, getDatabase } from "@/lib/persistence/sqlite";
import { GET as route, POST as routePost } from "@/app/api/pc-abgleich/[aktion]/route";
import { apiBrauchtAnmeldung } from "@/proxy";
import { leseAusleihe } from "@/lib/pc-abgleich/ausleihe";
import { erzeugeGeraeteSchluessel, pruefeGeraeteSchluessel, sperreGeraeteVon } from "@/lib/pc-abgleich/geraete";
import { pcAgent, type PcZustand } from "@/lib/pc-abgleich/pc-agent";
import { nebenstandGesehen, uebernehmen } from "@/lib/pc-abgleich/server-dienst";
import { bauePaket, leseVerzeichnis, mitPaket, pruefsummeAus, spielePaketEin } from "@/lib/pc-abgleich/stand";

const PASSWORT = "nur-fuer-den-test";
const wurzel = mkdtempSync(path.join(os.tmpdir(), "oly-pc-test-"));
const ORTE = { server: path.join(wurzel, "server", "oly.sqlite"), pc: path.join(wurzel, "pc", "oly.sqlite") };
type Ort = keyof typeof ORTE;
const altePfade = { db: process.env.OLY_APP_SQLITE_PATH, schalter: process.env.OLY_PC_ABGLEICH };

let saveId = "";
let jetztBei: Ort = "server";

function beiOrt(ort: Ort) {
  if (saveId) vergissZwischenstaende(saveId);
  closeDatabaseForMaintenance();
  process.env.OLY_APP_SQLITE_PATH = ORTE[ort];
  process.env.OLY_PC_ABGLEICH = ort === "server" ? "an" : "pc";
  jetztBei = ort;
  if (saveId) vergissZwischenstaende(saveId);
}

function auf<T>(ort: Ort, tun: () => T): T {
  const vorher = jetztBei;
  beiOrt(ort);
  try {
    return tun();
  } finally {
    beiOrt(vorher);
  }
}

const stand = () => createPersistenceService().getSaveById(saveId)!.gameState;
/** Beim Laden nachgerechnete Werte tragen die Uhrzeit des Ladens; gespeichert ist beides gleich (Pruefsumme). */
const ohneLadezeit = (state: GameState) => JSON.parse(JSON.stringify(state, (schluessel, wert) => (schluessel === "generatedAt" ? undefined : wert))) as unknown;
const abdruck = (id = saveId) => pruefsummeAus(leseVerzeichnis(getDatabase(), id));

/** Eine gespeicherte Aktion, wie sie ein Klick ausloest. */
function spiele(betrag: number, basis: GameState = stand()) {
  const [erstes, ...rest] = basis.teams;
  return createPersistenceService().saveSingleplayerState(saveId, { ...basis, teams: [{ ...erstes!, cash: erstes!.cash + betrag }, ...rest] });
}
const kasse = () => stand().teams[0]!.cash;

/** Netz zwischen PC und Server, mit Stoerungen. */
const netz = { weg: false, antwortVerloren: false, abgeschnitten: false };
const holen: typeof fetch = async (eingabe, init) => {
  if (netz.weg) throw new TypeError("fetch failed");
  const url = new URL(String(eingabe));
  const aktion = url.pathname.split("/").pop()!;
  let body = init?.body as BodyInit | undefined;
  if (netz.abgeschnitten && body instanceof Uint8Array) body = body.slice(0, Math.floor(body.length / 2));
  const anfrage = new Request(url, { method: init?.method ?? "GET", headers: init?.headers, body });
  const vorher = jetztBei;
  beiOrt("server");
  try {
    const antwort = await (anfrage.method === "GET" ? route : routePost)(anfrage, { params: Promise.resolve({ aktion }) });
    if (netz.antwortVerloren) throw new TypeError("terminated");
    return antwort;
  } finally {
    beiOrt(vorher);
  }
};

const zustand: PcZustand = { server: "http://server", geraet: "Test-PC" };
const meldungen: string[] = [];
const neuerAgent = () => pcAgent(zustand, { zustandsDatei: path.join(wurzel, "pc", "abgleich.json"), melde: (t) => meldungen.push(t), holen });
let agent = neuerAgent();

beforeAll(async () => {
  process.env.OLY_USER_CHRIS_PASSWORD = PASSWORT;
  beiOrt("server");
  saveId = createPersistenceService().bootstrapSingleplayerSave().save.saveId;
  beiOrt("pc");
  await agent.anmelden("chris", PASSWORT);
}, 120_000);

afterAll(() => {
  closeDatabaseForMaintenance();
  process.env.OLY_APP_SQLITE_PATH = altePfade.db;
  if (altePfade.schalter === undefined) delete process.env.OLY_PC_ABGLEICH;
  else process.env.OLY_PC_ABGLEICH = altePfade.schalter;
  rmSync(wurzel, { recursive: true, force: true });
});

beforeEach(() => {
  netz.weg = netz.antwortVerloren = netz.abgeschnitten = false;
  meldungen.length = 0;
});

describe("PC-Abgleich", () => {
  it("leiht aus: am PC liegt danach genau der Server-Stand", async () => {
    const spieleListe = await agent.spiele();
    expect(spieleListe.map((s) => s.saveId)).toContain(saveId);
    await agent.leiheAus(saveId, "");
    const amServer = auf("server", () => ({ abdruck: abdruck(), state: stand() }));
    expect(abdruck()).toBe(amServer.abdruck);
    expect(ohneLadezeit(stand())).toEqual(ohneLadezeit(amServer.state));
  }, 120_000);

  it("sperrt den verliehenen Spielstand auf der Website", () => {
    auf("server", () => {
      expect(() => spiele(1)).toThrow(/läuft gerade auf dem PC/);
      createSaveRepository().deleteSaves([saveId]);
      expect(createPersistenceService().getSaveById(saveId)).toBeTruthy();
    });
  });

  it("schreibt nach einer Aktion nur das Geaenderte zurueck, danach sind beide gleich", async () => {
    spiele(1000);
    expect(agent.offeneAenderungen()).toBe(true);
    const klein = await bauePaket(getDatabase(), saveId, { bekannt: new Map(zustand.spiel!.verzeichnis), katalog: new Set(zustand.spiel!.katalog) });
    const voll = await bauePaket(getDatabase(), saveId);
    expect(klein.datei.length).toBeLessThan(voll.datei.length / 3);

    expect(await agent.uebertrage()).toBe("uebertragen");
    const pc = { abdruck: abdruck(), state: stand() };
    auf("server", () => {
      expect(abdruck()).toBe(pc.abdruck);
      expect(ohneLadezeit(stand())).toEqual(ohneLadezeit(pc.state));
    });
    expect(await agent.uebertrage()).toBe("nichts");
  }, 60_000);

  it("Internet weg: weiterspielen, spaeter nachreichen", async () => {
    netz.weg = true;
    spiele(10);
    await expect(agent.uebertrage()).rejects.toThrow(/fetch failed/);
    spiele(10);
    netz.weg = false;
    expect(await agent.uebertrage()).toBe("uebertragen");
    const hier = kasse();
    expect(auf("server", kasse)).toBe(hier);
  }, 60_000);

  it("Abbruch mitten in der Uebertragung: der Server bleibt unveraendert", async () => {
    const vorher = auf("server", () => abdruck());
    spiele(5);
    netz.abgeschnitten = true;
    await expect(agent.uebertrage()).rejects.toThrow(/nicht vollständig/);
    expect(auf("server", () => abdruck())).toBe(vorher);
    netz.abgeschnitten = false;
    expect(await agent.uebertrage()).toBe("uebertragen");
  }, 60_000);

  it("Antwort verloren und Neustart: nichts doppelt, nichts verloren", async () => {
    spiele(7);
    netz.antwortVerloren = true;
    await expect(agent.uebertrage()).rejects.toThrow();
    netz.antwortVerloren = false;
    spiele(7);
    // Neuer Prozess: liest den Zustand neu; der Server ist ebenfalls neu gestartet (jede Anfrage oeffnet die Datei neu).
    agent = neuerAgent();
    expect(await agent.wiederAufnehmen("")).toBe("weiter");
    const hier = kasse();
    expect(auf("server", kasse)).toBe(hier);
    expect(auf("server", () => leseAusleihe(getDatabase(), saveId)!.status)).toBe("aktiv");
  }, 60_000);

  it("Uebernahme auf der Website mitten im Spiel: der PC ueberschreibt nichts und legt seinen Stand daneben", async () => {
    const alterTab = auf("server", stand);
    spiele(100);
    await agent.uebertrage();
    auf("server", () => {
      uebernehmen("chris", saveId);
      // Ein Fenster von vor der PC-Sitzung darf nicht mehr schreiben.
      expect(() => spiele(1, { ...alterTab, saveVersion: (alterTab.saveVersion ?? 1) })).toThrow();
      spiele(50_000);
    });
    const serverKasse = auf("server", kasse);

    spiele(3);
    const pcKasse = kasse();
    expect(await agent.uebertrage()).toBe("uebernommen");
    expect(auf("server", kasse)).toBe(serverKasse);
    expect(() => spiele(1)).toThrow(/gesperrt/);

    auf("server", () => {
      const ausleihe = leseAusleihe(getDatabase(), saveId)!;
      const neben = createPersistenceService().getSaveById(ausleihe.nebenstand_save_id!)!;
      expect(neben.name).toMatch(/\(PC /);
      expect(neben.gameState.teams[0]!.cash).toBe(pcKasse);
      expect(neben.gameState.scenarioMeta?.saveCategory).toBe("recovery");
      nebenstandGesehen("chris", saveId);
    });
  }, 120_000);

  it("holt danach den Website-Stand neu", async () => {
    expect(await agent.wiederAufnehmen("")).toBe("neu-holen");
    await agent.leiheAus(saveId, "");
    const hier = kasse();
    expect(auf("server", kasse)).toBe(hier);
    spiele(2);
    await agent.beende();
    expect(auf("server", () => leseAusleihe(getDatabase(), saveId)!.status)).toBe("zurueckgegeben");
    auf("server", () => spiele(1));
  }, 120_000);

  it("spielt ein Paket nur auf der richtigen Grundlage ein", async () => {
    beiOrt("server");
    try {
      const paket = await bauePaket(getDatabase(), saveId);
      const vorher = abdruck();
      await mitPaket(paket.datei, (db, meta) => {
        expect(() => spielePaketEin(getDatabase(), db, meta, { saveId, modus: "aendern", basis: "falsch" })).toThrow("basis_veraltet");
        expect(() => spielePaketEin(getDatabase(), db, meta, { saveId, modus: "ersetzen", ziel: "falsch" })).toThrow("Gegenprobe");
      });
      expect(abdruck()).toBe(vorher);
      await expect(mitPaket(paket.datei.subarray(0, 500), () => null)).rejects.toThrow();
    } finally {
      beiOrt("pc");
    }
  }, 60_000);

  it("ausgeschaltet: keine Route, keine Sperre, keine Ausnahme im Tuersteher", async () => {
    auf("server", () => {
      delete process.env.OLY_PC_ABGLEICH;
      getDatabase().prepare("UPDATE pc_ausleihen SET status = 'aktiv' WHERE save_id = ?").run(saveId);
      spiele(1);
      process.env.OLY_PC_ABGLEICH = "an";
      getDatabase().prepare("UPDATE pc_ausleihen SET status = 'zurueckgegeben' WHERE save_id = ?").run(saveId);
    });
    const vorher = process.env.OLY_PC_ABGLEICH;
    delete process.env.OLY_PC_ABGLEICH;
    const antwort = await route(new Request("http://server/api/pc-abgleich/spiele"), { params: Promise.resolve({ aktion: "spiele" }) });
    process.env.OLY_PC_ABGLEICH = vorher;
    expect(antwort.status).toBe(404);
    const mitAnmeldung = { OLY_AUTH_ENABLED: "1" } as unknown as NodeJS.ProcessEnv;
    expect(apiBrauchtAnmeldung("/api/pc-abgleich/spiele", mitAnmeldung)).toBe(true);
    expect(apiBrauchtAnmeldung("/api/pc-abgleich/spiele", { ...mitAnmeldung, OLY_PC_ABGLEICH: "an" })).toBe(false);
    expect(apiBrauchtAnmeldung("/api/ausleihe", { ...mitAnmeldung, OLY_PC_ABGLEICH: "an" })).toBe(true);
  });

  it("Geraeteschluessel: falsch, verfallen und gesperrt kommen nicht durch", () => {
    auf("server", () => {
      const schluessel = erzeugeGeraeteSchluessel("chris", "Zweitgeraet");
      expect(pruefeGeraeteSchluessel(`Bearer ${schluessel}`)?.benutzer).toBe("chris");
      expect(pruefeGeraeteSchluessel(`Bearer ${schluessel}x`)).toBeNull();
      expect(pruefeGeraeteSchluessel(null)).toBeNull();
      expect(pruefeGeraeteSchluessel(`Bearer ${schluessel}`, Date.now() + 91 * 24 * 3600 * 1000)).toBeNull();
      sperreGeraeteVon("chris");
      expect(pruefeGeraeteSchluessel(`Bearer ${schluessel}`)).toBeNull();
    });
  });
});
