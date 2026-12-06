import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

const KEY = "widgetKey";

/** Gespeichert wird nur der SHA-256-Hash des Schlüssels (AppSetting "widgetKey"); der Klartext wird genau einmal beim Erzeugen gezeigt. */
interface Gespeichert {
  hash: string;
  createdAt: string;
}

const sha256 = (s: string): Buffer => createHash("sha256").update(s, "utf8").digest();

async function lies(prisma: PrismaClient): Promise<Gespeichert | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as Partial<Gespeichert>;
    return typeof v.hash === "string" && /^[0-9a-f]{64}$/.test(v.hash) ? { hash: v.hash, createdAt: typeof v.createdAt === "string" ? v.createdAt : "" } : null;
  } catch {
    return null;
  }
}

/** Neuer Schlüssel (32 Byte, base64url); ersetzt einen vorhandenen. Gibt den Klartext zurück -- er wird nirgends sonst abgelegt. */
export async function erzeugeWidgetSchluessel(prisma: PrismaClient, now: Date = new Date()): Promise<{ schluessel: string; createdAt: string }> {
  const schluessel = randomBytes(32).toString("base64url");
  const value = JSON.stringify({ hash: sha256(schluessel).toString("hex"), createdAt: now.toISOString() } satisfies Gespeichert);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return { schluessel, createdAt: now.toISOString() };
}

export async function widerrufeWidgetSchluessel(prisma: PrismaClient): Promise<void> {
  await prisma.appSetting.deleteMany({ where: { key: KEY } });
}

export async function widgetSchluesselStatus(prisma: PrismaClient): Promise<{ vorhanden: boolean; seit: string | null }> {
  const g = await lies(prisma);
  return { vorhanden: !!g, seit: g?.createdAt || null };
}

/** Zeitkonstanter Vergleich über SHA-256-Hashes; ohne gespeicherten Schlüssel oder ohne Eingabe immer false. */
export async function pruefeWidgetSchluessel(prisma: PrismaClient, eingabe: string | null | undefined): Promise<boolean> {
  if (!eingabe) return false;
  const g = await lies(prisma);
  if (!g) return false;
  return timingSafeEqual(sha256(eingabe), Buffer.from(g.hash, "hex"));
}

/** Schlüssel aus `?k=` oder `Authorization: Bearer`. */
export function schluesselAusAnfrage(req: Request): string | null {
  const auth = req.headers.get("authorization");
  const m = auth?.match(/^Bearer\s+(.+)$/i);
  if (m) return m[1].trim();
  return new URL(req.url).searchParams.get("k");
}
