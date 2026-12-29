import type { Artikelmerkmale } from "../einstellen/artikelmerkmale";
import { EbayError } from "./oauth";
import { TRADING_URL, tradingHeaders } from "./trading";
import { checkAck } from "./vatTest";
import { umsatzsteuerAm } from "../tax/regime";

/**
 * Neues Angebot bei eBay anlegen (Chris 27.12.2026: „Karten nach Freigabe einstellen“). Trading-API:
 * `UploadSiteHostedPictures` (Foto), `VerifyAddFixedPriceItem` (Prüfaufruf mit Gebührenanzeige, legt nichts an) und `AddFixedPriceItem`.
 * Kategorie, Versand-/Rückgabe-/Zahlungsrichtlinie, Ort, Versandzeit, Beschreibung und Zustand kommen aus einem bestehenden aktiven Angebot
 * („Vorlage“, nur gelesen per `GetItem`); bestehende Angebote werden nie verändert. Reine Bau-/Lesefunktionen sind getestet, die Aufrufe laufen
 * nur auf ausdrückliche Freigabe in der Oberfläche.
 */

type FetchFn = typeof fetch;

export const xmlEsc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
function tag(xml: string, name: string): string | null {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? unesc(m[1].trim()) : null;
}
function block(xml: string, name: string): string {
  return new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml)?.[1] ?? "";
}

export interface Vorlage {
  itemId: string;
  titel: string;
  kategorieId: string;
  kategorieName: string | null;
  conditionId: string | null;
  conditionDescriptors: { name: string; wert: string }[];
  country: string | null;
  currency: string | null;
  location: string | null;
  postalCode: string | null;
  dispatchTimeMax: string | null;
  versandProfil: { id: string; name: string | null } | null;
  rueckgabeProfil: { id: string; name: string | null } | null;
  zahlungsProfil: { id: string; name: string | null } | null;
  beschreibung: string;
  merkmale: { name: string; werte: string[] }[];
  sku: string | null;
  vatPercent: number | null;
  businessSeller: boolean | null;
  shopKategorieId: string | null;
}

const profil = (sp: string, outer: string, idTag: string, nameTag: string) => {
  const b = block(sp, outer);
  const id = tag(b, idTag);
  return id ? { id, name: tag(b, nameTag) } : null;
};

/** Wertet eine GetItem-Antwort als Vorlage aus. Wirft bei Fehler oder wenn Pflichtteile (Kategorie, Versandrichtlinie) fehlen. */
export function parseVorlage(xml: string): Vorlage {
  checkAck(xml);
  const item = block(xml, "Item");
  const itemId = tag(item, "ItemID") ?? "";
  const kategorieId = tag(block(item, "PrimaryCategory"), "CategoryID");
  if (!kategorieId) throw new EbayError("Vorlage-Angebot hat keine Kategorie.");
  const sp = block(item, "SellerProfiles");
  const vat = block(item, "VATDetails");
  const merkmale = [...block(item, "ItemSpecifics").matchAll(/<NameValueList(?:\s[^>]*)?>([\s\S]*?)<\/NameValueList>/g)].map((m) => ({
    name: tag(m[1], "Name") ?? "",
    werte: [...m[1].matchAll(/<Value>([\s\S]*?)<\/Value>/g)].map((v) => unesc(v[1].trim())),
  }));
  const deskr = [...block(item, "ConditionDescriptors").matchAll(/<ConditionDescriptor(?:\s[^>]*)?>([\s\S]*?)<\/ConditionDescriptor>/g)].map((m) => ({
    name: tag(m[1], "Name") ?? "",
    wert: tag(m[1], "Value") ?? "",
  }));
  const v = {
    itemId,
    titel: tag(item, "Title") ?? "",
    kategorieId,
    kategorieName: tag(block(item, "PrimaryCategory"), "CategoryName"),
    conditionId: tag(item, "ConditionID"),
    conditionDescriptors: deskr.filter((d) => d.name && d.wert),
    country: tag(item, "Country"),
    currency: tag(item, "Currency"),
    location: tag(item, "Location"),
    postalCode: tag(item, "PostalCode"),
    dispatchTimeMax: tag(item, "DispatchTimeMax"),
    versandProfil: profil(sp, "SellerShippingProfile", "ShippingProfileID", "ShippingProfileName"),
    rueckgabeProfil: profil(sp, "SellerReturnProfile", "ReturnProfileID", "ReturnProfileName"),
    zahlungsProfil: profil(sp, "SellerPaymentProfile", "PaymentProfileID", "PaymentProfileName"),
    beschreibung: tag(item, "Description") ?? "",
    merkmale,
    sku: tag(item, "SKU"),
    vatPercent: tag(vat, "VATPercent") != null && Number.isFinite(Number(tag(vat, "VATPercent"))) ? Number(tag(vat, "VATPercent")) : null,
    businessSeller: tag(vat, "BusinessSeller") == null ? null : tag(vat, "BusinessSeller") === "true",
    shopKategorieId: /<Storefront[^>]*>[\s\S]*?<StoreCategoryID>(\d+)<\/StoreCategoryID>/.exec(item)?.[1] ?? null,
  } satisfies Vorlage;
  const fehlt: string[] = [];
  if (!v.versandProfil) fehlt.push("Versandrichtlinie");
  if (!v.rueckgabeProfil) fehlt.push("Rückgaberichtlinie");
  if (!v.zahlungsProfil) fehlt.push("Zahlungsrichtlinie");
  if (fehlt.length) throw new EbayError(`Vorlage-Angebot ${itemId} nutzt keine Geschäftsrichtlinien (${fehlt.join(", ")} fehlt). Ein anderes Vorlage-Angebot wählen.`);
  return v;
}

