import type { CardCondition } from "../market/condition";
import type { Auflage } from "./einstellen";

/**
 * Artikelmerkmale (eBay „Item Specifics“) und Steuertopf für „Karten einstellen“ (14.12.2026). Alles, was ein eBay-Angebot in der
 * Kategorie Yu-Gi-Oh!-Einzelkarten neben Titel und Preis braucht, damit Chris es nur noch übernimmt: Spiel, Set, Kartennummer,
 * Seltenheit, Sprache, Auflage, eBay-Kartenzustand und die Kartendaten aus YGOPRODeck. Reine Funktionen, nur lesen.
 */

/** Kartendaten aus YGOPRODeck je Set-Code (englische Werte, wie YGOPRODeck sie liefert). */
export interface KartenDetails {
  set: string | null;
  kartentyp: string | null;
  attribut: string | null;
  monstertyp: string | null;
  stufe: number | null;
  atk: number | null;
  def: number | null;
}

export interface YgoKarteVoll {
  name?: string;
  type?: string;
  attribute?: string;
  race?: string;
  level?: number;
  linkval?: number;
  atk?: number;
  def?: number;
  card_sets?: { set_code?: string; set_name?: string }[];
}

/** Set-Code (englische Schreibweise, z. B. `RA03-EN052`) → Kartendaten. Erster Eintrag je Code gewinnt. */
export function baueKartenDetails(karten: YgoKarteVoll[]): Map<string, KartenDetails> {
  const out = new Map<string, KartenDetails>();
  for (const c of karten) {
    const monster = typeof c.type === "string" && /monster/i.test(c.type);
    const basis = {
      kartentyp: c.type ?? null,
      attribut: c.attribute ?? null,
      monstertyp: c.race ?? null,
      stufe: monster ? (c.level ?? c.linkval ?? null) : null,
      atk: monster && typeof c.atk === "number" ? c.atk : null,
      def: monster && typeof c.def === "number" ? c.def : null,
    };
    for (const s of c.card_sets ?? []) {
      const code = s.set_code?.toUpperCase();
      if (code && !out.has(code)) out.set(code, { set: s.set_name ?? null, ...basis });
    }
  }
  return out;
}

const SPRACHE: [RegExp, string][] = [
  [/^(DE|G)$/, "Deutsch"],
  [/^(EN|E)$/, "Englisch"],
  [/^(FR|F)$/, "Französisch"],
  [/^(IT|I)$/, "Italienisch"],
  [/^(SP|S)$/, "Spanisch"],
  [/^(PT|P)$/, "Portugiesisch"],
];

/** Sprache aus dem Set-Code (`RA03-DE052` → Deutsch, alte Codes `LOB-G001` → Deutsch). */
export function spracheVonCode(code: string): string | null {
  const m = /^[A-Z0-9]+-([A-Z]+)\d/i.exec(code.trim());
  if (!m) return null;
  const k = m[1].toUpperCase();
  // Sonderauflagen tragen Zusätze hinter der Sprache (DEA21, DESE1, DEPP2); „SE1“ ist keine Sprache.
  const kennung = k.length === 1 ? k : /^(DE|EN|FR|IT|SP|PT)/.test(k) ? k.slice(0, 2) : k;
  return SPRACHE.find(([re]) => re.test(kennung))?.[1] ?? null;
}

/**
 * eBay-Kartenzustand in Kategorie 183454 (CCG-Einzelkarten): Zustand „Nicht graduiert“ plus Merkmal „Kartenzustand“.
 * eBay kennt dort nur vier Stufen; die Cardmarket-Stufen werden darauf abgebildet. Vor einer API-Nutzung die IDs über
 * `getItemConditionPolicies` für 183454 prüfen.
 */
export const EBAY_KARTENZUSTAND: Record<CardCondition, string> = {
  NM: "Near Mint oder besser",
  EX: "Leicht bespielt (Excellent)",
  GD: "Mäßig bespielt (Very Good)",
  // Chris 29.12.: LP im Titel heißt bei eBay „Leicht bespielt (Excellent)“ (400015), nicht Very Good.
  LP: "Leicht bespielt (Excellent)",
  PL: "Stark bespielt (Poor)",
  PO: "Stark bespielt (Poor)",
};

const AUFLAGE_MERKMAL: Record<Auflage, string> = { "1st": "1. Auflage", Unlimited: "Unlimitiert", Limitiert: "Limitierte Auflage" };

export interface Artikelmerkmale {
  spiel: "Yu-Gi-Oh! TCG";
  hersteller: "Konami";
  kartenname: string;
  set: string | null;
  kartennummer: string;
  seltenheit: string | null;
  sprache: string | null;
  auflage: string;
  zustand: string;
  ebayZustand: { zustand: "Nicht graduiert"; kartenzustand: string };
  kartentyp: string | null;
  attribut: string | null;
  monstertyp: string | null;
  stufe: number | null;
  atk: number | null;
  def: number | null;
}

export function artikelmerkmale(p: {
  code: string;
  name: string;
  seltenheit: string | null;
  zustand: CardCondition;
  auflage: Auflage;
  details: KartenDetails | null;
}): Artikelmerkmale {
  const d = p.details;
  return {
    spiel: "Yu-Gi-Oh! TCG",
    hersteller: "Konami",
    kartenname: p.name,
    set: d?.set ?? null,
    kartennummer: p.code.toUpperCase(),
    seltenheit: p.seltenheit,
    sprache: spracheVonCode(p.code),
    auflage: AUFLAGE_MERKMAL[p.auflage],
    zustand: p.zustand,
    ebayZustand: { zustand: "Nicht graduiert", kartenzustand: EBAY_KARTENZUSTAND[p.zustand] },
    kartentyp: d?.kartentyp ?? null,
    attribut: d?.attribut ?? null,
    monstertyp: d?.monstertyp ?? null,
    stufe: d?.stufe ?? null,
    atk: d?.atk ?? null,
    def: d?.def ?? null,
  };
}

/**
 * Steuertopf eines NEU eingestellten Artikels ab 2027 (EK-Regel 13.12.2026, `NEU_MIT_EK_IST_PRIVAT` in `tax/lots.ts`):
 * mit EK = privat gekauft (§ 25a), ohne EK = Display-Ware (19 %). LEC ordnet nach dem Billbee-Abgleich selbst so ein; hier steht nur,
 * was Chris dafür in Billbee eintragen muss.
 */
export function steuertopfHinweis(ek: number | null): { topf: "§ 25a" | "19 %"; hinweis: string } {
  return ek != null && ek > 0
    ? { topf: "§ 25a", hinweis: "Privat gekauft: EK in Billbee eintragen, dann ordnet LEC den Artikel § 25a zu (Haken „privat gekauft“ prüfen; ab 2027 den Zugang auf der Steuerseite bestätigen)." }
    : { topf: "19 %", hinweis: "Display-Ware: in Billbee keinen EK eintragen, dann ordnet LEC den Artikel 19 % zu (ab 2027 den Zugang auf der Steuerseite bestätigen)." };
}
