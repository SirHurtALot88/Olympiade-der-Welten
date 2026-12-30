import { createHash, randomBytes } from "node:crypto";
import type { WerkstattKampfart } from "@/lib/werkstatt/kampfart-feld";
import fs from "node:fs";
import path from "node:path";

import sharp from "sharp";

import { ladeWerkstatt, leseVorschlagsDateien, schnittDer, schreibeJsonSicher, standDatei, vorschlagsOrdner } from "@/lib/werkstatt/ablage";
import { freigabeBildPfad, leseFreigaben, zuruecknehmen } from "@/lib/werkstatt/freigabe-ablage";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { pruefeName, vergleicheNamen } from "@/lib/werkstatt/namen";
import { fehlendeAngaben, pruefeWerte } from "@/lib/werkstatt/pruefung";
import {
  WERKSTATT_ATTRIBUTE,
  type WerkstattAktion,
  type WerkstattAusschnitt,
  type WerkstattEintrag,
  type WerkstattStatus,
  type WerkstattWerte,
} from "@/lib/werkstatt/typen";

/**
 * Selbst angelegte Figuren („Neue Figur“, Chris 26.12.: „einfach Leute bauen“). Sie liegen nur auf dem Server
 * neben der Datenbank (`<Volume>/werkstatt/eigene.json` und `bilder/`), nie in `player_catalog` und in keinem
 * Spielstand. Löschen blendet nur aus, die Daten bleiben liegen.
 */

export const EIGEN_ID = /^eigen-[0-9a-f]{8}$/;
export const NAME_HOECHSTENS = 60;
export const BILD_HOECHSTENS_BYTES = 20 * 1024 * 1024;
const HINTERGRUND = "#1d2635";
const START_AUSSCHNITT: WerkstattAusschnitt = { x: 0.25, y: 0.05, kante: 0.5 };

type Figur = {
  name: string;
  werte: WerkstattWerte;
  status: WerkstattStatus;
  angelegtAm: string;
  am: string;
  von: string;
  bild: { stempel: number; ausschnitt: WerkstattAusschnitt } | null;
  geloeschtAm?: string;
  /** Nur bei direkt abgelegten Figuren (`direkt.ts`): was zuletzt über die Schnittstelle kam. Weicht `werte` davon ab, hat Chris verstellt. */
  direkt?: { name: string; werte: WerkstattWerte; bild?: { quelle: string; stempel: number } };
  /** Begleittexte zur Figur (Bild-Prompt, Ort, Beziehungen …), nur über die Schnittstelle. */
  mappe?: Mappe;
};
export type Mappe = Partial<
  Pick<WerkstattEintrag, "von" | "wunsch" | "bildPrompt" | "originalText" | "ort" | "beziehungen" | "persoenlichkeitGrund" | "vergleich" | "unsicher">
> & {
  /** Bildbeschreibung wie in `spieler-optik.json`; geht beim Freischalten nach `player_optik` (`optik.ts`). */
  optik?: Record<string, unknown>;
  /** Nahkampf, Fernkampf …, Waffe, Rüstung, Element (`kampfart-feld.ts`). */
  kampfart?: WerkstattKampfart;
};
type Ablage = { version: 1; figuren: Record<string, Figur> };

export type EigenErgebnis =
  | { ok: true; eintrag: WerkstattEintrag }
  | { ok: false; status: 400 | 404; fehler: string[] };

const ordner = () => path.dirname(standDatei());
const ablageDatei = () => path.join(ordner(), "eigene.json");
const bilderOrdner = () => path.join(ordner(), "bilder");

function lese(): Ablage {
  try {
    // Eine kaputte Datei wirft: lieber laut scheitern als sie durch eine leere ersetzen.
    return JSON.parse(fs.readFileSync(ablageDatei(), "utf8")) as Ablage;
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code === "ENOENT") return { version: 1, figuren: {} };
    throw fehler;
  }
}
const schreibe = (ablage: Ablage) => schreibeJsonSicher(ablageDatei(), ablage);
const lebend = (ablage: Ablage, id: string): Figur | null => {
  const f = EIGEN_ID.test(id) ? ablage.figuren[id] : undefined;
  return f && !f.geloeschtAm ? f : null;
};

