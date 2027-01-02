import type { PrismaClient } from "@prisma/client";
import { loadArticleAggregatesCached } from "../dashboard/sortimentCache";
import { shopVolumeFromAggregates } from "../dashboard/viewModel";
import { tageSeitVerkaufVonZeile } from "../dashboard/ladenhueter";
import { articlesInRunningTests } from "../experiments/store";
import { dayKey, startOfBerlinDay, weekStartKey } from "../orders/days";
import { dbBeforeAds } from "./economics";
import { applyProposals, currentRate, loadRateHistory, type RateEntry } from "./rates";
import {
  aenderungen,
  bewerte,
  bilanz,
  chargeFuer,
  gesamtbremse,
  GRUNDGROESSE_KEY,
  grundgroesseAus,
  istRundenAenderung,
  NULL_WOCHE,
  planeRunde,
  REGELWERK_AB,
  REGEL_ZURUECK,
  stufenLabel,
  STUFEN,
  summe,
  VERGLEICH_MIN_STUECK,
  zielspanne,
  type Bewertung,
  type Bilanz,
  type Grundgroesse,
  type RegelArtikel,
  type Stufe,
  type Vergleichsgruppe,
  type Vorschlag,
  type WocheZahlen,
} from "./regelwerk";
import { daysBetween, lowerQuartileByClass, priceClass } from "./step";
import { addDays, isoWeek, weekRange } from "./weeks";

/**
 * Lädt alles für das Regelwerk „Traffic gegen Ersparnis“: Artikeldaten, Verlauf der Sätze, Wochenzahlen, Bewertung der laufenden Änderungen,
 * Vorschläge der Runde und Bilanz (nur Datenbank, nie eBay). Die Rechnung selbst steht in `regelwerk.ts`.
 */

const SOURCE_DAY = (d: Date) => dayKey(d.toISOString());

/** Eine Änderung aus einer Runde mit Stand ihrer Bewertung (für Seite und Bilanz). */
export interface LaufendeAenderung {
  articleId: string;
  name: string;
  /** Tag der Änderung (YYYY-MM-DD) und Runde. */
  tag: string;
  charge: string;
  von: number;
  nach: number;
  grund: string | null;
  stufe: Stufe;
  /** Kalenderwoche, ab der die Bewertung möglich ist (Zahlen der 2 vollen Wochen danach). */
  bewertungAbKw: number;
  /** Bewertung liegt vor. */
  bewertet: boolean;
  bewertung: Bewertung | null;
  /** „zurück“ wurde schon als neuer Eintrag geschrieben. */
  zurueckGebucht: boolean;
}

export interface RegelwerkStand {
  heute: string;
  /** Grundgröße der Einstufung (AppSetting `ads.regelwerk.grundgroesse`; Vorgabe Impressions und Tempo, Rückweg „verkaeufe“). */
  grundgroesse: Grundgroesse;
  ab: string;
  /** Vorschau (vor dem Start oder kein Montag): „Runde übernehmen“ ist gesperrt. */
  vorschau: boolean;
  rundenDatum: string;
  charge: string;
  /** Es gibt für diese Runde schon eine Übernahme. */
  schonUebernommen: boolean;
  bremse: { aktiv: boolean; tempo: number | null; basis: number };
  lage: { artikel: number; ueberSpanne: number; inSpanne: number; unterSpanne: number; schnittSatz: number | null; jeStufe: { stufe: Stufe; label: string; anzahl: number }[] };
  vorschlaege: Vorschlag[];
  aenderungen: number;
  laufende: LaufendeAenderung[];
  bilanz: Bilanz;
}

/** Wochenzahlen je Artikel und Woche (Schlüssel `wochenMontag|articleId`), aus `AdWeekRow`. */
type WochenKarte = Map<string, WocheZahlen>;

