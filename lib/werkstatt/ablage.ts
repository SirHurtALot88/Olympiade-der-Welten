import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { PERSOENLICHKEITS_WERTE } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { pruefeVorschlag, pruefeWerte } from "@/lib/werkstatt/pruefung";
import {
  WERKSTATT_ATTRIBUTE,
  type WerkstattAktion,
  WERKSTATT_POTENZIALE,
  WERKSTATT_TEMPI,
  type WerkstattEintrag,
  type WerkstattStart,
  type WerkstattStatus,
  type WerkstattVorschlagDatei,
  type WerkstattWerte,
} from "@/lib/werkstatt/typen";

/**
 * Ablage „zur Prüfung“: Die Vorschläge liegen als Dateien im Repo (`data/werkstatt/`, eingespielt mit
 * `scripts/werkstatt-einspielen.ts`). Chris' Änderungen und der Prüfstatus liegen getrennt davon neben der
 * Datenbank (`<Volume>/werkstatt/pruefung.json`), damit sie ein Deploy überleben. Kein Spielstand liest das.
 */

const ID_MUSTER = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const istGueltigeWerkstattId = (id: unknown): id is string => typeof id === "string" && ID_MUSTER.test(id);

export function vorschlagsOrdner(): string {
  return process.env.OLY_WERKSTATT_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "werkstatt");
}

export function standDatei(): string {
  if (process.env.OLY_WERKSTATT_STAND) return process.env.OLY_WERKSTATT_STAND;
  const sqlite = process.env.OLY_APP_SQLITE_PATH;
  const basis = sqlite ? path.dirname(sqlite) : path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "persistence");
  return path.join(basis, "werkstatt", "pruefung.json");
}

/** Nur die Felder, die vom Ausgang abweichen. */
export type WerkstattAenderungen = Partial<Omit<WerkstattWerte, "attributes">> & { attributes?: Partial<WerkstattWerte["attributes"]> };

type StandEintrag = {
  status: WerkstattStatus;
  /** Nur die Felder, die vom Vorschlag abweichen. */
  aenderungen: WerkstattAenderungen;
  /** Die Ausgangswerte, damit sich aus Chris' Änderungen lernen lässt, auch wenn der Vorschlag neu kommt. */
  vorschlag: WerkstattWerte;
  /** Fingerabdruck des Vorschlags, den Chris gesehen hat. */
  basis: string;
  am: string;
  von: string;
};
type Stand = { version: 1; eintraege: Record<string, StandEintrag> };

function leseStand(): Stand {
  let roh: string;
  try {
    roh = fs.readFileSync(standDatei(), "utf8");
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code === "ENOENT") return { version: 1, eintraege: {} };
    throw fehler;
  }
  // Eine kaputte Datei darf nicht still durch eine leere ersetzt werden: lieber laut scheitern.
  return JSON.parse(roh) as Stand;
}

