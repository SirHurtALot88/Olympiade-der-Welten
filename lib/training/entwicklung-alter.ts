/**
 * ENTWICKLUNG NEU6: ALTER, TALENTSPRUNG, ALTERSABBAU (Konzept /mnt/project-files/alter/konzept.md Abschnitte 4 bis 6, Scheibe A2).
 *
 * Reine Zahlen und Rechenbausteine, ohne Spielstand-Zugriff (der Aufrufer reicht Lebenslauf und Werte herein). Gilt nur beim Stempel
 * `entwicklungsRegel = "neu6"` (`lib/resolve/entwicklung-regel.ts`) UND vorhandenem Lebenslauf (`alterRegel`); sonst rechnet alles wie "neu5".
 *
 * Zwei Zusaetze zur Entwicklung je Spieltag (beide in Netto-Punkten der Summe der zwoelf Attribute):
 *   ENTFALTUNG (Wachstum)  junge Spieler mit Luft zum Potenzial legen zu: Rate nach Entwicklungstyp x Alters-Fenster x Luft (Gesamtwert) x 7,1
 *                          Netto je Gesamtwert-Punkt x Eichfaktor K, gleichmaessig auf die Spieltage verteilt, je Attribut nach dessen Luft zur Obergrenze.
 *   ALTERSABBAU            ab dem Abbaustart des Spielers: Tempo (Anteil des Gesamtwerts je Saison, steigt je Abbaujahr) x Gesamtwert x 7,1, Koerper zuerst.
 * Dazu der Saison-Deckel nach Alter (40 / 30 / 20) und ein weiterer Boden (-35) fuer Spieler im Abbau.
 *
 * Eichung: `ENTFALTUNG_K` ist der einzige Regler (Rechenmodell `scripts/modell-entwicklung-neu6.ts`, Doku `docs/design/entwicklung-neu6-20-12.md`).
 */
import type { PlayerGeneratorAttributeName, PlayerLifecycleRecord } from "@/lib/data/olyDataTypes";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";

/** Ein Gesamtwert-Punkt entspricht etwa so vielen Netto-Punkten der zwoelf Attribute (Messung 23.11., Konzept Abschnitt 2). */
export const NETTO_JE_GESAMTWERT = 7.1;

/** Eichfaktor der Entfaltung (Rechenmodell 20.12.: K 0,30 haelt den Schnitt der Teams bei etwa +0,5; Konzept nannte 0,45). */
export const ENTFALTUNG_K = 0.3;

/** Anteil der Restluecke (Gesamtwert) je Saison bei Alters-Fenster 1,0, vor K. Chris' Verteilung 3/7/20/40/20/10 %. */
export const ENTFALTUNG_RATE: Readonly<Record<PlayerLifecycleRecord["entwicklung"], number>> = {
  wunder: 0.9,
  blitz: 0.4,
  schnell: 0.2,
  normal: 0.1,
  langsam: 0.045,
  stockend: 0.012,
};

/** Verschiebung des Wachstumsfensters je Verlaufstyp in Jahren (Fruehbluehter schliesst frueher, Spaetzuender spaeter). */
const FENSTER_VERSCHIEBUNG: Readonly<Record<PlayerLifecycleRecord["verlauf"], number>> = {
  regel: 0,
  fruehbluether: -3,
  fruehabbau: 0,
  spaetzuender: 3,
  dauerlaeufer: 0,
};

/** Alters-Fenster des Wachstums: bis 20 voll, danach abnehmend, ab 30 zu. `verlauf` verschiebt das Fenster. */
export function ALTERS_FENSTER(alter: number, verlauf: PlayerLifecycleRecord["verlauf"] = "regel"): number {
  const a = alter - FENSTER_VERSCHIEBUNG[verlauf];
  if (a <= 20) return 1;
  if (a <= 23) return 0.8;
  if (a <= 26) return 0.45;
  if (a <= 29) return 0.18;
  return 0;
}

/** Saison-Deckel nach Alter (Netto-Summe der zwoelf Attribute): bis 21 Jahre 40, 22 bis 23 Jahre 30, ab 24 Jahre 20 (wie "neu5"). */
export function DECKEL_NACH_ALTER(alter: number): number {
  if (alter <= 21) return 40;
  if (alter <= 23) return 30;
  return 20;
}

/** Boden fuer Spieler im Abbau (Netto je Saison, Konzept Beschluss 19.12.). Alle anderen behalten die weiche Bremse von "neu5" (-10 bis -16). */
export const ALTERSABBAU_BODEN = -35;

/**
 * ABBAU JE SAISON (PM-Review 19.12. 23:20: nicht alle ab 30 gleich hart, manche halten sich, steiler erst ab etwa 33).
 * Netto = ABBAU_ANTEIL x Tempo des Spielers (Anteil des Gesamtwerts) x Gesamtwert x 7,1 x Jahres-Faktor x Alters-Faktor x Streuung.
 *   Jahres-Faktor  waechst mit jedem Abbaujahr (1 + 0,35 je Jahr).
 *   Alters-Faktor  bis 32 Jahre 1, dann steiler: 33 = 1,3, 34 = 1,6, ab 35 = 2,0.
 *   Streuung       je Spieler und Saison fest gewuerfelt (`altersAbbauStreuung`): rund 15 % halten sich (0,2), der Rest 0,35 bis 1,75.
 */
export const ABBAU_ANTEIL = 0.33;
const ABBAU_JAHRES_ZUWACHS = 0.35;

export function abbauAltersFaktor(alter: number): number {
  if (alter <= 32) return 1;
  if (alter === 33) return 1.3;
  if (alter === 34) return 1.6;
  return 2;
}

