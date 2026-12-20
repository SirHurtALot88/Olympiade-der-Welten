/**
 * JURY MIT STREICHWERTEN (15.12., Bauplan `docs/design/bauplan-disziplinen-15-12.md`, Baustein B2, Scheibe A6).
 *
 * ANLASS (Chris, 15.12., Eiskunstlauf-Thread, gilt auch fuer Showcase): „Fuenf Juroren statt drei. Von den fuenf Noten
 * fallen die beste und die schlechteste weg, es zaehlen die drei mittleren. Bei drei Juroren bleibt nach dem Streichen
 * fast nichts uebrig.“ Jeder Juror hat eine Vorliebe (Technik, Mut und Kraft, Charme) als kleinen Zuschlag, nie als
 * Hauptkanal: die Grundwirkung bleibt die Leistung des Auftritts.
 *
 * DIESES MODUL IST REIN: keine Spielstand-Abfrage, keine Prozessvariable, kein Zufall ausser der uebergebenen Saat. Welche
 * Regel gilt („alt“: drei Juroren, alle zaehlen; „neu“: fuenf Juroren, beste und schlechteste fallen weg), steht im
 * Stempel `seasonState.juryRegel` (`lib/resolve/jury-regel.ts`, `juryParameterFuer`). Showcase ist seit S4 (20.12.)
 * angeschlossen: `arena-engine/46-09-showcase-jury.js` traegt einen Port dieses Kerns zwischen den Marken `jury-kern-start/-ende`
 * (Test `tests/showcase-jury-s4.test.ts` prueft Zahl fuer Zahl gegen dieses Modul). Eiskunstlauf ist NOCH NICHT angeschlossen;
 * der Anschluss ist je Disziplin eine eigene Scheibe.
 *
 * MIT 2 BIS 6 SPIELERN JE TEAM: Die Juroren sind keine Team-Plaetze. Ein Team bringt so viele Auftritte, wie es Slots hat
 * (`teamJuryWertung` nimmt jede Anzahl ab 1); die Wertung eines Auftritts haengt nie von der Teamgroesse ab.
 *
 * TENDENZ, NIE QUOTE: Die Vorliebe wirkt als Anteil `JURY_NEIGUNG_ANTEIL` der Note, die Strenge als kleiner Versatz.
 * Eignungsmatrix und Wertung der Spieler bleiben unberuehrt; die Leistung kommt von aussen (der Motor bildet sie
 * spaeter aus den Matrixwerten).
 */

/** Notenskala: 0 bis 10, auf eine Nachkommastelle gerundet (Eiskunstlauf-Mockup zeigt 6,3 und 7,5). */
export const JURY_NOTE_MIN = 0;
export const JURY_NOTE_MAX = 10;

/** Groesse der Jury nach der neuen Regel; die alte Regel hat drei Juroren. */
export const JURY_GROESSE_NEU = 5;
export const JURY_GROESSE_ALT = 3;

/** Erst ab so vielen Noten faellt die beste und die schlechteste weg; darunter zaehlt jede Note. */
export const JURY_STREICHEN_AB = 3;

/** Anteil der Vorliebe an der Note (kleiner Zuschlag, Tendenz). Rest: Leistung des Auftritts. */
export const JURY_NEIGUNG_ANTEIL = 0.2;

/** Groesste Abweichung eines Jurors nach oben oder unten durch Tagesform und Geschmack (Punkte, gleichverteilt). */
export const JURY_RAUSCHEN = 0.8;

/** Groesster Versatz durch die Strenge eines Jurors (Punkte). Streng (-) und mild (+). */
export const JURY_STRENGE_MAX = 0.4;

export type JurorNeigung = "technik" | "mut" | "charme";

export const JUROR_NEIGUNGEN: readonly JurorNeigung[] = ["technik", "mut", "charme"];

export type Juror = {
  /** Platz am Pult, 0 = links. */
  platz: number;
  neigung: JurorNeigung;
  /** Versatz der Note in Punkten, -JURY_STRENGE_MAX (streng) bis +JURY_STRENGE_MAX (mild). */
  strenge: number;
};

