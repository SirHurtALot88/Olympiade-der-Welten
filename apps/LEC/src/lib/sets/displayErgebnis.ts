/**
 * Ergebnis je Display-Kauf (Chris 28.12.2026): Was haben die Karten aus einem gekauften Display netto eingebracht, ab wann war es bezahlt,
 * was liegt noch im Bestand. Reine Rechnung, ohne Datenbank. Baut auf der Set-Auswertung auf (gleiche Kosten, gleiche Netto-Formel).
 *
 * Welche Karten zählen (Display-Ware, 19 %):
 * - Artikel des Sets, in LEC angelegt am oder nach dem Kauftag des ersten Displays dieses Sets, und ohne EK (ein EK heißt privat gekauft, § 25a);
 * - Karten aus Chris' alter privater Sammlung gehören zu keinem Display: was vor dem Kauf schon in LEC lag, bleibt draußen, ebenso alles mit
 *   Vermerk „privat“ (auch der Vermerk „aus privater Sammlung“ am Einstell-Entwurf der Karte). Von Hand je Artikel umstellbar („gehört zum Display“ / „aus privater Sammlung“), z. B. beim zweiten Kauf desselben Sets.
 * - Verkäufe zählen erst ab dem Kauftag. Nichts wird geschätzt: fehlt ein Kauf, steht das Set unter „Einkauf fehlt“.
 */
import { nettoVonVerkauf, TAG_MS, type Kosten } from "./setAuswertung";

export interface DisplayKauf {
  id: string;
  /** Set-Kürzel wie im Artikelcode, z. B. „GLVI“. */
  set: string;
  /** Kauftag JJJJ-MM-TT (Berliner Tag). */
  datum: string;
  anzahl: number;
  /** Gesamtpreis der Rechnung in EUR, brutto. */
  preisGesamt: number;
  /** Rechnung mit ausgewiesener USt: Vorsteuer ist abziehbar, Einsatz = Preis ÷ 1,19. Sonst zählt der volle Preis. */
  ustRechnung: boolean;
  /** Storniert (nie gelöscht, Chris 14.12.): zählt nirgends mit. */
  storniert?: boolean;
  notiz?: string;
}

export type Zuordnung = "display" | "privat";

export interface DisplayArtikel {
  id: string;
  set: string;
  name: string;
  /** Wann der Artikel in LEC angelegt wurde. */
  angelegtMs: number;
  ek: number | null;
  /** Einstell-Entwurf trägt den Vermerk „aus privater Sammlung“ (fest über eBay-Nummer oder Verknüpfung, sonst nur über den Kartencode). */
  privatVermerk?: "fest" | "code";
  stock: number;
  /** Angebotspreis (brutto) für den Wert des Bestands; null = unbekannt. */
  preis: number | null;
}
export interface DisplayVerkauf {
  articleId: string;
  soldAt: number;
  qty: number;
  unitPrice: number;
}

export interface KaufZeile {
  kauf: DisplayKauf;
  /** Einsatz in EUR, netto, wenn USt-Rechnung, sonst brutto. */
  einsatz: number;
  /** Netto-Rückfluss, der diesem Kauf zugeordnet ist (älteste Käufe zuerst gedeckt). */
  rueckfluss: number;
  uebrig: number;
  quote: number | null;
  bezahltAm: string | null;
  tageBisBezahlt: number | null;
}
export interface SetErgebnis {
  set: string;
  kaeufe: KaufZeile[];
  displays: number;
  einsatz: number;
  umsatzBrutto: number;
  stueck: number;
  netto: number;
  uebrig: number;
  bestandStueck: number;
  /** Bestand zum Angebotspreis, brutto (Artikel ohne Preis zählen nicht mit). */
  bestandWertBrutto: number;
  bestandOhnePreis: number;
  zaehlendeArtikel: number;
  /** Artikel des Sets mit Verkäufen, die nicht zählen (Altbestand, EK, Vermerk privat). */
  draussen: { id: string; name: string; grund: string; umsatz: number; zuordnung: Zuordnung | null }[];
  draussenUmsatz: number;
}
export interface DisplayErgebnis {
  sets: SetErgebnis[];
  /** Sets mit Verkäufen von Karten ohne EK seit dem 01.01.2027, für die kein Display-Kauf erfasst ist. */
  einkaufFehlt: { set: string; umsatz: number; stueck: number }[];
}

export const berlinStartMs = (iso: string) => new Date(`${iso}T00:00:00+01:00`).getTime();
const r2 = (n: number) => Math.round(n * 100) / 100;
const AB_2027 = Date.UTC(2026, 11, 31, 23);

export const einsatzVon = (k: Pick<DisplayKauf, "preisGesamt" | "ustRechnung">) => r2(k.ustRechnung ? k.preisGesamt / 1.19 : k.preisGesamt);

