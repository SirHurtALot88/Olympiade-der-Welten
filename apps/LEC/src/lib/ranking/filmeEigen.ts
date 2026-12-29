/**
 * Game Ranking, Reiter „Filme“ als eigene kleine IMDb (Chris 28.12.2026): Titel suchen, auf die Watchlist setzen, bewerten,
 * getrennte Noten für Chris und Ramona (1 bis 10 wie bei IMDb). Der IMDb-Export (public/game-ranking/filme.json) ist nur der
 * Startbestand; alles Eigene liegt in der Sammlung filme-eigen/<IMDb-Nummer>:
 *  - Titel aus dem Export: nur die Abweichungen { chris?, ramona?, w? } (w: 1 = Watchlist, 0 = runter).
 *  - Neue Titel: dazu die Stammdaten { t, y, typ, g, ri, v, d, min }.
 * Noten sind immer ganze Zahlen 1 bis 10 oder null (Note löschen).
 */
import type { PrismaClient } from "@prisma/client";
import { GENRE_NAMEN, schluessel, wertungenAus, type Liste } from "./filme";
import { getDoc, listCollection, setDoc, type JsonObject } from "./store";

export const EIGEN = "filme-eigen";
const UA = { "User-Agent": "game-ranking/1.0" };

export type FilmEigen = { id: string; chris?: number | null; ramona?: number | null; w?: 0 | 1; wf?: Liste; t?: string; y?: number | null; typ?: "f" | "s"; g?: string[]; ri?: number | null; v?: number | null; d?: string; min?: number | null; am?: string; dg?: string; dgx?: string | null; nm?: 1 };
export type Treffer = { tmdb: number; typ: "f" | "s"; t: string; y: number | null; txt: string };

export const liste = (x: unknown): Liste | 0 | undefined => (x === false || x === 0 ? 0 : x === true || x === "beide" ? "beide" : x === "chris" || x === "ramona" ? x : undefined);

export const note = (x: unknown): number | null | undefined => {
  if (x === null) return null;
  const n = typeof x === "string" && x.trim() !== "" ? Number(x.replace(",", ".")) : x;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 10 ? n : undefined;
};

