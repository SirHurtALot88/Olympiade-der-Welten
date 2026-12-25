/**
 * Serverseite des PC-Abgleichs: ausleihen, zurueckschreiben, uebernehmen. Regeln: `docs/regeln/pc-abgleich.md`.
 *
 * Kein stiller Verlust: geschrieben wird nur, wenn hier noch genau der Stand liegt, auf dem der PC aufbaut; davor wird
 * gesichert; alles andere wird als eigener Spielstand neben den Server-Stand gelegt.
 */
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { AUTH_USERS, type AuthUsername } from "@/lib/auth/config";
import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createSaveRepository, vergissZwischenstaende } from "@/lib/persistence/save-repository";
import { schreibsperreGrund } from "@/lib/persistence/schreibsperre";
import { getDatabase, getDatabasePath } from "@/lib/persistence/sqlite";
import { leseAusleihe, leseAusleiheNachId, schreibeAusleihe, type Ausleihe } from "@/lib/pc-abgleich/ausleihe";
import { commitsPassen, eigenerCommit, regelSchalter } from "@/lib/pc-abgleich/schalter";
import { bauePaket, katalogSchluessel, leseVerzeichnis, mitPaket, pruefsummeAus, schemaKennung, spielePaketEin } from "@/lib/pc-abgleich/stand";
import { getLiveRoomSaveIds } from "@/lib/room/live-room-save-registry";
import { findPersistedRoomBySaveId } from "@/lib/room/room-persistence";

/** Ablehnung mit Code fuer den PC und einem Satz fuer den Menschen. */
export class AbgleichFehler extends Error {
  constructor(
    readonly code: string,
    meldung: string,
    readonly status = 409,
  ) {
    super(meldung);
  }
}

type SpielZeile = { save_id: string; name: string; status: string; created_by: string; save_version: number; season_id: string; matchday_id: string; updated_at: string };

const spielZeile = (saveId: string) =>
  getDatabase().prepare("SELECT save_id, name, status, created_by, save_version, season_id, matchday_id, updated_at FROM saves WHERE save_id = ?").get(saveId) as
    | SpielZeile
    | undefined;

/** Ausleihen darf, wem das Spiel gehoert. Alte Spielstaende ohne Vermerk gehoeren dem Standard-Besitzer. */
export function darfAusleihen(benutzer: AuthUsername, createdBy: string | null | undefined): boolean {
  const besitzer = AUTH_USERS[benutzer].ownerId;
  return createdBy ? createdBy === besitzer : besitzer === DEFAULT_ACTIVE_OWNER_ID;
}

/**
 * Das lokale Spiel am PC laeuft ohne Anmeldung und damit als Standard-Besitzer. Fuer Franky und Ramona braeuchte es dort
 * eine eigene Anmeldung; bis dahin bleibt ihr Spiel auf der Website.
 */
export function pruefePcBenutzer(benutzer: AuthUsername): void {
  if (AUTH_USERS[benutzer].ownerId !== DEFAULT_ACTIVE_OWNER_ID) {
    throw new AbgleichFehler("benutzer_nicht_unterstuetzt", "Spielen am PC gibt es bisher nur für Chris' Spiele.", 403);
  }
}

function eigenesSpiel(benutzer: AuthUsername, saveId: string): SpielZeile {
  const zeile = spielZeile(saveId);
  if (!zeile) throw new AbgleichFehler("unbekannt", "Diesen Spielstand gibt es auf dem Server nicht.", 404);
  if (!darfAusleihen(benutzer, zeile.created_by)) throw new AbgleichFehler("fremd", "Dieser Spielstand gehört jemand anderem.", 403);
  return zeile;
}

export function spieleFuerPc(benutzer: AuthUsername) {
  const db = getDatabase();
  const zeiger = db.prepare("SELECT save_id FROM active_saves WHERE owner_id = ?").get(AUTH_USERS[benutzer].ownerId) as { save_id: string } | undefined;
  const zeilen = db
    .prepare("SELECT save_id, name, status, created_by, save_version, season_id, matchday_id, updated_at FROM saves WHERE status != 'template' ORDER BY updated_at DESC")
    .all() as SpielZeile[];
  return {
    commit: eigenerCommit(),
    schalter: regelSchalter(),
    spiele: zeilen
      .filter((zeile) => darfAusleihen(benutzer, zeile.created_by))
      .map((zeile) => ({
        saveId: zeile.save_id,
        name: zeile.name,
        saison: zeile.season_id,
        spieltag: zeile.matchday_id,
        geaendertAm: zeile.updated_at,
        zuletztGewaehlt: zeile.save_id === zeiger?.save_id,
      })),
  };
}

