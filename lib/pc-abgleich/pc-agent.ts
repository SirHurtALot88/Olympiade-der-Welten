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

import { holeBilder } from "@/lib/pc-abgleich/bilder";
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
/** Der Server ist erreichbar, hat aber selbst einen Fehler (z. B. Speicher voll): spaeter noch einmal, aber so benennen. */
export class ServerFehler extends NetzFehler {}
/** Der Server lehnt ab; `code` sagt warum. */
export class Absage extends Error {
  constructor(
    readonly code: string,
    meldung: string,
  ) {
    super(meldung);
  }
}

const liesJson = (datei: string): PcZustand | null => {
  try {
    const gelesen = JSON.parse(fs.readFileSync(datei, "utf8")) as PcZustand;
    return typeof gelesen?.server === "string" ? gelesen : null;
  } catch {
    return null;
  }
};

export function leseZustand(datei: string, server: string, geraet: string): PcZustand {
  // Ist die Datei nach einem Stromausfall leer oder kaputt, gilt die vorige Fassung.
  const gelesen = liesJson(datei) ?? liesJson(`${datei}.vorher`);
  // Schluessel und Stand gelten nur fuer den Server, von dem sie stammen.
  return gelesen?.server === server ? gelesen : { server, geraet };
}

export function speichereZustand(datei: string, zustand: PcZustand): void {
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const neu = `${datei}.neu`;
  const offen = fs.openSync(neu, "w", 0o600);
  try {
    fs.writeFileSync(offen, JSON.stringify(zustand));
    // Erst auf der Platte, dann benennen: sonst kann nach einem Stromausfall eine leere Datei unter dem richtigen Namen liegen.
    fs.fsyncSync(offen);
  } finally {
    fs.closeSync(offen);
  }
  if (liesJson(datei)) fs.copyFileSync(datei, `${datei}.vorher`);
  fs.renameSync(neu, datei);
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
    if (inhalt?.code && antwort.status === 500) throw new ServerFehler(inhalt.meldung ?? inhalt.code);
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

  /** Nach `beende` leiht die Schleife nichts mehr aus. */
  let beendet = false;
  /** Der gerade laufende Schritt der Schleife: `beende` wartet darauf, damit nie zwei Sendungen nebeneinander laufen. */
  let laufend: Promise<unknown> = Promise.resolve();

  function schreibeStatus(werte: Parameters<typeof schreibeAusleihe>[2]) {
    const spiel = zustand.spiel;
    if (!spiel) return;
    schreibeAusleihe(getDatabase(), spiel.saveId, { ausleihe_id: spiel.ausleiheId ?? "", benutzer: zustand.benutzer ?? "", geraet: zustand.geraet, ...werte });
  }

  /** Status fuer die Anzeige im Spiel. Wirft nie: eine gerade nicht schreibbare Datenbank darf den Abgleich nicht beenden. */
  function status(werte: Parameters<typeof schreibeAusleihe>[2]) {
    try {
      schreibeStatus(werte);
    } catch (fehler) {
      melde(`${uhr()} Anzeige im Spiel nicht aktualisiert (${fehler instanceof Error ? fehler.message : String(fehler)}).`);
    }
  }

  /** Bleibt das aus, zeigt das Spiel rot, dass der Abgleich nicht laeuft. */
  const lebenszeichen = () => status({ zuletzt_gesehen_am: new Date().toISOString() });

  const ohneNetz = () => status({ netz: "offline" });

  function hatKopie(): boolean {
    return Boolean(zustand.spiel && fs.existsSync(getDatabasePath()) && getDatabase().prepare("SELECT 1 FROM saves WHERE save_id = ?").get(zustand.spiel.saveId));
  }

  function lokalePruefsumme(): string {
    return pruefsummeAus(leseVerzeichnis(getDatabase(), zustand.spiel!.saveId));
  }

  const offeneAenderungen = () => hatKopie() && lokalePruefsumme() !== zustand.spiel!.basis;

  /** `katalog: false`, wenn eine fruehere Sendung nachtraeglich bestaetigt wird: seither Neues geht noch einmal mit. */
  function uebernimmStand(verzeichnis: Verzeichnis | Array<[string, string]>, pruefsumme: string, katalog = true) {
    const spiel = zustand.spiel!;
    spiel.basis = pruefsumme;
    spiel.verzeichnis = [...verzeichnis];
    if (katalog) spiel.katalog = [...katalogSchluessel(getDatabase())];
    delete spiel.unterwegs;
    merke();
    const jetzt = new Date().toISOString();
    status({ status: "aktiv", letzter_abgleich_am: jetzt, zuletzt_gesehen_am: jetzt, offen: 0, netz: "ok", hinweis: null });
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

  /** Liegt in der Kopie etwas, das es (vielleicht) nur hier gibt? */
  function nurHier(): boolean {
    const bekannt = zustand.spiel?.saveId ?? "";
    if (getDatabase().prepare("SELECT 1 FROM saves WHERE save_id != ? AND status != 'template'").get(bekannt)) return true;
    return offeneAenderungen();
  }

  /**
   * Alte Kopie zur Seite legen (die letzten drei bleiben). Eine Kopie mit etwas, das nur hier liegt, kommt nach
   * `alt/behalten` und wird nie weggeraeumt.
   */
  function legeKopieZurSeite() {
    const datei = getDatabasePath();
    if (!fs.existsSync(datei)) return;
    const behalten = nurHier();
    getDatabase().pragma("wal_checkpoint(TRUNCATE)");
    closeDatabaseForMaintenance();
    const ordner = path.join(path.dirname(datei), "alt");
    const ziel = behalten ? path.join(ordner, "behalten") : ordner;
    fs.mkdirSync(ziel, { recursive: true });
    fs.renameSync(datei, path.join(ziel, `${new Date().toISOString().replace(/[:.]/g, "-")}.sqlite`));
    for (const rest of ["-wal", "-shm"]) fs.rmSync(`${datei}${rest}`, { force: true });
    const alte = fs.readdirSync(ordner).filter((name) => name.endsWith(".sqlite"));
    for (const name of alte.sort().slice(0, -3)) fs.rmSync(path.join(ordner, name), { force: true });
  }

  /**
   * Leiht `saveId` aus. Hat der PC denselben Stand schon, wird nichts heruntergeladen. Nur aufrufen, wenn keine
   * unuebertragenen Aenderungen vorliegen (sonst `wiederAufnehmen`).
   */
  async function leiheAus(saveId: string, commit: string) {
    beendet = false;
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
    // Grenze fuer alte Fenster: was vor diesem Holen geladen wurde, darf nicht mehr schreiben (`pruefeStandNachAusleihe`).
    const geholt = getDatabase().prepare("SELECT save_version FROM saves WHERE save_id = ?").get(saveId) as { save_version: number };
    status({ end_version: geholt.save_version });
    return { geladen: Boolean(datei), name: daten.name };
  }

  /** Porträts freigeschalteter Werkstatt-Figuren nachholen. Wirft nie: ein fehlendes Bild hält das Spiel nicht auf. */
  async function bilder(): Promise<void> {
    try {
      const geholt = await holeBilder(zugang());
      if (geholt) melde(`${uhr()} ${geholt} Figurenbilder geholt.`);
    } catch (fehler) {
      melde(`${uhr()} Figurenbilder nicht geholt (${fehler instanceof Error ? fehler.message : String(fehler)}).`);
    }
  }

  /** Den abweichenden PC-Stand auf dem Server ablegen und hier sperren. Nichts geht verloren, der Mensch waehlt. */
  async function legeNebenstandAb(): Promise<void> {
    const spiel = zustand.spiel!;
    const paket = await bauePaket(getDatabase(), spiel.saveId, { katalog: new Set(spiel.katalog), packstufe: 6 });
    const antwort = await zugang().paket<{ name: string; gleich?: boolean }>("nebenstand", paket.datei, {
      spiel: spiel.saveId,
      ziel: paket.pruefsumme,
      schema: schemaKennung(getDatabase()),
    });
    const hinweis = antwort.gleich
      ? "Auf der Website wurde weitergespielt. Alles vom PC war schon übertragen."
      : `Auf der Website wurde weitergespielt. Dein PC-Stand liegt dort als eigener Spielstand „${antwort.name}“.`;
    // Zuerst die Sperre (darf werfen, dann gibt es einen neuen Versuch), erst danach gilt die Ausleihe als beendet.
    schreibeStatus({ status: "uebernommen", offen: 0, netz: "ok", hinweis });
    spiel.basis = paket.pruefsumme;
    spiel.verzeichnis = [...paket.verzeichnis];
    delete spiel.unterwegs;
    delete spiel.ausleiheId;
    merke();
    melde(hinweis);
  }

  function sperreNachUebernahme() {
    const hinweis = "Auf der Website wurde weitergespielt. Alles vom PC war schon übertragen.";
    schreibeStatus({ status: "uebernommen", offen: 0, netz: "ok", hinweis });
    delete zustand.spiel!.ausleiheId;
    delete zustand.spiel!.unterwegs;
    merke();
    melde(hinweis);
  }

  /** Die Website hat das Spiel: Ungesendetes daneben legen, sonst nur sperren. */
  async function endeDerAusleihe(): Promise<void> {
    if (offeneAenderungen()) await legeNebenstandAb();
    else sperreNachUebernahme();
  }

  const herzschlag = (offen: boolean) =>
    zugang().json<{ status: "aktiv" | "zurueckgegeben" | "uebernommen" | "unbekannt"; pruefsumme: string; commit: string }>(
      "herzschlag",
      { ausleiheId: zustand.spiel?.ausleiheId ?? "", offen },
      30_000,
    );

  /** Die geaenderten Zeilen zurueckschreiben. */
  async function uebertrage(nochEinmal = true): Promise<"nichts" | "uebertragen" | "uebernommen"> {
    const spiel = zustand.spiel!;
    if (!spiel.ausleiheId) return "uebernommen";
    const frueher = spiel.unterwegs;
    if (frueher) {
      // Die Antwort auf die letzte Sendung fehlt: erst klaeren, ob sie angekommen ist, sonst haelt der Server uns fuer veraltet.
      const server = await herzschlag(true);
      if (server.pruefsumme === frueher.ziel) uebernimmStand(frueher.verzeichnis, frueher.ziel, false);
      if (server.status !== "aktiv") {
        await endeDerAusleihe();
        return "uebernommen";
      }
    }
    const db = getDatabase();
    const paket = await bauePaket(db, spiel.saveId, { bekannt: new Map(spiel.verzeichnis), katalog: new Set(spiel.katalog), packstufe: 6 });
    if (paket.pruefsumme === spiel.basis) {
      status({ offen: 0 });
      return "nichts";
    }
    status({ offen: 1 });
    spiel.unterwegs = { ziel: paket.pruefsumme, verzeichnis: [...paket.verzeichnis] };
    merke();
    try {
      await zugang().paket("zurueckschreiben", paket.datei, { ausleihe: spiel.ausleiheId, basis: spiel.basis, ziel: paket.pruefsumme, schema: schemaKennung(db) });
    } catch (fehler) {
      if (!(fehler instanceof Absage) || (fehler.code !== "uebernommen" && fehler.code !== "auseinander")) throw fehler;
      if (fehler.code === "auseinander" && frueher && nochEinmal) {
        // Die vorige Sendung kann erst nach der Nachfrage angekommen sein.
        const server = await herzschlag(true);
        if (server.status === "aktiv" && server.pruefsumme === frueher.ziel) {
          uebernimmStand(frueher.verzeichnis, frueher.ziel, false);
          return uebertrage(false);
        }
      }
      await legeNebenstandAb();
      return "uebernommen";
    }
    uebernimmStand(paket.verzeichnis, paket.pruefsumme);
    melde(`${uhr()} abgeglichen (${Math.max(1, Math.round(paket.datei.length / 1024))} KB).`);
    return "uebertragen";
  }

  /** Ohne laufende Ausleihe (Start ohne Netz): neu ausleihen und nur anschliessen, wenn der Server seither unveraendert ist. */
  async function schliesseAn(commit: string): Promise<"angeschlossen" | "abgewichen"> {
    const spiel = zustand.spiel!;
    let antwort: Response;
    try {
      antwort = await zugang().rufe("ausleihen", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ saveId: spiel.saveId, commit, schema: schemaKennung(getDatabase()), bekannt: spiel.basis }),
      });
    } catch (fehler) {
      // Inzwischen auf der Website geloescht: der PC-Stand ist dann der einzige.
      if (!(fehler instanceof Absage) || fehler.code !== "unbekannt") throw fehler;
      await endeDerAusleihe();
      return "abgewichen";
    }
    if (antwort.headers.get("content-type")?.includes("application/json")) {
      const daten = (await antwort.json()) as { ausleiheId: string };
      spiel.ausleiheId = daten.ausleiheId;
      merke();
      status({ status: "aktiv", netz: "ok", hinweis: null });
      return "angeschlossen";
    }
    const daten = JSON.parse(decodeURIComponent(antwort.headers.get("x-oly-antwort") ?? "{}")) as { ausleiheId: string };
    await antwort.arrayBuffer();
    await zugang().json("zurueckgeben", { ausleiheId: daten.ausleiheId });
    await endeDerAusleihe();
    return "abgewichen";
  }

  /**
   * Der Zustand ist weg (abgleich.json unlesbar), die Kopie noch da: was in ihr vom Server abweicht, kommt erst als
   * eigener Spielstand dorthin, dann wird neu geholt.
   */
  async function retteKopie(): Promise<void> {
    if (!fs.existsSync(getDatabasePath())) return;
    const db = getDatabase();
    for (const { save_id } of db.prepare("SELECT save_id FROM saves WHERE status != 'template'").all() as Array<{ save_id: string }>) {
      const paket = await bauePaket(db, save_id, { katalog: "alle", packstufe: 6 });
      const antwort = await zugang().paket<{ name: string; gleich?: boolean }>("nebenstand", paket.datei, {
        spiel: save_id,
        ziel: paket.pruefsumme,
        schema: schemaKennung(db),
      });
      if (!antwort.gleich) melde(`Der Stand von diesem PC liegt jetzt auf der Website als eigener Spielstand „${antwort.name}“.`);
    }
  }

  /** Beim Start mit einer vorhandenen Kopie: weiterspielen, nachreichen oder Nebenstand ablegen. Liefert, ob neu auszuleihen ist. */
  async function wiederAufnehmen(commit: string): Promise<"weiter" | "neu-holen"> {
    const spiel = zustand.spiel;
    if (!spiel) {
      await retteKopie();
      return "neu-holen";
    }
    if (!hatKopie()) return "neu-holen";
    if (!spiel.ausleiheId) {
      if (!offeneAenderungen() || (await schliesseAn(commit)) !== "angeschlossen") return "neu-holen";
      await uebertrage();
      return zustand.spiel?.ausleiheId ? "weiter" : "neu-holen";
    }
    const offen = offeneAenderungen();
    const server = await herzschlag(offen);
    if (spiel.unterwegs && server.pruefsumme === spiel.unterwegs.ziel) uebernimmStand(spiel.unterwegs.verzeichnis, spiel.unterwegs.ziel, false);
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
    beendet = true;
    await laufend;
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
   * Ein Aufruf wirft nie.
   */
  function begleiter({ commit = "", ruhe = 4_000, hoechstens = 20_000, takt = 10_000 } = {}) {
    let datenVersion = -1;
    let erste = 0;
    let letzte = 0;
    let naechsterPuls = 0;
    let pause = 0;
    let gesperrtBis = 0;
    let offline = false;
    let serverMeldet = false;
    let laeuft = false;

    async function schritt(jetzt: number) {
      const spiel = zustand.spiel!;
      try {
        if (leseAusleihe(getDatabase(), spiel.saveId)?.status === "uebernommen") return;
        const version = getDatabase().pragma("data_version", { simple: true }) as number;
        if (version !== datenVersion) {
          datenVersion = version;
          erste ||= jetzt;
          letzte = jetzt;
        }
        if (jetzt < gesperrtBis) return;
        if (!spiel.ausleiheId) {
          // Start ohne Netz: anschliessen, sobald der Server wieder da ist, und das Liegengebliebene gleich senden.
          if (!hatKopie() || (await schliesseAn(commit)) !== "angeschlossen") return;
          erste ||= jetzt;
          letzte = jetzt - ruhe;
        }
        if (erste && (jetzt - letzte >= ruhe || jetzt - erste >= hoechstens)) {
          const gesehen = letzte;
          const ergebnis = await uebertrage();
          if (letzte === gesehen) erste = 0;
          // „nichts“ hat den Server nicht gefragt: ob die Verbindung wieder steht, zeigt erst der Puls.
          if (ergebnis === "nichts") {
            if (offline || serverMeldet) naechsterPuls = jetzt;
            return;
          }
          naechsterPuls = jetzt + takt;
        } else if (jetzt >= naechsterPuls) {
          naechsterPuls = jetzt + takt;
          // `erste` steht auch nach fremden Schreibzugriffen (Zwischenspeicher): "offen" nur melden, wenn es stimmt.
          const server = await herzschlag(erste !== 0 && offeneAenderungen());
          if (server.status !== "aktiv") await endeDerAusleihe();
        } else return;
        if (offline || serverMeldet) {
          melde(`${uhr()} wieder verbunden.`);
          if (zustand.spiel?.ausleiheId) status({ netz: "ok", hinweis: null });
          offline = serverMeldet = false;
        }
        pause = 0;
      } catch (fehler) {
        pause = Math.min(60_000, pause ? pause * 2 : 3_000);
        gesperrtBis = jetzt + pause;
        erste ||= jetzt;
        let offen = 1;
        try {
          offen = offeneAenderungen() ? 1 : 0;
        } catch {
          // Datenbank gerade nicht lesbar: lieber "noch nicht uebertragen" anzeigen.
        }
        const meldung = fehler instanceof Error ? fehler.message : String(fehler);
        if (fehler instanceof ServerFehler) {
          if (!serverMeldet) melde(`${uhr()} ${meldung} Es wird weiter versucht.`);
          serverMeldet = true;
          status({ netz: "ok", offen, hinweis: `${meldung} Es wird weiter versucht.` });
        } else if (fehler instanceof NetzFehler) {
          if (!offline) melde(`${uhr()} keine Verbindung zum Server. Du kannst weiterspielen, die Änderungen werden nachgereicht.`);
          offline = true;
          status({ netz: "offline", offen });
        } else {
          melde(`${uhr()} Abgleich nicht möglich: ${meldung}`);
          serverMeldet = true;
          status({ netz: "ok", offen, hinweis: meldung });
        }
      }
    }

    return async function tick(jetzt = Date.now()) {
      if (laeuft || beendet || !zustand.spiel) return;
      laeuft = true;
      laufend = schritt(jetzt).finally(() => {
        laeuft = false;
      });
      await laufend;
    };
  }

  return { anmelden, spiele, leiheAus, wiederAufnehmen, uebertrage, legeNebenstandAb, beende, begleiter, hatKopie, offeneAenderungen, herzschlag, lebenszeichen, ohneNetz, bilder };
}
