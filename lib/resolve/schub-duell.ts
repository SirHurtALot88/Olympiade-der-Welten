/**
 * SCHUB- UND ZUG-DUELL (18.12.), Baustein B9 des Bauplans `docs/design/bauplan-disziplinen-15-12.md`.
 *
 * Ein Balken zeigt, wer wen verdraengt: Tauziehen (Gewichtheben A), Schub in der Football-Linie (B), Ausboxen (Basketball),
 * der Wagen (Battlefield C, rollt ohne Schieber zurueck) und die Mauer mit Raeuberleiter (Takeshi) teilen diese EINE Rechnung.
 *
 * REGELN
 * - Lage: -1 .. +1. +1 heisst, A hat B ueber die Linie verdraengt, -1 umgekehrt, 0 ist die Mitte.
 * - Kraft einer Seite = Summe der Beitraege ihrer Figuren, aber nur so viele Figuren packen an, wie die Seite Griffe hat
 *   (die staerksten zuerst), und jede weitere Figur schiebt weniger (Tabelle `SCHUB_FAKTOREN`: 1, 0,8, 0,65, 0,55 ...).
 *   Sechs Figuren ueberrollen zwei also nicht einfach.
 * - Ermuedung: `pusteFaktor` je Figur (0 bis 1, Standard 1) skaliert deren Beitrag. Der Aufrufer liefert die Zahl, dieses Modul
 *   haengt NICHT am Puste-Kern.
 * - Gleichstand heisst Stillstand: Die Lage aendert sich nur, wenn der Kraftunterschied ueber der Totzone liegt; bewegt wird
 *   mit dem Teil ueber der Totzone.
 * - Optional rollt die Lage ohne Schieber zur Mitte zurueck (`rueckrollTempo`, Wagen): nur wenn BEIDE Seiten keine Kraft haben.
 *
 * Rein und deterministisch: kein Zufall, keine Uhr, keine Umgebungsvariable; jeder Schritt liefert einen neuen Zustand. Der
 * Stempel (ob ein Spieltag das Duell nutzt) steht in `lib/resolve/schub-duell-regel.ts`. Kein Arena-Motor ruft dieses Modul
 * in dieser Scheibe auf, Wertung und Fingerabdruck bewegen sich nicht.
 */

/** Abnehmender Faktor je Griff-Platz einer Seite: die staerkste Figur schiebt voll, jede weitere weniger. */
export const SCHUB_FAKTOREN: readonly number[] = [1, 0.8, 0.65, 0.55, 0.47, 0.4];

/** Griffe je Seite, wenn nichts anderes verlangt wird. */
export const SCHUB_GRIFFE_VORGABE = 4;
/** Kraftunterschied (in Beitrags-Einheiten, eine durchschnittliche Figur etwa 1), bis zu dem Stillstand herrscht. */
export const SCHUB_TOTZONE_VORGABE = 0.15;
/** Lage-Aenderung je Sekunde und Krafteinheit ueber der Totzone. */
export const SCHUB_TEMPO_VORGABE = 0.1;
/** Ab dieser Lage gilt eine Seite in der Anzeige als fuehrend. */
export const SCHUB_FUEHRT_SCHWELLE = 0.02;

export type SchubSeite = "A" | "B";

export type SchubFigur = {
  id: string;
  /** Schubkraft der Figur (>= 0, eine durchschnittliche Figur etwa 1). */
  beitrag: number;
  /** Ermuedung: 1 = frisch, 0 = leer (optional, Standard 1). Wird auf 0 bis 1 begrenzt. */
  pusteFaktor?: number;
};

export type SchubSeiteEingabe = { figuren: readonly SchubFigur[] };

export type SchubOptionen = {
  /** Griffe der Seite A bzw. B (ganze Zahl >= 0); Standard `SCHUB_GRIFFE_VORGABE`. */
  griffeA?: number;
  griffeB?: number;
  /** Startlage -1 .. 1 (Standard 0, Wagen und Fahne in der Mitte). */
  lage?: number;
  totzone?: number;
  tempo?: number;
  /** Rueckrollen zur Mitte je Sekunde, wenn niemand schiebt (Standard 0 = bleibt liegen). */
  rueckrollTempo?: number;
};