/** Erst daneben schreiben, dann umbenennen: ein Abbruch lässt nie eine halbe Datei zurück. */
export function schreibeJsonSicher(pfad: string, inhalt: unknown) {
  fs.mkdirSync(path.dirname(pfad), { recursive: true });
  const temp = `${pfad}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(inhalt, null, 1));
  fs.renameSync(temp, pfad);
}

/** Feste Reihenfolge der Netz-Achsen, damit Vergleich und Fingerabdruck nicht an der Schreibreihenfolge hängen. */
const inReihenfolge = (p: WerkstattWerte["persoenlichkeit"] | undefined): WerkstattWerte["persoenlichkeit"] =>
  Object.fromEntries(PERSOENLICHKEITS_WERTE.filter((k) => p?.[k] !== undefined).map((k) => [k, p![k]]));

/** Aus Ramonas Wunsch nur, was das Spiel kennt. */
export function startAusWunsch(w: WerkstattVorschlagDatei["wunsch"]): WerkstattStart | undefined {
  const start: WerkstattStart = {
    ...(w?.alter ? { alter: w.alter } : {}),
    ...((WERKSTATT_POTENZIALE as readonly string[]).includes(w?.potenzial ?? "") ? { potenzial: w!.potenzial as WerkstattStart["potenzial"] } : {}),
    ...(w?.entwicklung && w.entwicklung in WERKSTATT_TEMPI ? { entwicklung: w.entwicklung as WerkstattStart["entwicklung"] } : {}),
  };
  return Object.keys(start).length ? start : undefined;
}

function werteAus(v: WerkstattVorschlagDatei): WerkstattWerte {
  const start = v.start ?? startAusWunsch(v.wunsch);
  return {
    race: v.race,
    alignment: v.alignment,
    gender: v.gender,
    height: v.height,
    subclasses: [...(v.subclasses ?? [])],
    traitsPositive: [...(v.traitsPositive ?? [])],
    traitsNegative: [...(v.traitsNegative ?? [])],
    attributes: Object.fromEntries(WERKSTATT_ATTRIBUTE.map((a) => [a, v.attributes?.[a]])) as WerkstattWerte["attributes"],
    kurztext: v.kurztext ?? "",
    kurzzeile: v.kurzzeile ?? "",
    persoenlichkeit: inReihenfolge(v.persoenlichkeit),
    ...(start ? { start } : {}),
  };
}

const fingerabdruck = (v: WerkstattVorschlagDatei, original: string) =>
  // Ohne `start`: das Feld kam später dazu, gespeicherte Prüfstände sollen weiter passen.
  createHash("sha1").update(JSON.stringify({ ...werteAus(v), start: undefined })).update(v.name).update(original).digest("hex").slice(0, 12);

export function unterschied(vorschlag: WerkstattWerte, werte: WerkstattWerte): WerkstattAenderungen {
  const diff: WerkstattAenderungen = {};
  const felder = ["race", "alignment", "gender", "height", "subclasses", "traitsPositive", "traitsNegative", "kurztext", "kurzzeile"] as const;
  if (JSON.stringify(inReihenfolge(vorschlag.persoenlichkeit)) !== JSON.stringify(inReihenfolge(werte.persoenlichkeit))) diff.persoenlichkeit = inReihenfolge(werte.persoenlichkeit);
  for (const f of felder) if (JSON.stringify(vorschlag[f]) !== JSON.stringify(werte[f])) Object.assign(diff, { [f]: werte[f] });
  if (JSON.stringify(vorschlag.start ?? {}) !== JSON.stringify(werte.start ?? {})) diff.start = werte.start ?? {};
  const attrs = WERKSTATT_ATTRIBUTE.filter((a) => vorschlag.attributes[a] !== werte.attributes[a]);
  if (attrs.length) diff.attributes = Object.fromEntries(attrs.map((a) => [a, werte.attributes[a]]));
  return diff;
}

function schnittDer(vergleich: WerkstattVorschlagDatei["vergleich"]): WerkstattEintrag["vergleichSchnitt"] {
  const ids = new Set((vergleich ?? []).map((x) => x.id));
  const blaetter = werkstattBestand().flatMap((p) => (ids.has(p.id) && p.attributeSheetStats ? [p.attributeSheetStats as Partial<Record<string, number>>] : []));
  return Object.fromEntries(
    WERKSTATT_ATTRIBUTE.flatMap((a) => {
      const zahlen = blaetter.map((b) => b[a]).filter((x): x is number => typeof x === "number");
      return zahlen.length ? [[a, Math.round(zahlen.reduce((s, x) => s + x, 0) / zahlen.length)]] : [];
    }),
  );
}

/**
 * Ohne eigenen Stand in der App gilt der Status der Datei (Chris hat manche Figuren schon vorher geprüft).
 * Wurde neu eingespielt, während Änderungen aus der App draufliegen, ist wieder zu prüfen.
 */
function statusVon(datei: WerkstattVorschlagDatei, s: StandEintrag | undefined, neuEingespielt: boolean): WerkstattStatus {
  if (s && !neuEingespielt) return s.status;
  if (s && Object.keys(s.aenderungen).length) return "zur_pruefung";
  return datei.status === "geprueft" ? "geprueft" : "zur_pruefung";
}

export function mitAenderungen(vorschlag: WerkstattWerte, a: WerkstattAenderungen | undefined): WerkstattWerte {
  return { ...vorschlag, ...a, attributes: { ...vorschlag.attributes, ...a?.attributes } };
}

function bildUrlVon(id: string): string | null {
  for (const endung of ["jpg", "png", "webp"]) {
    if (fs.existsSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "werkstatt-bilder", `${id}.${endung}`))) {
      return `/werkstatt-bilder/${id}.${endung}`;
    }
  }
  return null;
}

type Geladen = { id: string; datei: WerkstattVorschlagDatei; original: string };

/** Liest den Vorschlagsordner. Was nicht lesbar ist, erscheint mit Grund in `abgelehnt`. */
export function leseVorschlagsDateien(ordner = vorschlagsOrdner()): { geladen: Geladen[]; abgelehnt: Array<{ id: string; fehler: string[] }> } {
  const geladen: Geladen[] = [];
  const abgelehnt: Array<{ id: string; fehler: string[] }> = [];
  const dir = path.join(ordner, "vorschlaege");
  if (!fs.existsSync(dir)) return { geladen, abgelehnt };
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const id = name.slice(0, -5);
    try {
      if (!istGueltigeWerkstattId(id)) throw new Error("Dateiname: nur Kleinbuchstaben, Ziffern und Bindestriche");
      const datei = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as WerkstattVorschlagDatei;
      if (!/^originale\/[a-z0-9-]+\.md$/.test(datei.original ?? "")) throw new Error("original muss originale/<name>.md sein");
      geladen.push({ id, datei, original: fs.readFileSync(path.join(ordner, datei.original), "utf8") });
    } catch (fehler) {
      abgelehnt.push({ id, fehler: [fehler instanceof Error ? fehler.message : String(fehler)] });
    }
  }
  geladen.sort((a, b) => (b.datei.eingespieltAm ?? "").localeCompare(a.datei.eingespieltAm ?? "") || a.id.localeCompare(b.id));
  return { geladen, abgelehnt };
}

export function ladeWerkstatt(): { eintraege: WerkstattEintrag[]; abgelehnt: Array<{ id: string; fehler: string[] }> } {
  const { geladen, abgelehnt } = leseVorschlagsDateien();
  const listen = werkstattListen();
  const stand = leseStand();
  const spielerNamen = werkstattBestand().map((p) => ({ id: p.id, name: p.name }));
  const eintraege: WerkstattEintrag[] = [];
  for (const { id, datei, original } of geladen) {
    const namen = [
      ...spielerNamen.filter((p) => p.id !== datei.bestand),
      ...geladen.filter((g) => g.id !== id).map((g) => ({ name: g.datei.name })),
    ];
    const pruefung = pruefeVorschlag(datei, original, listen, namen, false);
    if (pruefung.fehler.length) {
      abgelehnt.push({ id, fehler: pruefung.fehler });
      continue;
    }
    const vorschlag = werteAus(datei);
    const s = stand.eintraege[id];
    let werte = mitAenderungen(vorschlag, s?.aenderungen);
    if (pruefeWerte(werte, listen).length) werte = vorschlag;
    const neuEingespielt = Boolean(s && s.basis !== fingerabdruck(datei, original));
    eintraege.push({
      id,
      eigen: null,
      von: datei.von ?? "Ramona",
      wunsch: datei.wunsch ?? null,
      vorschlagWerte: datei.vorschlagWerte ?? {},
      name: datei.name,
      nameRamona: datei.nameRamona ?? null,
      nameGrund: datei.nameGrund ?? null,
      bildUrl: bildUrlVon(id),
      bildKleinUrl: bildUrlVon(`${id}-klein`),
      originalText: original,
      bildPrompt: datei.bildPrompt ?? "",
      ort: datei.ort ?? null,
      beziehungen: datei.beziehungen ?? [],
      persoenlichkeitGrund: datei.persoenlichkeitGrund ?? [],
      vergleich: datei.vergleich ?? [],
      vergleichSchnitt: schnittDer(datei.vergleich),
      uebersetzt: datei.uebersetzt ?? [],
      unsicher: datei.unsicher ?? [],
      abgeleitet: datei.abgeleitet ?? [],
      belege: datei.belege ?? [],
      vorschlag,
      werte,
      status: statusVon(datei, s, neuEingespielt),
      geaendert: JSON.stringify(werte) !== JSON.stringify(vorschlag),
      neuEingespielt,
      hinweise: pruefung.hinweise,
    });
  }
  return { eintraege, abgelehnt };
}

export type SpeicherErgebnis =
  | { ok: true; eintrag: WerkstattEintrag }
  | { ok: false; status: 400 | 404; fehler: string[] };

export function aendereEintrag(id: string, aktion: WerkstattAktion, werte: WerkstattWerte | undefined, von: string): SpeicherErgebnis {
  const listen = werkstattListen();
  const { geladen } = leseVorschlagsDateien();
  const g = geladen.find((x) => x.id === id);
  if (!g) return { ok: false, status: 404, fehler: ["Vorschlag nicht gefunden"] };
  const vorschlag = werteAus(g.datei);
  const stand = leseStand();
  const alt = stand.eintraege[id];
  const basis = fingerabdruck(g.datei, g.original);
  const passt = alt && alt.basis === basis;

  let aenderungen = alt?.aenderungen ?? {};
  const vorher = mitAenderungen(vorschlag, alt?.aenderungen);
  if (werte && aktion !== "zuruecksetzen") {
    const fehler = pruefeWerte(werte, listen);
    if (fehler.length) return { ok: false, status: 400, fehler };
    aenderungen = unterschied(vorschlag, werte);
  }
  if (aktion === "zuruecksetzen") aenderungen = {};
  // Eine geänderte Geschichte oder Zeile braucht eine neue Prüfung.
  const nachher = mitAenderungen(vorschlag, aenderungen);
  const textGeaendert = nachher.kurztext !== vorher.kurztext || nachher.kurzzeile !== vorher.kurzzeile;
  const ausgang = statusVon(g.datei, alt, Boolean(alt && !passt));
  const bisher: WerkstattStatus = textGeaendert && ausgang === "geprueft" ? "zur_pruefung" : ausgang;
  const status: WerkstattStatus =
    aktion === "geprueft" ? "geprueft"
    : aktion === "zurueckstellen" ? "zurueckgestellt"
    : aktion === "oeffnen" ? "zur_pruefung"
    : bisher;
  stand.eintraege[id] = { status, aenderungen, vorschlag, basis, am: new Date().toISOString(), von };
  schreibeJsonSicher(standDatei(), stand);
  const eintrag = ladeWerkstatt().eintraege.find((e) => e.id === id);
  return eintrag ? { ok: true, eintrag } : { ok: false, status: 400, fehler: ["Vorschlag ist nicht gültig"] };
}
