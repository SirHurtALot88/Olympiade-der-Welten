/**
 * EINSATZPRÄMIE FREI WÄHLEN (Chris, 02.01.: „frei wählbar ob ab X einsätzen oder pro einsatz und Summe“, Doku `docs/regeln/angebots-regel.md`).
 * Nur Spiele mit dem Stempel `angebotsRegel`. Reine Rechnung ohne Spielstand: Server und Browser rechnen mit derselben Funktion.
 */

/** `einsatz`: `betrag` je Einsatz. `summe`: `betrag` einmal, sobald er im Vertrag `schwelle` Einsätze hat. */
export type PraemienWahl = { art: "einsatz"; betrag: number } | { art: "summe"; schwelle: number; betrag: number };

export const EINSATZ_PRAEMIE = {
  /** Standard je Einsatz: Anteil am Saisongehalt. */
  anteilJeEinsatz: 0.03,
  /** Der Nachlass beim Gehalt ist dieser Anteil der erwarteten Auszahlung. */
  nachlassAnteil: 0.5,
  /** Schwelle über den garantierten Einsätzen: der Wert zählt nur noch (garantiert / Schwelle) hoch diese Zahl. */
  fernePotenz: 3,
  minBetrag: 0.05,
} as const;

const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 10000) / 10000;

/** Eingabe aus dem Netz oder Spielstand prüfen. Unbekanntes fällt weg (`null` = Standard). */
export function lesePraemienWahl(roh: unknown): PraemienWahl | null {
  if (!roh || typeof roh !== "object") return null;
  const w = roh as Record<string, unknown>;
  const betrag = Number(w.betrag);
  if (!Number.isFinite(betrag) || !(betrag > 0)) return null;
  const b = r2(Math.min(1000, Math.max(EINSATZ_PRAEMIE.minBetrag, betrag)));
  if (w.art === "einsatz") return { art: "einsatz", betrag: b };
  const schwelle = Math.round(Number(w.schwelle));
  if (w.art !== "summe" || !Number.isFinite(schwelle)) return null;
  return { art: "summe", betrag: b, schwelle: Math.min(500, Math.max(1, schwelle)) };
}

export function praemienKennung(wahl: PraemienWahl | null | undefined): string {
  if (!wahl) return "";
  return wahl.art === "einsatz" ? `:e${wahl.betrag}` : `:s${wahl.schwelle}x${wahl.betrag}`;
}

export type PraemienLage = {
  /** Garantierte Einsätze je Saison (aus der Rolle). */
  einsaetze: number;
  /** Laufzeit in Saisons. */
  laufzeit: number;
  /** Bezugsgehalt: seine normale Forderung ohne Klub (hängt nicht am Angebot). */
  bezug: number;
};

const saisons = (laufzeit: number) => Math.max(1, Math.min(5, Math.round(laufzeit) || 1));

/** Was er je Saison erwartbar bekommt. Die Summe verteilt sich auf die Laufzeit; eine ferne Schwelle zählt kaum. */
export function erwarteteAuszahlungJeSaison(wahl: PraemienWahl, lage: PraemienLage): number {
  if (wahl.art === "einsatz") return lage.einsaetze * wahl.betrag;
  const jahre = saisons(lage.laufzeit);
  const erreichbar = Math.min(1, (lage.einsaetze * jahre) / wahl.schwelle);
  return (wahl.betrag * Math.pow(erreichbar, EINSATZ_PRAEMIE.fernePotenz)) / jahre;
}

/** Höchstbetrag über den ganzen Vertrag. */
export function praemieHoechstens(wahl: PraemienWahl, lage: Pick<PraemienLage, "einsaetze" | "laufzeit">): number {
  return r2(wahl.art === "einsatz" ? wahl.betrag * lage.einsaetze * saisons(lage.laufzeit) : wahl.betrag);
}

/**
 * Gehaltsfaktor einer frei gewählten Prämie (unter 1 = er fordert weniger). Hat er selbst eine Prämie verlangt (`abgelehnt` = Faktor ohne),
 * gleitet ein kleineres Angebot als der Standard von „abgelehnt“ zum Standard-Nachlass.
 */
export function freierPraemienFaktor(wahl: PraemienWahl, lage: PraemienLage, abgelehnt: number | null): number {
  const bezug = Math.max(0.1, lage.bezug);
  const anteil = erwarteteAuszahlungJeSaison(wahl, lage) / bezug;
  const nachlass = EINSATZ_PRAEMIE.nachlassAnteil * anteil;
  if (abgelehnt == null) return r4(1 - nachlass);
  const standard = lage.einsaetze * EINSATZ_PRAEMIE.anteilJeEinsatz;
  const wert = standard > 0 ? anteil / standard : 1;
  if (wert >= 1) return r4(1 - nachlass);
  return r4(abgelehnt + wert * (1 - EINSATZ_PRAEMIE.nachlassAnteil * standard - abgelehnt));
}
