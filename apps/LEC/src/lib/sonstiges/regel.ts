import { stepDown } from "../pricing/priceStep";
import { isCardArticleName } from "../parsing/cardFilter";

/**
 * Artikel, die nicht zu Yu-Gi-Oh gehören (Charms, Münzen, Zubehör ...), aber bei eBay noch aktiv sind (Chris, 19.12.2026).
 * Reine Regeln für Preis- und Anzeigenvorschlag: kein Marktwert vorhanden, deshalb zählt nur, wie lange der Artikel nichts verkauft hat.
 * Vorschläge werden nur angezeigt; LEC ändert bei eBay nichts (Preis setzt Chris selbst, Anzeigensatz nur über die bekannten Wege).
 */
export const SONSTIGES = {
  /** Ab so vielen Tagen ohne Verkauf (seit letztem Verkauf, sonst seit dem Einstellen) wird ein Preisschritt nach unten vorgeschlagen. */
  startTage: 30,
  /** Frühestens so viele Tage nach der letzten Preisänderung kommt der nächste Schritt. */
  abstandTage: 14,
  /** Preise unter diesem Wert werden nicht weiter gesenkt. */
  preisMin: 0.99,
  /** eBay-Gebührenanteil und Fixgebühr zur Untergrenze (ohne Porto). */
  gebuehrAnteil: 0.13,
  gebuehrFix: 0.35,
  /** Anzeigensatz: ab so vielen Tagen ohne Verkauf ein Punkt mehr (Sichtbarkeit), höchstens bis zu diesem Satz. */
  satzAbTage: 60,
  satzMax: 12,
} as const;

export type PreisAktion = "senken" | "halten" | "warten" | "untergrenze";
export type SatzAktion = "anheben" | "halten";

export interface SonstigesEingabe {
  preis: number | null;
  ek: number | null;
  bestand: number;
  /** Tage seit dem letzten Verkauf, sonst seit dem Einstellen; null = unbekannt. */
  tageOhneVerkauf: number | null;
  /** Tage seit der letzten Preisänderung; null = nie/unbekannt. */
  tageSeitPreisaenderung: number | null;
  satz: number | null;
}

export interface SonstigesVorschlag {
  preisAktion: PreisAktion;
  neuerPreis: number | null;
  preisGrund: string;
  untergrenze: number | null;
  satzAktion: SatzAktion;
  neuerSatz: number | null;
  satzGrund: string;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const eur = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

/** Preis, unter dem eBay-Gebühren (Anteil plus Fixgebühr) und Einkauf nicht mehr gedeckt sind (ohne Porto), auf volle x,99 aufgerundet. */
export function untergrenze(ek: number | null): number | null {
  if (ek === null || !(ek > 0)) return null;
  const roh = (ek + SONSTIGES.gebuehrFix) / (1 - SONSTIGES.gebuehrAnteil);
  return r2(Math.ceil(roh + 0.01) - 0.01);
}

export function schlageVor(i: SonstigesEingabe): SonstigesVorschlag {
  const untere = untergrenze(i.ek);
  const tage = i.tageOhneVerkauf;
  let preisAktion: PreisAktion = "halten";
  let neuerPreis: number | null = null;
  let preisGrund = "";
  if (i.bestand <= 0) preisGrund = "Kein Bestand.";
  else if (i.preis === null || !(i.preis > 0)) preisGrund = "Kein Angebotspreis bekannt.";
  else if (tage === null) preisGrund = "Weder Verkauf noch Einstelldatum bekannt.";
  else if (tage < SONSTIGES.startTage) preisGrund = `Erst ${tage} Tage ohne Verkauf (Schritt ab ${SONSTIGES.startTage}).`;
  else if (i.tageSeitPreisaenderung !== null && i.tageSeitPreisaenderung < SONSTIGES.abstandTage) {
    preisAktion = "warten";
    preisGrund = `Preis erst vor ${i.tageSeitPreisaenderung} Tagen geändert (nächster Schritt nach ${SONSTIGES.abstandTage} Tagen).`;
  } else {
    const schritt = stepDown(i.preis);
    if (schritt < SONSTIGES.preisMin) preisGrund = "Preis ist schon am unteren Ende.";
    else if (untere !== null && schritt < untere) {
      preisAktion = "untergrenze";
      preisGrund = `${tage} Tage ohne Verkauf, aber ${eur(schritt)} läge unter der Untergrenze ${eur(untere)} (EK plus Gebühren, ohne Porto). Entscheidung: so lassen, bündeln oder auslisten.`;
    } else {
      preisAktion = "senken";
      neuerPreis = schritt;
      preisGrund = `${tage} Tage ohne Verkauf: ein Schritt von ${eur(i.preis)} auf ${eur(schritt)}.`;
    }
  }
  let satzAktion: SatzAktion = "halten";
  let neuerSatz: number | null = null;
  let satzGrund = "Satz halten.";
  if (i.satz === null) satzGrund = "Kein Anzeigensatz bekannt (Angebot nicht in einer Anzeigenkampagne).";
  else if (i.bestand > 0 && tage !== null && tage >= SONSTIGES.satzAbTage && i.satz < SONSTIGES.satzMax) {
    satzAktion = "anheben";
    neuerSatz = Math.min(SONSTIGES.satzMax, Math.round((i.satz + 1) * 10) / 10);
    satzGrund = `${tage} Tage ohne Verkauf: einen Punkt mehr für Sichtbarkeit (bis ${SONSTIGES.satzMax} %).`;
  }
  return { preisAktion, neuerPreis, preisGrund, untergrenze: untere, satzAktion, neuerSatz, satzGrund };
}

/** Andere Sammelkartenspiele und Sammlerware, die bei eBay zu „Sammelkarten“ gehören (nicht zu den Privatverkäufen). */
const ANDERE_SAMMELKARTEN = /magic[:\s]+the[\s-]+gathering|\bmtg\b|digimon|one[\s-]?piece|lorcana|flesh and blood|dragon[\s-]?ball|star wars[:\s]+unlimited|panini|topps|weiß schwarz|weiss schwarz|sammelkarte|trading card/i;

/**
 * Privatverkauf = aktives eBay-Angebot, das nicht in den Bereich Sammelkarten fällt (Chris, 20.12.2026): kein Yu-Gi-Oh-Marker, kein Set-Code,
 * kein Pokémon und kein anderes Kartenspiel im Titel. Die eBay-Kategorie liefert der Abruf nicht, deshalb entscheidet der Titel.
 */
export function istPrivatTitel(titel: string): boolean {
  return !isCardArticleName(titel) && !ANDERE_SAMMELKARTEN.test(titel);
}
