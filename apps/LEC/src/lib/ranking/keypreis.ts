/**
 * Game Ranking: Key-Preise als Vergleich zum Steam-Preis (Chris 05.12.2026: „von keyforsteam.de immer die aktuellen
 * Key-Preise abrufen, alternativ von Loaded als Benchmark zum aktuellen Steam-Preis“).
 *
 * KeyForSteam (Allkeyshop) liefert über seine Katalog-Schnittstelle das beste aktuelle Key-Angebot je Spiel und den
 * bisherigen Tiefstpreis. Auf der Produktseite stehen alle Angebote (schema.org), daraus kommen Loaded, Steam und
 * Instant Gaming. loaded.com selbst blockt automatische Abrufe, darum der Preis von dort über KeyForSteam.
 * Abruf nur auf Anforderung, Ergebnis 12 Stunden im Speicher.
 */
const UA = { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36" };
const KATALOG = "https://www.allkeyshop.com/api/v2-1-250304/vakrs_catalogv2.php";
const TTL_MS = 12 * 60 * 60 * 1000;
const FELDER = [
  "id",
  "name",
  "link",
  "type",
  "operating_system.id",
  "offers.price",
  "offers.merchant.name",
  "offers.voucher.code",
  "offers.official_offer_reduction_percent",
  "historical_low_offers.price",
  "historical_low_offers.date",
  "historical_low_offers.merchant.name",
].join(",");

export type KeyAngebot = { preis: number; haendler: string };
export type KeyPreis = {
  gefunden: boolean;
  /** Name bei KeyForSteam; weicht er stark vom Steam-Namen ab, ist unsicher gesetzt. */
  name: string | null;
  unsicher: boolean;
  link: string | null;
  bester: (KeyAngebot & { gutschein: string | null; ersparnis: number | null }) | null;
  tiefst: (KeyAngebot & { datum: string }) | null;
  loaded: number | null;
  steam: number | null;
  instantGaming: number | null;
  angebote: number;
  stand: string;
};

type Produkt = {
  name?: string;
  link?: string;
  type?: string;
  operating_system?: { id?: string };
  offers?: { price?: number; merchant?: { name?: string }; voucher?: { code?: string } | null; official_offer_reduction_percent?: number }[];
  historical_low_offers?: { price?: number; date?: string; merchant?: { name?: string } }[];
};

/** Für den Namensvergleich: Kleinbuchstaben, ohne Marken- und Satzzeichen, „40,000“ = „40 000“ = „40K“. */
export function normName(s: string): string {
  return s
    .replace(/[™®©]/g, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/(\d+)[ ,.]?000\b/g, "$1k")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(ii|iii|iv|vi|vii|viii|ix)\b/g, (r) => String(ROEMISCH[r]))
    .trim();
}

const ROEMISCH: Record<string, number> = { ii: 2, iii: 3, iv: 4, vi: 6, vii: 7, viii: 8, ix: 9 };

/** Zweiter Suchversuch: römische Ziffern als Zahl, ohne Satzzeichen („Total War: WARHAMMER III“ → „Total War WARHAMMER 3“). */
export function suchVariante(name: string): string {
  return name
    .replace(/[™®©]/g, "")
    .replace(/\b(II|III|IV|VI|VII|VIII|IX)\b/g, (r) => String(ROEMISCH[r.toLowerCase()]))
    .replace(/[:\-–]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const KEIN_HAUPTSPIEL = /\b(upgrade|dlc|soundtrack|season pass|expansion pass|artbook|bundle|account|xbox|ps4|ps5|playstation|switch)\b/;

/** Passendes PC-Spiel aus den Suchtreffern: erst exakter Name, dann der kürzeste Treffer, der den Namen enthält. */
export function waehleProdukt(produkte: Produkt[], name: string): { p: Produkt; unsicher: boolean } | null {
  const ziel = normName(name);
  const pc = produkte.filter((p) => p.type === "game" && p.operating_system?.id === "pc" && p.name && p.link);
  const exakt = pc.find((p) => normName(p.name!) === ziel);
  if (exakt) return { p: exakt, unsicher: false };
  const nah = pc
    .filter((p) => !KEIN_HAUPTSPIEL.test(normName(p.name!)))
    .filter((p) => {
      const n = normName(p.name!);
      return (n.includes(ziel) || ziel.includes(n)) && Math.abs(n.length - ziel.length) <= 12;
    })
    .sort((a, b) => a.name!.length - b.name!.length);
  return nah[0] ? { p: nah[0], unsicher: true } : null;
}

/** Alle Angebote aus dem schema.org-Block der Produktseite. */
export function angeboteAusSeite(html: string): KeyAngebot[] {
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(m[1]) as { "@type"?: string; offers?: { offers?: { price?: string; seller?: { name?: string } }[] } };
      if (d["@type"] !== "Product") continue;
      return (d.offers?.offers ?? [])
        .map((o) => ({ preis: Number(o.price), haendler: o.seller?.name ?? "" }))
        .filter((o) => Number.isFinite(o.preis) && o.preis > 0 && o.haendler);
    } catch {
      /* nächster Block */
    }
  }
  return [];
}

