import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { setzeHaken } from "@/lib/tax/monatsabschluss";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ month: "2027-01", key: "billbee", erledigt: true|false }`: Punkt des Monatsabschlusses abhaken oder zurücknehmen. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { month?: unknown; key?: unknown; erledigt?: unknown } | null;
  if (!b || typeof b.month !== "string" || typeof b.key !== "string" || typeof b.erledigt !== "boolean") return NextResponse.json({ error: "Monat, Punkt und erledigt (true/false) fehlen." }, { status: 400 });
  if (!(await setzeHaken(prisma, b.month, b.key, b.erledigt, dayKey(new Date().toISOString())))) return NextResponse.json({ error: "Diesen Punkt kann man nicht abhaken." }, { status: 409 });
  revalidatePath("/steuer");
  revalidatePath("/heute");
  return NextResponse.json({ ok: true });
}
