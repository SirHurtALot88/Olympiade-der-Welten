import type { FinanzSeiteModell } from "@/lib/finance/finanzseite-modell";

/**
 * GELDFLUSS (Chris, 20.12.): zwei Balken im selben Maßstab, woher das Geld der Saison kommt und wohin es geht,
 * dazu die Lücke (oder der Überschuss) und die Kasse. Reine Anzeige: liest dieselben GuV-Posten wie der Reiter GuV
 * (`finanzen.guvPosten`, nur gezählte Posten) und dieselbe Kasse wie der Kassenverlauf (`kasse`, `prognoseEnde`).
 * Keine eigene Rechnung an den Zahlen, nur Gruppieren, Sortieren und Maßstab.
 */
export type GeldflussPosten = {
  key: string;
  label: string;
  /** Immer positiv; die Seite (Einnahme/Ausgabe) steht in der Liste. */
  betrag: number;
  note: string | null;
};

export type GeldflussModell = {
  einnahmen: GeldflussPosten[];
  ausgaben: GeldflussPosten[];
  summeEin: number;
  summeAus: number;
  /** Ausgaben minus Einnahmen: größer 0 heißt es fehlen so viel, kleiner 0 ist Überschuss. */
  luecke: number;
  kasseHeute: number;
  kasseEnde: number;
  saisonendeGebucht: boolean;
  /** Ende der Achse in C (Vielfaches von `schritt`). */
  achseMax: number;
  /** Abstand der Hilfslinien in C. */
  schritt: number;
};

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Schöner Linienabstand: 1, 2, 5 mal Zehnerpotenz, so dass etwa vier bis sechs Linien entstehen. */
export function geldflussSchritt(maximum: number): number {
  const roh = Math.max(maximum, 1) / 4;
  const zehner = 10 ** Math.floor(Math.log10(roh));
  for (const f of [1, 2, 5, 10]) if (f * zehner >= roh) return f * zehner;
  return 10 * zehner;
}

export function buildGeldflussModell(m: Pick<FinanzSeiteModell, "finanzen" | "kasse" | "prognoseEnde" | "saisonendeGebucht">): GeldflussModell | null {
  const roh = (m.finanzen?.guvPosten ?? []).filter((p) => p.counted && Math.abs(p.amount) > 0.004);
  if (roh.length === 0) return null;
  const zu = (p: (typeof roh)[number]): GeldflussPosten => ({ key: p.key, label: p.label, betrag: Math.abs(p.amount), note: p.note ?? null });
  const nachGroesse = (a: GeldflussPosten, b: GeldflussPosten) => b.betrag - a.betrag;
  const einnahmen = roh.filter((p) => p.amount > 0).map(zu).sort(nachGroesse);
  const ausgaben = roh.filter((p) => p.amount < 0).map(zu).sort(nachGroesse);
  const summeEin = einnahmen.reduce((s, p) => s + p.betrag, 0);
  const summeAus = ausgaben.reduce((s, p) => s + p.betrag, 0);
  const luecke = summeAus - summeEin;
  // Maßstab für ALLE Balken: der längste, den die Grafik zeigt (Einnahmen plus Lücke ist so lang wie die Ausgaben).
  const laengster = Math.max(summeEin, summeAus, m.kasse, m.prognoseEnde, 1);
  const schritt = geldflussSchritt(laengster * 1.06);
  const achseMax = Math.ceil((laengster * 1.06) / schritt) * schritt;
  return {
    einnahmen,
    ausgaben,
    summeEin: r1(summeEin),
    summeAus: r1(summeAus),
    luecke: r1(luecke),
    kasseHeute: r1(m.kasse),
    kasseEnde: r1(m.prognoseEnde),
    saisonendeGebucht: m.saisonendeGebucht,
    achseMax,
    schritt,
  };
}
