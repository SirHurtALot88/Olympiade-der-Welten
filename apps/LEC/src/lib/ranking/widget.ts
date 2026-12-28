/**
 * Game Ranking: Handy-Widget und Release-Meldungen (Chris 06.12.2026: „Widget halbe und ganze Seite, Forecast und was man
 * kaufen könnte; für 7 Tage ausblenden können; Benachrichtigung, wenn etwas davon rauskommt“).
 *
 * - Releases: kommende Spiele der Steam-Wishlist mit festem Datum, ohne Ausgeblendetes und im Forecast Abgelehntes.
 * - Key-Deals: erschienene Wishlist-Spiele, deren bester Key bei KeyForSteam mindestens 40 % unter dem Steam-Preis liegt.
 *   Die Preise holt ein Hintergrundlauf alle 12 Stunden (angebote.ts, Wishlist und Hype-Spiele, ein Abruf pro Sekunde) und
 *   legt sie unter cache/deals ab, damit Widget und Seite „Angebote“ sofort antworten.
 * - Meldungen: Erscheint ein Wishlist-Spiel, geht eine Push-Meldung an die im Game Ranking angemeldeten Geräte.
 * Ausblenden steht in meta/widget.ausgeblendet ("r:<appid>" Release, "d:<appid>" Deal → bis-Zeitpunkt), die Seite schreibt es.
 */
import { filmeJob } from "./filme";
import { tagesSicherung } from "./sicherung";
import type { PrismaClient } from "@prisma/client";
import { forecast, type ForecastSpiel } from "./forecast";
import { abgelehnteIds, angeboteAktualisieren, DEALS_PFAD, preisZahl, type Angebot } from "./angebote";
import { getDoc, isPlainObject, setDoc, updateDoc, type JsonObject } from "./store";
import { sendPushToAll, type PushMessage } from "../push/send";
import { berlinDayAndHour } from "../dailyRun";
import { steamListeFaellig } from "./steamLauf";
import { besitzAppids, bibliothekFaellig } from "./bibliothek";

export const WIDGET_PFAD = "meta/widget";
export { DEALS_PFAD, preisZahl };
const DEAL_SCHWELLE = 0.4;
const DEALS_ALTER_MS = 12 * 60 * 60 * 1000;
const RELEASE_TAKT_MS = 2 * 60 * 60 * 1000;
const MELDE_FENSTER_S = 2 * 86400;

export type WidgetRelease = {
  appid: number;
  name: string;
  bild: string | null;
  release: number;
  datum: string;
  abstand: string;
  tage: number;
  koop: boolean;
};

export type WidgetDeal = {
  appid: number;
  name: string;
  bild: string | null;
  key: number;
  steam: number;
  ersparnis: number;
  haendler: string;
  link: string | null;
};

export type WidgetDaten = { releases: WidgetRelease[]; erschienen: WidgetRelease[]; deals: WidgetDeal[]; stand: string; dealsStand: string | null; wunsch: string };

/** Ausgeblendet, wenn ein Zeitpunkt in der Zukunft eingetragen ist. */
export function istAusgeblendet(ausg: unknown, key: string, jetzt: Date): boolean {
  if (!isPlainObject(ausg)) return false;
  const bis = ausg[key];
  return typeof bis === "string" && new Date(bis).getTime() > jetzt.getTime();
}

const TAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MONAT = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

function berlinDatum(sek: number): { tag: number; monat: number; jahr: number; wtag: number } {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(new Date(sek * 1000));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const w = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(g("weekday"));
  return { tag: Number(g("day")), monat: Number(g("month")), jahr: Number(g("year")), wtag: w };
}

/** Datum und Abstand so, wie das Widget sie zeigt („Di, 08.12.“, „in 2 Tagen“). */
export function datumTexte(sek: number, genauigkeit: string, jetzt: Date): { datum: string; abstand: string; tage: number } {
  const d = berlinDatum(sek);
  const h = berlinDayAndHour(jetzt).day.split("-").map(Number);
  const heute = Date.UTC(h[0], h[1] - 1, h[2]);
  const tage = Math.round((Date.UTC(d.jahr, d.monat - 1, d.tag) - heute) / 86400000);
  const zz = (n: number) => String(n).padStart(2, "0");
  const datum =
    genauigkeit === "date_month"
      ? `${MONAT[d.monat - 1]} ${d.jahr}`
      : `${TAG[d.wtag]}, ${zz(d.tag)}.${zz(d.monat)}.${d.jahr !== h[0] ? d.jahr : ""}`;
  const abstand = genauigkeit === "date_month" ? "" : tage <= 0 ? "heute" : tage === 1 ? "morgen" : `in ${tage} Tagen`;
  return { datum, abstand, tage };
}

