import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { endExperiment, startHonesty } from "@/lib/experiments/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** { action: "start" } startet die Ehrlichkeitsprobe, { action: "end", id } beendet einen Test (Gruppe A zurück auf den Satz davor) und speichert die Auswertung. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    if (b?.action === "start") {
      const e = await startHonesty(prisma);
      revalidatePath("/anzeigen");
      return NextResponse.json({ ok: true, id: e.id, groupA: e.groupA.length, groupB: e.groupB.length });
    }
    if (b?.action === "end" && typeof b.id === "string") {
      const e = await endExperiment(prisma, b.id);
      revalidatePath("/anzeigen");
      return NextResponse.json({ ok: true, id: e.id });
    }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Fehlgeschlagen." }, { status: 400 });
  }
  return NextResponse.json({ error: "action: start oder end (mit id)" }, { status: 400 });
}
