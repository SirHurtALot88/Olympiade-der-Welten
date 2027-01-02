import type { PrismaClient } from "@prisma/client";
import { berlinDayAndHour } from "../dailyRun";
import { isEbayConnected } from "../ebay/adsSync";
import { EbayError } from "../ebay/oauth";
import { setzeEbayPreis } from "../ebay/price";
import { revalidiere } from "../dashboard/sortimentCache";
import { ABVERKAUF_ARTIKEL } from "./abverkaufMindestsatz";
import { currentRate, loadRateHistory, type RateEntry } from "./rates";
import { ladeRegelArtikel } from "./regelwerkLoad";
import { tageOhneVerkauf, type RegelArtikel } from "./regelwerk";

/**
 * Trash-Regel (Chris 02.01.2027): Günstige Einzelkarten, die sich nicht verkaufen, gehen nachts selbst auf 3,99 €, ohne Rückfrage.
 *  - Preis über 3,99 € und unter 5 €, Bestand, laufendes eBay-Angebot, Einzelkarte (kein 3er-Pack),
 *  - nicht in einem laufenden Test (bis 17.01.) und nicht in der Ladenhüter-Gruppe `ABVERKAUF_ARTIKEL`,
 *  - über 90 Tage ohne Verkauf UND seit mindestens 7 Tagen auf 20 % Anzeige, sonst über 180 Tage ohne Verkauf.
 * Nie tiefer als 3,99 €; alle anderen Preise ändert nur Chris (Seite Heute). Hat Chris den Preis nach einer Senkung selbst geändert,
 * lässt die Regel die Karte 90 Tage in Ruhe. Der Preis geht über `setzeEbayPreis` (eBay und LEC), Grund „Trash-Regel“ im Preisprotokoll.
 * Die 7 Tage sind unsere Auslegung: frisch auf 20 % angehobene Karten sollen nicht sofort auch im Preis fallen.
 */
export const TRASH_PREIS = 3.99;
export const TRASH_OBEN = 5;
export const TRASH_TAGE_MIT_WERBUNG = 90;
export const TRASH_TAGE_OHNE_WERBUNG = 180;
export const TRASH_SATZ = 20;
export const TRASH_SATZ_SEIT_TAGE = 7;
export const TRASH_SPERRE_TAGE = 90;
/** Sicherheitsnetz je Nacht (nicht fachlich): läuft ein Fehler in der Auswahl aus dem Ruder, werden nie mehr als so viele Preise gesenkt. */
export const TRASH_MAX_JE_NACHT = 40;
export const TRASH_GRUND = "Trash-Regel";
/** Erster Berliner Tag, an dem der Nachtlauf etwas ändern darf: bis dahin sieht Chris' Agent die Vorschau (GET /api/trash-regel) an echten Daten an (02.01.2027). */
export const TRASH_START_AB = "2027-01-04";
export const TRASH_GRUND_ZURUECK = "Trash-Regel zurück";
export const TRASH_NACHT_VON = 2;
export const TRASH_NACHT_BIS = 5;
const KEY = "pricing.trashRegel.state";
const DAY = 86_400_000;

export interface TrashKandidat {
  articleId: string;
  name: string;
  preis: number;
  tage: number | null;
  satz: number;
  satzSeit: Date | null;
}
export interface TrashEntscheidung extends TrashKandidat {
  weg: "90 Tage mit 20 % Werbung" | "180 Tage";
}

export interface PreisAenderung {
  at: Date;
  reason: string | null;
}

/** Hat Chris (oder eBay/Billbee) den Preis nach der letzten Trash-Senkung geändert, und liegt das höchstens `TRASH_SPERRE_TAGE` zurück? */
export function trashGesperrt(aenderungen: PreisAenderung[], now: Date): boolean {
  const auto = aenderungen.filter((c) => c.reason === TRASH_GRUND);
  if (auto.length === 0) return false;
  const letzte = Math.max(...auto.map((c) => c.at.getTime()));
  return aenderungen.some((c) => c.reason !== TRASH_GRUND && c.at.getTime() > letzte && now.getTime() - c.at.getTime() < TRASH_SPERRE_TAGE * DAY);
}

/**
 * Tage ohne Verkauf für diese Regel: Zeit seit dem späteren von letztem Verkauf und Einstelldatum des laufenden Angebots (Koordinator 02.01.2027:
 * Chris legt verkaufte Karten als neue Artikel an, der letzte Verkauf gehört dann zu einem früheren Angebot). Unbekanntes Alter zählt nicht als jung.
 */
export function trashTage(a: Pick<RegelArtikel, "daysSinceSale" | "listedDays">): number | null {
  const t = tageOhneVerkauf(a);
  if (t === null) return null;
  return a.listedDays !== null ? Math.min(t, a.listedDays) : t;
}

