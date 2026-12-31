/**
 * EIN Spielstand als Zeilenmenge: Fingerabdruck je Zeile, kleines Paket (SQLite-Datei) mit den geaenderten Zeilen, Einspielen
 * in EINER Transaktion mit Gegenprobe. Zeilen werden unveraendert kopiert (auch die gepackten Blobs).
 *
 * Eine Ausnahme: Spieler, die nur als Unterschied zum Spielerkatalog gespeichert sind, reisen als volle Zeile. Sonst haenge
 * das Ergebnis am Katalog der Gegenseite.
 */
import { createHash } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";

import Database from "better-sqlite3";

import { SAVE_SCOPED_ARCHIV_TABLE, SAVE_SCOPED_CHRONIK_TABLE, SAVE_SCOPED_COLLECTION_TABLES, SAVE_SCOPED_SINGLETON_TABLES } from "@/lib/persistence/overwrite-save-from-source-db";

export const PAKET_FORMAT = "oly-pc-paket-1";

const KATALOG_TABELLEN = ["player_catalog", "player_baseline_catalog"] as const;
export const SAVE_TABELLEN = ["saves", ...SAVE_SCOPED_SINGLETON_TABLES, ...SAVE_SCOPED_COLLECTION_TABLES, SAVE_SCOPED_ARCHIV_TABLE, SAVE_SCOPED_CHRONIK_TABLE] as const;
type SaveTabelle = (typeof SAVE_TABELLEN)[number];

const SCHLUESSEL: Partial<Record<SaveTabelle, string>> = {
  teams: "team_id",
  team_identities: "team_id",
  players: "player_id",
  player_baselines: "player_id",
  disciplines: "discipline_id",
  rosters: "roster_id",
  contracts: "contract_id",
  transfer_listings: "listing_id",
  transfer_history: "history_id",
  game_logs: "log_id",
  season_archiv: "season_id",
  saison_chronik: "chronik_id",
};

/** Gehoeren der jeweiligen Seite und zaehlen nicht als Unterschied (Aktivieren eines Spielstands aendert sie). */
const EIGENE_SPALTEN = new Set(["status", "created_by", "updated_at"]);

type Zeile = Record<string, unknown>;
/** Schluessel `tabelle|zeile` -> Fingerabdruck. */
export type Verzeichnis = Map<string, string>;

const spalten = (db: Database.Database, tabelle: string) =>
  (db.prepare(`PRAGMA table_info("${tabelle}")`).all() as Array<{ name: string }>).map((s) => s.name);

