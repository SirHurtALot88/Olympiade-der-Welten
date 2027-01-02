import { dayKey } from "../orders/days";
import type { AufzeichnungZeile } from "./aufzeichnung25a";

/**
 * Sammelbeleg je eBay-Auszahlung für Lexoffice (Chris 02.01.2027): Billbee überträgt Rechnungen mit Differenzbesteuerung nicht nach Lexoffice
 * („lexoffice keine Differenzbesteuerung unterstützt“). Darum erzeugt LEC je Auszahlung EINEN Beleg über alle reinen § 25a-Bestellungen:
 * je Rechnung Nummer, Datum, Verkaufspreis, Einkaufspreis, Marge, unten zwei Summen zum Abtippen (Marge brutto mit 19 %, EK-Anteil mit 0 %).
 * Chris lädt ihn in Lexoffice als eine Einnahme hoch und ordnet sie der Auszahlung zu. 19-%-Rechnungen laufen weiter über Billbee und stehen
 * nur als Hinweis dabei.
 *
 * Grundsatz: Was nicht sicher auf den Beleg gehört oder nicht zur LEC-Steuerrechnung passt, steht sichtbar im Beleg (Warnungen), nie still gerechnet.
 * Reine Rechnung ohne Datenbank und ohne eBay-Zugriff; Laden in ./sammelbelegLoad.ts. Die Aufzeichnung nach § 25a Abs. 6 UStG (Verkaufs-/Einkaufspreise, Bemessungsgrundlagen je Verkauf) liegt in LEC (CSV auf /steuer), der Beleg fasst je Auszahlung zusammen und nennt jede Einzelrechnung mit Nummer.
 */

/** Ab diesem Tag gelten die neuen Regeln; Rechnungen davor sind ohne USt und gehören nicht auf den Beleg. */
export const BELEG_AB = "2027-01-01";

const r2 = (n: number) => Math.round(n * 100) / 100;
const CENT = 0.015;

export interface SbAuszahlung {
  payoutId: string;
  /** Auszahlungsdatum (ISO), null = unbekannt. */
  datum: string | null;
  /** Betrag laut eBay; null = nicht bekannt (dann gilt die Summe der Buchungen). */
  betrag: number | null;
  /** "ebay" = aus der Auszahlungsliste, "berechnet" = aus den Buchungen abgeleitet. */
  quelle: "ebay" | "berechnet";
}

export interface SbTransaktion {
  orderId: string | null;
  typ: string | null;
  datum: string | null;
  /** Vorzeichenrichtig; bei SALE nach Abzug der Gebühr (eBay-Befund 27.12.2026: brutto = betrag + gebuehr). */
  betrag: number;
  gebuehr: number;
}

export interface SbBestellung {
  ref: string;
  invoiceNo: string | null;
  /** Rechnungsdatum JJJJ-MM-TT (Berliner Tag), null = keines. */
  invoiceDate: string | null;
  /** Steuertag JJJJ-MM-TT (Lieferdatum, sonst Bestelldatum). */
  steuerTag: string;
  /** In LEC ausgeschlossen (storniert). */
  excluded: boolean;
  /** Erstattung laut LEC (Tabelle Erstattung): zurückgezahlter Betrag. */
  erstattung: { brutto: number; storniert: boolean } | null;
  /** Zeilen der § 25a-Aufzeichnung; null = Bestellung noch keinen Töpfen zugeteilt. */
  zeilen: AufzeichnungZeile[] | null;
}

export interface BelegZeile {
  ref: string;
  rechnungsNr: string | null;
  rechnungsDatum: string | null;
  /** Verkaufspreis brutto laut LEC (inkl. Versand). */
  vk: number;
  ek: number;
  /** VK − EK, kann negativ sein. */
  marge: number;
  ekFehlt: boolean;
  /** eBay-Brutto minus LEC-Verkaufspreis; null = eBay-Betrag unbekannt. */
  abweichungEbay: number | null;
  /** eBay-Verkaufsgebühr dieser Bestellung. */
  gebuehr: number;
  /** Alle Buchungen der Bestellung in dieser Auszahlung (Verkauf nach Gebühr, Versandetikett, Erstattung …). */
  netto: number;
}

