/**
 * Schluessel je PC. Der PC meldet sich einmal mit dem Website-Passwort an und bekommt einen zufaelligen Schluessel;
 * gespeichert wird nur sein SHA-256, in `pc-geraete.json` neben der Datenbank (nicht in ihr: der Spielstand-Spiegel darf
 * keine Zugaenge verbreiten, wie bei `pruefer-tokens.ts`). Nach 90 Tagen ohne Nutzung verfaellt er.
 */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { getAuthUserConfig, type AuthUsername } from "@/lib/auth/config";

export const PC_SCHLUESSEL_PRAEFIX = "olypc_";
const VERFAELLT_NACH_MS = 90 * 24 * 60 * 60 * 1000;

type Geraet = { id: string; benutzer: AuthUsername; geraet: string; hash: string; erstelltAm: string; zuletztAm: string; gesperrtAm: string | null };

function datei(env: NodeJS.ProcessEnv = process.env): string {
  const ordner = env.OLY_APP_SQLITE_PATH ? path.dirname(env.OLY_APP_SQLITE_PATH) : path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "persistence");
  return path.join(ordner, "pc-geraete.json");
}

function lies(): Geraet[] {
  try {
    const roh = JSON.parse(fs.readFileSync(datei(), "utf8")) as { geraete?: Geraet[] };
    return Array.isArray(roh.geraete) ? roh.geraete : [];
  } catch {
    return [];
  }
}

function schreibe(geraete: Geraet[]) {
  const ziel = datei();
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  fs.writeFileSync(`${ziel}.${process.pid}.tmp`, JSON.stringify({ geraete }, null, 2), { mode: 0o600 });
  fs.renameSync(`${ziel}.${process.pid}.tmp`, ziel);
}

const hashHex = (wert: string) => createHash("sha256").update(wert, "utf8").digest("hex");

export function erzeugeGeraeteSchluessel(benutzer: AuthUsername, geraet: string): string {
  const klartext = PC_SCHLUESSEL_PRAEFIX + randomBytes(32).toString("base64url");
  const jetzt = new Date().toISOString();
  // Ein PC, ein Schluessel: eine neue Anmeldung desselben Geraets ersetzt die alte.
  const uebrige = lies().filter((g) => !(g.benutzer === benutzer && g.geraet === geraet));
  schreibe([...uebrige, { id: randomUUID(), benutzer, geraet, hash: hashHex(klartext), erstelltAm: jetzt, zuletztAm: jetzt, gesperrtAm: null }]);
  return klartext;
}

/** Wem gehoert der Schluessel aus `Authorization: Bearer …`? `null` bei unbekannt, gesperrt oder verfallen. */
export function pruefeGeraeteSchluessel(authorization: string | null, jetzt = Date.now()): { benutzer: AuthUsername; geraet: string } | null {
  const klartext = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!klartext.startsWith(PC_SCHLUESSEL_PRAEFIX)) return null;
  const alle = lies();
  const gesucht = Buffer.from(hashHex(klartext), "hex");
  let treffer: Geraet | null = null;
  for (const g of alle) {
    const bekannt = Buffer.from(g.hash, "hex");
    if (bekannt.length === gesucht.length && timingSafeEqual(bekannt, gesucht)) treffer = g;
  }
  if (!treffer || treffer.gesperrtAm || !getAuthUserConfig(treffer.benutzer) || jetzt - Date.parse(treffer.zuletztAm) > VERFAELLT_NACH_MS) return null;
  // Nutzung hoechstens einmal am Tag vermerken: der PC meldet sich alle paar Sekunden.
  if (jetzt - Date.parse(treffer.zuletztAm) > 24 * 60 * 60 * 1000) {
    const id = treffer.id;
    schreibe(alle.map((g) => (g.id === id ? { ...g, zuletztAm: new Date(jetzt).toISOString() } : g)));
  }
  return { benutzer: treffer.benutzer, geraet: treffer.geraet };
}

export function sperreGeraeteVon(benutzer: AuthUsername): number {
  const alle = lies();
  const jetzt = new Date().toISOString();
  const offen = alle.filter((g) => g.benutzer === benutzer && !g.gesperrtAm);
  if (offen.length) schreibe(alle.map((g) => (g.benutzer === benutzer && !g.gesperrtAm ? { ...g, gesperrtAm: jetzt } : g)));
  return offen.length;
}