async function ladeWochenKarte(prisma: PrismaClient, mondays: string[]): Promise<{ karte: WochenKarte; vorhanden: Set<string>; gesamtAnzeigenverkauf: Map<string, number> }> {
  const weeks = await prisma.adWeek.findMany({ where: { weekStart: { in: mondays.map((m) => weekRange(m).from) } }, select: { id: true, weekStart: true, adSold: true } });
  const keyOfId = new Map(weeks.map((w) => [w.id, SOURCE_DAY(w.weekStart)]));
  const rows = weeks.length
    ? await prisma.adWeekRow.findMany({ where: { weekId: { in: weeks.map((w) => w.id) }, articleId: { not: null } }, select: { weekId: true, articleId: true, adImpressions: true, adSold: true, organicSold: true, adRevenue: true, adFees: true } })
    : [];
  const karte: WochenKarte = new Map();
  for (const r of rows) {
    const k = `${keyOfId.get(r.weekId)}|${r.articleId}`;
    const add: WocheZahlen = { adImpressions: r.adImpressions, adSold: r.adSold, organicSold: r.organicSold, adRevenue: r.adRevenue, adFees: r.adFees };
    karte.set(k, karte.has(k) ? summe([karte.get(k) as WocheZahlen, add]) : add);
  }
  return { karte, vorhanden: new Set(weeks.map((w) => SOURCE_DAY(w.weekStart))), gesamtAnzeigenverkauf: new Map(weeks.map((w) => [SOURCE_DAY(w.weekStart), w.adSold])) };
}

/**
 * Die Montage der 2 Wochen vor und der 2 Wochen nach der Änderung. Änderung an einem Montag (Runde): vorher die 2 Wochen davor, nachher die Woche
 * ab diesem Montag und die folgende. Änderung an einem anderen Tag (Startsätze 12.12.2026): vorher die 2 vollen Wochen vor der Woche der Änderung,
 * nachher die 2 vollen Wochen ab dem nächsten Montag (die angebrochene Woche zählt nicht).
 */
export function bewertungsWochen(tag: string): { vorher: string[]; nachher: string[]; bewertbarAb: string } {
  const m = weekStartKey(tag);
  const ab = m === tag ? m : addDays(m, 7);
  return { vorher: [addDays(m, -14), addDays(m, -7)], nachher: [ab, addDays(ab, 7)], bewertbarAb: addDays(ab, 14) };
}

/** Artikeldaten des Regelwerks (aktive eBay-Angebote mit Preis) und der Verlauf der Sätze; nur Datenbank. */
export async function ladeRegelArtikel(prisma: PrismaClient, now: Date = new Date()): Promise<{ artikel: RegelArtikel[]; history: Map<string, RateEntry[]> }> {
  const [{ aggregates, allAggregates, costSettings }, history, inTest] = await Promise.all([loadArticleAggregatesCached(prisma), loadRateHistory(prisma), articlesInRunningTests(prisma)]);
  const shop = shopVolumeFromAggregates(allAggregates, costSettings);

  // ---- Artikeldaten ----
  const roh: { a: RegelArtikel; price: number; ek: number | null; db: number | null; impPerDay: number }[] = [];
  for (const a of aggregates) {
    if (a.ebayActive !== true || !a.ebayItemId) continue;
    const price = a.currentVk && a.currentVk > 0 ? a.currentVk : 0;
    if (price <= 0) continue;
    const ref = a.windows["365"] ?? a.windows.all;
    const ek = a.currentEk && a.currentEk > 0 ? a.currentEk : ref && ref.qty > 0 ? ref.ek / ref.qty : null;
    const econ = dbBeforeAds({ ek, vk: price, packQty: a.packQty, shop }, costSettings);
    const days = a.trafficAt && a.trafficFrom ? Math.max(1, daysBetween(dayKey(a.trafficFrom.toISOString()), dayKey(a.trafficAt.toISOString())) + 1) : 90;
    const imp = (a.organicImpressions ?? 0) + (a.adImpressions ?? 0);
    const hasTraffic = a.organicSold !== null && a.organicSold !== undefined;
    roh.push({
      price,
      ek,
      db: econ?.db ?? null,
      impPerDay: imp / days,
      a: {
        articleId: a.articleId,
        name: a.nameRaw,
        itemId: a.ebayItemId,
        active: true,
        stock: a.stock,
        price,
        dbBeforeAds: econ?.db ?? null,
        organicSold: hasTraffic ? (a.organicSold ?? 0) : null,
        adSold: hasTraffic ? (a.adSold ?? 0) : null,
        organicImpressions: a.organicImpressions ?? null,
        adImpressions: a.adImpressions ?? null,
        trafficDays: days,
        lowQuartileImpressions: null,
        daysSinceSale: tageSeitVerkaufVonZeile({ lastSoldAt: a.lastSoldAt ? a.lastSoldAt.toISOString() : null, windows: a.windows as never }, now),
        listedDays: a.listedDays ?? null,
        inTest: inTest.has(a.articleId),
        packQty: a.packQty ?? 1,
      },
    });
  }
  const quartiles = lowerQuartileByClass(roh.filter((r) => r.a.stock !== null && r.a.stock > 0).map((r) => ({ price: r.price, impressionsPerDay: r.impPerDay })));
  const artikel: RegelArtikel[] = roh.map((r) => ({ ...r.a, lowQuartileImpressions: quartiles[priceClass(r.price)] ?? null }));
  return { artikel, history };
}

