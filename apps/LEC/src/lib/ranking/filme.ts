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
import { getDoc, listCollection, setDoc, type JsonObject } from "./store";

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

export const TIPPS_PFAD = "cache/filme-tipps";
const ANBIETER_IDS = { nf: 8, prime: 9, rtl: 298 } as const;
/** TMDB-Genre-Nummern auf die Namen der IMDb-Exporte (damit „Passt“ dieselben Genres wie deine Noten sieht). */
export const GENRE_NAMEN: Record<number, string> = {
  28: "Action", 12: "Abenteuer", 16: "Animation", 35: "Komödie", 80: "Krimi", 99: "Dokumentarfilm", 18: "Drama", 10751: "Familienfilm",
  14: "Fantasy", 36: "Geschichte", 27: "Horror", 10402: "Musik", 9648: "Mystery", 10749: "Liebesfilm", 878: "Science-Fiction",
  53: "Thriller", 10752: "Krieg", 37: "Western", 10759: "Action", 10765: "Science-Fiction", 10768: "Krieg",
};

export type FilmTipp = { tmdb: number; typ: "f" | "s"; imdb: string; t: string; y: number | null; g: string[]; va: number; vc: number; nf: boolean; prime: boolean; rtl: boolean; rt: number | null; txt: string; kw?: number[]; p?: string; ol?: string };
type Kandidat = { id: number; title?: string; name?: string; release_date?: string; first_air_date?: string; genre_ids?: number[]; vote_average?: number; vote_count?: number; overview?: string; poster_path?: string | null; original_language?: string };

/** Text höchstens `max` Zeichen lang, am Wortende mit „…“ abgeschnitten (nie mitten im Wort). */
export function kuerzen(t: string, max: number): string {
  const s = t.trim();
  if (s.length <= max) return s;
  const k = s.slice(0, max - 1);
  const i = k.lastIndexOf(" ");
  return `${(i > max * 0.5 ? k.slice(0, i) : k).replace(/[\s,;:.\-–]+$/, "")}…`;
}

/** Originalsprachen, aus denen es keine Tipps gibt (Chris 28.12.: kein Bollywood, auch nicht aus den südindischen Filmindustrien). */
export const NICHT_SPRACHEN = new Set(["hi", "ta", "te", "ml", "kn", "bn", "mr", "pa", "gu", "ur", "bho"]);

const norm = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");

/**
 * Titel, die gerade in Deutschland bei Netflix, Prime oder RTL+ im Abo laufen, gut bewertet sind und Chris noch nicht kennt
 * (Bewertungsliste oder Watchlist mit Note). Je Anbieter, Art und Seite ein Abruf (12), dann IMDb-Nummer nur für die, die nicht
 * schon am Titel und Jahr als gesehen erkannt werden (höchstens 60), RT von OMDb für die besten 30.
 */
