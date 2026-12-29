import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadHeuteMarkt } from "@/lib/report/heuteMarkt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Nur lesend, für Agenten mit Token (GET unter /api): die Preisprüfung der Seite „Heute“ (Gruppe „Preis weit von der VK-Formel“),
 * damit sich prüfen lässt, welche Karten sie heute trifft. Ändert nichts.
 */
export async function GET() {
  const m = await loadHeuteMarkt(prisma, new Date());
  const z = m.abweichungen.map((x) => ({
    id: x.articleId, name: x.name, set: x.setCode, seltenheit: x.rarity, bestand: x.stock, vk: x.vk, vorschlag: x.vorschlag, mw: x.nachher, ek: x.ek,
    art: x.abweichung, abstandProzent: Math.round(x.pct * 100), tageOhneVerkauf: x.ohneVerkaufTage ?? null, grund: x.grund,
  }));
  return NextResponse.json({ anzahl: z.length, zuGuenstig: z.filter((x) => x.art === "zu_guenstig").length, zuTeuer: z.filter((x) => x.art === "zu_teuer").length, zeilen: z });
}
