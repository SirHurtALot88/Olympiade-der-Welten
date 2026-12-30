/**
 * ARENA-HUD, REGIE-FELD, KLEINES FENSTER UND KARTE (13.12., TDM-Benchmark Schritt P5, docs/design/tdm-benchmark-bau-13-12.md; Konzept Abschnitt 3 „Regie“,
 * Mockup public/mockups/tdm-benchmark-13-12.html Szene 2). Die Festlegungen hinter den Anzeigen, ohne React und ohne DOM.
 *
 * Die Regie selbst (Schnittwahl, Ansage, Mindestdauer, kleines Fenster) rechnet die Engine (arena-engine/61-10 und 82-04, reine Funktion, eigene Tests). Dieses
 * Teilmodul liest nur ihre Lesesonde `window.__arena.regieStand()` und macht Texte daraus. Reine Anzeige: nichts hier beruehrt die Wertung.
 */

export type RegieNaehe = "weit" | "mittel" | "nah";

/** Ein Geschehen im Regie-Feld oder im kleinen Fenster (aus der Lesesonde). */
export type RegieGeschehen = {
  text: string;
  grund: string;
  ortName: string;
  etiketten: string[];
  wichtigkeit: number;
  einstellung: string;
  quelle?: string;
};

export type RegieKartePunkt = { n: string; seite: number; sx: number; sy: number; raus: boolean; fokus: boolean; i: number };

export type RegieKarte = {
  /** Die vier Ecken des Bodens in Iso-Kacheleinheiten (Heimtor oben links, im Uhrzeigersinn). */
  umriss: Array<[number, number]>;
  punkte: RegieKartePunkt[];
  /** Bildausschnitt der Hauptkamera in denselben Einheiten. */
  ausschnitt: { x0: number; y0: number; x1: number; y1: number };
  breite: number;
  tiefe: number;
  /** Der Punkt, auf den die Kamera zielt (nur bei Zoom). */
  marke: [number, number] | null;
};

/** Duellsicht: Angreifer (Gold) und Ziel (Rot) mit dem Satz dazu. */
export type RegieDuell = { angreifer: string; ziel: string; angreiferSeite: number; zielSeite: number; entschieden: boolean; satz: string };

export type RegieStand = {
  aktiv: true;
  /** Knappes Ende (jetzt) bzw. gleich: dann bleibt die Kamera in der Totale und es gibt keinen Schnitt mehr. */
  ende?: { knapp: boolean; voraus: boolean } | null;
  modus: "regie" | "frei";
  naehe: RegieNaehe;
  zoom: number;
  einstellung: string;
  ortName: string;
  text: string;
  grund: string;
  etiketten: string[];
  wichtigkeit: number;
  art: string;
  seit: number;
  uhr: number;
  /** Was die Regie zeigt, auch wenn die Kamera frei ist. */
  regie: { einstellung: string; ortName: string; text: string; grund: string; etiketten: string[]; wichtigkeit: number };
  ansage: { inSek: number; text: string; naehe: RegieNaehe } | null;
  fenster: RegieGeschehen | null;
  /** Duellsicht (30.12.): das gezeigte Paar und sein Satz; dann ersetzt das Duell-Band Regie-Feld und kleines Fenster. */
  duell?: RegieDuell | null;
  /** Duellsicht laeuft (auch ohne Paar, z. B. beim Start): dann nur die Karte, kein Regie-Feld. */
  duellModus?: boolean;
  karte: RegieKarte;
  kartenText: string;
};

/** Die Regie-Etiketten des Ereignisstroms (P1) als Wort fuer die Anzeige. Unbekanntes bleibt, wie es ist. */
const ETIKETT_WORT: Readonly<Record<string, string>> = {
  ko: "Ausschaltung",
  comeback: "dreht die Führung",
  "letzter-gegner": "letzter Gegner",
  atem: "letzter Atem",
  "letzter-atem": "letzter Atem",
  schwachstelle: "Schwachstelle",
  treffer: "Treffer",
  daneben: "daneben",
  anlauf: "Anlauf",
  "seite-raus": "Seite raus",
  verletzung: "Verletzung",
  foul: "Foul",
  revanche: "Revanche",
};

/** Etiketten als Woerter, ohne Doppelte (`atem` und `letzter-atem` sind dasselbe Wort). */
export function regieEtikettWoerter(etiketten: readonly string[] | null | undefined): string[] {
  const aus: string[] = [];
  for (const e of etiketten ?? []) {
    const w = ETIKETT_WORT[e] ?? e;
    if (!aus.includes(w)) aus.push(w);
  }
  return aus;
}

/** Kopfzeile des Regie-Felds: „Regie · Nahaufnahme · rechte Flanke · Wichtigkeit 8“ bzw. „Freie Kamera · Mittel · Mitte“. */
export function regieKopfzeile(s: Pick<RegieStand, "modus" | "einstellung" | "ortName" | "wichtigkeit" | "naehe">): string {
  const teile = [s.modus === "frei" ? "Freie Kamera" : "Regie", s.einstellung];
  if (s.naehe !== "weit" && s.ortName) teile.push(s.ortName);
  if (s.modus === "regie" && s.wichtigkeit > 0) teile.push(`Wichtigkeit ${s.wichtigkeit}`);
  return teile.join(" · ");
}

/** Kopf des kleinen Fensters: „Kleines Fenster · linke Flanke“. */
export function regieFensterKopf(f: Pick<RegieGeschehen, "ortName"> | null): string {
  return f && f.ortName ? `Kleines Fenster · ${f.ortName}` : "Kleines Fenster";
}

/** Rahmen des kleinen Fensters als Anteile der Leinwand (die Engine malt dort hinein); `null`, wenn eines fehlt oder die Masse leer sind. */
export function regieFensterAnteile(
  fenster: { left: number; top: number; width: number; height: number } | null | undefined,
  leinwand: { left: number; top: number; width: number; height: number } | null | undefined,
): { x: number; y: number; b: number; h: number } | null {
  if (!fenster || !leinwand || !(leinwand.width > 0) || !(leinwand.height > 0) || !(fenster.width > 0) || !(fenster.height > 0)) return null;
  const x = (fenster.left - leinwand.left) / leinwand.width;
  const y = (fenster.top - leinwand.top) / leinwand.height;
  const b = fenster.width / leinwand.width;
  const h = fenster.height / leinwand.height;
  if (x < -0.01 || y < -0.01 || x + b > 1.01 || y + h > 1.01) return null; // liegt nicht ueber der Leinwand: nichts malen
  return { x: Math.max(0, x), y: Math.max(0, y), b, h };
}

/** Ansicht der Karte: viewBox ueber den Boden mit Rand, Umrisspunkte als Text fuer `<polygon>`. */
export function regieKartenAnsicht(k: Pick<RegieKarte, "umriss">): { viewBox: [number, number, number, number]; umriss: string } {
  const xs = k.umriss.map((p) => p[0]);
  const ys = k.umriss.map((p) => p[1]);
  const rand = 0.7;
  const x0 = Math.min(...xs) - rand, y0 = Math.min(...ys) - rand;
  return { viewBox: [x0, y0, Math.max(...xs) + rand - x0, Math.max(...ys) + rand - y0], umriss: k.umriss.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" ") };
}

/** Ansagezeile ohne Rest: die Engine liefert den Satz schon fertig („in 1,0 s: Schnitt → rechte Flanke, weil …“). */
export function regieAnsageZeile(a: RegieStand["ansage"]): string | null {
  return a && a.text ? a.text : null;
}
