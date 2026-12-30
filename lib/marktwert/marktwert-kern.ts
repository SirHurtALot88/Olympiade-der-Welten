/**
 * MARKTWERT-KERN (21.12., Marktwert-Rework Fassung 2, Konzept `transferwelt/marktwert-rework-fable-20-12.md` Abschnitt 6, Doku `docs/regeln/marktwert.md`).
 *
 * REINE RECHNUNG, haengt an keinem Spielstand (Port von `mw-neu.ts` des Rechenmodells, gleiche Zahlen, gleiche Formeln). Zwei Zahlen statt einer:
 *   Leistungswert (LW) = der heutige `player.marketValue` (Rang je Disziplin), unveraendert; Quelle fuer Gehalt, Lohnklasse, Kaderstaerke.
 *   Marktwert (MW)     = LW x Zukunft (Alter, vom Markt geschaetztes Potenzial, 3 Saisons Blick) x Aufschlag (Wunderkinder unter 24, Stempel `marktwertAufschlag`) x Leistung (+-12 %) x Ruf (-5 bis +15 %).
 * Vertrag, Wechselwunsch, Abgabedruck und Bietgefecht bleiben in der Abloese (`lib/market/abloese-modell.ts`), nicht im Marktwert. Weltfaktor wirkt nie auf den Marktwert.
 *
 * Anker ohne Eichung: ein 26-Jaehriger ohne Luft nach oben, mit normaler Leistung und neutralem Ruf hat MW = LW. Keine harten Deckel (Grundsatz Chris 20.12.): alles Bremsen
 * und Gewichte, die Faktoren multiplizieren sich genau zum Marktwert.
 *
 * Client- und serversicher (keine Server-Importe).
 */

export type MwZahlen = {
  /** Gewicht der kommenden Saisons (heute, +1, +2): der Markt zahlt fuer die naechsten DREI Saisons (Chris 21.12.), jede zaehlt 15 % weniger. */
  horizont: number[];
  /** Erwartetes Wachstum: Anteil der Luecke zum Potenzial, den ein Spieler dieses Alters in einer Saison schliesst (bis Alter, Anteil). Echtes Tempo des Spiels (Modell mit den Spielfunktionen neu7 + Einsatz). */
  wachs: Array<[number, number]>;
  /** Erwarteter Abbau in Rating-Punkten je Saison ab diesem Alter (typischer Verlauf, der Markt kennt den verdeckten Lebenslauf nicht). */
  abbau: Array<[number, number]>;
  /** Wahrscheinlichkeit, dass die Karriere nach der Saison in diesem Alter endet (typisch, nicht je Spieler). */
  ende: Array<[number, number]>;
  /** Wie viel vom wahren Potenzial der Markt in welchem Alter schon sieht (Rest ist Hype). */
  sicht: Array<[number, number]>;
  /** Typische Luecke zum Potenzial je Alter (Start des Hypes). */
  typLuecke: Array<[number, number]>;
  /** Spanne des Hype-Faktors (fest je Spieler): 0,4 bis 1,6 mal die typische Luecke. */
  hype: [number, number];
  /** Exponent auf den Zukunftsfaktor (1 = volle Wirkung, 0 = Alter und Potenzial zaehlen nicht). */
  zukunftGewicht: number;
  /** Gezeigte Leistung: hoechstens +- dieser Anteil. */
  leistungMax: number;
  /** Ruf: Faktor 1 + rufSpanne x (Ruf - rufNull), Ruf 0 bis 1. */
  rufSpanne: number;
  rufNull: number;
  /** Dämpfung je Spieltag: der gezeigte Marktwert geht je Spieltag um diesen Anteil der Luecke auf den Zielwert zu. */
  daempfung: number;
  /** Sprung bei Ereignissen (Talentsprung, Medaille, Rekord, Titel, schwere Verletzung, Wechsel): sofort dieser Anteil der Luecke. */
  sprung: number;
  /** Ein Ziel, das um mindestens diesen Anteil vom gezeigten Wert abweicht (Talentsprung, Einbruch), zaehlt selbst als Ereignis: der Markt reagiert sofort mit `sprung`. */
  sprungSchwelle: number;
  /**
   * ZUKUNFTSAUFSCHLAG (Chris 21.12.: Wunderkinder sind im Football Manager teuer): Faktor 1 + gewicht(Alter) x Ueberhang. Der Ueberhang ist das GESEHENE Potenzial (Staerke plus die
   * Luecke, wie der Markt sie sieht: `sicht` Anteil der wahren Luecke, der Rest ist der feste Hype des Spielers) ueber dem ueblichen Potenzial (`ueblich`, etwa das 65. Perzentil der
   * Jungen). Nur unter 24 (Gewicht 0 ab 24), mit dem Alter abnehmend; Tabellen werden zwischen den Alterspunkten linear verbunden (das Alter gleitet je Spieltag, keine Klippe).
   * Keine Obergrenze: der Aufschlag waechst mit dem Ueberhang.
   */
  aufschlag: {
    sicht: Array<[number, number]>;
    ueblich: Array<[number, number]>;
    gewicht: Array<[number, number]>;
  };
  /**
   * BEKANNTHEIT (Stempel `marktwertNebel`, Chris 21.12.: ein Wunderkind darf nicht schon am Marktwert erkennbar sein): der Markt kennt das Potenzial eines Jungen erst, wenn er ihn gesehen hat.
   * Der Zukunftsaufschlag wirkt nur mit dem Anteil `b` (0 bis 1) der Bekanntheit: Aufschlag gezeigt = 1 + (Aufschlag - 1) x b. Bekanntheit = `grund` + (1 - `grund`) x (1 - exp(-P / tau)), P =
   * Einsaetze x (1 + `leistungGewicht` x gute Leistung) + `rufGewicht` x Ruf ueber neutral. `tau` ist in Saisons (ein Einsatz je Spieltag): nach einer Saison etwa 63 %, nach zwei etwa 86 %. Keine harte Klammer.
   */
  bekanntheit: { grund: number; tauSaisons: number; leistungGewicht: number; rufGewicht: number };
};