/** Was ein Auftritt gezeigt hat: Gesamtleistung und die drei Vorlieben-Anteile, alle 0 bis 10. */
export type Auftritt = {
  /** Grundleistung (Showcase: Charisma-lastig, Eiskunstlauf: Ausdruck und Landung). */
  leistung: number;
  /** Optional je Vorliebe, wie stark der Auftritt dort war; fehlt ein Wert, gilt `leistung`. */
  technik?: number;
  mut?: number;
  charme?: number;
};

export type JuryParameter = {
  /** Anzahl Juroren. */
  groesse: number;
  /** Beste und schlechteste Note fallen weg. */
  streichen: boolean;
};

export const JURY_PARAMETER_NEU: JuryParameter = { groesse: JURY_GROESSE_NEU, streichen: true };
export const JURY_PARAMETER_ALT: JuryParameter = { groesse: JURY_GROESSE_ALT, streichen: false };

export type TafelStatus = "zaehlt" | "gestrichen-beste" | "gestrichen-schlechteste";

export type JuryBewertung = {
  /** Die Noten in Pultreihenfolge, wie die Tafeln sie zeigen. */
  noten: number[];
  /** Je Juror: zaehlt, oder durchgestrichen (Jurytafel mit Durchstreichen im Bild). */
  tafel: TafelStatus[];
  /** Indizes der zaehlenden Noten, aufsteigend. */
  gewertet: number[];
  /** Index der gestrichenen besten Note, `null` wenn nichts gestrichen wird. */
  gestrichenBeste: number | null;
  /** Index der gestrichenen schlechtesten Note, `null` wenn nichts gestrichen wird. */
  gestrichenSchlechteste: number | null;
  /** Summe der zaehlenden Noten (eine Nachkommastelle). */
  summe: number;
  /** Mittel der zaehlenden Noten (eine Nachkommastelle); der Auftritt gilt so viel. */
  mittel: number;
};

