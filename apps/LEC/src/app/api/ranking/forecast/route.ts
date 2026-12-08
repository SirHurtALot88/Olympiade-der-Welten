import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { forecast } from "@/lib/ranking/forecast";
import { getDoc, setDoc, type JsonObject } from "@/lib/ranking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Letzter guter Forecast, damit nach einem Neustart bei Steam-Drosselung (429) nicht alles leer ist. Ein Dokument darf
 * höchstens 256 KB haben, darum als Text in Teilen: cache/forecast (Kopf) und cache/forecast-1 … -n.
 */
const KOPF = "cache/forecast";
const TEIL = 180_000;

async function merken(steam: string, erg: { stand: string }): Promise<void> {
  const k = await getDoc(prisma, KOPF);
  if (k && k.data.steam === steam && k.data.stand === erg.stand) return;
  const text = JSON.stringify(erg);
  const n = Math.ceil(text.length / TEIL);
  for (let i = 0; i < n; i++) await setDoc(prisma, `${KOPF}-${i + 1}`, { s: text.slice(i * TEIL, (i + 1) * TEIL) });
  await setDoc(prisma, KOPF, { steam, teile: n, stand: erg.stand });
}

async function letzter(steam: string): Promise<JsonObject | null> {
  const k = await getDoc(prisma, KOPF);
  if (!k || k.data.steam !== steam || typeof k.data.teile !== "number") return null;
  let text = "";
  for (let i = 1; i <= k.data.teile; i++) {
    const t = await getDoc(prisma, `${KOPF}-${i}`);
    if (!t || typeof t.data.s !== "string") return null;
    text += t.data.s;
  }
  return JSON.parse(text) as JsonObject;
}

/**
 * Game Ranking: Game Forecast (neue und kommende Steam-Spiele) plus öffentliche Steam-Wunschliste.
 * GET ?steam=<Profil-URL oder ID>&neu=1 (neu = Zwischenspeicher umgehen). Hinter dem LEC-Login.
 */
export async function GET(req: NextRequest) {
  const steam = (req.nextUrl.searchParams.get("steam") ?? "").slice(0, 200);
  const neu = req.nextUrl.searchParams.get("neu") === "1";
  try {
    const erg = await forecast(steam, neu);
    if (!erg.veraltet) await merken(steam, erg).catch(() => undefined);
    return NextResponse.json(erg);
  } catch (e) {
    const fehler = e instanceof Error ? e.message : "Steam nicht erreichbar";
    const alt = await letzter(steam).catch(() => null);
    if (alt) return NextResponse.json({ ...alt, veraltet: true, fehler });
    return NextResponse.json({ error: fehler }, { status: 502 });
  }
}
