import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { KIND_LABEL, type EntryKind } from "@/lib/report/morning";
import { setMorningDone } from "@/lib/report/store";
import { saveFiled } from "@/lib/tax/load";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Häkchen auf der Seite „Heute“: { key, done: true|false, title, kind }.
 * Eine Voranmeldung abhaken heißt „abgegeben“ (derselbe Vermerk wie auf der Steuerseite, auch für Monatsschlüssel).
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const key = typeof b?.key === "string" ? b.key.slice(0, 300) : "";
  const kind = typeof b?.kind === "string" && b.kind in KIND_LABEL ? (b.kind as EntryKind) : null;
  if (!key || !kind) return NextResponse.json({ error: "Eintrag fehlt." }, { status: 400 });
  const today = dayKey(new Date().toISOString());
  const done = b?.done !== false;
  await setMorningDone(prisma, today, key, done ? { title: typeof b?.title === "string" ? b.title.slice(0, 200) : key, kind } : null);
  const frist = /^steuer:frist:(\d{4}-(?:Q[1-4]|M(?:0[1-9]|1[0-2])))$/.exec(key);
  if (frist) {
    await saveFiled(prisma, frist[1], done ? today : null);
    revalidatePath("/steuer");
  }
  revalidatePath("/heute");
  return NextResponse.json({ ok: true });
}
