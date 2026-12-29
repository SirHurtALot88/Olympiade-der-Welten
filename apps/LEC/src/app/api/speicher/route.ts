import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { speicherStand } from "@/lib/speicher/stand";
import { speicherJobs, speicherVerlauf } from "@/lib/speicher/verlauf";
import { ladezeiten } from "@/lib/speicher/ladezeiten";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Speicherstand (Arbeitsspeicher, Datenbank, Tabellen, Bilder) plus Speicher je Hintergrundlauf und Minutenverlauf der letzten 24 Stunden, nur lesen; login-geschützt wie alle Routen, Agenten per Lese-Token. */
export async function GET() {
  return NextResponse.json({ ...(await speicherStand(prisma)), ladezeiten: ladezeiten(), jobs: speicherJobs(), verlauf: speicherVerlauf() });
}