export async function tippsHolen(gesehen: { id: string; t: string; y: number | null }[], k: { tmdb: string; omdb: string }, jetzt = new Date()): Promise<FilmTipp[]> {
  if (!k.tmdb) return [];
  const z = tmdbZugang(k.tmdb);
  const alle = new Map<string, { c: Kandidat; typ: "f" | "s"; nf: boolean; prime: boolean; rtl: boolean }>();
  for (const [dienst, pid] of Object.entries(ANBIETER_IDS) as [keyof typeof ANBIETER_IDS, number][]) {
    for (const typ of ["f", "s"] as const) {
      for (const seite of [1, 2]) {
        try {
          const j = (await json(
            `https://api.themoviedb.org/3/discover/${typ === "f" ? "movie" : "tv"}?language=de-DE&watch_region=DE&with_watch_providers=${pid}&with_watch_monetization_types=flatrate&sort_by=vote_average.desc&vote_count.gte=1500&page=${seite}${z.q}`,
            z.h
          )) as { results?: Kandidat[] };
          for (const c of j.results ?? []) {
            if (c.original_language && NICHT_SPRACHEN.has(c.original_language)) continue;
            const key = `${typ}${c.id}`;
            const e = alle.get(key) ?? { c, typ, nf: false, prime: false, rtl: false };
            e[dienst] = true;
            alle.set(key, e);
          }
        } catch {
          /* Seite fehlt: nächster Lauf */
        }
        await warte(PAUSE_MS);
      }
    }
  }
  const bekannt = new Set(gesehen.map((g) => `${norm(g.t)}${g.y ?? ""}`));
  const bekanntOhneJahr = new Set(gesehen.map((g) => norm(g.t)));
  const ids = new Set(gesehen.map((g) => g.id));
  const rest = [...alle.values()]
    .filter((e) => {
      const t = norm(e.c.title ?? e.c.name ?? "");
      const y = Number((e.c.release_date ?? e.c.first_air_date ?? "").slice(0, 4)) || "";
      return t && !bekannt.has(`${t}${y}`) && !bekanntOhneJahr.has(t);
    })
    .sort((a, b) => (b.c.vote_average ?? 0) - (a.c.vote_average ?? 0))
    .slice(0, 60);
  const tipps: FilmTipp[] = [];
  for (const e of rest) {
    try {
      const ext = (await json(`https://api.themoviedb.org/3/${e.typ === "f" ? "movie" : "tv"}/${e.c.id}/external_ids?${z.q.slice(1)}`, z.h)) as { imdb_id?: string };
      if (!ext.imdb_id || ids.has(ext.imdb_id)) continue;
      tipps.push({
        tmdb: e.c.id, typ: e.typ, imdb: ext.imdb_id, t: e.c.title ?? e.c.name ?? "", y: Number((e.c.release_date ?? e.c.first_air_date ?? "").slice(0, 4)) || null,
        g: [...new Set((e.c.genre_ids ?? []).map((i) => GENRE_NAMEN[i]).filter(Boolean))], va: e.c.vote_average ?? 0, vc: e.c.vote_count ?? 0,
        nf: e.nf, prime: e.prime, rtl: e.rtl, rt: null, txt: kuerzen(e.c.overview ?? "", 280),
        kw: await kwHolen(e.c.id, e.typ, z).catch(() => []),
        p: e.c.poster_path || undefined,
        ol: e.c.original_language ?? "?",
      });
    } catch {
      /* IMDb-Nummer fehlt: Titel bleibt draußen */
    }
    await warte(PAUSE_MS);
  }
  if (k.omdb) {
    for (const t of tipps.slice(0, 30)) {
      try {
        t.rt = wertungenAus(await json(`https://www.omdbapi.com/?i=${t.imdb}&apikey=${encodeURIComponent(k.omdb)}`)).rt;
      } catch {
        break;
      }
      await warte(PAUSE_MS);
    }
  }
  void jetzt;
  return tipps;
}

export const BILDER_PFAD = "cache/filme-bilder";
export type BilderCache = { stand: string | null; bilder: Record<string, string> };

/** Plakate (TMDB-Pfad, "" = TMDB hat keins) für alle Titel der Liste, höchstens `max` pro Lauf; die Bilder selbst lädt der Browser direkt von image.tmdb.org. */
async function bilderAktualisieren(prisma: PrismaClient, jetzt: Date, k: { tmdb: string }, max: number): Promise<number> {
  if (!k.tmdb) return 0;
  const z = tmdbZugang(k.tmdb);
  const cur = ((await getDoc(prisma, BILDER_PFAD))?.data ?? {}) as unknown as Partial<BilderCache>;
  const bilder: Record<string, string> = { ...(cur.bilder ?? {}) };
  const tippIds = (((await getDoc(prisma, TIPPS_PFAD))?.data as { tipps?: FilmTipp[] } | undefined)?.tipps ?? []).map((t) => ({ id: t.imdb, typ: t.typ, g: true }));
  const offen = [...tippIds, ...(await alleFilme(prisma)).sort((a, b) => Number(istGesehen(a)) - Number(istGesehen(b))).map((f) => ({ id: f.id, typ: f.typ, g: false }))].filter((f, i, l) => !(f.id in bilder) && l.findIndex((x) => x.id === f.id) === i);
  let n = 0;
  let fehlerFolge = 0;
  for (const f of offen.slice(0, max)) {
    /* Schlüssel falsch, Limit oder Netz weg: nach 5 Fehlern in Folge aufgeben, statt 1000-mal vergeblich zu fragen (der Lauf blockierte sonst „Neu holen“ minutenlang) */
    if (fehlerFolge >= 5) break;
    try {
      const fd = (await json(`https://api.themoviedb.org/3/find/${f.id}?external_source=imdb_id${z.q}`, z.h)) as { movie_results?: { poster_path?: string | null }[]; tv_results?: { poster_path?: string | null }[] };
      const l = f.typ === "s" ? [...(fd.tv_results ?? []), ...(fd.movie_results ?? [])] : [...(fd.movie_results ?? []), ...(fd.tv_results ?? [])];
      bilder[f.id] = l.find((x) => x.poster_path)?.poster_path ?? "";
      n++;
      fehlerFolge = 0;
    } catch (e) {
      fehlerFolge++;
      merke(e); /* nächster Lauf */
    }
    if (n > 0 && n % 100 === 0) await setDoc(prisma, BILDER_PFAD, { stand: jetzt.toISOString(), bilder } as unknown as JsonObject);
    await warte(PAUSE_MS);
  }
  if (n > 0 || !cur.stand) await setDoc(prisma, BILDER_PFAD, { stand: jetzt.toISOString(), bilder } as unknown as JsonObject);
  return n;
}

