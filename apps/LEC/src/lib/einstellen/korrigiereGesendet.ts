import type { PrismaClient } from "@prisma/client";
import { getAccessToken, EbayError } from "../ebay/oauth";
import { TRADING_URL, tradingHeaders } from "../ebay/trading";
import { buildGetItemVorlage, ladeFotoHoch, pruefeAntwort, xmlEsc } from "../ebay/einstellenEbay";
import { checkAck } from "../ebay/vatTest";
import { parseMerkmale, type Merkmal } from "../ebay/merkmaleKorrigieren";
import { berechneKarten } from "./berechne";
import { deutscherNameAusLec, freiDaten, istFrei, shopKategorieId } from "./entwuerfe";

type FetchFn = typeof fetch;

const tag = (xml: string, name: string): string | null => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? m[1].trim() : null;
};

export interface BildTitelStand {
  titel: string | null;
  preis: string | null;
  menge: string | null;
  bilder: number;
  merkmale: number;
}

export function leseStand(xml: string): BildTitelStand {
  return {
    titel: tag(xml, "Title"),
    preis: tag(xml, "StartPrice"),
    menge: tag(xml, "Quantity"),
    bilder: [...xml.matchAll(/<PictureURL>/g)].length,
    merkmale: [...xml.matchAll(/<NameValueList>/g)].length,
  };
}

/** ReviseItem NUR mit Titel und Bild: Preis, Menge, Merkmale, Profile bleiben unberührt. */
export const buildReviseBildTitel = (itemId: string, titel: string | null, bildUrl: string | null, merkmale: Merkmal[] | null = null) => `<?xml version="1.0" encoding="utf-8"?>
<ReviseItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ErrorLanguage>de_DE</ErrorLanguage>
  <Item>
    <ItemID>${xmlEsc(itemId)}</ItemID>
    ${titel ? `<Title>${xmlEsc(titel)}</Title>` : ""}
    ${bildUrl ? `<PictureDetails><PictureURL>${xmlEsc(bildUrl)}</PictureURL></PictureDetails>` : ""}
    ${merkmale ? `<ItemSpecifics>${merkmale.map((x) => `<NameValueList><Name>${xmlEsc(x.name)}</Name>${x.werte.map((w) => `<Value>${xmlEsc(w)}</Value>`).join("")}</NameValueList>`).join("")}</ItemSpecifics>` : ""}
  </Item>
</ReviseItemRequest>`;

/** ReviseItem für freie Angebote: nur Bilder (alle) und Shop-Kategorie; Titel, Preis, Menge, Merkmale bleiben unberührt. */
export const buildReviseFrei = (itemId: string, bildUrls: string[], shopKategorieId: string | null) => `<?xml version="1.0" encoding="utf-8"?>
<ReviseItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ErrorLanguage>de_DE</ErrorLanguage>
  <Item>
    <ItemID>${xmlEsc(itemId)}</ItemID>
    ${bildUrls.length ? `<PictureDetails>${bildUrls.map((u) => `<PictureURL>${xmlEsc(u)}</PictureURL>`).join("")}</PictureDetails>` : ""}
    ${shopKategorieId ? `<Storefront><StoreCategoryID>${xmlEsc(shopKategorieId)}</StoreCategoryID></Storefront>` : ""}
  </Item>
</ReviseItemRequest>`;