export function berechneDisplayErgebnis(
  kaeufeAlle: DisplayKauf[],
  artikel: DisplayArtikel[],
  verkaeufe: DisplayVerkauf[],
  zuordnung: Record<string, Zuordnung>,
  kosten: Kosten,
): DisplayErgebnis {
  const kaeufe = kaeufeAlle.filter((k) => !k.storniert && k.anzahl > 0);
  const artMap = new Map(artikel.map((a) => [a.id, a]));
  const sets = [...new Set(kaeufe.map((k) => k.set))];
  const verkProArt = new Map<string, DisplayVerkauf[]>();
  for (const v of verkaeufe) (verkProArt.get(v.articleId) ?? verkProArt.set(v.articleId, []).get(v.articleId)!).push(v);

  const ergebnis: SetErgebnis[] = sets.map((set) => {
    const ks = kaeufe.filter((k) => k.set === set).sort((a, b) => a.datum.localeCompare(b.datum));
    const ersterMs = berlinStartMs(ks[0].datum);
    const arts = artikel.filter((a) => a.set === set);
    const draussen: SetErgebnis["draussen"] = [];
    const zaehlend: DisplayArtikel[] = [];
    for (const a of arts) {
      const z = zuordnung[a.id] ?? null;
      let grund: string | null = null;
      if (z === "privat") grund = "von Hand: aus privater Sammlung";
      else if (z !== "display") {
        if (a.privatVermerk) grund = a.privatVermerk === "fest" ? "Einstell-Entwurf: aus privater Sammlung" : "gleicher Kartencode wie ein Entwurf „aus privater Sammlung“ (bitte prüfen)";
        else if (a.ek != null && a.ek > 0) grund = "mit EK (privat gekauft, § 25a)";
        else if (a.angelegtMs < ersterMs) grund = "schon vor dem Display-Kauf in LEC (alte Sammlung)";
      }
      if (grund === null) { zaehlend.push(a); continue; }
      const umsatz = (verkProArt.get(a.id) ?? []).filter((v) => v.soldAt >= ersterMs).reduce((s, v) => s + v.qty * v.unitPrice, 0);
      if (umsatz > 0) draussen.push({ id: a.id, name: a.name, grund, umsatz: r2(umsatz), zuordnung: z });
    }
    draussen.sort((a, b) => b.umsatz - a.umsatz);

    // Netto-Verkäufe der zählenden Karten, nach Zeit; die ältesten Käufe werden zuerst gedeckt.
    const strom: { ms: number; brutto: number; qty: number; netto: number }[] = [];
    for (const a of zaehlend) {
      for (const v of verkProArt.get(a.id) ?? []) {
        if (v.soldAt < ersterMs) continue;
        const b = v.qty * v.unitPrice;
        strom.push({ ms: v.soldAt, brutto: b, qty: v.qty, netto: nettoVonVerkauf(b, v.qty, kosten) });
      }
    }
    strom.sort((a, b) => a.ms - b.ms);
    const zeilen = ks.map((kauf) => ({ kauf, einsatz: einsatzVon(kauf), rueckfluss: 0, bezahltMs: null as number | null, startMs: berlinStartMs(kauf.datum) }));
    for (const s of strom) {
      const frei = zeilen.filter((z) => z.startMs <= s.ms);
      const ziel = frei.find((z) => z.rueckfluss < z.einsatz) ?? frei[frei.length - 1];
      ziel.rueckfluss += s.netto;
      if (ziel.bezahltMs === null && ziel.rueckfluss >= ziel.einsatz) ziel.bezahltMs = s.ms;
    }
    const kaufZeilen: KaufZeile[] = zeilen.map((z) => ({
      kauf: z.kauf,
      einsatz: z.einsatz,
      rueckfluss: r2(z.rueckfluss),
      uebrig: r2(z.rueckfluss - z.einsatz),
      quote: z.einsatz > 0 ? z.rueckfluss / z.einsatz : null,
      bezahltAm: z.bezahltMs === null ? null : new Date(z.bezahltMs).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }),
      tageBisBezahlt: z.bezahltMs === null ? null : Math.max(0, Math.floor((z.bezahltMs - z.startMs) / TAG_MS)),
    }));
    const einsatz = kaufZeilen.reduce((s, z) => s + z.einsatz, 0);
    const netto = strom.reduce((s, x) => s + x.netto, 0);
    const mitPreis = zaehlend.filter((a) => a.stock > 0 && a.preis != null);
    return {
      set,
      kaeufe: kaufZeilen,
      displays: ks.reduce((s, k) => s + k.anzahl, 0),
      einsatz: r2(einsatz),
      umsatzBrutto: r2(strom.reduce((s, x) => s + x.brutto, 0)),
      stueck: strom.reduce((s, x) => s + x.qty, 0),
      netto: r2(netto),
      uebrig: r2(netto - einsatz),
      bestandStueck: zaehlend.reduce((s, a) => s + Math.max(0, a.stock), 0),
      bestandWertBrutto: r2(mitPreis.reduce((s, a) => s + a.stock * (a.preis as number), 0)),
      bestandOhnePreis: zaehlend.filter((a) => a.stock > 0 && a.preis == null).reduce((s, a) => s + a.stock, 0),
      zaehlendeArtikel: zaehlend.length,
      draussen,
      draussenUmsatz: r2(draussen.reduce((s, d) => s + d.umsatz, 0)),
    };
  });

  // Einkauf fehlt: Sets ohne erfassten Kauf, deren EK-lose Karten seit 2027 verkauft wurden (nur Hinweis, keine Schätzung).
  const mitKauf = new Set(sets);
  const fehlt = new Map<string, { umsatz: number; stueck: number }>();
  for (const v of verkaeufe) {
    const a = artMap.get(v.articleId);
    if (!a || mitKauf.has(a.set) || v.soldAt < AB_2027) continue;
    if (zuordnung[a.id] === "privat" || (a.ek != null && a.ek > 0)) continue;
    const e = fehlt.get(a.set) ?? fehlt.set(a.set, { umsatz: 0, stueck: 0 }).get(a.set)!;
    e.umsatz += v.qty * v.unitPrice;
    e.stueck += v.qty;
  }
  return {
    sets: ergebnis.sort((a, b) => b.kaeufe[b.kaeufe.length - 1].kauf.datum.localeCompare(a.kaeufe[a.kaeufe.length - 1].kauf.datum)),
    einkaufFehlt: [...fehlt].map(([set, e]) => ({ set, umsatz: r2(e.umsatz), stueck: e.stueck })).sort((a, b) => b.umsatz - a.umsatz),
  };
}
