import { NextResponse, type NextRequest } from "next/server";
import { abgleich, besitzVon } from "@/lib/ranking/bibliothek";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/ranking/bibliothek?chris=<Profil>&ramona=<Profil>: Besitz-Abgleich. Steht hinter dem LEC-Login; der Schlüssel verlässt den Server nie. */
export async function GET(req: NextRequest) {
  const key = process.env.STEAM_WEB_API_KEY?.trim();
  if (!key) return NextResponse.json({ fehler: "kein-schluessel" });
  const p = req.nextUrl.searchParams;
  const [chris, ramona] = await Promise.all([besitzVon(p.get("chris") ?? "", key), besitzVon(p.get("ramona") ?? "", key)]);
  const a = abgleich(chris.appids, ramona.appids);
  return NextResponse.json({
    chris: { id: chris.id, status: chris.status, anzahl: chris.appids.length },
    ramona: { id: ramona.id, status: ramona.status, anzahl: ramona.appids.length },
    ...a,
  });
}
