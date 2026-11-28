import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { sendPushToAll } from "@/lib/push/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Schickt eine Testmeldung an alle angemeldeten Handys. */
export async function POST() {
  const r = await sendPushToAll(prisma, { title: "LEC: Testmeldung", body: "So sieht eine Meldung zu einer neuen Bestellung aus.", url: "/bestellungen", tag: "lec-test" });
  return NextResponse.json({ ok: true, ...r });
}