export function leereWerte(): WerkstattWerte {
  return {
    race: "",
    alignment: "N",
    gender: "",
    height: 5,
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    // Ein trainierter Mensch liegt bei etwa 35, nicht bei 50 (Chris, 26.12.).
    attributes: Object.fromEntries(WERKSTATT_ATTRIBUTE.map((a) => [a, 35])) as WerkstattWerte["attributes"],
    kurztext: "",
    kurzzeile: "",
    persoenlichkeit: {},
  };
}

/** Spiel und Ramonas Vorschläge; beim Laden der ganzen Liste nur einmal gelesen. */
const festeNamen = (): Array<{ name: string }> => [...werkstattBestand(), ...leseVorschlagsDateien().geladen.map((g) => ({ name: g.datei.name }))];

/** Alle Namen, mit denen eine eigene Figur nicht zusammenfallen darf: Spiel, Ramonas Vorschläge, andere eigene. */
function andereNamen(ablage: Ablage, ohne: string, fest = festeNamen()): Array<{ name: string }> {
  return [
    ...fest,
    ...Object.entries(ablage.figuren).filter(([id, f]) => id !== ohne && !f.geloeschtAm && f.name).map(([, f]) => ({ name: f.name })),
  ];
}

/**
 * Je Name nur einmal gegen die festen Namen: rund 3.000 Vergleiche mal über 150 Figuren hielten beim Laden und Freischalten
 * den ganzen Server an (29.12., „hängt gerade“). Neu gerechnet wird nur, wenn sich die festen Namen ändern.
 */
const festTreffer = new Map<string, ReturnType<typeof pruefeName>>();
let festStand = "";

function namensTreffer(ablage: Ablage, id: string, name: string, fest = festeNamen()) {
  if (!name) return { vergeben: [], verwandt: [] };
  const stand = `${fest.length}|${fest.slice(werkstattBestand().length).map((n) => n.name).join("|")}`;
  if (stand !== festStand) {
    festTreffer.clear();
    festStand = stand;
  }
  let gegenFeste = festTreffer.get(name);
  if (!gegenFeste) festTreffer.set(name, (gegenFeste = pruefeName(name, fest)));
  const gegenEigene = pruefeName(name, andereNamen(ablage, id, []));
  return { vergeben: [...gegenFeste.vergeben, ...gegenEigene.vergeben], verwandt: [...gegenFeste.verwandt, ...gegenEigene.verwandt] };
}

/** Was noch fehlt, bevor eine eigene Figur „fertig“ sein kann. */
function hindernisse(figur: Figur, namen: { vergeben: string[] }): string[] {
  const offen = [...(figur.name ? [] : ["Name"]), ...fehlendeAngaben(figur.werte)];
  return [
    ...(offen.length ? [`Noch offen: ${offen.join(", ")}`] : []),
    ...(namen.vergeben.length ? [`Name ist vergeben oder zu ähnlich: ${namen.vergeben.slice(0, 4).join(", ")}`] : []),
  ];
}

function eintragAus(ablage: Ablage, id: string, figur: Figur, fest?: Array<{ name: string }>): WerkstattEintrag {
  const namen = namensTreffer(ablage, id, figur.name, fest);
  const url = (anhang: string) => (figur.bild ? `/api/werkstatt/bild/${id}${anhang}.jpg?v=${figur.bild.stempel}` : null);
  const mappe = figur.mappe ?? {};
  return {
    id,
    eigen: { namen: { vergeben: namen.vergeben.slice(0, 4), verwandt: namen.verwandt.slice(0, 4) }, bildGrossUrl: url("-gross"), ausschnitt: figur.bild?.ausschnitt ?? null, direkt: Boolean(figur.direkt) },
    name: figur.name,
    von: mappe.von ?? "Chris",
    wunsch: mappe.wunsch ?? null,
    vorschlagWerte: {},
    nameRamona: null,
    nameGrund: null,
    bildUrl: url(""),
    bildKleinUrl: url("-klein"),
    originalText: mappe.originalText ?? "",
    bildPrompt: mappe.bildPrompt ?? "",
    ort: mappe.ort ?? null,
    beziehungen: mappe.beziehungen ?? [],
    persoenlichkeitGrund: mappe.persoenlichkeitGrund ?? [],
    vergleich: mappe.vergleich ?? [],
    vergleichSchnitt: schnittDer(mappe.vergleich),
    uebersetzt: [],
    unsicher: mappe.unsicher ?? [],
    abgeleitet: [],
    belege: [],
    vorschlag: figur.werte,
    werte: figur.werte,
    // Fällt später etwas weg (etwa weil der Name inzwischen vergeben ist), ist sie wieder Entwurf.
    status: figur.status === "geprueft" && hindernisse(figur, namen).length ? "zur_pruefung" : figur.status,
    geaendert: false,
    neuEingespielt: false,
    hinweise: [],
  };
}

