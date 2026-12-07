import { SPONSOR_BRAND_PARENTS } from "@/lib/sponsor/sponsor-brand-parents";

/**
 * Sponsor-Wappen (Chris, 22.11.: „generier nur die Sponsorenwappen, die gerade genutzt werden, und bau die auf den
 * Seiten ein“). Ein Wappen je Dachmarke liegt als 96x96-PNG unter `public/sprites/sponsoren/<brandId>.png`
 * (PixelLab, Herkunft in `quellen.json` daneben, bestellt mit `scripts/pixellab-sponsor-wappen.py`).
 *
 * Seit 07.12. (Chris: „ALLE benötigten für die Sponsoren“) hat jede der 200 Dachmarken ein Wappen. Jede Anzeige fragt
 * trotzdem `sponsorWappenPfad` und faellt ohne Wappen (unbekannte ID, alte Vertraege ohne Marke) auf das Monogramm zurueck.
 * Das Wappen traegt keine Schrift (Ausnahme Probe-Wappen `red-stag-energy`, dessen Schrift zum Spielnamen passt);
 * der Name steht immer als Text daneben, damit auf dem Wappen nie etwas anderes steht als im Spiel.
 *
 * Die Liste ist bewusst eine Konstante und kein Dateisystem-Blick: sie wird auch im Browser gebraucht.
 * `tests/sponsor-wappen.test.ts` haelt sie mit den Dateien und mit `quellen.json` deckungsgleich.
 */
export const SPONSOR_WAPPEN_IDS: ReadonlySet<string> = new Set([
  "adidas-sport",
  "adobe-creative",
  "aldi-nordpack",
  "allianz-versicherung",
  "alphasearch-global",
  "amd-semiconductor",
  "american-express",
  "apple-core",
  "asics-running",
  "audi-sport",
  "axel-springer",
  "barclays-bank",
  "basf-chemie",
  "bauhaus-arena",
  "bayer-pharma",
  "beiersdorf-nivea",
  "bertelsmann-content",
  "bmw-motoren",
  "bosch-hausgeraete",
  "brose-fahrzeugteile",
  "canon-imaging",
  "carlsberg-brewery",
  "carrefour-retail",
  "chrysler-motors",
  "cisco-networking",
  "cola-classic",
  "commerzbank-sport",
  "conrad-elektronik",
  "continental-reifen",
  "converse-classics",
  "costco-wholesale",
  "dachser-logistik",
  "danone-dairy",
  "db-schenker-fracht",
  "decathlon-sport",
  "deichmann-schuhe",
  "dekra-pruef",
  "dell-technologies",
  "deutsche-bahn",
  "deutsche-bank",
  "dhl-logistik",
  "dm-drogeriemarkt",
  "douglas-beauty",
  "dr-oetker",
  "dws-investments",
  "edeka-frischemarkt",
  "emirates-airlines",
  "enbw-strom",
  "eon-energie",
  "ergo-versicherung",
  "eurowings-connect",
  "evonik-materials",
  "fedex-express",
  "ferrari-corse",
  "ferrero-suesswaren",
  "fiat-automobili",
  "fischer-duebelwerke",
  "flixnet-media",
  "ford-motor-company",
  "fressnapf-tierbedarf",
  "galeria-kaufhof",
  "general-motors",
  "golden-arches",
  "goodyear-tires",
  "gucci-luxury",
  "guinness-stout",
  "hagebau-united",
  "hannover-rueck",
  "haribo-suesswaren",
  "harley-davidson",
  "heineken-brewery",
  "hella-fahrzeuglicht",
  "henkel-waschmittel",
  "hermes-paket",
  "hilti-befestigung",
  "hm-fashion",
  "honda-engineering",
  "hornbach-co",
  "hp-hardware",
  "hsbc-banking",
  "huawei-networks",
  "hugo-boss",
  "hyundai-motor-group",
  "ibm-watson",
  "ikea-home",
  "infineon-chips",
  "intel-processors",
  "jaguar-land-rover",
  "johnson-health",
  "jpmorgan-chase",
  "kaufland-gruppe",
  "kelloggs-cereals",
  "kia-motors",
  "knorr-bremssysteme",
  "kuehne-nagel-fracht",
  "kuka-automation",
  "lamborghini-automobili",
  "leica-kamera",
  "lenovo-computing",
  "levis-jeans",
  "lg-electronics",
  "lidl-plus",
  "linde-gases",
  "lindt-schokolade",
  "loreal-cosmetics",
  "lufthansa-sky",
  "mahle-motoren",
  "man-truck",
  "mars-confectionery",
  "mastercard-payments",
  "mazda-motor",
  "mediamarkt-saturn",
  "mercedes-mobilitaet",
  "metaworld-social",
  "metro-grosshandel",
  "michelin-reifen",
  "microsoft-dynamics",
  "miele-hausgeraete",
  "montblanc-writing",
  "muenchener-rueck",
  "nestle-nutrition",
  "netto-markendiscount",
  "new-balance-running",
  "nike-just-do-it",
  "nike-just-win",
  "nissan-motor",
  "nvidia-graphics",
  "o2-telefonica",
  "obi-baumarkt",
  "opel-motors",
  "oracle-enterprise",
  "otto-versand",
  "panasonic-systems",
  "paypal-payments",
  "penny-markt",
  "pepsico-beverages",
  "peugeot-automobiles",
  "pfizer-pharma",
  "philips-healthtech",
  "pirelli-tyres",
  "porsche-holding",
  "procter-gamble",
  "prosieben-media",
  "puma-athletica",
  "qatar-sky",
  "rainforest-commerce",
  "recaro-sitze",
  "red-stag-energy",
  "reebok-athletics",
  "renault-mobility",
  "rewe-united",
  "ritter-sport",
  "rolex-timepieces",
  "rossmann-drogerie",
  "rtl-deutschland",
  "rwe-power-partner",
  "salesforce-crm",
  "samsung-electronics",
  "santander-bank-partner",
  "sap-business",
  "schaeffler-antrieb",
  "sennheiser-audio",
  "shell-energy",
  "siemenswerk",
  "skoda-auto",
  "sky-deutschland-sport",
  "sony-entertainment",
  "sparkassen-allianz",
  "starbucks-coffee",
  "stihl-motorgeraete",
  "talanx-gruppe",
  "tchibo-kaffee",
  "telekom-mobil",
  "teslara-motors",
  "thyssen-stahl",
  "toom-werkstadt",
  "total-energies",
  "toyota-way",
  "trumpf-lasertechnik",
  "ubs-wealth",
  "under-armour-gear",
  "unilever-brands",
  "uniper-finance",
  "uniqlo-basics",
  "ups-brown",
  "viessmann-waerme",
  "visa-worldwide",
  "vodafone-arena",
  "volkswagen-gruppe",
  "volvo-safety",
  "walmart-stores",
  "wdr-sport",
  "webasto-comfort",
  "wuerth-handwerk",
  "xiaomi-mobile",
  "zalando-fashion",
  "zara-fashion",
  "zeiss-optik",
  "zf-getriebe",
  "zurich-insurance",
]);

