/**
 * WACHSTUMSKURVE (22.12., Stempel `wachstumsBremse`, Doku `docs/regeln/wachstums-bremse.md`). Rein, ohne Spielstand.
 * Chris 22.12.: "max target 5 staerke pro season fuer ausnahmetalente 4 sind stark 3 sind gut aber hinten raus muesste es auch mal wieder runter gehen" und
 * "dass der schnitt der reinen attribute nicht 80 irgendwann uebersteigt". Mass ist der ECHTE Schnitt der zwoelf Attribute (Datenbank-Skala), auch in gestreckten Spielen.
 *
 * Jeder Spieler hat eine Zielhoehe aus dem Grundschnitt der Datenbank, der Talentart und (nur Ausnahmetalente) dem Potenzial; sie bleibt unter `ende`; in der Buchung kommt der Schnitt damit nicht dauerhaft ueber 80. Vom Zuwachs aus Training und
 * Einsatz kommt der Anteil `q` aus dem Abstand zur Zielhoehe an: viel Training bringt anteilig mehr, nahe an der Zielhoehe wird es wenig. Darueber liegt eine weiche Grenze
 * beim Tempo je Saison (Talent und Zielhoehe: etwa 3 gut, 4 stark, 5 Ausnahme), kein Deckel. Der Altersabbau bleibt der von "neu8".
 */
export const WACHSTUMS_KURVE = {
  /**
   * Zielhoehe = Grundschnitt x Foerderung x Talent + `aufstieg` x (`aufstiegBis` - Grundschnitt) fuer schwache Grundwerte, ab `weichAb` weich gegen `ende`.
   * `ende` = `absolut` (Chris, 22.12.: "ok sagen wir 78 ist im AVG die absolute grenze"): die Kurve flacht davor von selbst aus, `absolut` ist zusaetzlich die Sicherung.
   */
  ziel: { aufstieg: 0.3, aufstiegBis: 60, weichAb: 73, ende: 78 },
  absolut: 78,
  /** Foerderung nach Einsatzquote [Quote, Faktor auf den Grundschnitt], alle mal `hebung` (der eine Regler fuer die Hoehe der Spitze und der Welt): wer oft spielt, kommt hoeher hinaus. Voll ab Quote 0,7, also ab etwa 15 von 20 Spieltagen (Chris, 22.12.: das Maximum muss mit 15 bis 16 Einsaetzen erreichbar sein; die Quote zaehlt 4 Spieltage Liga-Mittel Vorwissen). Ohne Team zaehlt `ohneTeam` (nie schneller als im Kader). */
  foerderung: { punkte: [[0.1, 0.87], [0.57, 1.097], [0.7, 1.2]] as ReadonlyArray<readonly [number, number]>, hebung: 1, ohneTeam: 0.1 },
  /** Ausnahmetalente (Talentart wunder mit Potenzial ab `abPotenzial`): Zielhoehe mindestens `ziel`. */
  ausnahme: { abPotenzial: 90, ziel: 77 },
  /** Ankommender Anteil: (Abstand zur Zielhoehe / `spanne`) hoch `form`, zwischen `rest` (kein Deckel) und `hoechstens`; ab `bisAlter` + 1 nur noch `rest`. */
  anteil: { spanne: 10, form: 1, hoechstens: 1.8, rest: 0.01, bisAlter: 29 },
  /**
   * Weiche Grenze des Tempos (Schnitt je Saison, Talentart obenauf): voll bei Zielhoehe ab `vollAb`, darunter anteilig bis `mindestens`; dazu der Anteil nach Alter [bis Alter, Anteil].
   * Nahe an der Zielhoehe hoechstens `jeAbstand` x Abstand (mindestens `nahMindestens`).
   * Frei bis `frei` x Tempo, dann ausgleitend auf (`frei` + `weite`) x Tempo; darueber bleibt `rest` vom Zuwachs.
   */
  tempo: { jeSaison: 4.5, frei: 0.85, weite: 0.25, rest: 0.02, vollAb: 78, mindestens: 0.7, jeAbstand: 0.8, nahMindestens: 0.3, alter: [[23, 1], [26, 0.8], [Infinity, 0.6]] as ReadonlyArray<readonly [number, number]> },
  /** Talentart: [Faktor auf die Zielhoehe, Faktor auf das Tempo]. */
  talent: { wunder: [1.04, 1.2], blitz: [1.02, 1.1], schnell: [1.01, 1.05], normal: [1, 1], langsam: [0.99, 0.85], stockend: [0.97, 0.7] } as Record<string, readonly [number, number]>,
};

