import type { PrismaClient } from "@prisma/client";
import { EbayError, getAccessToken } from "./oauth";
import { fetchActiveListings, TRADING_URL, tradingHeaders, type EbayListing } from "./trading";
import { checkAck, parseItemVat } from "./vatTest";

/**
 * Eigene Shop-Kategorien bei eBay (Chris 27.12.2026: Shop „nach Sets sortieren“). Die Kategorien selbst legt der Verkäufer im Cockpit an
 * (Ebene 1 „Yu-Gi-Oh!“, Ebene 2 Rarity Collection / Mega Packs / Booster / Decks & Legendary / YGO Sonstiges, Ebene 3 je Set).
 * Hier wird nur die Zuordnung je Angebot gesetzt: Trading-API `ReviseItem` mit NUR `Storefront/StoreCategoryID`; Titel, Preis, Menge, Bilder
 * und Anzeigen bleiben unberührt. Nach jeder Änderung liest `GetItem` zurück und prüft, dass nichts anderes verrutscht ist.
 * Neue Sets: kommen sie nicht in `EIGENE_SETS` vor, landen ihre Karten in „Weitere …“ (Booster nach Buchstabe, Mega Packs, Decks);
 * bekommt ein Set 5 oder mehr Karten, wird es hier eingetragen und im Cockpit angelegt.
 */

type FetchFn = typeof fetch;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const WURZEL = "Yu-Gi-Oh!";
export const GRUPPEN = { rarity: "Rarity Collection", mega: "Mega Packs", booster: "Booster", decks: "Decks & Legendary", sonst: "YGO Sonstiges" } as const;

