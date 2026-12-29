import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Kleine Vorschaubilder (`?w=360`) für die Liste: 100 Handyfotos zu je 2–4 MB machten die Seite unbrauchbar langsam.
// Das Original bleibt unverändert (ohne `w`, Klick aufs Foto). Vorschau im Speicher zwischengelegt (Schlüssel Id + Änderungsstand).
const vorschauen = new Map<string, Buffer>();
const MAX_VORSCHAUEN = 400;

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const w = Math.min(1200, Math.max(0, Number(req.nextUrl.searchParams.get("w") ?? 0) || 0));
  const meta = await prisma.einstellEntwurf.findUnique({ where: { id: params.id }, select: { fotoMime: true, updatedAt: true } });
  if (!meta?.fotoMime) return new NextResponse("kein Foto", { status: 404 });
  const etag = `"${params.id}-${meta.updatedAt.getTime()}-${w}"`;
  const kopf = { "Cache-Control": "private, max-age=3600", ETag: etag };
  if (req.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers: kopf });
  const bekannt = w > 0 ? vorschauen.get(etag) : undefined;
  if (bekannt) return new NextResponse(new Uint8Array(bekannt), { headers: { ...kopf, "Content-Type": "image/jpeg" } });
  const e = await prisma.einstellEntwurf.findUnique({ where: { id: params.id }, select: { foto: true, fotoMime: true } });
  if (!e?.foto) return new NextResponse("kein Foto", { status: 404 });
  if (w > 0) {
    let klein: Buffer | undefined;
    {
      try {
        const sharp = (await import("sharp")).default;
        klein = await sharp(e.foto).rotate().resize({ width: w, withoutEnlargement: true }).jpeg({ quality: 72, mozjpeg: false }).toBuffer();
        if (vorschauen.size >= MAX_VORSCHAUEN) vorschauen.delete(vorschauen.keys().next().value as string);
        vorschauen.set(etag, klein);
      } catch {
        klein = undefined; // sharp nicht verfügbar oder Bild nicht lesbar: Original ausliefern
      }
    }
    if (klein) return new NextResponse(new Uint8Array(klein), { headers: { ...kopf, "Content-Type": "image/jpeg" } });
  }
  return new NextResponse(new Uint8Array(e.foto), { headers: { ...kopf, "Content-Type": e.fotoMime ?? "image/jpeg" } });
}