/** Eigene Figuren (neueste oben) vor Ramonas Vorschlägen. */
export function ladeAlles(): ReturnType<typeof ladeWerkstatt> {
  const ablage = lese();
  const fest = festeNamen();
  const eigene = Object.entries(ablage.figuren)
    .filter(([, f]) => !f.geloeschtAm)
    .sort(([, a], [, b]) => b.angelegtAm.localeCompare(a.angelegtAm))
    .map(([id, f]) => eintragAus(ablage, id, f, fest));
  const vorschlaege = ladeWerkstatt();
  return { eintraege: [...eigene, ...vorschlaege.eintraege], abgelehnt: vorschlaege.abgelehnt };
}

/* ---------- Direkt ablegen (Schnittstelle für den Charakter-Thread) ---------- */

export type DirektErgebnis =
  | { ok: true; id: string; name: string; neu: boolean; behalten: string[]; hinweise: string[] }
  | { ok: false; status: 400 | 404 | 409; fehler: string[] };

const gleich = (a: unknown, b: unknown) => stabil(a) === stabil(b);
/** JSON mit sortierten Schlüsseln, damit die Reihenfolge der Felder nicht als Änderung zählt. */
const stabil = (x: unknown): string =>
  JSON.stringify(x, (_, w) => (w && typeof w === "object" && !Array.isArray(w) ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => a.localeCompare(b))) : w));

/**
 * Feld für Feld: hat Chris etwas verstellt (Stand weicht vom zuletzt Gelieferten ab), bleibt es. Sonst gilt das Neue.
 * `basis` ist das neue „zuletzt Geliefert“; bei verstellten Feldern bleibt die alte Basis, damit sie geschützt bleiben.
 */
function mische(stand: WerkstattWerte, basis: WerkstattWerte, neu: Partial<WerkstattWerte>) {
  const werte = structuredClone(stand) as Record<string, unknown>;
  const naechste = structuredClone(basis) as Record<string, unknown>;
  const behalten: string[] = [];
  const setze = (ziel: Record<string, unknown>, neueBasis: Record<string, unknown>, alteBasis: Record<string, unknown>, k: string, wert: unknown, name: string) => {
    if (gleich(ziel[k], alteBasis[k])) {
      ziel[k] = wert;
      neueBasis[k] = wert;
    } else if (!gleich(ziel[k], wert)) behalten.push(name);
  };
  for (const [feld, wert] of Object.entries(neu)) {
    if (feld === "attributes" || feld === "persoenlichkeit" || feld === "start") {
      const ziel = { ...((werte[feld] as object | undefined) ?? {}) } as Record<string, unknown>;
      const neueBasis = { ...((naechste[feld] as object | undefined) ?? {}) } as Record<string, unknown>;
      const alteBasis = ((basis as Record<string, unknown>)[feld] ?? {}) as Record<string, unknown>;
      for (const [k, w] of Object.entries(wert as object)) setze(ziel, neueBasis, alteBasis, k, w, `${feld}.${k}`);
      werte[feld] = ziel;
      naechste[feld] = neueBasis;
    } else setze(werte, naechste, basis as Record<string, unknown>, feld, wert, feld);
  }
  return { werte: werte as WerkstattWerte, basis: naechste as WerkstattWerte, behalten };
}

/** Festgelegte Kampfart je Spieler-ID der freigeschalteten Figuren. */
export function werkstattKampfarten(): Record<string, WerkstattKampfart> {
  const { figuren } = lese();
  return Object.fromEntries(
    Object.values(leseFreigaben().figuren).flatMap((f) => {
      const kampfart = figuren[f.werkstattId]?.mappe?.kampfart;
      return kampfart ? [[f.playerId, kampfart] as const] : [];
    }),
  );
}

