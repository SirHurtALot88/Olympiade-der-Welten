import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { STANDARD_BREITE, STANDARD_HOEHE, WidgetBild, masseAusParameter } from "@/lib/widget/bild";
import { loadWidget } from "@/lib/widget/load";
import { pruefeWidgetSchluessel, schluesselAusAnfrage } from "@/lib/widget/schluessel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store" } as const;

type Schrift = { name: string; data: Buffer; weight: 400 | 700; style: "normal" };
let schriften: Promise<Schrift[]> | null = null;

/** Lokale Schriften (public/widget-fonts); fehlt eine Datei, bleibt die Standardschrift von ImageResponse. */
function ladeSchriften(): Promise<Schrift[]> {
  schriften ??= (async () => {
    const dir = path.join(process.cwd(), "public", "widget-fonts");
    const lies = async (datei: string, name: string, weight: 400 | 700): Promise<Schrift[]> => {
      try {
        return [{ name, data: await readFile(path.join(dir, datei)), weight, style: "normal" }];
      } catch {
        return [];
      }
    };
    const teile = await Promise.all([lies("DejaVuSans.ttf", "Widget Sans", 400), lies("DejaVuSans-Bold.ttf", "Widget Sans", 700), lies("DejaVuSansMono-Bold.ttf", "Widget Mono", 700)]);
    return teile.flat();
  })();
  return schriften;
}

/**
 * Das Widget als PNG-Bild (KWGT zeigt nur ein Bild-Element mit dieser Adresse). Schlüssel wie bei `/api/widget`: `?k=` oder `Authorization: Bearer`.
 * Maße per `?w=` und `?h=` (300 bis 2000, Standard 1080 × 1700).
 */
export async function GET(req: Request) {
  const ok = await pruefeWidgetSchluessel(prisma, schluesselAusAnfrage(req)).catch(() => false);
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: HEADERS });
  const q = new URL(req.url).searchParams;
  const breite = masseAusParameter(q.get("w"), STANDARD_BREITE);
  const hoehe = masseAusParameter(q.get("h"), STANDARD_HOEHE);
  const [w, fonts] = await Promise.all([loadWidget(prisma), ladeSchriften()]);
  return new ImageResponse(<WidgetBild w={w} breite={breite} hoehe={hoehe} />, { width: breite, height: hoehe, fonts, headers: HEADERS });
}