export const MW_ZAHLEN: MwZahlen = {
  horizont: [1, 0.85, 0.72],
  // Fassung 2c (Chris 21.12.: Entfaltung x 1,5): Tempo aus dem Modell-Lauf mit dem Faktor. Ohne ihn (Stand neu7): 18: 0,075 ... 26: 0,023.
  wachs: [[18, 0.102], [19, 0.087], [20, 0.077], [21, 0.065], [22, 0.056], [23, 0.05], [24, 0.033], [25, 0.029], [26, 0.022], [99, 0]],
  abbau: [[26, 0], [29, 0.1], [32, 0.45], [33, 0.75], [34, 1.0], [35, 1.3], [99, 1.5]],
  ende: [[26, 0], [29, 0.012], [31, 0.033], [32, 0.064], [33, 0.096], [34, 0.15], [35, 0.215], [36, 0.26], [37, 0.32], [38, 0.34], [39, 0.39], [99, 1]],
  sicht: [[18, 0.3], [19, 0.4], [20, 0.5], [21, 0.6], [22, 0.7], [23, 0.8], [24, 0.9], [99, 1]],
  typLuecke: [[19, 15], [21, 10], [23, 8], [26, 6], [29, 5], [99, 3]],
  hype: [0.4, 1.6],
  zukunftGewicht: 1,
  leistungMax: 0.12,
  rufSpanne: 0.2,
  rufNull: 0.25,
  daempfung: 0.2,
  sprung: 0.5,
  sprungSchwelle: 0.15,
  // Eichung (Abbild 21.12., Messskript `scripts/marktwert-aufschlag-tabelle.ts`): gesehenes Potenzial der Jungen im Abbild Median 67, 75. Perzentil 72, 90. Perzentil 75 (fast gleich fuer 18 bis 23).
  // Staerke 51, 18 Jahre: Potenzial 80 etwa x1,7, Potenzial 95 etwa x3,0, Potenzial 99 etwa x3,4; Median der Jungen x1,0.
  aufschlag: {
    sicht: [[18, 0.7], [19, 0.75], [20, 0.8], [21, 0.85], [22, 0.9], [23, 0.95], [99, 1]],
    ueblich: [[18, 70], [99, 70]],
    gewicht: [[18, 0.125], [19, 0.11], [20, 0.095], [21, 0.075], [22, 0.055], [23, 0.035], [24, 0]],
  },
  // Ohne Einsatz kennt der Markt 8 % des Aufschlags (Pot 99, 18 J.: x3,39 -> x1,19); eine Saison Einsaetze 63 %, zwei Saisons 86 %. Gute Leistung beschleunigt um bis zur Haelfte, Ruf (bis M7 neutral) zaehlt wie Einsaetze.
  bekanntheit: { grund: 0.08, tauSaisons: 1, leistungGewicht: 0.5, rufGewicht: 6 },
};

