/**
 * Game Ranking: Chris' echte Steam-Bibliothek (Chris 28.12.2026: „Tipps für Spiele, die ich längst habe“).
 *
 * Bisher galt als „besitzt Chris“ nur, was im Ranking steht. Jetzt holt der Server einmal am Tag (nachts) die Besitzliste
 * samt Spielzeit von seinem öffentlichen Steam-Profil und legt sie unter cache/bibliothek ab:
 *  - ohne Schlüssel: Spieleliste des Profils (steamcommunity.com/profiles/<id>/games?tab=all&xml=1, notfalls die Profilseite)
 *  - mit STEAM_WEB_API_KEY in der Umgebung (so heißt er in deploy/hetzner/.env): IPlayerService/GetOwnedGames (zuverlässiger, mit „zuletzt gespielt“)
 * Ein Abruf pro Tag, im Arbeitsspeicher bleibt nur die Menge der App-IDs (10 Minuten), nicht die ganze Liste.
 */
import type { PrismaClient } from "@prisma/client";
import { id64Fuer } from "./forecast";
import { getDoc, isPlainObject, listCollection, setDoc, type JsonObject } from "./store";

export const BIBLIOTHEK_PFAD = "cache/bibliothek";
/** Ramonas Bibliothek (28.12.2026): eigene Liste, getrennt von Chris' und nie im Ranking; ihre Profil-ID steht in meta/ramona-steam. */
export const RAMONA_BIB_PFAD = "cache/bibliothek-ramona";
export const RAMONA_PROFIL_PFAD = "meta/ramona-steam";
export type BibWer = "chris" | "ramona";
export const bibPfad = (w: BibWer): string => (w === "ramona" ? RAMONA_BIB_PFAD : BIBLIOTHEK_PFAD);
async function profilEingabe(prisma: PrismaClient, w: BibWer): Promise<string> {
  const p = await getDoc(prisma, w === "ramona" ? RAMONA_PROFIL_PFAD : "meta/profil");
  return typeof p?.data.steamId === "string" ? p.data.steamId : "";
}
const TAKT_MS = 24 * 60 * 60 * 1000;
const NEU_HOLEN_MIN_MS = 30 * 60 * 1000;
const UA = { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Accept-Language": "de,en;q=0.8" };

/** [appid, Name, Minuten gespielt, zuletzt gespielt (Unix-Sekunden, 0 = unbekannt)] */
export type BibEintrag = [number, string, number, number];

export type BibStatus = "ok" | "privat-oder-leer" | "schluessel-noetig" | "keine-id" | "fehler";

const stundenZuMin = (s: string): number => {
  const n = Number(String(s).replace(/,/g, "").trim());
  return Number.isFinite(n) && n > 0 ? Math.round(n * 60) : 0;
};

const entities = (s: string): string =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Spieleliste aus der XML-Fassung des Profils. Stunden stehen mit Tausenderkomma ("1,234.5"). */
export function eintraegeAusXml(xml: string): BibEintrag[] {
  const out: BibEintrag[] = [];
  for (const m of xml.matchAll(/<game>([\s\S]*?)<\/game>/g)) {
    const b = m[1];
    const id = Number(b.match(/<appID>(\d+)<\/appID>/)?.[1]);
    if (!Number.isInteger(id) || id <= 0) continue;
    const name = entities((b.match(/<name><!\[CDATA\[([\s\S]*?)\]\]><\/name>/)?.[1] ?? b.match(/<name>([\s\S]*?)<\/name>/)?.[1] ?? "").trim());
    out.push([id, name.slice(0, 80), stundenZuMin(b.match(/<hoursOnRecord>([^<]*)<\/hoursOnRecord>/)?.[1] ?? ""), 0]);
  }
  return out;
}

/** Spieleliste aus dem Datenattribut der Profilseite (data-profile-gameslist) oder aus einer GetOwnedGames-Antwort. */
export function eintraegeAusJson(j: unknown): BibEintrag[] {
  const roh = isPlainObject(j) ? (Array.isArray(j.rgGames) ? j.rgGames : isPlainObject(j.response) && Array.isArray(j.response.games) ? j.response.games : []) : [];
  const out: BibEintrag[] = [];
  for (const g of roh) {
    if (!isPlainObject(g)) continue;
    const id = Number(g.appid);
    if (!Number.isInteger(id) || id <= 0) continue;
    const min = typeof g.playtime_forever === "number" ? g.playtime_forever : stundenZuMin(String(g.hours_forever ?? g.hours ?? ""));
    const zuletzt = Number(g.rtime_last_played ?? g.last_played ?? 0);
    out.push([id, String(g.name ?? "").slice(0, 80), Math.max(0, Math.round(min)), Number.isFinite(zuletzt) && zuletzt > 0 ? zuletzt : 0]);
  }
  return out;
}

export function eintraegeAusHtml(html: string): BibEintrag[] {
  const a = html.match(/data-profile-gameslist="([^"]*)"/)?.[1];
  if (!a) return [];
  try {
    return eintraegeAusJson(JSON.parse(entities(a)));
  } catch {
    return [];
  }
}

