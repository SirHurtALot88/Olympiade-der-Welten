import type { PrismaClient } from "@prisma/client";
import webpush from "web-push";

const KEY = "vapid";

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

/**
 * VAPID-Schluessel fuer Web-Push. Sie entstehen beim ersten Gebrauch und liegen in der Datenbank (AppSetting), damit in der
 * Server-Konfiguration nichts eingetragen werden muss. Der oeffentliche Teil geht an den Browser, der private bleibt auf dem Server.
 */
export async function getVapidKeys(prisma: PrismaClient): Promise<VapidKeys> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (row) {
    try {
      const v = JSON.parse(row.value) as Partial<VapidKeys>;
      if (v.publicKey && v.privateKey) return { publicKey: v.publicKey, privateKey: v.privateKey };
    } catch {
      // beschaedigt: neu erzeugen
    }
  }
  const keys = webpush.generateVAPIDKeys();
  const value = JSON.stringify({ publicKey: keys.publicKey, privateKey: keys.privateKey });
  // Zwei gleichzeitige Erstaufrufe: der erste Eintrag gewinnt.
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: {} });
  const saved = await prisma.appSetting.findUniqueOrThrow({ where: { key: KEY } });
  const v = JSON.parse(saved.value) as VapidKeys;
  return { publicKey: v.publicKey, privateKey: v.privateKey };
}

/** Absender der Meldungen: die Adresse der Seite (kein persoenlicher Kontakt). */
export function vapidSubject(): string {
  const url = process.env.LEC_PUBLIC_URL?.trim();
  return url && /^https:\/\//.test(url) ? url : "https://leccards.duckdns.org";
}