/**
 * UNSICHERES POTENZIAL (29.12., Stempel `potenzialUnsicher`): die Wachstumstabelle verdoppelt (Chris: Blick bleibt bei drei Saisons, Talente rund 7 % teurer).
 * Nur der Blick nach vorn; das Schwung-Mass (`marktTempoFuer`) bleibt an der alten Tabelle.
 */
export const MW_ZAHLEN_UNSICHER: MwZahlen = { ...MW_ZAHLEN, wachs: MW_ZAHLEN.wachs.map(([alter, anteil]) => [alter, anteil * 2] as [number, number]) };

export const stufe = (tabelle: Array<[number, number]>, alter: number) => (tabelle.find((z) => alter <= z[0]) ?? tabelle[tabelle.length - 1]!)[1];

/** Linear zwischen den Alterspunkten einer Tabelle (vor dem ersten und nach dem letzten Punkt gilt der Randwert). */
const zwischen = (tabelle: Array<[number, number]>, alter: number) => {
  const erster = tabelle[0]!;
  if (alter <= erster[0]) return erster[1];
  for (let i = 1; i < tabelle.length; i++) {
    const [a1, w1] = tabelle[i]!;
    if (alter <= a1) {
      const [a0, w0] = tabelle[i - 1]!;
      return w0 + ((w1 - w0) * (alter - a0)) / Math.max(1e-9, a1 - a0);
    }
  }
  return tabelle[tabelle.length - 1]![1];
};

/**
 * Kurve Staerke (Gesamtwert) -> Leistungswert aus der Welt: sortierte Staerken gegen sortierte Leistungswerte (Quantil-Abbildung), dazwischen linear, ueber dem Besten leicht
 * weiter (exp 0,06 je Punkt). Monoton. Leere Liste: Konstante 0.
 */
export function baueLwKurve(punkte: ReadonlyArray<{ staerke: number; lw: number }>): (staerke: number) => number {
  const n = punkte.length;
  if (n === 0) return () => 0;
  const sortR = punkte.map((p) => p.staerke).sort((a, b) => a - b);
  const sortM = punkte.map((p) => p.lw).sort((a, b) => a - b);
  return (rating: number) => {
    if (rating <= sortR[0]!) return sortM[0]!;
    if (rating >= sortR[n - 1]!) return sortM[n - 1]! * Math.exp(0.06 * (rating - sortR[n - 1]!));
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (sortR[m]! <= rating) lo = m;
      else hi = m;
    }
    const f = (rating - sortR[lo]!) / Math.max(1e-9, sortR[hi]! - sortR[lo]!);
    return sortM[lo]! + f * (sortM[hi]! - sortM[lo]!);
  };
}

/** Die Luecke zum Potenzial, wie der MARKT sie schaetzt: je aelter der Spieler, desto mehr Wahrheit, der Rest ist Hype (fest je Spieler, `hype01` 0 bis 1). */
export function marktLueckeFuer(e: { alter: number; wahreLuecke: number; hype01: number }, Z: MwZahlen = MW_ZAHLEN): number {
  const s = stufe(Z.sicht, e.alter);
  const hype = stufe(Z.typLuecke, e.alter) * (Z.hype[0] + (Z.hype[1] - Z.hype[0]) * e.hype01);
  return s * Math.max(0, e.wahreLuecke) + (1 - s) * hype;
}

