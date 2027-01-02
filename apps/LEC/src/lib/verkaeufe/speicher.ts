import type { PrismaClient } from "@prisma/client";
import { EINGABE_FELDER, MONAT_RE, eingabeGueltig, neueZeile, rechne, type EingabeFeld, type VerkaufTabelle } from "./tabelle";

/** Die ganze Tabelle liegt als ein Eintrag in der Datenbank (ca. 80 Zeilen); jede Änderung bleibt zusätzlich im Änderungsprotokoll. Nichts wird gelöscht. */
const KEY = "ebayVerkaeufe";
const LOG_PREFIX = "ebayVerkaeufeLog:";

function istTabelle(v: unknown): v is VerkaufTabelle {
  const t = v as VerkaufTabelle | null;
  return !!t && Array.isArray(t.zeilen) && t.zeilen.length > 0 && typeof t.bereiche === "object" && t.bereiche !== null;
}

export async function ladeVerkaufTabelle(prisma: PrismaClient): Promise<VerkaufTabelle | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return null;
  try {
    const v: unknown = JSON.parse(row.value);
    return istTabelle(v) ? v : null;
  } catch {
    return null;
  }
}

async function schreibe(prisma: PrismaClient, t: VerkaufTabelle, log: Record<string, unknown>): Promise<void> {
  const value = JSON.stringify(t);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  const at = new Date().toISOString();
  const key = `${LOG_PREFIX}${at}:${Math.random().toString(36).slice(2, 6)}`;
  await prisma.appSetting.create({ data: { key, value: JSON.stringify({ at, ...log }) } }).catch(() => undefined);
}

/** Einmalige Übernahme aus der Excel. Bestehende Tabelle wird nie überschrieben. */
export async function uebernimmVerkaufTabelle(prisma: PrismaClient, t: VerkaufTabelle, von: string): Promise<boolean> {
  if (await ladeVerkaufTabelle(prisma)) return false;
  await schreibe(prisma, t, { art: "uebernahme", von, zeilen: t.zeilen.length });
  return true;
}

export type ZellenErgebnis = { ok: true; tabelle: VerkaufTabelle } | { ok: false; fehler: string };

/** Schreibzugriffe laufen nacheinander: setzeZelle liest die ganze Tabelle und schreibt sie zurück, zwei gleichzeitige Eingaben (Formular, Agent) würden sonst eine verlieren. */
let schreibKette: Promise<unknown> = Promise.resolve();

/** Eine Zelle setzen (auch einen neuen Monat anlegen). `wert` leer = Zelle leeren. */
export function setzeZelle(prisma: PrismaClient, monat: string, feld: string, wert: string | null, von: string): Promise<ZellenErgebnis> {
  const lauf = schreibKette.then(() => setzeZelleEinzeln(prisma, monat, feld, wert, von));
  schreibKette = lauf.catch(() => undefined);
  return lauf;
}

async function setzeZelleEinzeln(prisma: PrismaClient, monat: string, feld: string, wert: string | null, von: string): Promise<ZellenErgebnis> {
  if (!MONAT_RE.test(monat)) return { ok: false, fehler: "Monat als JJJJ-MM angeben." };
  if (!(EINGABE_FELDER as readonly string[]).includes(feld)) return { ok: false, fehler: "Dieses Feld ist berechnet und nicht änderbar." };
  if (!eingabeGueltig(wert)) return { ok: false, fehler: "Bitte eine Zahl oder eine einfache Rechnung wie =10+20 eingeben." };
  const t = await ladeVerkaufTabelle(prisma);
  if (!t) return { ok: false, fehler: "Die Tabelle ist noch nicht aus der Excel übernommen." };
  const f = feld as EingabeFeld;
  const sauber = wert === null || !wert.trim() || wert.trim() === "=" ? null : wert.trim();
  let i = t.zeilen.findIndex((z) => z.monat === monat);
  if (i < 0) {
    const letzter = t.zeilen[t.zeilen.length - 1];
    if (monat < letzter.monat) return { ok: false, fehler: "Nur neuere Monate als der letzte können angelegt werden." };
    // fehlende Zwischenmonate mitanlegen, damit die Vormonat-Rechnung stimmt
    let m = letzter.monat;
    while (m < monat) {
      const [y, mo] = m.split("-").map(Number);
      m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
      t.zeilen.push(neueZeile(m, t.zeilen[t.zeilen.length - 1]));
    }
    i = t.zeilen.length - 1;
  }
  const alt = t.zeilen[i][f];
  t.zeilen[i][f] = sauber;
  await schreibe(prisma, t, { art: "zelle", monat, feld: f, alt, neu: sauber, von });
  return { ok: true, tabelle: t };
}

/** Einkauf Cardmarket (Spalte Q) des Monats; null ohne Tabelle oder ohne Wert. */
export async function verkaufTabelleEinkauf(prisma: PrismaClient, monat: string): Promise<{ vorhanden: boolean; q: number | null }> {
  const t = await ladeVerkaufTabelle(prisma);
  if (!t) return { vorhanden: false, q: null };
  return { vorhanden: true, q: rechne(t.zeilen.find((z) => z.monat === monat)?.q) };
}

