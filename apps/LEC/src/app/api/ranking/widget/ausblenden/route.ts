import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ausblendenPatch, WIDGET_PFAD } from "@/lib/ranking/widget";
import { getDoc, setDoc, updateDoc } from "@/lib/ranking/store";
import { widgetErlaubt } from "@/lib/ranking/widgetZugang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking: Ausblenden direkt aus dem Handy-Widget (Chris 06.12.2026, eigene Android-App).
 * Öffentlicher Pfad, nur mit Widget-Schlüssel ?t=. Darf ausschließlich meta/widget.ausgeblendet/namen schreiben.
 * Body: { key: "r:<appid>" | "d:<appid>", name?: string, tage?: 1..30 (Standard 7), aus?: true zum Wiederzeigen }
 */
export async function POST(req: NextRequest) {
  if (!(await widgetErlaubt(req))) return NextResponse.json({ error: "Link ungültig oder abgeschaltet" }, { status: 404 });
  const body = (await req.json().catch(() => null)) as { key?: unknown; name?: unknown; tage?: unknown; aus?: unknown } | null;
  const patch = ausblendenPatch(body?.key, body?.name, body?.tage, body?.aus === true, new Date());
  if (!patch) return NextResponse.json({ error: "Ungültiger Eintrag" }, { status: 400 });
  if (await getDoc(prisma, WIDGET_PFAD)) await updateDoc(prisma, WIDGET_PFAD, patch);
  else await setDoc(prisma, WIDGET_PFAD, patch);
  return NextResponse.json({ ok: true, bis: Object.values(patch.ausgeblendet)[0] });
}