export type SchubDuellZustand = {
  /** -1 .. +1, +1 = A hat gewonnen. */
  lage: number;
  /** Anzahl Griffe je Seite; der Aufrufer darf sie zwischen Schritten aendern (Gelenk, Verletzung, Platz am Wagen). */
  griffeA: number;
  griffeB: number;
  totzone: number;
  tempo: number;
  rueckrollTempo: number;
  /** Richtung der letzten Bewegung (1 = zu A, -1 = zu B, 0 = Stillstand), fuer Ereignisse. */
  zuletzt: -1 | 0 | 1;
};

export type SchubEreignis =
  | { art: "schub"; seite: SchubSeite; lage: number }
  | { art: "stillstand"; lage: number }
  | { art: "fuehrungswechsel"; seite: SchubSeite; lage: number }
  | { art: "rueckrollen"; lage: number }
  | { art: "ueber-die-linie"; seite: SchubSeite; lage: number };

export type SchubAnzeige = {
  lage: number;
  fuehrt: SchubSeite | null;
  text: string;
  kraftA: number;
  kraftB: number;
  /** Figuren ohne Griff (mehr Figuren als Griffe), nach Kraft absteigend. */
  ohneGriffA: string[];
  ohneGriffB: string[];
};

export type SchubSchrittErgebnis = {
  zustand: SchubDuellZustand;
  anzeige: SchubAnzeige;
  ereignisse: SchubEreignis[];
};

const grenze = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const zahl = (x: unknown, vorgabe: number) => (typeof x === "number" && Number.isFinite(x) ? x : vorgabe);
const griffZahl = (x: unknown) => Math.max(0, Math.floor(zahl(x, SCHUB_GRIFFE_VORGABE)));
const faktorFuerPlatz = (i: number) => SCHUB_FAKTOREN[Math.min(i, SCHUB_FAKTOREN.length - 1)];
const gerundet = (x: number) => Math.round(x * 1e6) / 1e6;

/** Neuer Zustand in der Mitte (oder bei `optionen.lage`). */
export function neuesSchubDuell(optionen: SchubOptionen = {}): SchubDuellZustand {
  return {
    lage: grenze(zahl(optionen.lage, 0), -1, 1),
    griffeA: griffZahl(optionen.griffeA),
    griffeB: griffZahl(optionen.griffeB),
    totzone: Math.max(0, zahl(optionen.totzone, SCHUB_TOTZONE_VORGABE)),
    tempo: Math.max(0, zahl(optionen.tempo, SCHUB_TEMPO_VORGABE)),
    rueckrollTempo: Math.max(0, zahl(optionen.rueckrollTempo, 0)),
    zuletzt: 0,
  };
}

/** Wirksamer Beitrag einer Figur (Ermuedung eingerechnet, nie negativ, nie NaN). */
export function schubBeitragWirksam(figur: SchubFigur): number {
  const roh = Math.max(0, zahl(figur.beitrag, 0));
  const puste = grenze(zahl(figur.pusteFaktor, 1), 0, 1);
  return roh * puste;
}

