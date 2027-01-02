import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Nur lesend, für Agenten mit Token: Protokoll der auf 0 gesetzten verwaisten Artikel (alter Bestand je Artikel), offen und schon geprüft. */
export async function GET() {
  const rows = await prisma.appSetting.findMany({ where: { OR: [{ key: { startsWith: "verwaist-bestand-" } }, { key: { startsWith: "verwaist-geprueft-" } }] }, orderBy: { key: "asc" } });
  const laeufe = rows.map((r) => {
    let artikel: unknown = [];
    try {
      artikel = JSON.parse(r.value);
    } catch {
      /* unlesbar */
    }
    return { key: r.key, offen: r.key.startsWith("verwaist-bestand-"), anzahl: Array.isArray(artikel) ? artikel.length : 0, artikel };
  });
  return NextResponse.json({ laeufe });
}
