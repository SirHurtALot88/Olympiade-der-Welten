import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { beendeTest, createAuslandsporto, createDeutsch, createKleinpreis, createPruefpunkte, markUmgestellt, setPruefpunkt, verwirfTest } from "@/lib/experiments/testsStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Seite „Tests“: { action: "anlegen", typ: "kleinpreis" | "deutsch" | "auslandsporto" | "pruefpunkte", stichtag? },
 * { action: "umgestellt", id, day }, { action: "beenden", id }, { action: "verwerfen", id }, { action: "punkt", id, key, done, note }.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  try {
    let id: string | null = null;
    switch (b?.action) {
      case "anlegen": {
        const typ = str(b.typ);
        if (typ === "kleinpreis") id = (await createKleinpreis(prisma)).id;
        else if (typ === "deutsch") id = (await createDeutsch(prisma)).id;
        else if (typ === "auslandsporto") id = (await createAuslandsporto(prisma, str(b.stichtag))).id;
        else if (typ === "pruefpunkte") id = (await createPruefpunkte(prisma)).id;
        else return NextResponse.json({ error: "Unbekannter Test-Typ." }, { status: 400 });
        break;
      }
      case "umgestellt":
        id = (await markUmgestellt(prisma, str(b.id), str(b.day))).id;
        break;
      case "beenden":
        id = (await beendeTest(prisma, str(b.id))).id;
        break;
      case "verwerfen":
        id = (await verwirfTest(prisma, str(b.id))).id;
        break;
      case "punkt":
        id = (await setPruefpunkt(prisma, str(b.id), str(b.key), b.done === true, str(b.note))).id;
        break;
      default:
        return NextResponse.json({ error: "Unbekannte Aktion." }, { status: 400 });
    }
    revalidatePath("/tests");
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Fehlgeschlagen." }, { status: 400 });
  }
}
