import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { prisma, resolveImageDir } from "@/lib/db/client";
import { pushBildGueltig } from "@/lib/push/bild";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Kartenbild fuer Handy-Meldungen: ohne Login, aber nur mit gueltiger Signatur (?t=). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!pushBildGueltig(id, req.nextUrl.searchParams.get("t"))) return new NextResponse(null, { status: 404 });
  const article = await prisma.article.findUnique({ where: { id }, select: { imageFile: true } });
  if (!article?.imageFile || path.basename(article.imageFile) !== article.imageFile) return new NextResponse(null, { status: 404 });
  try {
    const buf = await readFile(path.join(resolveImageDir(), article.imageFile));
    return new NextResponse(new Uint8Array(buf), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=86400" } });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
