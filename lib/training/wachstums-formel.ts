/**
 * WACHSTUMSFORMEL (22.12., Stempel `wachstumsFormel`, Doku `docs/regeln/wachstums-formel.md`). Rein, ohne Spielstand.
 *
 * Chris, 22.12.: "Leistung und Training [bringen] ungefaehr das Gleiche und Talent, Potenzial und das Alter [sind] quasi ein Multiplikator", Alter und Potenzial "losgeloest voneinander":
 *
 *   Zuwachs = (Training + Leistung + Sockel) x Altersfaktor x Potenzialbremse
 *
 *  - Training: leicht, mittel, hart, dazu Wesenszuege, Trainingszentrum und Erschoepfung wie bisher; der Potenzial-Beschleuniger entfaellt.
 *  - Leistung: je Einsatz (die ersten `einsaetzeVoll` der Saison) ein fester Betrag x Guete; die Guete ist der MVS-Rang in der eigenen Marktwert-Klasse (dieselbe Rangliste wie in der Spielerwertung).
 *  - Sockel: kleiner Betrag fuer jeden, auch ohne Team.
 *  - Potenzial: je naeher die Staerke am Potenzial, desto kleiner (je Attribut bremst zusaetzlich wie bisher die Obergrenze des Attributs).
 *  - Der Altersabbau bleibt eine eigene Rechnung.
 *
 * Alle Mengen sind Summe der zwoelf Attribute (12 Punkte = 1 Staerke), die EINE Stelle zum Nachstellen.
 */
export const WACHSTUMS_FORMEL = {
  /** Faktor auf das Trainingsbudget (ersetzt Alters-Fenster und Quellen-Gewicht der Wachstumsbremse). */
  trainingSkala: 1,
  /** Leistung einer Saison bei `einsaetzeVoll` Einsaetzen mit durchschnittlicher Guete. */
  leistungVoll: 9.5,
  einsaetzeVoll: 15,
  /** Guete aus dem MVS-Rang in der eigenen Marktwert-Klasse: Erster 1 + Spanne / 2, Letzter 1 - Spanne / 2, Mitte 1. */
  gueteSpanne: 1.2,
  /** Unter so vielen gewerteten Spielern je Klasse zaehlt der Rang nicht (Guete 1). */
  gueteMinGruppe: 8,
  /** Sockel je Saison, auch ohne Team. */
  sockel: 2.5,
  /**
   * Altersfaktor [Alter, Faktor] je Verlaufstyp (`lib/alter/lebenslauf.ts`), dazwischen linear: Fruehbluehter lernen jung schneller und sind frueher fertig,
   * Spaetzuender starten ruhiger und haben ihre beste Zeit mit 24 bis 27. Alle anderen Typen folgen der Regel (sie unterscheiden sich im Abbau).
   */
  alter: {
    regel: [[18, 1.75], [21, 1.65], [24, 1.55], [26, 1.5], [28, 1.4], [30, 0.75], [32, 0.1], [34, 0.02]],
    fruehbluether: [[18, 2.3], [20, 2.05], [22, 1.6], [24, 1.15], [26, 0.8], [28, 0.45], [30, 0.12], [34, 0.02]],
    spaetzuender: [[18, 1.05], [21, 1.25], [24, 1.65], [27, 1.55], [29, 1.2], [31, 0.65], [33, 0.15], [35, 0.02]],
  } as Record<"regel" | "fruehbluether" | "spaetzuender", ReadonlyArray<readonly [number, number]>>,
  /**
   * NACHWUCHS-SCHUB (29.12., Stempel `nachwuchsSchub`): Faktor auf den Altersfaktor junger Spieler nach Talentart; voll bis `vollBis`, linear auf 1 bis `ausAb`.
   * Breit gestreut: wenige Ausnahmetalente laufen an die Tempogrenze (`tempoStaerke`), die meisten wachsen nur etwas schneller.
   */
  nachwuchs: { vollBis: 23, ausAb: 26, talent: { wunder: 3.6, blitz: 2.8, schnell: 1.8, normal: 1.35, langsam: 1.1, stockend: 1 } as Record<string, number> },
  /**
   * GEGENHALTEN IM ALTER (29.12., Stempel `nachwuchsSchub`): Anteil des ALTERSABBAUS, den Training auffaengt, nach Intensitaet. Nur an gesunden Tagen
   * (verletzte Tage werden nicht gebucht); Einsaetze zaehlen nicht, damit Bankspieler nicht benachteiligt sind. Im Ausland zaehlt das ausgeloste Training.
   */
  gegenhalten: { leicht: 0.05, mittel: 0.1, hart: 0.15 } as Record<"leicht" | "mittel" | "hart", number>,
  /** Lerntempo nach Entwicklungstyp, Teil des Altersfaktors (Mittel ueber die Verteilung 3/7/20/40/20/10 % = 1). */
  lerntempo: { wunder: 1.5, blitz: 1.3, schnell: 1.15, normal: 1, langsam: 0.85, stockend: 0.65 },
  /** Potenzialbremse: voll ab so vielen Staerke-Punkten Luft zum Potenzial, darunter anteilig bis 0 (das Potenzial wird nie erreicht). */
  potenzialSpanne: 8,
  /** Weiche Tempogrenze: hoechstens etwa so viel Staerke (Schnitt der Zwoelf) je Saison. */
  tempoStaerke: 5,
  /** Ausserhalb unserer Kader: Training eines Auslandsklubs (Punkte je Saison) und Zufall (Standardabweichung). */
  welt: { training: 7.5, streuung: 2 },
  /**
   * Stempel `auslandEntwicklung` (28.12.): Sockel und Training eines Auslandsspielers je Saison, VOR Alter, Potenzial und Wesenszuegen, als Verteilung [Anteil, Punkte]
   * wie sie im Kader wirklich ankommt (gemessen am 5-Saisons-Lauf, Kaderspieler bis 27: leicht rund 6, mittel 8, hart 9, dazu Gebaeude, Vorlieben und Tagesform).
   * Jeder Spieler zieht je Saison fest einen Platz in der Verteilung. Ersetzt `welt.training` und den Zufall. Waechter: `tests/ausland-entwicklung-verteilung.test.ts`.
   */
  trainingAuslandVerteilung: [[0, 2.5], [0.1, 4.1], [0.3, 5.6], [0.5, 6.9], [0.7, 8.4], [0.9, 11.6], [0.99, 19.3], [1, 22]] as ReadonlyArray<readonly [number, number]>,
};

