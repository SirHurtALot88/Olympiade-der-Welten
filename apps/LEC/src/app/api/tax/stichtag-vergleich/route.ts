import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadStichtagVergleich, loadZugaengeOhneEk } from "@/lib/tax/lotsDb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Nur lesen: Artikel, die der Stichtag-Plan mit gemischten Losen (Zugang mit EK § 25a, Rest 19 %) anders einteilt als die alte Regel,
 * plus Zugänge ohne EK seit 21.11. bei Artikeln mit EK (mögliche verlorene Wareneingänge). */
export async function GET() {
  const [vergleich, zugaengeOhneEk] = await Promise.all([loadStichtagVergleich(prisma), loadZugaengeOhneEk(prisma)]);
  return NextResponse.json({ ...vergleich, zugaengeOhneEk });
}