/** Set-Code → Name der Kategorie-Ebene 3 (höchstens 30 Zeichen, wie im Cockpit angelegt). */
export const EIGENE_SETS: Record<string, { gruppe: keyof typeof GRUPPEN; name: string }> = {
  RA01: { gruppe: "rarity", name: "RA01 - 25th Rarity Collection" },
  RA02: { gruppe: "rarity", name: "RA02 - 25th Rarity Coll. II" },
  RA03: { gruppe: "rarity", name: "RA03 - Quarter Century Bonanza" },
  RA04: { gruppe: "rarity", name: "RA04 - Quarter Cent. Stampede" },
  RA05: { gruppe: "rarity", name: "RA05 - Rarity Collection 5" },
  MP21: { gruppe: "mega", name: "MP21 - Tin Ancient Battles" },
  MP22: { gruppe: "mega", name: "MP22 - Tin of Pharaoh's Gods" },
  MP23: { gruppe: "mega", name: "MP23 - Tin Dueling Heroes" },
  MP24: { gruppe: "mega", name: "MP24 - Tin Dueling Mirrors" },
  MP25: { gruppe: "mega", name: "MP25 - 2025 Mega-Pack Tin" },
  DP11: { gruppe: "decks", name: "DP11 - Duelist Pack: Crow" },
  LCKC: { gruppe: "decks", name: "LCKC - Legendary Col Kaiba" },
  LDK2: { gruppe: "decks", name: "LDK2 - Legendary Decks II" },
  LDS2: { gruppe: "decks", name: "LDS2 - Legendary Duelists S2" },
  LDS3: { gruppe: "decks", name: "LDS3 - Legendary Duelists S3" },
  LEDD: { gruppe: "decks", name: "LEDD - Legendary Dragon Decks" },
  SDWD: { gruppe: "decks", name: "SDWD - Blue-Eyes White Destiny" },
  SR01: { gruppe: "decks", name: "SR01 - Emperor of Darkness" },
  YGLD: { gruppe: "decks", name: "YGLD - Yugi's Legendary Decks" },
  AC11: { gruppe: "booster", name: "AC11" },
  ALIN: { gruppe: "booster", name: "ALIN - Alliance Insight" },
  BETB: { gruppe: "booster", name: "BETB - Beyond the Brave" },
  BLAR: { gruppe: "booster", name: "BLAR - BoL: Armageddon" },
  BLC1: { gruppe: "booster", name: "BLC1 - BoL: Chapter 1" },
  BLCR: { gruppe: "booster", name: "BLCR - BoL: Crystal Revenge" },
  BLGG: { gruppe: "booster", name: "BLGG - BoL: Glorious Gallery" },
  BLMM: { gruppe: "booster", name: "BLMM - BoL: Monster Mayhem" },
  BLMR: { gruppe: "booster", name: "BLMR - BoL: Monstrous Revenge" },
  BLTR: { gruppe: "booster", name: "BLTR - BoL: Terminal Revenge" },
  BLZD: { gruppe: "booster", name: "BLZD - Blazing Dominion" },
  BPRO: { gruppe: "booster", name: "BPRO - Burst Protocol" },
  BROL: { gruppe: "booster", name: "BROL - Brothers of Legend" },
  CORI: { gruppe: "booster", name: "CORI - Chaos Origins" },
  CRBR: { gruppe: "booster", name: "CRBR - Crossover Breakers" },
  DABL: { gruppe: "booster", name: "DABL - Darkwing Blast" },
  DLCS: { gruppe: "booster", name: "DLCS - Dragons of Legend CS" },
  DUAD: { gruppe: "booster", name: "DUAD - Duelist's Advance" },
  DUNE: { gruppe: "booster", name: "DUNE - Duelist Nexus" },
  DUOV: { gruppe: "booster", name: "DUOV - Duel Overload" },
  DUPO: { gruppe: "booster", name: "DUPO - Duel Power" },
  GFTP: { gruppe: "booster", name: "GFTP - Ghosts From the Past" },
  HA07: { gruppe: "booster", name: "HA07 - Hidden Arsenal 7" },
  IGAS: { gruppe: "booster", name: "IGAS - Ignition Assault SE" },
  INFO: { gruppe: "booster", name: "INFO - The Infinite Forbidden" },
  JUSH: { gruppe: "booster", name: "JUSH - Justice Hunters" },
  LCGX: { gruppe: "booster", name: "LCGX - Legendary Coll. 2" },
  LCJW: { gruppe: "booster", name: "LCJW - Legendary Coll. 4" },
  LOB: { gruppe: "booster", name: "LOB - Legend of Blue-Eyes 25th" },
  MAGO: { gruppe: "booster", name: "MAGO - Maximum Gold" },
  MAMA: { gruppe: "booster", name: "MAMA - Magnificent Mavens" },
  MAMO: { gruppe: "booster", name: "MAMO - Magnificent Monsters" },
  MAMS: { gruppe: "booster", name: "MAMS - Magnificent Maestros" },
  MGED: { gruppe: "booster", name: "MGED - Maximum Gold El Dorado" },
  MIL1: { gruppe: "booster", name: "MIL1 - Millennium Pack" },
  MVP1: { gruppe: "booster", name: "MVP1 - Dark Side Movie Pack" },
  MZMU: { gruppe: "booster", name: "MZMU - Maze of Muertos" },
  MZTM: { gruppe: "booster", name: "MZTM - Maze of the Master" },
  PGL2: { gruppe: "booster", name: "PGL2 - Premium Gold 2" },
  PGLD: { gruppe: "booster", name: "PGLD - Premium Gold" },
  PHNI: { gruppe: "booster", name: "PHNI - Phantom Nightmare" },
  PHRE: { gruppe: "booster", name: "PHRE - Phantom Revenge" },
  RGBT: { gruppe: "booster", name: "RGBT - Raging Battle SE" },
  ROTA: { gruppe: "booster", name: "ROTA - Rage of the Abyss" },
  SPWA: { gruppe: "booster", name: "SPWA - Spirit Warriors" },
  STOR: { gruppe: "booster", name: "STOR - Storm of Ragnarok SE" },
  SUDA: { gruppe: "booster", name: "SUDA - Supreme Darkness" },
  WISU: { gruppe: "booster", name: "WISU - Wild Survivors" },
};

const SET_CODE = /\b([A-Z0-9]{2,5})-(?:DE|EN|E|G)?[A-Z]?\d{1,3}\b/;

export type KategoriePfad = string[];