/** Bildbeschreibungen je Spieler-ID für freigeschaltete Figuren: aus der Ablage, bei Vorschlägen aus dem Repo aus `optik/<id>.json`. */
export function werkstattOptik(): Record<string, Record<string, unknown>> {
  const { figuren } = lese();
  return Object.fromEntries(
    Object.values(leseFreigaben().figuren).flatMap((f) => {
      const optik = figuren[f.werkstattId]?.mappe?.optik ?? vorschlagsOptik(f.werkstattId);
      return optik ? [[f.playerId, optik] as const] : [];
    }),
  );
}

function vorschlagsOptik(id: string): Record<string, unknown> | undefined {
  if (!/^[a-z0-9-]+$/.test(id)) return undefined;
  try {
    return JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ vorschlagsOrdner(), "optik", `${id}.json`), "utf8")) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

/**
 * Legt eine Figur „zur Prüfung“ an oder ergänzt eine eigene, die noch zur Prüfung ist. Mehr kann dieser Weg nicht:
 * nie freischalten, nie löschen, nie geprüfte oder vorhandene Spieler, nie ein Spielstand.
 * Einzige Ausnahme: die Bildbeschreibung allein (`optik`, ohne Werte) lässt sich auch bei geprüften nachreichen.
 */
export function legeDirektAb(eingabe: { id?: string; name?: string; werte: Partial<WerkstattWerte>; mappe: Mappe }): DirektErgebnis {
  const ablage = lese();
  const { name } = eingabe;
  // Gleicher Name einer eigenen Figur heißt: dieselbe Figur ergänzen, nie doppeln.
  let id = eingabe.id ?? (name ? Object.entries(ablage.figuren).find(([, f]) => !f.geloeschtAm && f.name && vergleicheNamen(name, f.name) === "gleich")?.[0] : undefined);
  const neu = id === undefined;
  const beiwerk = Object.keys(eingabe.mappe);
  const nurBeiwerk = beiwerk.length > 0 && beiwerk.every((k) => k === "optik" || k === "kampfart") && Object.keys(eingabe.werte).length === 0;
  if (nurBeiwerk && id !== undefined) {
    const vorhanden = lebend(ablage, id);
    if (vorhanden) {
      vorhanden.mappe = { ...vorhanden.mappe, ...eingabe.mappe };
      schreibe(ablage);
      return { ok: true, id, name: vorhanden.name, neu: false, behalten: [], hinweise: [] };
    }
  }
  let figur: Figur;
  if (id !== undefined) {
    const vorhanden = lebend(ablage, id);
    if (!vorhanden) return { ok: false, status: 404, fehler: ["Diese eigene Figur gibt es nicht. Ohne „id“ wird eine neue angelegt."] };
    if (vorhanden.status !== "zur_pruefung" || leseFreigaben().figuren[id]) {
      return { ok: false, status: 409, fehler: ["Die Figur ist schon geprüft, zurückgestellt oder freigeschaltet. Ändern kann sie nur Chris in der Werkstatt."] };
    }
    figur = vorhanden;
  } else {
    const fehlt = [
      ...(name ? [] : ["name"]),
      ...(["race", "gender", "subclasses", "attributes"] as const).filter((k) => !eingabe.werte[k]),
      ...(eingabe.werte.traitsPositive?.length || eingabe.werte.traitsNegative?.length ? [] : ["traitsPositive oder traitsNegative"]),
      ...(eingabe.mappe.bildPrompt ? [] : ["bildPrompt"]),
    ];
    if (fehlt.length) return { ok: false, status: 400, fehler: [`Pflichtfelder fehlen: ${fehlt.join(", ")}`] };
    const fehlendeWerte = WERKSTATT_ATTRIBUTE.filter((a) => eingabe.werte.attributes![a] === undefined);
    if (fehlendeWerte.length) return { ok: false, status: 400, fehler: [`Werte fehlen: ${fehlendeWerte.join(", ")}`] };
    id = `eigen-${randomBytes(4).toString("hex")}`;
    const jetzt = new Date().toISOString();
    figur = { name: "", werte: leereWerte(), status: "zur_pruefung", angelegtAm: jetzt, am: jetzt, von: "schnittstelle", bild: null };
  }

  // Von Hand angelegte Figuren: alles, was nicht mehr leer ist, stammt von Chris und bleibt.
  const basis = figur.direkt ?? { name: "", werte: leereWerte() };
  const gemischt = mische(figur.werte, basis.werte, eingabe.werte);
  const behalten = gemischt.behalten;
  let neuerName = figur.name;
  let basisName = basis.name;
  if (name !== undefined) {
    if (figur.name === basis.name) neuerName = basisName = name;
    else if (figur.name !== name) behalten.unshift("name");
  }
  const fehler = pruefeWerte(gemischt.werte, werkstattListen(), { entwurf: !neu });
  const namen = namensTreffer(ablage, id, neuerName);
  if (namen.vergeben.length) {
    const eigene = Object.entries(ablage.figuren).find(([k, f]) => k !== id && !f.geloeschtAm && f.name && namen.vergeben.includes(f.name));
    fehler.push(`Name „${neuerName}“ ist vergeben oder zu ähnlich: ${namen.vergeben.slice(0, 4).join(", ")}${eigene ? `. Zum Ergänzen „id“: „${eigene[0]}“ mitschicken` : ""}`);
  }
  if (fehler.length) return { ok: false, status: 400, fehler };

  const mappe: Mappe = { ...figur.mappe };
  for (const [k, wert] of Object.entries(eingabe.mappe)) Object.assign(mappe, { [k]: wert });
  Object.assign(figur, { name: neuerName, werte: gemischt.werte, direkt: { ...figur.direkt, name: basisName, werte: gemischt.basis }, mappe, am: new Date().toISOString() });
  ablage.figuren[id] = figur;
  schreibe(ablage);
  return {
    ok: true,
    id,
    name: neuerName,
    neu,
    behalten,
    hinweise: namen.verwandt.length ? [`Gemeinsames Wort im Namen mit ${namen.verwandt.slice(0, 4).join(", ")}`] : [],
  };
}