/** Rotten Tomatoes (und IMDb-Note) von OMDb für Titel, die schon gesehen sind: eine Anfrage je Titel, mit Tagesgrenze. */
async function rtAktualisieren(prisma: PrismaClient, jetzt: Date, k: { omdb: string }, max: number): Promise<number> {
  if (!k.omdb) return 0;
  const tag = jetzt.toISOString().slice(0, 10);
  const b = ((await getDoc(prisma, OMDB_PFAD))?.data ?? {}) as { tag?: string; n?: number };
  let benutzt = b.tag === tag ? (b.n ?? 0) : 0;
  const platz = Math.min(max, RT_TAG - benutzt);
  if (platz <= 0) return 0;
  const cur = ((await getDoc(prisma, FILME_PFAD))?.data ?? {}) as unknown as Partial<FilmeCache>;
  const filme: Record<string, FilmStand> = { ...(cur.filme ?? {}) };
  const offen = (await alleFilme(prisma)).filter((f) => istGesehen(f) && !(f.id in filme));
  let n = 0;
  for (const f of offen.slice(0, platz)) {
    try {
      const r = await fetch(`https://www.omdbapi.com/?i=${f.id}&apikey=${encodeURIComponent(k.omdb)}`, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(15000) });
      const j = (await r.json()) as { Error?: string };
      if (/limit/i.test(j.Error ?? "") || r.status === 401) throw new Error(`OMDb: ${j.Error ?? r.status}`);
      const w = wertungenAus(j);
      filme[f.id] = { s: jetzt.toISOString(), tmdb: null, nf: false, prime: false, rtl: false, rt: w.rt, imdb: w.imdb };
      n++;
      benutzt++;
      if (n % 100 === 0) {
        await setDoc(prisma, FILME_PFAD, { ...(cur as object), stand: cur.stand ?? jetzt.toISOString(), filme } as unknown as JsonObject);
        await setDoc(prisma, OMDB_PFAD, { tag, n: benutzt } as unknown as JsonObject);
      }
    } catch (e) {
      merke(e);
      break;
    }
    await warte(PAUSE_MS);
  }
  if (n > 0) {
    await setDoc(prisma, FILME_PFAD, { ...(cur as object), stand: cur.stand ?? jetzt.toISOString(), filme } as unknown as JsonObject);
    await setDoc(prisma, OMDB_PFAD, { tag, n: benutzt } as unknown as JsonObject);
  }
  return n;
}

export const TAGS_PFAD = "cache/filme-tags";
export type TagsCache = { stand: string | null; tags: Record<string, number[]>; namen: Record<string, string> };

/** TMDB-Schlagwörter (englisch, z. B. „slasher“, „remake“, „found footage“) eines Titels: Nummern. */
async function kwHolen(tmdbId: number, typ: "f" | "s", z: { q: string; h: Record<string, string> }, namen?: Map<number, string>): Promise<number[]> {
  const j = (await json(`https://api.themoviedb.org/3/${typ === "s" ? "tv" : "movie"}/${tmdbId}/keywords?${z.q.slice(1)}`, z.h)) as { keywords?: { id: number; name: string }[]; results?: { id: number; name: string }[] };
  const l = j.keywords ?? j.results ?? [];
  for (const x of l) namen?.set(x.id, x.name);
  return l.map((x) => x.id);
}