const sicherungsOrdner = (saveId: string) => path.join(path.dirname(getDatabasePath()), "sicherungen", "pc-abgleich", saveId.replace(/[^A-Za-z0-9_-]/g, "_"));
const SICHERUNGEN_JE_ART = { ausleihe: 5, "vor-abgleich": 10 } as const;

/** Waehrend eines Spiels kommt nach jedem Zug ein Abgleich: gesichert wird davor hoechstens so oft. */
const ABSTAND_VOR_ABGLEICH_MS = 10 * 60_000;

const sicherungen = async (ordner: string, art: string) =>
  (await readdir(ordner).catch(() => [] as string[])).filter((n) => n.startsWith(`${art}-`) && n.endsWith(".sqlite.gz")).sort();

export async function sicherungFaellig(saveId: string, jetzt = Date.now()): Promise<boolean> {
  const ordner = sicherungsOrdner(saveId);
  const neueste = (await sicherungen(ordner, "vor-abgleich")).at(-1);
  return !neueste || jetzt - (await stat(path.join(ordner, neueste))).mtimeMs >= ABSTAND_VOR_ABGLEICH_MS;
}

/** Legt ein volles Paket als Sicherung ab und raeumt die aeltesten derselben Art weg. */
async function sichere(saveId: string, art: keyof typeof SICHERUNGEN_JE_ART, datei: Buffer) {
  const ordner = sicherungsOrdner(saveId);
  await mkdir(ordner, { recursive: true });
  const ziel = path.join(ordner, `${art}-${new Date().toISOString().replace(/[:.]/g, "-")}.sqlite.gz`);
  // Erst fertig schreiben, dann benennen: eine volle Platte hinterlaesst so keine kaputte Sicherung, die eine gute verdraengt.
  try {
    await writeFile(`${ziel}.neu`, datei);
    await rename(`${ziel}.neu`, ziel);
  } catch (fehler) {
    await rm(`${ziel}.neu`, { force: true });
    throw fehler;
  }
  for (const name of (await sicherungen(ordner, art)).slice(0, -SICHERUNGEN_JE_ART[art])) await rm(path.join(ordner, name), { force: true });
}

export type AusleihEingabe = {
  benutzer: AuthUsername;
  geraet: string;
  saveId: string;
  schema: string;
  commit: string;
  /** Stand, den der PC schon hat: ist er hier unveraendert, reist nichts. */
  bekannt?: string;
};

export async function ausleihen(eingabe: AusleihEingabe) {
  pruefePcBenutzer(eingabe.benutzer);
  const db = getDatabase();
  const repository = createSaveRepository();
  // Fuellt bei sehr alten Zeilen die Versionsspalten, bevor der Stand abgelesen wird.
  repository.getSaveVersionMetadata(eingabe.saveId);
  const spiel = eigenesSpiel(eingabe.benutzer, eingabe.saveId);
  if (getLiveRoomSaveIds().includes(eingabe.saveId) || findPersistedRoomBySaveId(eingabe.saveId)) {
    throw new AbgleichFehler("raum", "Dieses Spiel läuft in einem gemeinsamen Raum und bleibt deshalb auf dem Server.");
  }
  const beschaeftigt = schreibsperreGrund(eingabe.saveId);
  if (beschaeftigt) throw new AbgleichFehler("beschaeftigt", `${beschaeftigt} Bitte gleich noch einmal versuchen.`);
  if (eingabe.schema !== schemaKennung(db) || !commitsPassen(eingabe.commit, eigenerCommit())) {
    throw new AbgleichFehler("version", "PC und Server haben verschiedene Programmversionen. Bitte das Fenster am PC schließen und neu starten.");
  }

  const vorher = leseAusleihe(db, eingabe.saveId);
  const ausleiheId = randomUUID();
  const jetzt = new Date().toISOString();
  // Ab hier ist der Spielstand gesperrt; alles Weitere liest einen Stand, der sich nicht mehr aendert.
  schreibeAusleihe(db, eingabe.saveId, {
    ausleihe_id: ausleiheId,
    status: "aktiv",
    benutzer: eingabe.benutzer,
    geraet: eingabe.geraet,
    ausgeliehen_am: jetzt,
    letzter_abgleich_am: jetzt,
    zuletzt_gesehen_am: jetzt,
    offen: 0,
  });
  try {
    const paket = await bauePaket(db, eingabe.saveId, { katalog: "alle" });
    schreibeAusleihe(db, eingabe.saveId, { server_pruefsumme: paket.pruefsumme });
    const unveraendert = eingabe.bekannt === paket.pruefsumme;
    if (!unveraendert) await sichere(eingabe.saveId, "ausleihe", paket.datei);
    return { ausleiheId, saveId: eingabe.saveId, name: spiel.name, pruefsumme: paket.pruefsumme, unveraendert, datei: unveraendert ? null : paket.datei };
  } catch (fehler) {
    schreibeAusleihe(db, eingabe.saveId, vorher ?? { status: "zurueckgegeben" });
    throw fehler;
  }
}