export type HinweisArt = "regel19" | "vorjahr" | "gemischt" | "nichtInLec" | "nichtZugeteilt" | "storniert" | "erstattet";

export interface HinweisZeile {
  art: HinweisArt;
  ref: string;
  rechnungsNr: string | null;
  rechnungsDatum: string | null;
  /** eBay-Brutto der Bestellung in dieser Auszahlung (Verkauf vor Gebühr). */
  brutto: number | null;
  gebuehr: number | null;
  /** Versandetikett (negativ), falls bei eBay gekauft. */
  etikett: number | null;
  /** Alle Buchungen der Bestellung in dieser Auszahlung (bei Privatverkäufen der Betrag der Privateinlage). */
  netto: number | null;
  text: string;
}

export type KategorieArt = "beleg25a" | HinweisArt;
const KATEGORIE_LABEL: Record<KategorieArt, string> = {
  beleg25a: "§ 25a, auf dem Sammelbeleg",
  regel19: "19 %, einzelne Rechnung über Billbee",
  vorjahr: "Rechnung aus 2026 (ohne USt)",
  gemischt: "gemischt (§ 25a und 19 %), nicht auf dem Beleg",
  nichtInLec: "Privatverkauf (nicht in LEC)",
  nichtZugeteilt: "noch nicht zugeteilt",
  storniert: "storniert",
  erstattet: "nur Erstattung in dieser Auszahlung",
};

export interface Sammelbeleg {
  auszahlung: SbAuszahlung;
  zeilen: BelegZeile[];
  summen: {
    vk: number;
    ek: number;
    /** Summe der Margen (Gesamtdifferenz der Bestellungen auf dem Beleg), kann negativ sein. */
    margeGesamt: number;
    /** Zum Abtippen: Marge brutto mit 19 % (nie negativ, § 25a Abs. 4 UStG). */
    margeBrutto19: number;
    /** Zum Abtippen: EK-Anteil mit 0 % (= Verkaufspreis − Marge 19 %, damit beide Positionen den Belegbetrag ergeben). */
    ekAnteil0: number;
    /** USt in der Marge (19/119), nur zur Kontrolle. */
    ustInMarge: number;
    /** Bemessungsgrundlage netto der Marge (Marge brutto durch 1,19). */
    bemessungNetto: number;
  };
  hinweise: HinweisZeile[];
  /** Privatverkäufe (nicht in LEC): Summe für die Privateinlage. */
  privat: { anzahl: number; brutto: number; gebuehr: number; etikett: number; netto: number };
  abgleich: {
    /** Summe aller Buchungen der Auszahlung (Verkäufe nach Gebühr, Erstattungen, Gebühren …). */
    buchungenSumme: number;
    verkaeufeBrutto: number;
    gebuehrenVerkauf: number;
    erstattungen: number;
    sonstige: { typ: string; anzahl: number; betrag: number }[];
    /** Auszahlungsbetrag − Summe der Buchungen; null = Betrag aus den Buchungen abgeleitet. */
    rest: number | null;
    /** Verkäufe brutto nach Art der Bestellung; die Summe ist `verkaeufeBrutto` (Chris 02.01.2027: muss auf den Cent aufgehen). */
    aufgliederung: { art: KategorieArt; label: string; anzahl: number; brutto: number }[];
    /** verkaeufeBrutto minus Summe der Aufgliederung; ungleich 0 nur bei Verkäufen ohne Bestellnummer. */
    aufgliederungRest: number;
  };
  warnungen: string[];
}

const ekText = (n: number) => `${n} ${n === 1 ? "Position" : "Positionen"}`;

