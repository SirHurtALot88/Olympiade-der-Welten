import fs from "node:fs";
import path from "node:path";

/**
 * Ablage der Kartenschmiede: eine JSON-Datei je Karte bzw. je Gruppe, dazu eine Datei mit den
 * eigenen Fähigkeiten. Liegt neben der SQLite im Volume (auf Hetzner /app/data/persistence/kartenschmiede)
 * und übersteht damit jeden Neubau des Containers.
 */
export const MAX_EINTRAG_BYTES = 8 * 1024 * 1024;
export const MAX_GRUPPE_BYTES = 40 * 1024 * 1024;
const ID_MUSTER = /^[a-z0-9-]{8,64}$/i;

export type Art = "karten" | "gruppen" | "szenarien" | "spielstaende" | "sammlung";

export type KartenEintrag = {
  id: string;
  name: string;
  points: number;
  tier: number;
  role: string;
  gespeichertVon: string | null;
  vorschau: string | null;
  updatedAt: string;
  /** Werte für die Tabelle „Fertige Charaktere“, ohne Artwork */
  werte: KartenWerte;
};
export type KartenWerte = {
  faction: string; praegung: string[]; size: string; quality: string; defense: string; tough: string;
  weapons: string; passives: string; skills: Array<{ id: string; name: string; text: string; tags: string[]; art: string; kosten: unknown; energie?: number }>;
};

function werteVon(inhalt: Record<string, unknown>): KartenWerte {
  const liste = (w: unknown) => (Array.isArray(w) ? w : []);
  return {
    faction: text(inhalt.faction, 80),
    praegung: liste(inhalt.praegung).filter((x): x is string => typeof x === "string").slice(0, 8),
    size: text(String(inhalt.size ?? ""), 10), quality: text(String(inhalt.quality ?? ""), 10),
    defense: text(String(inhalt.defense ?? ""), 10), tough: text(String(inhalt.tough ?? ""), 10),
    weapons: text(inhalt.weapons, 1000), passives: text(inhalt.passives, 400),
    skills: liste(inhalt.skills).slice(0, 20).map((k) => {
      const f = (k ?? {}) as Record<string, unknown>;
      return { id: text(f.id, 80), name: text(f.name, 80), text: text(f.text, 600), art: text(f.art, 40),
        tags: liste(f.tags).filter((x): x is string => typeof x === "string").slice(0, 8), kosten: f.kosten ?? null,
        ...(Number.isFinite(Number(f.energie)) && f.energie !== null && f.energie !== "" ? { energie: Math.max(0, Math.min(3, Math.round(Number(f.energie)))) } : {}) };
    }),
  };
}

export type GruppenEintrag = { id: string; name: string; mitglieder: number; gespeichertVon: string | null; updatedAt: string };

type Gespeichert = { inhalt: Record<string, unknown>; vorschau: string | null; updatedAt: string; gespeichertVon?: string | null; karte?: Record<string, unknown> };

export function kartenVerzeichnis(): string {
  if (process.env.KARTENSCHMIEDE_DIR) return process.env.KARTENSCHMIEDE_DIR;
  const sqlite = process.env.OLY_APP_SQLITE_PATH;
  const basis = sqlite ? path.dirname(sqlite) : path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "persistence");
  return path.join(basis, "kartenschmiede");
}

export const istGueltigeKartenId = (id: string) => ID_MUSTER.test(id);
const ordnerVon = (sammlung: string, art: Art) =>
  path.join(kartenVerzeichnis(), sammlung.replace(/[^a-z0-9_-]/gi, "_") || "lokal", art === "karten" ? "" : art);
const dateiVon = (sammlung: string, art: Art, id: string) => {
  if (!istGueltigeKartenId(id)) throw new Error("ungueltige_id");
  return path.join(ordnerVon(sammlung, art), `${id}.json`);
};
const text = (wert: unknown, max = 200) => (typeof wert === "string" ? wert.slice(0, max) : "");
const vorschauOk = (wert: unknown) =>
  typeof wert === "string" && wert.startsWith("data:image/") && wert.length < 200_000 ? wert : null;

function schreibeAtomar(pfad: string, json: string) {
  fs.mkdirSync(path.dirname(pfad), { recursive: true });
  // Erst in eine Nachbardatei schreiben, dann umbenennen: Ein Absturz mittendrin hinterlässt keine halbe Datei.
  const temp = `${pfad}.${process.pid}.tmp`;
  fs.writeFileSync(temp, json);
  fs.renameSync(temp, pfad);
}