export const buildGetItemVorlage = (itemId: string) => `<?xml version="1.0" encoding="utf-8"?>
<GetItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ItemID>${xmlEsc(itemId)}</ItemID>
  <DetailLevel>ReturnAll</DetailLevel>
  <IncludeItemSpecifics>true</IncludeItemSpecifics>
</GetItemRequest>`;

/** eBay-Kartenzustand → Wert der Zustandsangabe 40001 (Kategorie 183454, „Nicht graduiert“). */
export const ZUSTAND_WERT: Record<string, string> = {
  "Near Mint oder besser": "400010",
  "Leicht bespielt (Excellent)": "400015",
  "Mäßig bespielt (Very Good)": "400016",
  "Stark bespielt (Poor)": "400017",
};

/** Konstante Merkmale (Namen aus Chris' echten Angeboten), die mit dem Wert der Vorlage übernommen werden, wenn wir keinen eigenen haben. */
const KONSTANT = /^(spiel|hersteller|material|altersempfehlung|vintage|bewertet|mit autogramm|ursprungsland|herstellungsland.*|oberflächeneffekt)$/i;

/** YGOPRODeck-Monstertyp (englisch) → deutscher Name wie in Chris' Angeboten. */
const MONSTERTYP: Record<string, string> = {
  dragon: "Drache", warrior: "Krieger", spellcaster: "Hexer", fiend: "Unterweltler", machine: "Maschine", beast: "Bestie", "beast-warrior": "Bestien-Krieger",
  "winged beast": "Geflügeltes Ungeheuer", fairy: "Fee", zombie: "Zombie", psychic: "Psi", thunder: "Donner", aqua: "Aqua", pyro: "Pyro", rock: "Fels",
  plant: "Pflanze", insect: "Insekt", fish: "Fisch", "sea serpent": "Seeschlange", reptile: "Reptil", dinosaur: "Dinosaurier", "divine-beast": "Göttliche Bestie",
  wyrm: "Wyrm", cyberse: "Cyberse", "creator-god": "Schöpfergott", illusion: "Illusion",
};
const KARTENTYP: [RegExp, string][] = [
  [/spell/i, "Zauber"], [/trap/i, "Falle"], [/pendulum/i, "Pendel"], [/fusion/i, "Fusion"], [/synchro/i, "Synchro"], [/xyz/i, "Xyz"], [/link/i, "Link"],
  [/ritual/i, "Ritual"], [/effect/i, "Effekt"], [/normal/i, "Normal"], [/monster/i, "Effekt"],
];
const KARTENZUSTAND_LABEL: Record<string, string> = { "Near Mint oder besser": "Nahezu neuwertig oder besser (Near Mint or Better)" };

