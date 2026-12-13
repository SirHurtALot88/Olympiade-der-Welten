import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { setzeTopfVonHand, stichtagPrognose } from "@/lib/tax/lotsDb";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Topf nach der Stichtag-Regel und Vormerkung „von privat gekauft“ lesen: `?articleId=…`. */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("articleId") ?? "";
  const p = id ? await stichtagPrognose(prisma, id) : null;
  return NextResponse.json(p ?? { privat: false, topf: null, grund: null, vonHand: false, regelTopf: null });
}

/** { articleId, privat: true|false }: gewünschter Topf (true = § 25a). Gleich der Regel → Vormerkung weg, sonst Vormerkung „privat“ bzw. „mit USt-Rechnung“. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { articleId?: unknown; privat?: unknown } | null;
  const id = typeof b?.articleId === "string" ? b.articleId : "";
  if (!id || typeof b?.privat !== "boolean") return NextResponse.json({ error: "articleId und privat (true/false) fehlen." }, { status: 400 });
  const art = await prisma.article.findUnique({ where: { id }, select: { id: true } });
  if (!art) return NextResponse.json({ error: "Artikel nicht gefunden" }, { status: 404 });
  await setzeTopfVonHand(prisma, id, b.privat);
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true, ...(await stichtagPrognose(prisma, id)) });
}