/**
 * Pro Datei gemerkt: Stand (Änderungszeit + Größe) und die daraus abgeleitete Listenzeile. Eine Listenabfrage liest so nur noch
 * Dateien, die sich geändert haben, statt jede Karte (bis 8 MB mit Artwork) und jede Gruppe (bis 40 MB) bei jedem Aufruf zu parsen.
 * Im Speicher liegen nur die schlanken Zeilen, nie Artwork oder Vorschaubilder.
 */
const listenZwischenspeicher = new Map<string, Map<string, { stand: string; zeile: unknown; updatedAt: string }>>();

function liesAlle<T>(sammlung: string, art: Art, abbilden: (id: string, daten: Gespeichert) => T): Array<T & { updatedAt: string }> {
  const ordner = ordnerVon(sammlung, art);
  if (!fs.existsSync(ordner)) { listenZwischenspeicher.delete(ordner); return []; }
  const gemerkt = listenZwischenspeicher.get(ordner) ?? new Map();
  const neu = new Map<string, { stand: string; zeile: unknown; updatedAt: string }>();
  for (const name of fs.readdirSync(ordner)) {
    if (!name.endsWith(".json") || name.startsWith("_")) continue;
    const pfad = path.join(ordner, name);
    try {
      const st = fs.statSync(pfad);
      const stand = `${st.mtimeMs}:${st.size}`;
      const alt = gemerkt.get(name);
      if (alt && alt.stand === stand) { neu.set(name, alt); continue; }
      const daten = JSON.parse(fs.readFileSync(pfad, "utf8")) as Gespeichert;
      // Ältere Karten speicherten ihren Inhalt unter "karte"
      if (!daten.inhalt && daten.karte) daten.inhalt = daten.karte;
      if (!daten.inhalt) continue;
      neu.set(name, { stand, zeile: abbilden(name.slice(0, -5), daten), updatedAt: daten.updatedAt ?? "" });
    } catch {
      // kaputte oder gerade ersetzte Datei: überspringen
    }
  }
  listenZwischenspeicher.set(ordner, neu);
  return [...neu.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(e => e.zeile as T & { updatedAt: string });
}

export function listeKarten(sammlung: string): KartenEintrag[] {
  return liesAlle(sammlung, "karten", (id, daten) => ({
    id,
    name: text(daten.inhalt.name) || "Ohne Namen",
    points: Number(daten.inhalt.points) || 0,
    tier: Math.min(6, Math.max(1, Number(daten.inhalt.tier) || 1)),
    role: text(daten.inhalt.role, 20) || "enemy",
    gespeichertVon: daten.gespeichertVon ?? null,
    // Das Bild selbst kommt nicht mit der Liste, sondern einzeln und zwischenspeicherbar (…/vorschau); `v` ändert sich mit jedem Speichern
    vorschau: daten.vorschau ? `/api/kartenschmiede/karten/${id}/vorschau?v=${encodeURIComponent(daten.updatedAt ?? "")}` : null,
    updatedAt: daten.updatedAt,
    werte: werteVon(daten.inhalt),
  }));
}

export function listeGruppen(sammlung: string): GruppenEintrag[] {
  return liesAlle(sammlung, "gruppen", (id, daten) => ({
    id,
    name: text(daten.inhalt.name) || "Ohne Namen",
    mitglieder: Array.isArray(daten.inhalt.mitglieder) ? daten.inhalt.mitglieder.length : 0,
    gespeichertVon: daten.gespeichertVon ?? null,
    updatedAt: daten.updatedAt,
  }));
}

export type SzenarioEintrag = { id: string; name: string; ziel: string; schauplatz: string; gespeichertVon: string | null; updatedAt: string };

/** Gespeicherte Zusatzmissionen aus dem Reiter „Szenarien“ (die Kampagne selbst steht im Code). */
export function listeSzenarien(sammlung: string): SzenarioEintrag[] {
  return liesAlle(sammlung, "szenarien", (id, daten) => ({
    id,
    name: text(daten.inhalt.titel) || "Ohne Namen",
    ziel: text(daten.inhalt.ziel, 40),
    schauplatz: text(daten.inhalt.schauplatz, 40),
    gespeichertVon: daten.gespeichertVon ?? null,
    updatedAt: daten.updatedAt,
  }));
}

export type SpielstandEintrag = {
  id: string;
  name: string;
  kampagne: string;
  /** Nummer der Map, damit die nächste Map den passenden Stand übernehmen kann */
  map: number | null;
  /** true, sobald die Map abgeschlossen ist */
  fertig: boolean;
  gespeichertVon: string | null;
  updatedAt: string;
};

/** Spielstände des Spielmodus (Reiter „Szenarien“, Kampagne spielen): Leisten, Flags, Schritt je Map. */
export function listeSpielstaende(sammlung: string): SpielstandEintrag[] {
  return liesAlle(sammlung, "spielstaende", (id, daten) => ({
    id,
    name: text(daten.inhalt.name) || "Ohne Namen",
    kampagne: text(daten.inhalt.kampagne, 40),
    map: typeof daten.inhalt.map === "number" ? daten.inhalt.map : null,
    fertig: daten.inhalt.fertig === true,
    gespeichertVon: daten.gespeichertVon ?? null,
    updatedAt: daten.updatedAt,
  }));
}

export function ladeEintrag(sammlung: string, art: Art, id: string): Record<string, unknown> | null {
  const pfad = dateiVon(sammlung, art, id);
  if (!fs.existsSync(pfad)) return null;
  const daten = JSON.parse(fs.readFileSync(pfad, "utf8")) as Gespeichert;
  return daten.inhalt ?? daten.karte ?? null;
}

export class KonfliktFehler extends Error {
  constructor(public readonly von: string | null, public readonly um: string) { super("konflikt"); }
}

/**
 * `basis` = der Zeitstempel, den der Browser beim Laden bekam. Weicht er von der Datei ab, hat zwischendurch jemand anders
 * gespeichert: dann wird nichts überschrieben (KonfliktFehler). Ohne `basis` (alte Clients, neue Einträge) wird wie bisher geschrieben.
 */
export function speichereEintrag(sammlung: string, art: Art, id: string, inhalt: unknown, vorschau: unknown, wer: string | null = null, basis: string | null = null): string {
  if (!inhalt || typeof inhalt !== "object" || Array.isArray(inhalt)) throw new Error("inhalt_fehlt");
  const pfad = dateiVon(sammlung, art, id);
  if (basis && fs.existsSync(pfad)) {
    try {
      const alt = JSON.parse(fs.readFileSync(pfad, "utf8")) as Gespeichert;
      if (alt.updatedAt && alt.updatedAt !== basis) throw new KonfliktFehler(alt.gespeichertVon ?? null, alt.updatedAt);
    } catch (e) { if (e instanceof KonfliktFehler) throw e; }
  }
  // Streng aufsteigend, auch wenn zwei Speicherungen in dieselbe Millisekunde fallen (sonst erkennt der Konflikt-Check sie nicht)
  let updatedAt = new Date().toISOString();
  const vorher = eintragStand(sammlung, art, id);
  if (vorher && updatedAt <= vorher) updatedAt = new Date(new Date(vorher).getTime() + 1).toISOString();
  const json = JSON.stringify({
    inhalt: { ...(inhalt as Record<string, unknown>), id },
    vorschau: vorschauOk(vorschau),
    updatedAt,
    gespeichertVon: wer,
  } satisfies Gespeichert);
  if (Buffer.byteLength(json) > (art === "gruppen" ? MAX_GRUPPE_BYTES : MAX_EINTRAG_BYTES)) throw new Error("zu_gross");
  schreibeAtomar(pfad, json);
  return updatedAt;
}

/** Vorschaubild einer Karte als Binärdaten (aus der gespeicherten data-URI) oder null. */
export function ladeVorschau(sammlung: string, id: string): { typ: string; daten: Buffer; updatedAt: string } | null {
  const pfad = dateiVon(sammlung, "karten", id);
  if (!fs.existsSync(pfad)) return null;
  try {
    const d = JSON.parse(fs.readFileSync(pfad, "utf8")) as Gespeichert;
    const m = typeof d.vorschau === "string" ? /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]*)$/.exec(d.vorschau) : null;
    return m ? { typ: m[1], daten: Buffer.from(m[2], "base64"), updatedAt: d.updatedAt ?? "" } : null;
  } catch { return null; }
}

