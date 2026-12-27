/** Auswertung je Set (Erscheinen, Einstellen, Umsatz pro Tag, erste Wochen, Preisklassen, Einsatz). Reine Rechnung, ohne Datenbank. */
export const TAG_MS = 86_400_000;
export const WOCHEN_FENSTER = [4, 8, 12] as const;
export const PREISKLASSEN_SET = [
  { key: "u5", label: "unter 5 €", von: 0, bis: 5 },
  { key: "5_10", label: "5 bis 10 €", von: 5, bis: 10 },
  { key: "10_20", label: "10 bis 20 €", von: 10, bis: 20 },
  { key: "o20", label: "ab 20 €", von: 20, bis: Infinity },
] as const;

/** Erscheinungsdaten (öffentlich bekannt, Deutschland); von Hand je Set überschreibbar. */
export const ERSCHEINEN: Record<string, string> = {
  ALIN: "2025-05-02", RA04: "2025-04-10", DUAD: "2025-07-04", JUSH: "2025-08-01", MP25: "2025-09-04", DOOD: "2025-09-26",
  BLMM: "2025-08-28", PHRE: "2025-12-19", BPRO: "2026-02-05", MZMU: "2026-02-19", RA05: "2026-04-09", BLZD: "2026-05-07",
  BLGG: "2026-06-04", CORI: "2026-07-02", BETB: "2026-10-08", MAMS: "2026-11-12",
};

/** Annahmen, solange nichts eingetragen ist (Chris 27.12.: meist 4 Displays zu 50 bis 60 €). */
export const ANNAHME_DISPLAYS = 4;
export const ANNAHME_PREIS = 55;
/** Angabe von Chris (27.12., aus der Erinnerung, nicht belegt): MAMS waren 2 Displays für zusammen etwas über 300 €. */
export const ANNAHME_SET: Record<string, { displays: number; preis: number }> = { MAMS: { displays: 2, preis: 155 } };

export interface SetEingabeArtikel {
  id: string;
  set: string;
  name: string;
  stock: number;
  /** Einkaufspreis je Stück laut Billbee (null/0 = keiner; Display-Karten tragen meist keinen, einzeln nachgekaufte schon). */
  ek?: number | null;
  /** Angebotspreis bei eBay, sonst Billbee-Preis; null = unbekannt. */
  preis?: number | null;
  /** Hat ein eBay-Angebot (Preis aus eBay). */
  eingestellt?: boolean;
  /** Einstelldatum (exakt oder aus der Artikelnummer geschätzt), sonst null. */
  startMs: number | null;
}
export interface SetEingabeVerkauf {
  articleId: string;
  soldAt: number;
  qty: number;
  unitPrice: number;
}
export interface SetEinstellung {
  release?: string | null;
  displays?: number | null;
  preis?: number | null;
}
export interface Kosten {
  /** Verkaufsprovision, Anteil vom Brutto (inkl. USt auf die Gebühr). */
  provision: number;
  /** Fixgebühr je Verkauf (inkl. USt). */
  fix: number;
  anzeigen: number;
  porto: number;
  ust: number;
}
export const KOSTEN_STANDARD: Kosten = { provision: 0.11 * 1.19, fix: 0.45 * 1.19, anzeigen: 0.09, porto: 1.1, ust: 0.19 };

export interface Fenster {
  umsatz: number;
  stueck: number;
  /** Sind alle Tage des Fensters schon vorbei? Sonst läuft es noch und ist nicht mit älteren Sets vergleichbar. */
  voll: boolean;
}
export interface SetZeile {
  set: string;
  release: string | null;
  releaseQuelle: "eingetragen" | "bekannt" | "-";
  einstellMs: number | null;
  tageReleaseBisEinstellen: number | null;
  tageOnline: number | null;
  artikel: number;
  verkaufteArtikel: number;
  stueck: number;
  umsatz: number;
  umsatzProTag: number | null;
  fenster: Record<number, Fenster>;
  letzte60: number;
  klassen: Record<string, { stueck: number; umsatz: number }>;
  anteilTop3: number | null;
  restbestand: number;
  artikelMitBestand: number;
  netto: number;
  /** Umsatz brutto von Artikeln mit EK (vermutlich nachgekauft) und ohne EK (vermutlich Display). */
  umsatzMitEk: number;
  umsatzOhneEk: number;
  /** Einkaufskosten der verkauften Stücke von Artikeln mit EK (bei Nachkauf fällig, bei Display-Stücken nicht). */
  ekKostenVerkauft: number;
  /** Netto minus Displayeinsatz: obere Grenze (ohne EK-Abzug) und untere (alle Stücke mit EK als Nachkauf abgezogen). */
  uebrigOben: number | null;
  uebrigUnten: number | null;
  /** Noch nicht eingestellte Ware im Lager: Stück und Wert zum Preis des Artikels (sofern bekannt). */
  zurueckStueck: number;
  zurueckWert: number;
  displays: number | null;
  preis: number | null;
  einsatz: number | null;
  einsatzIstAnnahme: boolean;
  /** Woher der Displaypreis stammt. */
  preisQuelle: "eingetragen" | "Chris (Erinnerung)" | "Cardmarket heute" | "Annahme" | "-";
  /** Umsatz brutto geteilt durch Einsatz. */
  quoteBrutto: number | null;
  nettoQuote: number | null;
  /** Tage seit Einstellen, bis die Netto-Verkäufe den Einsatz decken; null = noch nicht. */
  tageBisBezahlt: number | null;
  /** Bei noch nicht bezahlten Sets: Tage ab Einstellen, die bei bisherigem Netto pro Tag nötig wären (nur Hinweis). */
  tageBisBezahltPrognose: number | null;
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)];
};
const r2 = (n: number) => Math.round(n * 100) / 100;
const tagMs = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();

