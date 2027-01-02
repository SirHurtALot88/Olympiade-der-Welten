import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { STILLLEGUNG_PREFIX } from "@/lib/billbee/stilllegung";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Nur lesend, für Agenten mit Token: Protokoll der Stilllegung (Billbee-Bestand auf 0 bei beendeten Angeboten), je Lauf die Artikel mit altem Bestand. */
export async function GET() {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: STILLLEGUNG_PREFIX } }, orderBy: { key: "asc" } });
  const laeufe = rows.map((r) => {
    let inhalt: unknown = null;
    try {
      inhalt = JSON.parse(r.value);
    } catch {
      /* unlesbar */
    }
    return { key: r.key, inhalt };
  });
  return NextResponse.json({ laeufe });
}
