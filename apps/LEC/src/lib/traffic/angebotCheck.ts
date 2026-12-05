/**
 * Angebots-Check (P5, Chris 05.12.2026): zwei Fälle aus dem Kampagnenbericht, die nach einer Prüfung des Angebots selbst verlangen.
 *  - „Gesehen, nie geklickt“: viele Impressions (Anzeigen + organisch), aber kein einziger Klick -> Titel und Merkmale prüfen.
 *  - „Geklickt, nicht gekauft“: mindestens 15 Klicks, kein Verkauf im Berichtszeitraum -> Preis gegen Markt, dann Foto und Zustand.
 *
 * Abgrenzung zu den anderen Aufgaben (damit eine Zeile nicht doppelt auftaucht):
 *  - „Preis ändern“ zeigt ein Angebot schon bei `traffic.kind === "angesehen"` (30 Aufrufe auf 90 Tage, anteilig mindestens 10, kein Verkauf).
 *    Dort bleibt es; „Angebot prüfen“ nennt „geklickt, nicht gekauft“ nur im schmalen Band darunter (15 Klicks bis zur „Preis ändern“-Schwelle).
 *  - „Gesehen, nie geklickt“ hat keinen Gegenpart in „Preis ändern“ (keine Aufrufe). „Auslisten“ (90 Tage ohne Aufruf) bleibt unverändert und kann
 *    bei vielen Impressions zusätzlich greifen; dort ist es die Maßnahme „weg“, hier die Prüfung „neu beschriften“.
 *
 * Erledigt-Haken: je Artikel mit Datum, 30 Tage Ruhe, danach „seit Prüfung: Klicks/Verkäufe vorher -> nachher“, sobald ein neuerer Bericht da ist.
 * Rein, ohne Datenbank; Laden und Speichern in `angebotErledigt.ts`.
 */
import type { TrafficInfo } from "./assess";
import { minViewsFor, TRAFFIC_BASE_DAYS } from "./assess";
import { checkTitle, DEUTSCH_MIN_FREE, hasDeutschWord, type TitleCheck } from "./titleCheck";

/** Impressions auf 90 Tage normiert, ab denen „nie geklickt“ gilt. */
export const ANGEBOT_MIN_IMPRESSIONS_90 = 2000;
/** Klicks (Anzeigen + organisch) im Berichtszeitraum, ab denen „geklickt, nicht gekauft“ gilt. */
export const ANGEBOT_MIN_CLICKS = 15;
/** So lange bleibt ein erledigtes Angebot aus der Aufgabe. */
export const ANGEBOT_ERLEDIGT_DAYS = 30;

export type AngebotReasonKind = "nie_geklickt" | "geklickt_nicht_gekauft";

export interface AngebotReason {
  kind: AngebotReasonKind;
  /** Kurzer Grund für Zeile und Badge. */
  label: string;
  /** Ausführlich: was zu tun ist, mit Zahlen. */
  text: string;
}

/** Zahlen zum Zeitpunkt der Prüfung (im Erledigt-Vermerk gespeichert). */
export interface AngebotSnapshot {
  views: number;
  impressions: number;
  sold: number;
  /** Berichtstag (ISO-Tag) der Zahlen. */
  reportAt: string;
}

export interface AngebotErledigtEintrag extends AngebotSnapshot {
  /** Wann abgehakt (ISO-Zeitpunkt). */
  at: string;
}

export interface AngebotErledigtStatus {
  at: string;
  /** Tage seit dem Haken. */
  daysAgo: number;
  /** Innerhalb der 30 Tage: fällt aus der Aufgabe. */
  locked: boolean;
  before: AngebotSnapshot;
  /** Nach den 30 Tagen und mit neuerem Bericht: die Zahlen von jetzt; sonst null. */
  after: AngebotSnapshot | null;
}

export interface AngebotInfo {
  reasons: AngebotReason[];
  /** Aktueller Titel mit Prüfung (null ohne jeden Titel). */
  title: { text: string; source: "ebay" | "billbee"; check: TitleCheck } | null;
  erledigt: AngebotErledigtStatus | null;
}

export interface AngebotInput {
  active: boolean;
  stock: number;
  /** Laut Kampagnenbericht bei eBay aktiv (true), beendet (false), unbekannt (null). */
  ebayActive: boolean | null;
  ebayEnded: boolean;
  traffic: Pick<TrafficInfo, "views" | "impressions" | "sold" | "days" | "at" | "stale" | "kind"> | null;
  /** Anzeigen- und organische Klicks getrennt nicht nötig: `traffic.views` ist ihre Summe. */
  vk: number | null;
  marketValue: number | null;
  title: string | null;
  titleSource: "ebay" | "billbee";
  erledigt: AngebotErledigtEintrag | null;
  now: Date;
}

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
const DAY = 86_400_000;

/** Impressions auf den 90-Tage-Maßstab umgerechnet. */
export function impressions90(impressions: number, days: number | null | undefined): number {
  const d = days && days > 0 ? days : TRAFFIC_BASE_DAYS;
  return (impressions * TRAFFIC_BASE_DAYS) / d;
}