/** Erkennt die Antwort und liest die Liste, egal ob XML, Profilseite oder JSON. */
export function eintraegeAusAntwort(text: string): BibEintrag[] {
  const t = text.trim();
  if (t.startsWith("{")) {
    try {
      return eintraegeAusJson(JSON.parse(t));
    } catch {
      return [];
    }
  }
  return t.includes("<gamesList") || t.includes("<game>") ? eintraegeAusXml(t) : eintraegeAusHtml(t);
}

/** Doppelte App-IDs zusammenfassen (mehr Spielzeit gewinnt), nach Spielzeit absteigend. */
export function eintraegeBereinigen(l: BibEintrag[]): BibEintrag[] {
  const m = new Map<number, BibEintrag>();
  for (const e of l) {
    const alt = m.get(e[0]);
    if (!alt || e[2] > alt[2]) m.set(e[0], e);
  }
  return [...m.values()].sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1]));
}

async function text(url: string): Promise<string> {
  const r = await fetch(url, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`Steam antwortet ${r.status}`);
  return r.text();
}

/** Der Schlüssel liegt als STEAM_WEB_API_KEY in deploy/hetzner/.env (compose reicht ihn an lec-app durch). */
export const steamSchluessel = (): string => (process.env.STEAM_WEB_API_KEY ?? process.env.STEAM_API_KEY ?? "").trim();

export async function bibliothekHolen(id64: string): Promise<BibEintrag[]> {
  const key = steamSchluessel();
  if (key) {
    const u = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(key)}&steamid=${id64}&include_appinfo=1&include_played_free_games=1&format=json`;
    const l = eintraegeAusAntwort(await text(u));
    if (l.length) return eintraegeBereinigen(l);
  }
  const basis = `https://steamcommunity.com/profiles/${id64}/games`;
  let l = eintraegeAusAntwort(await text(`${basis}?tab=all&xml=1`));
  if (!l.length) l = eintraegeAusAntwort(await text(`${basis}/?tab=all`));
  return eintraegeBereinigen(l);
}

export type BibliothekDoc = { stand: string; steam: string; status: BibStatus; anzahl: number; spiele: BibEintrag[]; fehler?: string };

const laeuft: Record<BibWer, boolean> = { chris: false, ramona: false };