export type MerkmalWert = string | string[];

/** Artikelmerkmale für das Angebot: Namen und Reihenfolge der Vorlage, Werte aus unseren Kartendaten; fehlende Werte bleiben weg. */
export function merkmaleFuerAngebot(vorlage: Pick<Vorlage, "merkmale">, m: Artikelmerkmale): { gesetzt: { name: string; wert: MerkmalWert }[]; ohneWert: string[] } {
  const eigen = (n: string): MerkmalWert | null => {
    const k = n.toLowerCase();
    if (/^kartenzustand$/.test(k)) return KARTENZUSTAND_LABEL[m.ebayZustand.kartenzustand] ?? null;
    if (/zustand/.test(k)) return null;
    if (/^besonderheiten$/.test(k)) return m.auflage === "1. Auflage" ? ["1. Auflage", "1st Edition"] : null;
    if (/kartenname|^name$/.test(k)) return m.kartenname;
    if (/kartennummer|^nummer$|setnummer|set-code|kartencode/.test(k)) return m.kartennummer;
    if (/^set$|erweiterung/.test(k)) return m.set;
    if (/seltenheit|rarität|raritaet/.test(k)) return m.seltenheit;
    if (/sprache/.test(k)) return m.sprache;
    if (/auflage/.test(k)) return m.auflage;
    if (/^kartentyp|karten-typ/.test(k)) return m.kartentyp ? KARTENTYP.find(([re]) => re.test(m.kartentyp!))?.[1] ?? null : null;
    if (/attribut/.test(k)) return m.attribut;
    if (/monster|kreatur/.test(k)) return m.monstertyp ? MONSTERTYP[m.monstertyp.toLowerCase()] ?? null : null;
    if (/stufe|level/.test(k)) return m.stufe != null ? String(m.stufe) : null;
    if (/^angriff|^atk/.test(k)) return m.atk != null ? String(m.atk) : null;
    if (/^verteidigung|^def/.test(k)) return m.def != null ? String(m.def) : null;
    return null;
  };
  const gesetzt: { name: string; wert: MerkmalWert }[] = [];
  const ohneWert: string[] = [];
  for (const v of vorlage.merkmale) {
    if (!v.name) continue;
    const wert = eigen(v.name) ?? (KONSTANT.test(v.name) ? (v.werte.length > 1 ? v.werte : v.werte[0] ?? null) : null);
    if (wert && (typeof wert === "string" || wert.length)) gesetzt.push({ name: v.name, wert });
    else ohneWert.push(v.name);
  }
  return { gesetzt, ohneWert };
}

/**
 * Merkmale für ein freies Angebot (Konvolut, anderes Spiel): nur, was im Entwurf steht (Name wie in der Vorlage, ohne Groß-/Kleinschreibung).
 * Der Kartenzustand kommt aus dem Entwurf. Nichts wird aus dem Yu-Gi-Oh!-Vorlageangebot übernommen (Hersteller, Ursprungsland, Oberflächeneffekt …);
 * nur neutrale Konstanten (Material, Altersempfehlung, Vintage, bewertet, Autogramm) bleiben wie in der Vorlage.
 */
export function merkmaleFuerFrei(vorlage: Pick<Vorlage, "merkmale">, eigene: Record<string, string>, kartenzustandEbay: string): { gesetzt: { name: string; wert: MerkmalWert }[]; ohneWert: string[] } {
  const map = new Map(Object.entries(eigene).map(([k, v]) => [k.toLowerCase(), v]));
  const NEUTRAL = /^(material|altersempfehlung|vintage|bewertet|mit autogramm)$/i;
  const gesetzt: { name: string; wert: MerkmalWert }[] = [];
  const ohneWert: string[] = [];
  for (const v of vorlage.merkmale) {
    if (!v.name) continue;
    const k = v.name.toLowerCase();
    let wert: MerkmalWert | null = map.get(k) ?? null;
    if (!wert && /^kartenzustand$/.test(k)) wert = KARTENZUSTAND_LABEL[kartenzustandEbay] ?? null;
    if (!wert && NEUTRAL.test(v.name)) wert = v.werte.length > 1 ? v.werte : v.werte[0] ?? null;
    if (wert && (typeof wert === "string" || wert.length)) gesetzt.push({ name: v.name, wert });
    else ohneWert.push(v.name);
  }
  return { gesetzt, ohneWert };
}