/** Baut den Sammelbeleg einer Auszahlung aus den eBay-Buchungen und den LEC-Bestellungen. */
export function baueSammelbeleg(auszahlung: SbAuszahlung, transaktionen: readonly SbTransaktion[], bestellungen: ReadonlyMap<string, SbBestellung>): Sammelbeleg {
  const warnungen: string[] = [];
  // Je eBay-Bestellung: Verkauf brutto (SALE + Gebühr), Erstattungen.
  const je = new Map<string, { brutto: number; refund: number }>();
  const sonst = new Map<string, { anzahl: number; betrag: number }>();
  let summe = 0;
  let verkaeufeBrutto = 0;
  let gebuehrenVerkauf = 0;
  let erstattungen = 0;
  const detail = new Map<string, { netto: number; gebuehr: number; etikett: number }>();
  for (const t of transaktionen) {
    summe += t.betrag;
    if (t.orderId) {
      const d = detail.get(t.orderId) ?? { netto: 0, gebuehr: 0, etikett: 0 };
      d.netto += t.betrag;
      if (t.typ === "SALE") d.gebuehr += t.gebuehr;
      if (t.typ === "SHIPPING_LABEL") d.etikett += t.betrag;
      detail.set(t.orderId, d);
    }
    const typ = t.typ ?? "unbekannt";
    if (typ === "SALE" && t.orderId) {
      const e = je.get(t.orderId) ?? { brutto: 0, refund: 0 };
      e.brutto += t.betrag + t.gebuehr;
      je.set(t.orderId, e);
      verkaeufeBrutto += t.betrag + t.gebuehr;
      gebuehrenVerkauf += t.gebuehr;
    } else if (typ === "REFUND") {
      erstattungen += t.betrag;
      if (t.orderId) {
        const e = je.get(t.orderId) ?? { brutto: 0, refund: 0 };
        e.refund += -t.betrag;
        je.set(t.orderId, e);
      }
    } else {
      const s = sonst.get(typ) ?? { anzahl: 0, betrag: 0 };
      s.anzahl += 1;
      s.betrag += t.betrag;
      sonst.set(typ, s);
    }
  }

  const kat = new Map<KategorieArt, { anzahl: number; brutto: number }>();
  const zaehle = (art: KategorieArt, brutto: number) => {
    const k = kat.get(art) ?? { anzahl: 0, brutto: 0 };
    k.anzahl += 1;
    k.brutto += brutto;
    kat.set(art, k);
  };
  const zeilen: BelegZeile[] = [];
  const hinweise: HinweisZeile[] = [];
  const hinweis = (art: HinweisArt, ref: string, b: SbBestellung | undefined, brutto: number | null, text: string) => {
    const d = detail.get(ref);
    hinweise.push({ art, ref, rechnungsNr: b?.invoiceNo ?? null, rechnungsDatum: b?.invoiceDate ?? null, brutto: brutto == null ? null : r2(brutto), gebuehr: d ? r2(d.gebuehr) : null, etikett: d && d.etikett !== 0 ? r2(d.etikett) : null, netto: d ? r2(d.netto) : null, text });
  };

  for (const ref of [...je.keys()].sort()) {
    const e = je.get(ref)!;
    const b = bestellungen.get(ref);
    const brutto = e.brutto > 0 ? e.brutto : null;
    if (!b) {
      hinweis("nichtInLec", ref, b, brutto, "Privatverkauf (nicht in LEC, keine Billbee-Rechnung): nicht auf dem Beleg, Netto als Privateinlage buchen.");
      zaehle("nichtInLec", e.brutto);
      continue;
    }
    if (e.brutto === 0 && e.refund > 0) {
      // Nur eine Erstattung in dieser Auszahlung, der Verkauf lief früher: kein Belegposten.
      hinweis("erstattet", ref, b, null, `Erstattung ${r2(e.refund).toFixed(2).replace(".", ",")} € in dieser Auszahlung, Verkauf in früherer Auszahlung: Beleg dieser Auszahlung prüfen.`);
      continue;
    }
    const jahr26 = b.invoiceDate ? b.invoiceDate < BELEG_AB : b.steuerTag < BELEG_AB;
    if (jahr26) {
      hinweis("vorjahr", ref, b, brutto, "Rechnung aus 2026 (ohne USt): nicht auf dem Beleg, bei der Auszahlung mit zuordnen.");
      zaehle("vorjahr", e.brutto);
      continue;
    }
    if (b.excluded || b.erstattung?.storniert) {
      hinweis("storniert", ref, b, brutto, "In LEC storniert bzw. vor Versand erstattet: nicht auf dem Beleg.");
      zaehle("storniert", e.brutto);
      continue;
    }
    if (!b.zeilen || b.zeilen.length === 0) {
      hinweis("nichtZugeteilt", ref, b, brutto, "Noch nicht den Töpfen zugeteilt: nicht auf dem Beleg, erst zuteilen lassen (Steuer-Takt alle 5 Minuten).");
      zaehle("nichtZugeteilt", e.brutto);
      continue;
    }
    const diff = b.zeilen.filter((z) => z.besteuerung === "differenz");
    if (diff.length === 0) {
      hinweis("regel19", ref, b, brutto, "19 %: läuft über Billbee nach Lexoffice.");
      zaehle("regel19", e.brutto);
      continue;
    }
    if (diff.length < b.zeilen.length) {
      const vk = diff.reduce((s, z) => s + z.vk, 0);
      const ek = diff.reduce((s, z) => s + z.ek, 0);
      hinweis("gemischt", ref, b, brutto, `Gemischte Bestellung: § 25a-Anteil VK ${r2(vk).toFixed(2).replace(".", ",")} €, EK ${r2(ek).toFixed(2).replace(".", ",")} €. Nicht auf dem Beleg, weil Billbee sie mit Steuerart normal überträgt; bitte prüfen, ob sie dort mit 19 % auf alles oder je Position ankommt.`);
      zaehle("gemischt", e.brutto);
      continue;
    }
    const vk = r2(b.zeilen.reduce((s, z) => s + z.vk, 0));
    const ek = r2(b.zeilen.reduce((s, z) => s + z.ek, 0));
    const ekFehlt = b.zeilen.some((z) => z.hinweis.includes("EK fehlt"));
    zaehle("beleg25a", e.brutto);
    const abweichung = brutto == null ? null : r2(brutto - vk);
    zeilen.push({ ref, rechnungsNr: b.invoiceNo, rechnungsDatum: b.invoiceDate, vk, ek, marge: r2(vk - ek), ekFehlt, abweichungEbay: abweichung, gebuehr: r2(detail.get(ref)?.gebuehr ?? 0), netto: r2(detail.get(ref)?.netto ?? 0) });
    if (e.refund > 0 || b.erstattung) hinweis("erstattet", ref, b, brutto, "Auf dem Beleg, hat aber eine (Teil-)Erstattung: Beleg-Betrag dieser Rechnung prüfen.");
  }

  const vk = r2(zeilen.reduce((s, z) => s + z.vk, 0));
  const ek = r2(zeilen.reduce((s, z) => s + z.ek, 0));
  const margeGesamt = r2(vk - ek);
  const margeBrutto19 = Math.max(0, margeGesamt);
  const ekAnteil0 = r2(vk - margeBrutto19);

  if (zeilen.some((z) => z.ekFehlt)) warnungen.push(`EK fehlt bei ${ekText(zeilen.filter((z) => z.ekFehlt).length)} auf dem Beleg (als 0 gerechnet, Marge dort zu hoch, eher zu viel Steuer). EK im Artikel nachtragen, dann Beleg neu erzeugen.`);
  if (zeilen.some((z) => z.marge < 0)) warnungen.push(`${zeilen.filter((z) => z.marge < 0).length} Rechnung(en) mit negativer Marge (Verkauf unter Einkauf). Die Gesamtdifferenz der Auszahlung verrechnet sie, die LEC-Steuerrechnung tut dasselbe über das ganze Quartal.`);
  if (margeGesamt < 0) warnungen.push("Gesamtdifferenz dieser Auszahlung ist negativ: Marge mit 19 % wird 0, der Rest zählt als EK-Anteil; die Verlustverrechnung läuft in der LEC-Steuerrechnung über den Zeitraum.");
  const abw = zeilen.filter((z) => z.abweichungEbay != null && Math.abs(z.abweichungEbay) > CENT);
  if (abw.length > 0) warnungen.push(`${abw.length} Rechnung(en) mit anderem Betrag bei eBay als in LEC (Spalte „eBay − LEC“): Betrag nicht abtippen, ohne die Ursache zu klären.`);
  const fehltBeiEbay = zeilen.filter((z) => z.abweichungEbay == null).length;
  if (fehltBeiEbay > 0) warnungen.push(`${fehltBeiEbay} Rechnung(en) ohne Verkaufsbuchung bei eBay in dieser Auszahlung.`);
  const ohneNr = zeilen.filter((z) => !z.rechnungsNr).length;
  if (ohneNr > 0) warnungen.push(`${ohneNr} Rechnung(en) ohne Rechnungsnummer in LEC (Billbee noch nicht abgefragt oder Rechnung fehlt).`);
  for (const [art, t] of [
    ["gemischt", "gemischte Bestellung(en) nicht auf dem Beleg, nur als Hinweis"],
    ["nichtZugeteilt", "Bestellung(en) noch nicht den Töpfen zugeteilt"],
    ["nichtInLec", "eBay-Bestellung(en) nicht in LEC gefunden"],
  ] as const) {
    const n = hinweise.filter((h) => h.art === art).length;
    if (n > 0) warnungen.push(`${n} ${t}.`);
  }
  const rest = auszahlung.quelle === "ebay" && auszahlung.betrag != null ? r2(auszahlung.betrag - summe) : null;
  if (rest != null && Math.abs(rest) > CENT) warnungen.push(`Auszahlungsbetrag und Summe der Buchungen weichen um ${rest.toFixed(2).replace(".", ",")} € ab: die Auszahlung enthält Buchungen, die hier nicht vollständig geladen wurden.`);

  const aufRest = r2(verkaeufeBrutto - [...kat.values()].reduce((a, k) => a + k.brutto, 0));
  if (Math.abs(aufRest) > CENT) warnungen.push(`Verkäufe ohne Bestellnummer über ${aufRest.toFixed(2).replace(".", ",")} € lassen sich keiner Bestellung zuordnen.`);
  return {
    auszahlung,
    zeilen,
    summen: { vk, ek, margeGesamt, margeBrutto19, ekAnteil0, ustInMarge: r2((margeBrutto19 * 19) / 119), bemessungNetto: r2(margeBrutto19 / 1.19) },
    hinweise,
    privat: (() => {
      const p = hinweise.filter((h) => h.art === "nichtInLec");
      const sum = (f: (h: HinweisZeile) => number | null) => r2(p.reduce((a, h) => a + (f(h) ?? 0), 0));
      return { anzahl: p.length, brutto: sum((h) => h.brutto), gebuehr: sum((h) => h.gebuehr), etikett: sum((h) => h.etikett), netto: sum((h) => h.netto) };
    })(),
    abgleich: {
      buchungenSumme: r2(summe),
      verkaeufeBrutto: r2(verkaeufeBrutto),
      gebuehrenVerkauf: r2(gebuehrenVerkauf),
      erstattungen: r2(erstattungen),
      sonstige: [...sonst.entries()].map(([typ, s]) => ({ typ, anzahl: s.anzahl, betrag: r2(s.betrag) })).sort((a, b) => a.typ.localeCompare(b.typ)),
      rest,
      aufgliederung: [...kat.entries()].filter(([art]) => art !== "erstattet").map(([art, k]) => ({ art, label: KATEGORIE_LABEL[art], anzahl: k.anzahl, brutto: r2(k.brutto) })),
      aufgliederungRest: aufRest,
    },
    warnungen,
  };
}