/** Legt eine leere Figur an. Eine noch unberührte wird wiederverwendet, damit Doppelklicks nichts anhäufen. */
export function legeNeueAn(von: string): WerkstattEintrag {
  const ablage = lese();
  const leer = JSON.stringify(leereWerte());
  const unberuehrt = Object.entries(ablage.figuren).find(
    ([, f]) => !f.geloeschtAm && !f.name && !f.bild && JSON.stringify(f.werte) === leer,
  );
  if (unberuehrt) return eintragAus(ablage, unberuehrt[0], unberuehrt[1]);
  const id = `eigen-${randomBytes(4).toString("hex")}`;
  const jetzt = new Date().toISOString();
  const figur: Figur = { name: "", werte: leereWerte(), status: "zur_pruefung", angelegtAm: jetzt, am: jetzt, von, bild: null };
  ablage.figuren[id] = figur;
  schreibe(ablage);
  return eintragAus(ablage, id, figur);
}

export type EigenAenderung = { werte?: unknown; name?: unknown };

export function aendereEigene(id: string, aktion: WerkstattAktion, neu: EigenAenderung, von: string): EigenErgebnis {
  const ablage = lese();
  const figur = lebend(ablage, id);
  if (!figur) return { ok: false, status: 404, fehler: ["Figur nicht gefunden"] };
  if (aktion === "zuruecksetzen") return { ok: false, status: 400, fehler: ["Eigene Figuren haben keinen Vorschlag zum Zurücksetzen"] };

  const vorher = stabil([figur.name, figur.werte]);
  if (neu.werte !== undefined) {
    const w = neu.werte as WerkstattWerte;
    const fehler = pruefeWerte(w, werkstattListen(), { entwurf: true });
    if (fehler.length) return { ok: false, status: 400, fehler };
    figur.werte = {
      race: w.race,
      alignment: w.alignment,
      gender: w.gender,
      height: w.height,
      subclasses: w.subclasses,
      traitsPositive: w.traitsPositive,
      traitsNegative: w.traitsNegative,
      attributes: Object.fromEntries(WERKSTATT_ATTRIBUTE.map((a) => [a, w.attributes[a]])) as WerkstattWerte["attributes"],
      kurztext: w.kurztext,
      kurzzeile: w.kurzzeile,
      persoenlichkeit: { ...w.persoenlichkeit },
      ...(w.start && Object.keys(w.start).length ? { start: { ...w.start } } : {}),
    };
  }
  if (neu.name !== undefined) {
    if (typeof neu.name !== "string" || neu.name.length > NAME_HOECHSTENS) return { ok: false, status: 400, fehler: [`Name: höchstens ${NAME_HOECHSTENS} Zeichen`] };
    figur.name = neu.name.replace(/\s+/g, " ").trim();
  }

  // Nachträglich geändert heißt wieder ungeprüft.
  if (aktion === "speichern" && figur.status === "geprueft" && stabil([figur.name, figur.werte]) !== vorher) figur.status = "zur_pruefung";

  const offen = hindernisse(figur, namensTreffer(ablage, id, figur.name));
  if (aktion === "geprueft") {
    if (offen.length) return { ok: false, status: 400, fehler: offen };
    figur.status = "geprueft";
  } else if (aktion === "zurueckstellen") figur.status = "zurueckgestellt";
  else if (aktion === "oeffnen" || (figur.status === "geprueft" && offen.length)) figur.status = "zur_pruefung";
  figur.am = new Date().toISOString();
  figur.von = von;
  schreibe(ablage);
  return { ok: true, eintrag: eintragAus(ablage, id, figur) };
}

