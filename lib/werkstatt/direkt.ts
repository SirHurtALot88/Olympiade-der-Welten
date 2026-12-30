/**
 * FIGUR AUS DATEN (29.12., Chris: „ohne Checks … in der Werkstatt ablegt“). Liest das Format aus dem Werkstatt-Rezept,
 * prüft die Form und gibt an `legeDirektAb` weiter (Listen, Grenzen, Name). Ersetzt für neue Figuren PR und CI.
 * Benutzt von der Schnittstelle `/api/werkstatt/direkt` (Schlüssel) und vom Feld „Aus Text einfügen“ (Chris).
 */
import { BILD_HOECHSTENS_BYTES, legeDirektAb, liesBild, speichereDirektBild, type DirektErgebnis, type Mappe } from "@/lib/werkstatt/eigene";
import { istOptikEintrag } from "@/lib/werkstatt/optik";
import { istKampfart } from "@/lib/werkstatt/kampfart-feld";
import { startAusWunsch } from "@/lib/werkstatt/ablage";
import { werkstattBestand } from "@/lib/werkstatt/listen";
import { PERSOENLICHKEITS_WERTE } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { WERKSTATT_ATTRIBUTE, type WerkstattAusschnitt, type WerkstattVorschlagDatei, type WerkstattWerte } from "@/lib/werkstatt/typen";

/** Die Daten ohne Bild; das Bild (base64 in `bildBase64`) darf so groß sein wie beim Hochladen von Hand. */
export const DIREKT_HOECHSTENS_BYTES = 32 * 1024;
export const DIREKT_MIT_BILD_HOECHSTENS_BYTES = Math.ceil(BILD_HOECHSTENS_BYTES / 3) * 4 + DIREKT_HOECHSTENS_BYTES;

/** Jedes Feld hier steht auch in `docs/regeln/figur-vorlage.md` (Wächter `tests/figur-vorlage.test.ts`). */
export const WERTE_FELDER = ["race", "alignment", "gender", "height", "subclasses", "traitsPositive", "traitsNegative", "attributes", "kurztext", "kurzzeile", "persoenlichkeit", "start"] as const;
export const MAPPEN_FELDER = ["von", "wunsch", "bildPrompt", "originalText", "ort", "beziehungen", "persoenlichkeitGrund", "vergleich", "unsicher", "optik", "kampfart"] as const;
/** Felder aus dem Rezept, die hier niemand braucht. Alles andere ist ein Tippfehler und wird gemeldet. */
const EGAL = new Set(["format", "bild", "original", "belege", "stufen", "stufenVon", "uebersetzt", "abgeleitet", "berechnet", "bildDatei", "bildSpiel", "bildKlein", "bildBase64", "bildAusschnitt", "className", "nameRamona", "nameGrund", "status", "id", "name", "alter"]);
const STUFEN = new Set(["bund", "freund", "bekannter", "reibung", "rivale", "erzfeind"]);
const PROMPT_MINDESTENS = 80;

const objekt = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown, max: number): x is string => typeof x === "string" && x.length <= max;
const liste = (x: unknown, max: number, eintrag: (e: Record<string, unknown>) => boolean) =>
  Array.isArray(x) && x.length <= max && x.every((e) => objekt(e) && eintrag(e));

const MAPPEN_PRUEFUNG: Record<(typeof MAPPEN_FELDER)[number], (x: unknown) => boolean> = {
  von: (x) => text(x, 40),
  optik: istOptikEintrag,
  kampfart: istKampfart,
  wunsch: (x) => objekt(x),
  bildPrompt: (x) => text(x, 4000) && x.trim().length >= PROMPT_MINDESTENS,
  originalText: (x) => text(x, 8000),
  ort: (x) => objekt(x) && text(x.ort, 200) && text(x.grund, 400),
  beziehungen: (x) => liste(x, 10, (e) => text(e.name, 80) && STUFEN.has(e.stufe as string) && text(e.anlass, 300) && (e.zu === undefined || text(e.zu, 80))),
  persoenlichkeitGrund: (x) => liste(x, 9, (e) => (PERSOENLICHKEITS_WERTE as readonly string[]).includes(e.feld as string) && typeof e.wert === "number" && text(e.zitat ?? "", 300) && text(e.grund ?? "", 300)),
  vergleich: (x) => liste(x, 5, (e) => text(e.id, 80) && text(e.name, 80) && text(e.grund ?? "", 300)),
  unsicher: (x) => Array.isArray(x) && x.length <= 3 && x.every((s) => text(s, 400)),
};