/** Eintrag fürs Ausblenden (Seite und Android-Widget): nur "r:<appid>"/"d:<appid>", 1 bis 30 Tage, Standard 7. */
export function ausblendenPatch(
  key: unknown,
  name: unknown,
  tage: unknown,
  wiederZeigen: boolean,
  jetzt: Date
): { ausgeblendet: Record<string, string | null>; namen: Record<string, string> } | null {
  if (typeof key !== "string" || !/^[rd]:\d{1,10}$/.test(key)) return null;
  const t = typeof tage === "number" && Number.isFinite(tage) ? Math.min(30, Math.max(1, Math.round(tage))) : 7;
  const bis = wiederZeigen ? null : new Date(jetzt.getTime() + t * 86400_000).toISOString();
  const n = typeof name === "string" ? name.slice(0, 120) : "";
  return { ausgeblendet: { [key]: bis }, namen: n ? { [key]: n } : {} };
}

/** Datumsblock links: „08.12“ über „Di“, bei Monats-Releases „Jan“ über „2027“. */
export function datumBlock(r: Pick<WidgetRelease, "datum" | "abstand">): { oben: string; unten: string } {
  const m = r.datum.match(/^(\w+), (\d\d\.\d\d)\./);
  if (m) return { oben: m[2], unten: m[1] };
  const [monat, jahr] = r.datum.split(" ");
  return { oben: (monat ?? "").slice(0, 3), unten: jahr ?? "" };
}

/** Kommende Wishlist-Spiele mit Datum, früheste zuerst. */
export function releasesAus(spiele: ForecastSpiel[], ausg: unknown, abgelehnt: Set<number>, jetzt: Date, n: number): WidgetRelease[] {
  const j = jetzt.getTime() / 1000;
  return spiele
    .filter((s) => s.quellen.includes("wunsch") && s.kommend && s.release && /^date_(full|month)$/.test(s.genauigkeit) && s.release >= j - 86400)
    .filter((s) => !abgelehnt.has(s.appid) && !istAusgeblendet(ausg, `r:${s.appid}`, jetzt))
    .sort((a, b) => (a.release ?? 0) - (b.release ?? 0))
    .slice(0, n)
    .map((s) => {
      const t = datumTexte(s.release!, s.genauigkeit, jetzt);
      return { appid: s.appid, name: s.name, bild: s.bild, release: s.release!, datum: t.datum, abstand: t.abstand, tage: t.tage, koop: s.koop === "online" };
    });
}

/** „heute“, „gestern“, „vor 5 Tagen“, „vor 3 Wochen“, „vor 2 Monaten“ für schon erschienene Spiele. */
export function vorAbstand(tage: number): string {
  const t = -tage;
  if (t <= 0) return "heute";
  if (t === 1) return "gestern";
  if (t < 14) return `vor ${t} Tagen`;
  if (t < 60) return `vor ${Math.floor(t / 7)} Wochen`;
  return `vor ${Math.floor(t / 30)} Monaten`;
}

/** Zuletzt erschienene Wishlist-Spiele (Release in der Vergangenheit, genaues Datum), neueste zuerst (Chris 28.12.2026). */
export function erschienenAus(spiele: ForecastSpiel[], ausg: unknown, abgelehnt: Set<number>, jetzt: Date, n: number): WidgetRelease[] {
  const j = jetzt.getTime() / 1000;
  return spiele
    .filter((s) => s.quellen.includes("wunsch") && !s.kommend && s.release && s.genauigkeit === "date_full" && s.release <= j)
    .filter((s) => !abgelehnt.has(s.appid) && !istAusgeblendet(ausg, `r:${s.appid}`, jetzt))
    .sort((a, b) => (b.release ?? 0) - (a.release ?? 0))
    .slice(0, n)
    .map((s) => {
      const t = datumTexte(s.release!, s.genauigkeit, jetzt);
      return { appid: s.appid, name: s.name, bild: s.bild, release: s.release!, datum: t.datum, abstand: vorAbstand(t.tage), tage: t.tage, koop: s.koop === "online" };
    });
}

