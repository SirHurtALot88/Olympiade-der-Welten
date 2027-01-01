import { NextResponse, type NextRequest } from "next/server";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { bestaetigeSatz, loadSatzAbweichungen } from "@/lib/tax/billbeeSatz";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Artikel, deren Satz in Billbee nicht mehr zum Topf passt (nur lesen). */
export async function GET() {
  return NextResponse.json({ abweichungen: await loadSatzAbweichungen(prisma) });
}

/** `{ articleIds: string[] }` oder `{ alle: true }`: Chris hat die Artikel in Billbee umgestellt. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { articleIds?: unknown; alle?: unknown } | null;
  const ids = b?.alle === true ? (await loadSatzAbweichungen(prisma)).map((a) => a.articleId) : Array.isArray(b?.articleIds) ? (b!.articleIds as unknown[]).filter((x): x is string => typeof x === "string") : [];
  if (ids.length === 0) return NextResponse.json({ error: "Keine Artikel angegeben." }, { status: 400 });
  const n = await bestaetigeSatz(prisma, ids);
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true, bestaetigt: n });
}
