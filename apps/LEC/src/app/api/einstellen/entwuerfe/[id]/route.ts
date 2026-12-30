import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { aendereEntwurf, entwurfAnzeige, type Aenderung } from "@/lib/einstellen/entwuerfe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id: params.id }, omit: { foto: true } });
  if (!e) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ ok: true, entwurf: entwurfAnzeige(e) });
}

/** Entwurf ändern (nur mit Anmeldung). Danach muss neu geprüft werden. */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const b = (await req.json().catch(() => null)) as Aenderung | null;
  if (!b || typeof b !== "object") return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const r = await aendereEntwurf(prisma, params.id, b);
  if (!r.ok) return NextResponse.json({ error: "bad_request", message: r.meldung }, { status: 400 });
  const e = await prisma.einstellEntwurf.findUniqueOrThrow({ where: { id: params.id }, omit: { foto: true } });
  return NextResponse.json({ ok: true, entwurf: entwurfAnzeige(e) });
}