/** Leitet Auszahlungen aus den Buchungen ab, falls die Auszahlungsliste nicht lesbar ist. */
export function auszahlungenAusBuchungen(liste: readonly { payoutId?: string | null; datum: string | null; betrag: number }[]): SbAuszahlung[] {
  const je = new Map<string, { datum: string | null; betrag: number }>();
  for (const t of liste) {
    if (!t.payoutId) continue;
    const e = je.get(t.payoutId) ?? { datum: null, betrag: 0 };
    e.betrag += t.betrag;
    if (t.datum && (!e.datum || t.datum > e.datum)) e.datum = t.datum;
    je.set(t.payoutId, e);
  }
  return [...je.entries()].map(([payoutId, e]) => ({ payoutId, datum: e.datum, betrag: r2(e.betrag), quelle: "berechnet" as const })).sort((a, b) => (b.datum ?? "").localeCompare(a.datum ?? ""));
}

/** Berliner Tag (JJJJ-MM-TT) eines ISO-Zeitpunkts, leer bei null. */
export const berlinerTag = (iso: string | null | undefined): string | null => (iso ? dayKey(iso) : null);

export interface Monatsbeleg {
  /** JJJJ-MM, Monat des Auszahlungsdatums (Berliner Tag). */
  monat: string;
  /** Erst fertig, wenn der Monat vorbei ist (später eingehende Auszahlungen kämen dazu). */
  fertig: boolean;
  belege: Sammelbeleg[];
  summen: Sammelbeleg["summen"];
  /** Summe der Auszahlungsbeträge des Monats (null-Beträge zählen 0). */
  auszahlungenSumme: number;
  /** Verkäufe des Monats, die noch auf ihre Auszahlung warten (kommen auf den Beleg des Monats, in dem sie ausgezahlt werden). */
  wartet: { anzahl: number; brutto: number };
  warnungen: string[];
}