function aktiveAusleihe(benutzer: AuthUsername, ausleiheId: string): Ausleihe {
  const ausleihe = leseAusleiheNachId(getDatabase(), ausleiheId);
  if (!ausleihe || ausleihe.status !== "aktiv") throw new AbgleichFehler("uebernommen", "Auf der Website wurde weitergespielt.");
  if (ausleihe.benutzer !== benutzer) throw new AbgleichFehler("fremd", "Diese Ausleihe gehört jemand anderem.", 403);
  return ausleihe;
}

const pruefeUebertragung = (datei: Buffer, sha256: string) => {
  if (createHash("sha256").update(datei).digest("hex") !== sha256) throw new AbgleichFehler("unvollstaendig", "Die Übertragung kam nicht vollständig an.", 400);
};

export async function zurueckschreiben(eingabe: { benutzer: AuthUsername; ausleiheId: string; datei: Buffer; sha256: string; basis: string; ziel: string; schema: string }) {
  const db = getDatabase();
  const { save_id: saveId } = aktiveAusleihe(eingabe.benutzer, eingabe.ausleiheId);
  pruefeUebertragung(eingabe.datei, eingabe.sha256);
  if (eingabe.schema !== schemaKennung(db)) throw new AbgleichFehler("version", "Der Server hat eine neuere Programmversion. Bitte den PC neu starten.");
  if (!eingabe.basis || !eingabe.ziel) throw new AbgleichFehler("paket", "Die Übertragung ist unvollständig beschrieben.", 400);

  const fertig = () => {
    const version = spielZeile(saveId)?.save_version ?? 0;
    const bisher = leseAusleihe(db, saveId)?.end_version ?? 0;
    const jetzt = new Date().toISOString();
    schreibeAusleihe(db, saveId, { server_pruefsumme: eingabe.ziel, letzter_abgleich_am: jetzt, zuletzt_gesehen_am: jetzt, offen: 0, end_version: Math.max(bisher, version) });
    return { pruefsumme: eingabe.ziel, abgeglichenAm: jetzt, commit: eigenerCommit() };
  };
  const jetztDa = () => pruefsummeAus(leseVerzeichnis(db, saveId));
  const auseinander = () => new AbgleichFehler("auseinander", "Auf dem Server liegt inzwischen ein anderer Stand.");

  const vorher = jetztDa();
  // Schon angekommen (die Antwort ging unterwegs verloren).
  if (vorher === eingabe.ziel) return fertig();
  if (vorher !== eingabe.basis) throw auseinander();
  if (await sicherungFaellig(saveId)) await sichere(saveId, "vor-abgleich", (await bauePaket(db, saveId)).datei);

  return mitPaket(eingabe.datei, (paket, meta) => {
    // Waehrend der Sicherung kann die Website uebernommen haben; ab hier laeuft alles ohne Unterbrechung.
    aktiveAusleihe(eingabe.benutzer, eingabe.ausleiheId);
    try {
      spielePaketEin(db, paket, meta, {
        saveId,
        modus: "aendern",
        basis: eingabe.basis,
        ziel: eingabe.ziel,
        katalog: "ergaenzen",
        // Zusammen mit den Zeilen: nach einem Absturz dazwischen wuesste der PC sonst nicht, ob sein Stand angekommen ist.
        danach: () => schreibeAusleihe(db, saveId, { server_pruefsumme: eingabe.ziel }),
      });
    } catch (fehler) {
      if (fehler instanceof Error && fehler.message === "basis_veraltet") throw auseinander();
      throw fehler;
    }
    vergissZwischenstaende(saveId);
    return fertig();
  });
}

