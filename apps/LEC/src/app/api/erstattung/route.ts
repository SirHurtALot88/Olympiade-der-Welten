import { NextResponse, type NextRequest } from "next/server";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { ERSTATTUNG_GRUENDE, erstattungInfo, istVoll, type ErstattungGrund } from "@/lib/orders/erstattung";
import { erkenneErstattungen, setzeErstattungGrund } from "@/lib/orders/erstattungDb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * eBay-Erstattungen (29.12.2026). GET: alle erkannten Erstattungen mit Grund (nur lesend), `?jetzt=1` holt vorher neu aus eBay.
 * POST { ref, grund: "weg" | "zurueck" }: Grund von Hand wählen (Karte weg = Einkauf und Porto als Verlust, Karte wieder da = Einkauf zählt nicht).
 */
export async function GET(req: NextRequest) {
  let lauf = null;
  if (req.nextUrl.searchParams.get("jetzt") === "1") {
    try {
      lauf = await erkenneErstattungen(prisma);
    } catch (e) {
      lauf = { fehler: e instanceof Error ? e.message : String(e) };
    }
  }
  const rows = await prisma.erstattung.findMany({ orderBy: { erstattetAm: "desc" } });
  const ids = new Map((await prisma.shopOrder.findMany({ where: { ref: { in: rows.map((r) => r.ref) } }, select: { ref: true, id: true } })).map((o) => [o.ref, o.id]));
  const liste = rows.map((r) => {
    const i = erstattungInfo(r);
    return { ...i, voll: istVoll(i), bestellungId: ids.get(r.ref) ?? null };
  });
  return NextResponse.json({ lauf, offen: liste.filter((l) => l.offen).length, erstattungen: liste, stand: new Date().toISOString() });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { ref?: unknown; grund?: unknown } | null;
  const ref = typeof body?.ref === "string" ? body.ref : "";
  const grund = typeof body?.grund === "string" && (ERSTATTUNG_GRUENDE as readonly string[]).includes(body.grund) ? (body.grund as ErstattungGrund) : null;
  if (!ref || !grund) return NextResponse.json({ error: "ref und grund (weg|zurueck) erforderlich" }, { status: 400 });
  if (!(await setzeErstattungGrund(prisma, ref, grund))) return NextResponse.json({ error: "Erstattung nicht gefunden" }, { status: 404 });
  const o = await prisma.shopOrder.findUnique({ where: { ref }, select: { id: true } });
  for (const p of ["/bestellungen", ...(o ? [`/bestellungen/${o.id}`] : [])]) revalidatePath(p);
  return NextResponse.json({ ok: true });
}
