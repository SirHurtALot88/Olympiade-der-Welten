import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { istPrivateBestellung } from "../sonstiges/privat";

/**
 * Rechnungs-Abgleich (Chris, 31.12.2026): Jede verschickte Bestellung braucht in Billbee eine Rechnung, bis Ende 2026 zusätzlich die Übertragung nach
 * Lexoffice, und Privatverkäufe (nicht Sammelkarten) dürfen keine haben. LEC liest dafür die Rechnungsfelder aus dem Billbee-Bestellabruf, schreibt
 * nichts zurück und erstellt keine Rechnung selbst. Reine Rechenstelle ohne Datenbank, damit sie sich testen lässt.
 */

/** Ab diesem Versandtag zählen verschickte Bestellungen (2026 ist das Jahr, für das die Rechnungen vollständig sein müssen). */
export const RECHNUNG_AB = "2026-01-01";
/** Lexoffice-Übertragung wird nur bis zu diesem Versandtag verlangt (ab 2027 vorerst nicht: Lexoffice kann § 25a nicht). Einschaltbar über AppSetting. */
export const LEXOFFICE_BIS_STANDARD = "2026-12-31";
export const LEXOFFICE_BIS_KEY = "rechnung.lexofficeBis";
/** Privatverkauf mit Rechnung wird erst für Rechnungen ab diesem Tag gemeldet; die acht am 31.12.2026 stornierten Rechnungen sollen nicht für immer erinnern. */
export const PRIVAT_MIT_RECHNUNG_AB = "2027-01-01";

export interface RechnungsBestellung {
  ref: string;
  shippedAt: Date | null;
  excluded: boolean;
  invoiceNo: string | null;
  invoiceDate: Date | null;
  lexware: string | null;
  invoiceChecked: Date | null;
  items: { title: string; articleIsCard?: boolean | null }[];
}

export interface RechnungsStand {
  /** Verschickt, aber keine Rechnung in Billbee. */
  ohneRechnung: string[];
  /** Rechnung da, aber ohne Tag „Lexware Office“ (nur Versand bis `lexofficeBis`); mit Tag „…_ERROR“ allein heißt: Übertragung gescheitert. */
  nichtInLexoffice: string[];
  /** Privatverkauf, der trotzdem eine Rechnung hat. */
  privatMitRechnung: string[];
}

/** Stornos („-GS“) und Bestellungen, die Billbee nie auf Rechnungen prüfte, lösen nie Alarm aus. */
function zaehlt(o: RechnungsBestellung): boolean {
  return !o.excluded && !!o.shippedAt && !!o.invoiceChecked && !/-GS$/i.test(o.ref);
}

export function pruefeRechnungen(orders: RechnungsBestellung[], opts: { lexofficeBis?: string | null } = {}): RechnungsStand {
  const bis = opts.lexofficeBis === undefined ? LEXOFFICE_BIS_STANDARD : opts.lexofficeBis;
  const out: RechnungsStand = { ohneRechnung: [], nichtInLexoffice: [], privatMitRechnung: [] };
  for (const o of orders) {
    if (!zaehlt(o)) continue;
    const tag = dayKey(o.shippedAt!.toISOString());
    if (tag < RECHNUNG_AB) continue;
    const privat = istPrivateBestellung(o.items);
    if (privat) {
      if (o.invoiceNo && dayKey((o.invoiceDate ?? o.shippedAt!).toISOString()) >= PRIVAT_MIT_RECHNUNG_AB) out.privatMitRechnung.push(o.ref);
      continue;
    }
    if (!o.invoiceNo) out.ohneRechnung.push(o.ref);
    else if (bis && tag <= bis && o.lexware !== "ja" && o.lexware !== "beides") out.nichtInLexoffice.push(o.ref);
  }
  for (const k of Object.keys(out) as (keyof RechnungsStand)[]) out[k].sort();
  return out;
}

export function rechnungOffen(s: RechnungsStand): number {
  return s.ohneRechnung.length + s.nichtInLexoffice.length + s.privatMitRechnung.length;
}

/** Lädt die Bestellungen ab `RECHNUNG_AB` und prüft sie. `lexofficeBis` aus der Einstellung „rechnung.lexofficeBis“ ("" = Lexoffice-Prüfung aus). */
export async function loadRechnungsStand(prisma: PrismaClient): Promise<RechnungsStand> {
  const [rows, setting] = await Promise.all([
    prisma.shopOrder.findMany({
      where: { excluded: false, shippedAt: { gte: new Date(`${RECHNUNG_AB}T00:00:00Z`) }, invoiceChecked: { not: null } },
      select: { ref: true, shippedAt: true, excluded: true, invoiceNo: true, invoiceDate: true, lexware: true, invoiceChecked: true, items: { select: { title: true, article: { select: { isCard: true } } } } },
    }),
    prisma.appSetting.findUnique({ where: { key: LEXOFFICE_BIS_KEY } }),
  ]);
  const lexofficeBis = setting ? setting.value.replace(/"/g, "").trim() || null : LEXOFFICE_BIS_STANDARD;
  return pruefeRechnungen(
    rows.map((r) => ({ ...r, items: r.items.map((i) => ({ title: i.title, articleIsCard: i.article?.isCard ?? null })) })),
    { lexofficeBis }
  );
}
