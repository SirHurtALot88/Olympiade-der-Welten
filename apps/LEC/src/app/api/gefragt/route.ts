import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getGefragtSyncState, gefragtStand, startGefragtSync } from "@/lib/reorder/gefragtSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const s = getGefragtSyncState();
  return NextResponse.json({ running: s.running, stand: (await gefragtStand(prisma))?.toISOString() ?? null, lastError: s.lastError });
}

/** „Jetzt aktualisieren“: YGOPRODeck und Cardmarket-Dateien neu laden (Hintergrund, frühestens eine Stunde nach dem letzten Lauf). Login-geschützt. */
export async function POST() {
  const started = await startGefragtSync(prisma, { mitAbstand: true });
  return NextResponse.json({ started, grund: started ? null : getGefragtSyncState().running ? "laeuft" : "zu_frueh" }, { status: 202 });
}
