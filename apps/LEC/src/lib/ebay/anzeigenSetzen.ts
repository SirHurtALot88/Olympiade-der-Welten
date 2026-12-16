import type { PrismaClient } from "@prisma/client";
import { EbayError, getAccessToken } from "./oauth";
import { MARKETING_BASE, parseKampagne, type EbayKampagneRoh, type Kampagne } from "./kampagnen";

/**
 * Sätze je Angebot bei eBay setzen (Chris 12.12.2026, Top-Priorität: „direkt über LEC in eBay anpassen, automatisiert und nicht doppelt“).
 *
 * Ein Angebot darf bei eBay in genau EINER laufenden allgemeinen Kampagne (Kosten je Verkauf) stecken. LEC führt dafür eine eigene Kampagne
 * „LEC Satz je Angebot“ (fester Standardsatz, Angebote einzeln ausgewählt, Satz je Anzeige). Doppel-Schutz: ein Angebot wird nur dann in die
 * LEC-Kampagne gelegt, wenn es in keiner anderen laufenden allgemeinen Kampagne steckt. Steckt es in einer Kampagne mit einzeln gewählten
 * Angeboten, wird es dort erst gelöscht (Erfolg geprüft), dann hier angelegt. Steckt es in einer regelbasierten Kampagne, bleibt es dort
 * (blockiert, wird gemeldet). Danach wird zurückgelesen: jedes Angebot genau in einer Kampagne, mit dem gewollten Satz.
 * Preis und Bestand fasst dieses Modul nie an.
 */

type FetchFn = typeof fetch;

export const LEC_KAMPAGNE_NAME = "LEC Satz je Angebot";
export const LEC_STANDARD_SATZ = 9;
export const SATZ_MIN = 2;
export const SATZ_MAX = 20;
const BULK_MAX = 500;

const KEY_LEC_ID = "ebay.lecKampagneId";
const KEY_LETZTER = "ebay.anzeigenSetzen.letzter";
const KEY_PROTOKOLL = "ebay.anzeigenSetzen.protokoll";
const PROTOKOLL_MAX = 100;

export class AnzeigenFehler extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "AnzeigenFehler";
  }
}

/** Satz auf eine Nachkommastelle im erlaubten Rahmen 2 bis 20 % (Handsatz bis 20 %, Regeln bis 15 %; Chris 15.12.2026). */
export const klemmeSatz = (s: number): number => Math.min(SATZ_MAX, Math.max(SATZ_MIN, Math.round(s * 10) / 10));
const satzText = (s: number): string => (Math.round(s * 10) / 10).toFixed(1);
const gleich = (a: number | null, b: number): boolean => a != null && Math.abs(a - b) < 0.05;
const num = (v: unknown): number | null => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

// ---------------------------------------------------------------- eBay-Aufrufe

interface Antwort {
  status: number;
  json: Record<string, unknown> | null;
  location: string | null;
}

function verstaendlich(status: number, text: string): string {
  if (status === 401 || status === 403) return "eBay verweigert den Zugriff auf die Werbekampagnen (HTTP " + status + "). Bitte in den Einstellungen einmal neu mit eBay verbinden (das Recht für Marketing wird dabei neu erteilt).";
  if (status === 429) return "eBay bremst gerade (zu viele Abrufe, HTTP 429). Später noch einmal versuchen.";
  const kurz = text.replace(/\s+/g, " ").slice(0, 240);
  return `eBay-Anzeigen: HTTP ${status}${kurz ? ` ${kurz}` : ""}`;
}

async function ebay(token: string, methode: "GET" | "POST", pfad: string, body: unknown, fetchFn: FetchFn): Promise<Antwort> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, Accept: "application/json", "X-EBAY-C-MARKETPLACE-ID": "EBAY_DE" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    headers["Content-Language"] = "de-DE";
  }
  const res = await fetchFn(`${MARKETING_BASE}${pfad}`, { method: methode, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text().catch(() => "");
  if (!res.ok) throw new AnzeigenFehler(verstaendlich(res.status, text), res.status);
  let json: Record<string, unknown> | null = null;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
  }
  return { status: res.status, json, location: res.headers?.get?.("Location") ?? null };
}