/** Welche Grundgröße gilt (Schalter in `AppSetting`; fehlt er, gilt die Vorgabe). */
export async function ladeGrundgroesse(prisma: PrismaClient): Promise<Grundgroesse> {
  const row = await prisma.appSetting.findUnique({ where: { key: GRUNDGROESSE_KEY } }).catch(() => null);
  return grundgroesseAus(row?.value);
}

export async function loadRegelwerk(prisma: PrismaClient, now: Date = new Date(), opts: { vorziehen?: boolean } = {}): Promise<RegelwerkStand> {
  const heute = dayKey(now.toISOString());
  const [{ artikel, history }, grundgroesse] = await Promise.all([ladeRegelArtikel(prisma, now), ladeGrundgroesse(prisma)]);
  const byId = new Map(artikel.map((a) => [a.articleId, a]));
  const ziele = new Map(artikel.map((a) => [a.articleId, zielspanne(a, grundgroesse)]));

  // ---- Änderungen aus Runden und ihre Bewertung ----
  type Roh = { e: RateEntry; naechster: RateEntry | null };
  const rundenAenderungen: Roh[] = [];
  for (const h of history.values()) {
    h.forEach((e, i) => {
      if (e.batch && e.batch.startsWith("runde-") && !(e.reason ?? "").startsWith(REGEL_ZURUECK)) rundenAenderungen.push({ e, naechster: h[i + 1] ?? null });
    });
  }
  const alleMontage = new Set<string>();
  for (const { e } of rundenAenderungen) {
    const w = bewertungsWochen(SOURCE_DAY(e.since));
    [...w.vorher, ...w.nachher].forEach((m) => alleMontage.add(m));
  }
  // Bremse: Anzeigenverkäufe der letzten (bis zu 2) abgeschlossenen Wochen.
  const letzteWoche = addDays(weekStartKey(heute), -7);
  const bremseWochen = [addDays(letzteWoche, -7), letzteWoche];
  bremseWochen.forEach((m) => alleMontage.add(m));
  const { karte, vorhanden, gesamtAnzeigenverkauf } = await ladeWochenKarte(prisma, [...alleMontage]);
  const bremseVorhanden = bremseWochen.filter((m) => vorhanden.has(m));
  const tempo = bremseVorhanden.length ? bremseVorhanden.reduce((s, m) => s + (gesamtAnzeigenverkauf.get(m) ?? 0), 0) / (7 * bremseVorhanden.length) : null;
  const bremse = gesamtbremse(tempo);

  const wocheOf = (m: string, id: string): WocheZahlen => karte.get(`${m}|${id}`) ?? NULL_WOCHE;
  const laufende: LaufendeAenderung[] = [];
  const bewertungen = new Map<string, Bewertung>();
  for (const { e, naechster } of rundenAenderungen) {
    const tag = SOURCE_DAY(e.since);
    const w = bewertungsWochen(tag);
    const z = ziele.get(e.articleId);
    const art = byId.get(e.articleId);
    const von = e.prevRate ?? e.rate;
    const nach = e.rate;
    let bew: Bewertung | null = null;
    if (z && art && [...w.nachher].every((m) => vorhanden.has(m)) && heute >= w.bewertbarAb) {
      // Vergleichsgruppe: gleiche Stufe, im ganzen Zeitraum nicht verändert.
      const von0 = startOfBerlinDay(w.vorher[0]).getTime();
      const bis0 = startOfBerlinDay(addDays(w.nachher[1], 7)).getTime();
      const gruppe = artikel.filter((x) => x.articleId !== e.articleId && ziele.get(x.articleId)?.stufe === z.stufe && !(history.get(x.articleId) ?? []).some((h) => h.since.getTime() >= von0 && h.since.getTime() < bis0));
      const sumOf = (l: RegelArtikel[], ms: string[]) => summe(l.flatMap((g) => ms.map((m) => wocheOf(m, g.articleId))));
      let vergleich: Vergleichsgruppe = { vorher: sumOf(gruppe, w.vorher), nachher: sumOf(gruppe, w.nachher), artikel: gruppe.length };
      // Zu kleine Gruppe (z. B. nach den Startsätzen vom 12.12.2026 hat fast jeder Artikel eine Änderung): der ganze Shop als Maß für Saison und
      // Gesamttrend, sonst sähe die Weihnachtsflaute wie ein Einbruch aus (Review 12.12.2026).
      if (vergleich.vorher.adSold + vergleich.vorher.organicSold < VERGLEICH_MIN_STUECK) {
        const shop = artikel.filter((x) => x.articleId !== e.articleId);
        vergleich = { vorher: sumOf(shop, w.vorher), nachher: sumOf(shop, w.nachher), artikel: shop.length };
      }
      const dbJe = art.dbBeforeAds === null || art.price === null ? null : art.dbBeforeAds - (art.price * nach) / 100;
      const zielErreicht = nach < von ? nach <= z.max + 1e-9 : nach >= z.min - 1e-9;
      bew = bewerte({ articleId: e.articleId, von, nach, zielErreicht, dbJeStueck: dbJe }, w.vorher.every((m) => vorhanden.has(m)) ? w.vorher.map((m) => wocheOf(m, e.articleId)) : [], w.nachher.map((m) => wocheOf(m, e.articleId)), vergleich);
    }
    const letzterEintrag = (history.get(e.articleId) ?? []).at(-1) ?? null;
    if (bew && bew.entscheidung !== "offen" && letzterEintrag === e && istRundenAenderung(e)) bewertungen.set(e.articleId, bew);
    laufende.push({
      articleId: e.articleId,
      name: art?.name ?? e.articleId,
      tag,
      charge: e.batch as string,
      von,
      nach,
      grund: e.reason,
      stufe: z?.stufe ?? "normal",
      bewertungAbKw: isoWeek(w.bewertbarAb),
      bewertet: !!bew && bew.entscheidung !== "offen",
      bewertung: bew && bew.entscheidung !== "offen" ? bew : null,
      zurueckGebucht: !!naechster && (naechster.reason ?? "").startsWith(REGEL_ZURUECK),
    });
  }
  laufende.sort((a, b) => b.tag.localeCompare(a.tag) || a.name.localeCompare(b.name, "de"));

  // ---- Runde ----
  const runde = planeRunde(heute, artikel, history, { bremse, bewertungen, grundgroesse, vorziehen: opts.vorziehen });
  const charge = chargeFuer(runde.rundenDatum);
  const schonUebernommen = (await prisma.adRate.count({ where: { batch: charge } })) > 0;

  // ---- Lage ----
  let ueber = 0;
  let inn = 0;
  let unter = 0;
  let sumRate = 0;
  const je = new Map<Stufe, number>();
  for (const a of artikel) {
    if (!(a.stock !== null && a.stock > 0)) continue;
    const z = ziele.get(a.articleId) as ReturnType<typeof zielspanne>;
    const rate = currentRate(history.get(a.articleId)).rate;
    sumRate += rate;
    je.set(z.stufe, (je.get(z.stufe) ?? 0) + 1);
    if (rate > z.max + 1e-9) ueber++;
    else if (rate < z.min - 1e-9) unter++;
    else inn++;
  }
  const n = ueber + inn + unter;
  const lage = {
    artikel: n,
    ueberSpanne: ueber,
    inSpanne: inn,
    unterSpanne: unter,
    schnittSatz: n > 0 ? Math.round((sumRate / n) * 100) / 100 : null,
    jeStufe: (Object.keys(STUFEN) as Stufe[]).map((s) => ({ stufe: s, label: stufenLabel(s, grundgroesse), anzahl: je.get(s) ?? 0 })),
  };

  const bil = bilanz(
    laufende.filter((l) => l.bewertung).map((l) => ({ articleId: l.articleId, tag: l.tag, bewertung: l.bewertung as Bewertung, zurueck: (l.bewertung as Bewertung).entscheidung === "zurück" })),
    heute,
  );

  return {
    heute,
    grundgroesse,
    ab: REGELWERK_AB,
    vorschau: runde.vorschau,
    rundenDatum: runde.rundenDatum,
    charge,
    schonUebernommen,
    bremse: runde.bremse,
    lage,
    vorschlaege: runde.vorschlaege,
    aenderungen: aenderungen(runde).length,
    laufende,
    bilanz: bil,
  };
}

