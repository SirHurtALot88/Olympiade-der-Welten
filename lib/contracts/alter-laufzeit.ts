/**
 * ALTER UND LAUFZEIT IM PREIS (28.12., Vertragspoker Schritt 1b, Stempel `alterLaufzeitRegel`; Doku `docs/regeln/forderung-aufschlag.md`). Reine Rechnung.
 *
 * Klub und Spieler rechnen mit dem Schnitt der Vertragsjahre nach dem UEBLICHEN Altersverlauf, nicht mit dem Wert von heute. Keine eigene Alterstabelle:
 * Wachstum aus `alterFaktor`/`potenzialFaktor` (wachstums-formel.ts), Abbau als Erwartungswert ueber die Abbaustarts und -tempi der Lebenslaeufe (lebenslauf.ts)
 * mit `altersAbbauSaisonNetto` (entwicklung-alter.ts). Das Volk ist oeffentlich bekannt und zaehlt mit (`volk-alterung.ts`). Verlaufstyp, Karriereende und Lerntempo des einzelnen Spielers bleiben verdeckt und zaehlen nie.
 */
import { ABBAU_START_GEWICHTE, ABBAU_TEMPI, KARRIERE_HOECHSTENS } from "@/lib/alter/lebenslauf";
import type { VolkWerte } from "@/lib/alter/volk-alterung";
import { altersAbbauSaisonNetto, altersAbbauStreuung } from "@/lib/training/entwicklung-alter";
import { WACHSTUMS_FORMEL, alterFaktor, potenzialFaktor } from "@/lib/training/wachstums-formel";

export const ALTER_LAUFZEIT = {
  /** So viel aendert ein Staerke-Punkt das Gehalt (Anteil; gemessen 9,1 % am Stand s3-ende, `scripts/alter-laufzeit-tabelle.ts`). */
  gehaltJeStaerke: 0.09,
  /** Ab diesem Verlust an Staerke in zwei Saisons gilt ein Spieler als nachlassend (KI bindet kurz). */
  nachlaesstAb: 0.5,
} as const;

const STREUUNG_MITTEL = Array.from({ length: 100 }, (_, i) => altersAbbauStreuung((i + 0.5) / 100)).reduce((a, b) => a + b, 0) / 100;
const OHNE_VOLK = { start: 0, tempo: 1 } as const;
const gewicht = (l: ReadonlyArray<readonly [number, number]>) => l.reduce((s, [, g]) => s + g, 0);

/** Erwartete Abbau-Staerke einer Saison im Alter `alter` (Schnitt ueber alle Abbaustarts und -tempi). */
export function erwarteterAbbau(alter: number, staerke: number, volk: Pick<VolkWerte, "start" | "tempo"> = OHNE_VOLK): number {
  let summe = 0;
  for (const [start, gs] of ABBAU_START_GEWICHTE) {
    for (const [tempo, gt] of ABBAU_TEMPI) {
      summe += gs * gt * altersAbbauSaisonNetto({ alter, abbauStart: start + volk.start, karriereEnde: KARRIERE_HOECHSTENS + volk.start, tempo: tempo * volk.tempo, volkVersatz: volk.start, gesamtwert: staerke, streuung: STREUUNG_MITTEL, stufe: "neu8" });
    }
  }
  return summe / (gewicht(ABBAU_START_GEWICHTE) * gewicht(ABBAU_TEMPI)) / 12;
}

/** Erwartete Staerke in diesem und den folgenden Jahren (Index 0 = heute). `luecke` = Potenzial minus Staerke. */
export function erwarteteStaerken(alter: number, staerke: number, luecke: number, jahre = 5, volk: Pick<VolkWerte, "start" | "tempo"> = OHNE_VOLK): number[] {
  const aus = [staerke];
  let s = staerke;
  let l = Math.max(0, luecke);
  const zufluss = WACHSTUMS_FORMEL.welt.training + WACHSTUMS_FORMEL.sockel + WACHSTUMS_FORMEL.leistungVoll / 2;
  for (let k = 0; k < jahre - 1; k += 1) {
    const plus = Math.min(l, (zufluss * alterFaktor(alter + k) * potenzialFaktor(l)) / 12);
    s += plus - erwarteterAbbau(alter + k + 1, s, volk);
    l -= plus;
    aus.push(s);
  }
  return aus;
}

/** Faktor auf die Forderung je Laufzeit 1..5: Schnitt der Jahreswerte gemessen am Wert von heute (Laufzeit 1 = 1). */
export function alterPreisJeLaufzeit(staerken: readonly number[]): number[] {
  const jahr = staerken.map((s) => Math.exp(ALTER_LAUFZEIT.gehaltJeStaerke * (s - staerken[0]!)));
  return jahr.map((_, i) => Math.round((jahr.slice(0, i + 1).reduce((a, b) => a + b, 0) / (i + 1)) * 1000) / 1000);
}

/** Laesst er nach (in den naechsten zwei Saisons deutlich schwaecher)? */
export function laesstNach(staerken: readonly number[]): boolean {
  return staerken[0]! - (staerken[2] ?? staerken.at(-1)!) >= ALTER_LAUFZEIT.nachlaesstAb;
}

/** Lage (persoenliche Forderung) und Alter zusammen heben ein Saisongehalt hoechstens so weit ueber den Marktpreis; nach unten wirkt das Alter voll. */
export const DECKEL_LAGE_UND_ALTER = 1.3;

/** Der Preis je Laufzeit, nach oben so begrenzt, dass er mit dem Lage-Faktor den gemeinsamen Deckel nicht ueberschreitet. */
export function deckleAlterPreis(preis: readonly number[], lageFaktor: number): number[] {
  const hoechstens = Math.max(1, Math.floor((DECKEL_LAGE_UND_ALTER / Math.max(0.01, lageFaktor)) * 1000) / 1000);
  return preis.map((a) => Math.min(a, hoechstens));
}