/** Ergebnis je Eintrag einer Bulk-Antwort: Teilfehler stehen in `responses[]` (statusCode, errors). */
export function parseBulk(json: Record<string, unknown> | null, ids: string[]): Map<string, { ok: boolean; meldung: string }> {
  const out = new Map<string, { ok: boolean; meldung: string }>();
  const liste = Array.isArray(json?.responses) ? (json?.responses as Record<string, unknown>[]) : [];
  liste.forEach((r, i) => {
    const id = typeof r.listingId === "string" ? r.listingId : ids[i];
    if (!id) return;
    const code = num(r.statusCode);
    const fehler = Array.isArray(r.errors) ? (r.errors as { message?: string }[]) : [];
    const ok = fehler.length === 0 && (code === null || (code >= 200 && code < 300));
    out.set(id, { ok, meldung: fehler.map((f) => f.message).filter(Boolean).join("; ") || (code && !ok ? `Status ${code}` : "") });
  });
  // eBay hat nichts zu diesem Angebot gesagt: nicht als Erfolg werten.
  for (const id of ids) if (!out.has(id)) out.set(id, { ok: false, meldung: "keine Antwort von eBay zu diesem Angebot" });
  return out;
}

async function bulk(token: string, campaignId: string, aktion: "create" | "update" | "delete", anfragen: { listingId: string; satz?: number | null }[], fetchFn: FetchFn): Promise<Map<string, { ok: boolean; meldung: string }>> {
  const pfad = { create: "bulk_create_ads_by_listing_id", update: "bulk_update_ads_bid_by_listing_id", delete: "bulk_delete_ads_by_listing_id" }[aktion];
  const out = new Map<string, { ok: boolean; meldung: string }>();
  for (let i = 0; i < anfragen.length; i += BULK_MAX) {
    const teil = anfragen.slice(i, i + BULK_MAX);
    const ids = teil.map((a) => a.listingId);
    try {
      const body = { requests: teil.map((a) => (aktion === "delete" || a.satz == null ? { listingId: a.listingId } : { listingId: a.listingId, bidPercentage: satzText(a.satz) })) };
      const r = await ebay(token, "POST", `/ad_campaign/${encodeURIComponent(campaignId)}/${pfad}`, body, fetchFn);
      for (const [k, v] of parseBulk(r.json, ids)) out.set(k, v);
    } catch (e) {
      const m = e instanceof Error ? e.message : "Aufruf fehlgeschlagen";
      for (const id of ids) out.set(id, { ok: false, meldung: m });
    }
  }
  return out;
}

// ---------------------------------------------------------------- Stand lesen

export interface StandEintrag {
  campaignId: string;
  campaignName: string;
  satz: number | null;
  regelbasiert: boolean;
  dynamisch: boolean;
}

export interface KampagnenStand {
  /** Alle Kampagnen (jeder Status), roh geparst. */
  kampagnen: Kampagne[];
  /** Laufende (oder pausierte) allgemeine Kampagnen: nur diese halten Angebote fest. */
  aktive: Kampagne[];
  /** listingId → die Kampagnen, in denen das Angebot eine Anzeige hat (soll genau eine sein). */
  karte: Map<string, StandEintrag[]>;
}

async function seiten<T>(token: string, pfad: string, feld: string, fetchFn: FetchFn, limit: number): Promise<T[]> {
  const out: T[] = [];
  for (let offset = 0; offset < 100000; ) {
    const r = await ebay(token, "GET", `${pfad}${pfad.includes("?") ? "&" : "?"}limit=${limit}&offset=${offset}`, undefined, fetchFn);
    const teil = Array.isArray(r.json?.[feld]) ? (r.json?.[feld] as T[]) : [];
    out.push(...teil);
    const total = num(r.json?.total);
    offset += teil.length;
    if (teil.length === 0 || (total !== null ? offset >= total : teil.length < limit)) break;
  }
  return out;
}

const TOT_STATUS = new Set(["ARCHIVED", "DELETED", "ENDED"]);

export async function ladeKampagnenStand(token: string, fetchFn: FetchFn = fetch): Promise<KampagnenStand> {
  const roh = await seiten<EbayKampagneRoh>(token, "/ad_campaign", "campaigns", fetchFn, 100);
  const kampagnen = roh.map((k) => parseKampagne(k));
  const aktive = kampagnen.filter((k) => (k.status === "RUNNING" || k.status === "PAUSED") && k.modell === "COST_PER_SALE" && k.id !== "?");
  const karte = new Map<string, StandEintrag[]>();
  for (const k of aktive) {
    const ads = await seiten<{ listingId?: string; bidPercentage?: string; adStatus?: string }>(token, `/ad_campaign/${encodeURIComponent(k.id)}/ad`, "ads", fetchFn, BULK_MAX);
    for (const a of ads) {
      if (!a.listingId || (a.adStatus && TOT_STATUS.has(a.adStatus))) continue;
      const e: StandEintrag = { campaignId: k.id, campaignName: k.name, satz: num(a.bidPercentage), regelbasiert: k.regelbasiert, dynamisch: k.satzArt === "dynamisch" };
      const liste = karte.get(a.listingId);
      if (liste) liste.push(e);
      else karte.set(a.listingId, [e]);
    }
  }
  return { kampagnen, aktive, karte };
}