/** Rein: gehört die Karte jetzt auf 3,99 €? */
export function trashWeg(a: RegelArtikel, satz: { rate: number; entry: RateEntry | null }, now: Date): TrashEntscheidung["weg"] | null {
  if (!a.active || a.stock === null || a.stock <= 0) return null;
  if (a.inTest || ABVERKAUF_ARTIKEL.has(a.articleId)) return null;
  if ((a.packQty ?? 1) !== 1) return null;
  if (a.price === null || !(a.price > TRASH_PREIS + 0.005) || !(a.price < TRASH_OBEN)) return null;
  const t = trashTage(a);
  if (t === null) return null;
  if (t > TRASH_TAGE_OHNE_WERBUNG) return "180 Tage";
  const seit = satz.entry?.since ?? null;
  if (t > TRASH_TAGE_MIT_WERBUNG && satz.rate >= TRASH_SATZ - 1e-9 && seit && now.getTime() - seit.getTime() >= TRASH_SATZ_SEIT_TAGE * DAY) return "90 Tage mit 20 % Werbung";
  return null;
}

export interface TrashPlan {
  dran: TrashEntscheidung[];
  /** Wegen Chris' eigener Preisänderung übersprungen. */
  gesperrt: number;
  /** Alle, die die Regel sonst treffen würde, aber erst später (noch keine 7 Tage auf 20 % oder noch nicht 90 Tage). */
  spaeter: number;
}

export async function planeTrash(prisma: PrismaClient, now: Date = new Date()): Promise<TrashPlan> {
  const { artikel, history } = await ladeRegelArtikel(prisma, now);
  const kandidaten = artikel.filter((a) => a.active && a.stock !== null && a.stock > 0 && !a.inTest && !ABVERKAUF_ARTIKEL.has(a.articleId) && (a.packQty ?? 1) === 1 && a.price !== null && a.price > TRASH_PREIS + 0.005 && a.price < TRASH_OBEN);
  const ids = kandidaten.map((a) => a.articleId);
  const rows = ids.length ? await prisma.priceChange.findMany({ where: { articleId: { in: ids } }, select: { articleId: true, at: true, reason: true } }) : [];
  const je = new Map<string, PreisAenderung[]>();
  for (const r of rows) (je.get(r.articleId) ?? je.set(r.articleId, []).get(r.articleId)!).push({ at: r.at, reason: r.reason });
  const dran: TrashEntscheidung[] = [];
  let gesperrt = 0;
  let spaeter = 0;
  for (const a of kandidaten) {
    const satz = currentRate(history.get(a.articleId));
    const weg = trashWeg(a, satz, now);
    if (!weg) {
      if ((trashTage(a) ?? 0) > TRASH_TAGE_MIT_WERBUNG) spaeter++;
      continue;
    }
    if (trashGesperrt(je.get(a.articleId) ?? [], now)) {
      gesperrt++;
      continue;
    }
    dran.push({ articleId: a.articleId, name: a.name, preis: a.price as number, tage: trashTage(a), satz: satz.rate, satzSeit: satz.entry?.since ?? null, weg });
  }
  dran.sort((x, y) => (y.tage ?? 0) - (x.tage ?? 0) || x.name.localeCompare(y.name, "de"));
  return { dran, gesperrt, spaeter };
}

// ---------------------------------------------------------------- Zustand und Schalter

export interface TrashLauf {
  at: string;
  tag: string;
  gesenkt: { articleId: string; name: string; vorher: number; weg: string }[];
  fehler: { articleId: string; name: string; meldung: string }[];
  /** Mehr Treffer als `TRASH_MAX_JE_NACHT`: so viele blieben für die nächste Nacht. */
  rest: number;
  zurueckgenommen?: boolean;
}
export interface TrashState {
  /** Schalter; Voreinstellung an (Chris 02.01.2027: „da brauchst du mich nicht fragen“). */
  an: boolean;
  letzteNacht: string | null;
  letzterLauf: TrashLauf | null;
}
export const TRASH_LEER: TrashState = { an: true, letzteNacht: null, letzterLauf: null };

export async function ladeTrashState(prisma: PrismaClient): Promise<TrashState> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return TRASH_LEER;
  try {
    const j = JSON.parse(row.value) as Partial<TrashState>;
    return { an: j.an !== false, letzteNacht: typeof j.letzteNacht === "string" ? j.letzteNacht : null, letzterLauf: j.letzterLauf ?? null };
  } catch {
    return TRASH_LEER;
  }
}
async function speichere(prisma: PrismaClient, s: TrashState): Promise<void> {
  const value = JSON.stringify(s);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}
export async function setzeTrashSchalter(prisma: PrismaClient, an: boolean): Promise<TrashState> {
  const s = { ...(await ladeTrashState(prisma)), an };
  await speichere(prisma, s);
  return s;
}