export function loescheEigene(id: string): boolean {
  const ablage = lese();
  const figur = lebend(ablage, id);
  if (!figur) return false;
  figur.geloeschtAm = new Date().toISOString();
  // Eine gelöschte Figur darf nicht still in neue Spiele weiterlaufen.
  zuruecknehmen(id);
  schreibe(ablage);
  return true;
}

/* ---------- Bilder ---------- */

const bildPfad = (id: string, anhang: "" | "-gross" | "-klein") => path.join(bilderOrdner(), `${id}${anhang}.jpg`);

/** Pfad zu einer ausgelieferten Bilddatei, oder null. Nur die drei erzeugten Fassungen, nie das Original. */
export function bildDateiPfad(datei: string): string | null {
  const frei = freigabeBildPfad(datei);
  if (frei) return frei;
  const m = /^(eigen-[0-9a-f]{8})(-gross|-klein)?\.jpg$/.exec(datei);
  if (!m) return null;
  const pfad = bildPfad(m[1]!, (m[2] ?? "") as "" | "-gross" | "-klein");
  return fs.existsSync(pfad) ? pfad : null;
}

async function schneideGesicht(id: string, a: WerkstattAusschnitt) {
  const gross = fs.readFileSync(bildPfad(id, "-gross"));
  const seite = (await sharp(gross).metadata()).width!;
  const kante = Math.max(1, Math.min(seite, Math.round(a.kante * seite)));
  const left = Math.max(0, Math.min(seite - kante, Math.round(a.x * seite)));
  const top = Math.max(0, Math.min(seite - kante, Math.round(a.y * seite)));
  await sharp(gross).extract({ left, top, width: kante, height: kante }).resize(160, 160).jpeg({ quality: 88 }).toFile(bildPfad(id, "-klein"));
}

/** Nur echtes JPG, PNG oder WebP (am Inhalt erkannt), neu kodiert ins Quadrat; sonst null. */
export async function liesBild(daten: Buffer): Promise<{ format: "jpeg" | "png" | "webp"; quadrat: Buffer } | null> {
  if (daten.length === 0 || daten.length > BILD_HOECHSTENS_BYTES) return null;
  try {
    const bild = sharp(daten, { limitInputPixels: 60_000_000 });
    const meta = await bild.metadata();
    const format = meta.format as "jpeg" | "png" | "webp";
    if (!["jpeg", "png", "webp"].includes(format) || !meta.width || !meta.height) return null;
    const seite = Math.min(1200, Math.max(meta.width, meta.height));
    const quadrat = await bild.rotate().resize(seite, seite, { fit: "contain", background: HINTERGRUND }).flatten({ background: HINTERGRUND }).jpeg({ quality: 90 }).toBuffer();
    return { format, quadrat };
  } catch {
    return null;
  }
}