const ATTRIBUTE = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;

/** DAS Mass der Kurve: der schlichte Schnitt der zwoelf Attribute (nicht der Gesamtwert aus `gesamtwertAusAttributen`, der liegt rund 8 Punkte darueber). */
export function reinerSchnitt(werte: Partial<Record<string, number>>): number {
  return ATTRIBUTE.reduce((s, a) => s + (werte[a] ?? 0), 0) / ATTRIBUTE.length;
}

const talentVon = (talent: string | null | undefined): readonly [number, number] => WACHSTUMS_KURVE.talent[talent ?? "normal"] ?? WACHSTUMS_KURVE.talent.normal!;

/** Faktor auf den Grundschnitt nach Einsatzquote (0 bis 1), stueckweise linear. */
export function foerderung(quote: number): number {
  const { punkte, hebung } = WACHSTUMS_KURVE.foerderung;
  const i = punkte.findIndex(([q]) => quote <= q);
  if (i === 0) return punkte[0]![1] * hebung;
  if (i < 0) return punkte.at(-1)![1] * hebung;
  const [q0, f0] = punkte[i - 1]!;
  const [q1, f1] = punkte[i]!;
  return (f0 + ((f1 - f0) * (quote - q0)) / (q1 - q0)) * hebung;
}

/**
 * TRAININGSHAERTE AUF DER KURVE (22.12., Stempel `trainingsHaerte`, Doku `docs/regeln/trainings-haerte.md`). Chris: "training muss gebalanced werden zwischen leicht mittel hart ...
 * es muss sich auch spuerbar auswirken (nicht zu krass)". Die Menge je Modus (`TRAINING_SETPOINTS_JE_SPIELTAG`) reicht dafuer nicht: Spieler weit unter ihrer Zielhoehe deckelt das Tempo,
 * Spieler nahe daran die Zielhoehe. `ziel` verschiebt die Zielhoehe (Punkte Schnitt, nie ueber `absolut`), `tempo` die weiche Tempogrenze. "mittel" ist immer neutral.
 * Muede (Erschoepfung ab `muedeAb`): hartes Training bringt nicht mehr als mittleres, und Schonen kostet auf der Kurve nichts. Der Nachteil von "leicht" wirkt nach Einsatzquote
 * (ab `leichtAb` anteilig, voll ab `leichtVoll`): wer kaum spielt, waechst im Kader weiter nie langsamer als ohne Team.
 */
export const WACHSTUMS_HAERTE = {
  ziel: { leicht: -4, mittel: 0, hart: 3 },
  tempo: { leicht: 0.75, mittel: 1, hart: 1.18 },
  muedeAb: 50,
  leichtAb: 0.1,
  leichtVoll: 0.57,
};

export type HaerteWirkung = { zielPlus: number; tempoFaktor: number };

/** Was die Haerte eines Spieltags an der Kurve aendert. */
export function haerteWirkung(input: { modus: "leicht" | "mittel" | "hart"; muede: boolean; quote: number }): HaerteWirkung {
  const { ziel, tempo, leichtAb, leichtVoll } = WACHSTUMS_HAERTE;
  if (input.muede || input.modus === "mittel") return { zielPlus: 0, tempoFaktor: 1 };
  const staerke = input.modus === "leicht" ? Math.max(0, Math.min(1, (input.quote - leichtAb) / (leichtVoll - leichtAb))) : 1;
  return { zielPlus: ziel[input.modus] * staerke + 0, tempoFaktor: 1 + (tempo[input.modus] - 1) * staerke };
}