/** Holt die Bibliothek und speichert sie. Bei Fehlern bleibt die alte Liste stehen, nur Status und Fehler ändern sich. */
export async function bibliothekAktualisieren(prisma: PrismaClient, wer: BibWer = "chris"): Promise<BibliothekDoc | null> {
  const eingabe = await profilEingabe(prisma, wer);
  const alt = await getDoc(prisma, bibPfad(wer));
  const jetzt = new Date().toISOString();
  const alteListe = Array.isArray(alt?.data.spiele) ? (alt!.data.spiele as unknown as BibEintrag[]) : [];
  const merke = async (d: Partial<BibliothekDoc> & { status: BibStatus }): Promise<BibliothekDoc> => {
    const doc: BibliothekDoc = { stand: jetzt, steam: "", anzahl: alteListe.length, spiele: alteListe, ...d };
    await setDoc(prisma, bibPfad(wer), doc as unknown as JsonObject);
    return doc;
  };
  if (!eingabe) return merke({ status: "keine-id" });
  try {
    const id = await id64Fuer(eingabe);
    if (!id) return merke({ status: "fehler", fehler: "Steam-ID nicht gefunden" });
    const l = await bibliothekHolen(id);
    /* Ohne Schlüssel schickt Steam die Spieleliste inzwischen auf die Anmeldeseite (28.12.2026 geprüft) */
    if (!l.length) return merke({ status: steamSchluessel() ? "privat-oder-leer" : "schluessel-noetig", steam: id });
    memCache[wer] = null;
    return merke({ status: "ok", steam: id, anzahl: l.length, spiele: l });
  } catch (e) {
    return merke({ status: "fehler", fehler: e instanceof Error ? e.message : "Steam nicht erreichbar" });
  }
}

/** Nachts einmal am Tag im Hintergrund (rankingJobs). */
export async function bibliothekFaellig(prisma: PrismaClient, jetzt = new Date(), wer: BibWer = "chris"): Promise<boolean> {
  if (laeuft[wer]) return false;
  if (wer === "ramona" && !(await profilEingabe(prisma, wer))) return false;
  const d = await getDoc(prisma, bibPfad(wer));
  const ok = d?.data.status === "ok";
  const stand = typeof d?.data.stand === "string" ? new Date(d.data.stand).getTime() : 0;
  /* nach einem Fehler schon nach 2 Stunden wieder, sonst nach 24 */
  if (jetzt.getTime() - stand < (ok ? TAKT_MS : 2 * 60 * 60 * 1000)) return false;
  laeuft[wer] = true;
  void bibliothekAktualisieren(prisma, wer)
    .catch(() => undefined)
    .finally(() => {
      laeuft[wer] = false;
    });
  return true;
}

/** Knopf auf der Seite: höchstens alle 30 Minuten. */
export async function bibliothekAnstossen(prisma: PrismaClient, jetzt = new Date(), wer: BibWer = "chris"): Promise<"gestartet" | "laeuft" | "frisch"> {
  if (laeuft[wer]) return "laeuft";
  const d = await getDoc(prisma, bibPfad(wer));
  const stand = typeof d?.data.stand === "string" ? new Date(d.data.stand).getTime() : 0;
  if (jetzt.getTime() - stand < NEU_HOLEN_MIN_MS) return "frisch";
  laeuft[wer] = true;
  void bibliothekAktualisieren(prisma, wer)
    .catch(() => undefined)
    .finally(() => {
      laeuft[wer] = false;
    });
  return "gestartet";
}

const memCache: Record<BibWer, { am: number; ids: Set<number> } | null> = { chris: null, ramona: null };
const MEM_MS = 10 * 60 * 1000;

/** App-IDs der Bibliothek (nur die Menge, 10 Minuten im Speicher). */
export async function bibliothekIds(prisma: PrismaClient, wer: BibWer = "chris"): Promise<Set<number>> {
  const c = memCache[wer];
  if (c && Date.now() - c.am < MEM_MS) return c.ids;
  const d = await getDoc(prisma, bibPfad(wer));
  const l = Array.isArray(d?.data.spiele) ? (d!.data.spiele as unknown[]) : [];
  const ids = new Set<number>();
  for (const e of l) if (Array.isArray(e) && Number.isInteger(e[0])) ids.add(e[0] as number);
  memCache[wer] = { am: Date.now(), ids };
  return ids;
}

/** Was Chris schon hat: Spiele im Ranking (ohne Archiv) plus die ganze Steam-Bibliothek. */
export async function besitzAppids(prisma: PrismaClient): Promise<Set<number>> {
  const out = new Set(await bibliothekIds(prisma));
  const l = await listCollection(prisma, "spiele", { limit: 5000 });
  for (const d of l) {
    const st = d.data.steam as { appid?: unknown } | null | undefined;
    const id = Number(st && typeof st === "object" ? st.appid : NaN);
    if (Number.isFinite(id) && id > 0 && !d.data.archiv) out.add(id);
  }
  return out;
}
