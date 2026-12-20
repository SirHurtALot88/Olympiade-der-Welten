/**
 * VERTRAGSLOSE BIETEN SICH SELBST AN (20.12., Doku `docs/regeln/gehalts-markt.md`, Stempel `lib/resolve/vertragslose-angebot.ts`). Rein, ohne Spielstand.
 *
 * Chris 20.12.: „Ein 30-Millionen-Spieler, der ein normales Gehalt verlangt, kommt wahrscheinlich trotzdem unter; den Ersten Saison-Ende warten wir ab.
 * Wenn die Spieler merken, dass Teams kein Interesse an ihnen haben, bieten sie sich selbst an. Es gibt Angebote, und mal einigt man sich nicht: das Team,
 * das am meisten bietet, kriegt den Zuschlag theoretisch, kann sich in der Praxis aber nicht mit dem Spieler einigen.“ Alles weich, nichts hart gedeckelt:
 *
 *  1. WARTEN: je besser der Spieler, desto laenger wartet er, bevor er sich anbietet (Marktwert 30 etwa zwei Fenster, ab 60 gegen drei). Ein Fenster ist
 *     Saisonmitte oder Saisonwechsel. Nach einer gescheiterten Einigung wartet er je Fehlschlag ein Fenster weniger.
 *  2. SELBSTANGEBOT: wer nach der Wartezeit frei ist, bietet sich Teams an, die zu ihm passen (Leistung gegen den eigenen Kader, bezahlbar, nicht weit unter
 *     seinem Anspruch). Je besser die Passung, desto eher kommt es an; bei unseren Teams als Postfach-Meldung, bei Auslandsklubs als Gehaltsabschlag in der
 *     Kaufentscheidung (`lib/schatten/schatten-kern.ts`).
 *  3. EINIGUNG: das Hoechstgebot bekommt den Spieler nicht automatisch. Die Chance faellt weich, wenn seine Forderung ueber der Zahlungsbereitschaft des
 *     Klubs liegt, wenn der Klub weniger Prestige hat, als er will, und bei Geldsinnigen. Der Wurf ist aus Spieler, Klub und Fenster abgeleitet (gleiche Eingabe,
 *     gleiches Ergebnis; kein Würfel im Hintergrund).
 *
 * Alle Zahlen stehen in `SELBST_ANGEBOT` (eine Stelle zum Drehen).
 */

export const SELBST_ANGEBOT = {
  /** Wartefenster = wartenMax × (1 − e^(−(MW − wartenAb) / wartenSkala)): MW 20 etwa 1, MW 30 etwa 2, MW 40 etwa 2, MW 60 etwa 3 (weich saettigend, kein harter Deckel). */
  wartenMax: 3,
  wartenAb: 12,
  wartenSkala: 20,
  /** Passung (0 bis 1): Leistung gegen den sechstbesten Spieler des Klubs, Bezahlbarkeit, Prestige. Unter `passungAb` wird nichts angeboten. */
  passungAb: 0.3,
  /** Leistung: ab MW = 0,85 × (sechstbester) steigt die Passung, bei 1,15 × ist sie voll; ein Klub mit Luecke im Kader (unter 12) passt immer. */
  leistungUnten: 0.85,
  leistungOben: 1.15,
  /** Bezahlbarkeit: Forderung ÷ Zahlungsbereitschaft bis 1,0 voll, danach faellt sie ueber `preisSpanne` auf 0. */
  preisSpanne: 0.25,
  /** Prestige: liegt der Anspruch des Spielers mehr als `prestigeSpanne` ueber dem Prestige des Klubs, passt der Klub nicht. */
  prestigeSpanne: 0.35,
  /** Einigung (logistisch): Basischance 94 %, minus je 1,0 Ueberhang der Forderung ueber 90 % der Zahlungsbereitschaft, minus Reiz, minus Geldsinn. */
  einigungBasis: 0.94,
  einigungPreis: 2.5,
  einigungPreisAb: 0.9,
  einigungReiz: 2.0,
  einigungGeldsinn: 0.6,
} as const;

const klemme = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Wie viele Fenster ein Spieler dieses Marktwerts nach dem Freiwerden wartet, ehe er sich anbietet (ganze Zahl, weich nach oben saettigend). */
export function wartefensterFuer(marktwert: number): number {
  if (!(marktwert > SELBST_ANGEBOT.wartenAb)) return 0;
  return Math.round(SELBST_ANGEBOT.wartenMax * (1 - Math.exp(-(marktwert - SELBST_ANGEBOT.wartenAb) / SELBST_ANGEBOT.wartenSkala)));
}

