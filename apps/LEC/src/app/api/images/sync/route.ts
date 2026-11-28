import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { resolveImageDir } from "@/lib/db/client";
import { getImageSyncState, startImageSync } from "@/lib/images/runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function counts() {
  const [total, withImage, ebay, ygo] = await Promise.all([
    prisma.article.count(),
    prisma.article.count({ where: { imageFile: { not: null } } }),
    prisma.article.count({ where: { imageFile: { not: null }, imageMatchedBy: { in: ["item_id", "name", "alias"] } } }),
    prisma.article.count({ where: { imageFile: { not: null }, imageMatchedBy: "set_code" } }),
  ]);
  return { total, withImage, ebay, ygo };
}

export async function GET() {
  return NextResponse.json({ ...getImageSyncState(), counts: await counts() });
}

/** eBay-Abruf (Bilder und aktuelle Angebotspreise) jetzt starten; laeuft im Hintergrund. */
export async function POST() {
  const started = startImageSync(prisma, resolveImageDir());
  return NextResponse.json({ started }, { status: 202 });
}