export interface AngebotsDaten {
  titel: string;
  preis: number;
  menge: number;
  /** Zustand der Karte in unserer Schreibweise, z. B. „Near Mint oder besser“. */
  kartenzustand: string;
  beschreibung: string | null;
  bildUrl: string;
  /** Weitere Bilder (nur freie Angebote), nach dem Hauptbild. */
  weitereBildUrls?: string[];
  steuersatz: "19" | "keine";
  /** Preisvorschlag (Best Offer) erlauben; nur bei freien Angeboten (Konvolut), Einzelkarten bleiben ohne. */
  preisvorschlag?: boolean;
  shopKategorieId: string | null;
  merkmale: { name: string; wert: MerkmalWert }[];
  /** SKU des bestehenden Billbee-Artikels (damit Billbee das Angebot dem Artikel zuordnet, kein Doppelartikel). */
  sku?: string | null;
  /** Idempotenzschlüssel (32 Hexzeichen): eBay legt dasselbe Angebot nie zweimal an. */
  uuid: string;
}

export function preisText(p: number): string {
  return p.toFixed(2);
}

/**
 * Umsatzsteuer-Angabe am Angebot: Bis 31.12.2026 ist Chris Kleinunternehmer, dann geht NIE ein VATDetails an eBay (auch nicht beim Prüfaufruf).
 * Der Topf 19 % bleibt am Entwurf vorgemerkt, die Umstellung der Angebote zum 1.1. macht `lib/tax/ebayVat.ts` (Soll aus den Losen).
 */
export function vatAngabeAm(steuersatz: "19" | "keine", jetzt: Date): string {
  if (steuersatz !== "19" || !umsatzsteuerAm(jetzt)) return "";
  return `<VATDetails><BusinessSeller>true</BusinessSeller><VATPercent>19</VATPercent><RestrictedToBusiness>false</RestrictedToBusiness></VATDetails>`;
}

