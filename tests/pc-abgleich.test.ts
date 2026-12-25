/**
 * PC-Abgleich (`docs/regeln/pc-abgleich.md`): Server und PC sind hier zwei eigene Datenbankdateien in EINEM Prozess. Der
 * PC ruft die echte Route auf; vor jedem Aufruf wird auf die Server-Datei umgeschaltet, danach zurueck.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import Database from "better-sqlite3";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository, vergissZwischenstaende } from "@/lib/persistence/save-repository";
import { closeDatabaseForMaintenance, getDatabase } from "@/lib/persistence/sqlite";
import { GET as route, POST as routePost } from "@/app/api/pc-abgleich/[aktion]/route";
import { apiBrauchtAnmeldung } from "@/proxy";
import { nimmSperre } from "@/scripts/lokal/sperre.mjs";
import { leseAusleihe } from "@/lib/pc-abgleich/ausleihe";
import { erzeugeGeraeteSchluessel, pruefeGeraeteSchluessel, sperreGeraeteVon } from "@/lib/pc-abgleich/geraete";
import { leseZustand, pcAgent, type PcZustand } from "@/lib/pc-abgleich/pc-agent";
import { nebenstandGesehen, sicherungFaellig, spieleFuerPc, uebernehmen } from "@/lib/pc-abgleich/server-dienst";
import { bauePaket, leseVerzeichnis, mitPaket, pruefsummeAus, spielePaketEin } from "@/lib/pc-abgleich/stand";

const PASSWORT = "nur-fuer-den-test";
const wurzel = mkdtempSync(path.join(os.tmpdir(), "oly-pc-test-"));
const ORTE = { server: path.join(wurzel, "server", "oly.sqlite"), pc: path.join(wurzel, "pc", "oly.sqlite") };
type Ort = keyof typeof ORTE;
const altePfade = { db: process.env.OLY_APP_SQLITE_PATH, schalter: process.env.OLY_PC_ABGLEICH };

let saveId = "";
let jetztBei: Ort = "server";
const weitereIds: string[] = [];
const vergiss = () => [saveId, ...weitereIds].filter(Boolean).forEach(vergissZwischenstaende);

function beiOrt(ort: Ort) {
  vergiss();
  closeDatabaseForMaintenance();
  process.env.OLY_APP_SQLITE_PATH = ORTE[ort];
  process.env.OLY_PC_ABGLEICH = ort === "server" ? "an" : "pc";
  jetztBei = ort;
  vergiss();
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

const stand = (id = saveId) => createPersistenceService().getSaveById(id)!.gameState;
/** Beim Laden nachgerechnete Werte tragen die Uhrzeit des Ladens; gespeichert ist beides gleich (Pruefsumme). */
const ohneLadezeit = (state: GameState) => JSON.parse(JSON.stringify(state, (schluessel, wert) => (schluessel === "generatedAt" ? undefined : wert))) as unknown;
const abdruck = (id = saveId) => pruefsummeAus(leseVerzeichnis(getDatabase(), id));

/** Eine gespeicherte Aktion, wie sie ein Klick ausloest. */
function spiele(betrag: number, basis?: GameState, id = saveId) {
  const vorlage = basis ?? stand(id);
  const [erstes, ...rest] = vorlage.teams;
  return createPersistenceService().saveSingleplayerState(id, { ...vorlage, teams: [{ ...erstes!, cash: erstes!.cash + betrag }, ...rest] });
}
const kasse = (id = saveId) => stand(id).teams[0]!.cash;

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
const zustandsDatei = path.join(wurzel, "pc", "abgleich.json");
const neuerAgent = (z: PcZustand = zustand) => pcAgent(z, { zustandsDatei, melde: (t) => meldungen.push(t), holen });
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
      // Der PC-Start nimmt Nummer 1: die frisch angelegte Kopie darf sich nicht vor das weitergespielte Spiel schieben.
      const liste = spieleFuerPc("chris").spiele.map((s) => s.saveId);
      expect(liste.indexOf(neben.saveId)).toBeGreaterThan(liste.indexOf(saveId));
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
    expect(apiBrauchtAnmeldung("/api/pc-abgleich/spiele", { ...mitAnmeldung, OLY_PC_ABGLEICH: " An " })).toBe(false);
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