/**
 * Bild aus der Schnittstelle. Hat Chris selbst hochgeladen oder das Gesicht neu gewählt (anderer Stempel), bleibt seins.
 * Dasselbe Bild noch einmal ändert nichts.
 */
export async function speichereDirektBild(id: string, daten: Buffer, ausschnitt: WerkstattAusschnitt | null): Promise<"gespeichert" | "unveraendert" | "behalten"> {
  const quelle = createHash("sha256").update(daten).update(JSON.stringify(ausschnitt)).digest("hex");
  const figur = lebend(lese(), id);
  if (!figur) return "behalten";
  if (figur.bild && figur.bild.stempel !== figur.direkt?.bild?.stempel) return "behalten";
  if (figur.bild && figur.direkt?.bild?.quelle === quelle) return "unveraendert";
  if (!(await speichereBild(id, daten)).ok) return "behalten";
  if (ausschnitt) await setzeAusschnitt(id, ausschnitt);
  const ablage = lese();
  const neu = lebend(ablage, id);
  if (neu?.bild && neu.direkt) {
    neu.direkt.bild = { quelle, stempel: neu.bild.stempel };
    // Ein neues Bild ist auch eine Änderung (möglich beim Nachreichen der Bildbeschreibung an geprüften Figuren).
    if (neu.status === "geprueft") neu.status = "zur_pruefung";
    schreibe(ablage);
  }
  return "gespeichert";
}

/**
 * Nimmt JPG, PNG oder WebP an. Gespeichert werden das Original unverändert, das ganze Bild im Quadrat
 * (höchstens 1200, nichts wird abgeschnitten), die Spielgröße 400 und der Gesichtsausschnitt 160.
 */
export async function speichereBild(id: string, daten: Buffer): Promise<EigenErgebnis> {
  if (!lebend(lese(), id)) return { ok: false, status: 404, fehler: ["Figur nicht gefunden"] };
  if (daten.length === 0 || daten.length > BILD_HOECHSTENS_BYTES) return { ok: false, status: 400, fehler: ["Bild: höchstens 20 MB"] };
  const gelesen = await liesBild(daten);
  if (!gelesen) return { ok: false, status: 400, fehler: ["Das ist kein lesbares Bild (JPG, PNG oder WebP)"] };
  const { format, quadrat } = gelesen;
  const stempel = Date.now();
  fs.mkdirSync(bilderOrdner(), { recursive: true });
  fs.writeFileSync(path.join(bilderOrdner(), `${id}-original-${stempel}.${format === "jpeg" ? "jpg" : format}`), daten);
  fs.writeFileSync(bildPfad(id, "-gross"), quadrat);
  await sharp(quadrat).resize(400, 400).jpeg({ quality: 90 }).toFile(bildPfad(id, ""));
  await schneideGesicht(id, START_AUSSCHNITT);
  // Nach dem Rechnen neu lesen: inzwischen kann gespeichert worden sein.
  const ablage = lese();
  const figur = lebend(ablage, id);
  if (!figur) return { ok: false, status: 404, fehler: ["Figur nicht gefunden"] };
  figur.bild = { stempel, ausschnitt: START_AUSSCHNITT };
  schreibe(ablage);
  return { ok: true, eintrag: eintragAus(ablage, id, figur) };
}

export async function setzeAusschnitt(id: string, a: unknown): Promise<EigenErgebnis> {
  if (!lebend(lese(), id)?.bild) return { ok: false, status: 404, fehler: ["Kein Bild vorhanden"] };
  const { x, y, kante } = (a ?? {}) as Partial<WerkstattAusschnitt>;
  const anteil = (n: unknown): n is number => typeof n === "number" && n >= 0 && n <= 1;
  if (!anteil(x) || !anteil(y) || !anteil(kante) || kante < 0.05) return { ok: false, status: 400, fehler: ["Ausschnitt ungültig"] };
  const ausschnitt = { x, y, kante };
  await schneideGesicht(id, ausschnitt);
  const ablage = lese();
  const figur = lebend(ablage, id);
  if (!figur?.bild) return { ok: false, status: 404, fehler: ["Figur nicht gefunden"] };
  figur.bild = { stempel: Date.now(), ausschnitt };
  schreibe(ablage);
  return { ok: true, eintrag: eintragAus(ablage, id, figur) };
}