/** Das Regelwerk gilt (erste echte Runde erreicht): ab dann löst es die alte Schritt-Regel auf der Anzeigen-Seite ab. */
export const regelwerkAktiv = (heute: string): boolean => heute >= REGELWERK_AB;

const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = (n: number, d = 2) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${nf(Math.abs(n), d)}`;

/** Kurzfassung für den Morgenbericht: Lage, Stand der Bewertungen, Vorschläge, Bilanz. */
export function regelwerkZusammenfassung(s: RegelwerkStand): string[] {
  const out: string[] = [];
  const zaehl = (a: string) => s.vorschlaege.filter((v) => v.aktion === a && v.neuerSatz !== v.rate).length;
  const teile = [`${zaehl("senken")} senken`, `${zaehl("anheben")} anheben`, `${zaehl("zurück")} zurück`].join(", ");
  out.push(
    s.vorschau
      ? `Regelwerk Traffic gegen Ersparnis: Vorschau der Runde am ${s.rundenDatum.slice(8, 10)}.${s.rundenDatum.slice(5, 7)}.${s.rundenDatum.slice(0, 4)} (${teile}); übernommen wird nur montags ab ${s.ab.slice(8, 10)}.${s.ab.slice(5, 7)}.${s.ab.slice(0, 4)}.`
      : `Runde heute: ${teile}${s.schonUebernommen ? " (schon übernommen)" : ", zur Übernahme bereit"}.`,
  );
  if (s.bremse.aktiv) out.push(`Gesamtbremse aktiv: Anzeigen-Tempo ${s.bremse.tempo === null ? "–" : nf(s.bremse.tempo, 1)} unter 90 % der Basis (${nf(s.bremse.basis, 1)}), keine Senkungen.`);
  const offen = s.laufende.filter((l) => !l.bewertet);
  const zur = s.laufende.filter((l) => l.bewertung?.entscheidung === "zurück" && !l.zurueckGebucht);
  if (s.laufende.length > 0) out.push(`Laufende Änderungen ${s.laufende.length}: ${offen.length} in Bewertung${offen[0] ? ` (nächste ab KW ${Math.min(...offen.map((o) => o.bewertungAbKw))})` : ""}, ${zur.length} zum Zurücknehmen.`);
  if (s.bilanz.bewertet > 0) out.push(`Bilanz seit Start: Netto ${sg(s.bilanz.nettoWoche)} €/Woche (Ersparnis ${nf(s.bilanz.ersparnisWoche, 2)} €, Verlust ${nf(s.bilanz.verlustWoche, 2)} €), aufgelaufen ${sg(s.bilanz.aufgelaufen)} €.`);
  return out;
}

export type RundeErgebnis = { ok: true; batch: string; count: number } | { ok: false; fehler: string; status: number };

/**
 * „Runde übernehmen“: rechnet die Runde neu (nicht vom Browser übernommen) und schreibt alle Änderungen als eine Charge `runde-JJJJ-MM-TT`
 * (nur `AdRate`, nichts bei eBay). Nur an einem Montag ab `REGELWERK_AB`, je Runde einmal; zurücknehmbar über „Letzte Übernahme zurücknehmen“.
 */
export async function uebernehmeRunde(prisma: PrismaClient, now: Date = new Date(), opts: { vorziehen?: boolean } = {}): Promise<RundeErgebnis> {
  const stand = await loadRegelwerk(prisma, now, opts);
  if (stand.vorschau) {
    const d = stand.rundenDatum;
    return { ok: false, status: 409, fehler: `Runden gibt es nur montags ab ${stand.ab.slice(8, 10)}.${stand.ab.slice(5, 7)}.${stand.ab.slice(0, 4)}; die nächste ist am ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}. Bis dahin ist es eine Vorschau.` };
  }
  if (stand.schonUebernommen) return { ok: false, status: 409, fehler: "Die Runde von heute ist schon übernommen. Zurücknehmen geht über „Letzte Übernahme zurücknehmen“." };
  const changes = stand.vorschlaege.filter((v) => (v.aktion === "senken" || v.aktion === "anheben" || v.aktion === "zurück") && v.neuerSatz !== v.rate).map((v) => ({ articleId: v.articleId, newRate: v.neuerSatz, reason: v.grund }));
  if (changes.length === 0) return { ok: false, status: 404, fehler: "Diese Runde hat keine Änderung." };
  const res = await applyProposals(prisma, changes, now, stand.charge);
  return { ok: true, batch: res.batch as string, count: res.count };
}