/** Schlagwörter für alle Titel mit Noten (zuerst) und die offene Watchlist, höchstens 100 pro Lauf (zwei Abrufe je Titel). Namen nur für Nummern, die mindestens 3-mal vorkommen. */
async function tagsAktualisieren(prisma: PrismaClient, jetzt: Date, k: { tmdb: string }): Promise<number> {
  if (!k.tmdb) return 0;
  const z = tmdbZugang(k.tmdb);
  const cur = ((await getDoc(prisma, TAGS_PFAD))?.data ?? {}) as unknown as Partial<TagsCache>;
  const tags: Record<string, number[]> = { ...(cur.tags ?? {}) };
  const alle = await alleFilme(prisma);
  const offen = alle.filter((f) => !(f.id in tags)).sort((a, b) => Number(istGesehen(b)) - Number(istGesehen(a)));
  const namen = new Map<number, string>(Object.entries(cur.namen ?? {}).map(([i, n]) => [Number(i), n]));
  let n = 0;
  for (const f of offen.slice(0, 100)) {
    try {
      const fd = (await json(`https://api.themoviedb.org/3/find/${f.id}?external_source=imdb_id${z.q}`, z.h)) as { movie_results?: { id: number }[]; tv_results?: { id: number }[] };
      const t = f.typ === "s" ? (fd.tv_results?.[0] ? { id: fd.tv_results[0].id, typ: "s" as const } : fd.movie_results?.[0] ? { id: fd.movie_results[0].id, typ: "f" as const } : null) : fd.movie_results?.[0] ? { id: fd.movie_results[0].id, typ: "f" as const } : fd.tv_results?.[0] ? { id: fd.tv_results[0].id, typ: "s" as const } : null;
      tags[f.id] = t ? await kwHolen(t.id, t.typ, z, namen) : [];
      n++;
    } catch (e) {
      merke(e); /* nächster Lauf */
    }
    await warte(PAUSE_MS);
  }
  if (n === 0) return 0;
  const zaehl = new Map<number, number>();
  for (const l of Object.values(tags)) for (const i of l) zaehl.set(i, (zaehl.get(i) ?? 0) + 1);
  const nameOut: Record<string, string> = {};
  for (const [i, c] of zaehl) if (c >= 3 && namen.has(i)) nameOut[i] = namen.get(i)!;
  await setDoc(prisma, TAGS_PFAD, { stand: jetzt.toISOString(), tags, namen: nameOut } as unknown as JsonObject);
  return n;
}

let laeuft = false;
let fehler: string[] = [];
const merke = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (!fehler.includes(m) && fehler.length < 5) fehler.push(m);
};
export const STATUS_PFAD = "cache/filme-status";
export const OMDB_PFAD = "cache/filme-omdb";
/** OMDb erlaubt am Tag 1000 Abrufe (kostenlos); Rotten Tomatoes für schon Gesehene bekommt davon höchstens 600, der Rest bleibt für die Watchlist. */
const RT_TAG = 600;

export type FilmBasis = { id: string; t: string; y: number | null; typ: "f" | "s"; g: string[]; r: number | null; ra?: number | null; dg?: string; ri: number | null; v: number | null; d: string; min: number | null; w?: number; wf?: Liste };
export type Liste = "chris" | "ramona" | "beide";

/**
 * Export (filme.json) plus eigene Abweichungen und neue Titel aus filme-eigen/*. r = Chris' Note, ra = Ramonas Note.
 * Gesehen heißt: mindestens einer hat eine Note. Dieselbe Regel steht in filme.js.
 */
export function filmeZusammen(basis: Omit<FilmBasis, "ra">[], eigen: { id: string; dg?: string; dgx?: string | null; chris?: number | null; ramona?: number | null; w?: number; wf?: Liste; t?: string; y?: number | null; typ?: "f" | "s"; g?: string[]; ri?: number | null; v?: number | null; d?: string; min?: number | null }[]): FilmBasis[] {
  const m = new Map<string, FilmBasis>(basis.map((f) => [f.id, { ...f, ra: null }]));
  for (const e of eigen) {
    const f = m.get(e.id) ?? (e.t ? { id: e.id, t: e.t, y: e.y ?? null, typ: e.typ ?? "f", g: e.g ?? [], r: null, ra: null, ri: e.ri ?? null, v: e.v ?? null, d: e.d ?? "", min: e.min ?? null } : null);
    if (!f) continue;
    if ("chris" in e) f.r = e.chris ?? null;
    if ("ramona" in e) f.ra = e.ramona ?? null;
    if (e.dg && (!f.dg || f.dg.length === 4)) f.dg = e.dg;
    if (e.dgx) f.dg = e.dgx;
    if (e.w !== undefined) f.w = e.w || undefined;
    if (e.wf) f.wf = e.wf;
    m.set(e.id, f);
  }
  return [...m.values()];
}

