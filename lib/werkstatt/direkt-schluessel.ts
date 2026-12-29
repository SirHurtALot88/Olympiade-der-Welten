/**
 * Schlüssel nur für die Schnittstelle `/api/werkstatt/direkt`. Chris erzeugt ihn in der Werkstatt, der Klartext
 * erscheint genau einmal; gespeichert wird nur der SHA-256-Hash in `<Volume>/werkstatt/schluessel.json`.
 * Ohne Datei ist die Schnittstelle aus. Er öffnet sonst nichts.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { schreibeJsonSicher, standDatei } from "@/lib/werkstatt/ablage";

export const DIREKT_KOPFZEILE = "x-werkstatt-schluessel";
const datei = () => path.join(path.dirname(standDatei()), "schluessel.json");
const hash = (s: string) => createHash("sha256").update(s, "utf8").digest();

type Ablage = { hash: string; erstelltAm: string };
function lese(): Ablage | null {
  try {
    const a = JSON.parse(fs.readFileSync(datei(), "utf8")) as Ablage;
    return typeof a?.hash === "string" ? a : null;
  } catch {
    return null;
  }
}

export const schluesselStand = () => ({ aktiv: Boolean(lese()), erstelltAm: lese()?.erstelltAm ?? null });

/** Neuer Schlüssel; ein alter gilt ab sofort nicht mehr. */
export function erzeugeSchluessel(): string {
  const klartext = `olywerk_${randomBytes(32).toString("base64url")}`;
  schreibeJsonSicher(datei(), { hash: hash(klartext).toString("hex"), erstelltAm: new Date().toISOString() });
  return klartext;
}

export function loescheSchluessel() {
  fs.rmSync(datei(), { force: true });
}

export function schluesselGueltig(vorgelegt: string | null): boolean {
  const a = lese();
  if (!a || !vorgelegt) return false;
  const bekannt = Buffer.from(a.hash, "hex");
  const neu = hash(vorgelegt.trim());
  return bekannt.length === neu.length && timingSafeEqual(bekannt, neu);
}
