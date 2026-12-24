import { istFullArt, istGoldExtraDeck, ORDNER, type Kartenart } from "../market/kartenart";

/**
 * Positionen einer Bestellung in Chris' Ordner-Reihenfolge (Wunsch 23.12.2026), damit er sie der Reihe nach aus den Ordnern holen kann:
 * Ordner 1 (Starlight/25th, Platinum, Ultimate, Collector's), 2 Secret-Monster, 3 farbige Monster, 4 Ultra bis Common, 5 Zauber & Fallen.
 * Unbekannter Ordner zuletzt. Innerhalb des Ordners nach Seltenheit, dann nach Titel (Set-Code steht im Titel vorn).
 */
export type OrdnerSortierbar = { ordner?: string | null; rarity?: string | null; title: string; pack?: boolean; kartenart?: string | null };

const ORDNER_REIHE: string[] = [ORDNER.hoch, ORDNER.secretMonster, ORDNER.farbig, ORDNER.monster, ORDNER.zf];

/** Nummer des Ordners 1 bis 5, null = unbekannt. */
export function ordnerNummer(ordner: string | null | undefined): number | null {
  const i = ordner ? ORDNER_REIHE.indexOf(ordner) : -1;
  return i < 0 ? null : i + 1;
}

/** Rang der Seltenheit innerhalb des Ordners; kleiner = weiter vorn. */
export function seltenheitImOrdner(ordnerNr: number | null, rarity: string | null | undefined, titel?: string): number {
  const t = (rarity ?? "").toLowerCase();
  if (ordnerNr === 1) {
    if (/starlight|quarter century|25th/.test(t)) return 0;
    if (istFullArt(rarity ?? null, titel)) return 1;
    if (/platinum/.test(t)) return 2;
    if (/ultimate/.test(t)) return 3;
    if (/collector/.test(t)) return 4;
    return 5;
  }
  if (/ultra/.test(t)) return 0;
  if (/super/.test(t)) return 1;
  if (/common|normal/.test(t)) return 3;
  if (/rare/.test(t)) return 2;
  return 4;
}

/** Überschrift der Gruppe: Nummer und Inhalt, 3er-Packs als letzte Gruppe (Chris 23.12.2026). */
const ORDNER_TITEL: Record<number, string> = { 1: "Ordner 1 · Starlight, Platinum, Ultimate, Collector's", 2: "Ordner 2 · Secret", 3: "Ordner 3 · Extra Deck", 4: "Ordner 4 · Ultra, Super bis Common", 5: "Ordner 5 · Zauber & Fallen" };
export function ordnerUeberschrift(i: OrdnerSortierbar): string {
  if (i.pack) return "3er-Packs";
  const nr = ordnerNummer(i.ordner);
  return nr ? ORDNER_TITEL[nr] : "Ordner unbekannt";
}

/** Ordner 3 (Chris, 23.12.2026): Gold Rares aus MGED/MAGO, dann weiß (Synchro), schwarz (Xyz), lila (Fusion), blau (Link), ganz hinten Pendel. */
const FARBREIHE = ["Synchro", "Xyz", "Fusion", "Link", "Ritual", "Pendel"];
export function rangImExtraDeck(i: OrdnerSortierbar): number {
  if (istGoldExtraDeck(i.rarity ?? null, i.title, (i.kartenart ?? null) as Kartenart | null)) return 0;
  const k = FARBREIHE.indexOf(i.kartenart ?? "");
  return k < 0 ? FARBREIHE.length + 1 : k + 1;
}

export function sortiereNachOrdner<T extends OrdnerSortierbar>(items: T[]): T[] {
  const key = (i: T) => {
    const nr = ordnerNummer(i.ordner);
    return { nr: i.pack ? 100 : (nr ?? 99), rang: seltenheitImOrdner(nr, i.rarity, i.title) };
  };
  return [...items].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    return ka.nr - kb.nr || (ka.nr === 3 ? rangImExtraDeck(a) - rangImExtraDeck(b) : 0) || ka.rang - kb.rang || a.title.replace(/^\s*\d+\s*x\s+/i, "").localeCompare(b.title.replace(/^\s*\d+\s*x\s+/i, ""), "de");
  });
}