export const SPONSOR_WAPPEN_ORDNER = "/sprites/sponsoren";

/** Dachmarke aus einer Marken-ID; `sponsorBrandId` traegt die Variante hinter einem Doppelpunkt. */
function dachmarkenId(brandId: string | null | undefined): string | null {
  if (!brandId) return null;
  const id = brandId.split(":")[0]?.trim();
  return id ? id : null;
}

/** Pfad des Wappens einer Dachmarke, oder `null`, wenn es (noch) keines gibt: dann zeigt die Seite das Monogramm. */
export function sponsorWappenPfad(brandId: string | null | undefined): string | null {
  const id = dachmarkenId(brandId);
  return id && SPONSOR_WAPPEN_IDS.has(id) ? `${SPONSOR_WAPPEN_ORDNER}/${id}.png` : null;
}

const DACHMARKE_NACH_NAME = new Map(SPONSOR_BRAND_PARENTS.map((parent) => [parent.name, parent.id]));

/**
 * Wappen zu einem Angebot oder Vertrag. Vorrang hat die `sponsorParentBrandId`, dann die `sponsorBrandId`
 * (Dachmarke vor dem Doppelpunkt), zuletzt der Name (alte Vertraege ohne Marken-ID).
 */
export function sponsorWappenPfadFuer(
  quelle: { sponsorParentBrandId?: string | null; sponsorBrandId?: string | null; name?: string | null } | null | undefined,
): string | null {
  if (!quelle) return null;
  return (
    sponsorWappenPfad(quelle.sponsorParentBrandId) ??
    sponsorWappenPfad(quelle.sponsorBrandId) ??
    sponsorWappenPfad(quelle.name ? DACHMARKE_NACH_NAME.get(quelle.name) : null)
  );
}

/** Rueckfall ohne Wappen: bis zu zwei Anfangsbuchstaben des Namens. */
export function sponsorMonogramm(name: string | null | undefined): string {
  return (
    (name ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((teil) => teil[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}
