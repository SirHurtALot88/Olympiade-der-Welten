import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import sharp from "sharp";

import { ladeWerkstatt, leseVorschlagsDateien, schreibeJsonSicher, standDatei } from "@/lib/werkstatt/ablage";
import { freigabeBildPfad, zuruecknehmen } from "@/lib/werkstatt/freigabe-ablage";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { pruefeName } from "@/lib/werkstatt/namen";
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

function leereWerte(): WerkstattWerte {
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

/** Alle Namen, mit denen eine eigene Figur nicht zusammenfallen darf: Spiel, Ramonas Vorschläge, andere eigene. */
function andereNamen(ablage: Ablage, ohne: string): Array<{ name: string }> {
  return [
    ...werkstattBestand(),
    ...leseVorschlagsDateien().geladen.map((g) => ({ name: g.datei.name })),
    ...Object.entries(ablage.figuren).filter(([id, f]) => id !== ohne && !f.geloeschtAm && f.name).map(([, f]) => ({ name: f.name })),
  ];
}

const namensTreffer = (ablage: Ablage, id: string, name: string) =>
  name ? pruefeName(name, andereNamen(ablage, id)) : { vergeben: [], verwandt: [] };

/** Was noch fehlt, bevor eine eigene Figur „fertig“ sein kann. */
function hindernisse(figur: Figur, namen: { vergeben: string[] }): string[] {
  const offen = [...(figur.name ? [] : ["Name"]), ...fehlendeAngaben(figur.werte)];
  return [
    ...(offen.length ? [`Noch offen: ${offen.join(", ")}`] : []),
    ...(namen.vergeben.length ? [`Name ist vergeben oder zu ähnlich: ${namen.vergeben.slice(0, 4).join(", ")}`] : []),
  ];
}

function eintragAus(ablage: Ablage, id: string, figur: Figur): WerkstattEintrag {
  const namen = namensTreffer(ablage, id, figur.name);
  const url = (anhang: string) => (figur.bild ? `/api/werkstatt/bild/${id}${anhang}.jpg?v=${figur.bild.stempel}` : null);
  return {
    id,
    eigen: { namen: { vergeben: namen.vergeben.slice(0, 4), verwandt: namen.verwandt.slice(0, 4) }, bildGrossUrl: url("-gross"), ausschnitt: figur.bild?.ausschnitt ?? null },
    name: figur.name,
    von: "Chris",
    wunsch: null,
    vorschlagWerte: {},
    nameRamona: null,
    nameGrund: null,
    bildUrl: url(""),
    bildKleinUrl: url("-klein"),
    originalText: "",
    bildPrompt: "",
    ort: null,
    beziehungen: [],
    persoenlichkeitGrund: [],
    vergleich: [],
    vergleichSchnitt: {},
    uebersetzt: [],
    unsicher: [],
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
  const eigene = Object.entries(ablage.figuren)
    .filter(([, f]) => !f.geloeschtAm)
    .sort(([, a], [, b]) => b.angelegtAm.localeCompare(a.angelegtAm))
    .map(([id, f]) => eintragAus(ablage, id, f));
  const vorschlaege = ladeWerkstatt();
  return { eintraege: [...eigene, ...vorschlaege.eintraege], abgelehnt: vorschlaege.abgelehnt };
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

/**
 * Nimmt JPG, PNG oder WebP an. Gespeichert werden das Original unverändert, das ganze Bild im Quadrat
 * (höchstens 1200, nichts wird abgeschnitten), die Spielgröße 400 und der Gesichtsausschnitt 160.
 */
export async function speichereBild(id: string, daten: Buffer): Promise<EigenErgebnis> {
  if (!lebend(lese(), id)) return { ok: false, status: 404, fehler: ["Figur nicht gefunden"] };
  const keinBild: EigenErgebnis = { ok: false, status: 400, fehler: ["Das ist kein lesbares Bild (JPG, PNG oder WebP)"] };
  if (daten.length === 0 || daten.length > BILD_HOECHSTENS_BYTES) return { ok: false, status: 400, fehler: ["Bild: höchstens 20 MB"] };
  let format: string;
  let quadrat: Buffer;
  try {
    const bild = sharp(daten, { limitInputPixels: 60_000_000 });
    const meta = await bild.metadata();
    format = meta.format ?? "";
    if (!["jpeg", "png", "webp"].includes(format) || !meta.width || !meta.height) return keinBild;
    const seite = Math.min(1200, Math.max(meta.width, meta.height));
    quadrat = await bild.rotate().resize(seite, seite, { fit: "contain", background: HINTERGRUND }).flatten({ background: HINTERGRUND }).jpeg({ quality: 90 }).toBuffer();
  } catch {
    return keinBild;
  }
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
