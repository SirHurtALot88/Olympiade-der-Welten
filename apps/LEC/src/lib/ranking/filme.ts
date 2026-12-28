/**
 * Game Ranking, Reiter „Filme“ (Chris 28.12.2026): Streaming-Verfügbarkeit und Wertungen für die offenen Watchlist-Titel.
 *
 * Quellen (beide kostenlos, je ein eigener Schlüssel in der Server-Umgebung, nie im Repo):
 *  - TMDB (themoviedb.org): IMDb-Nummer → TMDB-Titel, dazu „Wo schauen“ für Deutschland. Die Daten dort stammen von JustWatch,
 *    die Anzeige braucht den Hinweis „Streaming-Daten: JustWatch“. Nur „flatrate“ zählt (im Abo enthalten, keine Leihe, kein Kauf).
 *  - OMDb (omdbapi.com): Rotten-Tomatoes-Prozent (und IMDb-Note). Ohne OMDb-Schlüssel bleibt die RT-Spalte leer.
 * Abgerufen wird selten: ein Titel höchstens alle 7 Tage, pro Lauf höchstens 40, mit Pause dazwischen. Der Speicher
 * cache/filme ist eine einzige kleine Tabelle (ein Eintrag je Titel, unter 20 KB).
 */
import type { PrismaClient } from "@prisma/client";
import { getDoc, setDoc, type JsonObject } from "./store";

export const FILME_PFAD = "cache/filme";
export const FILME_ALTER_MS = 7 * 24 * 3600 * 1000;
export const NEU_HOLEN_MIN_MS = 6 * 3600 * 1000;
const PRO_LAUF = 40;
const PAUSE_MS = 400;
const UA = { "User-Agent": "game-ranking/1.0" };

export type FilmStand = {
  /** Stand dieses Eintrags (ISO) */
  s: string;
  /** TMDB-Nummer und Art; null = TMDB kennt den Titel nicht */
  tmdb: number | null;
  /** Im Abo enthalten in Deutschland */
  nf: boolean;
  prime: boolean;
  rtl: boolean;
  /** Rotten Tomatoes in Prozent, null = unbekannt */
  rt: number | null;
  /** IMDb-Note von OMDb (frischer als der Export), null = unbekannt */
  imdb: number | null;
};

export type FilmeCache = { stand: string | null; laeuft?: boolean; filme: Record<string, FilmStand> };

export function schluessel(env: NodeJS.ProcessEnv = process.env) {
  return { tmdb: (env.TMDB_API_KEY ?? "").trim(), omdb: (env.OMDB_API_KEY ?? "").trim() };
}

/** Anbieter aus TMDBs „watch/providers“ (Ergebnis für DE). Nur Abo („flatrate“), Kanäle und Zusatz-Abos zählen nicht. */
export function anbieterAus(de: unknown): { nf: boolean; prime: boolean; rtl: boolean } {
  const flat = (de as { flatrate?: { provider_name?: string }[] } | null | undefined)?.flatrate ?? [];
  const namen = flat.map((p) => String(p.provider_name ?? "")).filter((n) => !/channel/i.test(n));
  return {
    nf: namen.some((n) => /^netflix/i.test(n)),
    prime: namen.some((n) => /^amazon prime video/i.test(n) || /^prime video/i.test(n)),
    rtl: namen.some((n) => /^rtl\+?(\s|$)/i.test(n)),
  };
}

/** Rotten-Tomatoes-Prozent und IMDb-Note aus einer OMDb-Antwort. */
export function wertungenAus(j: unknown): { rt: number | null; imdb: number | null } {
  const o = j as { Response?: string; imdbRating?: string; Ratings?: { Source?: string; Value?: string }[] } | null;
  if (!o || o.Response === "False") return { rt: null, imdb: null };
  const rtText = o.Ratings?.find((r) => r.Source === "Rotten Tomatoes")?.Value ?? "";
  const rt = /^(\d{1,3})%$/.test(rtText) ? Number(rtText.slice(0, -1)) : null;
  const imdb = o.imdbRating && o.imdbRating !== "N/A" && !Number.isNaN(Number(o.imdbRating)) ? Number(o.imdbRating) : null;
  return { rt, imdb };
}

