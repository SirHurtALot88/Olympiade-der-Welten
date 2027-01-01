/**
 * Testläufe rechnen mit denselben neuen Spielern wie der Server (Chris, 1.1.): vor dem Anlegen des Testspiels kommen die
 * FREIGESCHALTETEN Werkstatt-Figuren und -Änderungen in den Werkstatt-Ordner neben der Wegwerf-Datenbank.
 * Quellen in dieser Reihenfolge: Datei (`OLY_WERKSTATT_BESTAND=<pfad>`), Branch `live-save`, Lese-Zugang der Live-Seite
 * (geht nur in der Cloud, der Proxy setzt den Prüfer-Token). `OLY_WERKSTATT_BESTAND=aus` rechnet ohne. NUR SKRIPTE.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { schreibeJsonSicher, standDatei } from "@/lib/werkstatt/stand-datei";

export const LIVE_SAVE_DATEI = "data/online-saves/werkstatt-freigaben.json";
const SEITE = "https://olympiade.duckdns.org";

type Figur = { werkstattId: string; playerId: string; name: string; werte: unknown; beziehungen: unknown; bildUrl: string | null; am: string; von: string; zurueckgezogenAm?: string };
export type WerkstattPaket = {
  version: 1;
  freigeschaltet: { version: 1; stand: number; figuren: Record<string, Figur>; bestand?: Record<string, { aenderungen: unknown; am: string; von: string }> };
  eigene: { version: 1; figuren: Record<string, unknown> };
};
export type WerkstattUebernahme = { ok: boolean; zeile: string };

const ausfuehren = (befehl: string, args: string[]) => execFileSync(befehl, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });

function ausLiveSave(): WerkstattPaket {
  ausfuehren("git", ["fetch", "--quiet", "--depth=1", "origin", "live-save"]);
  return JSON.parse(ausfuehren("git", ["show", `FETCH_HEAD:${LIVE_SAVE_DATEI}`])) as WerkstattPaket;
}

type Werte = Record<string, unknown>;
/** Nur die Felder, die vom Ausgang abweichen (Attribute einzeln). */
function unterschied(vorher: Werte, nachher: Werte): Werte {
  const out: Werte = {};
  for (const [k, w] of Object.entries(nachher)) {
    if (k === "attributes") {
      const alt = (vorher.attributes ?? {}) as Werte;
      const a = Object.fromEntries(Object.entries(w as Werte).filter(([n, x]) => alt[n] !== x));
      if (Object.keys(a).length) out.attributes = a;
    } else if (JSON.stringify(w) !== JSON.stringify(vorher[k])) out[k] = w;
  }
  return out;
}

/** Aus dem Lese-Zugang. Spätere, noch nicht freigeschaltete Änderungen an einer Figur zählen nicht als Fehler, aber sie werden genannt. */
function vonDerSeite(): { paket: WerkstattPaket; hinweise: string[] } {
  const hole = <T>(pfad: string): T => JSON.parse(ausfuehren("curl", ["--silent", "--show-error", "--fail", "--max-time", "120", `${SEITE}${pfad}`])) as T;
  type Eintrag = { id: string; eigen: unknown; name: string; von: string; werte: Werte; beziehungen: unknown; bildUrl: string | null; freigabe: { am: string; playerId: string; veraltet: boolean } | null };
  const figuren: Record<string, Figur> = {};
  const hinweise: string[] = [];
  for (const e of hole<{ eintraege: Eintrag[] }>("/api/werkstatt").eintraege) {
    if (!e.freigabe) continue;
    if (e.freigabe.veraltet) hinweise.push(`${e.name}: Änderungen noch nicht freigeschaltet, Testlauf nimmt den neueren Entwurf`);
    figuren[e.id] = { werkstattId: e.id, playerId: e.freigabe.playerId, name: e.name, werte: e.werte, beziehungen: e.beziehungen, bildUrl: e.bildUrl, am: e.freigabe.am, von: "chris" };
  }
  const bestand: NonNullable<WerkstattPaket["freigeschaltet"]["bestand"]> = {};
  for (const s of hole<{ spieler: { id: string; name: string; stand: string }[] }>("/api/werkstatt/bestand").spieler) {
    if (s.stand !== "freigeschaltet" && s.stand !== "geaendert") continue;
    const e = hole<{ eintrag: { vorschlag: Werte; werte: Werte; freigabe: { am: string } | null } }>(`/api/werkstatt/bestand/${encodeURIComponent(s.id)}`).eintrag;
    if (!e.freigabe) continue;
    if (s.stand === "geaendert") hinweise.push(`${s.name}: Änderungen noch nicht freigeschaltet, Testlauf nimmt den neueren Entwurf`);
    bestand[s.id] = { aenderungen: unterschied(e.vorschlag, e.werte), am: e.freigabe.am, von: "chris" };
  }
  const stand = Object.keys(figuren).length + Object.keys(bestand).length;
  return { paket: { version: 1, freigeschaltet: { version: 1, stand, figuren, bestand }, eigene: { version: 1, figuren: {} } }, hinweise };
}

