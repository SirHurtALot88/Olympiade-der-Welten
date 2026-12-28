/**
 * Game Ranking: Top-Angebote (Chris 07.12.2026: „so ne Top-Angebote-Seite mit Top-Deals von meiner Wishlist oder Hype-Games“).
 *
 * Ein Hintergrundlauf (alle 12 Stunden, siehe widget.ts rankingJobs) holt für zwei Gruppen den Steam-Preis und das beste
 * Key-Angebot von KeyForSteam und legt alles unter cache/deals ab:
 *  - Wishlist: erschienene Spiele von Chris' Steam-Wishlist (die meistbewerteten zuerst, höchstens 60).
 *  - Hype: erschienene Spiele aus „Beliebt, neu erschienen“ und den Steam-Topsellern mit Hype ab 55, mindestens 200 Reviews
 *    und 70 % positiv, nicht im Ranking (besitzt Chris schon) und nicht im Forecast abgelehnt (höchstens 50).
 * Der beste Preis ist der günstigere aus Key und aktuellem Steam-Preis, der Rabatt zählt gegen den Steam-Normalpreis.
 * Das Widget nimmt davon nur Wishlist-Keys ab 40 % unter Steam; die Seite „Angebote“ zeigt alles und sortiert.
 */
import type { PrismaClient } from "@prisma/client";
import { forecast, topseller, type ForecastSpiel } from "./forecast";
import { keyPreis, type KeyPreis } from "./keypreis";
import { getDoc, listCollection, setDoc, type JsonObject } from "./store";
import { besitzAppids } from "./bibliothek";

export const DEALS_PFAD = "cache/deals";
export const HYPE_MIN = 55;
const HYPE_MIN_REVIEWS = 200;
const HYPE_MIN_POSITIV = 0.7;
/** Hype-Spiele ohne nennenswerten Rabatt (unter 10 %) gehören nicht in die Angebote. */
const HYPE_MIN_RABATT = 0.1;

export type AngebotQuelle = "wunsch" | "hype";

export type Angebot = {
  appid: number;
  name: string;
  bild: string | null;
  quelle: AngebotQuelle;
  /** Bester Key bei KeyForSteam, null ohne (sicheren) Treffer. */
  key: number | null;
  haendler: string | null;
  link: string | null;
  gutschein: string | null;
  /** Bisheriger Key-Tiefstpreis. */
  tiefst: number | null;
  /** Aktueller Steam-Preis, Normalpreis und Steam-Rabatt in Prozent. */
  steam: number;
  steamNormal: number;
  steamRabatt: number;
  /** Key gegenüber aktuellem Steam-Preis, 0 bis 1 (so nutzt es das Widget); 0 ohne Key. */
  ersparnis: number;
  /** Günstigster Weg (Key oder Steam) und dessen Rabatt gegen den Steam-Normalpreis, 0 bis 1. */
  bester: number;
  besterBei: "key" | "steam";
  rabatt: number;
  hype: number;
  hypeText: string;
  positiv: number;
  negativ: number;
  tags: string[];
  kurz: string;
  koop: "online" | "lokal" | null;
  earlyAccess: boolean;
  release: number | null;
  wunschPrio: number | null;
};

