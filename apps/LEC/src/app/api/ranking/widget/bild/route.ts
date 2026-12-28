import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { widgetDaten } from "@/lib/ranking/widget";
import { WIDGET_ANZAHL, widgetBild } from "@/lib/ranking/widgetBild";
import { widgetErlaubt } from "@/lib/ranking/widgetZugang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Arbeitsspeicher und CPU (Chris 28.12.): Das PNG entsteht mit satori und resvg bei 1164 x 2460 Pixeln, jedes Rendern kostet eine Speicherspitze.
 * Dieselben Widget-Daten ergeben dasselbe Bild (Stand, Abstände und Preise stehen alle in den Daten), darum bleibt das fertige PNG im Speicher, solange sich die Daten nicht ändern (je Größe eines, rund 200 KB),
 * und gleichzeitige Anfragen teilen sich ein Rendern. Das Bild selbst ist unverändert.
 */
const fertig = new Map<string, { schluessel: string; png: ArrayBuffer }>();
const laufend = new Map<string, Promise<ArrayBuffer>>();

/**
 * Game Ranking: das Handy-Widget als PNG (öffentlich, nur mit Widget-Schlüssel). ?t=<Schlüssel>&g=halb|ganz.
 * KWGT (oder jede Widget-App mit Bild aus dem Netz) zeigt es an; Antippen öffnet die App.
 */
export async function GET(req: NextRequest) {
  if (!(await widgetErlaubt(req))) return NextResponse.json({ error: "Link ungültig oder abgeschaltet" }, { status: 404 });
  const ganz = req.nextUrl.searchParams.get("g") === "ganz";
  const art = ganz ? "ganz" : "halb";
  const daten = await widgetDaten(prisma, ganz ? WIDGET_ANZAHL.ganz : WIDGET_ANZAHL.halb);
  const schluessel = JSON.stringify(daten);
  const treffer = fertig.get(art);
  let png: ArrayBuffer;
  if (treffer && treffer.schluessel === schluessel) png = treffer.png;
  else {
    const lfd = laufend.get(art + schluessel);
    const p =
      lfd ??
      (async () => (await widgetBild(daten, ganz)).arrayBuffer())().finally(() => laufend.delete(art + schluessel));
    if (!lfd) laufend.set(art + schluessel, p);
    png = await p;
    fertig.set(art, { schluessel, png });
  }
  return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=600" } });
}