export function uebernehmeWerkstattBestand(env: Record<string, string | undefined> = process.env): WerkstattUebernahme {
  const wahl = env.OLY_WERKSTATT_BESTAND?.trim();
  if (wahl === "aus") return { ok: true, zeile: "Neue Spieler: ausgeschaltet (OLY_WERKSTATT_BESTAND=aus)" };
  if (!env.OLY_APP_SQLITE_PATH && !env.OLY_WERKSTATT_STAND) return { ok: false, zeile: "Neue Spieler NICHT übernommen: OLY_APP_SQLITE_PATH fehlt" };
  const ordner = path.dirname(standDatei());
  const ziel = path.join(ordner, "freigeschaltet.json");
  const beschreibe = (f: WerkstattPaket["freigeschaltet"], quelle: string) => {
    const aktiv = Object.values(f.figuren).filter((x) => !x.zurueckgezogenAm);
    const aenderungen = Object.values(f.bestand ?? {});
    const juengste = [...aktiv, ...aenderungen].map((x) => x.am).sort().at(-1) ?? "unbekannt";
    return `Neue Spieler: ${aktiv.length} freigeschaltete Figuren, ${aenderungen.length} geänderte Spieler, letzte Freigabe ${juengste}, Quelle ${quelle}`;
  };
  // Was schon da liegt, wird nie überschrieben (Fortsetzung oder echte Werkstatt).
  if (fs.existsSync(ziel)) return { ok: true, zeile: beschreibe(JSON.parse(fs.readFileSync(ziel, "utf8")), `vorhandene Datei ${ziel}`) };

  const quellen: [string, () => { paket: WerkstattPaket; hinweise?: string[] }][] = wahl
    ? [[wahl, () => ({ paket: JSON.parse(fs.readFileSync(wahl, "utf8")) as WerkstattPaket })]]
    : [
        ["Branch live-save", () => ({ paket: ausLiveSave() })],
        ["Lese-Zugang der Live-Seite", vonDerSeite],
      ];
  const fehler: string[] = [];
  for (const [name, lies] of quellen) {
    try {
      const { paket, hinweise = [] } = lies();
      schreibeJsonSicher(path.join(ordner, "eigene.json"), paket.eigene);
      schreibeJsonSicher(ziel, paket.freigeschaltet);
      return { ok: true, zeile: [beschreibe(paket.freigeschaltet, name), ...hinweise].join("\n  ") };
    } catch (grund) {
      fehler.push(`${name}: ${(grund as Error).message.split("\n")[0]}`);
    }
  }
  return { ok: false, zeile: `Neue Spieler NICHT übernommen, der Lauf rechnet nur mit der alten Spielerliste. ${fehler.join(" | ")}` };
}