export const istGesehen = (f: Pick<FilmBasis, "r" | "ra">) => f.r != null || f.ra != null;

export async function alleFilme(prisma: PrismaClient): Promise<FilmBasis[]> {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const roh = JSON.parse(await readFile(join(process.cwd(), "public", "game-ranking", "filme.json"), "utf8")) as { filme: Omit<FilmBasis, "ra">[] };
  const eigen = (await listCollection(prisma, "filme-eigen", { limit: 5000 })).map((d) => d.data as unknown as Parameters<typeof filmeZusammen>[1][number]);
  return filmeZusammen(roh.filme, eigen);
}

/** Die Titel, die der Seite wichtig sind: offene Watchlist (ohne Note von Chris oder Ramona), auch eigene neue Titel. */
export async function offeneTitel(prisma: PrismaClient): Promise<{ id: string; typ: "f" | "s" }[]> {
  return (await alleFilme(prisma)).filter((f) => !istGesehen(f) && f.w).map((f) => ({ id: f.id, typ: f.typ }));
}

/** Holt veraltete oder fehlende Einträge (höchstens PRO_LAUF), schreibt den Speicher; Rückgabe: Zahl neu geholter Titel. */
export async function filmeAktualisieren(prisma: PrismaClient, jetzt = new Date(), env: NodeJS.ProcessEnv = process.env, bilderMax = 150): Promise<number> {
  const k = schluessel(env);
  if (!k.tmdb && !k.omdb) return 0;
  const cur = ((await getDoc(prisma, FILME_PFAD))?.data ?? {}) as unknown as Partial<FilmeCache>;
  const filme: Record<string, FilmStand> = { ...(cur.filme ?? {}) };
  const faellig = (await offeneTitel(prisma)).filter((t) => {
    const e = filme[t.id];
    return !e || jetzt.getTime() - new Date(e.s).getTime() > FILME_ALTER_MS;
  });
  let n = 0;
  for (const t of faellig.slice(0, PRO_LAUF)) {
    try {
      filme[t.id] = await filmHolen(t.id, t.typ, k);
      n++;
    } catch (e) {
      merke(e); /* ein Titel schlägt fehl (Limit, Netz): nächster Lauf versucht ihn wieder */
    }
    await warte(PAUSE_MS);
  }
  if (n > 0 || !cur.stand) await setDoc(prisma, FILME_PFAD, { stand: jetzt.toISOString(), filme } as unknown as JsonObject);
  n += await bilderAktualisieren(prisma, jetzt, k, bilderMax).catch((e) => (merke(e), 0));
  n += await tagsAktualisieren(prisma, jetzt, k).catch((e) => (merke(e), 0));
  n += await rtAktualisieren(prisma, jetzt, k, bilderMax).catch((e) => (merke(e), 0));
  n += await tippsAktualisieren(prisma, jetzt, k).catch((e) => (merke(e), 0));
  return n;
}

/** Tipps-Liste höchstens alle 7 Tage neu (nur mit TMDB-Schlüssel); Chris' Listen kommen aus filme.json. */
async function tippsAktualisieren(prisma: PrismaClient, jetzt: Date, k: { tmdb: string; omdb: string }): Promise<number> {
  if (!k.tmdb) return 0;
  const cur = await getDoc(prisma, TIPPS_PFAD);
  const stand = typeof cur?.data.stand === "string" ? new Date(cur.data.stand).getTime() : 0;
  const ohneSprache = ((cur?.data.tipps as FilmTipp[] | undefined) ?? []).some((t) => !t.ol);
  if (jetzt.getTime() - stand < FILME_ALTER_MS && !ohneSprache) return 0;
  const tipps = await tippsHolen((await alleFilme(prisma)).filter(istGesehen), k, jetzt);
  if (!tipps.length) return 0;
  await setDoc(prisma, TIPPS_PFAD, { stand: jetzt.toISOString(), tipps } as unknown as JsonObject);
  return tipps.length;
}