export function nettoVonVerkauf(brutto: number, qty: number, k: Kosten): number {
  return brutto / (1 + k.ust) - brutto * k.provision - k.fix * qty - brutto * k.anzeigen - k.porto * qty;
}

export function berechneSets(
  artikel: SetEingabeArtikel[],
  verkaeufe: SetEingabeVerkauf[],
  einstellungen: Record<string, SetEinstellung>,
  nowMs: number,
  kosten: Kosten = KOSTEN_STANDARD,
  mindestArtikel = 5,
  cmPreise: Record<string, number> = {},
): SetZeile[] {
  const artMap = new Map(artikel.map((a) => [a.id, a]));
  const proSet = new Map<string, SetEingabeArtikel[]>();
  for (const a of artikel) (proSet.get(a.set) ?? proSet.set(a.set, []).get(a.set)!).push(a);
  const verkProSet = new Map<string, SetEingabeVerkauf[]>();
  for (const v of verkaeufe) {
    const a = artMap.get(v.articleId);
    if (!a) continue;
    (verkProSet.get(a.set) ?? verkProSet.set(a.set, []).get(a.set)!).push(v);
  }
  const zeilen: SetZeile[] = [];
  for (const [set, arts] of proSet) {
    const ein = einstellungen[set] ?? {};
    if (arts.length < mindestArtikel && !ERSCHEINEN[set] && !ein.release) continue;
    const verk = verkProSet.get(set) ?? [];
    const ersterVerkauf = new Map<string, number>();
    for (const v of verk) ersterVerkauf.set(v.articleId, Math.min(ersterVerkauf.get(v.articleId) ?? Infinity, v.soldAt));
    // Einstelldatum je Artikel: bekannt, sonst erster Verkauf (dann ist es nur eine Untergrenze).
    const start = new Map<string, number>();
    for (const a of arts) {
      const s = a.startMs ?? ersterVerkauf.get(a.id) ?? null;
      if (s !== null) start.set(a.id, s);
    }
    const einstellMs = median(arts.filter((a) => a.startMs !== null).map((a) => a.startMs as number)) ?? median([...start.values()]);
    const releaseIso = ein.release || ERSCHEINEN[set] || null;
    const releaseQuelle = ein.release ? "eingetragen" : ERSCHEINEN[set] ? "bekannt" : "-";

    let umsatz = 0, stueck = 0, letzte60 = 0, netto = 0, mitEk = 0, ekKosten = 0;
    const fenster: Record<number, Fenster> = {};
    for (const w of WOCHEN_FENSTER) fenster[w] = { umsatz: 0, stueck: 0, voll: einstellMs !== null && einstellMs + w * 7 * TAG_MS <= nowMs };
    const klassen: Record<string, { stueck: number; umsatz: number }> = {};
    for (const k of PREISKLASSEN_SET) klassen[k.key] = { stueck: 0, umsatz: 0 };
    const proKarte = new Map<string, number>();
    const nettoTage: { ms: number; n: number }[] = [];
    for (const v of verk) {
      const b = v.qty * v.unitPrice;
      umsatz += b;
      stueck += v.qty;
      proKarte.set(v.articleId, (proKarte.get(v.articleId) ?? 0) + b);
      if (v.soldAt >= nowMs - 60 * TAG_MS) letzte60 += b;
      const ek = artMap.get(v.articleId)?.ek ?? 0;
      if (ek > 0) { mitEk += b; ekKosten += ek * v.qty; }
      const n = nettoVonVerkauf(b, v.qty, kosten);
      netto += n;
      nettoTage.push({ ms: v.soldAt, n });
      const kl = PREISKLASSEN_SET.find((k) => v.unitPrice >= k.von && v.unitPrice < k.bis);
      if (kl) { klassen[kl.key].stueck += v.qty; klassen[kl.key].umsatz += b; }
      const s = start.get(v.articleId);
      if (s !== undefined) {
        const wo = (v.soldAt - s) / (7 * TAG_MS);
        for (const w of WOCHEN_FENSTER) if (wo < w) { fenster[w].umsatz += b; fenster[w].stueck += v.qty; }
      }
    }
    const top3 = [...proKarte.values()].sort((a, b) => b - a).slice(0, 3).reduce((x, y) => x + y, 0);
    const tageOnline = einstellMs !== null ? Math.max(1, Math.floor((nowMs - einstellMs) / TAG_MS)) : null;

    const displays = ein.displays ?? (releaseIso ? (ANNAHME_SET[set]?.displays ?? ANNAHME_DISPLAYS) : null);
    const cm = cmPreise[set];
    const preis = ein.preis ?? ANNAHME_SET[set]?.preis ?? (cm !== undefined ? Math.round(cm * 100) / 100 : releaseIso ? ANNAHME_PREIS : null);
    const preisQuelle: SetZeile["preisQuelle"] = preis === null ? "-" : ein.preis != null ? "eingetragen" : ANNAHME_SET[set] ? "Chris (Erinnerung)" : cm !== undefined ? "Cardmarket heute" : "Annahme";
    const einsatzIstAnnahme = ein.displays == null || ein.preis == null;
    const einsatz = displays !== null && preis !== null ? displays * preis : null;
    let tageBisBezahlt: number | null = null;
    let prognose: number | null = null;
    if (einsatz !== null && einstellMs !== null) {
      nettoTage.sort((a, b) => a.ms - b.ms);
      let sum = 0;
      for (const t of nettoTage) {
        sum += t.n;
        if (sum >= einsatz) { tageBisBezahlt = Math.max(0, Math.floor((t.ms - einstellMs) / TAG_MS)); break; }
      }
      if (tageBisBezahlt === null && netto > 0 && tageOnline) prognose = Math.ceil(einsatz / (netto / tageOnline));
    }
    zeilen.push({
      set,
      release: releaseIso,
      releaseQuelle,
      einstellMs,
      tageReleaseBisEinstellen: releaseIso && einstellMs !== null ? Math.round((einstellMs - tagMs(releaseIso)) / TAG_MS) : null,
      tageOnline,
      artikel: arts.length,
      verkaufteArtikel: proKarte.size,
      stueck,
      umsatz: r2(umsatz),
      umsatzProTag: tageOnline ? r2(umsatz / tageOnline) : null,
      fenster: Object.fromEntries(WOCHEN_FENSTER.map((w) => [w, { ...fenster[w], umsatz: r2(fenster[w].umsatz) }])),
      letzte60: r2(letzte60),
      klassen,
      anteilTop3: umsatz > 0 ? top3 / umsatz : null,
      restbestand: arts.reduce((s, a) => s + Math.max(0, a.stock), 0),
      artikelMitBestand: arts.filter((a) => a.stock > 0).length,
      netto: r2(netto),
      umsatzMitEk: r2(mitEk),
      umsatzOhneEk: r2(umsatz - mitEk),
      ekKostenVerkauft: r2(ekKosten),
      uebrigOben: einsatz !== null ? r2(netto - einsatz) : null,
      uebrigUnten: einsatz !== null ? r2(netto - einsatz - ekKosten) : null,
      zurueckStueck: arts.filter((a) => a.stock > 0 && a.eingestellt === false).reduce((x, a) => x + a.stock, 0),
      zurueckWert: r2(arts.filter((a) => a.stock > 0 && a.eingestellt === false).reduce((x, a) => x + a.stock * (a.preis ?? 0), 0)),
      displays,
      preis,
      einsatz,
      einsatzIstAnnahme,
      preisQuelle,
      quoteBrutto: einsatz ? umsatz / einsatz : null,
      nettoQuote: einsatz ? netto / einsatz : null,
      tageBisBezahlt,
      tageBisBezahltPrognose: prognose,
    });
  }
  return zeilen.sort((a, b) => (b.release ? tagMs(b.release) : b.einstellMs ?? 0) - (a.release ? tagMs(a.release) : a.einstellMs ?? 0));
}