/** Kraft einer Seite mit Griff-Grenze und abnehmendem Faktor; die staerksten Figuren bekommen die Griffe (Gleichstand nach id). */
export function schubKraft(seite: SchubSeiteEingabe, griffe: number): { kraft: number; ohneGriff: string[] } {
  const geordnet = seite.figuren
    .map((f) => ({ id: String(f.id), w: schubBeitragWirksam(f) }))
    .sort((a, b) => b.w - a.w || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const n = Math.max(0, Math.floor(griffe));
  let kraft = 0;
  geordnet.slice(0, n).forEach((f, i) => {
    kraft += f.w * faktorFuerPlatz(i);
  });
  return { kraft: gerundet(kraft), ohneGriff: geordnet.slice(n).map((f) => f.id) };
}

function fuehrtVon(lage: number): SchubSeite | null {
  if (lage > SCHUB_FUEHRT_SCHWELLE) return "A";
  if (lage < -SCHUB_FUEHRT_SCHWELLE) return "B";
  return null;
}

function anzeigeText(lage: number, richtung: -1 | 0 | 1, rollt: boolean, kraftA: number, kraftB: number): string {
  const prozent = Math.round(Math.abs(lage) * 100);
  const vorn = lage === 0 ? "" : `, ${lage > 0 ? "A" : "B"} ${prozent} % vorn`;
  if (lage >= 1) return "A hat B ueber die Linie gedraengt";
  if (lage <= -1) return "B hat A ueber die Linie gedraengt";
  if (rollt) return `Niemand schiebt, die Last rollt zurueck${vorn}`;
  if (kraftA <= 0 && kraftB <= 0) return `Niemand schiebt${vorn}`;
  if (richtung === 0) return lage === 0 ? "Stillstand in der Mitte" : `Stillstand${vorn}`;
  return `${richtung > 0 ? "A draengt B" : "B draengt A"} zurueck${vorn}`;
}

/** Ein Rechenschritt der Laenge `dt` Sekunden. Rein: der alte Zustand bleibt unveraendert. */
export function schubSchritt(zustand: SchubDuellZustand, seiteA: SchubSeiteEingabe, seiteB: SchubSeiteEingabe, dt: number): SchubSchrittErgebnis {
  const a = schubKraft(seiteA, zustand.griffeA);
  const b = schubKraft(seiteB, zustand.griffeB);
  const zeit = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const diff = a.kraft - b.kraft;
  const ueber = Math.max(0, Math.abs(diff) - zustand.totzone);

  let richtung: -1 | 0 | 1 = 0;
  let lage = zustand.lage;
  let rollt = false;
  if (zeit > 0) {
    if (ueber > 0) {
      richtung = diff > 0 ? 1 : -1;
      lage = grenze(lage + richtung * ueber * zustand.tempo * zeit, -1, 1);
    } else if (a.kraft <= 0 && b.kraft <= 0 && zustand.rueckrollTempo > 0 && lage !== 0) {
      const weg = Math.min(Math.abs(lage), zustand.rueckrollTempo * zeit);
      lage -= Math.sign(lage) * weg;
      rollt = weg > 0;
    }
  }
  lage = gerundet(lage);

  const ereignisse: SchubEreignis[] = [];
  const vorher = fuehrtVon(zustand.lage);
  const nachher = fuehrtVon(lage);
  if (richtung !== 0 && richtung !== zustand.zuletzt) ereignisse.push({ art: "schub", seite: richtung > 0 ? "A" : "B", lage });
  if (richtung === 0 && zustand.zuletzt !== 0 && !rollt) ereignisse.push({ art: "stillstand", lage });
  if (rollt) ereignisse.push({ art: "rueckrollen", lage });
  if (vorher && nachher && vorher !== nachher) ereignisse.push({ art: "fuehrungswechsel", seite: nachher, lage });
  if (Math.abs(lage) >= 1 && Math.abs(zustand.lage) < 1) ereignisse.push({ art: "ueber-die-linie", seite: lage > 0 ? "A" : "B", lage });

  const neu: SchubDuellZustand = { ...zustand, lage, zuletzt: richtung };
  return {
    zustand: neu,
    anzeige: {
      lage,
      fuehrt: nachher,
      text: anzeigeText(lage, richtung, rollt, a.kraft, b.kraft),
      kraftA: a.kraft,
      kraftB: b.kraft,
      ohneGriffA: a.ohneGriff,
      ohneGriffB: b.ohneGriff,
    },
    ereignisse,
  };
}

/** Wer hat gewonnen? `schwelle` 0 < s <= 1 (Standard 1 = voll ueber die Linie); sonst `null`. */
export function schubSieger(zustand: SchubDuellZustand, schwelle = 1): SchubSeite | null {
  const s = grenze(zahl(schwelle, 1), 1e-6, 1);
  if (zustand.lage >= s) return "A";
  if (zustand.lage <= -s) return "B";
  return null;
}