export function eintragStand(sammlung: string, art: Art, id: string): string | null {
  const pfad = dateiVon(sammlung, art, id);
  if (!fs.existsSync(pfad)) return null;
  try { return (JSON.parse(fs.readFileSync(pfad, "utf8")) as Gespeichert).updatedAt ?? null; } catch { return null; }
}

export function loescheEintrag(sammlung: string, art: Art, id: string): boolean {
  const pfad = dateiVon(sammlung, art, id);
  if (!fs.existsSync(pfad)) return false;
  // Papierkorb statt unlink: `_papierkorb/` neben den Einträgen (liesAlle überspringt es), Wiederherstellen = Datei zurückkopieren
  const korb = path.join(path.dirname(pfad), "_papierkorb");
  fs.mkdirSync(korb, { recursive: true });
  fs.renameSync(pfad, path.join(korb, `${id}.${new Date().toISOString().replace(/[:.]/g, "-")}.json`));
  return true;
}

// ---------- Eigene Katalog-Einträge (Fähigkeiten, Zauber, Gegenstände, Waffen, Fraktionen): eine Liste je Sammlung ----------
export type Faehigkeit = {
  id: string;
  typ: string;
  name: string;
  art: string;
  fuer: string[];
  tags: string[];
  kosten: { typ: "fest" | "prozent"; wert: number };
  text: string;
  quelle: string;
  waffe?: string;
  icon?: string;
  energie?: number;
};

