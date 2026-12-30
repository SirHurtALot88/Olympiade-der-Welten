import type { PrismaClient } from "@prisma/client";
import webpush from "web-push";
import { getVapidKeys, vapidSubject } from "./vapid";

export interface PushMessage {
  title: string;
  body: string;
  /** Adresse, die der Tipp auf die Meldung oeffnet (relativ, zum Beispiel /bestellungen/<id>). */
  url: string;
  /** Gleiches Etikett ersetzt eine fruehere Meldung, statt sie zu stapeln. */
  tag?: string;
  /** Grosses Bild in der Meldung (relativer Link, siehe bild.ts). */
  image?: string;
}

export interface PushResult {
  sent: number;
  removed: number;
  failed: number;
}

type Sender = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<unknown>;

/** Kanal einer Anmeldung: "lec" fuer LEC-Meldungen, "ranking" fuer das Game Ranking (eigene Anmeldung in dessen App). */
export type PushKanal = "lec" | "ranking";

/** Schickt eine Meldung an alle angemeldeten Handys des Kanals (Standard: LEC). Abgelaufene Anmeldungen (404/410) werden entfernt. */
export async function sendPushToAll(prisma: PrismaClient, message: PushMessage, send?: Sender, kanal: PushKanal = "lec"): Promise<PushResult> {
  const subs = await prisma.pushSubscription.findMany({ where: { kanal } });
  if (subs.length === 0) return { sent: 0, removed: 0, failed: 0 };
  let sender = send;
  if (!sender) {
    const keys = await getVapidKeys(prisma);
    webpush.setVapidDetails(vapidSubject(), keys.publicKey, keys.privateKey);
    sender = (sub, payload) => webpush.sendNotification(sub, payload, { TTL: 60 * 60 * 6, urgency: "high" });
  }
  const payload = JSON.stringify(message);
  let sent = 0;
  let removed = 0;
  let failed = 0;
  for (const s of subs) {
    try {
      await sender({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await prisma.pushSubscription.deleteMany({ where: { id: s.id } });
        removed++;
      } else {
        failed++;
      }
    }
  }
  return { sent, removed, failed };
}