/** Nachts 2 bis 5 Uhr (Berlin), einmal je Tag, nur bei eBay-Verbindung und eingeschaltetem Schalter. */
export function trashFaellig(state: TrashState, connected: boolean, now: Date): boolean {
  if (!state.an || !connected || process.env.LEC_TRASH_PREIS === "aus") return false;
  const { day, hour } = berlinDayAndHour(now);
  if (day < TRASH_START_AB) return false;
  return hour >= TRASH_NACHT_VON && hour <= TRASH_NACHT_BIS && state.letzteNacht !== day;
}

type FetchFn = typeof fetch;

export async function fuehreTrashAus(prisma: PrismaClient, o: { fetchFn?: FetchFn; now?: Date } = {}): Promise<TrashLauf> {
  const now = o.now ?? new Date();
  const fetchFn = o.fetchFn ?? fetch;
  const plan = await planeTrash(prisma, now);
  const heute = plan.dran.slice(0, TRASH_MAX_JE_NACHT);
  const lauf: TrashLauf = { at: now.toISOString(), tag: berlinDayAndHour(now).day, gesenkt: [], fehler: [], rest: Math.max(0, plan.dran.length - heute.length) };
  for (const k of heute) {
    try {
      const r = await setzeEbayPreis(prisma, k.articleId, TRASH_PREIS, fetchFn, new Date(), TRASH_GRUND);
      lauf.gesenkt.push({ articleId: k.articleId, name: k.name, vorher: r.vorher ?? k.preis, weg: k.weg });
    } catch (e) {
      lauf.fehler.push({ articleId: k.articleId, name: k.name, meldung: e instanceof EbayError || e instanceof Error ? e.message : "Fehler" });
    }
  }
  if (lauf.gesenkt.length) for (const p of ["/", "/sortiment", "/heute"]) revalidiere(p);
  return lauf;
}

/** Stündlicher Takt. Wirft nie; null = nichts fällig. */
export async function runTrashRegelIfDue(prisma: PrismaClient, o: { fetchFn?: FetchFn; now?: Date } = {}): Promise<TrashLauf | null> {
  const now = o.now ?? new Date();
  const state = await ladeTrashState(prisma);
  const connected = await isEbayConnected(prisma, now).catch(() => false);
  if (!trashFaellig(state, connected, now)) return null;
  const lauf = await fuehreTrashAus(prisma, o);
  // Der Tag gilt erst als erledigt, wenn nichts mehr wartet und nichts scheiterte; sonst versucht der nächste Takt es noch einmal (Fehler stehen im Protokoll).
  const fertig = lauf.fehler.length === 0 && lauf.rest === 0;
  await speichere(prisma, { ...(await ladeTrashState(prisma)), letzteNacht: fertig ? lauf.tag : state.letzteNacht, letzterLauf: lauf });
  return lauf;
}

/** Weg zurück: stellt die Preise des letzten Laufs wieder her (Grund „Trash-Regel zurück“; die Regel fasst sie danach 90 Tage nicht mehr an). */
export async function nimmTrashZurueck(prisma: PrismaClient, o: { fetchFn?: FetchFn; now?: Date } = {}): Promise<{ zurueck: number; fehler: number }> {
  const state = await ladeTrashState(prisma);
  const lauf = state.letzterLauf;
  if (!lauf || lauf.zurueckgenommen) return { zurueck: 0, fehler: 0 };
  let zurueck = 0;
  let fehler = 0;
  const fetchFn = o.fetchFn ?? fetch;
  for (const g of lauf.gesenkt) {
    try {
      await setzeEbayPreis(prisma, g.articleId, g.vorher, fetchFn, new Date(), TRASH_GRUND_ZURUECK);
      zurueck++;
    } catch {
      fehler++;
    }
  }
  await speichere(prisma, { ...state, an: false, letzterLauf: { ...lauf, zurueckgenommen: fehler === 0 } });
  return { zurueck, fehler };
}

/** Zeile für die Tagesmeldung oder null (kein Lauf seit `seit` mit Senkung, Fehler oder Rest). */
export function trashZeile(lauf: TrashLauf | null, seit: Date): string | null {
  if (!lauf || new Date(lauf.at).getTime() < seit.getTime()) return null;
  if (lauf.gesenkt.length === 0 && lauf.fehler.length === 0) return null;
  const teile: string[] = [];
  if (lauf.gesenkt.length) teile.push(`${lauf.gesenkt.length} Trashkarte${lauf.gesenkt.length === 1 ? "" : "n"} auf 3,99 € gesenkt (Trash-Regel)`);
  if (lauf.fehler.length) teile.push(`${lauf.fehler.length} nicht gesenkt (Fehler)`);
  if (lauf.rest > 0) teile.push(`${lauf.rest} folgen in der nächsten Nacht`);
  return teile.join(", ");
}
export async function ladeTrashZeile(prisma: PrismaClient, seit: Date): Promise<string | null> {
  return trashZeile((await ladeTrashState(prisma)).letzterLauf, seit);
}