/** Freies Angebot (Konvolut): alle Fotos des Entwurfs und die Shop-Kategorie bei eBay setzen. Davor und danach GetItem: Titel, Preis, Menge und Merkmale müssen gleich bleiben. */
async function korrigiereFrei(prisma: PrismaClient, e: NonNullable<Awaited<ReturnType<PrismaClient["einstellEntwurf"]["findUnique"]>>>, fetchFn: FetchFn, now: Date): Promise<KorrekturGesendet> {
  const token = await getAccessToken(prisma, fetchFn, now);
  const vorher = leseStand(await trading(token, "GetItem", buildGetItemVorlage(e.ebayItemId!), fetchFn));
  const shop = await shopKategorieId(token, e.titel, e.shopKategorie, fetchFn);
  if (!shop.id && shop.pfad) throw new EbayError(`Shop-Kategorie „${shop.pfad}“ gibt es im eBay-Shop nicht: bitte im Cockpit anlegen (Mein eBay > Shop > Kategorien) und erneut korrigieren.`);
  const extra = (() => {
    try {
      return JSON.parse(e.weitereFotos ?? "[]") as string[];
    } catch {
      return [];
    }
  })();
  const bilder: string[] = [await ladeFotoHoch(token, e.titel.slice(0, 60), e.foto!, e.fotoMime ?? "image/jpeg", fetchFn)];
  for (const b64 of extra) bilder.push(await ladeFotoHoch(token, e.titel.slice(0, 60), new Uint8Array(Buffer.from(b64, "base64")), "image/jpeg", fetchFn));
  const hinweise = checkAck(await trading(token, "ReviseItem", buildReviseFrei(e.ebayItemId!, bilder, shop.id), fetchFn));
  const nachher = leseStand(await trading(token, "GetItem", buildGetItemVorlage(e.ebayItemId!), fetchFn));
  const abweichungen: string[] = [];
  if (nachher.titel !== vorher.titel) abweichungen.push(`Titel ${vorher.titel} → ${nachher.titel}`);
  if (nachher.preis !== vorher.preis) abweichungen.push(`Preis ${vorher.preis} → ${nachher.preis}`);
  if (nachher.menge !== vorher.menge) abweichungen.push(`Menge ${vorher.menge} → ${nachher.menge}`);
  if (nachher.merkmale !== vorher.merkmale) abweichungen.push(`Merkmale ${vorher.merkmale} → ${nachher.merkmale}`);
  await prisma.einstellEntwurf.update({ where: { id: e.id }, data: { ebayBildUrl: bilder[0], merkmale: JSON.stringify({ frei: { ...(freiDaten(e.merkmale) ?? {}), weitereBildUrls: bilder.slice(1) } }) } });
  if (abweichungen.length) return { ok: false, meldung: `Korrigiert, aber bitte prüfen: ${abweichungen.join("; ")}` };
  return { ok: true, meldung: `${bilder.length} Foto(s)${shop.pfad ? ` und Shop-Kategorie „${shop.pfad}“` : ""} bei eBay gesetzt (jetzt ${nachher.bilder} Bild(er)); Titel, Preis ${nachher.preis}, Menge ${nachher.menge}, ${nachher.merkmale} Merkmale unverändert.${hinweise.length ? ` Hinweise: ${hinweise.join(" | ")}` : ""}` };
}

/** Neuer Titel: der deutsche Katalogname ersetzt den englischen Namen im Titel (nur wenn er drinsteht, höchstens 80 Zeichen). */
export function titelMitName(titel: string, alterName: string, neuerName: string): string {
  if (!alterName || !neuerName || alterName === neuerName || !titel.includes(alterName)) return titel;
  const neu = titel.replace(alterName, neuerName);
  return neu.length <= 80 ? neu : titel;
}

async function trading(token: string, name: string, body: string, fetchFn: FetchFn): Promise<string> {
  const res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, name), body });
  const xml = await res.text();
  const fehler = pruefeAntwort(name, res.status, xml);
  if (fehler.length && !/<Ack>(Success|Warning)<\/Ack>/.test(xml)) throw new EbayError(fehler.join(" | "));
  return xml;
}

export interface KorrekturGesendet {
  ok: boolean;
  meldung: string;
  titel?: string;
}

/**
 * Bei einem schon eingestellten Entwurf Foto (aus der Datenbank, aufrecht) und Titel (deutscher Katalogname) bei eBay korrigieren.
 * Schutz: davor und danach GetItem; Preis, Menge und Zahl der Merkmale müssen unverändert sein, sonst Fehlermeldung.
 */