/** Die LEC-Kampagne finden (gemerkte ID, sonst Name; laufend) oder anlegen: fester Satz 9 %, Angebote einzeln, Satz je Anzeige. */
export async function lecKampagne(
  prisma: PrismaClient,
  token: string,
  fetchFn: FetchFn = fetch,
  opts: { kampagnen?: Kampagne[]; anlegen?: boolean; now?: Date } = {},
): Promise<{ id: string | null; name: string; neu: boolean }> {
  const kampagnen = opts.kampagnen ?? (await ladeKampagnenStand(token, fetchFn)).kampagnen;
  const gemerkt = (await prisma.appSetting.findUnique({ where: { key: KEY_LEC_ID } }))?.value ?? null;
  const laufend = (k: Kampagne) => k.status === "RUNNING";
  const treffer = kampagnen.find((k) => k.id === gemerkt && laufend(k)) ?? kampagnen.find((k) => k.name === LEC_KAMPAGNE_NAME && laufend(k));
  if (treffer) {
    if (treffer.id !== gemerkt) await merke(prisma, KEY_LEC_ID, treffer.id);
    return { id: treffer.id, name: treffer.name, neu: false };
  }
  const pausiert = kampagnen.find((k) => k.name === LEC_KAMPAGNE_NAME && k.status === "PAUSED");
  if (pausiert) throw new AnzeigenFehler(`Die Kampagne „${LEC_KAMPAGNE_NAME}“ ist bei eBay pausiert. Bitte dort fortsetzen; LEC legt keine zweite an.`);
  if (opts.anlegen === false) return { id: null, name: LEC_KAMPAGNE_NAME, neu: false };
  const now = opts.now ?? new Date();
  const r = await ebay(
    token,
    "POST",
    "/ad_campaign",
    { campaignName: LEC_KAMPAGNE_NAME, marketplaceId: "EBAY_DE", startDate: now.toISOString(), fundingStrategy: { fundingModel: "COST_PER_SALE", bidPercentage: satzText(LEC_STANDARD_SATZ) } },
    fetchFn,
  );
  let id = r.location ? decodeURIComponent(r.location.split("/").filter(Boolean).pop() ?? "") : "";
  if (!id && typeof r.json?.campaignId === "string") id = r.json.campaignId;
  if (!id) {
    const neu = (await ladeKampagnenStand(token, fetchFn)).kampagnen.find((k) => k.name === LEC_KAMPAGNE_NAME && laufend(k));
    id = neu?.id ?? "";
  }
  if (!id) throw new AnzeigenFehler("eBay hat die Kampagne angelegt, aber keine Kennung genannt. Bitte in den Einstellungen die Kampagnen noch einmal prüfen.");
  await merke(prisma, KEY_LEC_ID, id);
  return { id, name: LEC_KAMPAGNE_NAME, neu: true };
}