export function buildAddItem(v: Vorlage, d: AngebotsDaten, verify: boolean, jetzt: Date = new Date()): string {
  const call = verify ? "VerifyAddFixedPriceItem" : "AddFixedPriceItem";
  const zustandWert = ZUSTAND_WERT[d.kartenzustand];
  const deskr = v.conditionDescriptors.length
    ? v.conditionDescriptors.map((c) => (c.name === "40001" && zustandWert ? { ...c, wert: zustandWert } : c))
    : zustandWert
      ? [{ name: "40001", wert: zustandWert }]
      : [];
  const shop = d.shopKategorieId ? `<Storefront><StoreCategoryID>${xmlEsc(d.shopKategorieId)}</StoreCategoryID></Storefront>` : "";
  const vat = vatAngabeAm(d.steuersatz, jetzt);
  return `<?xml version="1.0" encoding="utf-8"?>
<${call}Request xmlns="urn:ebay:apis:eBLBaseComponents">
  <ErrorLanguage>de_DE</ErrorLanguage>
  <WarningLevel>High</WarningLevel>
  <Item>
    <Title>${xmlEsc(d.titel)}</Title>
    <Description>${xmlEsc(d.beschreibung ?? v.beschreibung)}</Description>
    <PrimaryCategory><CategoryID>${xmlEsc(v.kategorieId)}</CategoryID></PrimaryCategory>
    <StartPrice>${preisText(d.preis)}</StartPrice>
    <Quantity>${Math.max(1, Math.floor(d.menge))}</Quantity>
    <ListingType>FixedPriceItem</ListingType>
    <ListingDuration>GTC</ListingDuration>
    <Country>${xmlEsc(v.country ?? "DE")}</Country>
    <Currency>${xmlEsc(v.currency ?? "EUR")}</Currency>
    <Location>${xmlEsc(v.location ?? "")}</Location>
    <PostalCode>${xmlEsc(v.postalCode ?? "")}</PostalCode>
    <DispatchTimeMax>${xmlEsc(v.dispatchTimeMax ?? "1")}</DispatchTimeMax>
    ${v.conditionId ? `<ConditionID>${xmlEsc(v.conditionId)}</ConditionID>` : ""}
    ${deskr.length ? `<ConditionDescriptors>${deskr.map((c) => `<ConditionDescriptor><Name>${xmlEsc(c.name)}</Name><Value>${xmlEsc(c.wert)}</Value></ConditionDescriptor>`).join("")}</ConditionDescriptors>` : ""}
    <PictureDetails>${[d.bildUrl, ...(d.weitereBildUrls ?? [])].map((u) => `<PictureURL>${xmlEsc(u)}</PictureURL>`).join("")}</PictureDetails>
    <ItemSpecifics>${d.merkmale.map((x) => `<NameValueList><Name>${xmlEsc(x.name)}</Name>${(Array.isArray(x.wert) ? x.wert : [x.wert]).map((w) => `<Value>${xmlEsc(w)}</Value>`).join("")}</NameValueList>`).join("")}</ItemSpecifics>
    <SellerProfiles>
      <SellerShippingProfile><ShippingProfileID>${xmlEsc(v.versandProfil!.id)}</ShippingProfileID></SellerShippingProfile>
      <SellerReturnProfile><ReturnProfileID>${xmlEsc(v.rueckgabeProfil!.id)}</ReturnProfileID></SellerReturnProfile>
      <SellerPaymentProfile><PaymentProfileID>${xmlEsc(v.zahlungsProfil!.id)}</PaymentProfileID></SellerPaymentProfile>
    </SellerProfiles>
    <BestOfferDetails><BestOfferEnabled>${d.preisvorschlag ? "true" : "false"}</BestOfferEnabled></BestOfferDetails>
    ${vat}
    ${shop}
    ${d.sku ? `<SKU>${xmlEsc(d.sku)}</SKU>` : ""}
    <UUID>${xmlEsc(d.uuid)}</UUID>
  </Item>
</${call}Request>`;
}

export interface Gebuehr {
  name: string;
  betrag: number;
}

/** Gebühren aus der Antwort des Prüfaufrufs (nur Posten über 0). */
export function parseGebuehren(xml: string): { posten: Gebuehr[]; summe: number } {
  const fees = block(xml, "Fees");
  const alle = [...fees.matchAll(/<Name>([^<]+)<\/Name>\s*<Fee currencyID="[A-Z]+">([\d.]+)<\/Fee>/g)].map((m) => ({ name: unesc(m[1]), betrag: Number(m[2]) }));
  // „ListingFee“ ist bei eBay die Gesamtsumme der Einstellgebühren und enthält InsertionFee und Optionen (Trading-API AddItem, Beispiel in KB 958):
  // beides zu addieren zählt doppelt. Gilt ListingFee, ist sie die Summe, die übrigen Zeilen sind nur die Aufschlüsselung.
  const gesamt = alle.find((p) => p.name === "ListingFee");
  const posten = alle.filter((p) => p.betrag > 0);
  const summe = gesamt ? gesamt.betrag : posten.reduce((s, p) => s + p.betrag, 0);
  return { posten: gesamt ? posten.filter((p) => p.name !== "ListingFee") : posten, summe: Math.round(summe * 100) / 100 };
}

/** Warnungen (Ack Warning) einer Antwort als lesbare Texte. */
export function parseWarnungen(xml: string): string[] {
  return [...xml.matchAll(/<Errors>([\s\S]*?)<\/Errors>/g)]
    .filter((m) => tag(m[1], "SeverityCode") === "Warning")
    .map((m) => `${tag(m[1], "ErrorCode") ?? "?"}: ${tag(m[1], "LongMessage") ?? tag(m[1], "ShortMessage") ?? ""}`);
}

