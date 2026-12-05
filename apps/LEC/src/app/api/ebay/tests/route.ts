import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { saveTestEntry } from "@/lib/ebay/testplan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Status und Notiz eines Tests (T1 bis T10) von Hand setzen. */
export async function POST(req: NextRequest) {
  let body: { id?: unknown; state?: unknown; note?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const saved = await saveTestEntry(prisma, String(body.id ?? ""), String(body.state ?? ""), typeof body.note === "string" ? body.note : "");
  if (!saved) return NextResponse.json({ error: "invalid", message: "Unbekannter Test oder Status." }, { status: 400 });
  return NextResponse.json({ ok: true, testStatus: saved });
}