const faehigkeitenDatei = (sammlung: string) => path.join(ordnerVon(sammlung, "karten"), "_faehigkeiten.json");
const TYPEN = ["faehigkeit", "zauber", "gegenstand", "waffe", "fraktion"];
const slugListe = (wert: unknown, max: number) =>
  Array.isArray(wert) ? wert.map(String).filter(x => /^[a-z0-9-]{2,30}$/.test(x)).slice(0, max) : [];

function pruefeFaehigkeit(roh: unknown): Faehigkeit | null {
  if (!roh || typeof roh !== "object") return null;
  const f = roh as Record<string, unknown>;
  const kosten = (f.kosten ?? {}) as Record<string, unknown>;
  const id = text(f.id, 64);
  if (!/^[a-z0-9-]{2,64}$/.test(id) || !text(f.name)) return null;
  const typ = TYPEN.includes(String(f.typ)) ? String(f.typ) : "faehigkeit";
  const kostenTyp = kosten.typ === "fest" ? "fest" : "prozent";
  const wert = Math.max(-50, Math.min(500, Number(kosten.wert) || 0));
  const fuer = Array.isArray(f.fuer) ? f.fuer.filter((r): r is string => ["hero", "companion", "enemy"].includes(String(r))) : [];
  const eintrag: Faehigkeit = {
    id,
    typ,
    name: text(f.name, 80),
    art: text(f.art, 30) || "Sonderregel",
    fuer: fuer.length ? fuer : ["hero", "companion", "enemy"],
    tags: slugListe(f.tags, 8),
    kosten: { typ: kostenTyp, wert },
    text: text(f.text, 600),
    quelle: text(f.quelle, 40) || "eigen",
  };
  if (typ === "waffe") eintrag.waffe = text(f.waffe, 200);
  if (typ === "fraktion") eintrag.icon = /^[a-z-]{2,20}$/.test(String(f.icon)) ? String(f.icon) : "rune";
  // Energie im Zug (0–3), nur wenn ausdrücklich gesetzt; sonst liest die Kartenschmiede sie aus dem Text
  if (f.energie !== undefined && f.energie !== null && f.energie !== "" && Number.isFinite(Number(f.energie)))
    eintrag.energie = Math.max(0, Math.min(3, Math.round(Number(f.energie))));
  return eintrag;
}

export function ladeFaehigkeiten(sammlung: string): Faehigkeit[] {
  const pfad = faehigkeitenDatei(sammlung);
  if (!fs.existsSync(pfad)) return [];
  try {
    const liste = JSON.parse(fs.readFileSync(pfad, "utf8")) as unknown[];
    return liste.map(pruefeFaehigkeit).filter((x): x is Faehigkeit => x !== null);
  } catch {
    return [];
  }
}

export function speichereFaehigkeiten(sammlung: string, liste: unknown): Faehigkeit[] {
  if (!Array.isArray(liste) || liste.length > 2000) throw new Error("liste_ungueltig");
  const sauber = liste.map(pruefeFaehigkeit).filter((x): x is Faehigkeit => x !== null);
  schreibeAtomar(faehigkeitenDatei(sammlung), JSON.stringify(sauber, null, 1));
  return sauber;
}