/** Der PC-Stand passt nicht mehr auf den Server-Stand: als eigenen Spielstand daneben legen, der Mensch waehlt. */
export async function legeNebenstandAb(eingabe: { benutzer: AuthUsername; saveId: string; datei: Buffer; sha256: string; pruefsumme: string; schema: string }) {
  pruefePcBenutzer(eingabe.benutzer);
  const db = getDatabase();
  // Das Original darf inzwischen geloescht sein (dann ist der PC-Stand der einzige); ein fremdes bleibt tabu.
  const original = spielZeile(eingabe.saveId) ? eigenesSpiel(eingabe.benutzer, eingabe.saveId) : null;
  pruefeUebertragung(eingabe.datei, eingabe.sha256);
  if (eingabe.schema !== schemaKennung(db)) throw new AbgleichFehler("version", "Der Server hat eine neuere Programmversion. Bitte den PC neu starten.");
  if (!eingabe.pruefsumme) throw new AbgleichFehler("paket", "Die Übertragung ist unvollständig beschrieben.", 400);
  if (original && pruefsummeAus(leseVerzeichnis(db, eingabe.saveId)) === eingabe.pruefsumme) {
    return { saveId: eingabe.saveId, name: original.name, gleich: true };
  }
  const ausleihe = leseAusleihe(db, eingabe.saveId);
  if (ausleihe?.nebenstand_pruefsumme === eingabe.pruefsumme && ausleihe.nebenstand_save_id && spielZeile(ausleihe.nebenstand_save_id)) {
    return { saveId: ausleihe.nebenstand_save_id, name: ausleihe.nebenstand_name ?? "" };
  }
  const neueId = `${eingabe.saveId}-pc-${Date.now().toString(36)}`;
  const zeit = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date());
  let name = "";
  // Die Kopie steht in der Liste hinter dem Original: Der PC-Start nimmt Nummer 1 (`spielwahl.ts`). Nach oben kommt sie erst,
  // wenn jemand mit ihr weiterspielt.
  const geaendert = original ? new Date(Date.parse(original.updated_at) - 1).toISOString() : new Date().toISOString();
  await mitPaket(eingabe.datei, (paket, meta) => {
    if (meta.saveId !== eingabe.saveId) throw new AbgleichFehler("falsch", "Das Paket gehört zu einem anderen Spielstand.", 400);
    const imPaket = paket.prepare("SELECT name FROM saves").get() as { name: string } | undefined;
    name = `${original?.name ?? imPaket?.name ?? "Spielstand"} (PC ${zeit})`;
    db.transaction(() => {
      spielePaketEin(db, paket, meta, { saveId: neueId, modus: "ersetzen", katalog: "ergaenzen", umbenennen: true });
      db.prepare("UPDATE saves SET name = ?, status = 'archived', created_by = ?, updated_at = ? WHERE save_id = ?").run(name, original?.created_by ?? AUTH_USERS[eingabe.benutzer].ownerId, geaendert, neueId);
      // "recovery" wird von der rollierenden Aufbewahrung nie weggeraeumt.
      db.prepare("UPDATE game_metadata SET payload_json = json_set(payload_json, '$.scenarioMeta.saveCategory', 'recovery') WHERE save_id = ?").run(neueId);
    })();
  });
  schreibeAusleihe(db, eingabe.saveId, {
    nebenstand_save_id: neueId,
    nebenstand_name: name,
    nebenstand_pruefsumme: eingabe.pruefsumme,
    nebenstand_gesehen: 0,
    ...(ausleihe ? {} : { ausleihe_id: randomUUID(), status: "zurueckgegeben", benutzer: eingabe.benutzer }),
  });
  return { saveId: neueId, name };
}

export function herzschlag(eingabe: { benutzer: AuthUsername; ausleiheId: string; offen: boolean }) {
  const db = getDatabase();
  const ausleihe = leseAusleiheNachId(db, eingabe.ausleiheId);
  if (!ausleihe || ausleihe.benutzer !== eingabe.benutzer) return { status: "unbekannt" as const, pruefsumme: "", commit: eigenerCommit() };
  if (ausleihe.status === "aktiv") schreibeAusleihe(db, ausleihe.save_id, { zuletzt_gesehen_am: new Date().toISOString(), offen: eingabe.offen ? 1 : 0 });
  return { status: ausleihe.status, pruefsumme: ausleihe.server_pruefsumme, commit: eigenerCommit() };
}

function beende(saveId: string, status: "zurueckgegeben" | "uebernommen") {
  const db = getDatabase();
  const bisher = leseAusleihe(db, saveId)?.end_version ?? 0;
  schreibeAusleihe(db, saveId, { status, end_version: Math.max(bisher, spielZeile(saveId)?.save_version ?? 0) });
}

/** Der PC ist fertig (Fenster geschlossen, alles uebertragen). */
export function zurueckgeben(eingabe: { benutzer: AuthUsername; ausleiheId: string }) {
  const ausleihe = leseAusleiheNachId(getDatabase(), eingabe.ausleiheId);
  if (ausleihe && ausleihe.benutzer === eingabe.benutzer && ausleihe.status === "aktiv") beende(ausleihe.save_id, "zurueckgegeben");
}

/** Website: „Hier weiterspielen“. Danach schreibt der PC diesen Spielstand nicht mehr. */
export function uebernehmen(benutzer: AuthUsername, saveId: string) {
  eigenesSpiel(benutzer, saveId);
  if (leseAusleihe(getDatabase(), saveId)?.status === "aktiv") beende(saveId, "uebernommen");
}

export function nebenstandGesehen(benutzer: AuthUsername, saveId: string) {
  eigenesSpiel(benutzer, saveId);
  schreibeAusleihe(getDatabase(), saveId, { nebenstand_gesehen: 1 });
}

export function katalogBestand() {
  return [...katalogSchluessel(getDatabase())];
}
