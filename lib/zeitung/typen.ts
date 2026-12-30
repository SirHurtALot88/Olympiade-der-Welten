/**
 * DER ARENABOTE, die Liga-Zeitung (22.12., docs/design/ereignis-katalog-21-12.md Abschnitt 9). Reine Anzeige:
 * die Zeitung liest gebuchte Zahlen, rechnet nichts am Spiel und aendert nichts. Deshalb auch kein Regel-Stempel.
 */

/** Ein Textstueck: Klartext oder ein anklickbarer Spieler- bzw. Klubname. */
export type Stueck = string | { art: "spieler" | "klub"; id: string; name: string };
export type Text = Stueck[];

/** Sieben Plaetze der Seite (Abschnitt 9.1): Aufmacher, Tabelle, Mitte, Geruechte, Welt, Kasten, Kurz notiert. H = volle Breite (Draft-Ausgabe). */
export type Platz = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";

export type Bild = { art: "spieler" | "klub"; id: string; src: string | null; initialen: string };
/** Zeile der Tabelle; `kopf` = Zwischenueberschrift (Liga), `null` = ausgelassene Plaetze, `sprung` = Plaetze hoch (+) oder runter. */
export type TabellenZeile = { rang: number; klubId: string; name: string; punkte: number; sprung: number } | { kopf: string; spalte?: string } | null;
/** `bild`: Mini-Portraet, wenn die Zeile einen Spieler nennt (setzt `mitPortraets`). */
export type ListenZeile = { name: Text; zusatz: Text; wert: string; bild?: Bild; kopf?: boolean };
/* `kopf`: Zwischenüberschrift in einer Liste (ohne Wert). */
export type Knopf = { art: "merken"; spielerId: string; text: string; fertig: string } | { art: "scouting"; text: string };

export type Inhalt = {
  titel: Text;
  text: Text[];
  unter?: Text;
  /** Wer ist das? Die Kurzzeile aus der Spielergeschichte, nur im Aufmacher über einen Spieler. */
  lore?: string;
  zitat?: { text: string; von: Text };
  bild?: Bild;
  knopf?: Knopf;
  /** Gewaehlte Fassungen (`frisch`), fuer den Wiederholschutz beim Einfrieren. */
  textIds?: string[];
  liste?: { zeilen: ListenZeile[]; fuss: string };
  /** Ueberschrift der Liste im Aufmacher-Kasten (`zahlen`); ohne Angabe „Die drei Besten nach PP“. */
  listenTitel?: string;
  funke?: Array<{ marke: string; wert: number; schild: string; jetzt?: boolean }>;
  /** Nur im Aufmacher der Sonderausgaben: Kennzahlen zum Klub, dazu `liste` (beste Spieler) und `funke` (Rang je Spieltag). */
  zahlen?: Array<{ marke: string; wert: Text }>;
  tabelle?: TabellenZeile[];
  /** Kasten „Woher der Vorsprung kam“ (Arenabote kennt das Warum): Anteile ohne Zahlen, größter zuerst. */
  warum?: WarumKasten;
  /** Kasten unter der Tabelle („Aus Liga 2“). */
  kasten?: { titel: string; text: Text; bild?: Bild };
};

export type WarumKastenZeile = {
  name: string;
  satz: Text;
  /** Balkenlänge 0 bis 1 (in Schritten von 0,05, keine genauen Werte). */
  anteil: number;
  /** Für wen der Posten spricht. */
  seite: "sieger" | "verlierer" | "gleich";
  haupt: boolean;
};
export type WarumKasten = { titel: string; zeilen: WarumKastenZeile[] };

export type Meldung = Inhalt & { z: string; platz: Platz; rubrik: string; klubs: string[]; spieler: string[] };

/** Seite 2, der Ausblick (`lib/zeitung/ausblick.ts`). Nur erwartete Punkte und Urteile, nie ein Rang nach Werten. */
export type AusblickZeile = {
  klubId: string;
  name: string;
  /** Platz am Saisonende nach der Rechnung. */
  platz: number;
  heute: number;
  ende: number;
  /** Plaetze hoch (+) oder runter (−) gegenueber der Tabelle heute. */
  bewegung: number;
  zone: "meister" | "auf" | "ab" | "rel" | "relauf" | null;
};
export type AusblickDisziplin = { name: string; gruppen: boolean; zeilen: Array<{ paarung: Text; urteil: string; favorit?: string }> };
export type AusblickMeldung = { titel: Text; text: Text[] };
export type AusblickLiga = {
  liga: number | null;
  kopf: AusblickMeldung;
  zeilen: AusblickZeile[];
  naechster: { spieltag: number; disziplinen: AusblickDisziplin[] };
  bald: { spieltage: number; zeilen: Array<{ klubId: string; name: string; punkte: number }> };
  ueberraschung: AusblickMeldung[];
};
export type Ausblick = { nr: number; ligen: AusblickLiga[] };
export type ZeitungsAusblickEintrag = { seasonId: string; ausblick: Ausblick };

export type AusgabeArt = "draft" | "normal" | "halbzeit" | "saisonende";

/** Eine eingefrorene Ausgabe im Spielstand (`seasonState.zeitungsArchiv`): so bleibt sie, wie sie erschienen ist. */
export type ZeitungsArchivEintrag = { seasonId: string; nr: number; meldungen: Meldung[] };

export type Ausgabe = {
  art: AusgabeArt;
  /** Spieltag, nach dem die Halbzeit-Sonderausgabe erscheint. */
  halbzeit: number;
  nummer: number;
  saison: number;
  spieltag: number;
  liga: number | null;
  /** Menschen in beiden Ligen: beide stehen gleichberechtigt in der Zeitung. */
  beide: boolean;
  /** Gewertete Spieltage der Saison, fuer die es eine Ausgabe gibt (aufsteigend). */
  verfuegbar: number[];
  meldungen: Meldung[];
  /** Neue Auswahl: nicht aufgefuellt, leere Spalten fallen weg. */
  knapp?: boolean;
  /** Seite 2, nur nach den Spieltagen aus `AUSBLICK_TAGE`. */
  ausblick?: Ausblick;
};
