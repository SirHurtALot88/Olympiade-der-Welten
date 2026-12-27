/**
 * Ramonas Figuren, die schon im Spiel sind (27.12.): ihre Persönlichkeit für neue Spiele, ihre Prüfvorschläge und die
 * vollen Originaltexte. Die Originale sind PRIVAT: sie liegen nur auf dem Server neben `bestand.json`, nie im Repo. NUR SERVER.
 */
import fs from "node:fs";
import path from "node:path";

import quelle from "@/data/werkstatt/ramona-bestand.json";
import type { Player } from "@/lib/data/olyDataTypes";
import type { PersoenlichkeitsWert } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { schreibeJsonSicher, standDatei } from "@/lib/werkstatt/stand-datei";
import type { WerkstattPruefVorschlag } from "@/lib/werkstatt/typen";

export type RamonaEintrag = {
  name: string;
  nameRamona?: string;
  persoenlichkeit?: Partial<Record<PersoenlichkeitsWert, number>>;
  pruefen?: WerkstattPruefVorschlag[];
  /** Achsen, deren Charakter durch Ramonas Text deutlich kippt; `vorschlag` steht schon in `persoenlichkeit`. */
  charakter?: WerkstattPruefVorschlag[];
};

const SPIELER = (quelle as unknown as { spieler: Record<string, RamonaEintrag> }).spieler;
export const ORIGINAL_HOECHSTENS_ZEICHEN = 20_000;

export const ramonaEintrag = (id: string): RamonaEintrag | undefined => (Object.hasOwn(SPIELER, id) ? SPIELER[id] : undefined);

/** Ohne Ramonas Werte oder mit eigener Festlegung dieselbe Referenz. */
export function mitRamonaPersoenlichkeit(p: Player): Player {
  const persoenlichkeit = ramonaEintrag(p.id)?.persoenlichkeit;
  if (!persoenlichkeit || Object.keys(p.persoenlichkeit ?? {}).length) return p;
  return { ...p, persoenlichkeit: { ...persoenlichkeit } };
}

const datei = () => path.join(path.dirname(standDatei()), "ramona-originale.json");

let gemerkt: { pfad: string; texte: Record<string, string> } | null = null;
function originale(): Record<string, string> {
  const pfad = datei();
  if (gemerkt?.pfad === pfad) return gemerkt.texte;
  try {
    gemerkt = { pfad, texte: (JSON.parse(fs.readFileSync(pfad, "utf8")) as { spieler: Record<string, string> }).spieler };
    return gemerkt.texte;
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw fehler;
  }
}

export const ramonaOriginal = (id: string): string => (Object.hasOwn(originale(), id) ? originale()[id]! : "");
export const hatRamonaOriginale = (): boolean => fs.existsSync(datei());

export type OriginaleErgebnis = { ok: true; anzahl: number } | { ok: false; fehler: string[] };

/** Nimmt `{spieler: {<id>: text}}`; bei einem Fehler wird nichts geschrieben. */
export function speichereRamonaOriginale(json: unknown): OriginaleErgebnis {
  const istObjekt = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x);
  const spieler = istObjekt(json) ? json.spieler : undefined;
  if (!istObjekt(spieler) || !Object.keys(spieler).length) return { ok: false, fehler: ["Erwartet wird {\"spieler\": {Kennung: Text}}"] };
  const fehler: string[] = [];
  for (const [id, text] of Object.entries(spieler)) {
    if (!ramonaEintrag(id)) fehler.push(`Unbekannte Kennung: ${id.slice(0, 60)}`);
    else if (typeof text !== "string") fehler.push(`Kein Text: ${id}`);
    else if (text.length > ORIGINAL_HOECHSTENS_ZEICHEN) fehler.push(`Text zu lang: ${id}`);
  }
  if (fehler.length) return { ok: false, fehler: fehler.slice(0, 5) };
  schreibeJsonSicher(datei(), { spieler });
  gemerkt = null;
  return { ok: true, anzahl: Object.keys(spieler).length };
}