/** Ein Beleg je Monat (Chris 02.01.2027): alle Auszahlungen des Monats, Summen zum Abtippen über alle; Marge nie negativ (§ 25a Abs. 4 UStG). */
export function fasseMonatZusammen(monat: string, belege: readonly Sammelbeleg[], wartet: { anzahl: number; brutto: number }, heute: string): Monatsbeleg {
  const sortiert = [...belege].sort((a, b) => (a.auszahlung.datum ?? "").localeCompare(b.auszahlung.datum ?? ""));
  const vk = r2(sortiert.reduce((s, b) => s + b.summen.vk, 0));
  const ek = r2(sortiert.reduce((s, b) => s + b.summen.ek, 0));
  const margeGesamt = r2(vk - ek);
  const margeBrutto19 = Math.max(0, margeGesamt);
  const [j, m] = monat.split("-").map(Number);
  const naechster = m === 12 ? `${j + 1}-01-01` : `${j}-${String(m + 1).padStart(2, "0")}-01`;
  const fertig = heute >= naechster;
  const warnungen: string[] = [];
  if (!fertig) warnungen.push("Der Monat ist noch nicht vorbei: Entwurf, weitere Auszahlungen können noch dazukommen.");
  if (sortiert.length === 0) warnungen.push("Keine Auszahlung in diesem Monat.");
  for (const b of sortiert) for (const w of b.warnungen) warnungen.push(`Auszahlung ${b.auszahlung.datum ? berlinerTag(b.auszahlung.datum) : b.auszahlung.payoutId}: ${w}`);
  if (wartet.anzahl > 0) warnungen.push(`${wartet.anzahl} Verkäufe (${wartet.brutto.toFixed(2).replace(".", ",")} € brutto) warten noch auf ihre Auszahlung und kommen auf den Beleg des Monats, in dem sie ausgezahlt werden.`);
  return {
    monat,
    fertig,
    belege: sortiert,
    summen: { vk, ek, margeGesamt, margeBrutto19, ekAnteil0: r2(vk - margeBrutto19), ustInMarge: r2((margeBrutto19 * 19) / 119), bemessungNetto: r2(margeBrutto19 / 1.19) },
    auszahlungenSumme: r2(sortiert.reduce((s, b) => s + (b.auszahlung.betrag ?? 0), 0)),
    wartet,
    warnungen,
  };
}