export async function korrigiereGesendeten(prisma: PrismaClient, id: string, fetchFn: FetchFn = fetch, now: Date = new Date(), nameVorgabe?: string): Promise<KorrekturGesendet> {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id } });
  if (!e || e.status !== "gesendet" || !e.ebayItemId) return { ok: false, meldung: "Nur für schon eingestellte Entwürfe." };
  if (!e.foto) return { ok: false, meldung: "Kein Foto im Entwurf." };
  if (istFrei(e)) return korrigiereFrei(prisma, e, fetchFn, now);
  const r = (await berechneKarten([{ code: e.code, seltenheit: e.seltenheit ?? "", name: e.name, auflage: e.auflage, zustand: e.zustand, pack: e.pack }])).karten[0] as { name?: string; fehler?: string; schonDa?: { titel: string; letzterVerkauf?: unknown }[] };
  const kat = r.fehler ? "" : String(r.name ?? "");
  const katalogName = nameVorgabe?.trim() ? nameVorgabe.trim() : kat ? (deutscherNameAusLec(kat, e.code, e.seltenheit, r.schonDa ?? []) ?? kat) : "";
  const titelNeu = katalogName ? titelMitName(e.titel, e.name, katalogName) : e.titel;
  const token = await getAccessToken(prisma, fetchFn, now);
  const vorherXml = await trading(token, "GetItem", buildGetItemVorlage(e.ebayItemId), fetchFn);
  const vorher = leseStand(vorherXml);
  // Merkmal „Kartenname“ auf den deutschen Namen setzen (die ganze Liste wird mitgesendet, eBay ersetzt sie als Ganzes).
  const ist = parseMerkmale(vorherXml);
  const soll = katalogName ? ist.map((m) => (/^(kartenname|name)$/i.test(m.name) && m.werte.join("|") !== katalogName ? { ...m, werte: [katalogName] } : m)) : ist;
  const merkmaleGeaendert = soll.some((m, i) => m.werte.join("|") !== ist[i].werte.join("|"));
  const bildUrl = await ladeFotoHoch(token, titelNeu.slice(0, 60), e.foto, e.fotoMime ?? "image/jpeg", fetchFn);
  const hinweise = checkAck(await trading(token, "ReviseItem", buildReviseBildTitel(e.ebayItemId, titelNeu !== vorher.titel ? titelNeu : null, bildUrl, merkmaleGeaendert ? soll : null), fetchFn));
  const nachher = leseStand(await trading(token, "GetItem", buildGetItemVorlage(e.ebayItemId), fetchFn));
  const abweichungen: string[] = [];
  if (nachher.preis !== vorher.preis) abweichungen.push(`Preis ${vorher.preis} → ${nachher.preis}`);
  if (nachher.menge !== vorher.menge) abweichungen.push(`Menge ${vorher.menge} → ${nachher.menge}`);
  if (nachher.merkmale !== vorher.merkmale) abweichungen.push(`Merkmale ${vorher.merkmale} → ${nachher.merkmale}`);
  if (nachher.titel !== titelNeu) abweichungen.push(`Titel bei eBay: ${nachher.titel}`);
  await prisma.einstellEntwurf.update({ where: { id }, data: { titel: titelNeu, name: katalogName || e.name, ebayBildUrl: bildUrl } });
  if (abweichungen.length) return { ok: false, meldung: `Korrigiert, aber bitte prüfen: ${abweichungen.join("; ")}`, titel: titelNeu };
  return { ok: true, meldung: `Foto${titelNeu !== vorher.titel ? ", Titel" : ""}${merkmaleGeaendert ? " und Kartenname" : ""} bei eBay ersetzt; Preis ${nachher.preis}, Menge ${nachher.menge}, ${nachher.merkmale} Merkmale unverändert.${hinweise.length ? ` Hinweise: ${hinweise.join(" | ")}` : ""}`, titel: titelNeu };
}