const minVon = (l: KeyAngebot[], rx: RegExp) => {
  const p = l.filter((o) => rx.test(o.haendler)).map((o) => o.preis);
  return p.length ? Math.min(...p) : null;
};

const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));
let letzter = 0;

/** KeyForSteam blockt schnelle Serien mit 503/429: höchstens ein Abruf pro Sekunde, bei Block zweimal mit Pause nachfassen. */
async function hole(url: string): Promise<Response> {
  for (const pause of [0, 3000, 8000]) {
    if (pause) await warte(pause);
    const luecke = letzter + 1000 - Date.now();
    letzter = Math.max(Date.now(), letzter + 1000);
    if (luecke > 0) await warte(luecke);
    const r = await fetch(url, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (r.ok) return r;
    if (r.status !== 503 && r.status !== 429) throw new Error(`KeyForSteam antwortet ${r.status}`);
  }
  throw new Error("KeyForSteam bremst gerade, bitte in ein paar Minuten nochmal");
}

const cache = new Map<string, { am: number; erg: KeyPreis }>();

export async function keyPreis(name: string, voll: boolean): Promise<KeyPreis> {
  const key = `${normName(name)}|${voll ? 1 : 0}`;
  const c = cache.get(key);
  if (c && Date.now() - c.am < TTL_MS) return c.erg;

  const suche = async (n: string) => {
    const q = new URLSearchParams({
      action: "CatalogV2",
      locale: "de",
      currency: "EUR",
      price_mode: "price_card",
      search_name: n.slice(0, 120),
      sort_field: "popularity",
      sort_order: "desc",
      per_page: "12",
      fields: FELDER,
    });
    return ((await (await hole(`${KATALOG}?${q}`)).json()) as { products?: Produkt[] }).products ?? [];
  };
  let w = waehleProdukt(await suche(name), name);
  const v = suchVariante(name);
  if (!w && v !== name) w = waehleProdukt(await suche(v), name);
  const leer: KeyPreis = { gefunden: false, name: null, unsicher: false, link: null, bester: null, tiefst: null, loaded: null, steam: null, instantGaming: null, angebote: 0, stand: new Date().toISOString() };
  let erg = leer;
  if (w) {
    const o = w.p.offers?.[0];
    const t = w.p.historical_low_offers?.[0];
    erg = {
      ...leer,
      gefunden: true,
      name: w.p.name ?? null,
      unsicher: w.unsicher,
      link: w.p.link ?? null,
      bester: o?.price ? { preis: o.price, haendler: o.merchant?.name ?? "", gutschein: o.voucher?.code ?? null, ersparnis: o.official_offer_reduction_percent || null } : null,
      tiefst: t?.price ? { preis: t.price, haendler: t.merchant?.name ?? "", datum: t.date ?? "" } : null,
    };
    if (voll && w.p.link?.startsWith("https://www.keyforsteam.de/")) {
      const l = angeboteAusSeite(await (await hole(w.p.link)).text());
      erg.angebote = l.length;
      erg.loaded = minVon(l, /^loaded$|cdkeys/i);
      erg.steam = minVon(l, /^steam$/i);
      erg.instantGaming = minVon(l, /instant gaming/i);
    }
  }
  cache.set(key, { am: Date.now(), erg });
  if (cache.size > 2000) cache.delete(cache.keys().next().value as string);
  return erg;
}