export type AngebotsLage = {
  marktwert: number;
  /** Fenster, die er seit dem Freiwerden schon vergeblich gewartet hat (jedes Fensterende ohne Vertrag zaehlt eins). */
  fensterFrei: number;
  /** Gescheiterte Einigungen bisher. */
  gescheitert: number;
};

/** Bietet er sich in diesem Fenster selbst an? Nach `wartefensterFuer` minus gescheiterter Einigungen. */
export function bietetSichAn(lage: AngebotsLage): boolean {
  const wartezeit = Math.max(0, wartefensterFuer(lage.marktwert) - Math.max(0, lage.gescheitert));
  return lage.fensterFrei >= Math.max(1, wartezeit);
}

export type PassungEingabe = {
  marktwert: number;
  /** Marktwert des sechstbesten Spielers des Klubs (0 ohne Kader). */
  sechsterMw: number;
  kaderGroesse: number;
  /** Heutige Forderung dieses Spielers an diesen Klub geteilt durch die Zahlungsbereitschaft des Klubs. */
  preisVerhaeltnis: number;
  /** Anspruch des Spielers (Rang in der Welt, 0 bis 1) und Prestige des Klubs (0 bis 1). */
  anspruch01: number;
  prestige01: number;
};

/** Passung 0 bis 1 (0 = passt nicht). Das geometrische Mittel aus Leistung, Bezahlbarkeit und Prestige, damit eine schlechte Seite die anderen nicht ausgleicht. */
export function passungFuer(e: PassungEingabe): number {
  const leistung =
    e.kaderGroesse < 12 || e.sechsterMw <= 0
      ? 1
      : klemme((e.marktwert / e.sechsterMw - SELBST_ANGEBOT.leistungUnten) / (SELBST_ANGEBOT.leistungOben - SELBST_ANGEBOT.leistungUnten), 0, 1);
  const preis = e.preisVerhaeltnis <= 1 ? 1 : klemme(1 - (e.preisVerhaeltnis - 1) / SELBST_ANGEBOT.preisSpanne, 0, 1);
  const prestige = klemme(1 - Math.max(0, e.anspruch01 - e.prestige01) / SELBST_ANGEBOT.prestigeSpanne, 0, 1);
  if (leistung <= 0 || preis <= 0 || prestige <= 0) return 0;
  return Math.pow(leistung, 0.4) * Math.pow(preis, 0.4) * Math.pow(prestige, 0.2);
}

export type EinigungEingabe = {
  /** Forderung ÷ Zahlungsbereitschaft des Klubs (1 = gerade bezahlbar). */
  preisVerhaeltnis: number;
  /** Reiz des Klubs (Anspruch ueber Prestige, 0 = nichts; `klubReizFuer`, kann negativ sein). */
  reiz: number;
  /** Geldsinn 0 bis 1 (0,5 neutral). */
  geldSinn: number;
};

/** Chance, dass sich Spieler und Klub einigen (0 bis 1). Logistisch, ohne harte Grenzen: sehr schlechte Lagen sind selten, aber nie ausgeschlossen. */
export function einigungsChanceFuer(e: EinigungEingabe): number {
  const z0 = Math.log(SELBST_ANGEBOT.einigungBasis / (1 - SELBST_ANGEBOT.einigungBasis));
  const z =
    z0 -
    SELBST_ANGEBOT.einigungPreis * Math.max(0, e.preisVerhaeltnis - SELBST_ANGEBOT.einigungPreisAb) -
    SELBST_ANGEBOT.einigungReiz * Math.max(0, e.reiz) -
    SELBST_ANGEBOT.einigungGeldsinn * (klemme(e.geldSinn, 0, 1) - 0.5);
  return 1 / (1 + Math.exp(-z));
}

/** Deterministischer Wurf 0 bis 1 aus einem Schluessel (FNV-1a, danach gemischt): gleiche Eingabe, gleiches Ergebnis. */
export function wurfAus(schluessel: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < schluessel.length; i++) {
    h ^= schluessel.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Die Einigung gelingt, wenn der Wurf unter der Chance liegt. */
export function einigungGelingt(chance: number, schluessel: string): boolean {
  return wurfAus(schluessel) < chance;
}

/** Gehaltsfaktor, den ein Klub fuer einen sich anbietenden Spieler rechnet: seine heutige Forderung geteilt durch die Forderung bei Freiwerden (höchstens 1). */
export function angebotsAbschlagFuer(normal: number, jetzt: number): number {
  if (!(normal > 0) || !(jetzt > 0)) return 1;
  return Math.min(1, jetzt / normal);
}
