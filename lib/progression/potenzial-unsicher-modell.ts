/**
 * UNSICHERES POTENZIAL, reine Rechnung (29.12., Stempel `potenzialUnsicher`, Zahlen in docs/regeln/wertung-spieler.md).
 * Keine Spielstand-Zugriffe: Ziehung zu Beginn, Verschiebung je Saison aus Gruenden, Annaeherung der Schaetzung.
 */
import type { PlayerGeneratorAttributeName, PlayerLifecycleRecord, PlayerPotentialRecord, PotenzialBereiche, PotenzialGrund } from "@/lib/data/olyDataTypes";

export const POTENZIAL_ZAHLEN = {
  /** Voll bis 21, laeuft bis 26 aus. */
  vollBis: 21,
  ausAb: 26,
  /**
   * KLARHEIT (Chris, 29.12.: „vielleicht ist es bei manchen schon klarer"): je Spieler fest. `anteil` = wie viele, `gross` = Malnehmer auf die
   * Wahrscheinlichkeit grosser Irrtuemer (ab 10 Punkten; gewichtet im Mittel 1, sie treffen also ueberwiegend Wundertueten), `streuung` = Irrtum im
   * Normalfall, `spanne` = Mindestbreite der gezeigten Spanne bei [18, 22, 26] Jahren, auch bei vollem Scouting.
   */
  klarheit: {
    klar: { anteil: 0.25, gross: 0.3, streuung: 2, spanne: [14, 8, 7] },
    normal: { anteil: 0.5, gross: 0.9, streuung: 3.5, spanne: [24, 14, 7] },
    wundertuete: { anteil: 0.25, gross: 1.9, streuung: 5, spanne: [36, 20, 7] },
  },
  /**
   * QUOTEN bis 21 Jahre (Chris, 29.12.), danach bis 26 auslaufend; je Schaetzung `ab`. Jeder Fall: Anteil, Spanne der Abweichung, `gross` =
   * der Anteil haengt an der Klarheit. Wer in keinen faellt, liegt „wie erwartet oder besser" (nie mehr als `normalBoden` darunter).
   * Grosse Talente (ab 70): 40 % wie erwartet oder besser, 35 % -5..-12, 15 % -12..-20, 10 % -20..-30.
   * Unauffaellige (unter 60): 8 % +10..+15, 3 % +16..+25, selten +25..+35. Dazwischen eine Mitte aus beidem.
   */
  faelle: [
    {
      ab: 70,
      liste: [
        { anteil: 0.35, von: -12, bis: -5, fall: "frueh", gross: false },
        { anteil: 0.15, von: -20, bis: -12, fall: "geplatzt", gross: true },
        { anteil: 0.1, von: -30, bis: -20, fall: "geplatzt", gross: true },
      ],
    },
    {
      ab: 60,
      liste: [
        { anteil: 0.18, von: -12, bis: -5, fall: "frueh", gross: false },
        { anteil: 0.07, von: -20, bis: -12, fall: "geplatzt", gross: true },
        { anteil: 0.03, von: -30, bis: -20, fall: "geplatzt", gross: true },
        { anteil: 0.06, von: 10, bis: 15, fall: "spaet", gross: true },
        { anteil: 0.02, von: 16, bis: 25, fall: "spaet", gross: true },
      ],
    },
    {
      ab: 0,
      liste: [
        { anteil: 0.06, von: -12, bis: -5, fall: "frueh", gross: false },
        { anteil: 0.08, von: 10, bis: 15, fall: "spaet", gross: true },
        { anteil: 0.03, von: 16, bis: 25, fall: "spaet", gross: true },
        { anteil: 0.005, von: 25, bis: 35, fall: "spaet", gross: true },
      ],
    },
  ] as ReadonlyArray<{ ab: number; liste: ReadonlyArray<{ anteil: number; von: number; bis: number; fall: "geplatzt" | "frueh" | "spaet"; gross: boolean }> }>,
  /**
   * VERTEILUNG AUF DIE BEREICHE (Chris, 29.12.): Absturz und Aufstieg treffen POW, SPE, MEN, SOC verschieden. `anteil` = wie viele Spieler;
   * `gewichte` in gezogener Reihenfolge der Bereiche, Summe 4 (Mittel 1, die Gesamtgroesse bleibt). `gegen` = dieser Anteil der Ein-/Zwei-Faelle,
   * in denen ein Bereich gegenlaeufig ist. „alle": Gewichte 1 +- `streuung` / 2, auf Summe 4 gebracht.
   */
  verteilung: {
    eins: { anteil: 0.5, gewichte: [2.8, 0.4, 0.4, 0.4], gegengewichte: [3.2, -0.6, 0.7, 0.7] },
    zwei: { anteil: 0.3, gewichte: [1.7, 1.7, 0.3, 0.3], gegengewichte: [2.3, 2.3, -0.6, 0] },
    alle: { streuung: 0.6 },
    gegen: 0.25,
  },
  /** Mitte des Normalfalls und wie weit er hoechstens darunter liegt. */
  mitte: 0.5,
  normalBoden: -4.5,
  /** Zusatz auf die Mitte des Normalfalls bei niedriger Schaetzung (voll bis `voll`, null ab `aus`): haelt die Weltstaerke, ohne die Spitze zu heben. */
  hebung: { punkte: 2.5, voll: 55, aus: 75 },
  /** Jaehrliche Verschiebung des wahren Werts: [bis Alter, Streuung in Punkten]; darueber keine. */
  schritt: [
    [21, 1.5],
    [24, 1.2],
    [27, 0.8],
  ] as ReadonlyArray<readonly [number, number]>,
  /**
   * WEICHE BREMSE NACH OBEN (29.12., Vorausrechnung: ohne sie nach 10 Saisons 96 statt rund 60 Spieler ueber 80 Mio): eine Verschiebung nach oben
   * wirkt bis wahrem Potenzial `voll` ganz und laeuft bis `aus` gegen null; nach unten nie gebremst. Kein Deckel: Ziehung zu Beginn und Annaeherung bleiben frei.
   */
  obenBremse: { voll: 40, aus: 72 },
  /** Anteil reinen Zufalls an der Streuung der jaehrlichen Verschiebung (Varianzanteil; Chris, 29.12.: hoechstens ein Viertel). */
  zufallAnteil: 0.25,
  /** Anteil des Irrtums, den die Schaetzung je Saison aufholt: [Alter, Anteil], dazwischen linear. */
  annaeherung: [
    [18, 0.15],
    [20, 0.25],
    [22, 0.4],
    [24, 0.6],
    [26, 0.8],
    [28, 1],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Grosse Irrtuemer (ab so vielen Punkten) fallen schnell auf: Anteil je Saison ohne Einsatz bzw. immer dabei, unabhaengig vom Alter. */
  grosserIrrtum: { ab: 10, ohneEinsatz: 0.2, mitEinsatz: 0.55 },
};

const clamp = (w: number, von: number, bis: number) => Math.max(von, Math.min(bis, w));
const rund1 = (w: number) => Math.round(w * 10) / 10;

export function zufall(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

/** Normalverteilt (Mitte 0, Streuung 1), fest je Text. */
export function normalZufall(text: string): number {
  return Math.sqrt(-2 * Math.log(Math.max(1e-9, zufall(`${text}:n1`)))) * Math.cos(2 * Math.PI * zufall(`${text}:n2`));
}

export type Klarheit = keyof typeof POTENZIAL_ZAHLEN.klarheit;

export function zieheKlarheit(saat: string): Klarheit {
  const K = POTENZIAL_ZAHLEN.klarheit;
  const u = zufall(`${saat}:potenzial-klarheit`);
  return u < K.klar.anteil ? "klar" : u < K.klar.anteil + K.normal.anteil ? "normal" : "wundertuete";
}

export const POTENZIAL_BEREICHE: Record<keyof PotenzialBereiche, readonly PlayerGeneratorAttributeName[]> = {
  pow: ["power", "health", "determination"],
  spe: ["stamina", "speed", "dexterity"],
  men: ["awareness", "intelligence", "will"],
  soc: ["charisma", "spirit", "torment"],
};
const BEREICH_IDS = Object.keys(POTENZIAL_BEREICHE) as Array<keyof PotenzialBereiche>;
const bereichVon = new Map(BEREICH_IDS.flatMap((b) => POTENZIAL_BEREICHE[b].map((a) => [a as string, b] as const)));

/** Die Gewichte je Bereich, fest je Spieler; eigene Zufallstexte, andere Ziehungen verschieben sich nicht. */
export function zieheVerteilung(saat: string): PotenzialBereiche {
  const V = POTENZIAL_ZAHLEN.verteilung;
  const reihe = BEREICH_IDS.map((b) => [b, zufall(`${saat}:potenzial-verteilung-reihe-${b}`)] as const)
    .sort((x, y) => x[1] - y[1])
    .map((x) => x[0]);
  const u = zufall(`${saat}:potenzial-verteilung-art`);
  const art = u < V.eins.anteil ? V.eins : u < V.eins.anteil + V.zwei.anteil ? V.zwei : null;
  let gewichte: readonly number[];
  if (art) gewichte = zufall(`${saat}:potenzial-verteilung-gegen`) < V.gegen ? art.gegengewichte : art.gewichte;
  else {
    const roh = reihe.map((b) => 1 + V.alle.streuung * (zufall(`${saat}:potenzial-verteilung-hoehe-${b}`) - 0.5));
    const summe = roh.reduce((s, w) => s + w, 0);
    gewichte = roh.map((w) => (w * 4) / summe);
  }
  return Object.fromEntries(reihe.map((b, i) => [b, gewichte[i]!])) as PotenzialBereiche;
}

/**
 * Attribut-Decken um `abstand` verschieben, nach Bereich gewichtet, nie unter den heutigen Wert, nie ueber 99. Die Summe ueber die Attribute ist
 * dieselbe wie bei gleichmaessiger Verschiebung: was an einer Grenze wegfaellt (und Rundungsreste), geht Punkt fuer Punkt an die Attribute,
 * die am weitesten von ihrem Ziel liegen und noch Platz haben. Ohne Verteilung: gleichmaessig.
 */
export function verschiebeNachBereich(
  decken: Partial<Record<PlayerGeneratorAttributeName, number>>,
  abstand: number,
  bogen: Record<string, number> | undefined,
  verteilung: PotenzialBereiche | undefined,
): Partial<Record<PlayerGeneratorAttributeName, number>> {
  const teile = (Object.entries(decken) as Array<[PlayerGeneratorAttributeName, number]>).map(([a, decke]) => {
    const boden = Math.round(bogen?.[a] ?? 1);
    const grenze = (w: number) => Math.max(boden, Math.min(99, Math.max(1, w)));
    const bereich = bereichVon.get(a);
    const gleich = grenze(Math.round(decke + abstand));
    const ziel = verteilung && bereich ? grenze(decke + abstand * verteilung[bereich]) : gleich;
    return { a, boden, gleich, ziel, wert: verteilung ? grenze(Math.round(ziel)) : gleich };
  });
  let rest = teile.reduce((s, t) => s + t.gleich - t.wert, 0);
  while (verteilung && rest !== 0) {
    const schritt = Math.sign(rest);
    let beste: (typeof teile)[number] | null = null;
    for (const t of teile) {
      if (schritt > 0 ? t.wert >= 99 : t.wert <= Math.max(1, t.boden)) continue;
      if (!beste || (t.ziel - t.wert) * schritt > (beste.ziel - beste.wert) * schritt) beste = t;
    }
    if (!beste) break;
    beste.wert += schritt;
    rest -= schritt;
  }
  return Object.fromEntries(teile.map((t) => [t.a, t.wert])) as Partial<Record<PlayerGeneratorAttributeName, number>>;
}

/** Mittlere Bewegung der Decken je Bereich (fuer die Anzeige); eine reine Anhebung auf den heutigen Wert zaehlt nicht. */
export function bewegungJeBereich(
  vorher: Partial<Record<PlayerGeneratorAttributeName, number>>,
  nachher: Partial<Record<PlayerGeneratorAttributeName, number>>,
  bogen: Record<string, number> | undefined,
): PotenzialBereiche {
  return Object.fromEntries(
    BEREICH_IDS.map((b) => {
      const d = POTENZIAL_BEREICHE[b].flatMap((a) => (vorher[a] != null && nachher[a] != null ? [nachher[a]! - Math.min(99, Math.max(vorher[a]!, Math.round(bogen?.[a] ?? 1)))] : []));
      return [b, rund1(d.reduce((s, x) => s + x, 0) / Math.max(1, d.length))];
    }),
  ) as PotenzialBereiche;
}

/** Mindestbreite der Spanne in Punkten: nach Alter und Klarheit, mit Einsaetzen und erreichtem Stand enger. */
export function mindestSpanne(input: { klarheit: Klarheit; alter: number; einsaetze: number; schaetzung: number; staerke: number | null }): number {
  const [a18, a22, a26] = POTENZIAL_ZAHLEN.klarheit[input.klarheit].spanne;
  const a = clamp(input.alter, 18, 26);
  let breite = a <= 22 ? a18 + ((a22 - a18) * (a - 18)) / 4 : a22 + ((a26 - a22) * (a - 22)) / 4;
  // Wer viel gespielt hat, ist bekannter; wer seine Schaetzung schon erreicht hat, ist fast durchschaut.
  breite *= 1 - 0.3 * clamp(input.einsaetze / 60, 0, 1);
  if (input.staerke != null && input.staerke >= input.schaetzung - 3) breite = Math.min(breite, 10);
  return Math.round(Math.max(7, breite));
}

export function zieheWahresPotenzial(input: { saat: string; schaetzung: number; alter: number; staerke: number | null }): { wahr: number; fall: NonNullable<PlayerPotentialRecord["potenzialFall"]>; klarheit: Klarheit } {
  const Z = POTENZIAL_ZAHLEN;
  const { schaetzung: s, alter, saat } = input;
  const klarheit = zieheKlarheit(saat);
  const K = Z.klarheit[klarheit];
  const gewicht = clamp((Z.ausAb - alter) / (Z.ausAb - Z.vollBis), 0, 1);
  if (gewicht <= 0) return { wahr: s, fall: "normal", klarheit };
  const faelle = (Z.faelle.find((z) => s >= z.ab) ?? Z.faelle[Z.faelle.length - 1]!).liste;
  const u = zufall(`${saat}:potenzial-fall`);
  let grenze = 0;
  const treffer = faelle.find((f) => {
    grenze += f.anteil * gewicht * (f.gross ? K.gross : 1);
    return u < grenze;
  });
  const fall: NonNullable<PlayerPotentialRecord["potenzialFall"]> = treffer?.fall ?? "normal";
  const delta = treffer
    ? treffer.von + (treffer.bis - treffer.von) * zufall(`${saat}:potenzial-hoehe`)
    : gewicht * Math.max(Z.normalBoden, Z.mitte + Z.hebung.punkte * clamp((Z.hebung.aus - s) / (Z.hebung.aus - Z.hebung.voll), 0, 1) + K.streuung * normalZufall(`${saat}:potenzial-normal`));
  // Nie unter die heutige Staerke (oder die Schaetzung, falls die schon darunter liegt).
  const boden = Math.min(s, input.staerke ?? s);
  return { wahr: rund1(Math.max(boden, clamp(s + delta, 1, 99))), fall, klarheit };
}

/** Verlauf und Lerntempo, mit denen gerechnet wird (nur fuer die Wachstumsrechnung); `null` = wie im Lebenslauf. */
export function VERLAUF_JE_FALL(fall: PlayerPotentialRecord["potenzialFall"], l: PlayerLifecycleRecord): Partial<PlayerLifecycleRecord> | null {
  if (fall === "frueh") return { verlauf: "fruehbluether" };
  if (fall === "spaet") return { verlauf: "spaetzuender", entwicklung: ["wunder", "blitz", "schnell"].includes(l.entwicklung) ? l.entwicklung : "schnell" };
  return null;
}

export type PotenzialGruende = {
  /** Leistung gegen die Erwartung an genau diesen Spieler, in Standardabweichungen (positiv = besser); `null` = nicht gespielt. */
  leistung: number | null;
  /** Anteil der Spieltage mit Einsatz (0 bis 1); `null` ohne Wertung. */
  einsatz: number | null;
  verletzung: "schwer" | "sehr_schwer" | null;
  /** -1 bis +1 aus den Wesenszuegen. */
  einstellung: number;
};

/** Punkte je Grund; die Summe ist die Richtung der Saison (vor dem Abziehen des Liga-Schnitts). */
export function grundPunkte(g: PotenzialGruende, alter: number): Array<{ grund: PotenzialGrund; punkte: number }> {
  const liste: Array<{ grund: PotenzialGrund; punkte: number }> = [];
  if (g.leistung != null) {
    const l = clamp(g.leistung, -2, 2);
    liste.push({ grund: l >= 0 ? "leistung_stark" : "leistung_schwach", punkte: l * 0.8 });
  }
  if (g.einsatz != null) {
    if (g.einsatz >= 0.75) liste.push({ grund: "einsaetze_viele", punkte: 0.6 });
    else if (g.einsatz <= 0.25 && alter >= 19) liste.push({ grund: "einsaetze_wenige", punkte: -0.6 });
  }
  if (g.verletzung) liste.push({ grund: "verletzung", punkte: g.verletzung === "sehr_schwer" ? -1.8 : -1.2 });
  if (g.einstellung !== 0) liste.push({ grund: g.einstellung > 0 ? "einstellung_gut" : "einstellung_schwach", punkte: clamp(g.einstellung, -1, 1) * 0.6 });
  return liste;
}

export function schrittStreuung(alter: number): number {
  return POTENZIAL_ZAHLEN.schritt.find((z) => alter <= z[0])?.[1] ?? 0;
}

export function annaeherungsAnteil(alter: number, einsatz: number | null, irrtum = 0): number {
  const G = POTENZIAL_ZAHLEN.grosserIrrtum;
  const t = POTENZIAL_ZAHLEN.annaeherung;
  let anteil = t[t.length - 1]![1];
  if (alter <= t[0]![0]) anteil = t[0]![1];
  else {
    for (let i = 1; i < t.length; i += 1) {
      const [a1, w1] = t[i]!;
      if (alter <= a1) {
        const [a0, w0] = t[i - 1]!;
        anteil = w0 + ((w1 - w0) * (alter - a0)) / (a1 - a0);
        break;
      }
    }
  }
  // Wer spielt, wird schneller erkannt (0,75 ohne Einsatz bis 1,25 immer dabei).
  const normal = clamp(anteil * (0.75 + 0.5 * (einsatz ?? 0.5)), 0, 1);
  if (Math.abs(irrtum) < G.ab) return normal;
  return Math.max(normal, G.ohneEinsatz + (G.mitEinsatz - G.ohneEinsatz) * clamp(einsatz ?? 0, 0, 1));
}

export type PotenzialSchritt = { wahr: number; schaetzung: number; delta: number; grund: PotenzialGrund };

/**
 * Ein Saisonwechsel fuer alle Spieler zusammen. Die Gruende werden ueber alle (im Alter der Verschiebung) auf Mitte 0 und Streuung 1
 * gebracht, dazu ein kleiner Zufallsanteil; so verschiebt die Regel die Welt nicht, egal wie die Saison insgesamt lief.
 */
export function saisonSchritte(
  eingaben: ReadonlyArray<{ id: string; saat: string; alter: number; wahr: number; schaetzung: number; staerke: number | null; gruende: PotenzialGruende }>,
): Map<string, PotenzialSchritt> {
  const Z = POTENZIAL_ZAHLEN;
  const teile = eingaben.map((e) => {
    const punkte = grundPunkte(e.gruende, e.alter);
    return { e, punkte, summe: punkte.reduce((s, p) => s + p.punkte, 0), bewegt: schrittStreuung(e.alter) > 0 };
  });
  const bewegte = teile.filter((t) => t.bewegt);
  const mitte = bewegte.reduce((s, t) => s + t.summe, 0) / Math.max(1, bewegte.length);
  const abweichung = Math.sqrt(bewegte.reduce((s, t) => s + (t.summe - mitte) ** 2, 0) / Math.max(1, bewegte.length));
  const aus = new Map<string, PotenzialSchritt>();
  for (const { e, punkte, summe, bewegt } of teile) {
    let wahr = e.wahr;
    let ausGrund = 0;
    let ausZufall = 0;
    if (bewegt) {
      const sigma = schrittStreuung(e.alter);
      ausGrund = sigma * Math.sqrt(1 - Z.zufallAnteil) * (abweichung > 1e-9 ? (summe - mitte) / abweichung : 0);
      ausZufall = sigma * Math.sqrt(Z.zufallAnteil) * normalZufall(`${e.saat}:potenzial-schritt`);
      if (ausGrund + ausZufall > 0) {
        const bremse = clamp((Z.obenBremse.aus - e.wahr) / (Z.obenBremse.aus - Z.obenBremse.voll), 0, 1);
        ausGrund *= bremse;
        ausZufall *= bremse;
      }
      const boden = Math.min(e.wahr, e.staerke ?? e.wahr);
      wahr = rund1(Math.max(boden, clamp(e.wahr + ausGrund + ausZufall, 1, 99)));
    }
    const schaetzung = rund1(clamp(e.schaetzung + annaeherungsAnteil(e.alter, e.gruende.einsatz, wahr - e.schaetzung) * (wahr - e.schaetzung), 1, 99));
    const delta = rund1(schaetzung - e.schaetzung);
    aus.set(e.id, { wahr, schaetzung, delta, grund: hauptGrund({ punkte, delta, ausGrund, ausZufall, irrtum: wahr - e.wahr }) });
  }
  return aus;
}

/** Der ehrliche Satz zur Bewegung der Schaetzung: ein passender Grund, sonst „anfangs ueber-/unterschaetzt" oder „kein klarer Grund". */
function hauptGrund(input: { punkte: Array<{ grund: PotenzialGrund; punkte: number }>; delta: number; ausGrund: number; ausZufall: number; irrtum: number }): PotenzialGrund {
  const richtung = Math.sign(input.delta);
  if (richtung === 0) return "kein_klarer_grund";
  const passend = input.punkte.filter((p) => Math.sign(p.punkte) === richtung).sort((a, b) => Math.abs(b.punkte) - Math.abs(a.punkte))[0];
  // Die Bewegung der Schaetzung kommt vor allem aus der Verschiebung dieser Saison …
  const ausSaison = Math.sign(input.ausGrund + input.ausZufall) === richtung && Math.abs(input.ausGrund + input.ausZufall) >= Math.abs(input.delta) / 2;
  if (ausSaison) return passend && Math.abs(input.ausGrund) >= Math.abs(input.ausZufall) ? passend.grund : "kein_klarer_grund";
  // … sonst daraus, dass die erste Schaetzung daneben lag.
  return richtung < 0 ? "ueberschaetzt" : "unterschaetzt";
}
