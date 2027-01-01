import type { PrismaClient } from "@prisma/client";
import { getWebhookState, publicBaseUrl, registerBillbeeWebhook } from "./webhook";

const VERSUCH_KEY = "billbee.webhook.versuch";
const PAUSE_MS = 60 * 60_000;

/**
 * Meldet den Billbee-Webhook („neue Bestellung“) von selbst an (Chris 01.01.2027: nichts von Hand). Läuft aus einer angemeldeten Anfrage, weil nur da
 * die öffentliche Adresse bekannt ist (LEC_PUBLIC_URL oder https-Header des Proxys). Höchstens ein Versuch je Stunde; fremde Webhooks bleiben unberührt
 * (entfernt werden nur Einträge mit unserer Adresse-Vorsilbe). Der Empfänger vertraut der Meldung nicht: er löst nur einen frischen Abruf aus.
 */
export async function webhookAutoAnmelden(prisma: PrismaClient, headers: { get(name: string): string | null }, now: Date = new Date()): Promise<"angemeldet" | "schon da" | "pause" | "keine Adresse" | "fehler"> {
  const state = await getWebhookState(prisma);
  if (state?.registeredAt) return "schon da";
  const last = await prisma.appSetting.findUnique({ where: { key: VERSUCH_KEY } });
  const letzter = last ? new Date(last.value.split("|")[0]).getTime() : NaN;
  if (!Number.isNaN(letzter) && now.getTime() - letzter < PAUSE_MS) return "pause";
  const base = publicBaseUrl(headers);
  if (!base) return "keine Adresse";
  const mark = async (text: string) => {
    const value = `${now.toISOString()}|${text}`;
    await prisma.appSetting.upsert({ where: { key: VERSUCH_KEY }, create: { key: VERSUCH_KEY, value }, update: { value } });
  };
  await mark("läuft");
  try {
    await registerBillbeeWebhook(prisma, base);
    await mark("angemeldet");
    return "angemeldet";
  } catch (e) {
    await mark(`Fehler: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300));
    return "fehler";
  }
}