/** Gewünschter Pfad in den Shop-Kategorien; null = nicht anfassen (Zubehör, Sammlungen anderer Spiele …). */
export function kategoriePfadFuerTitel(title: string): KategoriePfad | null {
  if (/^\s*(\d+x\s+)?Pok[eé]mon/i.test(title)) return ["Pokemon", "Alle Karten"];
  if (!/Yu-?Gi-?Oh|YuGiOh/i.test(title)) return null;
  const code = SET_CODE.exec(title)?.[1];
  if (!code) return [WURZEL, GRUPPEN.sonst];
  const eigen = EIGENE_SETS[code];
  if (eigen) return [WURZEL, GRUPPEN[eigen.gruppe], eigen.name];
  if (/^RA\d/.test(code)) return [WURZEL, GRUPPEN.rarity];
  if (/^MP\d/.test(code)) return [WURZEL, GRUPPEN.mega, "Weitere Mega Packs"];
  if (/^(SD|SR|LDS|LED|LDK|YGLD|LCKC|LC\d|SS\d|DP\d)/.test(code)) return [WURZEL, GRUPPEN.decks, "Weitere Decks"];
  const a = code[0];
  return [WURZEL, GRUPPEN.booster, /\d/.test(a) || a <= "M" ? "Weitere Booster A–M" : "Weitere Booster N–Z"];
}

export const buildGetStoreRequest = () => `<?xml version="1.0" encoding="utf-8"?>
<GetStoreRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <CategoryStructureOnly>true</CategoryStructureOnly>
  <LevelLimit>3</LevelLimit>
</GetStoreRequest>`;

export const buildReviseStoreCategoryRequest = (itemId: string, categoryId: string) => `<?xml version="1.0" encoding="utf-8"?>
<ReviseItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <Item>
    <ItemID>${itemId}</ItemID>
    <Storefront>
      <StoreCategoryID>${categoryId}</StoreCategoryID>
    </Storefront>
  </Item>
</ReviseItemRequest>`;

const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Kategoriebaum aus einer GetStore-Antwort: Schlüssel = Pfad mit " > " (z. B. „Yu-Gi-Oh! > Booster > MAMO - Magnificent Monsters“), Wert = Kategorie-Id. */
export function parseStoreKategorienBaum(xml: string): Map<string, string> {
  const block = /<CustomCategories(?:\s[^>]*)?>([\s\S]*)<\/CustomCategories>/.exec(xml)?.[1] ?? "";
  const out = new Map<string, string>();
  const stack: { id?: string; name?: string; path?: string }[] = [];
  for (const m of block.matchAll(/<(\/?)(CustomCategory|ChildCategory)(?:\s[^>]*)?>|<CategoryID>(\d+)<\/CategoryID>|<Name>([\s\S]*?)<\/Name>/g)) {
    if (m[2]) {
      if (m[1] === "") stack.push({});
      else stack.pop();
    } else if (stack.length) {
      const top = stack[stack.length - 1];
      if (m[3] && !top.id) top.id = m[3];
      if (m[4] !== undefined && top.name === undefined) {
        top.name = unesc(m[4].trim());
        const eltern = stack.length > 1 ? stack[stack.length - 2].path : undefined;
        top.path = eltern ? `${eltern} > ${top.name}` : top.name;
        if (top.id) out.set(top.path, top.id);
      }
    }
  }
  return out;
}