const rund1 = (x: number): number => Math.round(x * 10) / 10;
const begrenze = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Kleine, stabile Saat aus Text (FNV-1a), damit dieselbe Eingabe immer dieselbe Jury ergibt. */
function saatAus(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32: gleichverteilt in [0, 1). */
function zufallsfolge(saat: number): () => number {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * DIE BESETZUNG EINER JURY aus der Saat (z. B. Spiel-Saat plus Disziplin). Bei drei oder mehr Juroren kommt jede der drei
 * Vorlieben mindestens einmal vor (die Reihenfolge am Pult ist gemischt), damit nach dem Streichen nie eine einseitige Jury
 * uebrig bleibt. Die Strenge ist je Juror ein kleiner fester Versatz.
 */
export function juryBesetzung(saat: string, groesse: number = JURY_GROESSE_NEU): Juror[] {
  const n = Math.max(0, Math.floor(groesse));
  const zufall = zufallsfolge(saatAus(`jury-besetzung|${saat}`));
  const neigungen: JurorNeigung[] = [];
  for (let i = 0; i < n; i += 1) {
    neigungen.push(i < JUROR_NEIGUNGEN.length ? JUROR_NEIGUNGEN[i] : JUROR_NEIGUNGEN[Math.floor(zufall() * JUROR_NEIGUNGEN.length)]);
  }
  // Fisher-Yates mit der Saat: Pultreihenfolge je Spiel anders.
  for (let i = neigungen.length - 1; i > 0; i -= 1) {
    const j = Math.floor(zufall() * (i + 1));
    [neigungen[i], neigungen[j]] = [neigungen[j], neigungen[i]];
  }
  return neigungen.map((neigung, platz) => ({ platz, neigung, strenge: rund1((zufall() * 2 - 1) * JURY_STRENGE_MAX) }));
}

/**
 * DIE NOTE EINES JURORS fuer einen Auftritt: (1 - Anteil) × Leistung + Anteil × Wert der eigenen Vorliebe, dazu Strenge und
 * Tagesform (aus der Saat, je Juror und Auftritt stabil). Immer 0 bis 10, eine Nachkommastelle.
 */
export function juryNote(juror: Juror, auftritt: Auftritt, saat: string): number {
  const leistung = begrenze(auftritt.leistung, JURY_NOTE_MIN, JURY_NOTE_MAX);
  const vorliebe = begrenze(auftritt[juror.neigung] ?? leistung, JURY_NOTE_MIN, JURY_NOTE_MAX);
  const grund = (1 - JURY_NEIGUNG_ANTEIL) * leistung + JURY_NEIGUNG_ANTEIL * vorliebe;
  const rauschen = (zufallsfolge(saatAus(`jury-note|${saat}|${juror.platz}`))() * 2 - 1) * JURY_RAUSCHEN;
  return rund1(begrenze(grund + juror.strenge + rauschen, JURY_NOTE_MIN, JURY_NOTE_MAX));
}

/**
 * STREICHWERTE: aus den Noten fallen die beste und die schlechteste weg, es zaehlen die uebrigen. Bei Gleichstand faellt als
 * schlechteste die erste (am weitesten links) und als beste die letzte (am weitesten rechts) weg; beide sind nie dieselbe
 * Note. Unter `JURY_STREICHEN_AB` Noten (oder bei `streichen: false`) zaehlt jede Note.
 */
export function juryBewertung(noten: readonly number[], streichen: boolean = true): JuryBewertung {
  const n = noten.length;
  const werte = noten.map((x) => rund1(begrenze(Number.isFinite(x) ? x : 0, JURY_NOTE_MIN, JURY_NOTE_MAX)));
  let beste: number | null = null;
  let schlechteste: number | null = null;
  if (streichen && n >= JURY_STREICHEN_AB) {
    schlechteste = 0;
    beste = n - 1;
    for (let i = 0; i < n; i += 1) {
      if (werte[i] < werte[schlechteste]) schlechteste = i;
    }
    for (let i = n - 1; i >= 0; i -= 1) {
      if (werte[i] > werte[beste]) beste = i;
    }
    if (beste === schlechteste) {
      // Nur bei lauter gleichen Noten moeglich, die Rechnung oben trennt sie sonst; Sicherheitsnetz.
      beste = schlechteste === n - 1 ? 0 : n - 1;
    }
  }
  const tafel: TafelStatus[] = werte.map((_, i) => (i === beste ? "gestrichen-beste" : i === schlechteste ? "gestrichen-schlechteste" : "zaehlt"));
  const gewertet = werte.map((_, i) => i).filter((i) => tafel[i] === "zaehlt");
  const summe = rund1(gewertet.reduce((s, i) => s + werte[i], 0));
  const mittel = gewertet.length > 0 ? rund1(summe / gewertet.length) : 0;
  return { noten: werte, tafel, gewertet, gestrichenBeste: beste, gestrichenSchlechteste: schlechteste, summe, mittel };
}

/** Eine ganze Jury bewertet einen Auftritt: Noten aller Juroren, dann Streichwerte nach `parameter`. */
export function juryUrteil(besetzung: readonly Juror[], auftritt: Auftritt, saat: string, parameter: JuryParameter = JURY_PARAMETER_NEU): JuryBewertung {
  const juroren = besetzung.slice(0, Math.max(0, parameter.groesse));
  return juryBewertung(juroren.map((j) => juryNote(j, auftritt, saat)), parameter.streichen);
}

export type TeamJuryErgebnis = {
  /** Eine Bewertung je Auftritt, in der Reihenfolge der Auftritte. */
  auftritte: JuryBewertung[];
  /** Summe der Auftrittsnoten (Mittel je Auftritt), eine Nachkommastelle. */
  summe: number;
  /** Durchschnitt der Auftrittsnoten, damit Teams mit 2 und mit 6 Slots vergleichbar bleiben. */
  durchschnitt: number;
};

/**
 * DIE WERTUNG EINES TEAMS ueber alle seine Auftritte, mit jeder Slot-Zahl ab 1 (2 bis 6 im Spiel). Die Saat enthaelt Team
 * und Auftrittsnummer, damit zwei Auftritte nie dieselbe Tagesform der Juroren teilen.
 */
export function teamJuryWertung(
  besetzung: readonly Juror[],
  auftritte: readonly Auftritt[],
  saat: string,
  parameter: JuryParameter = JURY_PARAMETER_NEU,
): TeamJuryErgebnis {
  const bewertungen = auftritte.map((a, i) => juryUrteil(besetzung, a, `${saat}|auftritt-${i}`, parameter));
  const summe = rund1(bewertungen.reduce((s, b) => s + b.mittel, 0));
  const durchschnitt = bewertungen.length > 0 ? rund1(summe / bewertungen.length) : 0;
  return { auftritte: bewertungen, summe, durchschnitt };
}
