/**
 * Game Ranking: Handy-Widget und Release-Meldungen (Chris 06.12.2026: „Widget halbe und ganze Seite, Forecast und was man
 * kaufen könnte; für 7 Tage ausblenden können; Benachrichtigung, wenn etwas davon rauskommt“).
 *
 * - Releases: kommende Spiele der Steam-Wishlist mit festem Datum, ohne Ausgeblendetes und im Forecast Abgelehntes.
 * - Key-Deals: erschienene Wishlist-Spiele, deren bester Key bei KeyForSteam mindestens 40 % unter dem Steam-Preis liegt.
 *   Die Key-Preise holt ein Hintergrundlauf alle 12 Stunden (höchstens 60 Spiele, ein Abruf pro Sekunde) und legt sie
 *   unter cache/deals ab, damit das Widget sofort antwortet.
 * - Meldungen: Erscheint ein Wishlist-Spiel, geht eine Push-Meldung an die im Game Ranking angemeldeten Geräte.
 * Ausblenden steht in meta/widget.ausgeblendet ("r:<appid>" Release, "d:<appid>" Deal → bis-Zeitpunkt), die Seite schreibt es.
 */
import type { PrismaClient } from "@prisma/client";
import { forecast, type ForecastSpiel } from "./forecast";
import { keyPreis } from "./keypreis";
import { getDoc, isPlainObject, listCollection, setDoc, updateDoc, type JsonObject } from "./store";
import { sendPushToAll, type PushMessage } from "../push/send";
import { berlinDayAndHour } from "../dailyRun";

export const WIDGET_PFAD = "meta/widget";
export const DEALS_PFAD = "cache/deals";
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

export type WidgetDaten = { releases: WidgetRelease[]; deals: WidgetDeal[]; stand: string; dealsStand: string | null; wunsch: string };

/** "29,99€" → 29.99 */
export function preisZahl(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = s.replace(/\./g, "").replace(",", ".").match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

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

export function dealsAus(cache: unknown, ausg: unknown, jetzt: Date, n: number): WidgetDeal[] {
  const l = isPlainObject(cache) && Array.isArray(cache.deals) ? (cache.deals as unknown as WidgetDeal[]) : [];
  return l.filter((d) => d.ersparnis >= DEAL_SCHWELLE && !istAusgeblendet(ausg, `d:${d.appid}`, jetzt)).sort((a, b) => b.ersparnis - a.ersparnis).slice(0, n);
}

async function steamProfil(prisma: PrismaClient): Promise<string> {
  const p = await getDoc(prisma, "meta/profil");
  return typeof p?.data.steamId === "string" ? p.data.steamId : "";
}

async function abgelehnteIds(prisma: PrismaClient): Promise<Set<number>> {
  const l = await listCollection(prisma, "forecast", { limit: 5000 });
  return new Set(l.filter((d) => d.data.status === "abgelehnt").map((d) => Number(d.id)));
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
    deals: dealsAus(cache?.data, ausg, jetzt, n),
    stand: jetzt.toISOString(),
    dealsStand: typeof cache?.data.stand === "string" ? cache.data.stand : null,
    wunsch: !steam ? "keine-id" : fc?.wunsch.status ?? "fehler",
  };
}

/** Key-Preise für erschienene Wishlist-Spiele neu holen (die meistbewerteten zuerst, höchstens `max`). */
export async function dealsAktualisieren(prisma: PrismaClient, max = 60): Promise<number> {
  const steam = await steamProfil(prisma);
  if (!steam) return 0;
  const fc = await forecast(steam);
  const kandidaten = fc.spiele
    .filter((s) => s.quellen.includes("wunsch") && !s.kommend && preisZahl(s.preis))
    .sort((a, b) => b.positiv + b.negativ - (a.positiv + a.negativ))
    .slice(0, max);
  const deals: JsonObject[] = [];
  for (const s of kandidaten) {
    try {
      const k = await keyPreis(s.name, false);
      const steamPreis = preisZahl(s.preis)!;
      if (!k.gefunden || !k.bester || k.unsicher) continue;
      const ersparnis = Math.round((1 - k.bester.preis / steamPreis) * 100) / 100;
      deals.push({ appid: s.appid, name: s.name, bild: s.bild, key: k.bester.preis, steam: steamPreis, ersparnis, haendler: k.bester.haendler, link: k.link });
    } catch {
      /* ein Spiel ohne Antwort überspringen */
    }
  }
  await setDoc(prisma, DEALS_PFAD, { stand: new Date().toISOString(), deals: deals as unknown as JsonObject[] });
  return deals.length;
}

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

/** Hintergrundtakt (instrumentation-node, alle 30 Minuten): Deals alle 12 Stunden, Release-Check alle 2 Stunden von 8 bis 23 Uhr. */
export async function rankingJobs(prisma: PrismaClient, jetzt = new Date()): Promise<void> {
  const cache = await getDoc(prisma, DEALS_PFAD);
  const stand = typeof cache?.data.stand === "string" ? new Date(cache.data.stand).getTime() : 0;
  if (!dealsLaeuft && jetzt.getTime() - stand > DEALS_ALTER_MS) {
    dealsLaeuft = true;
    void dealsAktualisieren(prisma)
      .catch(() => undefined)
      .finally(() => {
        dealsLaeuft = false;
      });
  }
  const { hour } = berlinDayAndHour(jetzt);
  if (hour >= 8 && hour <= 23 && jetzt.getTime() - letzterReleaseCheck > RELEASE_TAKT_MS) {
    letzterReleaseCheck = jetzt.getTime();
    await releaseCheck(prisma, jetzt).catch(() => undefined);
  }
}
