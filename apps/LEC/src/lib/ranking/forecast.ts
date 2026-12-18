/**
 * Game Ranking: Game Forecast und Steam-Wunschliste (Chris 05.12.2026: „Spiele, die aktuell erschienen sind oder
 * demnächst rauskommen, als Game Forecast mit Release-Datum“ und „über Steam müsstest du auch an meine Wishlist kommen“).
 *
 * Quellen, alle ohne Schlüssel und kostenlos:
 *  - Steam-Suche „beliebt & bald erhältlich“, „meistgewünscht“ (kommende Spiele weiter in der Zukunft) und
 *    „beliebte Neuerscheinungen“ (nur Spiele, category1=998)
 *  - IStoreBrowseService/GetItems für Datum, Reviews, Preis, Bild, Tags, Koop-Kategorien
 *  - IWishlistService/GetWishlist (nur öffentliche Wunschlisten), Profil-URL über ?xml=1 aufgelöst
 * Ergebnis wird 6 Stunden im Speicher gehalten.
 */
const UA = {
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
  Cookie: "birthtime=0; lastagecheckage=1-0-1990; wants_mature_content=1",
};
const TTL_MS = 6 * 60 * 60 * 1000;
const NEU_TAGE = 90;

/** Steam-Kategorien: 9 Koop, 38 Online-Koop, 39 Splitscreen-Koop, 48 LAN-Koop. */
const KOOP_ONLINE = new Set([38]);
const KOOP_LOKAL = new Set([9, 39, 48]);

export type ForecastSpiel = {
  appid: number;
  name: string;
  /** Release als Unix-Sekunden; bei unscharfen Terminen der Steam-Platzhalter. */
  release: number | null;
  /** Wie Steam das Datum zeigt: date_full, date_month, date_quarter, date_year, text_comingsoon. */
  genauigkeit: string;
  kommend: boolean;
  earlyAccess: boolean;
  positiv: number;
  negativ: number;
  preis: string | null;
  rabatt: number;
  bild: string | null;
  tags: string[];
  kurz: string;
  koop: "online" | "lokal" | null;
  /** Controller laut Steam: volle (28) oder teilweise (18) Unterstützung; für Ramona, die mit Controller spielt. */
  controller?: "voll" | "teil" | null;
  quellen: ("kommend" | "neu" | "wunsch")[];
  /** Hype 0 bis 100 (Chris 06.12.2026: „wie groß ist der Hype“), siehe hypeWert. */
  hype: number;
  /** Woran der Hype festgemacht ist, z. B. „Platz 12 der meistgewünschten Spiele“. */
  hypeText: string;
  /** Steam-Inhaltskennung „nur für Erwachsene“ (3) oder „häufige Nacktheit“ (4): fliegt raus, außer es steht auf der Wishlist. */
  erwachsen: boolean;
  wunschPrio: number | null;
  /** Wann auf die Wunschliste gesetzt (Unix-Sekunden). */
  wunschSeit: number | null;
};

export type ForecastErgebnis = {
  spiele: ForecastSpiel[];
  stand: string;
  wunsch: { steamid: string | null; status: "ok" | "keine-id" | "privat-oder-leer" | "fehler"; anzahl: number };
  /** true, wenn Steam gerade drosselt und der letzte gute Stand geliefert wird. */
  veraltet?: boolean;
};

