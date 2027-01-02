import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { sendPushToAll } from "@/lib/push/send";
import { anzeigenText, ladeAnzeigenLage } from "@/lib/ads/anzeigenMeldung";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Schickt eine Testmeldung an alle angemeldeten Handys. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { anzeigen?: unknown } | null;
  // { anzeigen: true }: Test mit der echten Anzeigen-Zeile der letzten 24 Stunden (Chris 02.01.2027), so wie sie im Tagesbericht stünde.
  if (b?.anzeigen === true) {
    const now = new Date();
    const text = anzeigenText(await ladeAnzeigenLage(prisma, new Date(now.getTime() - 86_400_000), now)) ?? "Anzeigen: heute keine Änderung, Einblendungen unauffällig.";
    const r = await sendPushToAll(prisma, { title: "LEC heute (Test)", body: text, url: "/anzeigen/wochen", tag: "lec-test" });
    return NextResponse.json({ ok: true, text, ...r });
  }
  const r = await sendPushToAll(prisma, { title: "LEC: Testmeldung", body: "So sieht eine Meldung zu einer neuen Bestellung aus.", url: "/bestellungen", tag: "lec-test" });
  return NextResponse.json({ ok: true, ...r });
}
