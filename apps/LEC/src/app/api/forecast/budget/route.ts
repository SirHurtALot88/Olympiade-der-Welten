import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { DEFAULT_ADJUSTMENTS, DEFAULT_SETTINGS } from "@/lib/forecast/defaults";
import { isNum, SZENARIO } from "@/lib/forecast/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const arr = (v: unknown): v is number[] => Array.isArray(v) && v.length === 12 && v.every((x) => isNum(x) && Math.abs(x) < 1e7);

/** Budget 2026 festschreiben (zwölf Monatswerte je Posten) oder mit `budget: null` auf den Vorschlag zurücksetzen. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { budget?: { U?: unknown; WE?: unknown; Z?: unknown; R?: unknown } | null } | null;
  if (!body || !("budget" in body)) return NextResponse.json({ error: "budget fehlt" }, { status: 400 });
  const b = body.budget;
  if (b !== null && !(b && arr(b.U) && arr(b.WE) && arr(b.Z) && arr(b.R))) return NextResponse.json({ error: "budget braucht U, WE, Z, R mit je 12 Zahlen" }, { status: 400 });
  const json = b === null ? null : JSON.stringify({ U: b!.U, WE: b!.WE, Z: b!.Z, R: b!.R });
  await prisma.forecastSzenario.upsert({
    where: { name: SZENARIO },
    create: { name: SZENARIO, settings: JSON.stringify(DEFAULT_SETTINGS), adjustments: JSON.stringify(DEFAULT_ADJUSTMENTS), budget: json },
    update: { budget: json },
  });
  revalidatePath("/forecast");
  return NextResponse.json({ ok: true });
}
