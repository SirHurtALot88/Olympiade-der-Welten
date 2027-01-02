import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { titleOf } from "@/lib/billbee/map";
import { BillbeeClient } from "@/lib/billbee/client";
import { loadBillbeeConfig } from "@/lib/billbee/credentials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Json = Record<string, unknown>;

/**
 * Reine Lese-Route zur Fehlersuche (02.01.2027): welche Billbee-Artikel tragen diesen Text im Titel oder SKU (z. B. einen Set-Code)?
 * Zeigt Id, SKU, Titel, Bestand und ob deaktiviert, dazu die LEC-Artikel mit derselben billbeeId. Liest nur aus Billbee (GET), schreibt nichts.
 * `?q=MP24-DE019` (mindestens 3 Zeichen).
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  if (q.length < 3 && req.nextUrl.searchParams.get("felder") !== "1") return NextResponse.json({ error: "q fehlt oder ist kürzer als 3 Zeichen" }, { status: 400 });
  const { config } = await loadBillbeeConfig(prisma);
  if (!config) return NextResponse.json({ error: "not_configured" }, { status: 409 });
  const client = new BillbeeClient(config);
  // `?felder=1`: welche Felder eines Artikels per PATCH änderbar sind (reine Abfrage bei Billbee, ändert nichts).
  if (req.nextUrl.searchParams.get("felder") === "1") {
    try {
      return NextResponse.json({ felder: await client.get<unknown>("/products/PatchableFields") });
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
    }
  }
  const raw = await client.getAll<Json>("/products", {}, 250, 400);
  const s = (v: unknown) => (v === undefined || v === null ? null : String(v));
  const treffer = raw
    .filter((p) => `${titleOf(p.Title ?? p.Name)} ${s(p.SKU) ?? ""}`.toLowerCase().includes(q))
    .slice(0, 20)
    .map((p) => ({ Id: s(p.Id), SKU: s(p.SKU), Titel: titleOf(p.Title ?? p.Name), StockCurrent: s(p.StockCurrent ?? p.Stock), IsDeactivated: p.IsDeactivated === true, IsDigital: p.IsDigital === true, IsBom: p.IsBom === true }));
  const lec = await prisma.article.findMany({ where: { billbeeId: { in: treffer.map((t) => t.Id).filter((i): i is string => !!i) } }, select: { id: true, nameRaw: true, stock: true, active: true, billbeeId: true } });
  return NextResponse.json({ q, anzahlBillbee: raw.length, treffer, lec });
}
