import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  endpoint?: unknown;
  /** "ranking" fuer die Game-Ranking-App (Chris 06.12.2026), sonst LEC. */
  kanal?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
}

const isHttps = (s: unknown): s is string => typeof s === "string" && /^https:\/\//.test(s) && s.length < 1000;

/** Meldet dieses Handy (Browser) fuer Meldungen an. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Body | null;
  const p256dh = b?.keys?.p256dh;
  const auth = b?.keys?.auth;
  if (!isHttps(b?.endpoint) || typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 200 || auth.length > 100) {
    return NextResponse.json({ error: "ungueltige Anmeldung" }, { status: 400 });
  }
  const userAgent = (req.headers.get("user-agent") ?? "").slice(0, 200) || null;
  const kanal = b.kanal === "ranking" ? "ranking" : "lec";
  await prisma.pushSubscription.upsert({ where: { endpoint: b.endpoint }, create: { endpoint: b.endpoint, p256dh, auth, userAgent, kanal }, update: { p256dh, auth, userAgent, kanal } });
  return NextResponse.json({ ok: true, count: await prisma.pushSubscription.count() });
}

/** Meldet dieses Handy wieder ab. */
export async function DELETE(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Body | null;
  if (!isHttps(b?.endpoint)) return NextResponse.json({ error: "endpoint fehlt" }, { status: 400 });
  await prisma.pushSubscription.deleteMany({ where: { endpoint: b.endpoint } });
  return NextResponse.json({ ok: true, count: await prisma.pushSubscription.count() });
}