async function tmdb(pfad: string, key: string): Promise<unknown> {
  const bearer = key.startsWith("eyJ");
  const url = `https://api.themoviedb.org/3/${pfad}${bearer ? "" : `${pfad.includes("?") ? "&" : "?"}api_key=${encodeURIComponent(key)}`}`;
  const r = await fetch(url, { headers: bearer ? { ...UA, Authorization: `Bearer ${key}` } : UA, cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}

const jahr = (s?: string) => Number((s ?? "").slice(0, 4)) || null;

export async function filmSuche(q: string, key = schluessel().tmdb): Promise<Treffer[]> {
  const text = q.trim().slice(0, 100);
  if (!key || text.length < 2) return [];
  const j = (await tmdb(`search/multi?language=de-DE&include_adult=false&query=${encodeURIComponent(text)}`, key)) as {
    results?: { id: number; media_type: string; title?: string; name?: string; release_date?: string; first_air_date?: string; overview?: string }[];
  };
  return (j.results ?? [])
    .filter((r) => r.media_type === "movie" || r.media_type === "tv")
    .slice(0, 8)
    .map((r) => ({ tmdb: r.id, typ: r.media_type === "tv" ? ("s" as const) : ("f" as const), t: r.title ?? r.name ?? "", y: jahr(r.release_date ?? r.first_air_date), txt: (r.overview ?? "").slice(0, 200) }));
}

/** Stammdaten eines TMDB-Titels samt IMDb-Nummer (ohne IMDb-Nummer kein Eintrag). */
export async function filmDetails(tmdbId: number, typ: "f" | "s", k = schluessel()): Promise<Required<Pick<FilmEigen, "id" | "t" | "typ" | "g">> & FilmEigen> {
  if (!k.tmdb) throw new Error("TMDB-Schlüssel fehlt");
  const art = typ === "s" ? "tv" : "movie";
  const d = (await tmdb(`${art}/${tmdbId}?language=de-DE&append_to_response=external_ids,credits`, k.tmdb)) as {
    title?: string; name?: string; release_date?: string; first_air_date?: string; genres?: { id: number }[]; vote_average?: number; vote_count?: number; runtime?: number;
    external_ids?: { imdb_id?: string }; imdb_id?: string; credits?: { crew?: { job?: string; name?: string }[] }; created_by?: { name?: string }[];
  };
  const id = d.imdb_id || d.external_ids?.imdb_id;
  if (!id || !/^tt\d+$/.test(id)) throw new Error("keine IMDb-Nummer");
  let ri: number | null = d.vote_average ? Math.round(d.vote_average * 10) / 10 : null;
  if (k.omdb) {
    try {
      const r = await fetch(`https://www.omdbapi.com/?i=${id}&apikey=${encodeURIComponent(k.omdb)}`, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(15000) });
      const w = wertungenAus(await r.json());
      if (w.imdb != null) ri = w.imdb;
    } catch {
      /* TMDB-Wertung genügt */
    }
  }
  const regie = typ === "f" ? (d.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name).filter(Boolean).join(", ") : (d.created_by ?? []).map((c) => c.name).filter(Boolean).join(", ");
  return {
    id, t: d.title ?? d.name ?? "", y: jahr(d.release_date ?? d.first_air_date), typ,
    g: [...new Set((d.genres ?? []).map((x) => GENRE_NAMEN[x.id]).filter(Boolean))], ri, v: d.vote_count ?? null, d: regie ?? "", min: d.runtime ?? null,
  };
}

/** Schreibt Noten und Watchlist-Flag; neue Titel (nicht im Export, noch nicht eigen) brauchen die Stammdaten aus `neu`. */
export async function eigenSchreiben(prisma: PrismaClient, id: string, aenderung: { chris?: number | null; ramona?: number | null; w?: 0 | 1; wf?: Liste }, neu?: Partial<FilmEigen>): Promise<FilmEigen> {
  if (!/^tt\d+$/.test(id)) throw new Error("ungültige IMDb-Nummer");
  const cur = ((await getDoc(prisma, `${EIGEN}/${id}`))?.data ?? {}) as unknown as Partial<FilmEigen>;
  const doc: FilmEigen = { ...neu, ...cur, id, am: new Date().toISOString() };
  for (const k of ["chris", "ramona"] as const) if (k in aenderung && aenderung[k] !== undefined) doc[k] = aenderung[k];
  if (!doc.dg && [doc.chris, doc.ramona].some((n) => n != null)) doc.dg = new Date().toISOString().slice(0, 10);
  if (aenderung.w !== undefined) doc.w = aenderung.w;
  if (aenderung.w === 1) delete doc.nm;
  if (aenderung.wf) doc.wf = aenderung.wf;
  await setDoc(prisma, `${EIGEN}/${id}`, JSON.parse(JSON.stringify(doc)) as JsonObject);
  return doc;
}

export const filmeEigeneListe = async (prisma: PrismaClient) => (await listCollection(prisma, EIGEN, { limit: 5000 })).map((d) => d.data as unknown as FilmEigen);

/** Ein Eintrag aus dem Claude-Link: { id | titel(+jahr, typ), chris?, ramona?, watchlist? }. Titel ohne Nummer werden bei TMDB gesucht. */
export async function filmAusClaude(prisma: PrismaClient, e: unknown, bekannt: Set<string>): Promise<{ ok: true; id: string; t: string } | { ok: false; grund: string }> {
  const o = (e ?? {}) as { id?: unknown; titel?: unknown; jahr?: unknown; typ?: unknown; chris?: unknown; ramona?: unknown; watchlist?: unknown };
  const aend: { chris?: number | null; ramona?: number | null; w?: 0 | 1; wf?: Liste } = {};
  for (const k of ["chris", "ramona"] as const) {
    if (!(k in o)) continue;
    const n = note(o[k]);
    if (n === undefined) return { ok: false, grund: `${k}: Note ganze Zahl 1 bis 10 oder null` };
    aend[k] = n;
  }
  if (o.watchlist !== undefined) {
    const l = liste(o.watchlist);
    if (l === undefined) return { ok: false, grund: "watchlist: true, false, chris, ramona oder beide" };
    aend.w = l ? 1 : 0;
    if (l) aend.wf = l;
  }
  if (!Object.keys(aend).length) return { ok: false, grund: "weder Note noch watchlist" };
  let id = typeof o.id === "string" && /^tt\d+$/.test(o.id) ? o.id : "";
  if (id && !bekannt.has(id) && typeof o.titel === "string" && o.titel.trim()) id = "";
  let neu: Partial<FilmEigen> | undefined;
  if (!id) {
    const titel = typeof o.titel === "string" ? o.titel.trim() : "";
    if (!titel) return { ok: false, grund: "id (tt…) oder titel nötig" };
    const typ = o.typ === "s" ? "s" : undefined;
    const treffer = (await filmSuche(titel).catch(() => [])).filter((t) => (!typ || t.typ === typ) && (!o.jahr || t.y === Number(o.jahr)));
    if (!treffer.length) return { ok: false, grund: `kein Treffer für „${titel}“${o.jahr ? ` (${String(o.jahr)})` : ""}` };
    if (treffer.length > 1 && !o.jahr && treffer[0].t.toLowerCase() !== titel.toLowerCase()) return { ok: false, grund: `mehrdeutig, bitte jahr angeben: ${treffer.slice(0, 3).map((t) => `${t.t} (${t.y})`).join("; ")}` };
    neu = await filmDetails(treffer[0].tmdb, treffer[0].typ);
    id = neu.id as string;
  } else if (!bekannt.has(id)) {
    return { ok: false, grund: "Nummer unbekannt: bitte titel (+jahr) angeben, dann wird der Titel angelegt" };
  }
  const doc = await eigenSchreiben(prisma, id, aend, neu);
  return { ok: true, id, t: doc.t ?? neu?.t ?? id };
}
