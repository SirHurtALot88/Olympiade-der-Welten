/**
 * AWARDS-KATALOG (29.11., docs/design/awards-historie-24-11.md Abschnitt 11.3 und 11.4): die Spieler-Awards, die Team-Auszeichnungen,
 * ihre Embleme und die Wirkung auf Moral und Werbewert je Stufe. Eine Wahrheit fuer Vergabe, Profil, Katalog und Tests.
 *
 * Embleme: `public/sprites/awards/<emblem>-gold|silber|bronze.png` (PixelLab, Herkunft in `quellen.json`).
 */
import type { AwardsStufe } from "@/lib/awards/awards-typen";

export type AwardKategorie = "spieler" | "team";

export type AwardDef = {
  id: string;
  emblem: string;
  label: string;
  kategorie: AwardKategorie;
  /** Ein Satz Kriterium, wie im Konzept 11.3. */
  kriterium: string;
  /** false = im Katalog gelistet, aber noch nicht vergeben (Datenquelle fehlt, siehe Bau-Doku). */
  vergeben: boolean;
  /** Moral je Stufe (Gold, Silber, Bronze) nach Konzept 11.4. */
  moral?: readonly [number, number, number];
  /** Werbewert je Stufe (fliesst als `schub` in die Reichweite des Marketings, hoechstens 20). */
  werbewert?: readonly [number, number, number];
  /** Ab dieser Saisonnummer vergeben (Rookie und Neuzugang: erst ab Saison 2). */
  abSaison?: number;
};

export const SPIELER_AWARDS: readonly AwardDef[] = [
  { id: "mvp", emblem: "mvp", label: "MVP der Saison", kategorie: "spieler", kriterium: "Höchste PP-Summe der Saison. Gleichstand: PP je Einsatz.", vergeben: true, moral: [8, 5, 3], werbewert: [10, 6, 4] },
  { id: "allstar", emblem: "allstar", label: "All-Star-Team", kategorie: "spieler", kriterium: "Drei Achter-Teams, je Farbe die zwei PP-Besten in den Disziplinen der Farbe. First = Gold, Second = Silber, Third = Bronze.", vergeben: true, moral: [5, 3, 2], werbewert: [6, 4, 2] },
  { id: "pow", emblem: "pow", label: "Bester in Power", kategorie: "spieler", kriterium: "Meiste PP in den Power-Disziplinen der Saison. Die Klasse des Spielers ist egal.", vergeben: true, moral: [5, 3, 2], werbewert: [5, 3, 2] },
  { id: "spe", emblem: "spe", label: "Bester in Speed", kategorie: "spieler", kriterium: "Meiste PP in den Speed-Disziplinen der Saison. Die Klasse des Spielers ist egal.", vergeben: true, moral: [5, 3, 2], werbewert: [5, 3, 2] },
  { id: "men", emblem: "men", label: "Bester in Mental", kategorie: "spieler", kriterium: "Meiste PP in den Mental-Disziplinen der Saison. Die Klasse des Spielers ist egal.", vergeben: true, moral: [5, 3, 2], werbewert: [5, 3, 2] },
  { id: "soc", emblem: "soc", label: "Bester in Social", kategorie: "spieler", kriterium: "Meiste PP in den Social-Disziplinen der Saison. Die Klasse des Spielers ist egal.", vergeben: true, moral: [5, 3, 2], werbewert: [5, 3, 2] },
  { id: "mip", emblem: "mip", label: "Most Improved Player", kategorie: "spieler", kriterium: "Größter OVR-Zuwachs gegenüber dem Ende der Vorsaison (öffentlich, die Entwicklung bucht ihn). Ab Saison 2.", vergeben: true, moral: [6, 4, 2], werbewert: [3, 2, 1], abSaison: 2 },
  { id: "spieltag", emblem: "spieltag", label: "Spieler des Spieltags", kategorie: "spieler", kriterium: "Die meisten Spieltage als Tagesbester beider Ligen, Zweitwertung Tage als Bester des eigenen Teams.", vergeben: true, moral: [4, 3, 2], werbewert: [6, 4, 2] },
  { id: "rookie", emblem: "rookie", label: "Rookie der Saison", kategorie: "spieler", kriterium: "PP-Bester in seiner ersten Saison in der Liga. Ab Saison 2.", vergeben: true, abSaison: 2, moral: [5, 3, 2], werbewert: [6, 4, 2] },
  { id: "neuzugang", emblem: "neuzugang", label: "Neuzugang der Saison", kategorie: "spieler", kriterium: "PP-Bester unter den Spielern, die neu zum Team kamen. Ab Saison 2.", vergeben: true, abSaison: 2, moral: [4, 2, 1], werbewert: [4, 2, 1] },
  { id: "schnaeppchen", emblem: "schnaeppchen", label: "Schnäppchen der Saison", kategorie: "spieler", kriterium: "Meiste PP je 1 C Saisongehalt, mindestens die Hälfte der Spieltage im Einsatz.", vergeben: true, moral: [2, 1, 1], werbewert: [2, 1, 0] },
  { id: "allrounder", emblem: "allrounder", label: "Allrounder der Saison", kategorie: "spieler", kriterium: "PP-Summe in der schwächsten der vier Farben.", vergeben: true, moral: [4, 2, 1], werbewert: [3, 2, 1] },
  { id: "comeback", emblem: "comeback", label: "Comeback der Saison", kategorie: "spieler", kriterium: "Beste PP je Einsatz nach einer Verletzung von mindestens 3 Spieltagen (mindestens 5 Einsätze danach).", vergeben: true, moral: [6, 4, 2], werbewert: [4, 2, 1] },
  { id: "kapitaen", emblem: "kapitaen", label: "Kapitän der Saison", kategorie: "spieler", kriterium: "Unter den Kapitänen: eigene PP plus 2 je Platz über dem Startplatz.", vergeben: false, moral: [5, 3, 2], werbewert: [4, 2, 1] },
  { id: "fanliebling", emblem: "fanliebling", label: "Fan-Liebling", kategorie: "spieler", kriterium: "Höchstes Werbegeld der Saison. Ohne Werbewert, sonst gewönne immer derselbe.", vergeben: true, moral: [4, 2, 1], werbewert: [0, 0, 0] },
  { id: "eisern", emblem: "eisern", label: "Eisernes Herz", kategorie: "spieler", kriterium: "Meiste Einsätze ohne verpassten Spieltag durch Verletzung. Gleichstand: PP-Summe.", vergeben: true, moral: [3, 2, 1], werbewert: [2, 1, 0] },
];