/** Alle Fehlertexte einer Antwort (für eine verständliche Meldung bei Ack Failure). */
export function parseFehler(xml: string): string[] {
  return [...xml.matchAll(/<Errors>([\s\S]*?)<\/Errors>/g)]
    .filter((m) => tag(m[1], "SeverityCode") === "Error")
    .map((m) => `${tag(m[1], "ErrorCode") ?? "?"}: ${tag(m[1], "LongMessage") ?? tag(m[1], "ShortMessage") ?? ""}`);
}

async function post(token: string, name: string, body: string, fetchFn: FetchFn): Promise<string> {
  let res: Response;
  try {
    res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, name), body });
  } catch (e) {
    throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`);
  }
  const text = await res.text();
  if (!res.ok && !text.includes("<Ack>")) throw new EbayError(`eBay antwortet bei ${name} mit Fehler ${res.status}: ${antwortAuszug(text)}`, res.status);
  if (name !== "AddFixedPriceItem") pruefeAntwort(name === "VerifyAddFixedPriceItem" ? "VerifyAddFixedPriceItem (Prüfaufruf)" : name, res.status, text);
  return text;
}

/** Kurzer Auszug einer Antwort für Fehlermeldungen (ohne Token, auf eine Zeile gekürzt). */
export function antwortAuszug(text: string): string {
  const t = text.replace(/<\?xml[^>]*\?>/g, "").replace(/\s+/g, " ").replace(/IAF[^\s<"]{20,}/g, "…").trim();
  return t ? t.slice(0, 400) : "leere Antwort";
}

/** checkAck mit Schritt, HTTP-Status und echtem eBay-Text. Ohne lesbare Fehlerliste kommt ein Auszug der Antwort. */
export function pruefeAntwort(schritt: string, status: number, xml: string): string[] {
  try {
    return checkAck(xml);
  } catch (e) {
    const alle = parseFehler(xml);
    const text = alle.length ? alle.join(" | ") : e instanceof Error && e.message !== "unbekannte Antwort" && !/unbekannte Antwort/.test(e.message) ? e.message : `keine lesbare Fehlermeldung, Antwort: ${antwortAuszug(xml)}`;
    throw new EbayError(`eBay meldet bei ${schritt} (HTTP ${status}) einen Fehler: ${text}`);
  }
}

export async function holeVorlage(token: string, itemId: string, fetchFn: FetchFn = fetch): Promise<Vorlage> {
  const xml = await post(token, "GetItem", buildGetItemVorlage(itemId), fetchFn);
  return parseVorlage(xml);
}

/** Prüfaufruf: legt nichts an, liefert Gebühren und Warnungen. Wirft mit allen Fehlertexten von eBay. */
export async function pruefeAngebot(token: string, v: Vorlage, d: AngebotsDaten, fetchFn: FetchFn = fetch): Promise<{ gebuehren: { posten: Gebuehr[]; summe: number }; warnungen: string[] }> {
  const xml = await post(token, "VerifyAddFixedPriceItem", buildAddItem(v, d, true), fetchFn);
  return { gebuehren: parseGebuehren(xml), warnungen: parseWarnungen(xml) };
}

/** Wirklich einstellen. Gibt die Angebotsnummer zurück. Bei doppeltem UUID (schon angelegt) kommt die vorhandene Nummer zurück. */
export async function stelleEin(token: string, v: Vorlage, d: AngebotsDaten, fetchFn: FetchFn = fetch): Promise<{ itemId: string; warnungen: string[]; schonAngelegt: boolean }> {
  const xml = await post(token, "AddFixedPriceItem", buildAddItem(v, d, false), fetchFn);
  const id = tag(xml, "ItemID");
  const ack = tag(xml, "Ack");
  if ((ack === "Success" || ack === "Warning") && id) return { itemId: id, warnungen: parseWarnungen(xml), schonAngelegt: false };
  // 21919003: UUID schon benutzt, eBay nennt dann die vorhandene Nummer.
  const doppelt = /UUID/i.test(xml) && /<ItemID>(\d{9,15})<\/ItemID>/.exec(xml)?.[1];
  if (doppelt) return { itemId: doppelt, warnungen: [], schonAngelegt: true };
  const alle = parseFehler(xml);
  throw new EbayError(alle.length ? `eBay hat das Angebot nicht angelegt: ${alle.join(" | ")}` : "eBay hat das Angebot nicht angelegt (unbekannte Antwort).");
}

export function buildUploadXml(name: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<UploadSiteHostedPicturesRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <PictureName>${xmlEsc(name)}</PictureName>
  <PictureSet>Supersize</PictureSet>
</UploadSiteHostedPicturesRequest>`;
}

