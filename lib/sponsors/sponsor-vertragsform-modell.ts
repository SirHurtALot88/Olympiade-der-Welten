/**
 * SPONSOR-VERTRAGSFORM: REINE RECHENSCHICHT (24.12., Doku `docs/regeln/sponsor-vertragsform.md`). Kein GameState, kein IO, kein Zufall.
 *
 *   Sponsorwert W = Basiswert des Klubs x Sternfaktor (0,60 / 0,80 / 1,00 / 1,25 / 1,50)
 *   E    = W x Wagnis der Form          (im Schnitt)
 *   Fest = E x (1 - Bonusanteil)
 *   Bonus bis zu = E x Bonusanteil / Planquote (60 %)
 *
 * Die Latten der Ziele haengen an Start, Sternen und Liga; Geld gibt es ab der halben Strecke (`schwelle`), anteilig, nie ein Abzug.
 */
import { SPONSOR_MIX } from "@/lib/resolve/sponsor-mix";
import type { SponsorTypWerte } from "@/lib/sponsors/sponsor-typen-modell";
import type { SponsorSterne, SponsorVertragsformArt, SponsorZielTyp } from "@/lib/sponsors/sponsor-topf-typen";
import type { ZielLatte } from "@/lib/sponsors/sponsor-ziel-leiter";

export const SPONSOR_VERTRAGSFORM = {
  /** Chris 24.12.: „etwas groessere Unterschiede je nach 1-5 Sterne“. */
  sternfaktor: { 1: 0.6, 2: 0.8, 3: 1, 4: 1.25, 5: 1.5 } as Record<SponsorSterne, number>, // @stellschraube sponsor.sternfaktor
  /**
   * So weit ruecken die Markenanteile einer Liga zum Liga-Schnitt (0 = volle Markenunterschiede, 1 = alle gleich). Ohne das zaehlte der Ruf doppelt:
   * ueber die Marke und ueber die Sterne (Geld-Pruefung 24.12.). Die Summe der Liga bleibt.
   */
  markenMittel: 0.5, // @stellschraube sponsor.markenmittel
  /** Mit dieser Quote rechnet der Sponsor den Bonus. */
  planQuote: 0.6, // @stellschraube sponsor.planquote
  formen: {
    sicher: { bonusAnteil: 0.15, wagnis: 0.98 },
    ausgewogen: { bonusAnteil: 0.35, wagnis: 1 },
    risiko: { bonusAnteil: 0.6, wagnis: 1.03 },
  } as Record<SponsorVertragsformArt, { bonusAnteil: number; wagnis: number }>,
  /** Mehr Sterne, schwereres Ziel: so viele Stufen (1 Stern hat kein Ziel). Liga 2 liegt immer eine Stufe naeher. */
  zielStufe: { 1: 0, 2: -1, 3: 0, 4: 1, 5: 2 } as Record<SponsorSterne, number>,
  /** Ab dieser Strecke gibt es Geld (Anteil des Wegs von „nichts“ bis „Ziel“). */
  schwelle: 0.5,
  /** Schaetzung der Erfolgsquote je Liga und Sterne (nur fuer die KI-Wahl; an 119 Zielen aus 3 Saisons nachgerechnet). */
  erfolgsquote: { 1: { 1: 0, 2: 0.75, 3: 0.68, 4: 0.63, 5: 0.55 }, 2: { 1: 0, 2: 0.63, 3: 0.57, 4: 0.5, 5: 0.42 } } as Record<1 | 2, Record<SponsorSterne, number>>,
  /**
   * Wahl der KI: Wert = Fest + Gewicht x Erfolgsquote x Bonus. Das Gewicht haengt an der Risikobereitschaft (`risiko` 0..1) plus fester Streuung je
   * Klub und Saison, damit sich die drei Formen etwa gleich verteilen (mit Gewicht 1 naehmen fast alle die meisten Sterne).
   */
  ki: { bonusGewicht: 0.4, risikoSpanne: 0.8, streuung: 0.8 }, // @stellschraube sponsor.kiwahl
} as const;

/** Wie stark die KI den Bonus gewichtet, 0..1. `los` = fester Hash 0..1. */
export function kiBonusGewicht(risiko: number, los: number): number {
  const k = SPONSOR_VERTRAGSFORM.ki;
  return Math.min(1, Math.max(0, k.bonusGewicht + k.risikoSpanne * (risiko - 0.5) + k.streuung * (los - 0.5)));
}

export const FORM_LABEL: Record<SponsorVertragsformArt, string> = { sicher: "Sicher", ausgewogen: "Ausgewogen", risiko: "Risiko" };

export type VertragsformZahlen = {
  /** Sponsorwert W des Angebots. */
  wert: number;
  fest: number;
  bonusMax: number;
  /** Fest + Planquote x Bonus. */
  erwartung: number;
};

/** Sternfaktor auf den Sponsorwert; unter `sponsorMix` bleibt nur der Anteil `sternGewicht` des Unterschieds (`sponsorSternGewichtFuer`). */
export function vertragsformSternfaktor(sterne: SponsorSterne, mix = false, sternGewicht: number = SPONSOR_MIX.sternGewicht): number {
  const f = SPONSOR_VERTRAGSFORM.sternfaktor[sterne];
  return mix ? 1 + (f - 1) * sternGewicht : f;
}

