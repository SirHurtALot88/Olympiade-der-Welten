import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { widgetDaten } from "@/lib/ranking/widget";
import { WIDGET_ANZAHL, widgetBild } from "@/lib/ranking/widgetBild";
import { widgetErlaubt } from "@/lib/ranking/widgetZugang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking: das Handy-Widget als PNG (öffentlich, nur mit Widget-Schlüssel). ?t=<Schlüssel>&g=halb|ganz.
 * KWGT (oder jede Widget-App mit Bild aus dem Netz) zeigt es an; Antippen öffnet die App.
 */
export async function GET(req: NextRequest) {
  if (!(await widgetErlaubt(req))) return NextResponse.json({ error: "Link ungültig oder abgeschaltet" }, { status: 404 });
  const ganz = req.nextUrl.searchParams.get("g") === "ganz";
  const bild = await widgetBild(await widgetDaten(prisma, ganz ? WIDGET_ANZAHL.ganz : WIDGET_ANZAHL.halb), ganz);
  bild.headers.set("Cache-Control", "public, max-age=600");
  return bild;
}
