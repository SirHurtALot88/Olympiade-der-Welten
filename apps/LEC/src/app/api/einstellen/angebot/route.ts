import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { getAccessToken, EbayError } from "@/lib/ebay/oauth";
import { buildGetItemVorlage, antwortAuszug } from "@/lib/ebay/einstellenEbay";
import { TRADING_URL, tradingHeaders } from "@/lib/ebay/trading";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const tag = (xml: string, name: string): string | null => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? m[1].trim() : null;
};

/** Kontrolle eines eingestellten Angebots (nur lesen, `GetItem`): `?itemId=`. Zeigt Titel, Preis, Menge, Steuer, Bild, Richtlinien, Shop-Kategorie, Merkmale, Beschreibungslänge. */
export async function GET(req: NextRequest) {
  const itemId = (req.nextUrl.searchParams.get("itemId") ?? "").trim();
  if (!/^\d{9,15}$/.test(itemId)) return NextResponse.json({ error: "bad_request", message: "eBay-Nummer ungültig." }, { status: 400 });
  try {
    const token = await getAccessToken(prisma);
    const res = await fetch(TRADING_URL, { method: "POST", headers: tradingHeaders(token, "GetItem"), body: buildGetItemVorlage(itemId) });
    const xml = await res.text();
    if (tag(xml, "Ack") !== "Success" && tag(xml, "Ack") !== "Warning") throw new EbayError(`GetItem: ${antwortAuszug(xml)}`);
    const spez = [...xml.matchAll(/<NameValueList>([\s\S]*?)<\/NameValueList>/g)].map((m) => `${tag(m[1], "Name")}: ${[...m[1].matchAll(/<Value>([\s\S]*?)<\/Value>/g)].map((v) => v[1]).join(" / ")}`);
    const desc = tag(xml, "Description") ?? "";
    return NextResponse.json({
      ok: true,
      titel: tag(xml, "Title"),
      status: tag(xml, "ListingStatus"),
      preis: tag(xml, "StartPrice"),
      menge: tag(xml, "Quantity"),
      verkauft: tag(xml, "QuantitySold"),
      sku: tag(xml, "SKU"),
      steuer: tag(xml, "VATDetails") ? tag(xml, "VATPercent") : "keine",
      bild: tag(xml, "GalleryURL") ?? tag(xml, "PictureURL"),
      bilder: [...xml.matchAll(/<PictureURL>([\s\S]*?)<\/PictureURL>/g)].length,
      kategorie: tag(xml, "CategoryName"),
      shopKategorie: tag(xml, "StoreCategoryID"),
      zustand: tag(xml, "ConditionID"),
      versandProfil: tag(tag(xml, "SellerProfiles") ?? "", "ShippingProfileID"),
      rueckgabeProfil: tag(tag(xml, "SellerProfiles") ?? "", "ReturnProfileID"),
      zahlungsProfil: tag(tag(xml, "SellerProfiles") ?? "", "PaymentProfileID"),
      ort: `${tag(xml, "PostalCode") ?? ""} ${tag(xml, "Location") ?? ""}`.trim(),
      bestOffer: tag(xml, "BestOfferEnabled"),
      beschreibungLaenge: desc.length,
      beschreibungAnfang: desc.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 300),
      merkmale: spez,
    });
  } catch (e) {
    return NextResponse.json({ error: "ebay", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