/** "29,99€" → 29.99 */
export function preisZahl(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = s.replace(/\./g, "").replace(",", ".").match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Steam-Normalpreis aus aktuellem Preis und Rabatt in Prozent. */
export function steamNormalpreis(preis: number, rabattPct: number): number {
  return rabattPct > 0 && rabattPct < 100 ? r2(preis / (1 - rabattPct / 100)) : preis;
}

/** Ein Angebot aus Forecast-Eintrag und Key-Preis; null, wenn es keinen Steam-Preis gibt (kostenlos, nicht kaufbar). */
export function angebotAus(s: ForecastSpiel, quelle: AngebotQuelle, k: KeyPreis | null): Angebot | null {
  const steam = preisZahl(s.preis);
  if (!steam || steam <= 0) return null;
  const sicher = k && k.gefunden && k.bester && !k.unsicher ? k : null;
  const key = sicher ? sicher.bester!.preis : null;
  const steamNormal = steamNormalpreis(steam, s.rabatt);
  const keyBesser = key != null && key < steam;
  const bester = keyBesser ? key! : steam;
  return {
    appid: s.appid,
    name: s.name,
    bild: s.bild,
    quelle,
    key,
    haendler: sicher ? sicher.bester!.haendler : null,
    link: sicher ? sicher.link : null,
    gutschein: sicher ? sicher.bester!.gutschein : null,
    tiefst: sicher?.tiefst ? sicher.tiefst.preis : null,
    steam,
    steamNormal,
    steamRabatt: s.rabatt,
    ersparnis: key != null ? r2(1 - key / steam) : 0,
    bester,
    besterBei: keyBesser ? "key" : "steam",
    rabatt: Math.max(0, r2(1 - bester / steamNormal)),
    hype: s.hype,
    hypeText: s.hypeText,
    positiv: s.positiv,
    negativ: s.negativ,
    tags: s.tags,
    kurz: s.kurz,
    koop: s.koop,
    earlyAccess: s.earlyAccess,
    release: s.release,
    wunschPrio: s.wunschPrio,
  };
}

const reviews = (s: ForecastSpiel) => s.positiv + s.negativ;

/** Welche Spiele der Lauf prüft: Wishlist (erschienen, mit Preis) und Hype-Spiele, die Chris noch nicht hat. */
export function angebotKandidaten(
  fc: ForecastSpiel[],
  top: ForecastSpiel[],
  besitz: Set<number>,
  abgelehnt: Set<number>,
  maxWunsch = 60,
  maxHype = 50
): { s: ForecastSpiel; quelle: AngebotQuelle }[] {
  const wunsch = fc
    .filter((s) => s.quellen.includes("wunsch") && !s.kommend && preisZahl(s.preis))
    .sort((a, b) => reviews(b) - reviews(a))
    .slice(0, maxWunsch);
  const wIds = new Set(wunsch.map((s) => s.appid));
  const pool = new Map<number, ForecastSpiel>();
  for (const s of [...fc.filter((x) => x.quellen.includes("neu")), ...top]) {
    const alt = pool.get(s.appid);
    if (!alt || s.hype > alt.hype) pool.set(s.appid, s);
  }
  const hype = [...pool.values()]
    .filter(
      (s) =>
        !wIds.has(s.appid) &&
        !s.kommend &&
        !s.erwachsen &&
        preisZahl(s.preis) &&
        !besitz.has(s.appid) &&
        !abgelehnt.has(s.appid) &&
        s.hype >= HYPE_MIN &&
        reviews(s) >= HYPE_MIN_REVIEWS &&
        s.positiv / reviews(s) >= HYPE_MIN_POSITIV
    )
    .sort((a, b) => b.hype - a.hype)
    .slice(0, maxHype);
  return [...wunsch.map((s) => ({ s, quelle: "wunsch" as const })), ...hype.map((s) => ({ s, quelle: "hype" as const }))];
}

/** Steam-App-IDs der Spiele im Ranking (ohne Archiv): die hat Chris schon. */
export async function rankingAppids(prisma: PrismaClient): Promise<Set<number>> {
  const l = await listCollection(prisma, "spiele", { limit: 5000 });
  const out = new Set<number>();
  for (const d of l) {
    const st = d.data.steam as { appid?: unknown } | null | undefined;
    const id = Number(st && typeof st === "object" ? st.appid : NaN);
    if (Number.isFinite(id) && id > 0 && !d.data.archiv) out.add(id);
  }
  return out;
}

export async function abgelehnteIds(prisma: PrismaClient): Promise<Set<number>> {
  const l = await listCollection(prisma, "forecast", { limit: 5000 });
  return new Set(l.filter((d) => d.data.status === "abgelehnt").map((d) => Number(d.id)));
}

/** Steam- und Key-Preise für Wishlist und Hype-Spiele neu holen und unter cache/deals ablegen. */
export async function angeboteAktualisieren(prisma: PrismaClient, maxWunsch = 60, maxHype = 50): Promise<number> {
  const p = await getDoc(prisma, "meta/profil");
  const steamId = typeof p?.data.steamId === "string" ? p.data.steamId : "";
  const [fc, top, besitz, abg] = await Promise.all([
    forecast(steamId),
    topseller().catch(() => [] as ForecastSpiel[]),
    besitzAppids(prisma),
    abgelehnteIds(prisma),
  ]);
  const deals: Angebot[] = [];
  for (const { s, quelle } of angebotKandidaten(fc.spiele, top, besitz, abg, maxWunsch, maxHype)) {
    let k: KeyPreis | null = null;
    try {
      k = await keyPreis(s.name, false);
    } catch {
      /* ohne Key weiter, der Steam-Preis zählt trotzdem */
    }
    const a = angebotAus(s, quelle, k);
    if (!a || (quelle === "hype" && a.rabatt < HYPE_MIN_RABATT)) continue;
    deals.push(a);
  }
  await setDoc(prisma, DEALS_PFAD, { stand: new Date().toISOString(), deals: deals as unknown as JsonObject[] });
  return deals.length;
}
