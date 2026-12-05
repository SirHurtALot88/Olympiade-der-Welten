import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { parseQuarter, quarterKey } from "@/lib/tax/quarter";
import { saveFiled } from "@/lib/tax/load";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** { quarter: "2027-Q1", filed: true|false } setzt oder entfernt den Vermerk „Voranmeldung abgegeben“. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { quarter?: unknown; filed?: unknown } | null;
  const id = parseQuarter(typeof b?.quarter === "string" ? b.quarter : null);
  if (!id) return NextResponse.json({ error: "Quartal fehlt." }, { status: 400 });
  await saveFiled(prisma, quarterKey(id), b?.filed === false ? null : dayKey(new Date().toISOString()));
  revalidatePath("/steuer");
  revalidatePath("/");
  revalidatePath("/bestellungen");
  return NextResponse.json({ ok: true });
}