export const TEAM_AWARDS: readonly AwardDef[] = [
  { id: "meister", emblem: "meister", label: "Meisterschale", kategorie: "team", kriterium: "Platz 1, 2, 3 der Abschlusstabelle je Liga.", vergeben: true },
  { id: "medaille", emblem: "medaille", label: "Disziplin-Medaille", kategorie: "team", kriterium: "Je Liga und Disziplin die beste Ergebnis-Summe der Saison.", vergeben: true },
  { id: "sprung", emblem: "sprung", label: "Sprung der Saison", kategorie: "team", kriterium: "Größter Sprung im Kaderstärke-Rang vom ersten zum letzten Spieltag.", vergeben: false },
];

const NACH_ID = new Map<string, AwardDef>([...SPIELER_AWARDS, ...TEAM_AWARDS].map((a) => [a.id, a] as const));

export function awardDef(id: string): AwardDef | null {
  return NACH_ID.get(id) ?? null;
}

export const STUFEN_NAME: Record<AwardsStufe, string> = { 1: "Gold", 2: "Silber", 3: "Bronze" };
const STUFEN_DATEI: Record<AwardsStufe, string> = { 1: "gold", 2: "silber", 3: "bronze" };

/** Pfad des Emblems; die Stufen-Dateien liegen alle unter `public/sprites/awards/`. */
export function awardEmblemSrc(emblem: string, stufe: AwardsStufe): string {
  return `/sprites/awards/${emblem}-${STUFEN_DATEI[stufe]}.png`;
}

/** Deckel je Spieler und Saison (Konzept 11.4): Moral +12, Werbewert +15. */
export const AWARDS_DECKEL = { moral: 12, werbewert: 15 } as const;