/** Widget: nur Wishlist-Keys ab 40 % unter Steam (ältere Cache-Einträge ohne quelle sind Wishlist). */
export function dealsAus(cache: unknown, ausg: unknown, jetzt: Date, n: number): WidgetDeal[] {
  const l = isPlainObject(cache) && Array.isArray(cache.deals) ? (cache.deals as unknown as (WidgetDeal & { quelle?: string })[]) : [];
  return l
    .filter((d) => (d.quelle ?? "wunsch") === "wunsch" && typeof d.key === "number" && d.ersparnis >= DEAL_SCHWELLE && !istAusgeblendet(ausg, `d:${d.appid}`, jetzt))
    .sort((a, b) => b.ersparnis - a.ersparnis)
    .slice(0, n)
    .map(({ appid, name, bild, key, steam, ersparnis, haendler, link }) => ({ appid, name, bild, key, steam, ersparnis, haendler, link }));
}

/** Seite „Angebote“: alles aus dem Cache ohne Ausgeblendetes, ohne Spiele aus dem Ranking und ohne abgelehnte Hype-Spiele. */
export function angeboteAus(cache: unknown, ausg: unknown, besitz: Set<number>, abgelehnt: Set<number>, jetzt: Date): Angebot[] {
  const l = isPlainObject(cache) && Array.isArray(cache.deals) ? (cache.deals as unknown as Angebot[]) : [];
  return l.filter(
    (d) =>
      typeof d.rabatt === "number" &&
      !istAusgeblendet(ausg, `d:${d.appid}`, jetzt) &&
      !besitz.has(d.appid) &&
      !(d.quelle === "hype" && abgelehnt.has(d.appid))
  );
}

export async function angeboteFuerSeite(prisma: PrismaClient, jetzt = new Date()) {
  const [cache, w, besitz, abg] = await Promise.all([getDoc(prisma, DEALS_PFAD), getDoc(prisma, WIDGET_PFAD), besitzAppids(prisma), abgelehnteIds(prisma)]);
  return {
    deals: angeboteAus(cache?.data, w?.data.ausgeblendet, besitz, abg, jetzt),
    stand: typeof cache?.data.stand === "string" ? cache.data.stand : null,
    laeuft: dealsLaeuft,
  };
}

async function steamProfil(prisma: PrismaClient): Promise<string> {
  const p = await getDoc(prisma, "meta/profil");
  return typeof p?.data.steamId === "string" ? p.data.steamId : "";
}

export async function widgetDaten(prisma: PrismaClient, n = 8, jetzt = new Date()): Promise<WidgetDaten> {
  const steam = await steamProfil(prisma);
  const [fc, w, cache, abg] = await Promise.all([
    steam ? forecast(steam) : Promise.resolve(null),
    getDoc(prisma, WIDGET_PFAD),
    getDoc(prisma, DEALS_PFAD),
    abgelehnteIds(prisma),
  ]);
  const ausg = w?.data.ausgeblendet;
  return {
    releases: fc ? releasesAus(fc.spiele, ausg, abg, jetzt, n) : [],
    erschienen: fc ? erschienenAus(fc.spiele, ausg, abg, jetzt, n) : [],
    deals: dealsAus(cache?.data, ausg, jetzt, n),
    stand: jetzt.toISOString(),
    dealsStand: typeof cache?.data.stand === "string" ? cache.data.stand : null,
    wunsch: !steam ? "keine-id" : fc?.wunsch.status ?? "fehler",
  };
}

/** Preise für Wishlist und Hype-Spiele neu holen (angebote.ts). */
export const dealsAktualisieren = angeboteAktualisieren;

