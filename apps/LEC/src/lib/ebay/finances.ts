import type { PrismaClient } from "@prisma/client";
import { getAccessToken } from "./oauth";
import { ladeOderErzeugeSchluessel, signiereAnfrage, type SignierSchluessel, type SignierVariante } from "./signatur";

/**
 * eBay-Guthaben (Chris 09.12.2026: „prüfen, ob du die offenen Zahlungen von eBay ziehen und anzeigen kannst, also das, was man sich
 * theoretisch auszahlen könnte“). Finances API, nur lesend (Recht `sell.finances` ist in der eBay-Anmeldung): Guthaben-Übersicht und die
 * letzten Auszahlungen. Keine Bank- oder Kontodaten: gespeichert werden nur Beträge, Datum und Status.
 */

export const FINANCES_BASE = "https://apiz.ebay.com/sell/finances/v1";
/** So lange gilt ein Stand; danach holt der nächste Aufruf neu (im Hintergrund). */
export const GUTHABEN_GUELTIG_MS = 30 * 60_000;
const KEY = "ebay.guthaben";

type FetchFn = typeof fetch;

interface Betrag {
  value?: string;
  currency?: string;
}

export interface Guthaben {
  /** Auszahlbar jetzt (availableFunds). */
  verfuegbar: number | null;
  /** In Bearbeitung (processingFunds). */
  inBearbeitung: number | null;
  /** Zurückgehalten (fundsOnHold). */
  zurueckgehalten: number | null;
  /** Gesamt (totalFunds). */
  gesamt: number | null;
  waehrung: string;
  /** Letzte bzw. nächste Auszahlung (ohne Bankdaten). */
  auszahlungen: { datum: string | null; betrag: number | null; status: string | null }[];
}

export interface GuthabenStand {
  guthaben: Guthaben | null;
  /** ISO-Zeit des letzten erfolgreichen Abrufs. */
  stand: string | null;
  fehler: string | null;
  versuch: string | null;
}

const zahl = (b: Betrag | undefined): number | null => {
  const v = b?.value != null ? Number(b.value) : NaN;
  return Number.isFinite(v) ? v : null;
};

/** Reine Umrechnung der Antwort von `seller_funds_summary`. */
export function parseGuthaben(body: { totalFunds?: Betrag; processingFunds?: Betrag; availableFunds?: Betrag; fundsOnHold?: Betrag }): Omit<Guthaben, "auszahlungen"> {
  return {
    verfuegbar: zahl(body.availableFunds),
    inBearbeitung: zahl(body.processingFunds),
    zurueckgehalten: zahl(body.fundsOnHold),
    gesamt: zahl(body.totalFunds),
    waehrung: body.totalFunds?.currency ?? body.availableFunds?.currency ?? "EUR",
  };
}

/** Reine Umrechnung der Antwort von `payout` (nur Datum, Betrag, Status). */
export function parseAuszahlungen(body: { payouts?: { payoutDate?: string; amount?: Betrag; payoutStatus?: string }[] }): Guthaben["auszahlungen"] {
  return (body.payouts ?? []).map((p) => ({ datum: p.payoutDate ?? null, betrag: zahl(p.amount), status: p.payoutStatus ?? null }));
}

export async function hole<T>(url: string, token: string, fetchFn: FetchFn, signer?: SignierSchluessel, variante?: SignierVariante): Promise<T> {
  const signatur = signer ? signiereAnfrage(signer, { method: "GET", url, variante }) : {};
  const res = await fetchFn(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "X-EBAY-C-MARKETPLACE-ID": "EBAY_DE", ...signatur } });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`eBay-Guthaben: HTTP ${res.status}${res.status === 403 ? " (fehlt das Recht „Finanzen lesen“? Dann einmal neu mit eBay verbinden)" : ""} ${text.slice(0, 200)}`);
  }
  // Leere Antwort (z. B. 204 bei einem Filter ohne Treffer) ist kein Fehler, sondern eine leere Liste.
  const text = await res.text();
  return (text.trim() ? JSON.parse(text) : {}) as T;
}

/** Holt Guthaben und die letzten Auszahlungen direkt von eBay. */
export async function holeGuthaben(token: string, fetchFn: FetchFn = fetch, signer?: SignierSchluessel): Promise<Guthaben> {
  const summe = parseGuthaben(await hole(`${FINANCES_BASE}/seller_funds_summary`, token, fetchFn, signer));
  // Auszahlungen sind eine Zugabe: scheitert der Abruf, zeigt die Kachel trotzdem das Guthaben.
  let auszahlungen: Guthaben["auszahlungen"] = [];
  try {
    auszahlungen = parseAuszahlungen(await hole(`${FINANCES_BASE}/payout?limit=3&sort=-payoutDate`, token, fetchFn, signer));
  } catch {
    auszahlungen = [];
  }
  return { ...summe, auszahlungen };
}

