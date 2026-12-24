import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { speicherStand } from "@/lib/speicher/stand";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Speicherstand (Arbeitsspeicher, Datenbank, Tabellen, Bilder), nur lesen; login-geschützt wie alle Routen, Agenten per Lese-Token. */
export async function GET() {
  return NextResponse.json(await speicherStand(prisma));
}
