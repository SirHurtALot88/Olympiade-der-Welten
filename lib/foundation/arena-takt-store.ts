/**
 * Kleiner Speicher: die Hauptaktion der Arena-Seite als Aktion des Taktgebers (Regieband), Quelle `arena-vorspiel`.
 *
 * Fehler O5 (13.12.): „Weiter: Arena starten“ führte auf der Arena-Seite zu `matchdayArena`, also dorthin, wo man schon war.
 * Es passierte nichts, nach 0,6 s öffnete der Taktgeber sein Ablauf-Fenster, und das lag über „Zur Battle Arena“. Ebenso nach
 * dem Spiel: „Weiter: Ergebnis anschauen“ zielt auf die Arena, die als Vollfläche über der Wertung liegt.
 *
 * Jetzt melden sich die Vorspiel-Tafel („Zur Bühne“ / „Zur Battle Arena“) und das Spielende der Vollfläche („Zur Seite
 * (Wertung)“) hier an, solange sie offen sind. Der Taktgeber führt dann exakt diese Aktion aus, wie bei der Einsatzliste
 * (`einsatzliste-abgabe-store.ts`). Pro Team gilt, was die Arena für das aktive Team zeigt; nichts ist hart verdrahtet.
 */
export type ArenaTakt = {
  phase: "vorspiel" | "nachspiel" | "laden";
  /** Läuft noch (Arena lädt): der Knopf ist gesperrt und sagt es. */
  busy?: boolean;
  label: string;
  title: string;
  /** `is-ready` | `is-warning` | `is-blocked` — gleiche Klassen wie der globale Weiter-Knopf. */
  statusClass: string;
  onClick: () => void;
};

let aktuell: ArenaTakt | null = null;
const hoerer = new Set<() => void>();

export function getArenaTakt(): ArenaTakt | null {
  return aktuell;
}

export function setArenaTakt(wert: ArenaTakt | null): void {
  aktuell = wert;
  hoerer.forEach((fn) => fn());
}

/** Meldet nur ab, wenn noch die eigene Meldung steht (zwei Bausteine können hintereinander auf-/zumachen). */
export function loescheArenaTakt(phase: ArenaTakt["phase"]): void {
  if (aktuell && aktuell.phase === phase) setArenaTakt(null);
}

export function abonniereArenaTakt(fn: () => void): () => void {
  hoerer.add(fn);
  return () => {
    hoerer.delete(fn);
  };
}
