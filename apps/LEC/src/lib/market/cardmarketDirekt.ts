import data from "./cardmarketDirekt.json";
import { parseSetCode, rarityCandidates, rarityKey } from "./rarity";

/**
 * Direktlinks auf die Cardmarket-Produktseite einer bestimmten Seltenheit (Chris, 22.11.2026), siehe
 * scripts/build-cardmarket-direktlinks.ts. Nur fuer die Rarity-Collection-Sets RA01-RA05; sonst null.
 */
interface DirektData {
  expansionen: Record<string, string>;
  links: Record<string, Record<string, string>>;
}
const DATA = data as unknown as DirektData;

/** Cardmarket-Schreibweise eines Produktnamens in der Adresse: Apostroph und & entfallen, Leerzeichen werden zu Bindestrichen.
 * null bei anderen Sonderzeichen (Verhalten dort ungeprueft: dann lieber die Suche). */
export function cardmarketNameSlug(name: string): string | null {
  // Komma, Doppelpunkt, Ausrufe- und Fragezeichen entfallen in der Adresse (Chris 16.12.: "Promethean Princess, Bestower of Flames")
  const plain = name.replace(/[,:!?]/g, "");
  if (!/^[A-Za-z0-9 '’&-]+$/.test(plain)) return null;
  const s = plain.replace(/['’]/g, "").replace(/&/g, " ").trim().split(/\s+/).join("-").replace(/-{2,}/g, "-");
  return s.length > 0 ? s : null;
}

/** "prismatic collectors rare" -> "Prismatic-Collectors-Rare". */
export function cardmarketRaritySlug(key: string): string {
  return key
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("-");
}

/**
 * Expansions-Adressname bei Cardmarket NUR fuer Sets, deren Schreibweise bestaetigt ist (RA01-RA05). Der YGOPRODeck-Setname weicht oft ab
 * (Chris 16.12.: MVP1 und CRMS ergaben "Ungueltige Erweiterung"); fuer alle anderen Sets bleibt es bei der Suche.
 */
export function cardmarketExpansionSlug(prefix: string): string | null {
  return DATA.expansionen[prefix] ?? null;
}

/** Ein gespeicherter Pfad gilt nur, wenn seine Expansion bestaetigt ist. */
export function cardmarketPfadSicher(pfad: string | null | undefined): string | null {
  if (!pfad) return null;
  if (/^idProduct:\d+$/.test(pfad)) return pfad;
  const exp = pfad.split("/")[0];
  return Object.values(DATA.expansionen).includes(exp) ? pfad : null;
}

/** Pfad hinter /de/YuGiOh/Products/Singles/ oder null, wenn kein sicherer Direktlink bekannt ist. */
export function cardmarketDirektPfad(setCode: string | null | undefined, rarity: string | null | undefined): string | null {
  if (!setCode || !rarity) return null;
  const parsed = parseSetCode(setCode);
  if (!parsed) return null;
  const exp = DATA.expansionen[parsed.prefix];
  const card = DATA.links[`${parsed.prefix}-${parsed.number}`];
  if (!exp || !card) return null;
  for (const cand of rarityCandidates(rarity)) {
    const slug = card[rarityKey(cand)];
    if (slug) return `${exp}/${slug}`;
  }
  return null;
}
