/**
 * SPONSORZIEL-LEITER (24.12., Chris: „um wie viel muss ich die denn verbessern?“): die Stufen eines Ziels mit echten Betraegen. Jeder Betrag kommt aus
 * `zielAuszahlung`, derselben Rechnung, die am Saisonende bucht (gezeigt = gebucht). Rein, ohne GameState.
 */
import { zielBonus, zielErfuellung } from "@/lib/sponsors/sponsor-sterne-modell";
import type { SponsorZielTyp } from "@/lib/sponsors/sponsor-topf-typen";

export type ZielLatte = {
  start: number;
  ziel: number;
  null: number;
  /** Stempel `sponsorVertragsform`: unter diesem Anteil der Strecke gibt es nichts (0,5 = ab der halben Strecke). Fehlt: ab dem ersten Schritt. */
  schwelle?: number;
};

/** Erfuellung auf drei Stellen: so rechnen Stand, Leiter und Buchung. */
export function zielAnteil(latte: Pick<ZielLatte, "ziel" | "null" | "schwelle">, wert: number): number {
  const anteil = Math.round(zielErfuellung(wert, latte.null, latte.ziel) * 1000) / 1000;
  return latte.schwelle && anteil < latte.schwelle - 1e-9 ? 0 : anteil;
}

/** Bonus in C, wenn die Messgroesse am Saisonende bei `wert` steht. */
export function zielAuszahlung(zielMax: number, latte: Pick<ZielLatte, "ziel" | "null" | "schwelle">, wert: number): number {
  return zielBonus(zielMax, zielAnteil(latte, wert));
}

export type ZielStufe = { wert: number; betrag: number; text: string };

export type ZielLeiter = {
  /** Beste Stufe zuerst (die erste ist das Ziel mit vollem Bonus). */
  stufen: ZielStufe[];
  /** Ab hier gibt es nichts. */
  nichts: { wert: number; text: string };
  /** true = nicht jede ganze Stufe steht drin, dazwischen zaehlt es anteilig weiter. */
  gekuerzt: boolean;
};

/** Bis zu so vielen ganzen Stufen zeigt die Leiter jede einzeln. */
const JEDE_STUFE_BIS = 7;

const zahlText = (x: number) => String(Math.round(x * 10) / 10).replace(".", ",");

function stufenText(typ: SponsorZielTyp, wert: number, erste: boolean): string {
  switch (typ) {
    case "farbplatz":
    case "aushaengeschild":
      return erste ? `Platz ${wert} oder besser` : `Platz ${wert}`;
    case "entwicklung":
      return erste ? `${wert} Spieler oder mehr` : `${wert} Spieler`;
    case "termine":
      return wert === 1 ? "1 Termin zugesagt" : `${wert} Termine zugesagt`;
    case "saisonergebnis":
      return erste ? `${zahlText(wert)} C Ergebnis oder mehr` : `${zahlText(wert)} C Ergebnis`;
    case "werbegeld":
      return erste ? `${zahlText(wert)} C Werbegeld oder mehr` : `${zahlText(wert)} C Werbegeld`;
  }
}

function nichtsText(typ: SponsorZielTyp, wert: number): string {
  switch (typ) {
    case "farbplatz":
    case "aushaengeschild":
      return `ab Platz ${wert}`;
    case "entwicklung":
      return wert > 0 ? `bis ${wert} Spieler` : "kein Spieler";
    case "termine":
      return "kein Termin";
    case "saisonergebnis":
      return `bis ${zahlText(wert)} C`;
    case "werbegeld":
      return `bis ${zahlText(wert)} C`;
  }
}

/** Der Wert, ab dem es nichts gibt: ohne `schwelle` der Null-Wert, sonst der erste Wert unter der Schwelle. */
function nichtsWert(typ: SponsorZielTyp, latte: Pick<ZielLatte, "ziel" | "null" | "schwelle">): number {
  if (!latte.schwelle) return latte.null;
  const grenze = latte.null + latte.schwelle * (latte.ziel - latte.null);
  if (typ === "saisonergebnis" || typ === "werbegeld") return Math.round(grenze * 10) / 10;
  const kleinerBesser = latte.null > latte.ziel;
  const letzterZahlende = kleinerBesser ? Math.floor(grenze + 1e-9) : Math.ceil(grenze - 1e-9);
  return letzterZahlende + (kleinerBesser ? 1 : -1);
}

/** Die Leiter eines Ziels; `null` ohne Bonus oder wenn Ziel und Null-Wert zusammenfallen. */
export function zielLeiter(typ: SponsorZielTyp, zielMax: number, latte: Pick<ZielLatte, "ziel" | "null" | "schwelle">): ZielLeiter | null {
  if (!(zielMax > 0) || latte.ziel === latte.null) return null;
  const richtung = latte.null > latte.ziel ? 1 : -1;
  const ganzzahlig = typ !== "saisonergebnis" && typ !== "werbegeld";
  const nichts = nichtsWert(typ, latte);
  let werte: number[];
  let gekuerzt = false;
  if (ganzzahlig) {
    const schritte = Math.abs(nichts - latte.ziel);
    if (schritte <= JEDE_STUFE_BIS) {
      werte = Array.from({ length: schritte }, (_, i) => latte.ziel + richtung * i);
    } else {
      werte = [0, 1 / 3, 2 / 3].map((a) => latte.ziel + richtung * Math.round(a * schritte));
      gekuerzt = true;
    }
  } else {
    werte = [latte.ziel, latte.schwelle ? nichts : Math.round((latte.ziel + latte.null) * 5) / 10];
    gekuerzt = true;
  }
  return {
    stufen: werte.map((wert, i) => ({ wert, betrag: zielAuszahlung(zielMax, latte, wert), text: stufenText(typ, wert, i === 0) })),
    // Mit Schwelle ist `saisonergebnis` / `werbegeld` an der Grenze noch zahlend: nichts gibt es erst darunter.
    nichts: { wert: nichts, text: latte.schwelle && !ganzzahlig ? `unter ${zahlText(nichts)} C` : nichtsText(typ, nichts) },
    gekuerzt,
  };
}

/** „Noch N bis zur ersten Stufe“ bzw. „bis zum vollen Bonus“; `null`, wenn der volle Bonus steht. */
export function naechsteStufeSatz(typ: SponsorZielTyp, latte: Pick<ZielLatte, "ziel" | "null" | "schwelle">, stand: number): string | null {
  const anteil = zielAnteil(latte, stand);
  if (anteil >= 1 || latte.ziel === latte.null) return null;
  const kleinerBesser = latte.null > latte.ziel;
  const ganzzahlig = typ !== "saisonergebnis" && typ !== "werbegeld";
  const nichts = nichtsWert(typ, latte);
  const erste = ganzzahlig ? nichts + (kleinerBesser ? -1 : 1) : nichts;
  const marke = anteil > 0 ? latte.ziel : erste;
  const fehlt = Math.round(Math.abs(stand - marke) * 10) / 10;
  if (!(fehlt > 0)) return null;
  const ziel = anteil > 0 || !ganzzahlig ? "zum vollen Bonus" : "zur ersten Stufe";
  const einheit =
    typ === "farbplatz" || typ === "aushaengeschild"
      ? fehlt === 1 ? "Platz" : "Plätze"
      : typ === "entwicklung"
        ? "Spieler"
        : typ === "termine"
          ? fehlt === 1 ? "Termin" : "Termine"
          : "C";
  return `Noch ${zahlText(fehlt)} ${einheit} bis ${ziel}.`;
}
