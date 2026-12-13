import type { PrismaClient } from "@prisma/client";
import { getAccessToken } from "./oauth";

/**
 * Kampagnen-Prüfung, nur lesend (Chris 12.12.2026: „was passiert, wenn ein Artikel in 2 Kampagnen ist? fliegt er dann aus der ersten raus?
 * Wenn ja, dann B“). eBay erlaubt ein Angebot nur in EINER allgemeinen Kampagne (Kosten je Verkauf) gleichzeitig; es fliegt nicht von selbst
 * aus der ersten. Verschieben geht nur, wenn die erste Kampagne die Angebote einzeln führt (Anzeige löschen, in der neuen anlegen). Eine
 * regelbasierte Kampagne („alle Angebote automatisch“) lässt einzelne Angebote nicht heraus. Diese Prüfung liest, welche Art Chris' Kampagnen
 * haben, und ob Satz je Angebot (B) ohne Umbau der bestehenden Kampagne geht.
 */

export const MARKETING_BASE = "https://api.ebay.com/sell/marketing/v1";

type FetchFn = typeof fetch;

export interface EbayKampagneRoh {
  campaignId?: string;
  campaignName?: string;
  campaignStatus?: string;
  marketplaceId?: string;
  fundingStrategy?: { fundingModel?: string; bidPercentage?: string; adRateStrategy?: string; dynamicAdRatePreferences?: { adRateAdjustmentPercent?: string; adRateCapPercent?: string }[] };
  campaignCriterion?: { autoSelectFutureInventory?: boolean; criterionType?: string; selectionRules?: unknown[] };
  campaignTargetingType?: string;
}

export interface Kampagne {
  id: string;
  name: string;
  status: string;
  /** COST_PER_SALE = allgemeine Kampagne (Kosten nur beim Verkauf), COST_PER_CLICK = Priorität. */
  modell: string;
  /** „dynamisch“ (eBay legt den Satz fest, nur Aufschlag/Deckel) oder „fest“ (Satz je Kampagne bzw. je Angebot). */
  satzArt: "dynamisch" | "fest" | "unbekannt";
  /** Fester Satz der Kampagne bzw. Deckel bei dynamisch, in Prozent. */
  satz: number | null;
  deckel: number | null;
  /** Regelbasiert: Angebote kommen über Regeln (z. B. alle), einzelne lassen sich nicht herausnehmen. */
  regelbasiert: boolean;
  /** Zahl der Anzeigen (Angebote) in der Kampagne, null = nicht gelesen. */
  anzeigen: number | null;
}

export interface KampagnenPruefung {
  at: string;
  kampagnen: Kampagne[];
  /** Kann LEC Angebote einzeln in eine Kampagne mit Satz je Angebot verschieben? */
  verschiebbar: boolean;
  fazit: string;
}

const num = (v: string | undefined): number | null => {
  const n = v != null ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Reine Umrechnung einer Kampagne aus `GET /ad_campaign`. */
export function parseKampagne(k: EbayKampagneRoh, anzeigen: number | null = null): Kampagne {
  const f = k.fundingStrategy ?? {};
  const dyn = f.adRateStrategy === "DYNAMIC";
  const pref = f.dynamicAdRatePreferences?.[0];
  return {
    id: k.campaignId ?? "?",
    name: k.campaignName ?? "?",
    status: k.campaignStatus ?? "?",
    modell: f.fundingModel ?? "?",
    satzArt: dyn ? "dynamisch" : f.adRateStrategy === "FIXED" || f.bidPercentage != null ? "fest" : "unbekannt",
    satz: num(f.bidPercentage),
    deckel: num(pref?.adRateCapPercent),
    regelbasiert: !!k.campaignCriterion && (k.campaignCriterion.criterionType != null || (k.campaignCriterion.selectionRules?.length ?? 0) > 0),
    anzeigen,
  };
}

/** Fazit: welche Kampagnen laufen, und ob B (Satz je Angebot über eine zweite Kampagne) ohne Umbau geht. */
export function fazitKampagnen(kampagnen: Kampagne[]): { verschiebbar: boolean; fazit: string } {
  const laufend = kampagnen.filter((k) => k.status === "RUNNING" && k.modell === "COST_PER_SALE");
  if (laufend.length === 0) return { verschiebbar: true, fazit: "Keine laufende allgemeine Kampagne gefunden: eine neue Kampagne mit Satz je Angebot kann direkt angelegt werden." };
  const regel = laufend.filter((k) => k.regelbasiert);
  if (regel.length > 0)
    return {
      verschiebbar: false,
      fazit: `Die laufende Kampagne „${regel.map((k) => k.name).join("“, „")}“ ist regelbasiert (Angebote automatisch nach Regel): einzelne Angebote lassen sich daraus nicht herausnehmen. Für Sätze je Angebot müsste diese Kampagne auf Auswahl einzelner Angebote umgestellt oder beendet werden (Chris' Entscheidung).`,
    };
  return {
    verschiebbar: true,
    fazit: `Die laufende Kampagne „${laufend.map((k) => k.name).join("“, „")}“ führt Angebote einzeln: LEC kann ein Angebot dort herausnehmen und in eine Kampagne mit Satz je Angebot legen (und zurück).`,
  };
}

async function hole<T>(url: string, token: string, fetchFn: FetchFn): Promise<T> {
  const res = await fetchFn(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "X-EBAY-C-MARKETPLACE-ID": "EBAY_DE" } });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`eBay-Kampagnen: HTTP ${res.status} ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

/** Liest alle Kampagnen und je Kampagne die Zahl der Anzeigen. Nur lesend. */
export async function pruefeKampagnen(prisma: PrismaClient, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<KampagnenPruefung> {
  const token = await getAccessToken(prisma, fetchFn, now);
  const body = await hole<{ campaigns?: EbayKampagneRoh[] }>(`${MARKETING_BASE}/ad_campaign?limit=50`, token, fetchFn);
  const kampagnen: Kampagne[] = [];
  for (const k of body.campaigns ?? []) {
    let anzeigen: number | null = null;
    if (k.campaignId) {
      try {
        const ads = await hole<{ total?: number }>(`${MARKETING_BASE}/ad_campaign/${encodeURIComponent(k.campaignId)}/ad?limit=1`, token, fetchFn);
        anzeigen = typeof ads.total === "number" ? ads.total : null;
      } catch {
        anzeigen = null;
      }
    }
    kampagnen.push(parseKampagne(k, anzeigen));
  }
  return { at: now.toISOString(), kampagnen, ...fazitKampagnen(kampagnen) };
}
