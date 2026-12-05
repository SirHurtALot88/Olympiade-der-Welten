import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { deleteDoc, getDoc, setDoc } from "@/lib/ranking/store";
import { neuerToken, ZUGANG_PFAD } from "@/lib/ranking/zugang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking: Verwaltung des geheimen Claude-Links. Steht hinter dem LEC-Login (Middleware),
 * nur Chris kann den Link sehen, neu erzeugen oder abschalten.
 * GET → { aktiv, token, erstellt, letzterZugriff }; POST { op: "neu" | "aus" }.
 */
export async function GET() {
  const d = await getDoc(prisma, ZUGANG_PFAD);
  const z = d?.data ?? {};
  return NextResponse.json({
    aktiv: typeof z.token === "string",
    token: typeof z.token === "string" ? z.token : null,
    erstellt: z.erstellt ?? null,
    letzterZugriff: z.letzterZugriff ?? null,
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.op === "aus") {
    await deleteDoc(prisma, ZUGANG_PFAD);
    return NextResponse.json({ aktiv: false, token: null, erstellt: null, letzterZugriff: null });
  }
  if (body?.op !== "neu") return NextResponse.json({ error: "unbekannte Aktion" }, { status: 400 });
  const token = neuerToken();
  const erstellt = new Date().toISOString();
  await setDoc(prisma, ZUGANG_PFAD, { token, erstellt });
  return NextResponse.json({ aktiv: true, token, erstellt, letzterZugriff: null });
}