export async function legeAusDatenAb(daten: unknown): Promise<DirektErgebnis & { bild?: "gespeichert" | "unveraendert" | "behalten" }> {
  const nein = (...fehler: string[]): DirektErgebnis => ({ ok: false, status: 400, fehler });
  if (!objekt(daten)) return nein("Erwartet wird ein JSON-Objekt mit den Feldern aus dem Werkstatt-Rezept.");
  const unbekannt = Object.keys(daten).filter((k) => !EGAL.has(k) && !(WERTE_FELDER as readonly string[]).includes(k) && !(MAPPEN_FELDER as readonly string[]).includes(k));
  if (unbekannt.length) return nein(`Unbekannte Felder: ${unbekannt.join(", ")}`);
  if (daten.status !== undefined && daten.status !== "zur_pruefung") return nein("status: hier geht nur „zur_pruefung“. Prüfen und freischalten macht Chris.");
  if (daten.id !== undefined && typeof daten.id !== "string") return nein("id muss Text sein");

  let name: string | undefined;
  if (daten.name !== undefined) {
    if (typeof daten.name !== "string") return nein("name muss Text sein");
    name = daten.name.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
    if (!name || name.length > 60) return nein("Name: 1 bis 60 Zeichen");
  }

  const werte: Record<string, unknown> = {};
  for (const k of WERTE_FELDER) if (daten[k] !== undefined) werte[k] = daten[k];
  for (const k of ["race", "alignment", "gender", "kurztext", "kurzzeile"]) if (werte[k] !== undefined && typeof werte[k] !== "string") return nein(`${k} muss Text sein`);
  for (const k of ["subclasses", "traitsPositive", "traitsNegative"]) {
    if (werte[k] !== undefined && !(Array.isArray(werte[k]) && (werte[k] as unknown[]).every((x) => typeof x === "string"))) return nein(`${k} muss eine Liste von Texten sein`);
  }
  for (const k of ["attributes", "persoenlichkeit", "start"]) if (werte[k] !== undefined && !objekt(werte[k])) return nein(`${k} muss ein Objekt sein`);
  if (objekt(werte.attributes)) {
    const fremd = Object.keys(werte.attributes).filter((a) => !(WERKSTATT_ATTRIBUTE as readonly string[]).includes(a));
    if (fremd.length) return nein(`Unbekannte Werte: ${fremd.join(", ")}`);
  }

  const mappe: Record<string, unknown> = {};
  for (const k of MAPPEN_FELDER) {
    if (daten[k] === undefined) continue;
    if (!MAPPEN_PRUEFUNG[k](daten[k])) return nein(k === "bildPrompt" ? `bildPrompt: ${PROMPT_MINDESTENS} bis 4000 Zeichen` : `${k} hat nicht die Form aus dem Werkstatt-Rezept`);
    mappe[k] = daten[k];
  }
  const fremdeVergleiche = ((mappe.vergleich ?? []) as Array<{ id: string }>).filter((v) => !werkstattBestand().some((p) => p.id === v.id));
  if (fremdeVergleiche.length) return nein(`vergleich: ${fremdeVergleiche.map((v) => v.id).join(", ")} gibt es nicht`);

  // Wunsch zum Start (auch „alter“ allein) belegt die Start-Felder vor.
  const start = werte.start ?? startAusWunsch((daten.wunsch ?? (daten.alter === undefined ? undefined : { alter: daten.alter })) as WerkstattVorschlagDatei["wunsch"]);
  if (start) werte.start = start;

  // Das Bild wird geprüft, bevor irgendetwas gespeichert wird.
  let bild: Buffer | null = null;
  let ausschnitt: WerkstattAusschnitt | null = null;
  if (daten.bildBase64 !== undefined) {
    if (typeof daten.bildBase64 !== "string") return nein("bildBase64 muss Text sein");
    bild = Buffer.from(daten.bildBase64, "base64");
    if (!(await liesBild(bild))) return nein("Das Bild ist kein lesbares JPG, PNG oder WebP bis 20 MB");
    if (daten.bildAusschnitt !== undefined) {
      const a = daten.bildAusschnitt as Partial<WerkstattAusschnitt>;
      const anteil = (n: unknown): n is number => typeof n === "number" && n >= 0 && n <= 1;
      if (!objekt(daten.bildAusschnitt) || !anteil(a.x) || !anteil(a.y) || !anteil(a.kante) || a.kante < 0.05) return nein("bildAusschnitt: x, y, kante als Anteile von 0 bis 1");
      ausschnitt = { x: a.x, y: a.y, kante: a.kante };
    }
  }

  const ergebnis = legeDirektAb({ id: daten.id as string | undefined, name, werte: werte as Partial<WerkstattWerte>, mappe: mappe as Mappe });
  if (!ergebnis.ok || !bild) return ergebnis;
  return { ...ergebnis, bild: await speichereDirektBild(ergebnis.id, bild, ausschnitt) };
}

/** Für das Textfeld: JSON, auch mit den ```-Zeilen drumherum, die beim Kopieren aus dem Chat mitkommen. */
export function datenAusText(roh: string): unknown {
  return JSON.parse(roh.trim().replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/, ""));
}
