/**
 * ERFOLGSGEHALT (31.12., Doku `docs/regeln/erfolgsgehalt.md`): Boni nach Endplatz, dafuer weniger Festgehalt. Reine Rechnung, browserfaehig.
 * Der Spieler rechnet die Chance mit: ein unrealistischer Bonus senkt sein Festgehalt kaum. Alle Zahlen sind Vorschlaege (Chancen aus Testlauf 5, geglaettet).
 */
export const ERFOLGS_ZIELE = ["meister", "aufstieg", "top3", "top6", "top10", "klassenerhalt"] as const;
export type ErfolgsZiel = (typeof ERFOLGS_ZIELE)[number];
export type ErfolgsBonus = { ziel: ErfolgsZiel; betrag: number };

export const ERFOLGS_NAMEN: Record<ErfolgsZiel, string> = { meister: "Meister", aufstieg: "Aufstieg", top3: "Top 3", top6: "Top 6", top10: "Top 10", klassenerhalt: "Klassenerhalt" };
export const ERFOLGS_BONI_MAX = 3;

/** Dropdown je Liga. Liga 2: Aufstieg statt Meister, kein Klassenerhalt. Ohne Ligen: ohne Klassenerhalt. */
export function zieleFuerLiga(liga: string | null | undefined): ErfolgsZiel[] {
  if (liga === "liga2") return ["aufstieg", "top3", "top6", "top10"];
  if (liga === "liga1") return ["meister", "top3", "top6", "top10", "klassenerhalt"];
  return ["meister", "top3", "top6", "top10"];
}

/** Chance nach Rang der Kaderstaerke in der Liga: Rang 1-3, 4-7, 8-13, 14-17, ab 18. */
const CHANCEN: Record<ErfolgsZiel, [number, number, number, number, number]> = {
  meister: [0.18, 0.08, 0.03, 0.01, 0],
  aufstieg: [0.6, 0.35, 0.18, 0.08, 0.02],
  top3: [0.4, 0.22, 0.12, 0.05, 0.01],
  top6: [0.65, 0.45, 0.28, 0.14, 0.04],
  top10: [0.85, 0.7, 0.5, 0.3, 0.1],
  klassenerhalt: [0.98, 0.95, 0.88, 0.65, 0.4],
};

export function erfolgsChance(ziel: ErfolgsZiel, rang: number): number {
  const stufe = rang <= 3 ? 0 : rang <= 7 ? 1 : rang <= 13 ? 2 : rang <= 17 ? 3 : 4;
  return CHANCEN[ziel][stufe];
}

/** Wie sehr er einem Bonus traut (Ehrgeiz 0-100). */
export const ehrgeizGewicht = (ehr: number) => (ehr >= 65 ? 1.1 : ehr <= 35 ? 0.5 : 0.8);

/** Eingabe pruefen: bekannte Ziele, je Ziel einmal, hoechstens drei, Betrag ueber 0. */
export function leseErfolgsBoni(roh: unknown): ErfolgsBonus[] {
  if (!Array.isArray(roh)) return [];
  const liste: ErfolgsBonus[] = [];
  for (const b of roh) {
    const ziel = (b as ErfolgsBonus | null)?.ziel;
    const betrag = Math.round(Number((b as ErfolgsBonus | null)?.betrag) * 100) / 100;
    if (!ERFOLGS_ZIELE.includes(ziel as ErfolgsZiel) || !(betrag > 0) || !Number.isFinite(betrag) || liste.some((x) => x.ziel === ziel)) continue;
    liste.push({ ziel: ziel as ErfolgsZiel, betrag });
    if (liste.length >= ERFOLGS_BONI_MAX) break;
  }
  return liste;
}

/**
 * Was ihm die Boni an Festgehalt wert sind (C). Weiche Bremse: je groesser der Bonus-Anteil, desto weniger zaehlt jeder weitere;
 * mehr als 80 % seines Gehalts werden es nie.
 */
export function erfolgsRabattC(boni: ErfolgsBonus[], rang: number, ehr: number, gehalt: number): number {
  if (!(gehalt > 0)) return 0;
  const erwartet = boni.reduce((s, b) => s + erfolgsChance(b.ziel, rang) * b.betrag, 0) * ehrgeizGewicht(ehr);
  const grenze = 0.8 * gehalt;
  return grenze * (1 - Math.exp(-erwartet / grenze));
}

export type ErfolgsAnsicht = {
  ziele: Array<{ ziel: ErfolgsZiel; chance: number }>;
  /** Uebliches Gehalt: Massstab fuer Regler und Faktor. */
  gehalt: number;
  /** Um so viel sinkt sein Festgehalt etwa (C), und derselbe Wert als Faktor. */
  rabatt: number;
  faktor: number;
};
