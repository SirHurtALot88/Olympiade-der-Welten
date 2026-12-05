import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { addCalendarItem, removeCalendarItem } from "@/lib/report/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (d: unknown): d is string => typeof d === "string" && DAY.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`));

/** { day: "JJJJ-MM-TT", text } fügt einen Termin für den Morgenbericht hinzu. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { day?: unknown; text?: unknown } | null;
  const text = typeof b?.text === "string" ? b.text.trim().replace(/\s+/g, " ").slice(0, 200) : "";
  if (!validDay(b?.day)) return NextResponse.json({ error: "Datum fehlt oder ist ungültig." }, { status: 400 });
  if (!text) return NextResponse.json({ error: "Der Text fehlt." }, { status: 400 });
  const calendar = await addCalendarItem(prisma, { day: b.day as string, text });
  revalidatePath("/heute");
  return NextResponse.json({ ok: true, calendar });
}

/** ?day=JJJJ-MM-TT&text=… löscht einen Termin. */
export async function DELETE(req: NextRequest) {
  const day = req.nextUrl.searchParams.get("day");
  const text = req.nextUrl.searchParams.get("text");
  if (!validDay(day) || !text) return NextResponse.json({ error: "Termin fehlt." }, { status: 400 });
  const calendar = await removeCalendarItem(prisma, day, text);
  revalidatePath("/heute");
  return NextResponse.json({ ok: true, calendar });
}
