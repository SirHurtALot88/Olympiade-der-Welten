/**
 * PC-Seite des Abgleichs: holt den Spielstand, schickt nach jeder gespeicherten Aktion die geaenderten Zeilen zurueck und
 * merkt, wenn die Website uebernommen hat. Laeuft als eigener Prozess neben dem lokalen Spielserver (bremst keinen Klick).
 *
 * Regel: Ein Stand mit nicht uebertragenen Aenderungen wird nie ueberschrieben. Passt er nicht mehr auf den Server-Stand,
 * geht er als eigener Spielstand dorthin.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { closeDatabaseForMaintenance, getDatabase, getDatabasePath } from "@/lib/persistence/sqlite";
import { leseAusleihe, schreibeAusleihe } from "@/lib/pc-abgleich/ausleihe";
import { bauePaket, katalogSchluessel, leseVerzeichnis, mitPaket, pruefsummeAus, schemaKennung, spielePaketEin, type Verzeichnis } from "@/lib/pc-abgleich/stand";

export type PcZustand = {
  server: string;
  geraet: string;
  benutzer?: string;
  schluessel?: string;
  /** Regel-Schalter des Servers, fuer Starts ohne Netz. */
  schalter?: Record<string, string>;
  /** Programmstand des Servers. */
  commit?: string;
  spiel?: {
    saveId: string;
    name: string;
    /** Laufende Ausleihe; fehlt nach der Rueckgabe. */
    ausleiheId?: string;
    /** Zuletzt mit dem Server gleicher Stand. */
    basis: string;
    verzeichnis: Array<[string, string]>;
    /** Katalogeintraege, die der Server schon hat. */
    katalog: string[];
    /** Gerade verschickt, Antwort noch offen. */
    unterwegs?: { ziel: string; verzeichnis: Array<[string, string]> };
  };
};

/** Kein Netz, Server startet neu, Zeitueberschreitung: spaeter noch einmal. */
export class NetzFehler extends Error {}
/** Der Server lehnt ab; `code` sagt warum. */
export class Absage extends Error {
  constructor(
    readonly code: string,
    meldung: string,
  ) {
    super(meldung);
  }
}

export function leseZustand(datei: string, server: string, geraet: string): PcZustand {
  try {
    const gelesen = JSON.parse(fs.readFileSync(datei, "utf8")) as PcZustand;
    // Schluessel und Stand gelten nur fuer den Server, von dem sie stammen.
    if (gelesen.server === server) return gelesen;
  } catch {
    // erster Start
  }
  return { server, geraet };
}

export function speichereZustand(datei: string, zustand: PcZustand): void {
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(`${datei}.neu`, JSON.stringify(zustand), { mode: 0o600 });
  fs.renameSync(`${datei}.neu`, datei);
}

export type Holen = typeof fetch;

export function serverZugang(zustand: Pick<PcZustand, "server" | "schluessel">, holen: Holen = fetch) {
  async function rufe(aktion: string, init: RequestInit & { zeit?: number } = {}): Promise<Response> {
    let antwort: Response;
    try {
      antwort = await holen(`${zustand.server}/api/pc-abgleich/${aktion}`, {
        ...init,
        signal: AbortSignal.timeout(init.zeit ?? 120_000),
        headers: { ...(zustand.schluessel ? { authorization: `Bearer ${zustand.schluessel}` } : {}), ...(init.headers as Record<string, string>) },
      });
    } catch (fehler) {
      throw new NetzFehler(fehler instanceof Error ? fehler.message : String(fehler));
    }
    if (antwort.ok) return antwort;
    const inhalt = (await antwort.json().catch(() => null)) as { code?: string; meldung?: string } | null;
    if (!inhalt?.code || antwort.status >= 500) throw new NetzFehler(`Der Server antwortet mit ${antwort.status}.`);
    throw new Absage(inhalt.code, inhalt.meldung ?? inhalt.code);
  }
  const json = async <T>(aktion: string, koerper?: unknown, zeit?: number) =>
    (await rufe(aktion, koerper === undefined ? { zeit } : { method: "POST", body: JSON.stringify(koerper), headers: { "content-type": "application/json" }, zeit })).json() as Promise<T>;
  const paket = async <T>(aktion: string, datei: Buffer, kopf: Record<string, string>) =>
    (
      await rufe(aktion, {
        method: "POST",
        body: new Uint8Array(datei),
        headers: {
          "content-type": "application/gzip",
          "x-oly-sha256": createHash("sha256").update(datei).digest("hex"),
          ...Object.fromEntries(Object.entries(kopf).map(([name, wert]) => [`x-oly-${name}`, wert])),
        },
        zeit: 300_000,
      })
    ).json() as Promise<T>;
  return { rufe, json, paket };
}