// ---------- Auszahlung → Buchungen zuordnen ----------

export interface ZuordnungsBuchung extends SbTransaktion {
  payoutId?: string | null;
}

export interface Zuordnung {
  /** Buchungen je Auszahlungs-ID. */
  je: Map<string, ZuordnungsBuchung[]>;
  /** true = die Buchungen ergeben genau den Auszahlungsbetrag; false = nur nach Zeit abgegrenzt (Rest in der Übersicht beachten). */
  exakt: Map<string, boolean>;
  /** Buchungen nach der letzten Auszahlung: warten noch auf ihre Auszahlung. */
  offen: ZuordnungsBuchung[];
}

const cent = (n: number) => Math.round(n * 100);

/**
 * eBay liefert die Auszahlungs-ID NICHT an den Buchungen (Live-Befund 02.01.2027: Feld fehlt, Filter payoutId leer). Eine Auszahlung zieht aber
 * nacheinander alles ab, was bis dahin gebucht war. Darum: Buchungen (ohne die Abbuchungen selbst) nach Zeit ordnen und je Auszahlung, in der
 * Reihenfolge der Auszahlungen, den Abschnitt nehmen, dessen Summe auf den Cent dem Auszahlungsbetrag entspricht und der nicht nach der Auszahlung endet.
 * Der Startpunkt vor der ersten Auszahlung ist unbekannt (Guthaben aus dem Vormonat): probiert werden die ersten Startpunkte, gewählt wird der,
 * bei dem die meisten Auszahlungen auf den Cent aufgehen. Was nicht aufgeht, wird nur nach Zeit abgegrenzt und ist als „nicht exakt“ markiert.
 */
