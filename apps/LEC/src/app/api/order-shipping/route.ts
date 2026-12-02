import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { loadOrderShipping, saveOrderShipping } from "@/lib/orders/ebayPromo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ shipping: await loadOrderShipping(prisma) });
}

const FIELDS = ["domesticLetter", "domesticRegisteredFrom", "domesticStamp", "domesticRegistered", "domesticRegisteredShare", "foreignLetter", "foreignTracking", "foreignBuyerPays", "foreignUntrackedBelow"] as const;
const MAX = { domesticLetter: 20, domesticRegisteredFrom: 1000, domesticStamp: 20, domesticRegistered: 20, domesticRegisteredShare: 1, foreignLetter: 30, foreignTracking: 30, foreignBuyerPays: 50, foreignUntrackedBelow: 1000 } as const;

/** Porto je Bestellung speichern (alle sechs Werte als Zahlen, EUR; Anteil 0 bis 1). */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "ungueltige Eingabe" }, { status: 400 });
  const out: Record<string, number> = {};
  for (const f of FIELDS) {
    const v = Number(b[f]);
    if (!(v >= 0 && v <= MAX[f])) return NextResponse.json({ error: `${f}: Wert zwischen 0 und ${MAX[f]} nötig` }, { status: 400 });
    out[f] = v;
  }
  await saveOrderShipping(prisma, out as unknown as Parameters<typeof saveOrderShipping>[1]);
  revalidatePath("/bestellungen");
  return NextResponse.json({ ok: true, shipping: await loadOrderShipping(prisma) });
}
