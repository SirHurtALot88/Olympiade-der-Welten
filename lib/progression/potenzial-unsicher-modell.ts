/**
 * UNSICHERES POTENZIAL, reine Rechnung (29.12., Stempel `potenzialUnsicher`, Zahlen in docs/regeln/wertung-spieler.md).
 * Keine Spielstand-Zugriffe: Ziehung zu Beginn, Verschiebung je Saison aus Gruenden, Annaeherung der Schaetzung.
 */
import type { PlayerLifecycleRecord, PlayerPotentialRecord, PotenzialGrund } from "@/lib/data/olyDataTypes";

export const POTENZIAL_ZAHLEN = {
  /** Voll bis 21, laeuft bis 26 aus. */
  vollBis: 21,
  ausAb: 26,
  /**
   * KLARHEIT (Chris, 29.12.: „vielleicht ist es bei manchen schon klarer"): je Spieler fest. `anteil` = wie viele, `faelle` = Malnehmer auf die
   * Wahrscheinlichkeiten unten (Abstuerze und grosse Spruenge treffen ueberwiegend Wundertueten), `streuung` = Irrtum im Normalfall,
   * `spanne` = Mindestbreite der gezeigten Spanne bei [18, 22, 26] Jahren, auch bei vollem Scouting.
   */
  klarheit: {
    klar: { anteil: 0.25, faelle: 0.1, streuung: 2, spanne: [14, 8, 7] },
    normal: { anteil: 0.5, faelle: 0.8, streuung: 4, spanne: [24, 14, 7] },
    wundertuete: { anteil: 0.25, faelle: 2.2, streuung: 5.5, spanne: [36, 20, 7] },
  },
  /** Mitte des Normalfalls (haelt die Welt neutral, weil es mehr Verlierer als Spaetzuender gibt). */
  mitte: 1,
  /** Je Schaetzung: [ab, Absturz, geplatzt, frueh fertig, Spaetzuender, Durchbruch]. */
  faelle: [
    [70, 0.05, 0.1, 0.12, 0.04, 0],
    [60, 0, 0.08, 0.08, 0.08, 0],
    [0, 0, 0.02, 0.04, 0.11, 0.01],
  ] as ReadonlyArray<readonly [number, number, number, number, number, number]>,
  /** Absturz (Chris, 29.12.: „der kann wirklich nur 55er werden und hatte ein Potenzial von 85"). */
  absturz: [-30, -20] as const,
  /** Spiegelbild nach oben, sehr selten. */
  durchbruch: [16, 25] as const,
  geplatzt: [-18, -10] as const,
  frueh: [-9, -5] as const,
  spaet: [6, 13] as const,
  /** Jaehrliche Verschiebung des wahren Werts: [bis Alter, Streuung in Punkten]; darueber keine. */
  schritt: [
    [21, 1.5],
    [24, 1.2],
    [27, 0.8],
  ] as ReadonlyArray<readonly [number, number]>,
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
  grosserIrrtum: { ab: 15, ohneEinsatz: 0.3, mitEinsatz: 0.75 },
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
  const [, pAbsturz, pGeplatzt, pFrueh, pSpaet, pDurchbruch] = Z.faelle.find((z) => s >= z[0]) ?? Z.faelle[Z.faelle.length - 1]!;
  const u = zufall(`${saat}:potenzial-fall`);
  const in_ = ([von, bis]: readonly [number, number]) => von + (bis - von) * zufall(`${saat}:potenzial-hoehe`);
  let fall: NonNullable<PlayerPotentialRecord["potenzialFall"]> = "normal";
  let delta: number;
  const grenze = [pAbsturz, pGeplatzt, pFrueh, pSpaet, pDurchbruch].reduce<number[]>((g, p) => [...g, (g[g.length - 1] ?? 0) + p * gewicht * K.faelle], []);
  if (u < grenze[0]!) {
    fall = "geplatzt";
    delta = in_(Z.absturz);
  } else if (u < grenze[1]!) {
    fall = "geplatzt";
    delta = in_(Z.geplatzt);
  } else if (u < grenze[2]!) {
    fall = "frueh";
    delta = in_(Z.frueh);
  } else if (u < grenze[3]!) {
    fall = "spaet";
    delta = in_(Z.spaet);
  } else if (u < grenze[4]!) {
    fall = "spaet";
    delta = in_(Z.durchbruch);
  } else delta = gewicht * (Z.mitte + K.streuung * normalZufall(`${saat}:potenzial-normal`));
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
