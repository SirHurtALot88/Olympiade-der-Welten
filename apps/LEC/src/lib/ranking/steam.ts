/**
 * Game Ranking: Steam-Daten direkt vom Server holen (Chris 05.12.2026: „beim Namen Vorschläge wie bei Steam“).
 * Steam-Store-Suche, App-Details, Review-Zusammenfassung und Nutzer-Tags von der Store-Seite. Kostenlos, kein Schlüssel nötig.
 */
const UA = { "User-Agent": "Mozilla/5.0 (LEC Game Ranking)", Cookie: "birthtime=0; lastagecheckage=1-0-1990; wants_mature_content=1" };

export type SteamTreffer = { appid: number; name: string; bild: string | null; preis: string | null };

export type DeckStatus = "verifiziert" | "spielbar" | "nicht" | "unbekannt";

/** resolved_category der Deck-Prüfung (0 unbekannt, 1 nicht unterstützt, 2 spielbar, 3 verifiziert). */
export function deckAusKategorie(k: unknown): DeckStatus {
  return k === 3 ? "verifiziert" : k === 2 ? "spielbar" : k === 1 ? "nicht" : "unbekannt";
}

export type SteamDaten = {
  appid: number;
  name: string | null;
  positiv: number;
  negativ: number;
  reviewBasis: "all" | "en" | "none";
  release: string | null;
  earlyAccess: boolean;
  preis: string | null;
  rabatt: number;
  spielerJetzt: null;
  besitzer: null;
  metacritic: { wert: number; quelle: string } | null;
  steamTags: string[];
  /** Läuft nativ auf dem Mac (Store-Angabe). */
  mac: boolean;
  /** Steam-Deck-Prüfung: Verifiziert, Spielbar, Nicht unterstützt oder noch ungeprüft. */
  deck: DeckStatus;
  /** Kopfbild aus dem Store (neuere Spiele haben einen Hash im Pfad, darum nicht selbst zusammenbauen). */
  bild: string | null;
  stand: string;
};

async function json(url: string): Promise<unknown> {
  const r = await fetch(url, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`Steam antwortet ${r.status}`);
  return r.json();
}

export async function steamSuche(q: string): Promise<SteamTreffer[]> {
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return [];
  const d = (await json(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(term)}&cc=de&l=german`)) as {
    items?: { type?: string; id: number; name: string; tiny_image?: string; price?: { final?: number } }[];
  };
  return (d.items ?? [])
    .filter((i) => !i.type || i.type === "app")
    .slice(0, 10)
    .map((i) => ({
      appid: i.id,
      name: i.name,
      bild: typeof i.tiny_image === "string" && i.tiny_image.startsWith("https://") ? i.tiny_image : null,
      preis: typeof i.price?.final === "number" ? `${(i.price.final / 100).toFixed(2).replace(".", ",")} €` : null,
    }));
}

/** Nutzer-Tags aus dem HTML der Store-Seite (die API liefert sie nicht). */
export function tagsAusStoreSeite(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/class="app_tag"[^>]*>\s*([^<]+?)\s*<\/a>/g)) {
    const t = m[1].replace(/&amp;/g, "&").trim();
    if (t && t !== "+" && !out.includes(t)) out.push(t);
    if (out.length >= 10) break;
  }
  return out;
}

/** „83% of the 1,618 user reviews“ im Block „All Reviews“ der Store-Seite. */
export function reviewsAusStoreSeite(html: string): { positiv: number; negativ: number } | null {
  const i = html.indexOf("subtitle column all");
  if (i < 0) return null;
  const m = html.slice(i, i + 1500).match(/(\d+)% of (?:the )?([\d,.]+)/);
  if (!m) return null;
  const n = Number(m[2].replace(/[,.]/g, ""));
  const pos = Math.round((n * Number(m[1])) / 100);
  return { positiv: pos, negativ: n - pos };
}

function heute(): string {
  return new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" });
}

export async function steamDaten(appid: number): Promise<SteamDaten> {
  if (!Number.isInteger(appid) || appid <= 0 || appid > 1e9) throw new Error("ungültige App-ID");
  const det = (await json(`https://store.steampowered.com/api/appdetails?appids=${appid}&cc=de&l=german`)) as Record<string, { success?: boolean; data?: Record<string, unknown> }>;
  const x = det[String(appid)]?.success ? (det[String(appid)].data as Record<string, unknown>) : null;
  if (!x) throw new Error("Spiel bei Steam nicht gefunden");
  const genres = (x.genres as { id?: string }[] | undefined) ?? [];
  const po = x.price_overview as { final_formatted?: string; discount_percent?: number } | undefined;
  const mc = x.metacritic as { score?: number } | undefined;
  const rel = x.release_date as { date?: string } | undefined;

  let positiv = 0, negativ = 0, reviewBasis: SteamDaten["reviewBasis"] = "none";
  try {
    const r = (await json(`https://store.steampowered.com/appreviews/${appid}?json=1&language=all&purchase_type=all&num_per_page=0&filter=all`)) as {
      query_summary?: { total_positive?: number; total_negative?: number };
    };
    if (r.query_summary) {
      positiv = r.query_summary.total_positive ?? 0;
      negativ = r.query_summary.total_negative ?? 0;
      reviewBasis = "all";
    }
  } catch {
    /* fällt auf die Store-Seite zurück */
  }
  let steamTags: string[] = [];
  try {
    const html = await (await fetch(`https://store.steampowered.com/app/${appid}/?l=english&cc=de`, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(15000) })).text();
    steamTags = tagsAusStoreSeite(html);
    if (reviewBasis === "none") {
      const rv = reviewsAusStoreSeite(html);
      if (rv) ({ positiv, negativ } = rv), (reviewBasis = "en");
    }
  } catch {
    /* ohne Tags weiter */
  }
  let deck: DeckStatus = "unbekannt";
  try {
    const d = (await json(`https://store.steampowered.com/saleaction/ajaxgetdeckappcompatibilityreport?nAppID=${appid}`)) as { results?: { resolved_category?: number } };
    deck = deckAusKategorie(d.results?.resolved_category);
  } catch {
    /* ohne Deck-Angabe weiter */
  }
  const plattformen = x.platforms as { mac?: boolean } | undefined;
  return {
    appid,
    name: typeof x.name === "string" ? x.name : null,
    positiv,
    negativ,
    reviewBasis,
    release: rel?.date ?? null,
    earlyAccess: genres.some((g) => String(g.id) === "70"),
    preis: x.is_free ? "kostenlos" : po?.final_formatted ?? null,
    rabatt: po?.discount_percent ?? 0,
    spielerJetzt: null,
    besitzer: null,
    metacritic: typeof mc?.score === "number" ? { wert: mc.score, quelle: "Steam-Store" } : null,
    steamTags,
    mac: plattformen?.mac === true,
    deck,
    bild: typeof x.header_image === "string" && x.header_image.startsWith("https://") ? x.header_image : null,
    stand: heute(),
  };
}