/** Die Zahlen eines Angebots aus dem Basiswert des Klubs (3 Sterne). Ungerundet; gerundet wird beim Zeigen bzw. Buchen. `mix` = Regel `sponsorMix`. */
export function vertragsformZahlen(basis: number, sterne: SponsorSterne, form: SponsorVertragsformArt, mix = false, typ?: SponsorTypWerte, sternGewicht?: number): VertragsformZahlen {
  const wert = Math.max(0, basis) * vertragsformSternfaktor(sterne, mix, sternGewicht);
  // Regel `sponsorTypen`: die Faktoren des Angebots ersetzen Form und 1-Stern-Sonderfall.
  if (typ) {
    const fest = wert * typ.fest;
    const bonusMax = Math.max(0, basis) * typ.bonus;
    return { wert, fest, bonusMax, erwartung: fest + SPONSOR_VERTRAGSFORM.planQuote * bonusMax };
  }
  // 1 Stern: kein Ziel, alles fest.
  if (sterne === 1) return { wert, fest: wert, bonusMax: 0, erwartung: wert };
  const f = SPONSOR_VERTRAGSFORM.formen[form];
  const erwartung = wert * f.wagnis;
  if (mix) {
    // Der Zielanteil haengt am Basiswert, nicht an den Sternen: viele Sterne machen das Ziel schwerer, nicht den Klub reicher.
    const bonus = Math.max(0, basis) * SPONSOR_MIX.zielAnteil * SPONSOR_MIX.zielForm[form];
    return { wert, fest: Math.max(0, erwartung - bonus), bonusMax: bonus / SPONSOR_VERTRAGSFORM.planQuote, erwartung };
  }
  return { wert, fest: erwartung * (1 - f.bonusAnteil), bonusMax: (erwartung * f.bonusAnteil) / SPONSOR_VERTRAGSFORM.planQuote, erwartung };
}

/** Die Formen der drei Angebote: wenigste Sterne Sicher, meiste Risiko; bei Gleichstand entscheidet `los` (Hash). 1 Stern ist immer Sicher. */
export function vertragsformenVerteilen(angebote: ReadonlyArray<{ sterne: SponsorSterne; los: number }>): SponsorVertragsformArt[] {
  const reihe: SponsorVertragsformArt[] = ["sicher", "ausgewogen", "risiko"];
  const rang = angebote.map((a, i) => ({ ...a, i })).sort((a, b) => a.sterne - b.sterne || a.los - b.los);
  const aus: SponsorVertragsformArt[] = angebote.map(() => "ausgewogen");
  rang.forEach((a, k) => {
    aus[a.i] = a.sterne === 1 ? "sicher" : reihe[Math.min(k, reihe.length - 1)]!;
  });
  return aus;
}

export type LattenLage = { kader: number; ligaGroesse: number; hochrechnung?: number };

/**
 * Die Latte eines Ziels unter den Vertragsformen: `start` = erwarteter Wert zum Saisonstart. Ziel = voller Bonus, die halbe Strecke = halber Bonus
 * (`schwelle`); `null` = der Wert, bei dem die Strecke 0 % ist.
 */
export function vertragsformLatte(typ: SponsorZielTyp, start: number, sterne: SponsorSterne, liga: 1 | 2, lage: LattenLage): ZielLatte | null {
  const stern = SPONSOR_VERTRAGSFORM.zielStufe[sterne];
  const stufe = stern - (liga === 2 ? 1 : 0);
  const s = SPONSOR_VERTRAGSFORM.schwelle;
  switch (typ) {
    case "farbplatz": {
      // Liga 2 ist hier schon in der Grundlatte (Start - 1 statt Start - 2). Bis Platz 3 heisst das Grundziel: Platz halten.
      const grund = start <= 3 ? start : start - (liga === 2 ? 1 : 2);
      const ziel = Math.max(1, Math.min(lage.ligaGroesse, Math.round(grund - stern)));
      // Halb = Ziel + 4 Plaetze.
      return { start, ziel, null: ziel + 8, schwelle: s };
    }
    case "aushaengeschild": {
      const schritt = 0.1 * start;
      const ziel = Math.max(1, Math.round(start - stufe * schritt));
      const halb = Math.max(ziel + 1, Math.round(1.75 * start + 2 - stufe * schritt));
      return { start, ziel, null: ziel + 2 * (halb - ziel), schwelle: s };
    }
    case "entwicklung": {
      const k = Math.max(0, lage.kader);
      const ziel = Math.max(4, Math.round(k * (0.6 + 0.05 * stufe)));
      // Halb = 45 % des Kaders (bei 3 Sternen); null = Ziel minus 30 %.
      return { start: 0, ziel, null: Math.max(0, ziel - Math.max(2, Math.round(k * 0.3))), schwelle: s };
    }
    case "saisonergebnis": {
      const h = Math.round(lage.hochrechnung ?? 0);
      const ziel = h + 5 + 3 * stufe;
      return { start: 0, ziel, null: ziel - 20, schwelle: s };
    }
    default:
      return null;
  }
}
