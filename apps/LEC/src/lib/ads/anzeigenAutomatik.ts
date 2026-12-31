import type { PrismaClient } from "@prisma/client";
import { berlinDayAndHour } from "../dailyRun";
import { isEbayConnected } from "../ebay/adsSync";
import {
  AnzeigenFehler,
  beendeAlteKampagne,
  klemmeSatz,
  lecKampagne,
  ladeLetztesErgebnis,
  ladeProtokoll,
  protokolliere,
  setzeSaetze,
  zusammenfassung,
  type SetzErgebnis,
  type ProtokollZeile,
  type Ziel,
} from "../ebay/anzeigenSetzen";
import { getAccessToken } from "../ebay/oauth";
import { weekStartKey } from "../orders/days";
import { currentRate, loadRateHistory } from "./rates";
import { ladeNeueStartsaetze, neueKartenOhneArtikel, schreibeNeuStartsaetze } from "./neueKarten";
import { chargeFuer, REGELWERK_AB } from "./regelwerk";
import { uebernehmeRunde } from "./regelwerkLoad";
import { RATE_START } from "./step";

/**
 * Automatik „Sätze bei eBay setzen“ (Chris 12.12.2026): montags nach der Runde (ab 10 Uhr Berliner Zeit, nie 6 bis 9 Uhr) die Runde übernehmen und die
 * Sätze bei eBay setzen; nachts (2 bis 5 Uhr) neue Angebote mit dem Startsatz in die LEC-Kampagne aufnehmen. Schalter „Automatik bei eBay“,
 * Voreinstellung AUS, bis Chris den ersten Lauf von Hand (mit Vorschau) freigegeben hat. Die Rechnung der Sätze bleibt in `regelwerk.ts`.
 */

type FetchFn = typeof fetch;

const KEY = "ebay.anzeigenSetzen.state";
/** Montags-Runde frühestens ab dieser Berliner Stunde (nie 6 bis 9 Uhr). */
export const RUNDE_AB_STUNDE = 10;
export const NACHT_VON = 2;
export const NACHT_BIS = 5;
/** Nach einem Fehler frühestens nach so vielen Stunden wieder versuchen. */
export const RETRY_STUNDEN = 3;

export interface AutomatikState {
  /** Schalter „Automatik bei eBay“; Voreinstellung aus. */
  automatik: boolean;
  /** Wann der erste Lauf (alle Angebote) durch war; vorher setzt die Automatik beim ersten Lauf alle aktiven Angebote. */
  ersterLaufAm: string | null;
  /** Charge der Runde, für die schon gesetzt wurde. */
  letzteRunde: string | null;
  /** Berliner Tag des letzten Nachtlaufs (neue Angebote). */
  letzteNacht: string | null;
  letzterVersuchAt: string | null;
  letzterFehler: string | null;
}

/** Chris 12.12.2026: „du hast doch jetzt die Freigabe, setz das bitte aktiv, damit ich es direkt morgen sehen kann“ → ohne gespeicherten Stand an. */
export const LEERER_STAND: AutomatikState = { automatik: true, ersterLaufAm: null, letzteRunde: null, letzteNacht: null, letzterVersuchAt: null, letzterFehler: null };

export async function ladeAutomatikState(prisma: PrismaClient): Promise<AutomatikState> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return LEERER_STAND;
  try {
    const j = JSON.parse(row.value) as Partial<AutomatikState>;
    const s = (v: unknown) => (typeof v === "string" ? v : null);
    return { automatik: j.automatik === true, ersterLaufAm: s(j.ersterLaufAm), letzteRunde: s(j.letzteRunde), letzteNacht: s(j.letzteNacht), letzterVersuchAt: s(j.letzterVersuchAt), letzterFehler: s(j.letzterFehler) };
  } catch {
    return LEERER_STAND;
  }
}