/**
 * Chris 09.12.: „Steam war nicht erreichbar: Steam antwortet 429“. Steam drosselt, wenn zu viele Anfragen auf einmal
 * kommen (nach jedem Deploy ist der Zwischenspeicher leer). Darum bei 429/503 bis zu dreimal mit wachsender Pause
 * nachfassen, und die Suchseiten nacheinander statt alle gleichzeitig holen.
 */
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function hole(url: string): Promise<Response> {
  for (let versuch = 0; ; versuch++) {
    const r = await fetch(url, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (r.ok) return r;
    if ((r.status === 429 || r.status === 503) && versuch < 3) {
      const nach = Number(r.headers.get("retry-after"));
      await pause(Number.isFinite(nach) && nach > 0 ? Math.min(nach, 30) * 1000 : 2000 * (versuch + 1) ** 2);
      continue;
    }
    throw new Error(`Steam antwortet ${r.status}`);
  }
}

/** Suchseiten nacheinander mit kurzer Pause (statt 13 Anfragen auf einmal). */
async function sucheSeiten(filter: string, starts: number[]): Promise<number[]> {
  const out: number[] = [];
  for (const s of starts) {
    out.push(...(await suche(filter, s)));
    await pause(400);
  }
  return out;
}

/** App-IDs aus einer Seite der Steam-Suche (infinite=1 liefert results_html). Bundles und Pakete fallen raus. */
export function appidsAusSuche(html: string): number[] {
  const out: number[] = [];
  for (const m of html.matchAll(/data-ds-appid="(\d+)"/g)) {
    const id = Number(m[1]);
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** Steam-Profil: 17-stellige ID, .../profiles/<id> oder .../id/<name> bzw. nur der Name. */
export function steamIdAus(eingabe: string): { id64: string } | { vanity: string } | null {
  const s = eingabe.trim();
  if (!s) return null;
  const p = s.match(/(?:profiles\/)?(7656119\d{10})/);
  if (p) return { id64: p[1] };
  const v = s.match(/steamcommunity\.com\/id\/([A-Za-z0-9_-]{2,64})/) ?? s.match(/^([A-Za-z0-9_-]{2,64})$/);
  return v ? { vanity: v[1] } : null;
}

export async function id64Fuer(eingabe: string): Promise<string | null> {
  const x = steamIdAus(eingabe);
  if (!x) return null;
  if ("id64" in x) return x.id64;
  const xml = await (await hole(`https://steamcommunity.com/id/${encodeURIComponent(x.vanity)}/?xml=1`)).text();
  return xml.match(/<steamID64>(\d{17})<\/steamID64>/)?.[1] ?? null;
}

let tagNamen: { map: Map<number, string>; am: number } | null = null;
async function tagMap(): Promise<Map<number, string>> {
  if (tagNamen && Date.now() - tagNamen.am < 24 * TTL_MS) return tagNamen.map;
  const l = (await (await hole("https://store.steampowered.com/tagdata/populartags/english")).json()) as { tagid: number; name: string }[];
  tagNamen = { map: new Map(l.map((t) => [t.tagid, t.name])), am: Date.now() };
  return tagNamen.map;
}

type StoreItem = {
  appid?: number;
  name?: string;
  type?: number;
  success?: number;
  visible?: boolean;
  is_early_access?: boolean;
  release?: { steam_release_date?: number; is_coming_soon?: boolean; coming_soon_display?: string; is_early_access?: boolean };
  reviews?: { summary_filtered?: { review_count?: number; percent_positive?: number } };
  best_purchase_option?: { formatted_final_price?: string; discount_pct?: number } | null;
  assets?: { asset_url_format?: string; header?: string };
  tags?: { tagid: number; weight?: number }[];
  tagids?: number[];
  categories?: { supported_player_categoryids?: number[]; controller_categoryids?: number[] };
  content_descriptorids?: number[];
  basic_info?: { short_description?: string };
};

/** Ein Eintrag aus GetItems in die schlanke Form für die Seite. Gibt null für Nicht-Spiele und unsichtbare Einträge. */
export function itemZuForecast(it: StoreItem, tags: Map<number, string>): ForecastSpiel | null {
  if (!it.appid || !it.name || it.success !== 1 || it.visible === false || (it.type ?? 0) !== 0) return null;
  const rv = it.reviews?.summary_filtered;
  const n = rv?.review_count ?? 0;
  const pos = Math.round((n * (rv?.percent_positive ?? 0)) / 100);
  const fmt = it.assets?.asset_url_format;
  const bild = fmt && it.assets?.header ? `https://shared.akamai.steamstatic.com/store_item_assets/${fmt.replace("${FILENAME}", it.assets.header)}` : null;
  const kat = new Set(it.categories?.supported_player_categoryids ?? []);
  const ctrl = new Set(it.categories?.controller_categoryids ?? []);
  const tagIds = (it.tags?.map((t) => t.tagid) ?? it.tagids ?? []).slice(0, 15);
  const kurz = (it.basic_info?.short_description ?? "").replace(/\s+/g, " ").trim();
  return {
    appid: it.appid,
    name: it.name,
    release: it.release?.steam_release_date ?? null,
    genauigkeit: it.release?.coming_soon_display ?? "date_full",
    kommend: !!it.release?.is_coming_soon,
    earlyAccess: !!(it.is_early_access || it.release?.is_early_access),
    positiv: pos,
    negativ: n - pos,
    preis: it.best_purchase_option?.formatted_final_price ?? null,
    rabatt: it.best_purchase_option?.discount_pct ?? 0,
    bild,
    tags: tagIds.map((id) => tags.get(id)).filter((t): t is string => !!t),
    kurz: kurz.length > 220 ? kurz.slice(0, 217) + "…" : kurz,
    koop: [...kat].some((k) => KOOP_ONLINE.has(k)) ? "online" : [...kat].some((k) => KOOP_LOKAL.has(k)) ? "lokal" : null,
    controller: ctrl.has(28) ? "voll" : ctrl.has(18) ? "teil" : null,
    quellen: [],
    hype: 0,
    hypeText: "",
    erwachsen: (it.content_descriptorids ?? []).some((c) => c === 3 || c === 4) || tagIds.some((t) => tags.get(t) === "Hentai" || tags.get(t) === "NSFW"),
    wunschPrio: null,
    wunschSeit: null,
  };
}

/**
 * Hype eines Spiels, 0 bis 100 (Chris 06.12.2026: größere Spiele sollen vor kleinen Indie-Titeln stehen).
 * Kommende Spiele: Platz in Steams Listen „Meistgewünscht“ (Platz 1 = 100, Platz 200 = 50) und „Beliebt, demnächst“
 * (Platz 1 = 90). Neu erschienene: Platz in „Beliebt, neu“ (Platz 1 = 85). Dazu die Zahl der Reviews auf einer Log-Skala
 * (100 000 = 100, 10 000 = 80, 1 000 = 60, 100 = 40). Für die Angebote auch der Platz bei den Steam-Topsellern
 * (Platz 1 = 95, Platz 100 = 65). Es zählt das stärkste Signal.
 */
export function hypeWert(x: { wunschRang: number; baldRang: number; neuRang: number; reviews: number; topRang?: number }): { hype: number; text: string } {
  const kandidaten: [number, string][] = [];
  if ((x.topRang ?? -1) >= 0) kandidaten.push([95 - x.topRang! * 0.3, `Platz ${x.topRang! + 1} der Steam-Topseller`]);
  if (x.wunschRang >= 0) kandidaten.push([100 - x.wunschRang * 0.25, `Platz ${x.wunschRang + 1} der meistgewünschten Spiele auf Steam`]);
  if (x.baldRang >= 0) kandidaten.push([90 - x.baldRang * 0.3, `Platz ${x.baldRang + 1} bei „Beliebt, demnächst“ auf Steam`]);
  if (x.neuRang >= 0) kandidaten.push([85 - x.neuRang * 0.2, `Platz ${x.neuRang + 1} bei „Beliebt, neu erschienen“ auf Steam`]);
  if (x.reviews > 0)
    kandidaten.push([Math.min(100, (Math.log10(x.reviews + 1) / 5) * 100), `${x.reviews.toLocaleString("de-DE")} Steam-Reviews`]);
  if (!kandidaten.length) return { hype: 0, text: "Kaum Aufmerksamkeit auf Steam" };
  const [h, t] = kandidaten.sort((a, b) => b[0] - a[0])[0];
  return { hype: Math.max(0, Math.min(100, Math.round(h))), text: t };
}

async function suche(filter: string, start: number): Promise<number[]> {
  const url = `https://store.steampowered.com/search/results/?query&start=${start}&count=50&filter=${filter}&category1=998&cc=de&l=german&infinite=1`;
  const j = (await (await hole(url)).json()) as { results_html?: string };
  return appidsAusSuche(j.results_html ?? "");
}

async function details(ids: number[], tags: Map<number, string>): Promise<Map<number, ForecastSpiel>> {
  const out = new Map<number, ForecastSpiel>();
  for (let i = 0; i < ids.length; i += 50) {
    const input = {
      ids: ids.slice(i, i + 50).map((appid) => ({ appid })),
      context: { language: "german", country_code: "DE" },
      data_request: { include_tag_count: 15, include_release: true, include_reviews: true, include_assets: true, include_basic_info: true },
    };
    const url = `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`;
    const j = (await (await hole(url)).json()) as { response?: { store_items?: StoreItem[] } };
    for (const it of j.response?.store_items ?? []) {
      const f = itemZuForecast(it, tags);
      if (f) out.set(f.appid, f);
    }
  }
  return out;
}

type WunschItem = { appid: number; priority?: number; date_added?: number };
async function wunschliste(steamid: string): Promise<WunschItem[]> {
  const j = (await (await hole(`https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=${steamid}`)).json()) as {
    response?: { items?: WunschItem[] };
  };
  return j.response?.items ?? [];
}

const cache = new Map<string, { am: number; erg: ForecastErgebnis }>();
/* Laufende Abrufe je Profil: kommen zwei Anfragen gleichzeitig (Seite + Hintergrundlauf), holt nur eine bei Steam. */
const laufend = new Map<string, Promise<ForecastErgebnis>>();

/** Liegt für dieses Profil ein frischer Forecast im Arbeitsspeicher (nach einem Neustart nicht)? */
export function forecastFrisch(steamEingabe: string): boolean {
  const c = cache.get(steamEingabe.trim());
  return !!c && Date.now() - c.am < TTL_MS;
}

export async function forecast(steamEingabe: string, neu = false): Promise<ForecastErgebnis> {
  const key = steamEingabe.trim();
  const c = cache.get(key);
  if (!neu && c && Date.now() - c.am < TTL_MS) return c.erg;
  const l = laufend.get(key);
  if (l) return l;
  const p = forecastHolen(key, c).finally(() => laufend.delete(key));
  laufend.set(key, p);
  return p;
}

async function forecastHolen(key: string, c: { am: number; erg: ForecastErgebnis } | undefined): Promise<ForecastErgebnis> {

  const tags = await tagMap();
  const seiten = [0, 50, 100, 150];
  let baldListe: number[], wunschListe: number[], neuIds: number[];
  try {
    baldListe = await sucheSeiten("popularcomingsoon", seiten);
    wunschListe = await sucheSeiten("popularwishlist", seiten);
    neuIds = await sucheSeiten("popularnew", [0, 50, 100, 150, 200]);
  } catch (e) {
    /* Steam drosselt trotz Nachfassen: lieber den letzten Stand zeigen als gar nichts */
    if (c) return { ...c.erg, veraltet: true };
    throw e;
  }
  const kommend = [...new Set([...baldListe, ...wunschListe])];

  let wunsch: ForecastErgebnis["wunsch"] = { steamid: null, status: "keine-id", anzahl: 0 };
  let wItems: WunschItem[] = [];
  if (key) {
    try {
      const id = await id64Fuer(key);
      if (!id) wunsch = { steamid: null, status: "fehler", anzahl: 0 };
      else {
        wItems = await wunschliste(id);
        wunsch = { steamid: id, status: wItems.length ? "ok" : "privat-oder-leer", anzahl: wItems.length };
      }
    } catch {
      wunsch = { steamid: null, status: "fehler", anzahl: 0 };
    }
  }

  const alle = [...new Set([...kommend, ...neuIds, ...wItems.map((w) => w.appid)])];
  const d = await details(alle, tags);
  const grenzeNeu = Date.now() / 1000 - NEU_TAGE * 86400;
  const spiele: ForecastSpiel[] = [];
  for (const [appid, f] of d) {
    if (kommend.includes(appid) && f.kommend) f.quellen.push("kommend");
    if (neuIds.includes(appid) && !f.kommend && (f.release ?? 0) >= grenzeNeu) f.quellen.push("neu");
    const w = wItems.find((x) => x.appid === appid);
    if (w) {
      f.quellen.push("wunsch");
      f.wunschPrio = w.priority ?? null;
      f.wunschSeit = w.date_added ?? null;
    }
    const h = hypeWert({
      wunschRang: wunschListe.indexOf(appid),
      baldRang: baldListe.indexOf(appid),
      neuRang: neuIds.indexOf(appid),
      reviews: f.positiv + f.negativ,
    });
    f.hype = h.hype;
    f.hypeText = h.text;
    if (f.erwachsen && !f.quellen.includes("wunsch")) continue;
    if (f.quellen.length) spiele.push(f);
  }
  const erg: ForecastErgebnis = { spiele, stand: new Date().toISOString(), wunsch };
  cache.set(key, { am: Date.now(), erg });
  if (cache.size > 20) cache.delete(cache.keys().next().value as string);
  return erg;
}

const topCache: { am: number; spiele: ForecastSpiel[] } = { am: 0, spiele: [] };

/**
 * Steam-Topseller (Chris 07.12.2026: „Top-Deals von meiner Wishlist oder Hype-Games“): die 100 meistverkauften Spiele,
 * auch ältere, mit Hype aus Topseller-Platz und Reviews. Nur erschienene, keine „nur für Erwachsene“. 6 Stunden im Speicher.
 */
export async function topseller(): Promise<ForecastSpiel[]> {
  if (Date.now() - topCache.am < TTL_MS && topCache.spiele.length) return topCache.spiele;
  const tags = await tagMap();
  const ids = [...new Set(await sucheSeiten("topsellers", [0, 50]))];
  const d = await details(ids, tags);
  const spiele: ForecastSpiel[] = [];
  for (const [appid, f] of d) {
    if (f.kommend || f.erwachsen) continue;
    const h = hypeWert({ wunschRang: -1, baldRang: -1, neuRang: -1, reviews: f.positiv + f.negativ, topRang: ids.indexOf(appid) });
    f.hype = h.hype;
    f.hypeText = h.text;
    spiele.push(f);
  }
  topCache.am = Date.now();
  topCache.spiele = spiele;
  return spiele;
}
