import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id: params.id }, select: { foto: true, fotoMime: true } });
  if (!e?.foto) return new NextResponse("kein Foto", { status: 404 });
  return new NextResponse(new Uint8Array(e.foto), { headers: { "Content-Type": e.fotoMime ?? "image/jpeg", "Cache-Control": "private, max-age=300" } });
}
