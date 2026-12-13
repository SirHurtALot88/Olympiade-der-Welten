/**
 * „Gefragt und fehlt“: aus den YGOPRODeck-Karten (Aufrufe, Sets, deutsche Namen) und dem Cardmarket-Katalog (Trend je Druck)
 * die Tabellenzeilen bauen. Reine Rechnung ohne Netz und Datenbank; der Abruf steht in `gefragtSync.ts`.
 * Die Zuordnung Druck -> Cardmarket-Produkt ist die vorhandene (`resolveMarket`, Seltenheits-Zuordnung rarityMap.json): Nur eindeutig
 * zugeordnete Drucke bekommen einen Trend; mehrdeutige werden nicht geraten.
 */
import { resolveMarket, type CatalogIndex, type RarityMap } from "../market/catalog";
import { imTrendBereich, type GefragtDruck, type GefragtKarte } from "./gefragt";
import type { DeckZaehlung } from "./gefragtDecks";
import { rarityKey } from "../market/rarity";

export interface YgoKarteRoh {
  id?: number;
  name?: string;
  card_sets?: { set_code?: string; set_rarity?: string }[];
  card_images?: { id?: number }[];
}

export interface BauBericht {
  karten: number;
  mitDeutschemNamen: number;
  mitDruckInSpanne: number;
  druckeGeprueft: number;
  druckeEindeutig: number;
  druckeInSpanne: number;
}

export function baueGefragtKarten(en: YgoKarteRoh[], deNamen: Map<number, string>, zaehlung: Pick<DeckZaehlung, "decks" | "kopien">, index: CatalogIndex, rarityMap: RarityMap): { karten: GefragtKarte[]; bericht: BauBericht } {
  const bericht: BauBericht = { karten: 0, mitDeutschemNamen: 0, mitDruckInSpanne: 0, druckeGeprueft: 0, druckeEindeutig: 0, druckeInSpanne: 0 };
  const karten: GefragtKarte[] = [];
  for (const c of en) {
    if (c.id === undefined || !c.name) continue;
    const codes = new Set<string>();
    const drucke = new Map<string, GefragtDruck>();
    for (const s of c.card_sets ?? []) {
      const code = s.set_code?.toUpperCase();
      if (!code) continue;
      codes.add(code);
      bericht.druckeGeprueft++;
      const r = resolveMarket(index, code, s.set_rarity ?? null, rarityMap);
      if (r.quality !== "eindeutig") continue;
      bericht.druckeEindeutig++;
      // Chris: Preis = Cardmarket-Trend (keine eigene Formel, kein Durchschnitt).
      const trend = r.price.trend;
      if (!imTrendBereich(trend)) continue;
      // Manche YGOPRODeck-Einträge tragen Unsinn als Seltenheit („3“, „force-SMW“): dann ehrlich „ohne Angabe“.
      const rarity = s.set_rarity && /[A-Za-z]{3}/.test(s.set_rarity) && !/^force-/i.test(s.set_rarity) ? s.set_rarity : "ohne Angabe";
      const k = `${code}|${rarityKey(rarity)}`;
      if (!drucke.has(k)) {
        drucke.set(k, { setCode: code, rarity, trend, avg7: r.price.avg7, avg30: r.price.avg30 });
        bericht.druckeInSpanne++;
      }
    }
    const nameDe = deNamen.get(c.id) ?? null;
    karten.push({ ygoId: c.id, nameEn: c.name, nameDe, decks: zaehlung.decks.get(c.id) ?? 0, kopien: zaehlung.kopien.get(c.id) ?? 0, codes: [...codes], drucke: [...drucke.values()] });
    bericht.karten++;
    if (nameDe) bericht.mitDeutschemNamen++;
    if (drucke.size > 0) bericht.mitDruckInSpanne++;
  }
  return { karten, bericht };
}
