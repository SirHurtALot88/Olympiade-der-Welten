import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { BillbeeClient } from "@/lib/billbee/client";
import { loadBillbeeConfig } from "@/lib/billbee/credentials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Json = Record<string, unknown>;

/**
 * Reine Lese-Route zur Fehlersuche (01.01.2027): welche Billbee-Bestellungen der letzten `tage` Tage (Standard 25) gehören zu eBay-Bestellungen,
 * die in LEC keine billbeeId haben? Liest nur aus Billbee (GET), schreibt nichts, gibt keine Käuferdaten aus (nur Nummern, Status, Titel).
 * `?ref=` grenzt auf Nummern ein, die den Text enthalten (Bestellnummer, Billbee-Id oder externe Nummer).
 */
export async function GET(req: NextRequest) {
  const tage = Math.min(60, Math.max(1, Number(req.nextUrl.searchParams.get("tage") ?? 25) || 25));
  const ref = (req.nextUrl.searchParams.get("ref") ?? "").trim();
  const { config } = await loadBillbeeConfig(prisma);
  if (!config) return NextResponse.json({ error: "not_configured" }, { status: 409 });
  const client = new BillbeeClient(config);
  const now = Date.now();
  const orders = await client.getAll<Json>("/orders", {
    minOrderDate: new Date(now - tage * 86_400_000).toISOString().slice(0, 10),
    maxOrderDate: new Date(now + 86_400_000).toISOString().slice(0, 10),
  }, 250, 40);
  const ohne = await prisma.shopOrder.findMany({ where: { billbeeId: null, placedAt: { gte: new Date(now - tage * 86_400_000) } }, select: { ref: true } });
  const ohneRefs = new Set(ohne.map((o) => o.ref));
  const s = (v: unknown) => (v === undefined || v === null ? null : String(v));
  const zeile = (o: Json) => ({
    OrderNumber: s(o.OrderNumber),
    BillBeeOrderId: s(o.BillBeeOrderId),
    Id: s(o.Id),
    ExternalId: s(o.ExternalId),
    State: s(o.State ?? o.OrderStateId),
    CreatedAt: s(o.CreatedAt),
    OrderDate: s(o.OrderDate),
    ShippedAt: s(o.ShippedAt),
    Seller: o.Seller && typeof o.Seller === "object" ? s((o.Seller as Json).BillbeeShopName) : null,
    Tags: Array.isArray(o.Tags) ? o.Tags : null,
    Titel: (Array.isArray(o.OrderItems) ? (o.OrderItems as Json[]) : []).map((i) => s((i.Product as Json | undefined)?.Title ?? i.Title ?? i.Name)),
  });
  const passt = (o: Json) => !ref || [o.OrderNumber, o.BillBeeOrderId, o.Id, o.ExternalId].some((v) => String(v ?? "").includes(ref));
  const nachNummer = new Set(orders.map((o) => s(o.OrderNumber)).filter((x): x is string => !!x));
  return NextResponse.json({
    billbeeBestellungen: orders.length,
    lecOhneBillbeeId: [...ohneRefs].sort(),
    davonNummerInBillbeeGefunden: [...ohneRefs].filter((r) => nachNummer.has(r)).sort(),
    davonNummerNichtGefunden: [...ohneRefs].filter((r) => !nachNummer.has(r)).sort(),
    treffer: orders.filter(passt).filter((o) => !ref ? false : true).slice(0, 20).map(zeile),
  });
}