async function call(token: string, name: string, body: string, fetchFn: FetchFn): Promise<string> {
  let res: Response;
  try {
    res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, name), body });
  } catch (e) {
    throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${msg(e)}`);
  }
  const text = await res.text();
  if (!res.ok && !text.includes("<Ack>")) throw new EbayError(`eBay antwortet mit Fehler ${res.status}.`, res.status);
  return text;
}

const storeCategoryOf = (xml: string) => /<Storefront[^>]*>[\s\S]*?<StoreCategoryID>(\d+)<\/StoreCategoryID>/.exec(xml)?.[1] ?? null;
const startPrice = (xml: string) => /<StartPrice[^>]*>([\d.]+)<\/StartPrice>/.exec(xml)?.[1] ?? null;

export interface ZuordnungsPlan {
  itemId: string;
  title: string;
  pfad: KategoriePfad;
  kategorieId: string | null;
}

export interface ZuordnungsErgebnis extends ZuordnungsPlan {
  status: "geaendert" | "unveraendert" | "fehler" | "nur_vorschau";
  vorher?: string | null;
  meldung?: string;
}

export interface ZuordnungsOptionen {
  /** `vorschau`: nur planen. `aendern`: wirklich setzen. */
  modus: "vorschau" | "aendern";
  /** Nur dieses eine Angebot (Test). */
  itemId?: string;
  /** Ab dieser Stelle der nach Nummer sortierten Liste und höchstens `limit` Angebote je Aufruf. */
  start?: number;
  limit?: number;
}

export interface ZuordnungsAntwort {
  gesamt: number;
  zuordenbar: number;
  start: number;
  verarbeitet: number;
  naechsterStart: number | null;
  fehlendeKategorien: string[];
  zaehlung: Record<string, number>;
  ergebnisse: ZuordnungsErgebnis[];
}

/** Plan und (optional) Änderung. Setzt nur die Shop-Kategorie; prüft per GetItem, dass Titel, Preis und Menge gleich geblieben sind. */
export async function ordneShopKategorienZu(prisma: PrismaClient, opt: ZuordnungsOptionen, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<ZuordnungsAntwort> {
  const token = await getAccessToken(prisma, fetchFn, now);
  const baum = parseStoreKategorienBaum(checkedStore(await call(token, "GetStore", buildGetStoreRequest(), fetchFn)));
  const alle: EbayListing[] = await fetchActiveListings(token, fetchFn);
  const plaene: ZuordnungsPlan[] = [];
  const fehlend = new Set<string>();
  for (const l of alle) {
    const pfad = kategoriePfadFuerTitel(l.title);
    if (!pfad) continue;
    const key = pfad.join(" > ");
    const id = baum.get(key) ?? null;
    if (!id) fehlend.add(key);
    plaene.push({ itemId: l.itemId, title: l.title, pfad, kategorieId: id });
  }
  plaene.sort((a, b) => a.itemId.localeCompare(b.itemId));
  const auswahl = opt.itemId ? plaene.filter((p) => p.itemId === opt.itemId) : plaene;
  const start = Math.max(0, opt.start ?? 0);
  const limit = Math.min(opt.limit ?? 50, 80);
  const teil = opt.itemId ? auswahl : auswahl.slice(start, start + limit);
  const ergebnisse: ZuordnungsErgebnis[] = [];
  for (const p of teil) {
    if (opt.modus === "vorschau") {
      ergebnisse.push({ ...p, status: "nur_vorschau" });
      continue;
    }
    if (!p.kategorieId) {
      ergebnisse.push({ ...p, status: "fehler", meldung: `Kategorie „${p.pfad.join(" > ")}“ gibt es im Shop nicht.` });
      continue;
    }
    try {
      const vorherXml = await call(token, "GetItem", getItem(p.itemId), fetchFn);
      checkAck(vorherXml);
      const vorher = storeCategoryOf(vorherXml);
      if (vorher === p.kategorieId) {
        ergebnisse.push({ ...p, status: "unveraendert", vorher });
        continue;
      }
      checkAck(await call(token, "ReviseItem", buildReviseStoreCategoryRequest(p.itemId, p.kategorieId), fetchFn));
      const nachXml = await call(token, "GetItem", getItem(p.itemId), fetchFn);
      checkAck(nachXml);
      const nach = storeCategoryOf(nachXml);
      const vor = parseItemVat(vorherXml);
      const nac = parseItemVat(nachXml);
      const probleme: string[] = [];
      if (nach !== p.kategorieId) probleme.push(`Kategorie steht bei eBay auf ${nach ?? "keiner"} statt ${p.kategorieId}`);
      if (vor.title !== nac.title) probleme.push("Titel hat sich geändert");
      if (startPrice(vorherXml) !== startPrice(nachXml)) probleme.push("Preis hat sich geändert");
      if (vor.quantity !== nac.quantity) probleme.push("Menge hat sich geändert");
      ergebnisse.push(probleme.length ? { ...p, status: "fehler", vorher, meldung: probleme.join("; ") } : { ...p, status: "geaendert", vorher });
    } catch (e) {
      ergebnisse.push({ ...p, status: "fehler", meldung: msg(e) });
    }
  }
  const zaehlung: Record<string, number> = {};
  for (const e of ergebnisse) zaehlung[e.status] = (zaehlung[e.status] ?? 0) + 1;
  const naechster = opt.itemId ? null : start + limit < auswahl.length ? start + limit : null;
  return { gesamt: alle.length, zuordenbar: plaene.length, start, verarbeitet: teil.length, naechsterStart: naechster, fehlendeKategorien: [...fehlend].sort(), zaehlung, ergebnisse };
}

function checkedStore(xml: string): string {
  checkAck(xml);
  return xml;
}

const getItem = (itemId: string) => `<?xml version="1.0" encoding="utf-8"?>
<GetItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ItemID>${itemId}</ItemID>
  <DetailLevel>ReturnAll</DetailLevel>
</GetItemRequest>`;