/** Streuung des Abbaus aus einer Zahl z in [0,1): 15 % halten sich, der Rest breit und nach oben offen (Mittel etwa 0,9). */
export function altersAbbauStreuung(z: number): number {
  if (z < 0.15) return 0.2;
  const u = (z - 0.15) / 0.85;
  return 0.35 + 1.4 * Math.pow(u, 1.4);
}

/** Zahl in [0,1) aus Spieler und Saison (fest, damit Buchung, Vorschau und Prognose dasselbe sehen). */
export function altersZufall(playerId: string, saisonId: string, salz: string): number {
  let h = 2166136261;
  const text = `${salz}:${playerId}:${saisonId}`;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/**
 * Altersabbau einer Saison in Netto-Punkten (>= 0). Null vor dem Abbaustart und nach dem Karriereende (die Wiedergeburt A4 fehlt noch; ein
 * Ausgedienter bleibt auf seinem Stand). Boden: `ALTERSABBAU_BODEN`.
 */
export function altersAbbauSaisonNetto(input: {
  alter: number;
  abbauStart: number;
  karriereEnde: number;
  tempo: number;
  gesamtwert: number;
  streuung: number;
}): number {
  if (input.alter < input.abbauStart || input.alter > input.karriereEnde) return 0;
  const jahre = input.alter - input.abbauStart;
  const netto =
    ABBAU_ANTEIL *
    input.tempo *
    input.gesamtwert *
    NETTO_JE_GESAMTWERT *
    (1 + ABBAU_JAHRES_ZUWACHS * jahre) *
    abbauAltersFaktor(input.alter) *
    input.streuung;
  return Math.min(-ALTERSABBAU_BODEN, Math.max(0, netto));
}

/** Entfaltung (Wachstum) einer Saison in Netto-Punkten (>= 0), vor dem Saison-Deckel. `luecke` = Potenzial minus Gesamtwert. */
export function entfaltungSaisonNetto(input: {
  alter: number;
  entwicklung: PlayerLifecycleRecord["entwicklung"];
  verlauf: PlayerLifecycleRecord["verlauf"];
  luecke: number;
}): number {
  const fenster = ALTERS_FENSTER(input.alter, input.verlauf);
  if (fenster <= 0 || input.luecke <= 0) return 0;
  const netto = ENTFALTUNG_K * ENTFALTUNG_RATE[input.entwicklung] * fenster * input.luecke * NETTO_JE_GESAMTWERT;
  return Math.min(netto, DECKEL_NACH_ALTER(input.alter));
}

/**
 * Gewicht je Attribut im Altersabbau (1,0 = Grundsatz). Koerper zuerst, Kopf bleibt. Will und Determination steigen im Konzept leicht weiter
 * (-0,15 / -0,1); hier 0, damit der Abbau nie Zuwachs bucht.
 */
export const ABBAU_GEWICHT_JE_ATTRIBUT: Readonly<Record<PlayerGeneratorAttributeName, number>> = {
  power: 1.6,
  speed: 1.6,
  stamina: 1.5,
  health: 1.2,
  dexterity: 1.2,
  torment: 0.8,
  spirit: 0.5,
  awareness: 0.5,
  charisma: 0.4,
  intelligence: 0.1,
  will: 0,
  determination: 0,
} as Readonly<Record<PlayerGeneratorAttributeName, number>>;

type Attribute = Partial<Record<PlayerGeneratorAttributeName, number>>;

/** Gesamtwert (OVR der Trainingsseite) aus den zwoelf Attributen, wie `rating` aus den Kernwerten (`computeCurrentAbilityScore`). */
export function gesamtwertAusAttributen(w: Attribute): number {
  const z = (a: PlayerGeneratorAttributeName) => w[a] ?? 0;
  return (
    computeCurrentAbilityScore({
      pow: (z("power") + z("health") + z("stamina")) / 3,
      spe: (z("speed") + z("dexterity") + z("awareness")) / 3,
      men: (z("intelligence") + z("awareness") + z("determination") + z("will")) / 4,
      soc: (z("charisma") + z("spirit") + z("torment")) / 3,
    }) ?? 0
  );
}

/**
 * Verteilt einen Entfaltungs-Zuwachs (>= 0) nach der Luft zur Obergrenze je Attribut (`deckel` - `wert`); nie ueber die Obergrenze.
 * Ohne Luft gibt es nichts.
 */
export function verteileEntfaltung(netto: number, wert: Attribute, deckel: Attribute): Attribute {
  const luft = (Object.keys(wert) as PlayerGeneratorAttributeName[]).map((a) => [a, Math.max(0, (deckel[a] ?? 99) - (wert[a] ?? 0))] as const);
  const summe = luft.reduce((s, [, l]) => s + l, 0);
  const aus: Attribute = {};
  if (netto <= 0 || summe <= 0) return aus;
  for (const [a, l] of luft) {
    const anteil = Math.min(l, (netto * l) / summe);
    if (anteil > 0) aus[a] = anteil;
  }
  return aus;
}

/** Verteilt einen Altersabbau (>= 0) nach Koerper-Gewicht mal Wert je Attribut: Kraft, Tempo und Ausdauer zuerst, der Kopf kaum. */
export function verteileAltersAbbau(netto: number, wert: Attribute): Attribute {
  const g = (Object.keys(wert) as PlayerGeneratorAttributeName[]).map((a) => [a, (ABBAU_GEWICHT_JE_ATTRIBUT[a] ?? 0) * (wert[a] ?? 0)] as const);
  const summe = g.reduce((s, [, x]) => s + x, 0);
  const aus: Attribute = {};
  if (netto <= 0 || summe <= 0) return aus;
  for (const [a, x] of g) {
    const anteil = (netto * x) / summe;
    if (anteil > 0) aus[a] = Math.min(anteil, Math.max(0, (wert[a] ?? 0) - 1));
  }
  return aus;
}
