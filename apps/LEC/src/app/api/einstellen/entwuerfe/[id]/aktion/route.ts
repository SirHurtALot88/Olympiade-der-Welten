import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
<<<<<<< HEAD
import { pruefeEntwurf, sendeEntwurf, verwirfEntwurf, waehleVersion } from "@/lib/einstellen/entwuerfe";
=======
import { pruefeEntwurf, sendeEntwurf, verwirfEntwurf } from "@/lib/einstellen/entwuerfe";
>>>>>>> b8ba10b867b0978fcc9034df5f64d9d8e9cb9181

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
<<<<<<< HEAD
 * `{ aktion: "pruefen" | "senden" | "verwerfen" | "version" (+ idProduct, seltenheit), trotzdemNeu? }`. Nur mit Chris' Anmeldung (der Agent-Zugang darf hier nie durch).
 * „pruefen“ ruft eBays Prüfaufruf (legt nichts an), „senden“ stellt wirklich ein und geht nur auf einen geprüften, seither unveränderten Entwurf.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const b = (await req.json().catch(() => null)) as { aktion?: unknown; trotzdemNeu?: unknown; idProduct?: unknown; seltenheit?: unknown } | null;
  if (b?.aktion === "version") {
    if (typeof b.idProduct !== "number" || !Number.isInteger(b.idProduct)) return NextResponse.json({ error: "bad_request", message: "idProduct fehlt." }, { status: 400 });
    const r = await waehleVersion(prisma, params.id, b.idProduct, typeof b.seltenheit === "string" ? b.seltenheit : null);
    return NextResponse.json(r.ok ? { ok: true } : { ok: false, meldung: r.meldung }, { status: r.ok ? 200 : 422 });
  }
=======
 * `{ aktion: "pruefen" | "senden" | "verwerfen", trotzdemNeu? }`. Nur mit Chris' Anmeldung (der Agent-Zugang darf hier nie durch).
 * „pruefen“ ruft eBays Prüfaufruf (legt nichts an), „senden“ stellt wirklich ein und geht nur auf einen geprüften, seither unveränderten Entwurf.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const b = (await req.json().catch(() => null)) as { aktion?: unknown; trotzdemNeu?: unknown } | null;
>>>>>>> b8ba10b867b0978fcc9034df5f64d9d8e9cb9181
  if (b?.aktion === "pruefen") {
    const r = await pruefeEntwurf(prisma, params.id);
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  }
  if (b?.aktion === "senden") {
    const r = await sendeEntwurf(prisma, params.id, b.trotzdemNeu === true);
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  }
  if (b?.aktion === "verwerfen") {
    const ok = await verwirfEntwurf(prisma, params.id);
    return NextResponse.json({ ok }, { status: ok ? 200 : 422 });
  }
  return NextResponse.json({ error: "bad_request", message: 'aktion muss "pruefen", "senden" oder "verwerfen" sein.' }, { status: 400 });
}