/**
 * ZUKUNFTSAUFSCHLAG: 1 fuer alle ab 24 und fuer Junge mit ueblichem Potenzial; darueber waechst er mit dem Ueberhang des gesehenen Potenzials (Wunderkinder). Der Markt sieht die wahre
 * Luecke nur zum Teil (`aufschlag.sicht`), der Rest ist der feste Hype des Spielers (`hype01`): so verraet der genaue Marktwert das Potenzial nicht exakt.
 */
export function aufschlagFaktorFuer(e: { alter: number; rating: number; wahreLuecke: number; hype01: number; bekanntheit?: number }, Z: MwZahlen = MW_ZAHLEN): number {
  const gewicht = zwischen(Z.aufschlag.gewicht, e.alter);
  if (!(gewicht > 0)) return 1;
  const s = zwischen(Z.aufschlag.sicht, e.alter);
  const hype = zwischen(Z.typLuecke, e.alter) * (Z.hype[0] + (Z.hype[1] - Z.hype[0]) * e.hype01);
  const luecke = s * Math.max(0, e.wahreLuecke) + (1 - s) * hype;
  const ueberhang = Math.max(0, e.rating + luecke - zwischen(Z.aufschlag.ueblich, e.alter));
  // Bekanntheit (Stempel `marktwertNebel`): der Markt sieht nur den bekannten Teil des Aufschlags; ohne Angabe (alter Weg) voll.
  const sichtbar = e.bekanntheit == null || !Number.isFinite(e.bekanntheit) ? 1 : Math.max(0, e.bekanntheit);
  return 1 + gewicht * ueberhang * sichtbar;
}

/**
 * BEKANNTHEIT eines Spielers (0 bis 1, Stempel `marktwertNebel`): wie viel vom Zukunftsaufschlag der Markt schon sieht. `einsaetze` = Spieltage mit Einsatz (ganze Laufbahn), `leistung` = gezeigte Leistung
 * (-1 bis +1, nur gute Leistung beschleunigt), `ruf` (0 bis 1, 0,25 neutral), `tage` = Spieltage einer Saison. Ohne Einsatz und Ruf: `grund`; waechst ueber etwa ein bis zwei Saisons gegen 1.
 */
export function bekanntheitFuer(e: { einsaetze: number; leistung: number; ruf: number; tage: number }, Z: MwZahlen = MW_ZAHLEN): number {
  const B = Z.bekanntheit;
  const gut = Math.max(0, weichUeberEins(e.leistung));
  const punkte = Math.max(0, e.einsaetze) * (1 + B.leistungGewicht * gut) + B.rufGewicht * Math.max(0, e.ruf - Z.rufNull);
  const tau = Math.max(1, B.tauSaisons * Math.max(1, e.tage));
  return B.grund + (1 - B.grund) * (1 - Math.exp(-punkte / tau));
}

/** Erwarteter Wert der naechsten Saisons (roh). `lwVon` = Leistungswert-Kurve ueber die Staerke. */
function zukunftRoh(alter: number, rating: number, luecke: number, lwVon: (rating: number) => number, Z: MwZahlen, tempo = 1): number {
  let r = rating;
  let rest = luecke;
  let lebt = 1;
  let summe = 0;
  for (let t = 0; t < Z.horizont.length; t++) {
    if (t > 0) {
      const a = alter + t - 1;
      const plus = Math.min(1, stufe(Z.wachs, a) * tempo) * rest;
      r += plus - stufe(Z.abbau, a);
      rest -= plus;
      lebt *= 1 - stufe(Z.ende, a);
    }
    summe += Z.horizont[t]! * lebt * lwVon(Math.max(1, r));
  }
  return summe;
}