export async function filmeFuerSeite(prisma: PrismaClient): Promise<FilmeCache & { tipps: FilmTipp[]; tags: Partial<TagsCache>; bilder: Record<string, string>; status: { stand: string | null; n: number; fehler: string[] }; schluessel: { tmdb: boolean; omdb: boolean } }> {
  const d = ((await getDoc(prisma, FILME_PFAD))?.data ?? {}) as unknown as Partial<FilmeCache>;
  const t = (await getDoc(prisma, TIPPS_PFAD))?.data as { tipps?: FilmTipp[] } | undefined;
  const tg = ((await getDoc(prisma, TAGS_PFAD))?.data ?? {}) as unknown as Partial<TagsCache>;
  const stt = ((await getDoc(prisma, STATUS_PFAD))?.data ?? {}) as { stand?: string; n?: number; fehler?: string[] };
  const bd = ((await getDoc(prisma, BILDER_PFAD))?.data ?? {}) as unknown as Partial<BilderCache>;
  const k = schluessel();
  return { stand: d.stand ?? null, laeuft, filme: d.filme ?? {}, tipps: (t?.tipps ?? []).filter((x) => !(x.ol && NICHT_SPRACHEN.has(x.ol))), tags: { tags: tg.tags ?? {}, namen: tg.namen ?? {} }, bilder: bd.bilder ?? {}, status: { stand: stt.stand ?? null, n: stt.n ?? 0, fehler: stt.fehler ?? [] }, schluessel: { tmdb: !!k.tmdb, omdb: !!k.omdb } };
}

/** Knopf „Jetzt neu holen“: höchstens alle 6 Stunden, und nur ein Lauf gleichzeitig. */
export async function filmeAnstossen(prisma: PrismaClient, jetzt = new Date()): Promise<"gestartet" | "laeuft" | "frisch" | "kein-schluessel"> {
  const k = schluessel();
  if (!k.tmdb && !k.omdb) return "kein-schluessel";
  if (laeuft) return "laeuft";
  const cur = await getDoc(prisma, FILME_PFAD);
  const stand = typeof cur?.data.stand === "string" ? new Date(cur.data.stand).getTime() : 0;
  const faellig = Object.keys((cur?.data.filme as object | undefined) ?? {}).length === 0;
  if (!faellig && jetzt.getTime() - stand < NEU_HOLEN_MIN_MS) {
    filmeStarten(prisma, jetzt, false, 1000); /* nichts veraltet, aber Fehlendes (Plakate, Rotten Tomatoes, Schlagwörter, Tipps) wird nachgeholt */
    return "gestartet";
  }
  filmeStarten(prisma, jetzt, true);
  return "gestartet";
}

/** Im Hintergrund starten; mit erzwingen=true werden alle Einträge als veraltet behandelt. */
export function filmeStarten(prisma: PrismaClient, jetzt = new Date(), erzwingen = false, bilderMax = erzwingen ? 1000 : 150): void {
  if (laeuft) return;
  laeuft = true;
  fehler = [];
  let zahl = 0;
  const lauf = erzwingen ? filmeAlleVeralten(prisma, jetzt).then(() => filmeAktualisieren(prisma, jetzt, process.env, bilderMax)) : filmeAktualisieren(prisma, jetzt, process.env, bilderMax);
  void lauf
    .then((n) => {
      zahl = n;
    })
    .catch((e) => merke(e))
    .then(() => setDoc(prisma, STATUS_PFAD, { stand: new Date().toISOString(), n: zahl, fehler } as unknown as JsonObject).catch(() => undefined))
    .finally(() => {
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

/** Erster Aufruf der Seite nach dem Einbau der Plakate: einmal alle holen (Speicher fehlt noch), danach nur noch im Nachtlauf Neues. */
let letzterBilderVersuch = 0;
export async function bilderErstholung(prisma: PrismaClient, jetzt = new Date()): Promise<void> {
  if (laeuft || !schluessel().tmdb || jetzt.getTime() - letzterBilderVersuch < 10 * 60 * 1000) return;
  letzterBilderVersuch = jetzt.getTime(); /* auch wenn nichts fehlt: die Seite fragt alle paar Sekunden, die Prüfung liest sonst jedes Mal Datei und Datenbank */
  const bilder = (((await getDoc(prisma, BILDER_PFAD))?.data ?? {}) as Partial<BilderCache>).bilder ?? {};
  const tipps = ((await getDoc(prisma, TIPPS_PFAD))?.data as { tipps?: FilmTipp[] } | undefined)?.tipps ?? [];
  const fehlt = [...tipps.map((t) => t.imdb), ...(await alleFilme(prisma)).map((f) => f.id)].some((id) => !(id in bilder)) || tipps.some((t) => !t.ol);
  if (!fehlt) return;
  filmeStarten(prisma, jetzt, false, 1000);
}