/** Gleiche Tabellen und Spalten auf beiden Seiten? Die Reihenfolge der Spalten ist egal (nachgeruestete stehen hinten). */
export function schemaKennung(db: Database.Database): string {
  const text = [...SAVE_TABELLEN, ...KATALOG_TABELLEN].map((t) => `${t}(${spalten(db, t).sort().join(",")})`).join(";");
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

function zeilenAbdruck(zeile: Zeile, tabelle: string): string {
  const hash = createHash("sha1");
  for (const name of Object.keys(zeile).sort()) {
    if (tabelle === "saves" && EIGENE_SPALTEN.has(name)) continue;
    const wert = zeile[name];
    // Leere Spalten zaehlen nicht: sonst macht eine neu nachgeruestete Spalte jeden Stand "verschieden".
    if (wert === null || wert === undefined) continue;
    hash.update(`\u0000${name}\u0001`);
    if (Buffer.isBuffer(wert)) hash.update("b").update(wert);
    else hash.update(`${typeof wert === "string" ? "s" : "z"}${String(wert)}`);
  }
  return hash.digest("base64");
}

export function pruefsummeAus(verzeichnis: Verzeichnis): string {
  const hash = createHash("sha256");
  for (const schluessel of [...verzeichnis.keys()].sort()) hash.update(`${schluessel}=${verzeichnis.get(schluessel)}\n`);
  return hash.digest("hex");
}

function volleSpielerZeilen(db: Database.Database) {
  let katalog: Map<string, string> | null = null;
  return (zeile: Zeile): Zeile => {
    const roh = zeile.payload_json;
    if (typeof roh !== "string" || !roh.startsWith('{"storage":"delta"')) return zeile;
    katalog ??= new Map(
      (db.prepare("SELECT player_id, payload_json FROM player_catalog").all() as Array<{ player_id: string; payload_json: string }>).map((r) => [r.player_id, r.payload_json]),
    );
    const basis = katalog.get(String(zeile.player_id));
    if (!basis) return zeile;
    const voll = { ...JSON.parse(basis), ...JSON.parse(roh).patch };
    return { ...zeile, payload_json: JSON.stringify({ storage: "full", player: voll }) };
  };
}

function jedeZeile(db: Database.Database, saveId: string, tun: (tabelle: SaveTabelle, schluessel: string, zeile: Zeile) => void) {
  const spieler = volleSpielerZeilen(db);
  for (const tabelle of SAVE_TABELLEN) {
    const spalte = SCHLUESSEL[tabelle];
    for (const roh of db.prepare(`SELECT * FROM "${tabelle}" WHERE save_id = ?`).iterate(saveId) as IterableIterator<Zeile>) {
      const schluessel = `${tabelle}|${spalte ? String(roh[spalte]) : ""}`;
      // `spieler` liest den Katalog mit einer eigenen Abfrage; better-sqlite3 erlaubt das waehrend eines lesenden Durchlaufs.
      tun(tabelle, schluessel, tabelle === "players" ? spieler(roh) : roh);
    }
  }
}

export function leseVerzeichnis(db: Database.Database, saveId: string): Verzeichnis {
  const verzeichnis: Verzeichnis = new Map();
  db.transaction(() => jedeZeile(db, saveId, (tabelle, schluessel, zeile) => verzeichnis.set(schluessel, zeilenAbdruck(zeile, tabelle))))();
  return verzeichnis;
}

export function katalogSchluessel(db: Database.Database): Set<string> {
  const menge = new Set<string>();
  for (const tabelle of KATALOG_TABELLEN) {
    for (const r of db.prepare(`SELECT player_id FROM "${tabelle}"`).all() as Array<{ player_id: string }>) menge.add(`${tabelle}|${r.player_id}`);
  }
  return menge;
}

export type PaketInhalt = { datei: Buffer; verzeichnis: Verzeichnis; pruefsumme: string; geaendert: number; geloescht: number };

let laufendeNummer = 0;
const arbeitsDatei = () => path.join(os.tmpdir(), `oly-paket-${process.pid}-${Date.now()}-${(laufendeNummer += 1)}.sqlite`);

/**
 * Baut das Paket fuer `saveId`. Mit `bekannt` (Stand der Gegenseite) nur die geaenderten und geloeschten Zeilen, sonst alles.
 * `katalog`: `alle` = ganze Spielerkataloge mitgeben, sonst nur Eintraege, die die Gegenseite noch nicht hat.
 * `packstufe` 1 ist schnell (Server), 6 kleiner (PC).
 */
export async function bauePaket(
  db: Database.Database,
  saveId: string,
  optionen: { bekannt?: Verzeichnis; katalog?: "alle" | Set<string>; packstufe?: number } = {},
): Promise<PaketInhalt> {
  const datei = arbeitsDatei();
  const ziel = new Database(datei);
  try {
    ziel.pragma("journal_mode = OFF");
    ziel.exec("CREATE TABLE meta (schluessel TEXT PRIMARY KEY, wert TEXT); CREATE TABLE loeschen (schluessel TEXT PRIMARY KEY);");
    const einfuegen = new Map<string, Database.Statement>();
    const schreibe = (tabelle: string, zeile: Zeile) => {
      let statement = einfuegen.get(tabelle);
      const namen = Object.keys(zeile);
      if (!statement) {
        ziel.exec(`CREATE TABLE "${tabelle}" (${namen.map((n) => `"${n}"`).join(",")})`);
        statement = ziel.prepare(`INSERT INTO "${tabelle}" (${namen.map((n) => `"${n}"`).join(",")}) VALUES (${namen.map(() => "?").join(",")})`);
        einfuegen.set(tabelle, statement);
      }
      statement.run(...namen.map((n) => zeile[n]));
    };
    const verzeichnis: Verzeichnis = new Map();
    let geaendert = 0;
    let geloescht = 0;
    ziel.exec("BEGIN");
    db.transaction(() => {
      jedeZeile(db, saveId, (tabelle, schluessel, zeile) => {
        const abdruck = zeilenAbdruck(zeile, tabelle);
        verzeichnis.set(schluessel, abdruck);
        if (optionen.bekannt?.get(schluessel) === abdruck) return;
        schreibe(tabelle, zeile);
        geaendert += 1;
      });
      if (optionen.katalog) {
        for (const tabelle of KATALOG_TABELLEN) {
          for (const zeile of db.prepare(`SELECT * FROM "${tabelle}"`).iterate() as IterableIterator<Zeile>) {
            if (optionen.katalog !== "alle" && optionen.katalog.has(`${tabelle}|${String(zeile.player_id)}`)) continue;
            schreibe(tabelle, zeile);
          }
        }
      }
    })();
    if (!verzeichnis.has("saves|")) throw new Error(`Spielstand ${saveId} gibt es nicht.`);
    const weg = ziel.prepare("INSERT INTO loeschen (schluessel) VALUES (?)");
    for (const schluessel of optionen.bekannt?.keys() ?? []) {
      if (!verzeichnis.has(schluessel)) {
        weg.run(schluessel);
        geloescht += 1;
      }
    }
    const meta = ziel.prepare("INSERT INTO meta (schluessel, wert) VALUES (?, ?)");
    meta.run("format", PAKET_FORMAT);
    meta.run("saveId", saveId);
    meta.run("art", optionen.bekannt ? "aenderung" : "voll");
    ziel.exec("COMMIT");
    ziel.close();
    const gepackt = await promisify(gzip)(await readFile(datei), { level: optionen.packstufe ?? 1 });
    return { datei: gepackt, verzeichnis, pruefsumme: pruefsummeAus(verzeichnis), geaendert, geloescht };
  } finally {
    if (ziel.open) ziel.close();
    await rm(datei, { force: true });
  }
}

export class PaketFehler extends Error {}

/** Entpackt und oeffnet ein Paket; `tun` darf nur lesen. */
export async function mitPaket<T>(gepackt: Buffer, tun: (paket: Database.Database, meta: Record<string, string>) => T): Promise<T> {
  const datei = arbeitsDatei();
  try {
    await writeFile(datei, await promisify(gunzip)(gepackt, { maxOutputLength: 600 * 1024 * 1024 }));
    const paket = new Database(datei, { readonly: true });
    try {
      const meta = Object.fromEntries((paket.prepare("SELECT schluessel, wert FROM meta").all() as Array<{ schluessel: string; wert: string }>).map((r) => [r.schluessel, r.wert]));
      if (meta.format !== PAKET_FORMAT) throw new PaketFehler("Unbekanntes Paket-Format.");
      return tun(paket, meta);
    } finally {
      paket.close();
    }
  } finally {
    await rm(datei, { force: true });
  }
}

function hatTabelle(db: Database.Database, tabelle: string): boolean {
  return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(tabelle));
}