export function ordneAuszahlungenZu(auszahlungen: readonly SbAuszahlung[], buchungen: readonly ZuordnungsBuchung[]): Zuordnung {
  const tx = buchungen
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.typ !== "WITHDRAWAL")
    .sort((a, b) => (a.t.datum ?? "").localeCompare(b.t.datum ?? "") || a.i - b.i)
    .map(({ t }) => t);
  const P = [0];
  for (const t of tx) P.push(P[P.length - 1] + cent(t.betrag));
  const zeit = (i: number) => tx[i]?.datum ?? "";
  const pays = auszahlungen.filter((a) => a.betrag != null && a.datum).map((a) => ({ a, ziel: cent(a.betrag!), bis: a.datum! })).sort((x, y) => x.bis.localeCompare(y.bis));
  const lauf = (s0: number) => {
    let s = s0;
    const ende: { e: number; exakt: boolean }[] = [];
    let treffer = 0;
    for (const p of pays) {
      // letzter Index e >= s (Buchungen s..e-1), dessen letzte Buchung nicht nach der Auszahlung liegt
      let grenze = s;
      while (grenze < tx.length && zeit(grenze) <= p.bis) grenze++;
      let gefunden = -1;
      for (let e = grenze; e >= s; e--) if (P[e] - P[s] === p.ziel) { gefunden = e; break; }
      if (gefunden >= 0) { ende.push({ e: gefunden, exakt: true }); treffer++; s = gefunden; } else { ende.push({ e: grenze, exakt: false }); s = grenze; }
    }
    return { ende, treffer };
  };
  let beste = lauf(0);
  let bestStart = 0;
  const erste = pays[0];
  const maxStart = erste ? Math.min(tx.length, tx.findIndex((t) => (t.datum ?? "") > erste.bis) < 0 ? tx.length : tx.findIndex((t) => (t.datum ?? "") > erste.bis)) : 0;
  for (let s0 = 1; s0 <= maxStart; s0++) {
    const l = lauf(s0);
    if (l.treffer > beste.treffer) { beste = l; bestStart = s0; }
  }
  const je = new Map<string, ZuordnungsBuchung[]>();
  const exakt = new Map<string, boolean>();
  let s = bestStart;
  pays.forEach((p, k) => {
    const e = beste.ende[k].e;
    je.set(p.a.payoutId, tx.slice(s, e));
    exakt.set(p.a.payoutId, beste.ende[k].exakt);
    s = e;
  });
  return { je, exakt, offen: tx.slice(s) };
}