/** Die Hoehe, auf die ein Spieler zulaeuft (Schnitt der zwoelf Attribute, immer unter `ende`). `quote` = Einsatzquote. */
export function zielSchnitt(grund: number, talent: string | null | undefined, potenzial: number | null | undefined, quote: number): number {
  const { aufstieg, aufstiegBis, weichAb, ende } = WACHSTUMS_KURVE.ziel;
  const { abPotenzial, ziel: ausnahme } = WACHSTUMS_KURVE.ausnahme;
  const basis = grund * foerderung(quote) * talentVon(talent)[0] + aufstieg * Math.max(0, aufstiegBis - grund);
  const roh = talent === "wunder" && (potenzial ?? 0) >= abPotenzial ? Math.max(basis, ausnahme) : basis;
  return roh <= weichAb ? roh : weichAb + (ende - weichAb) * (1 - Math.exp(-(roh - weichAb) / (ende - weichAb)));
}

/** Was die Kurve einem Spieler fuer die Saison vorgibt. */
export type WachstumsZiel = {
  /** Ankommender Anteil am Zuwachs aus Training und Einsatz. */
  anteil: number;
  /** Weiche Tempogrenze als Netto der zwoelf Attribute je Saison (alte Skala). */
  tempo: number;
  /** Netto der zwoelf Attribute, das bis zur absoluten Grenze noch Platz hat (alte Skala). */
  platz: number;
};

/**
 * Anteil und Tempo einer Saison. `schnitt` und `grund` sind ECHTE Schnitte (Datenbank-Skala). In gestreckten Spielen ist `skala` der Streckungsfaktor der Netto-Budgets und
 * `aufSpielSkala` die Abbildung echter Schnitt -> gespeicherter Schnitt; ohne Streckung fehlen beide Wirkungen (1 und Identitaet).
 */
export function wachstumsZiel(input: { schnitt: number; alter: number; grund: number; talent?: string | null; potenzial?: number | null; quote: number; skala: number; aufSpielSkala?: (echt: number) => number; haerte?: HaerteWirkung; nurTempo?: number }): WachstumsZiel {
  const zu = input.aufSpielSkala ?? ((x: number) => x);
  const netto = (bis: number) => (12 * (zu(bis) - zu(input.schnitt))) / input.skala;
  const platz = Math.max(0, netto(WACHSTUMS_KURVE.absolut));
  // Wachstumsformel (22.12.): Alter und Potenzial bremsen schon die Menge selbst; die Kurve haelt nur das Saisontempo und die absolute Grenze.
  if (input.nurTempo != null) return { anteil: 1, tempo: netto(input.schnitt + input.nurTempo), platz };
  const { spanne, form, hoechstens, rest, bisAlter } = WACHSTUMS_KURVE.anteil;
  const ziel = Math.min(WACHSTUMS_KURVE.absolut, zielSchnitt(input.grund, input.talent, input.potenzial, input.quote) + (input.haerte?.zielPlus ?? 0));
  const abstand = ziel - input.schnitt;
  const anteil = input.alter > bisAlter ? rest : Math.max(rest, Math.min(hoechstens, Math.pow(Math.max(0, abstand) / spanne, form)));
  const { jeSaison, alter, vollAb, mindestens, jeAbstand, nahMindestens } = WACHSTUMS_KURVE.tempo;
  const nachAlter = (alter.find(([bis]) => input.alter <= bis) ?? alter.at(-1)!)[1];
  const nachHoehe = Math.max(mindestens, Math.min(1, ziel / vollAb));
  // Nahe an der Zielhoehe wird auch das Tempo klein, sonst traegt viel Zuwachs (Potenzial 99) glatt darueber hinaus.
  const schnittJeSaison = Math.min(jeSaison * nachAlter * nachHoehe * talentVon(input.talent)[1], Math.max(nahMindestens, jeAbstand * Math.max(0, abstand)));
  return { anteil, tempo: netto(input.schnitt + schnittJeSaison * (input.haerte?.tempoFaktor ?? 1)), platz };
}

