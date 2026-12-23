/**
 * DER ARENABOTE, die Liga-Zeitung (22.12., docs/design/ereignis-katalog-21-12.md Abschnitt 9). Reine Anzeige:
 * die Zeitung liest gebuchte Zahlen, rechnet nichts am Spiel und aendert nichts. Deshalb auch kein Regel-Stempel.
 */

/** Ein Textstueck: Klartext oder ein anklickbarer Spieler- bzw. Klubname. */
export type Stueck = string | { art: "spieler" | "klub"; id: string; name: string };
export type Text = Stueck[];

/** Sieben Plaetze der Seite (Abschnitt 9.1): Aufmacher, Tabelle, Mitte, Geruechte, Welt, Kasten, Kurz notiert. */
export type Platz = "A" | "B" | "C" | "D" | "E" | "F" | "G";

export type Bild = { art: "spieler" | "klub"; id: string; src: string | null; initialen: string };
export type TabellenZeile = { rang: number; klubId: string; name: string; punkte: number; mensch: boolean } | null;
export type ListenZeile = { name: Text; zusatz: Text; wert: string };
export type Knopf = { art: "merken"; spielerId: string; text: string; fertig: string } | { art: "scouting"; text: string };

export type Inhalt = {
  titel: Text;
  text: Text[];
  unter?: Text;
  zitat?: { text: string; von: Text };
  bild?: Bild;
  knopf?: Knopf;
  liste?: { zeilen: ListenZeile[]; fuss: string };
  funke?: Array<{ marke: string; wert: number; schild: string; jetzt?: boolean }>;
  /** Nur im Aufmacher der Sonderausgaben: Kennzahlen zum Klub, dazu `liste` (beste Spieler) und `funke` (Rang je Spieltag). */
  zahlen?: Array<{ marke: string; wert: Text }>;
  tabelle?: TabellenZeile[];
};

export type Meldung = Inhalt & { z: string; platz: Platz; rubrik: string; klubs: string[]; spieler: string[] };

export type AusgabeArt = "normal" | "halbzeit" | "saisonende";

export type Ausgabe = {
  art: AusgabeArt;
  /** Spieltag, nach dem die Halbzeit-Sonderausgabe erscheint. */
  halbzeit: number;
  nummer: number;
  saison: number;
  spieltag: number;
  liga: number | null;
  /** Gewertete Spieltage der Saison, fuer die es eine Ausgabe gibt (aufsteigend). */
  verfuegbar: number[];
  meldungen: Meldung[];
};
