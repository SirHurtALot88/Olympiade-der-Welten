import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeEinstellungen, speichereEinstellung } from "@/lib/sets/setAuswertungLoad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Display-Menge, Display-Preis (EUR je Display, netto) und Erscheinungsdatum je Set eintragen; `null` nimmt den Wert zurück. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { set?: unknown; displays?: unknown; preis?: unknown; release?: unknown } | null;
  const set = typeof b?.set === "string" ? b.set.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{2,8}$/.test(set)) return NextResponse.json({ error: "set fehlt oder ist ungültig" }, { status: 400 });
  const zahl = (v: unknown, max: number) => (v === null ? null : typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined);
  const displays = b!.displays === undefined ? undefined : zahl(b!.displays, 1000);
  const preis = b!.preis === undefined ? undefined : zahl(b!.preis, 100_000);
  const release = b!.release === undefined ? undefined : b!.release === null || b!.release === "" ? null : typeof b!.release === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b!.release) ? b!.release : undefined;
  if (displays === undefined && b!.displays !== undefined) return NextResponse.json({ error: "displays: Zahl 0 bis 1000 oder null" }, { status: 400 });
  if (preis === undefined && b!.preis !== undefined) return NextResponse.json({ error: "preis: Zahl 0 bis 100000 oder null" }, { status: 400 });
  if (release === undefined && b!.release !== undefined) return NextResponse.json({ error: "release: JJJJ-MM-TT oder null" }, { status: 400 });
  const alt = (await ladeEinstellungen(prisma))[set] ?? {};
  const neu = { ...alt };
  if (b!.displays !== undefined) neu.displays = displays as number | null;
  if (b!.preis !== undefined) neu.preis = preis as number | null;
  if (b!.release !== undefined) neu.release = release as string | null;
  await speichereEinstellung(prisma, set, neu);
  return NextResponse.json({ ok: true });
}