/**
 * Foto zu eBay hochladen. Erst die Trading-API (`UploadSiteHostedPictures`); antwortet sie mit Fehler (am 28.12. kam HTTP 404 „Resource not found“),
 * folgt die Media API (`create_image_from_file`, Scope sell.inventory). Gibt die https-Adresse zurück; beide Fehlertexte stehen in der Meldung.
 */
export async function ladeFotoHoch(token: string, name: string, bytes: Uint8Array, mime: string, fetchFn: FetchFn = fetch): Promise<string> {
  try {
    return await ladeFotoTrading(token, name, bytes, mime, fetchFn);
  } catch (e1) {
    const m1 = e1 instanceof Error ? e1.message : String(e1);
    try {
      return await ladeFotoMedia(token, bytes, mime, fetchFn);
    } catch (e2) {
      throw new EbayError(`${m1} | Ersatzweg Media API: ${e2 instanceof Error ? e2.message : String(e2)}`);
    }
  }
}

const MEDIA_URL = "https://apim.ebay.com/commerce/media/v1_beta/image";

async function ladeFotoMedia(token: string, bytes: Uint8Array, mime: string, fetchFn: FetchFn): Promise<string> {
  const fd = new FormData();
  fd.append("image", new Blob([bytes as BlobPart], { type: mime }), "foto.jpg");
  const res = await fetchFn(`${MEDIA_URL}/create_image_from_file`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
  const text = await res.text();
  if (res.status !== 201 && !res.ok) throw new EbayError(`Media API create_image_from_file HTTP ${res.status}: ${antwortAuszug(text)}`);
  let imageUrl: string | null = null;
  try {
    imageUrl = (JSON.parse(text) as { imageUrl?: string }).imageUrl ?? null;
  } catch {
    imageUrl = null;
  }
  if (!imageUrl) {
    const loc = res.headers.get("location");
    if (!loc) throw new EbayError(`Media API HTTP ${res.status} ohne Bildadresse: ${antwortAuszug(text)}`);
    const g = await fetchFn(loc, { headers: { Authorization: `Bearer ${token}` } });
    const gt = await g.text();
    try {
      imageUrl = (JSON.parse(gt) as { imageUrl?: string }).imageUrl ?? null;
    } catch {
      imageUrl = null;
    }
    if (!imageUrl) throw new EbayError(`Media API: Bild angelegt, aber keine Adresse (HTTP ${g.status}): ${antwortAuszug(gt)}`);
  }
  return imageUrl.replace(/^http:/, "https:");
}

async function ladeFotoTrading(token: string, name: string, bytes: Uint8Array, mime: string, fetchFn: FetchFn): Promise<string> {
  const fd = new FormData();
  fd.append("XML Payload", new Blob([buildUploadXml(name)], { type: "text/xml; charset=utf-8" }));
  fd.append("image", new Blob([bytes as BlobPart], { type: mime }), "foto.jpg");
  const h = { ...tradingHeaders(token, "UploadSiteHostedPictures") } as Record<string, string>;
  delete h["Content-Type"];
  let res: Response;
  try {
    res = await fetchFn(TRADING_URL, { method: "POST", headers: h, body: fd });
  } catch (e) {
    throw new EbayError(`Foto-Upload zu eBay fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`);
  }
  const xml = await res.text();
  pruefeAntwort("UploadSiteHostedPictures (Foto-Upload)", res.status, xml);
  const url = tag(xml, "FullURL");
  if (!url) throw new EbayError("eBay hat keine Foto-Adresse geliefert.");
  return url.replace(/^http:/, "https:");
}