/** Funde der Pruefung vom 24.12. (`abnahme/pc-abgleich-24-12/funde.md`): jeder Test war ohne seine Behebung rot. */
describe("PC-Abgleich: Luecken aus der Pruefung", () => {
  /** Frisch vom Server geliehen, mit gueltigem Schluessel und heilem Netz. */
  async function frischGeliehen(id = saveId) {
    beiOrt("pc");
    netz.weg = netz.antwortVerloren = netz.abgeschnitten = false;
    await agent.anmelden("chris", PASSWORT);
    agent = neuerAgent();
    await agent.wiederAufnehmen("");
    await agent.leiheAus(id, "");
  }
  /** Kassenstaende aller neben das Original gelegten PC-Staende auf dem Server. */
  const nebenKassen = () =>
    auf("server", () =>
      (getDatabase().prepare("SELECT save_id FROM saves WHERE save_id LIKE '%-pc-%'").all() as Array<{ save_id: string }>).map(({ save_id }) => {
        weitereIds.push(save_id);
        return kasse(save_id);
      }),
    );
  const serverStatus = () => auf("server", () => leseAusleihe(getDatabase(), saveId)!.status);

  it("1: Antwort verloren und ohne Neustart weitergespielt: keine Sperre, kein zweiter Spielstand", async () => {
    await frischGeliehen();
    const vorher = nebenKassen().length;
    spiele(11);
    netz.antwortVerloren = true;
    await expect(agent.uebertrage()).rejects.toThrow();
    netz.antwortVerloren = false;
    spiele(11);
    expect(await agent.uebertrage()).toBe("uebertragen");
    const hier = kasse();
    expect(auf("server", () => kasse())).toBe(hier);
    expect(nebenKassen().length).toBe(vorher);
    expect(serverStatus()).toBe("aktiv");
  }, 120_000);

  it("2: ein Fenster von vor dem Holen schreibt am PC nicht mehr", async () => {
    await frischGeliehen();
    spiele(20);
    await agent.uebertrage();
    const altesFenster = stand();
    auf("server", () => {
      uebernehmen("chris", saveId);
      spiele(500);
      spiele(500);
    });
    expect(await agent.wiederAufnehmen("")).toBe("neu-holen");
    await agent.leiheAus(saveId, "");
    const geholt = kasse();
    expect(() => spiele(1, altesFenster)).toThrow();
    expect(kasse()).toBe(geholt);
    spiele(1);
    expect(kasse()).toBe(geholt + 1);
  }, 120_000);

  it("A: ein Fenster mit HOEHERER Version als der geholte Stand schreibt nicht, am PC wie auf der Website", async () => {
    await frischGeliehen();
    netz.weg = true;
    for (let i = 0; i < 4; i += 1) spiele(40);
    const altesFenster = stand();
    auf("server", () => {
      uebernehmen("chris", saveId);
      spiele(1);
      expect(stand().saveVersion!).toBeLessThan(altesFenster.saveVersion!);
      expect(() => spiele(1, altesFenster)).toThrow();
    });
    netz.weg = false;
    expect(await agent.wiederAufnehmen("")).toBe("neu-holen");
    await agent.leiheAus(saveId, "");
    const geholt = kasse();
    expect(() => spiele(1, altesFenster)).toThrow();
    expect(kasse()).toBe(geholt);
    // Normale Zuege, auch zwei nacheinander aus demselben frisch gelesenen Stand, gehen weiter.
    spiele(1);
    spiele(1);
    expect(kasse()).toBe(geholt + 2);
  }, 120_000);

  it("B: die Startsperre gilt nur, solange sie aufgefrischt wird", () => {
    const datei = path.join(wurzel, "laeuft.pid");
    const freigabe = nimmSperre(datei)!;
    expect(freigabe).toBeTypeOf("function");
    expect(nimmSperre(datei)).toBeNull();
    // Harter Abbruch: die Datei bleibt liegen, die Nummer gehoert inzwischen einem anderen laufenden Prozess.
    const alt = new Date(Date.now() - 61_000);
    utimesSync(datei, alt, alt);
    const neu = nimmSperre(datei);
    expect(neu).toBeTypeOf("function");
    neu!();
    freigabe();
    expect(existsSync(datei)).toBe(false);
  });

  it("3: am PC entsteht kein neuer Spielstand, und was nur hier liegt, wird nie weggeraeumt", async () => {
    await frischGeliehen();
    const dienst = createPersistenceService();
    expect(() => dienst.createSave("Neu am PC", "user_local")).toThrow(/dort anlegen/);
    expect(() => dienst.cloneSave(saveId, "Kopie", "user_local", { activate: false })).toThrow(/dort anlegen/);
    // Ein Rest, der nur am PC liegt.
    const paket = await bauePaket(getDatabase(), saveId);
    await mitPaket(paket.datei, (db, meta) => spielePaketEin(getDatabase(), db, meta, { saveId: "save-nur-pc", modus: "ersetzen", umbenennen: true }));
    for (let i = 0; i < 4; i += 1) {
      await agent.beende();
      auf("server", () => spiele(1));
      await agent.leiheAus(saveId, "");
    }
    const ordner = path.join(wurzel, "pc", "alt", "behalten");
    const gerettet = readdirSync(ordner).some((name) => {
      const db = new Database(path.join(ordner, name), { readonly: true });
      try {
        return Boolean(db.prepare("SELECT 1 FROM saves WHERE save_id = 'save-nur-pc'").get());
      } finally {
        db.close();
      }
    });
    expect(gerettet).toBe(true);
  }, 180_000);

  it("4: abgleich.json unlesbar: die vorige Fassung springt ein, ohne sie liegt der PC-Stand auf der Website", async () => {
    await frischGeliehen();
    netz.weg = true;
    spiele(77);
    await expect(agent.uebertrage()).rejects.toThrow();
    netz.weg = false;
    const pcKasse = kasse();

    writeFileSync(zustandsDatei, "");
    expect(leseZustand(zustandsDatei, zustand.server, zustand.geraet).spiel?.saveId).toBe(saveId);

    rmSync(`${zustandsDatei}.vorher`, { force: true });
    const leer = leseZustand(zustandsDatei, zustand.server, zustand.geraet);
    expect(leer.spiel).toBeUndefined();
    const neu = neuerAgent(leer);
    await neu.anmelden("chris", PASSWORT);
    expect(await neu.wiederAufnehmen("")).toBe("neu-holen");
    expect(nebenKassen()).toContain(pcKasse);
  }, 120_000);

  it("5: Original auf der Website geloescht: der PC startet trotzdem, sein Stand liegt dort", async () => {
    for (const zurueckgegeben of [false, true]) {
      const zweit = auf("server", () => createPersistenceService().cloneSave(saveId, "Zweites Spiel", "user_local", { activate: false }).saveId);
      weitereIds.push(zweit);
      await frischGeliehen(zweit);
      if (zurueckgegeben) await agent.beende();
      netz.weg = true;
      spiele(33, undefined, zweit);
      netz.weg = false;
      const pcKasse = kasse(zweit);
      auf("server", () => {
        uebernehmen("chris", zweit);
        createSaveRepository().deleteSaves([zweit]);
        expect(createPersistenceService().getSaveById(zweit)).toBeFalsy();
      });
      expect(await agent.wiederAufnehmen("")).toBe("neu-holen");
      expect(nebenKassen()).toContain(pcKasse);
    }
  }, 180_000);

  it("6: die Datenbank ist kurz nicht schreibbar: die Schleife laeuft weiter und reicht nach", async () => {
    await frischGeliehen();
    const tick = agent.begleiter({ ruhe: 0, hoechstens: 0, takt: 0 });
    spiele(2);
    netz.weg = true;
    getDatabase().pragma("query_only = ON");
    try {
      await expect(tick(1_000)).resolves.toBeUndefined();
    } finally {
      getDatabase().pragma("query_only = OFF");
    }
    netz.weg = false;
    await tick(120_000);
    const hier = kasse();
    expect(auf("server", () => kasse())).toBe(hier);
  }, 120_000);

  it("7: Start ohne Netz nach der Rueckgabe: sobald das Netz da ist, wird angeschlossen und nachgereicht", async () => {
    await frischGeliehen();
    await agent.beende();
    agent = neuerAgent();
    let tick = agent.begleiter({ ruhe: 0, hoechstens: 0, takt: 0 });
    netz.weg = true;
    spiele(44);
    await tick(1_000);
    netz.weg = false;
    await tick(200_000);
    let hier = kasse();
    expect(auf("server", () => kasse())).toBe(hier);
    expect(serverStatus()).toBe("aktiv");

    // Hat die Website inzwischen weitergespielt, bleibt ihr Stand und der vom PC liegt daneben.
    await agent.beende();
    agent = neuerAgent();
    tick = agent.begleiter({ ruhe: 0, hoechstens: 0, takt: 0 });
    netz.weg = true;
    spiele(5);
    hier = kasse();
    auf("server", () => spiele(1000));
    const amServer = auf("server", () => kasse());
    await tick(1_000);
    netz.weg = false;
    await tick(200_000);
    expect(auf("server", () => kasse())).toBe(amServer);
    expect(nebenKassen()).toContain(hier);
    expect(() => spiele(1)).toThrow(/gesperrt/);
  }, 180_000);

  it("8: Zeilen mit fremder Spielstand-Kennung werden abgewiesen, leere Pruefsummen auch", async () => {
    nebenKassen();
    const fremd = weitereIds.at(-1)!;
    beiOrt("server");
    try {
      const vorher = abdruck(fremd);
      const paket = await bauePaket(getDatabase(), saveId);
      const datei = path.join(wurzel, "gefaelscht.sqlite");
      writeFileSync(datei, gunzipSync(paket.datei));
      const roh = new Database(datei);
      roh.prepare("UPDATE teams SET save_id = ?").run(fremd);
      roh.close();
      await expect(mitPaket(gzipSync(readFileSync(datei)), (db, meta) => spielePaketEin(getDatabase(), db, meta, { saveId, modus: "aendern" }))).rejects.toThrow(/anderen Spielstand/);
      expect(abdruck(fremd)).toBe(vorher);
      await mitPaket(paket.datei, (db, meta) => {
        expect(() => spielePaketEin(getDatabase(), db, meta, { saveId, modus: "aendern", basis: "" })).toThrow(/Pruefsumme fehlt/);
        expect(() => spielePaketEin(getDatabase(), db, meta, { saveId, modus: "aendern", ziel: "" })).toThrow(/Pruefsumme fehlt/);
      });
    } finally {
      beiOrt("pc");
    }
  }, 120_000);

  it("klein: nachgeruestete leere Spalte zaehlt nicht, Netz weg ohne Zug zeigt nichts Offenes, Sicherung nicht nach jedem Zug", async () => {
    await frischGeliehen();
    const vorher = abdruck();
    getDatabase().exec("ALTER TABLE teams ADD COLUMN spaeter TEXT");
    expect(abdruck()).toBe(vorher);
    getDatabase().exec("ALTER TABLE teams DROP COLUMN spaeter");

    const tick = agent.begleiter({ ruhe: 0, hoechstens: 0, takt: 0 });
    netz.weg = true;
    await tick(1_000);
    await tick(200_000);
    expect(leseAusleihe(getDatabase(), saveId)).toMatchObject({ netz: "offline", offen: 0 });
    netz.weg = false;
    await tick(400_000);
    await tick(500_000);
    expect(leseAusleihe(getDatabase(), saveId)).toMatchObject({ netz: "ok", offen: 0 });

    spiele(1);
    await agent.uebertrage();
    beiOrt("server");
    try {
      expect(await sicherungFaellig(saveId)).toBe(false);
      expect(await sicherungFaellig(saveId, Date.now() + 11 * 60_000)).toBe(true);
    } finally {
      beiOrt("pc");
    }
  }, 120_000);
});