const LEER: GuthabenStand = { guthaben: null, stand: null, fehler: null, versuch: null };

export async function ladeGuthabenStand(prisma: PrismaClient): Promise<GuthabenStand> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return LEER;
  try {
    return { ...LEER, ...(JSON.parse(row.value) as GuthabenStand) };
  } catch {
    return LEER;
  }
}

async function speichere(prisma: PrismaClient, s: GuthabenStand): Promise<void> {
  const value = JSON.stringify(s);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Ist der Stand zu alt (oder gibt es keinen)? Nach einem Fehler erst nach derselben Frist ein neuer Versuch. */
export function guthabenFaellig(s: GuthabenStand, now: Date): boolean {
  const letzter = s.versuch ?? s.stand;
  return !letzter || now.getTime() - new Date(letzter).getTime() >= GUTHABEN_GUELTIG_MS;
}

/** Holt neu, wenn fällig, und speichert Stand oder Fehler. Wirft nie. */
export async function aktualisiereGuthaben(prisma: PrismaClient, opts: { fetchFn?: FetchFn; now?: Date; erzwingen?: boolean } = {}): Promise<GuthabenStand> {
  const now = opts.now ?? new Date();
  const alt = await ladeGuthabenStand(prisma);
  if (!opts.erzwingen && !guthabenFaellig(alt, now)) return alt;
  try {
    const token = await getAccessToken(prisma, opts.fetchFn ?? fetch, now);
    const signer = await ladeOderErzeugeSchluessel(prisma, undefined, opts.fetchFn ?? fetch);
    const guthaben = await holeGuthaben(token, opts.fetchFn ?? fetch, signer);
    const neu: GuthabenStand = { guthaben, stand: now.toISOString(), fehler: null, versuch: now.toISOString() };
    await speichere(prisma, neu);
    return neu;
  } catch (e) {
    const neu: GuthabenStand = { ...alt, fehler: e instanceof Error ? e.message : String(e), versuch: now.toISOString() };
    await speichere(prisma, neu);
    return neu;
  }
}

export interface EbayTransaktion {
  orderId: string | null;
  typ: string | null;
  datum: string | null;
  betrag: number;
  gebuehr: number;
  /** Auszahlung, in der die Buchung ausgezahlt wurde (null = noch nicht ausgezahlt). */
  payoutId?: string | null;
}

/**
 * Transaktionen (Verkäufe, Gebühren, Gutschriften) je Zeitraum, nur lesend. Datum als UTC-Zeitraum, z. B.
 * `von` = "2026-12-01", `bis` = "2026-12-21" (bis ausschließlich). Blättert über `offset`.
 */
export async function holeTransaktionen(token: string, von: string, bis: string, fetchFn: FetchFn = fetch, signer?: SignierSchluessel, variante?: SignierVariante): Promise<EbayTransaktion[]> {
  return holeTransaktionenMitFilter(token, `transactionDate:[${von}T00:00:00.000Z..${bis}T00:00:00.000Z]`, fetchFn, signer, variante);
}

/** Wie `holeTransaktionen`, aber mit frei gewähltem eBay-Filter (z. B. `payoutId:{123}`), blättert über `offset`. */
export async function holeTransaktionenMitFilter(token: string, filter: string, fetchFn: FetchFn = fetch, signer?: SignierSchluessel, variante?: SignierVariante): Promise<EbayTransaktion[]> {
  const out: EbayTransaktion[] = [];
  for (let offset = 0; offset < 10_000; offset += 200) {
    const url = `${FINANCES_BASE}/transaction?filter=${encodeURIComponent(filter)}&limit=200&offset=${offset}`;
    const body = await hole<{ transactions?: { orderId?: string; transactionType?: string; transactionDate?: string; amount?: Betrag; totalFeeAmount?: Betrag; bookingEntry?: string; payoutId?: string }[]; next?: string }>(url, token, fetchFn, signer, variante);
    const liste = body.transactions ?? [];
    for (const t of liste) {
      const vorzeichen = t.bookingEntry === "DEBIT" ? -1 : 1;
      out.push({ orderId: t.orderId ?? null, typ: t.transactionType ?? null, datum: t.transactionDate ?? null, betrag: vorzeichen * (zahl(t.amount) ?? 0), gebuehr: zahl(t.totalFeeAmount) ?? 0, payoutId: t.payoutId ?? null });
    }
    if (liste.length < 200) break;
  }
  return out;
}

export interface EbayAuszahlung {
  payoutId: string;
  datum: string | null;
  betrag: number | null;
  status: string | null;
}

/** Auszahlungen eines Zeitraums (Auszahlungsdatum, `bis` ausschließlich), nur Id, Datum, Betrag und Status, keine Bankdaten. */
export async function holeAuszahlungenListe(token: string, von: string, bis: string, fetchFn: FetchFn = fetch, signer?: SignierSchluessel, variante?: SignierVariante): Promise<EbayAuszahlung[]> {
  const filter = `payoutDate:[${von}T00:00:00.000Z..${bis}T00:00:00.000Z]`;
  const out: EbayAuszahlung[] = [];
  for (let offset = 0; offset < 2_000; offset += 200) {
    const url = `${FINANCES_BASE}/payout?filter=${encodeURIComponent(filter)}&limit=200&offset=${offset}&sort=-payoutDate`;
    const body = await hole<{ payouts?: { payoutId?: string; payoutDate?: string; amount?: Betrag; payoutStatus?: string }[] }>(url, token, fetchFn, signer, variante);
    const liste = body.payouts ?? [];
    for (const p of liste) if (p.payoutId) out.push({ payoutId: p.payoutId, datum: p.payoutDate ?? null, betrag: zahl(p.amount), status: p.payoutStatus ?? null });
    if (liste.length < 200) break;
  }
  return out;
}

/** Probiert die Signatur-Varianten nacheinander (die zuletzt bewährte „ohneQuery“ zuerst), die erste, die antwortet, gilt. */
export async function mitSignaturVarianten<T>(fn: (v: SignierVariante) => Promise<T>): Promise<{ wert: T; variante: SignierVariante; versuche: string[] }> {
  const versuche: string[] = [];
  for (const v of ["ohneQuery", "pfadUndQuery", "pfadMitQuery"] as const) {
    try {
      return { wert: await fn(v), variante: v, versuche };
    } catch (e) {
      versuche.push(`${v}: ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`);
    }
  }
  throw new Error(`alle Signatur-Varianten abgelehnt: ${versuche.join(" | ")}`);
}

/** Nicht-Verkaufsgebühren (Einstellgebühr, Anzeigen …) je Zeitraum mit Gebührenart und Angebotsnummer, nur lesend. */
export async function holeNichtVerkaufsgebuehren(token: string, von: string, bis: string, fetchFn: FetchFn = fetch, signer?: SignierSchluessel, variante?: SignierVariante) {
  const filter = `transactionDate:[${von}T00:00:00.000Z..${bis}T00:00:00.000Z],transactionType:{NON_SALE_CHARGE}`;
  const url = `${FINANCES_BASE}/transaction?filter=${encodeURIComponent(filter)}&limit=200`;
  const body = await hole<{ transactions?: { transactionDate?: string; feeType?: string; amount?: Betrag; bookingEntry?: string; transactionMemo?: string; references?: { referenceId?: string; referenceType?: string }[] }[] }>(url, token, fetchFn, signer, variante);
  return (body.transactions ?? []).map((t) => ({
    datum: t.transactionDate ?? null,
    gebuehrenart: t.feeType ?? null,
    betrag: (t.bookingEntry === "DEBIT" ? -1 : 1) * (zahl(t.amount) ?? 0),
    notiz: t.transactionMemo ?? null,
    angebot: t.references?.find((r) => r.referenceType === "ITEM_ID")?.referenceId ?? null,
  }));
}

export type NichtVerkaufsGebuehr = Awaited<ReturnType<typeof holeNichtVerkaufsgebuehren>>[number];

/** Wie `holeNichtVerkaufsgebuehren`, blättert aber über `offset` (eBay liefert höchstens 200 je Seite), damit keine Buchung fehlt. */
export async function holeNichtVerkaufsgebuehrenGanz(token: string, von: string, bis: string, fetchFn: FetchFn = fetch, signer?: SignierSchluessel, variante?: SignierVariante): Promise<NichtVerkaufsGebuehr[]> {
  const filter = `transactionDate:[${von}T00:00:00.000Z..${bis}T00:00:00.000Z],transactionType:{NON_SALE_CHARGE}`;
  const out: NichtVerkaufsGebuehr[] = [];
  for (let offset = 0; offset < 5_000; offset += 200) {
    const url = `${FINANCES_BASE}/transaction?filter=${encodeURIComponent(filter)}&limit=200&offset=${offset}`;
    const body = await hole<{ transactions?: { transactionDate?: string; feeType?: string; amount?: Betrag; bookingEntry?: string; transactionMemo?: string; references?: { referenceId?: string; referenceType?: string }[] }[] }>(url, token, fetchFn, signer, variante);
    const liste = body.transactions ?? [];
    for (const t of liste) {
      out.push({
        datum: t.transactionDate ?? null,
        gebuehrenart: t.feeType ?? null,
        betrag: (t.bookingEntry === "DEBIT" ? -1 : 1) * (zahl(t.amount) ?? 0),
        notiz: t.transactionMemo ?? null,
        angebot: t.references?.find((r) => r.referenceType === "ITEM_ID")?.referenceId ?? null,
      });
    }
    if (liste.length < 200) break;
  }
  return out;
}