async function merke(prisma: PrismaClient, key: string, value: string): Promise<void> {
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

// ---------------------------------------------------------------- Sätze setzen

export interface Ziel {
  listingId: string;
  satz: number;
  /** Nur zur Anzeige. */
  name?: string;
}

export type EintragStatus = "gesetzt" | "aktualisiert" | "verschoben" | "unveraendert" | "blockiert" | "beendet" | "fehler";

/**
 * Meldet eBay, dass das Angebot beendet ist? Der genaue Fehlercode der Marketing-API ist im Repo nicht belegt (nur der Text „Angebot beendet“ aus
 * dem Test und die Beobachtung vom 13.12.2026: 47 Angebote nachts als Fehler); deshalb wird robust auf die Fehlertexte gematcht (deutsch/englisch).
 */
export function istBeendetMeldung(meldung: string | null | undefined): boolean {
  const m = (meldung ?? "").toLowerCase();
  if (!m) return false;
  return /beendet|nicht mehr (aktiv|verf[uü]gbar|eingestellt)|\b(listing|item|offer)\b[^.;]{0,60}\b(ended|closed|inactive|not active|no longer (active|available|listed))\b|\b(ended|closed|inactive) (listing|item|offer)\b|\b(ended|closed)\b[^.;]{0,30}\blisting\b/.test(m);
}

export interface Eintrag {
  listingId: string;
  name?: string;
  /** Gewollter Satz (auf 0,1 gerundet, 2 bis 15). */
  satz: number;
  /** Satz vorher bei eBay (null = keine Anzeige oder dynamisch). */
  alt: number | null;
  altKampagne: string | null;
  status: EintragStatus;
  hinweis?: string;
  /** Nach dem Rücklesen gefunden: weicht vom Soll ab. */
  abweichung?: string;
}

export interface Zaehler {
  gesetzt: number;
  aktualisiert: number;
  verschoben: number;
  unveraendert: number;
  blockiert: number;
  /** Bei eBay beendete Angebote: übersprungen, kein Fehler. */
  beendet: number;
  fehler: number;
  abweichungen: number;
}

export interface SetzErgebnis {
  at: string;
  wer: string;
  /** Nur Vorschau: bei eBay wurde nichts geändert. */
  trocken: boolean;
  kampagneId: string | null;
  kampagneName: string;
  kampagneNeu: boolean;
  zaehler: Zaehler;
  eintraege: Eintrag[];
}

export interface SetzOptionen {
  fetchFn?: FetchFn;
  now?: Date;
  wer?: string;
  /** Vorschau: nur lesen und planen, nichts bei eBay ändern, nichts speichern. */
  trocken?: boolean;
  token?: string;
  /** Angebote, die schon in der LEC-Kampagne stecken, auslassen (neue Angebote nachts aufnehmen). */
  nurNeue?: boolean;
  /**
   * Angebote, die bei eBay in einer anderen Kampagne stecken, aber nicht in den Zielen stehen (z. B. ohne Bestand oder LEC unbekannt), mit dem
   * Startsatz in die LEC-Kampagne holen, damit LEC alle Anzeigen steuert (Chris 14.12.2026, 57 Reste in „Kampagne für Alle“).
   */
  waisenUebernehmen?: boolean;
  /** Fehlgeschlagenes Anlegen einmal nach kurzer Pause wiederholen (nach dem Beenden einer alten Kampagne gibt eBay die Angebote verzögert frei). */
  wiederholeAnlegen?: boolean;
  sleep?: (ms: number) => Promise<void>;
  speichern?: boolean;
}

export const zaehle = (eintraege: Eintrag[]): Zaehler => {
  const z: Zaehler = { gesetzt: 0, aktualisiert: 0, verschoben: 0, unveraendert: 0, blockiert: 0, beendet: 0, fehler: 0, abweichungen: 0 };
  for (const e of eintraege) {
    z[e.status]++;
    if (e.abweichung) z.abweichungen++;
  }
  return z;
};

// Reine Textfunktion liegt in anzeigenSetzenText.ts (darf in Browser-Komponenten, dieses Modul zieht oauth/node:crypto nach sich).
import { zusammenfassung } from "./anzeigenSetzenText";
export { zusammenfassung };

type Plan = "anlegen" | "update" | "verschieben" | "gleich";

/**
 * Setzt je Angebot den Satz in der LEC-Kampagne (Doppel-Schutz siehe Modulkopf). Wirft nur bei Problemen, die alles betreffen (Verbindung, Kampagne);
 * Probleme einzelner Angebote stehen im Ergebnis. Nie Preis oder Bestand ändern.
 */
export async function setzeSaetze(prisma: PrismaClient, ziele: Ziel[], opts: SetzOptionen = {}): Promise<SetzErgebnis> {
  const fetchFn = opts.fetchFn ?? fetch;
  const now = opts.now ?? new Date();
  const trocken = opts.trocken === true;
  const token = opts.token ?? (await getAccessToken(prisma, fetchFn, now));
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  const stand = await ladeKampagnenStand(token, fetchFn);
  const lec = await lecKampagne(prisma, token, fetchFn, { kampagnen: stand.kampagnen, anlegen: !trocken, now });

  const eintraege: Eintrag[] = [];
  const plan = new Map<string, Plan>();
  const wunsch = new Map<string, Ziel>();
  for (const z of ziele) {
    const id = String(z.listingId ?? "").trim();
    if (id) wunsch.set(id, z);
  }

  if (opts.waisenUebernehmen && lec.id) {
    for (const [id, liste] of stand.karte) {
      if (wunsch.has(id) || liste.some((x) => x.campaignId === lec.id)) continue;
      wunsch.set(id, { listingId: id, satz: LEC_STANDARD_SATZ, name: `nicht in LEC geführt (aus „${liste[0].campaignName}“)` });
    }
  }

  const lecEintrag = (id: string) => stand.karte.get(id)?.find((x) => x.campaignId === lec.id);
  for (const [id, z] of wunsch) {
    if (opts.nurNeue && lecEintrag(id)) continue;
    const e: Eintrag = { listingId: id, name: z.name, satz: Number.isFinite(z.satz) ? klemmeSatz(z.satz) : LEC_STANDARD_SATZ, alt: null, altKampagne: null, status: "unveraendert" };
    eintraege.push(e);
    if (!Number.isFinite(z.satz)) {
      e.status = "fehler";
      e.hinweis = "kein gültiger Satz";
      continue;
    }
    const alle = stand.karte.get(id) ?? [];
    const inLec = alle.find((x) => x.campaignId === lec.id);
    const andere = alle.filter((x) => x.campaignId !== lec.id);
    if (inLec) {
      e.alt = inLec.satz;
      e.altKampagne = inLec.campaignName;
    } else if (andere[0]) {
      e.alt = andere[0].satz;
      e.altKampagne = andere[0].campaignName;
    }
    const regel = andere.find((x) => x.regelbasiert);
    if (regel) {
      e.status = "blockiert";
      e.hinweis = `blockiert: regelbasierte Kampagne „${regel.campaignName}“ (einzelne Angebote lassen sich daraus nicht herausnehmen)`;
      continue;
    }
    if (andere.length > 0) plan.set(id, "verschieben");
    else if (inLec) plan.set(id, gleich(inLec.satz, e.satz) ? "gleich" : "update");
    else plan.set(id, "anlegen");
    if (plan.get(id) === "gleich") e.status = "unveraendert";
  }

  const nachId = new Map(eintraege.map((e) => [e.listingId, e]));
  const ergebnis = (): SetzErgebnis => ({
    at: now.toISOString(),
    wer: opts.wer ?? "automatik",
    trocken,
    kampagneId: lec.id,
    kampagneName: lec.name,
    kampagneNeu: lec.neu,
    zaehler: zaehle(eintraege),
    eintraege,
  });

  if (trocken) {
    // Vorschau: geplante Statuswerte, nichts bei eBay geändert.
    for (const [id, p] of plan) {
      const e = nachId.get(id) as Eintrag;
      if (p === "anlegen") e.status = "gesetzt";
      else if (p === "update") e.status = "aktualisiert";
      else if (p === "verschieben") e.status = "verschoben";
    }
    return ergebnis();
  }

  if (!lec.id) throw new AnzeigenFehler("Die LEC-Kampagne konnte nicht gefunden oder angelegt werden.");
  const lecId = lec.id;

  // 1. Verschieben: erst in der anderen (einzeln geführten) Kampagne löschen, Erfolg prüfen.
  const anlegen: string[] = [];
  const loeschenJeKampagne = new Map<string, string[]>();
  for (const [id, p] of plan) {
    if (p === "anlegen") anlegen.push(id);
    if (p === "verschieben") for (const a of (stand.karte.get(id) ?? []).filter((x) => x.campaignId !== lecId)) (loeschenJeKampagne.get(a.campaignId) ?? loeschenJeKampagne.set(a.campaignId, []).get(a.campaignId)!).push(id);
  }
  const loeschFehler = new Map<string, string>();
  for (const [cid, ids] of loeschenJeKampagne) {
    const name = stand.aktive.find((k) => k.id === cid)?.name ?? cid;
    const res = await bulk(token, cid, "delete", ids.map((listingId) => ({ listingId })), fetchFn);
    for (const id of ids) {
      const r = res.get(id);
      if (!r?.ok) loeschFehler.set(id, `Löschen in „${name}“ fehlgeschlagen${r?.meldung ? `: ${r.meldung}` : ""}; unverändert gelassen`);
    }
  }
  for (const [id, p] of plan) {
    if (p !== "verschieben") continue;
    const fehler = loeschFehler.get(id);
    if (fehler) {
      const e = nachId.get(id) as Eintrag;
      e.status = "fehler";
      e.hinweis = fehler;
      plan.set(id, "gleich");
    } else anlegen.push(id);
  }

  // 2. Anlegen in der LEC-Kampagne (neue und verschobene).
  const anlegenBulk = async (ids: string[]) => bulk(token, lecId, "create", ids.map((listingId) => ({ listingId, satz: (nachId.get(listingId) as Eintrag).satz })), fetchFn);
  const res = await anlegenBulk(anlegen);
  if (opts.wiederholeAnlegen) {
    const nochmal = anlegen.filter((id) => !res.get(id)?.ok);
    if (nochmal.length > 0) {
      await sleep(5000);
      for (const [k, v] of await anlegenBulk(nochmal)) res.set(k, v);
    }
  }
  const zurueck = new Map<string, { satz: number | null; kampagne: string; kid: string }>();
  for (const id of anlegen) {
    const e = nachId.get(id) as Eintrag;
    const r = res.get(id);
    if (r?.ok) {
      e.status = plan.get(id) === "verschieben" ? "verschoben" : "gesetzt";
      if (e.status === "verschoben") e.hinweis = `aus „${e.altKampagne}“ in „${lec.name}“ verschoben`;
    } else if (istBeendetMeldung(r?.meldung)) {
      e.status = "beendet";
      e.hinweis = "bei eBay beendet, übersprungen";
    } else {
      const war = plan.get(id) === "verschieben";
      e.status = "fehler";
      e.hinweis = `Anlegen in „${lec.name}“ fehlgeschlagen${r?.meldung ? `: ${r.meldung}` : ""}`;
      const alt = (stand.karte.get(id) ?? []).find((x) => x.campaignId !== lecId);
      if (war && alt) zurueck.set(id, { satz: alt.satz, kampagne: alt.campaignName, kid: alt.campaignId });
    }
  }
  // Verschieben schiefgegangen: das Angebot soll nicht ohne Anzeige dastehen, also zurück in die alte Kampagne. Vorher neu lesen: lief nur die
  // Antwort in eine Zeitüberschreitung, hat eBay die Anzeige in der LEC-Kampagne vielleicht doch angelegt; dann nicht zurücklegen, sonst steckt
  // das Angebot in zwei Kampagnen (Review 12.12.2026).
  if (zurueck.size > 0) {
    try {
      const jetzt = await ladeKampagnenStand(token, fetchFn);
      for (const id of [...zurueck.keys()]) {
        const liste = jetzt.karte.get(id) ?? [];
        if (liste.length === 0) continue;
        zurueck.delete(id);
        const e = nachId.get(id) as Eintrag;
        if (liste.some((x) => x.campaignId === lecId)) {
          e.status = "verschoben";
          e.hinweis = `aus „${e.altKampagne}“ in „${lec.name}“ verschoben (Antwort von eBay kam verspätet)`;
        } else e.hinweis += `; steckt noch in „${liste[0].campaignName}“, nicht zurückgelegt`;
      }
    } catch {
      // Stand nicht lesbar: lieber nicht zurücklegen als doppelt anlegen; das Rücklesen unten meldet den Zustand.
      for (const id of [...zurueck.keys()]) {
        zurueck.delete(id);
        (nachId.get(id) as Eintrag).hinweis += "; Stand bei eBay nicht lesbar, nicht zurückgelegt (bitte prüfen)";
      }
    }
  }
  const zurueckJeKampagne = new Map<string, string[]>();
  for (const [id, z] of zurueck) (zurueckJeKampagne.get(z.kid) ?? zurueckJeKampagne.set(z.kid, []).get(z.kid)!).push(id);
  for (const [kid, ids] of zurueckJeKampagne) {
    const r = await bulk(token, kid, "create", ids.map((listingId) => ({ listingId, satz: (zurueck.get(listingId) as { satz: number | null }).satz })), fetchFn);
    for (const id of ids) {
      const e = nachId.get(id) as Eintrag;
      const z = zurueck.get(id) as { kampagne: string };
      e.hinweis += r.get(id)?.ok ? `; zurück in „${z.kampagne}“ gelegt` : `; ACHTUNG: auch das Zurücklegen in „${z.kampagne}“ ist fehlgeschlagen, das Angebot hat derzeit keine Anzeige`;
    }
  }

  // 3. Satz ändern, wo das Angebot schon in der LEC-Kampagne steckt.
  const updates = [...plan].filter(([, p]) => p === "update").map(([id]) => id);
  if (updates.length > 0) {
    const r = await bulk(token, lecId, "update", updates.map((listingId) => ({ listingId, satz: (nachId.get(listingId) as Eintrag).satz })), fetchFn);
    for (const id of updates) {
      const e = nachId.get(id) as Eintrag;
      const x = r.get(id);
      if (x?.ok) e.status = "aktualisiert";
      else if (istBeendetMeldung(x?.meldung)) {
        e.status = "beendet";
        e.hinweis = "bei eBay beendet, übersprungen";
      } else {
        e.status = "fehler";
        e.hinweis = `Satzänderung fehlgeschlagen${x?.meldung ? `: ${x.meldung}` : ""}`;
      }
    }
  }

  // 3b. Bei eBay beendete Angebote in LEC als inaktiv führen (ebayActive=false): sie fallen aus künftigen Abgleichen, bis der nächste Shop-Abgleich sie wieder als aktiv meldet.
  const beendete = eintraege.filter((e) => e.status === "beendet").map((e) => e.listingId);
  if (beendete.length > 0) await prisma.article.updateMany({ where: { ebayItemId: { in: beendete } }, data: { ebayActive: false } });

  // 4. Rücklesen: jedes bearbeitete Angebot genau in einer Kampagne, mit dem gewollten Satz.
  const geaendert = eintraege.filter((e) => e.status === "gesetzt" || e.status === "aktualisiert" || e.status === "verschoben" || e.status === "unveraendert" || e.status === "fehler");
  if (geaendert.length > 0) {
    try {
      const danach = await ladeKampagnenStand(token, fetchFn);
      for (const e of geaendert) {
        const liste = danach.karte.get(e.listingId) ?? [];
        // Fehler-Einträge: nur melden, was wirklich schiefsteht (keine Anzeige oder doppelt); ein unveränderter alter Satz ist dort erwartet.
        if (e.status === "fehler") {
          if (liste.length === 0) e.abweichung = "beim Rücklesen steckt das Angebot in keiner Kampagne";
          else if (liste.length > 1) e.abweichung = `beim Rücklesen in ${liste.length} Kampagnen: ${liste.map((x) => `„${x.campaignName}“`).join(", ")}`;
          continue;
        }
        if (liste.length === 0) e.abweichung = "beim Rücklesen steckt das Angebot in keiner Kampagne";
        else if (liste.length > 1) e.abweichung = `beim Rücklesen in ${liste.length} Kampagnen: ${liste.map((x) => `„${x.campaignName}“`).join(", ")}`;
        else if (liste[0].campaignId !== lecId) e.abweichung = `beim Rücklesen in „${liste[0].campaignName}“ statt in „${lec.name}“`;
        else if (!gleich(liste[0].satz, e.satz)) e.abweichung = `beim Rücklesen Satz ${liste[0].satz ?? "unbekannt"} % statt ${satzText(e.satz)} %`;
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : "Rücklesen fehlgeschlagen";
      for (const e of geaendert) e.abweichung = `Rücklesen nicht möglich: ${m}`;
    }
  }

  const erg = ergebnis();
  if (opts.speichern !== false) {
    await speichereErgebnis(prisma, erg);
    await protokolliere(prisma, { at: erg.at, wer: erg.wer, text: `Sätze bei eBay gesetzt: ${zusammenfassung(erg)}` });
  }
  return erg;
}

// ---------------------------------------------------------------- Alte Kampagne beenden (nur auf Knopfdruck)

/** Beendet eine laufende allgemeine Kampagne bei eBay. Nur über den ausdrücklichen Knopf, nie automatisch; die LEC-Kampagne lässt sich so nicht beenden. */
export async function beendeAlteKampagne(prisma: PrismaClient, token: string, campaignId: string, fetchFn: FetchFn = fetch, opts: { wer?: string; now?: Date } = {}): Promise<{ name: string }> {
  const lecId = (await prisma.appSetting.findUnique({ where: { key: KEY_LEC_ID } }))?.value ?? null;
  if (campaignId === lecId) throw new AnzeigenFehler("Die LEC-Kampagne wird nie von LEC beendet.");
  const kampagnen = (await ladeKampagnenStand(token, fetchFn)).kampagnen;
  const k = kampagnen.find((x) => x.id === campaignId);
  if (!k) throw new AnzeigenFehler("Diese Kampagne gibt es bei eBay nicht (mehr).");
  if (k.name === LEC_KAMPAGNE_NAME) throw new AnzeigenFehler("Die LEC-Kampagne wird nie von LEC beendet.");
  if (k.status !== "RUNNING" || k.modell !== "COST_PER_SALE") throw new AnzeigenFehler(`Die Kampagne „${k.name}“ ist keine laufende allgemeine Kampagne.`);
  await ebay(token, "POST", `/ad_campaign/${encodeURIComponent(campaignId)}/end`, undefined, fetchFn);
  await protokolliere(prisma, { at: (opts.now ?? new Date()).toISOString(), wer: opts.wer ?? "Knopf", text: `Alte Kampagne „${k.name}“ (${campaignId}) bei eBay beendet.` });
  return { name: k.name };
}

// ---------------------------------------------------------------- Überblick für die Einstellungen

export interface KampagneUeberblick {
  id: string;
  name: string;
  status: string;
  regelbasiert: boolean;
  dynamisch: boolean;
  /** Angebote aus LEC (aktiv, mit Bestand), die in dieser Kampagne stecken. */
  meineAngebote: number;
  anzeigen: number;
  istLec: boolean;
}

export interface Ueberblick {
  kampagnen: KampagneUeberblick[];
  lecVorhanden: boolean;
  /** Angebote mit Bestand, die in keiner laufenden allgemeinen Kampagne stecken. */
  ohneKampagne: number;
  /** Angebote, die in einer regelbasierten fremden Kampagne stecken (der Satz dort ist nicht von LEC setzbar). */
  blockiert: number;
  /** Angebote, die in mehr als einer Kampagne stecken (sollte nie vorkommen). */
  doppelt: number;
  gesamt: number;
}

export async function ladeUeberblick(prisma: PrismaClient, listingIds: string[], fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<Ueberblick> {
  const token = await getAccessToken(prisma, fetchFn, now);
  const stand = await ladeKampagnenStand(token, fetchFn);
  const lec = await lecKampagne(prisma, token, fetchFn, { kampagnen: stand.kampagnen, anlegen: false, now });
  const meine = new Set(listingIds);
  const je = new Map<string, number>();
  const gesamt = new Map<string, number>();
  let ohne = 0;
  let blockiert = 0;
  let doppelt = 0;
  for (const [id, liste] of stand.karte) {
    for (const x of liste) {
      gesamt.set(x.campaignId, (gesamt.get(x.campaignId) ?? 0) + 1);
      if (meine.has(id)) je.set(x.campaignId, (je.get(x.campaignId) ?? 0) + 1);
    }
  }
  for (const id of meine) {
    const liste = stand.karte.get(id) ?? [];
    if (liste.length === 0) ohne++;
    if (liste.length > 1) doppelt++;
    if (liste.some((x) => x.regelbasiert && x.campaignId !== lec.id)) blockiert++;
  }
  return {
    kampagnen: stand.aktive.map((k) => ({ id: k.id, name: k.name, status: k.status, regelbasiert: k.regelbasiert, dynamisch: k.satzArt === "dynamisch", meineAngebote: je.get(k.id) ?? 0, anzeigen: gesamt.get(k.id) ?? 0, istLec: k.id === lec.id })),
    lecVorhanden: lec.id !== null,
    ohneKampagne: ohne,
    blockiert,
    doppelt,
    gesamt: meine.size,
  };
}

// ---------------------------------------------------------------- Speicher: letztes Ergebnis und Protokoll

/** Für den Speicher gekürzt: Zähler vollständig, Einträge ohne die unveränderten (die stehen nur in der Zahl). */
export async function speichereErgebnis(prisma: PrismaClient, e: SetzErgebnis): Promise<void> {
  const kurz = { ...e, eintraege: e.eintraege.filter((x) => x.status !== "unveraendert" || x.abweichung) };
  await merke(prisma, KEY_LETZTER, JSON.stringify(kurz));
}

export async function ladeLetztesErgebnis(prisma: PrismaClient): Promise<SetzErgebnis | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY_LETZTER } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as SetzErgebnis;
  } catch {
    return null;
  }
}

export interface ProtokollZeile {
  at: string;
  wer: string;
  text: string;
}

export async function protokolliere(prisma: PrismaClient, z: ProtokollZeile): Promise<void> {
  const alt = await ladeProtokoll(prisma);
  await merke(prisma, KEY_PROTOKOLL, JSON.stringify([z, ...alt].slice(0, PROTOKOLL_MAX)));
}

export async function ladeProtokoll(prisma: PrismaClient): Promise<ProtokollZeile[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY_PROTOKOLL } });
  if (!row) return [];
  try {
    const j = JSON.parse(row.value) as ProtokollZeile[];
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
}

export { EbayError };
