import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { loadPurchaseSheetUrl } from "@/lib/orders/purchaseSheet";
import { leseVerkaufBlatt } from "@/lib/verkaeufe/excel";
import { ladeVerkaufTabelle, uebernimmVerkaufTabelle } from "@/lib/verkaeufe/speicher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Einmalige Übernahme des Blatts „eBay Verkäufe“ aus der verknüpften Excel (Dropbox-Link aus den Einstellungen, nur Lesen).
 * Eine schon vorhandene Tabelle wird nie überschrieben.
 */
export async function POST() {
  if (await ladeVerkaufTabelle(prisma)) return NextResponse.json({ error: "Die Tabelle ist schon übernommen und wird nicht überschrieben." }, { status: 409 });
  const url = await loadPurchaseSheetUrl(prisma);
  if (!url) return NextResponse.json({ error: "Kein Dropbox-Link zur Excel gespeichert (Einstellungen › Porto und Einkauf)." }, { status: 400 });
  let buf: ArrayBuffer;
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    buf = await res.arrayBuffer();
  } catch (e) {
    return NextResponse.json({ error: `Excel nicht ladbar (${e instanceof Error ? e.message : "Fehler"}).` }, { status: 502 });
  }
  const t = await leseVerkaufBlatt(buf).catch(() => null);
  if (!t) return NextResponse.json({ error: "Im Blatt „eBay Verkäufe“ wurden keine Monatszeilen gefunden." }, { status: 422 });
  await uebernimmVerkaufTabelle(prisma, t, "chris");
  revalidatePath("/verkaeufe");
  return NextResponse.json({ ok: true, zeilen: t.zeilen.length, von: t.zeilen[0].monat, bis: t.zeilen[t.zeilen.length - 1].monat });
}
