import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { BELEG_DATEI_ARTEN, pruefeBelegDatei } from "@/lib/tax/belegDatei";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Multipart: voucherId, file (PDF, PNG, JPEG, WebP, bis 10 MB). Hängt die Rechnung an einen Beleg. Nur mit Anmeldung. */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const voucherId = form?.get("voucherId");
  const file = form?.get("file");
  if (typeof voucherId !== "string" || !(file instanceof File)) return NextResponse.json({ error: "Beleg und Datei fehlen." }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const fehler = pruefeBelegDatei(file.type, bytes);
  if (fehler) return NextResponse.json({ error: fehler }, { status: 400 });
  const voucher = await prisma.taxVoucher.findUnique({ where: { id: voucherId }, select: { id: true } });
  if (!voucher) return NextResponse.json({ error: "Beleg nicht gefunden." }, { status: 404 });
  const name = (file.name || `rechnung.${BELEG_DATEI_ARTEN[file.type]}`).replace(/[^\w.\- ()äöüÄÖÜß]/g, "_").slice(0, 120);
  const row = await prisma.taxVoucherFile.create({ data: { voucherId, name, mime: file.type, size: bytes.length, data: Buffer.from(bytes) }, select: { id: true } });
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true, id: row.id });
}

/** ?id=… liefert die Datei (nur mit Anmeldung, nie zwischengespeichert, nie ausführbar). */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id fehlt" }, { status: 400 });
  const f = await prisma.taxVoucherFile.findUnique({ where: { id } });
  if (!f) return NextResponse.json({ error: "nicht gefunden" }, { status: 404 });
  return new NextResponse(new Uint8Array(f.data), {
    headers: {
      "content-type": f.mime,
      "content-disposition": `inline; filename="${encodeURIComponent(f.name)}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
    },
  });
}

/** ?id=… löscht die Datei (der Beleg bleibt). */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id fehlt" }, { status: 400 });
  await prisma.taxVoucherFile.delete({ where: { id } }).catch(() => null);
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true });
}