/** Tagesfaktor aus dem bisherigen Netto der Saison. */
export function kurvenFaktor(nettoBisher: number, ziel: WachstumsZiel): number {
  const { frei, weite, rest } = WACHSTUMS_KURVE.tempo;
  const s = frei * ziel.tempo;
  if (nettoBisher >= ziel.platz) return 0;
  return ziel.anteil * (nettoBisher <= s ? 1 : Math.max(rest, 1 - (nettoBisher - s) / (weite * ziel.tempo)));
}

/** Saisonsumme nach der Bremse, wenn ungebremst `netto` herauskaeme (dieselbe Kurve wie der Tagesfaktor, geschlossen gerechnet). */
export function kurvenWeich(netto: number, ziel: WachstumsZiel): number {
  return Math.min(ziel.platz, weichOhneGrenze(netto, ziel));
}

function weichOhneGrenze(netto: number, ziel: WachstumsZiel): number {
  const { frei, weite, rest } = WACHSTUMS_KURVE.tempo;
  const y = ziel.anteil * netto;
  const s = frei * ziel.tempo;
  if (y <= s) return y;
  const t = weite * ziel.tempo;
  const x = y - s;
  const knick = -t * Math.log(rest);
  return x <= knick ? s + t * (1 - Math.exp(-x / t)) : s + t * (1 - rest) + rest * (x - knick);
}

/**
 * WOHER DER ZUWACHS IM KADER KOMMT (Chris, 22.12.: "40% aus talent + alter 30% aus Leistung 30% training ca"). Faktoren je Quelle, nur Kader, nur mit Stempel; die Menge
 * insgesamt bestimmt danach allein die Kurve. Geeicht bei mittlerem Training am Kader bis 29 (Lauf 7, Spielpunkte je Saison: Entfaltung 16,1 + Grundentwicklung 10,1,
 * Training 7,7, Leistung 6,7): vorher 65 / 19 / 16, mit den Faktoren 40 / 30 / 30 bei gleicher Summe. `bodenTraining`: liegt das gewichtete Talent unter dem, was ein
 * Spieler ohne Team bekommt, wird es darauf angehoben, abzueglich dieses Anteils des Trainings (so bleibt mehr Training immer mehr Zuwachs).
 */
export const WACHSTUMS_QUELLEN = { talent: 0.45, training: 1.56, leistung: 1.85, bodenTraining: 0.75 };

/**
 * Die Abflachung je Attribut nahe seiner Grenze (`ertragsFaktor`) verschiebt nur noch, WELCHE Attribute wachsen: die Menge ohne Abflachung bleibt, sie geht im Verhaeltnis
 * des abgeflachten Zuwachses an die Attribute, die noch Luft haben. Was niemand mehr aufnehmen kann (alle an der Grenze), entfaellt.
 */
export function verteileOhneMengenVerlust<K extends string>(abgeflacht: Partial<Record<K, number>>, faktor: (k: K) => number, luft: (k: K) => number): Partial<Record<K, number>> {
  const eintraege = (Object.entries(abgeflacht) as Array<[K, number]>).filter(([, d]) => d > 0);
  const aus: Partial<Record<K, number>> = {};
  let menge = eintraege.reduce((s, [k, d]) => s + d / Math.max(0.01, faktor(k)), 0);
  let offen = eintraege.filter(([k]) => luft(k) > 0);
  while (menge > 1e-9 && offen.length > 0) {
    const gewicht = offen.reduce((s, [, d]) => s + d, 0);
    const voll: K[] = [];
    let verteilt = 0;
    for (const [k, d] of offen) {
      const platz = luft(k) - (aus[k] ?? 0);
      const anteil = (menge * d) / gewicht;
      const nimmt = Math.min(anteil, platz);
      aus[k] = (aus[k] ?? 0) + nimmt;
      verteilt += nimmt;
      if (anteil >= platz) voll.push(k);
    }
    menge -= verteilt;
    if (voll.length === 0) break;
    offen = offen.filter(([k]) => !voll.includes(k));
  }
  return aus;
}