/** Zeilen aus dem Paket in die Zieltabelle; Spaltennamen nur, wenn das Ziel sie kennt. */
function uebertrage(
  ziel: Database.Database,
  paket: Database.Database,
  tabelle: string,
  sql: (namen: string[]) => string,
  anpassen: (zeile: Zeile) => Zeile = (z) => z,
) {
  if (!hatTabelle(paket, tabelle)) return;
  const namen = spalten(paket, tabelle);
  const bekannt = new Set(spalten(ziel, tabelle));
  const fremd = namen.filter((n) => !bekannt.has(n));
  if (fremd.length) throw new PaketFehler(`Unbekannte Spalten in ${tabelle}: ${fremd.join(", ")}`);
  const statement = ziel.prepare(sql(namen));
  for (const zeile of paket.prepare(`SELECT * FROM "${tabelle}"`).iterate() as IterableIterator<Zeile>) {
    const werte = anpassen(zeile);
    statement.run(...namen.map((n) => werte[n]));
  }
}

const liste = (namen: string[]) => namen.map((n) => `"${n}"`).join(",");
const platz = (namen: string[]) => namen.map(() => "?").join(",");

export type EinspielOptionen = {
  saveId: string;
  /** `aendern`: nur die Zeilen aus dem Paket; `ersetzen`: der Spielstand besteht danach genau aus dem Paket. */
  modus: "aendern" | "ersetzen";
  /** Stand, auf dem die Aenderung aufbaut; liegt inzwischen ein anderer da, wird nichts geschrieben. */
  basis?: string;
  /** Stand, der danach vorliegen muss; sonst wird alles zurueckgenommen. */
  ziel?: string;
  /** Spielerkataloge: `ergaenzen` behaelt vorhandene Eintraege (Server), `ueberschreiben` nimmt die des Pakets (PC). */
  katalog?: "ergaenzen" | "ueberschreiben";
  /** Als neuen Spielstand unter dieser Kennung einspielen (`saveId` ist dann die Zielkennung). */
  umbenennen?: boolean;
  /** Laeuft in derselben Transaktion nach bestandener Gegenprobe: was zum neuen Stand gehoert, ist nie halb. */
  danach?: () => void;
};