/** Meldet Wishlist-Spiele, die seit kurzem erschienen sind, einmalig aufs Handy. */
export async function releaseCheck(prisma: PrismaClient, jetzt = new Date(), send?: Parameters<typeof sendPushToAll>[2]): Promise<string[]> {
  const steam = await steamProfil(prisma);
  if (!steam) return [];
  const fc = await forecast(steam, true);
  const w = await getDoc(prisma, WIDGET_PFAD);
  const gemeldet = isPlainObject(w?.data.gemeldet) ? w!.data.gemeldet : {};
  const ausg = w?.data.ausgeblendet;
  const j = jetzt.getTime() / 1000;
  const neu = fc.spiele.filter(
    (s) =>
      s.quellen.includes("wunsch") &&
      !s.kommend &&
      s.release &&
      s.release <= j &&
      s.release >= j - MELDE_FENSTER_S &&
      !(String(s.appid) in gemeldet) &&
      !istAusgeblendet(ausg, `r:${s.appid}`, jetzt)
  );
  const gesendet: string[] = [];
  for (const s of neu) {
    const msg: PushMessage = {
      title: `Jetzt auf Steam: ${s.name}`,
      body: ["Von deiner Wishlist", s.koop === "online" ? "Online-Koop" : null, s.preis].filter(Boolean).join(" · "),
      url: "/game-ranking",
      tag: `release-${s.appid}`,
    };
    await sendPushToAll(prisma, msg, send, "ranking").catch(() => undefined);
    gesendet.push(s.name);
  }
  if (neu.length) {
    const patch: JsonObject = { gemeldet: Object.fromEntries(neu.map((s) => [String(s.appid), jetzt.toISOString()])) };
    if (w) await updateDoc(prisma, WIDGET_PFAD, patch);
    else await setDoc(prisma, WIDGET_PFAD, patch);
  }
  return gesendet;
}

let letzterReleaseCheck = 0;
let dealsLaeuft = false;
const NEU_HOLEN_MIN_MS = 30 * 60 * 1000;

function dealsStarten(prisma: PrismaClient): void {
  dealsLaeuft = true;
  void dealsAktualisieren(prisma)
    .catch(() => undefined)
    .finally(() => {
      dealsLaeuft = false;
    });
}

/** Knopf „Jetzt neu holen“ auf der Seite: startet den Lauf, wenn keiner läuft und der letzte älter als 30 Minuten ist. */
export async function dealsAnstossen(prisma: PrismaClient, jetzt = new Date()): Promise<"gestartet" | "laeuft" | "frisch"> {
  if (dealsLaeuft) return "laeuft";
  const cache = await getDoc(prisma, DEALS_PFAD);
  const stand = typeof cache?.data.stand === "string" ? new Date(cache.data.stand).getTime() : 0;
  if (jetzt.getTime() - stand < NEU_HOLEN_MIN_MS) return "frisch";
  dealsStarten(prisma);
  return "gestartet";
}

/** Hintergrundtakt (instrumentation-node, alle 30 Minuten): Deals alle 12 Stunden, Release-Check alle 2 Stunden von 8 bis 23 Uhr. */
export async function rankingJobs(prisma: PrismaClient, jetzt = new Date()): Promise<void> {
  const cache = await getDoc(prisma, DEALS_PFAD);
  const stand = typeof cache?.data.stand === "string" ? new Date(cache.data.stand).getTime() : 0;
  if (!dealsLaeuft && jetzt.getTime() - stand > DEALS_ALTER_MS) dealsStarten(prisma);
  const { hour } = berlinDayAndHour(jetzt);
  /* Steam-Daten der Rankingspiele einmal am Tag, nachts, damit tagsüber nichts gegen Steam drängelt */
  if (hour >= 2 && hour <= 6) await steamListeFaellig(prisma, jetzt).catch(() => false);
  /* Filme (28.12.2026): Streaming und Rotten Tomatoes der offenen Watchlist, nachts, höchstens ein Titel alle 7 Tage */
  if (hour >= 2 && hour <= 6) await filmeJob(prisma, jetzt).catch(() => undefined);
  /* Tagessicherung aller Dokumente (18.12.2026), nachts, die letzten 14 bleiben */
  /* Steam-Bibliothek einmal am Tag, nachts (bibliothek.ts) */
  if (hour >= 2 && hour <= 6) {
    await bibliothekFaellig(prisma, jetzt).catch(() => false);
    await bibliothekFaellig(prisma, jetzt, "ramona").catch(() => false);
  }
  if (hour >= 3 && hour <= 5) await tagesSicherung(prisma, jetzt).catch(() => null);
  if (hour >= 8 && hour <= 23 && jetzt.getTime() - letzterReleaseCheck > RELEASE_TAKT_MS) {
    letzterReleaseCheck = jetzt.getTime();
    await releaseCheck(prisma, jetzt).catch(() => undefined);
  }
}