async function speichereState(prisma: PrismaClient, s: AutomatikState): Promise<void> {
  const value = JSON.stringify(s);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Schalter „Automatik bei eBay“ umlegen (protokolliert). */
export async function setzeAutomatik(prisma: PrismaClient, an: boolean, wer = "Knopf", now: Date = new Date()): Promise<AutomatikState> {
  const s = { ...(await ladeAutomatikState(prisma)), automatik: an };
  await speichereState(prisma, s);
  await protokolliere(prisma, { at: now.toISOString(), wer, text: `Automatik bei eBay ${an ? "eingeschaltet" : "ausgeschaltet"}.` });
  return s;
}

export type AutomatikArt = "erster" | "runde" | "neue";
export interface AutomatikPlan {
  art: AutomatikArt;
  /** Berliner Tag. */
  tag: string;
  charge: string | null;
}

/** Was jetzt fällig ist (rein, ohne Datenbank): aus = nichts; nur montags ab `REGELWERK_AB` und ab 10 Uhr, einmal je Runde; nachts neue Angebote, einmal je Tag. */
export function automatikPlan(state: AutomatikState, connected: boolean, now: Date): AutomatikPlan | null {
  if (!state.automatik || !connected) return null;
  if (state.letzterFehler && state.letzterVersuchAt && now.getTime() - new Date(state.letzterVersuchAt).getTime() < RETRY_STUNDEN * 3_600_000) return null;
  const { day, hour } = berlinDayAndHour(now);
  // Erster Lauf (alle aktiven Angebote in die LEC-Kampagne), sobald die Automatik an ist; nie zwischen 6 und 9 Uhr.
  if (!state.ersterLaufAm && !(hour >= 6 && hour < 9)) return { art: "erster", tag: day, charge: null };
  if (day >= REGELWERK_AB && weekStartKey(day) === day && hour >= RUNDE_AB_STUNDE) {
    const charge = chargeFuer(day);
    if (state.letzteRunde !== charge) return { art: "runde", tag: day, charge };
  }
  // Neue Angebote erst, wenn der erste Lauf (alle Angebote) durch ist.
  if (state.ersterLaufAm && hour >= NACHT_VON && hour <= NACHT_BIS && state.letzteNacht !== day) return { art: "neue", tag: day, charge: null };
  return null;
}

// ---------------------------------------------------------------- Ziele

export interface ArtikelZiel extends Ziel {
  articleId: string;
}

/** Alle aktiven Angebote mit Bestand und ihr aktueller Satz aus dem Verlauf (ohne Verlauf der Startsatz 9 %). Nicht-Kartenartikel (Privatverkäufe, Chris 20.12.2026) steuert die Seite „Sonstige Artikel“ getrennt. */
export async function ladeAlleZiele(prisma: PrismaClient): Promise<ArtikelZiel[]> {
  const [arts, history, neu] = await Promise.all([
    prisma.article.findMany({ where: { ebayItemId: { not: null }, ebayActive: true, stock: { gt: 0 }, isCard: true }, select: { id: true, nameRaw: true, ebayItemId: true } }),
    loadRateHistory(prisma),
    ladeNeueStartsaetze(prisma),
  ]);
  // Neu über LEC eingestellte Karten ohne Satz im Verlauf starten mit 7 %, ab 30 € mit 5 % (Chris 28./31.12.2026), nicht mit dem allgemeinen Startsatz.
  const start = (a: { id: string; ebayItemId: string | null }) => (!history.get(a.id)?.length && a.ebayItemId && neu.has(a.ebayItemId) ? (neu.get(a.ebayItemId) as number) : RATE_START);
  return arts.map((a) => ({ articleId: a.id, listingId: a.ebayItemId as string, name: a.nameRaw, satz: klemmeSatz(history.get(a.id)?.length ? currentRate(history.get(a.id)).rate : start(a)) }));
}

// ---------------------------------------------------------------- Läufe

const RUNNING_KEY = Symbol.for("lec.anzeigenSetzen.running");
type Holder = { [RUNNING_KEY]?: boolean };

async function exklusiv<T>(fn: () => Promise<T>): Promise<T | null> {
  const g = globalThis as Holder;
  if (g[RUNNING_KEY]) return null;
  g[RUNNING_KEY] = true;
  try {
    return await fn();
  } finally {
    g[RUNNING_KEY] = false;
  }
}

export interface LaufOptionen {
  fetchFn?: FetchFn;
  now?: Date;
  sleep?: (ms: number) => Promise<void>;
}

/** Vorschau für „Jetzt bei eBay setzen“: alle aktiven Angebote gegen den Stand bei eBay; ändert nichts. */
export async function vorschauAlle(prisma: PrismaClient, o: LaufOptionen = {}): Promise<SetzErgebnis> {
  return setzeSaetze(prisma, await ladeAlleZiele(prisma), { ...o, trocken: true, wer: "Vorschau", waisenUebernehmen: true });
}

/** „Jetzt bei eBay setzen“: alle aktiven Angebote auf ihren aktuellen Satz bringen. Gilt als erster Lauf, wenn es noch keinen gab. */
export async function setzeAlleJetzt(prisma: PrismaClient, wer = "Knopf", o: LaufOptionen = {}): Promise<SetzErgebnis | null> {
  return exklusiv(async () => {
    const erg = await setzeSaetze(prisma, await ladeAlleZiele(prisma), { ...o, wer, waisenUebernehmen: true });
    const s = await ladeAutomatikState(prisma);
    if (!s.ersterLaufAm && erg.zaehler.fehler === 0) await speichereState(prisma, { ...s, ersterLaufAm: erg.at });
    return erg;
  });
}

/**
 * Überträgt den aktuellen Satz genau EINES Angebots zu eBay (Regler im Artikel-Drawer, Chris 15.12.2026). Nur dieses Angebot, keine Waisen-Übernahme;
 * null, wenn gerade ein anderer Lauf läuft. Ohne eBay-Nummer oder Bestand: Fehler mit Text.
 */
export async function setzeEinen(prisma: PrismaClient, articleId: string, wer = "Regler im Artikel", o: LaufOptionen = {}): Promise<SetzErgebnis | null> {
  const art = await prisma.article.findUnique({ where: { id: articleId }, select: { nameRaw: true, ebayItemId: true, ebayActive: true } });
  if (!art) throw new AnzeigenFehler("Artikel nicht gefunden.");
  if (!art.ebayItemId || !art.ebayActive) throw new AnzeigenFehler("Für diesen Artikel gibt es kein aktives eBay-Angebot.");
  const history = await loadRateHistory(prisma);
  const satz = klemmeSatz(currentRate(history.get(articleId)).rate);
  return exklusiv(() => setzeSaetze(prisma, [{ listingId: art.ebayItemId as string, name: art.nameRaw, satz }], { ...o, wer }));
}

/**
 * Überträgt die aktuellen Sätze der genannten Artikel sofort zu eBay (Sichtbarkeitstest, Chris 15.12.2026), ohne auf die Nacht zu warten.
 * Nur Artikel mit aktivem Angebot; null, wenn gerade ein anderer Lauf läuft.
 */
export async function setzeArtikelJetzt(prisma: PrismaClient, articleIds: string[], wer: string, o: LaufOptionen = {}): Promise<SetzErgebnis | null> {
  const ids = new Set(articleIds);
  const ziele = (await ladeAlleZiele(prisma)).filter((z) => ids.has(z.articleId));
  if (ziele.length === 0) return null;
  return exklusiv(() => setzeSaetze(prisma, ziele, { ...o, wer }));
}

/** Stündlicher Takt: führt aus, was `automatikPlan` für jetzt vorsieht. Wirft nie; Fehler stehen im Zustand und im Protokoll. */
export async function runAnzeigenAutomatikIfDue(prisma: PrismaClient, o: LaufOptionen = {}): Promise<SetzErgebnis | null> {
  const now = o.now ?? new Date();
  const fetchFn = o.fetchFn ?? fetch;
  const state = await ladeAutomatikState(prisma);
  if (!state.automatik) return null;
  const connected = await isEbayConnected(prisma, now).catch(() => false);
  const plan = automatikPlan(state, connected, now);
  if (!plan) return null;
  const erg = await exklusiv(async () => {
    try {
      let result: SetzErgebnis;
      // Neue Karten (über LEC eingestellt): Startsatz 7 % in den Verlauf, bevor irgendein Lauf sie auf 9 % setzt.
      await schreibeNeuStartsaetze(prisma, now).catch(() => 0);
      if (plan.art === "erster") {
        result = await setzeSaetze(prisma, await ladeAlleZiele(prisma), { fetchFn, now, sleep: o.sleep, wer: "Automatik (erster Lauf)", waisenUebernehmen: true });
      } else if (plan.art === "runde") {
        const r = await uebernehmeRunde(prisma, now);
        // 409 (schon übernommen) und 404 (keine Änderung) sind kein Hindernis: gesetzt wird trotzdem.
        if (!r.ok && r.status !== 409 && r.status !== 404) throw new AnzeigenFehler(r.fehler);
        // Immer ALLE aktiven Angebote abgleichen (Review 12.12.2026): setzeSaetze erkennt unveränderte selbst; so kommen auch Startsätze,
        // von Hand gesetzte Sätze und Fehlversuche früherer Läufe sicher bei eBay an, nicht nur die Charge dieser Runde.
        const ziele: ArtikelZiel[] = await ladeAlleZiele(prisma);
        result = await setzeSaetze(prisma, ziele, { fetchFn, now, sleep: o.sleep, wer: "Automatik (Montags-Runde)", waisenUebernehmen: true });
      } else {
        // Nachts: neue Angebote anlegen und zugleich alles abgleichen, was seit dem letzten Lauf schiefstand (Review 12.12.2026).
        result = await setzeSaetze(prisma, await ladeAlleZiele(prisma), { fetchFn, now, sleep: o.sleep, wer: "Automatik (nachts: neue Angebote, Abgleich)", waisenUebernehmen: true });
      }
      // Neue Karten, die Billbee noch nicht als Artikel kennt, gehören trotzdem in die Kampagne (nur wenn sie dort noch fehlen; ein späterer Handsatz bleibt).
      try {
        const ohne = await neueKartenOhneArtikel(prisma, now);
        if (ohne.length) await setzeSaetze(prisma, ohne, { fetchFn, now, sleep: o.sleep, wer: "Automatik (neue Karten ohne Artikel)", nurNeue: true });
      } catch (e) {
        await protokolliere(prisma, { at: now.toISOString(), wer: "Automatik", text: `Neue Karten ohne Artikel nicht gesetzt: ${e instanceof Error ? e.message : "Fehler"}` });
      }
      const frisch = await ladeAutomatikState(prisma);
      await speichereState(prisma, {
        ...frisch,
        letzterVersuchAt: now.toISOString(),
        letzterFehler: null,
        ...(plan.art === "erster"
          ? { ersterLaufAm: frisch.ersterLaufAm ?? (result.zaehler.fehler === 0 ? result.at : null) }
          : plan.art === "runde"
            ? { letzteRunde: plan.charge, ersterLaufAm: frisch.ersterLaufAm ?? (result.zaehler.fehler === 0 ? result.at : null) }
            : { letzteNacht: plan.tag }),
      });
      return result;
    } catch (e) {
      const m = e instanceof Error ? e.message : "Unbekannter Fehler beim Setzen der Sätze.";
      const frisch = await ladeAutomatikState(prisma);
      await speichereState(prisma, { ...frisch, letzterVersuchAt: now.toISOString(), letzterFehler: m });
      await protokolliere(prisma, { at: now.toISOString(), wer: "Automatik", text: `Fehler beim Setzen der Sätze: ${m}` });
      return null;
    }
  });
  return erg;
}

/**
 * Knopf in den Einstellungen: alte (regelbasierte) Kampagne beenden und alle Angebote sofort in die LEC-Kampagne übernehmen, damit keine Lücke
 * ohne Werbung entsteht. Die LEC-Kampagne wird vorher angelegt. Nur auf ausdrücklichen Aufruf.
 */
export async function uebernehmeAlteKampagne(prisma: PrismaClient, campaignId: string, wer = "Knopf", o: LaufOptionen = {}): Promise<{ beendet: string; ergebnis: SetzErgebnis } | null> {
  const fetchFn = o.fetchFn ?? fetch;
  const now = o.now ?? new Date();
  return exklusiv(async () => {
    const token = await getAccessToken(prisma, fetchFn, now);
    await lecKampagne(prisma, token, fetchFn, { now });
    const { name } = await beendeAlteKampagne(prisma, token, campaignId, fetchFn, { wer, now });
    const ergebnis = await setzeSaetze(prisma, await ladeAlleZiele(prisma), { fetchFn, now, token, sleep: o.sleep, wer, wiederholeAnlegen: true, waisenUebernehmen: true });
    const s = await ladeAutomatikState(prisma);
    if (!s.ersterLaufAm && ergebnis.zaehler.fehler === 0) await speichereState(prisma, { ...s, ersterLaufAm: ergebnis.at });
    await protokolliere(prisma, { at: now.toISOString(), wer, text: `Nach dem Beenden von „${name}“: ${zusammenfassung(ergebnis)}` });
    return { beendet: name, ergebnis };
  });
}

// ---------------------------------------------------------------- Anzeige

export interface AnzeigenSetzenStand {
  state: AutomatikState;
  letzter: SetzErgebnis | null;
  protokoll: ProtokollZeile[];
}

export async function ladeAnzeigenSetzenStand(prisma: PrismaClient): Promise<AnzeigenSetzenStand> {
  const [state, letzter, protokoll] = await Promise.all([ladeAutomatikState(prisma), ladeLetztesErgebnis(prisma), ladeProtokoll(prisma)]);
  return { state, letzter, protokoll };
}

/** Kurzfassung für den Morgenbericht. */
export function anzeigenSetzenZusammenfassung(s: AnzeigenSetzenStand): string[] {
  const out: string[] = [];
  if (s.letzter && !s.letzter.trocken) {
    const d = s.letzter.at.slice(0, 10);
    out.push(`Sätze bei eBay (${d.slice(8, 10)}.${d.slice(5, 7)}.): ${zusammenfassung(s.letzter)}.`);
    const probleme = s.letzter.zaehler.blockiert + s.letzter.zaehler.fehler + s.letzter.zaehler.abweichungen;
    if (probleme > 0) out.push(`Bei eBay ${probleme} Angebote mit Hinweis (blockiert, Fehler oder Abweichung): Details auf der Seite Anzeigen nach Wochen.`);
  } else if (!s.state.automatik) out.push("Automatik bei eBay ist aus: die Sätze werden noch nicht bei eBay gesetzt.");
  if (s.state.letzterFehler) out.push(`Letzter Automatik-Lauf bei eBay fehlgeschlagen: ${s.state.letzterFehler}`);
  return out;
}