export function spielePaketEin(ziel: Database.Database, paket: Database.Database, meta: Record<string, string>, optionen: EinspielOptionen): void {
  const { saveId, modus } = optionen;
  if (!optionen.umbenennen && meta.saveId !== saveId) throw new PaketFehler("Das Paket gehoert zu einem anderen Spielstand.");
  if (modus === "ersetzen" && meta.art !== "voll") throw new PaketFehler("Zum Ersetzen braucht es ein volles Paket.");
  if (optionen.basis === "" || optionen.ziel === "") throw new PaketFehler("Pruefsumme fehlt.");
  const mitId = (zeile: Zeile) => {
    // Jede Zeile muss zu dem Spielstand gehoeren, den das Paket nennt, sonst traefe sie einen fremden.
    if (zeile.save_id !== meta.saveId) throw new PaketFehler("Das Paket enthaelt Zeilen eines anderen Spielstands.");
    return optionen.umbenennen ? { ...zeile, save_id: saveId } : zeile;
  };
  const lauf = ziel.transaction(() => {
    if (optionen.basis && pruefsummeAus(leseVerzeichnis(ziel, saveId)) !== optionen.basis) throw new PaketFehler("basis_veraltet");
    for (const tabelle of KATALOG_TABELLEN) {
      uebertrage(ziel, paket, tabelle, (n) => `INSERT OR ${optionen.katalog === "ueberschreiben" ? "REPLACE" : "IGNORE"} INTO "${tabelle}" (${liste(n)}) VALUES (${platz(n)})`);
    }
    if (modus === "ersetzen") {
      for (const tabelle of SAVE_TABELLEN) {
        if (tabelle !== "saves") ziel.prepare(`DELETE FROM "${tabelle}" WHERE save_id = ?`).run(saveId);
      }
    } else {
      for (const { schluessel } of paket.prepare("SELECT schluessel FROM loeschen").all() as Array<{ schluessel: string }>) {
        const trenner = schluessel.indexOf("|");
        const tabelle = schluessel.slice(0, trenner) as SaveTabelle;
        if (!SAVE_TABELLEN.includes(tabelle) || tabelle === "saves") throw new PaketFehler("Unzulaessige Loeschung im Paket.");
        const spalte = SCHLUESSEL[tabelle];
        if (spalte) ziel.prepare(`DELETE FROM "${tabelle}" WHERE save_id = ? AND "${spalte}" = ?`).run(saveId, schluessel.slice(trenner + 1));
        else ziel.prepare(`DELETE FROM "${tabelle}" WHERE save_id = ?`).run(saveId);
      }
    }
    // Die Zeile in `saves` zuerst (Fremdschluessel) und nie ersetzen: REPLACE wuerde alle Zeilen des Spielstands mitloeschen.
    for (const tabelle of SAVE_TABELLEN) {
      const spalte = SCHLUESSEL[tabelle];
      const konflikt = spalte ? `save_id, "${spalte}"` : "save_id";
      uebertrage(
        ziel,
        paket,
        tabelle,
        (namen) => {
          const neu = namen.filter((n) => n !== "save_id" && n !== spalte && !(tabelle === "saves" && (n === "status" || n === "created_by")));
          return `INSERT INTO "${tabelle}" (${liste(namen)}) VALUES (${platz(namen)}) ON CONFLICT(${konflikt}) DO ${
            neu.length ? `UPDATE SET ${neu.map((n) => `"${n}" = excluded."${n}"`).join(", ")}` : "NOTHING"
          }`;
        },
        mitId,
      );
    }
    if (optionen.ziel && pruefsummeAus(leseVerzeichnis(ziel, saveId)) !== optionen.ziel) throw new PaketFehler("Gegenprobe fehlgeschlagen.");
    optionen.danach?.();
  });
  lauf.immediate();
}
