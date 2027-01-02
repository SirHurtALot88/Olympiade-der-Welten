import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { setzeZelle } from "@/lib/verkaeufe/speicher";
import { mitAutoWerten } from "@/lib/verkaeufe/auto";
import { ladeAutoDaten } from "@/lib/verkaeufe/autoLauf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ monat: "2027-01", feld: "q", wert: "12,50" | "=10+20" | "" }`: eine Eingabezelle setzen (leer = leeren) oder einen neuen Monat anlegen. */
export async function PUT(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { monat?: unknown; feld?: unknown; wert?: unknown } | null;
  if (!b || typeof b.monat !== "string" || typeof b.feld !== "string" || (b.wert !== null && typeof b.wert !== "string" && typeof b.wert !== "number")) {
    return NextResponse.json({ error: "Monat, Feld und Wert fehlen." }, { status: 400 });
  }
  const von = req.headers.get("authorization") ? "agent" : "chris";
  const r = await setzeZelle(prisma, b.monat, b.feld, b.wert === null ? null : String(b.wert), von);
  if (!r.ok) return NextResponse.json({ error: r.fehler }, { status: 400 });
  revalidatePath("/verkaeufe");
  revalidatePath("/bestellungen");
  const m = mitAutoWerten(r.tabelle, await ladeAutoDaten(prisma));
  return NextResponse.json({ ok: true, tabelle: m.tabelle, marken: m.marken });
}
