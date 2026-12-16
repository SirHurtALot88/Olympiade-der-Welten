import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

const KEY = "agentToken";

export { AGENT_TOKEN_PREFIX, agentTokenAusKopf, agentZugangErlaubt } from "./zugang";
import { AGENT_TOKEN_PREFIX } from "./zugang";

/** Gespeichert wird nur der SHA-256-Hash (AppSetting "agentToken"); der Klartext wird genau einmal beim Erzeugen gezeigt. */
interface Gespeichert {
  hash: string;
  createdAt: string;
  lastUsedAt?: string;
}

const sha256 = (s: string): Buffer => createHash("sha256").update(s, "utf8").digest();

async function lies(prisma: PrismaClient): Promise<Gespeichert | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as Partial<Gespeichert>;
    if (typeof v.hash !== "string" || !/^[0-9a-f]{64}$/.test(v.hash)) return null;
    return {
      hash: v.hash,
      createdAt: typeof v.createdAt === "string" ? v.createdAt : "",
      lastUsedAt: typeof v.lastUsedAt === "string" ? v.lastUsedAt : undefined,
    };
  } catch {
    return null;
  }
}

/** Neues Token (32 Byte, base64url, mit Kennung); ersetzt ein vorhandenes. Der Klartext wird nirgends sonst abgelegt. */
export async function erzeugeAgentToken(prisma: PrismaClient, now: Date = new Date()): Promise<{ token: string; createdAt: string }> {
  const token = AGENT_TOKEN_PREFIX + randomBytes(32).toString("base64url");
  const value = JSON.stringify({ hash: sha256(token).toString("hex"), createdAt: now.toISOString() } satisfies Gespeichert);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return { token, createdAt: now.toISOString() };
}

export async function widerrufeAgentToken(prisma: PrismaClient): Promise<void> {
  await prisma.appSetting.deleteMany({ where: { key: KEY } });
}

export async function agentTokenStatus(prisma: PrismaClient): Promise<{ vorhanden: boolean; seit: string | null; zuletztGenutzt: string | null }> {
  const g = await lies(prisma);
  return { vorhanden: !!g, seit: g?.createdAt || null, zuletztGenutzt: g?.lastUsedAt || null };
}

/** Zeitkonstanter Vergleich über SHA-256-Hashes; ohne gespeichertes Token oder ohne Eingabe immer false. */
export async function pruefeAgentToken(prisma: PrismaClient, eingabe: string | null | undefined): Promise<boolean> {
  if (!eingabe || !eingabe.startsWith(AGENT_TOKEN_PREFIX)) return false;
  const g = await lies(prisma);
  if (!g) return false;
  return timingSafeEqual(sha256(eingabe), Buffer.from(g.hash, "hex"));
}

/** Zeitpunkt der letzten Nutzung höchstens einmal je Stunde schreiben (nur zur Anzeige, nie wichtig). */
export async function merkeAgentNutzung(prisma: PrismaClient, now: Date = new Date()): Promise<void> {
  const g = await lies(prisma);
  if (!g) return;
  if (g.lastUsedAt && now.getTime() - new Date(g.lastUsedAt).getTime() < 3_600_000) return;
  const value = JSON.stringify({ ...g, lastUsedAt: now.toISOString() } satisfies Gespeichert);
  await prisma.appSetting.update({ where: { key: KEY }, data: { value } });
}