async function json(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const r = await fetch(url, { headers: { ...UA, ...headers }, cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json();
}

/** TMDB akzeptiert den kurzen v3-Schlüssel (Parameter) und den langen v4-Lesetoken (Bearer): beides geht. */
function tmdbZugang(key: string): { q: string; h: Record<string, string> } {
  return key.startsWith("eyJ") ? { q: "", h: { Authorization: `Bearer ${key}` } } : { q: `&api_key=${encodeURIComponent(key)}`, h: {} };
}

const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function filmHolen(imdbId: string, typ: "f" | "s", k: { tmdb: string; omdb: string }): Promise<FilmStand> {
  const stand: FilmStand = { s: new Date().toISOString(), tmdb: null, nf: false, prime: false, rtl: false, rt: null, imdb: null };
  if (k.tmdb) {
    const z = tmdbZugang(k.tmdb);
    const f = (await json(`https://api.themoviedb.org/3/find/${imdbId}?external_source=imdb_id${z.q}`, z.h)) as {
      movie_results?: { id: number }[];
      tv_results?: { id: number }[];
    };
    const film = f.movie_results?.[0];
    const serie = f.tv_results?.[0];
    const treffer = typ === "s" ? (serie ? { id: serie.id, art: "tv" } : film ? { id: film.id, art: "movie" } : null) : film ? { id: film.id, art: "movie" } : serie ? { id: serie.id, art: "tv" } : null;
    if (treffer) {
      stand.tmdb = treffer.id;
      const p = (await json(`https://api.themoviedb.org/3/${treffer.art}/${treffer.id}/watch/providers?${z.q.slice(1)}`, z.h)) as { results?: { DE?: unknown } };
      Object.assign(stand, anbieterAus(p.results?.DE));
    }
  }
  if (k.omdb) {
    try {
      Object.assign(stand, wertungenAus(await json(`https://www.omdbapi.com/?i=${imdbId}&apikey=${encodeURIComponent(k.omdb)}`)));
    } catch {
      /* OMDb-Tageslimit oder Ausfall: RT bleibt leer, Streaming gilt trotzdem */
    }
  }
  return stand;
}

let laeuft = false;

/** Die Titel, die der Seite wichtig sind: offene Watchlist (ohne eigene Note). Die Liste liegt als filme.json in public/. */
export async function offeneTitel(): Promise<{ id: string; typ: "f" | "s" }[]> {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const roh = JSON.parse(await readFile(join(process.cwd(), "public", "game-ranking", "filme.json"), "utf8")) as { filme: { id: string; typ: "f" | "s"; r: number | null; w?: number }[] };
  return roh.filme.filter((f) => f.r == null && f.w).map((f) => ({ id: f.id, typ: f.typ }));
}

/** Holt veraltete oder fehlende Einträge (höchstens PRO_LAUF), schreibt den Speicher; Rückgabe: Zahl neu geholter Titel. */
export async function filmeAktualisieren(prisma: PrismaClient, jetzt = new Date(), env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const k = schluessel(env);
  if (!k.tmdb && !k.omdb) return 0;
  const cur = ((await getDoc(prisma, FILME_PFAD))?.data ?? {}) as unknown as Partial<FilmeCache>;
  const filme: Record<string, FilmStand> = { ...(cur.filme ?? {}) };
  const faellig = (await offeneTitel()).filter((t) => {
    const e = filme[t.id];
    return !e || jetzt.getTime() - new Date(e.s).getTime() > FILME_ALTER_MS;
  });
  let n = 0;
  for (const t of faellig.slice(0, PRO_LAUF)) {
    try {
      filme[t.id] = await filmHolen(t.id, t.typ, k);
      n++;
    } catch {
      /* ein Titel schlägt fehl (Limit, Netz): nächster Lauf versucht ihn wieder */
    }
    await warte(PAUSE_MS);
  }
  if (n > 0 || !cur.stand) await setDoc(prisma, FILME_PFAD, { stand: jetzt.toISOString(), filme } as unknown as JsonObject);
  return n;
}

export async function filmeFuerSeite(prisma: PrismaClient): Promise<FilmeCache & { schluessel: { tmdb: boolean; omdb: boolean } }> {
  const d = ((await getDoc(prisma, FILME_PFAD))?.data ?? {}) as unknown as Partial<FilmeCache>;
  const k = schluessel();
  return { stand: d.stand ?? null, laeuft, filme: d.filme ?? {}, schluessel: { tmdb: !!k.tmdb, omdb: !!k.omdb } };
}

/** Knopf „Jetzt neu holen“: höchstens alle 6 Stunden, und nur ein Lauf gleichzeitig. */
export async function filmeAnstossen(prisma: PrismaClient, jetzt = new Date()): Promise<"gestartet" | "laeuft" | "frisch" | "kein-schluessel"> {
  const k = schluessel();
  if (!k.tmdb && !k.omdb) return "kein-schluessel";
  if (laeuft) return "laeuft";
  const cur = await getDoc(prisma, FILME_PFAD);
  const stand = typeof cur?.data.stand === "string" ? new Date(cur.data.stand).getTime() : 0;
  const faellig = Object.keys((cur?.data.filme as object | undefined) ?? {}).length === 0;
  if (!faellig && jetzt.getTime() - stand < NEU_HOLEN_MIN_MS) return "frisch";
  filmeStarten(prisma, jetzt, true);
  return "gestartet";
}

/** Im Hintergrund starten; mit erzwingen=true werden alle Einträge als veraltet behandelt. */
export function filmeStarten(prisma: PrismaClient, jetzt = new Date(), erzwingen = false): void {
  if (laeuft) return;
  laeuft = true;
  const lauf = erzwingen ? filmeAlleVeralten(prisma, jetzt).then(() => filmeAktualisieren(prisma, jetzt)) : filmeAktualisieren(prisma, jetzt);
  void lauf.catch(() => 0).finally(() => {
    laeuft = false;
  });
}

async function filmeAlleVeralten(prisma: PrismaClient, jetzt: Date): Promise<void> {
  const cur = await getDoc(prisma, FILME_PFAD);
  const filme = ((cur?.data.filme ?? {}) as Record<string, FilmStand>);
  const alt = new Date(jetzt.getTime() - FILME_ALTER_MS - 1000).toISOString();
  for (const e of Object.values(filme)) e.s = alt;
  if (cur) await setDoc(prisma, FILME_PFAD, { ...cur.data, filme } as unknown as JsonObject);
}

/** Hintergrundtakt: fehlende Titel sofort (nachts), alle sieben Tage alles frisch. */
export async function filmeJob(prisma: PrismaClient, jetzt = new Date()): Promise<void> {
  const k = schluessel();
  if (laeuft || (!k.tmdb && !k.omdb)) return;
  filmeStarten(prisma, jetzt);
}