/** Sockel und Training eines Auslandsspielers an der Stelle `anteil` (0 bis 1) der Kader-Verteilung, stueckweise linear. */
export function auslandTraining(anteil: number): number {
  const t = WACHSTUMS_FORMEL.trainingAuslandVerteilung;
  const i = t.findIndex(([bis]) => anteil <= bis);
  if (i <= 0) return (i === 0 ? t[0]! : t.at(-1)!)[1];
  const [a0, w0] = t[i - 1]!;
  const [a1, w1] = t[i]!;
  return w0 + ((w1 - w0) * (anteil - a0)) / (a1 - a0);
}

/** Altersfaktor, stueckweise linear, mal Lerntempo. */
export function alterFaktor(alter: number, verlauf: string = "regel", entwicklung: string = "normal"): number {
  const tabelle = WACHSTUMS_FORMEL.alter[verlauf as "fruehbluether" | "spaetzuender"] ?? WACHSTUMS_FORMEL.alter.regel;
  const tempo = WACHSTUMS_FORMEL.lerntempo[entwicklung as keyof typeof WACHSTUMS_FORMEL.lerntempo] ?? 1;
  const i = tabelle.findIndex(([bis]) => alter <= bis);
  if (i === 0) return tabelle[0]![1] * tempo;
  if (i < 0) return tabelle.at(-1)![1] * tempo;
  const [a0, f0] = tabelle[i - 1]!;
  const [a1, f1] = tabelle[i]!;
  return (f0 + ((f1 - f0) * (alter - a0)) / (a1 - a0)) * tempo;
}

/** Nachwuchs-Schub eines Spielers: 1 ab `ausAb`, sonst bis zum Wert seiner Talentart. */
export function nachwuchsSchub(alter: number, entwicklung: string = "normal"): number {
  const { vollBis, ausAb, talent } = WACHSTUMS_FORMEL.nachwuchs;
  const anteil = Math.max(0, Math.min(1, (ausAb - alter) / (ausAb - vollBis)));
  return 1 + ((talent[entwicklung] ?? talent.normal ?? 1) - 1) * anteil;
}

/** Intensitaet eines Auslandsspielers aus seiner Auslosung 0..1 (dieselbe Zahl wie `trainingAuslandVerteilung`; Mischung wie bei den KI-Kadern). */
export function gegenhaltenModusAusland(u: number): "leicht" | "mittel" | "hart" {
  return u < 0.5 ? "leicht" : u < 0.6 ? "mittel" : "hart";
}

/** Potenzialbremse aus der Luft zum Potenzial (Staerke-Punkte): 1 bei viel Luft, 0 am Potenzial. */
export function potenzialFaktor(luecke: number): number {
  return Math.max(0, Math.min(1, luecke / WACHSTUMS_FORMEL.potenzialSpanne));
}

/** Guete aus dem MVS-Rang in der Marktwert-Klasse (`rang` 1 = Bester von `von`); ohne Rang oder bei kleiner Klasse neutral (1). */
export function gueteFaktor(rang: number | null | undefined, von: number): number {
  if (rang == null || von < WACHSTUMS_FORMEL.gueteMinGruppe) return 1;
  const anteil = 1 - (rang - 1) / (von - 1);
  return 1 + WACHSTUMS_FORMEL.gueteSpanne * (anteil - 0.5);
}