export function erledigtStatus(e: AngebotErledigtEintrag | null, traffic: AngebotInput["traffic"], now: Date): AngebotErledigtStatus | null {
  if (!e) return null;
  const at = new Date(e.at);
  if (Number.isNaN(at.getTime())) return null;
  const daysAgo = Math.floor((now.getTime() - at.getTime()) / DAY);
  const locked = daysAgo < ANGEBOT_ERLEDIGT_DAYS;
  const newer = !!traffic && !traffic.stale && traffic.at > e.reportAt;
  return {
    at: e.at,
    daysAgo,
    locked,
    before: { views: e.views, impressions: e.impressions, sold: e.sold, reportAt: e.reportAt },
    after: !locked && newer && traffic ? { views: traffic.views, impressions: traffic.impressions, sold: traffic.sold, reportAt: traffic.at } : null,
  };
}

/** Prüft ein Angebot; null, wenn es weder Grund noch Erledigt-Vermerk noch Titel gibt (Zeile bleibt schlank). */
export function assessAngebot(i: AngebotInput): AngebotInfo | null {
  const reasons: AngebotReason[] = [];
  const t = i.traffic;
  const onEbay = i.active && i.stock > 0 && i.ebayActive !== false && !i.ebayEnded;
  if (onEbay && t && !t.stale) {
    if (t.views === 0 && impressions90(t.impressions, t.days) >= ANGEBOT_MIN_IMPRESSIONS_90) {
      reasons.push({
        kind: "nie_geklickt",
        label: "gesehen, nie geklickt",
        text: `${t.impressions.toLocaleString("de-DE")} Impressions in ${t.days} Tagen, kein einziger Klick: Titel und Merkmale prüfen (Set-Code, Seltenheit, Sprache, Zustand, Auflage).`,
      });
    }
    // „Preis ändern“ zeigt ab der eigenen Schwelle schon dieses Angebot (dort steht der Grund), hier nur das schmale Band darunter.
    if (t.views >= ANGEBOT_MIN_CLICKS && t.sold === 0 && t.views < minViewsFor(t.days)) {
      const over = i.vk && i.marketValue && i.marketValue > 0 ? ` Dein Preis ${eur(i.vk)} liegt ${i.vk >= i.marketValue ? `${Math.round((i.vk / i.marketValue - 1) * 100)} % über` : `${Math.round((1 - i.vk / i.marketValue) * 100)} % unter`} dem Marktwert ${eur(i.marketValue)}.` : "";
      reasons.push({
        kind: "geklickt_nicht_gekauft",
        label: "geklickt, nicht gekauft",
        text: `${t.views} Klicks, kein Verkauf in ${t.days} Tagen: Preis gegen den Markt prüfen, dann Foto und Zustand.${over}`,
      });
    }
  }
  const titleText = i.title?.trim() ? i.title.trim() : null;
  const title = titleText ? { text: titleText, source: i.titleSource, check: checkTitle(titleText) } : null;
  const erledigt = erledigtStatus(i.erledigt, t, i.now);
  if (!reasons.length && !erledigt) return null;
  return { reasons, title, erledigt };
}

/** Gehört die Zeile zur Aufgabe „Angebot prüfen“? Erledigte fallen 30 Tage heraus. */
export function angebotIsTask(a: AngebotInfo | null | undefined): boolean {
  return !!a && a.reasons.length > 0 && !a.erledigt?.locked;
}

/** Eine Zeile „seit Prüfung: …“ oder null (Klicks und Verkäufe vorher -> nachher, gleicher Maßstab). */
export function seitPruefungText(e: AngebotErledigtStatus | null): string | null {
  if (!e || !e.after) return null;
  return `seit Prüfung: Klicks ${e.before.views} → ${e.after.views}, Verkäufe ${e.before.sold} → ${e.after.sold}`;
}

/** Liste für den Test „Deutsch im Titel“ (P9): aktive eBay-Angebote mit Bestand, deren Titel kein „Deutsch“ enthält und genug freie Zeichen hat. */
export interface DeutschTestKandidat {
  articleId: string;
  title: string;
  free: number;
}

export function kandidatenOhneDeutsch(
  articles: ReadonlyArray<{ articleId: string; active: boolean; hidden?: boolean; stock: number; ebayActive?: boolean | null; ebayEndedAt?: unknown; title: string | null }>,
  minFree: number = DEUTSCH_MIN_FREE
): DeutschTestKandidat[] {
  const out: DeutschTestKandidat[] = [];
  for (const a of articles) {
    if (!a.active || a.hidden || a.stock <= 0 || a.ebayActive === false || a.ebayEndedAt) continue;
    const title = a.title?.trim();
    if (!title || hasDeutschWord(title)) continue;
    const free = checkTitle(title).free;
    if (free >= minFree) out.push({ articleId: a.articleId, title, free });
  }
  // Wo am meisten Platz ist, zuerst (stabil nach Artikel).
  return out.sort((x, y) => y.free - x.free || x.articleId.localeCompare(y.articleId));
}