export type Spiel = { saveId: string; name: string; saison: string; spieltag: string; geaendertAm: string; zuletztGewaehlt: boolean };
type Spieleliste = { commit: string; schalter: Record<string, string>; spiele: Spiel[] };

export type AgentOptionen = { zustandsDatei: string; melde?: (text: string) => void; holen?: Holen };

export function pcAgent(zustand: PcZustand, optionen: AgentOptionen) {
  const melde = optionen.melde ?? (() => undefined);
  const zugang = () => serverZugang(zustand, optionen.holen);
  const merke = () => speichereZustand(optionen.zustandsDatei, zustand);
  const uhr = () => new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

  /** Status fuer die Anzeige im Spiel und fuer die Sperre nach einer Uebernahme. */
  function status(werte: Parameters<typeof schreibeAusleihe>[2]) {
    const spiel = zustand.spiel;
    if (!spiel) return;
    schreibeAusleihe(getDatabase(), spiel.saveId, { ausleihe_id: spiel.ausleiheId ?? "", benutzer: zustand.benutzer ?? "", geraet: zustand.geraet, ...werte });
  }

  function hatKopie(): boolean {
    return Boolean(zustand.spiel && fs.existsSync(getDatabasePath()) && getDatabase().prepare("SELECT 1 FROM saves WHERE save_id = ?").get(zustand.spiel.saveId));
  }

  function lokalePruefsumme(): string {
    return pruefsummeAus(leseVerzeichnis(getDatabase(), zustand.spiel!.saveId));
  }

  const offeneAenderungen = () => hatKopie() && lokalePruefsumme() !== zustand.spiel!.basis;

  function uebernimmStand(verzeichnis: Verzeichnis | Array<[string, string]>, pruefsumme: string) {
    const spiel = zustand.spiel!;
    spiel.basis = pruefsumme;
    spiel.verzeichnis = [...verzeichnis];
    spiel.katalog = [...katalogSchluessel(getDatabase())];
    delete spiel.unterwegs;
    merke();
    status({ status: "aktiv", letzter_abgleich_am: new Date().toISOString(), offen: 0, netz: "ok", hinweis: null });
  }

  async function anmelden(benutzer: string, passwort: string) {
    const antwort = await zugang().json<{ benutzer: string; schluessel: string }>("anmelden", { benutzer, passwort, geraet: zustand.geraet });
    zustand.benutzer = antwort.benutzer;
    zustand.schluessel = antwort.schluessel;
    merke();
  }

  async function spiele(): Promise<Spiel[]> {
    const antwort = await zugang().json<Spieleliste>("spiele", undefined, 30_000);
    zustand.commit = antwort.commit;
    zustand.schalter = antwort.schalter;
    merke();
    return antwort.spiele;
  }

  /** Alte Kopie zur Seite legen (die letzten drei bleiben), damit nichts unwiederbringlich verschwindet. */
  function legeKopieZurSeite() {
    const datei = getDatabasePath();
    if (!fs.existsSync(datei)) return;
    getDatabase().pragma("wal_checkpoint(TRUNCATE)");
    closeDatabaseForMaintenance();
    const ordner = path.join(path.dirname(datei), "alt");
    fs.mkdirSync(ordner, { recursive: true });
    fs.renameSync(datei, path.join(ordner, `${new Date().toISOString().replace(/[:.]/g, "-")}.sqlite`));
    for (const rest of ["-wal", "-shm"]) fs.rmSync(`${datei}${rest}`, { force: true });
    for (const name of fs.readdirSync(ordner).sort().slice(0, -3)) fs.rmSync(path.join(ordner, name), { force: true });
  }

  /**
   * Leiht `saveId` aus. Hat der PC denselben Stand schon, wird nichts heruntergeladen. Nur aufrufen, wenn keine
   * unuebertragenen Aenderungen vorliegen (sonst `wiederAufnehmen`).
   */
  async function leiheAus(saveId: string, commit: string) {
    const bekannt = zustand.spiel?.saveId === saveId && hatKopie() ? lokalePruefsumme() : undefined;
    const antwort = await zugang().rufe("ausleihen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ saveId, commit, schema: schemaKennung(getDatabase()), bekannt }),
      zeit: 300_000,
    });
    let daten: { ausleiheId: string; name: string; pruefsumme: string; unveraendert: boolean };
    let datei: Buffer | null = null;
    if (antwort.headers.get("content-type")?.includes("application/gzip")) {
      const roh: ArrayBuffer = await antwort.arrayBuffer().catch((fehler: unknown): never => {
        throw new NetzFehler(String(fehler));
      });
      datei = Buffer.from(roh);
      if (createHash("sha256").update(datei).digest("hex") !== antwort.headers.get("x-oly-sha256")) throw new NetzFehler("Der Spielstand kam nicht vollständig an.");
      daten = JSON.parse(decodeURIComponent(antwort.headers.get("x-oly-antwort") ?? "{}"));
    } else daten = await antwort.json();

    if (datei) {
      await mitPaket(datei, (paket, meta) => {
        legeKopieZurSeite();
        const db = getDatabase();
        spielePaketEin(db, paket, meta, { saveId, modus: "ersetzen", ziel: daten.pruefsumme, katalog: "ueberschreiben" });
        const jetzt = new Date().toISOString();
        db.prepare("UPDATE saves SET status = 'active', updated_at = ? WHERE save_id = ?").run(jetzt, saveId);
        db.prepare("INSERT INTO active_saves (owner_id, save_id, updated_at) VALUES ('user_local', ?, ?) ON CONFLICT(owner_id) DO UPDATE SET save_id = excluded.save_id").run(saveId, jetzt);
      });
    }
    zustand.spiel = { saveId, name: daten.name, ausleiheId: daten.ausleiheId, basis: daten.pruefsumme, verzeichnis: [], katalog: [] };
    uebernimmStand(leseVerzeichnis(getDatabase(), saveId), daten.pruefsumme);
    return { geladen: Boolean(datei), name: daten.name };
  }

  /** Den abweichenden PC-Stand auf dem Server ablegen und hier sperren. Nichts geht verloren, der Mensch waehlt. */
  async function legeNebenstandAb(): Promise<string> {
    const spiel = zustand.spiel!;
    const paket = await bauePaket(getDatabase(), spiel.saveId, { katalog: new Set(spiel.katalog), packstufe: 6 });
    const antwort = await zugang().paket<{ name: string }>("nebenstand", paket.datei, { spiel: spiel.saveId, ziel: paket.pruefsumme, schema: schemaKennung(getDatabase()) });
    const hinweis = `Auf der Website wurde weitergespielt. Dein PC-Stand liegt dort als eigener Spielstand „${antwort.name}“.`;
    spiel.basis = paket.pruefsumme;
    spiel.verzeichnis = [...paket.verzeichnis];
    delete spiel.unterwegs;
    delete spiel.ausleiheId;
    merke();
    status({ status: "uebernommen", offen: 0, netz: "ok", hinweis });
    melde(hinweis);
    return antwort.name;
  }

  function sperreNachUebernahme() {
    const hinweis = "Auf der Website wurde weitergespielt. Alles vom PC war schon übertragen.";
    delete zustand.spiel!.ausleiheId;
    merke();
    status({ status: "uebernommen", offen: 0, netz: "ok", hinweis });
    melde(hinweis);
  }

  /** Die geaenderten Zeilen zurueckschreiben. */
  async function uebertrage(): Promise<"nichts" | "uebertragen" | "uebernommen"> {
    const spiel = zustand.spiel!;
    if (!spiel.ausleiheId) return "uebernommen";
    const db = getDatabase();
    const paket = await bauePaket(db, spiel.saveId, { bekannt: new Map(spiel.verzeichnis), katalog: new Set(spiel.katalog), packstufe: 6 });
    if (paket.pruefsumme === spiel.basis) return "nichts";
    status({ offen: 1 });
    spiel.unterwegs = { ziel: paket.pruefsumme, verzeichnis: [...paket.verzeichnis] };
    merke();
    try {
      await zugang().paket("zurueckschreiben", paket.datei, { ausleihe: spiel.ausleiheId, basis: spiel.basis, ziel: paket.pruefsumme, schema: schemaKennung(db) });
    } catch (fehler) {
      if (fehler instanceof Absage && (fehler.code === "uebernommen" || fehler.code === "auseinander")) {
        await legeNebenstandAb();
        return "uebernommen";
      }
      throw fehler;
    }
    uebernimmStand(paket.verzeichnis, paket.pruefsumme);
    melde(`${uhr()} abgeglichen (${Math.max(1, Math.round(paket.datei.length / 1024))} KB).`);
    return "uebertragen";
  }

  const herzschlag = (offen: boolean) =>
    zugang().json<{ status: "aktiv" | "zurueckgegeben" | "uebernommen" | "unbekannt"; pruefsumme: string; commit: string }>(
      "herzschlag",
      { ausleiheId: zustand.spiel?.ausleiheId ?? "", offen },
      30_000,
    );

  /** Beim Start mit einer vorhandenen Kopie: weiterspielen, nachreichen oder Nebenstand ablegen. Liefert, ob neu auszuleihen ist. */
  async function wiederAufnehmen(commit: string): Promise<"weiter" | "neu-holen"> {
    const spiel = zustand.spiel;
    if (!spiel || !hatKopie()) return "neu-holen";
    if (!spiel.ausleiheId) {
      if (!offeneAenderungen()) return "neu-holen";
      // Ohne laufende Ausleihe weitergespielt (Start ohne Netz): nur anschliessen, wenn der Server seither unveraendert ist.
      const antwort = await zugang().rufe("ausleihen", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ saveId: spiel.saveId, commit, schema: schemaKennung(getDatabase()), bekannt: spiel.basis }),
      });
      if (antwort.headers.get("content-type")?.includes("application/json")) {
        const daten = (await antwort.json()) as { ausleiheId: string };
        spiel.ausleiheId = daten.ausleiheId;
        merke();
        await uebertrage();
        return "weiter";
      }
      const daten = JSON.parse(decodeURIComponent(antwort.headers.get("x-oly-antwort") ?? "{}")) as { ausleiheId: string };
      await antwort.arrayBuffer();
      await zugang().json("zurueckgeben", { ausleiheId: daten.ausleiheId });
      await legeNebenstandAb();
      return "neu-holen";
    }
    const offen = offeneAenderungen();
    const server = await herzschlag(offen);
    if (spiel.unterwegs && server.pruefsumme === spiel.unterwegs.ziel) uebernimmStand(spiel.unterwegs.verzeichnis, spiel.unterwegs.ziel);
    if (server.status === "aktiv") {
      status({ status: "aktiv", netz: "ok", hinweis: null });
      if (offeneAenderungen()) await uebertrage();
      return zustand.spiel?.ausleiheId ? "weiter" : "neu-holen";
    }
    if (offeneAenderungen()) await legeNebenstandAb();
    else delete spiel.ausleiheId;
    merke();
    return "neu-holen";
  }

  /** Fenster wird geschlossen: Rest uebertragen und zurueckgeben, damit die Website sofort frei ist. */
  async function beende() {
    const spiel = zustand.spiel;
    if (!spiel?.ausleiheId) return;
    await uebertrage();
    if (!spiel.ausleiheId) return;
    await zugang().json("zurueckgeben", { ausleiheId: spiel.ausleiheId }, 10_000);
    delete spiel.ausleiheId;
    merke();
    status({ status: "zurueckgegeben", offen: 0 });
  }

  /**
   * Die Schleife neben dem Spiel: ein Aufruf je Sekunde. Uebertraegt, wenn seit der letzten Aenderung kurz Ruhe ist (oder
   * spaetestens nach 20 s), fragt alle 10 s nach einer Uebernahme und wartet ohne Netz immer laenger (hoechstens 60 s).
   */
  function begleiter({ ruhe = 4_000, hoechstens = 20_000, takt = 10_000 } = {}) {
    let datenVersion = -1;
    let erste = 0;
    let letzte = 0;
    let naechsterPuls = 0;
    let pause = 0;
    let gesperrtBis = 0;
    let offline = false;
    let laeuft = false;
    return async function tick(jetzt = Date.now()) {
      const spiel = zustand.spiel;
      if (laeuft || !spiel?.ausleiheId || leseAusleihe(getDatabase(), spiel.saveId)?.status === "uebernommen") return;
      laeuft = true;
      try {
        const version = getDatabase().pragma("data_version", { simple: true }) as number;
        if (version !== datenVersion) {
          datenVersion = version;
          erste ||= jetzt;
          letzte = jetzt;
        }
        if (jetzt < gesperrtBis) return;
        if (erste && (jetzt - letzte >= ruhe || jetzt - erste >= hoechstens)) {
          const gesehen = letzte;
          await uebertrage();
          if (letzte === gesehen) erste = 0;
          naechsterPuls = jetzt + takt;
        } else if (jetzt >= naechsterPuls) {
          naechsterPuls = jetzt + takt;
          // `erste` steht auch nach fremden Schreibzugriffen (Zwischenspeicher): "offen" nur melden, wenn es stimmt.
          const server = await herzschlag(erste !== 0 && offeneAenderungen());
          if (server.status !== "aktiv") {
            if (offeneAenderungen()) await legeNebenstandAb();
            else sperreNachUebernahme();
          }
        }
        if (offline) {
          melde(`${uhr()} wieder verbunden.`);
          status({ netz: "ok" });
          offline = false;
          pause = 0;
        }
      } catch (fehler) {
        pause = Math.min(60_000, pause ? pause * 2 : 3_000);
        gesperrtBis = jetzt + pause;
        erste ||= jetzt;
        if (fehler instanceof NetzFehler) {
          if (!offline) melde(`${uhr()} keine Verbindung zum Server. Du kannst weiterspielen, die Änderungen werden nachgereicht.`);
          offline = true;
          status({ netz: "offline", offen: 1 });
        } else {
          const meldung = fehler instanceof Error ? fehler.message : String(fehler);
          melde(`${uhr()} Abgleich nicht möglich: ${meldung}`);
          status({ netz: "ok", offen: 1, hinweis: meldung });
        }
      } finally {
        laeuft = false;
      }
    };
  }

  return { anmelden, spiele, leiheAus, wiederAufnehmen, uebertrage, legeNebenstandAb, beende, begleiter, hatKopie, offeneAenderungen, herzschlag };
}
