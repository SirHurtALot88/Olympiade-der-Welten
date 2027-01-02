import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { ladeTrashState, nimmTrashZurueck, planeTrash, setzeTrashSchalter, TRASH_MAX_JE_NACHT } from "@/lib/ads/trashRegel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Nur lesen (auch mit Agent-Token): Schalter, letzter Lauf und Vorschau, welche Karten heute Nacht auf 3,99 € gingen. Ändert nichts. */
export async function GET() {
  const [state, plan] = await Promise.all([ladeTrashState(prisma), planeTrash(prisma)]);
  return NextResponse.json({
    ok: true,
    state,
    vorschau: { anzahl: plan.dran.length, jeNachtMax: TRASH_MAX_JE_NACHT, gesperrtWegenEigenerAenderung: plan.gesperrt, spaeter: plan.spaeter, karten: plan.dran.map((k) => ({ id: k.articleId, name: k.name, preis: k.preis, tage: k.tage, satz: k.satz, weg: k.weg })) },
  });
}

/** { action: "schalter", an: boolean } schaltet die Regel; { action: "zurueck" } stellt die Preise des letzten Laufs wieder her und schaltet die Regel aus. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { action?: unknown; an?: unknown } | null;
  try {
    if (b?.action === "schalter" && typeof b.an === "boolean") {
      return NextResponse.json({ ok: true, state: await setzeTrashSchalter(prisma, b.an) });
    }
    if (b?.action === "zurueck") {
      const r = await nimmTrashZurueck(prisma);
      for (const p of ["/", "/sortiment", "/heute"]) revalidatePath(p);
      return NextResponse.json({ ok: true, ...r });
    }
    return NextResponse.json({ error: "Unbekannte Aktion." }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: "trash_failed", message: e instanceof Error ? e.message : "Fehlgeschlagen." }, { status: 500 });
  }
}
