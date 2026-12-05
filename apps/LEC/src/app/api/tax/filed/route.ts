import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { saveFiled } from "@/lib/tax/load";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** { quarter: "2027-Q1" oder (bei monatlicher Voranmeldung) "2027-M03", filed: true|false } setzt oder entfernt den Vermerk „Voranmeldung abgegeben“. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { quarter?: unknown; filed?: unknown } | null;
  const raw = typeof b?.quarter === "string" ? b.quarter.trim() : "";
  const m = /^(\d{4})-(?:Q([1-4])|M(0[1-9]|1[0-2]))$/.exec(raw);
  if (!m) return NextResponse.json({ error: "Zeitraum fehlt (2027-Q1 oder 2027-M03)." }, { status: 400 });
  await saveFiled(prisma, raw, b?.filed === false ? null : dayKey(new Date().toISOString()));
  revalidatePath("/steuer");
  revalidatePath("/");
  revalidatePath("/bestellungen");
  return NextResponse.json({ ok: true });
}