// ---------- Kurzformen für Karten (von den ersten Routen und Tests benutzt) ----------
export const ladeKarte = (sammlung: string, id: string) => ladeEintrag(sammlung, "karten", id);
export const loescheKarte = (sammlung: string, id: string) => loescheEintrag(sammlung, "karten", id);
export function speichereKarte(sammlung: string, id: string, karte: unknown, vorschau: unknown, wer: string | null = null): KartenEintrag {
  speichereEintrag(sammlung, "karten", id, karte, vorschau, wer);
  return listeKarten(sammlung).find(e => e.id === id)!;
}

// ---------- Audio-Cues (Suno-MP3s) für den Spielmodus: eine Datei je Cue ----------
// Liegen als Binärdatei neben den Karten (kartenschmiede/<sammlung>/audio/<id>.<endung>), dazu _audio.json mit Name,
// Größe und Typ. Die Id ist der Cue-Schlüssel aus der Kampagne, z. B. "moosgrab-01b-4a".
export const MAX_AUDIO_BYTES = 30 * 1024 * 1024;
const AUDIO_ID = /^[a-z0-9-]{1,64}$/;
const AUDIO_TYPEN: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/webm": "webm" };
export const istGueltigeAudioId = (id: string) => AUDIO_ID.test(id);
export type AudioEintrag = { id: string; name: string; typ: string; bytes: number; gespeichertVon: string | null; updatedAt: string };
const audioOrdner = (sammlung: string) => path.join(kartenVerzeichnis(), sammlung.replace(/[^a-z0-9_-]/gi, "_") || "lokal", "audio");
const audioIndex = (sammlung: string) => path.join(audioOrdner(sammlung), "_audio.json");
function liesAudioIndex(sammlung: string): Record<string, AudioEintrag> {
  try {
    return JSON.parse(fs.readFileSync(audioIndex(sammlung), "utf8")) as Record<string, AudioEintrag>;
  } catch {
    return {};
  }
}
export function listeAudio(sammlung: string): AudioEintrag[] {
  return Object.values(liesAudioIndex(sammlung)).sort((a, b) => a.id.localeCompare(b.id));
}
export function speichereAudio(sammlung: string, id: string, daten: Buffer, typ: string, name: string, wer: string | null = null): AudioEintrag {
  if (!istGueltigeAudioId(id)) throw new Error("ungueltige_id");
  const endung = AUDIO_TYPEN[typ.split(";")[0].trim().toLowerCase()];
  if (!endung) throw new Error("kein_audio");
  if (!daten.length) throw new Error("inhalt_fehlt");
  if (daten.length > MAX_AUDIO_BYTES) throw new Error("zu_gross");
  const index = liesAudioIndex(sammlung);
  const alt = index[id];
  if (alt) {
    const altPfad = path.join(audioOrdner(sammlung), `${id}.${AUDIO_TYPEN[alt.typ] || "mp3"}`);
    if (fs.existsSync(altPfad)) fs.unlinkSync(altPfad);
  }
  const pfad = path.join(audioOrdner(sammlung), `${id}.${endung}`);
  fs.mkdirSync(path.dirname(pfad), { recursive: true });
  const temp = `${pfad}.${process.pid}.tmp`;
  fs.writeFileSync(temp, daten);
  fs.renameSync(temp, pfad);
  const eintrag: AudioEintrag = { id, name: text(name, 120) || id, typ: typ.split(";")[0].trim().toLowerCase(), bytes: daten.length, gespeichertVon: wer, updatedAt: new Date().toISOString() };
  index[id] = eintrag;
  schreibeAtomar(audioIndex(sammlung), JSON.stringify(index, null, 1));
  return eintrag;
}
export function audioDatei(sammlung: string, id: string): { pfad: string; eintrag: AudioEintrag } | null {
  if (!istGueltigeAudioId(id)) return null;
  const eintrag = liesAudioIndex(sammlung)[id];
  if (!eintrag) return null;
  const pfad = path.join(audioOrdner(sammlung), `${id}.${AUDIO_TYPEN[eintrag.typ] || "mp3"}`);
  return fs.existsSync(pfad) ? { pfad, eintrag } : null;
}
export function loescheAudio(sammlung: string, id: string): boolean {
  const datei = audioDatei(sammlung, id);
  const index = liesAudioIndex(sammlung);
  if (!index[id]) return false;
  if (datei) fs.unlinkSync(datei.pfad);
  delete index[id];
  schreibeAtomar(audioIndex(sammlung), JSON.stringify(index, null, 1));
  return true;
}