/** Zukunftsfaktor: 1 fuer einen 26-Jaehrigen ohne Luecke mit derselben Staerke; darueber Talente, darunter Alte. */
export function zukunftsFaktorFuer(e: { alter: number; rating: number; marktLuecke: number; tempo?: number; lwVon: (rating: number) => number }, Z: MwZahlen = MW_ZAHLEN): number {
  const ich = zukunftRoh(e.alter, e.rating, e.marktLuecke, e.lwVon, Z, e.tempo ?? 1);
  const bezug = zukunftRoh(26, e.rating, 0, e.lwVon, Z);
  // Leere Spielerwelt (Kurve 0) oder Bezug 0: kein Zukunftsurteil moeglich, der Leistungswert traegt allein (nie Marktwert 0).
  if (!(bezug > 1e-9) || !Number.isFinite(ich)) return 1;
  return Math.pow(ich / Math.max(1e-9, bezug), Z.zukunftGewicht);
}

/**
 * Schwung (oeffentlich sichtbar): Wer in der letzten Saison einen grossen Teil seiner Luecke geschlossen hat, dem traut der Markt auch kuenftig mehr Tempo zu.
 * `zuwachs` = Rating-Punkte der letzten Saison (null = noch keine Saison gesehen). Ergebnis ist ein Faktor auf das erwartete Wachstum (1 = ueblich).
 */
export function marktTempoFuer(e: { zuwachs: number | null; marktLuecke: number; alter: number }, Z: MwZahlen = MW_ZAHLEN): number {
  if (e.zuwachs == null) return 1;
  const ueblich = stufe(Z.wachs, e.alter - 1);
  if (ueblich <= 0) return 1;
  const z = Math.max(0, e.zuwachs);
  const anteil = z / Math.max(1, z + e.marktLuecke);
  return 0.5 + (0.5 * anteil) / ueblich;
}

/** Weiche Bremse statt Klammer (Grundsatz keine harten Deckel): bis +-1 linear, darueber waechst die Wirkung nur noch mit dem Logarithmus (2 -> 1,69; 4 -> 2,39), ohne Obergrenze. */
export const weichUeberEins = (x: number) => (Math.abs(x) <= 1 ? x : Math.sign(x) * (1 + Math.log(Math.abs(x))));

/** Leistungsfaktor (Fassung 2c): als Malnehmer gebaut (1,12 hoch Leistung), kann nie unter null fallen; +1 = +12 %, -1 = -11 %. `leistung` -1 (spielt nicht oder schwach) bis +1 (ueberragend), darueber weich. */
export const leistungsFaktorFuer = (leistung: number, Z: MwZahlen = MW_ZAHLEN) => Math.pow(1 + Z.leistungMax, weichUeberEins(leistung));

/** Ruf-Faktor: Ruf 0 = keine Erfolge (natuerlicher Nullpunkt), 1 = Legende, darueber weich weiter (keine Obergrenze); 0,25 = neutral. */
export const rufFaktorFuer = (ruf: number, Z: MwZahlen = MW_ZAHLEN) => 1 + Z.rufSpanne * (weichUeberEins(Math.max(0, ruf)) - Z.rufNull);

export type MwTeile = { zukunft: number; aufschlag: number; leistung: number; ruf: number; ziel: number };

/** Ziel-Marktwert mit den drei Faktoren (Anker ohne Eichung: Faktoren multiplizieren sich genau zum Wert). */
export function marktwertTeileFuer(
  e: { lw: number; alter: number; rating: number; marktLuecke: number; tempo?: number; leistung: number; ruf: number; lwVon: (rating: number) => number; aufschlag?: number },
  Z: MwZahlen = MW_ZAHLEN,
): MwTeile {
  const zukunft = zukunftsFaktorFuer(e, Z);
  const aufschlag = e.aufschlag != null && Number.isFinite(e.aufschlag) ? Math.max(0, e.aufschlag) : 1;
  const leistung = leistungsFaktorFuer(e.leistung, Z);
  const ruf = rufFaktorFuer(e.ruf, Z);
  return { zukunft, aufschlag, leistung, ruf, ziel: e.lw * zukunft * aufschlag * leistung * ruf };
}

/** Daempfung je Spieltag: der gezeigte Marktwert geht um `anteil` der Luecke auf den Zielwert zu (Ereignis: `Z.sprung`). */
export const gedaempft = (alt: number, ziel: number, anteil = MW_ZAHLEN.daempfung) => alt + anteil * (ziel - alt);
