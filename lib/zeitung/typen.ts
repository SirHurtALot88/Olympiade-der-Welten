/**
 * DER ARENABOTE, die Liga-Zeitung (22.12., docs/design/ereignis-katalog-21-12.md Abschnitt 9). Reine Anzeige:
 * die Zeitung liest gebuchte Zahlen, rechnet nichts am Spiel und aendert nichts. Deshalb auch kein Regel-Stempel.
 */

/** Ein Textstueck: Klartext oder ein anklickbarer Spieler- bzw. Klubname. */
export type Stueck = string | { art: "spieler" | "klub" | "manager"; id: string; name: string; /** Nur Manager: der Klub, dessen Seite der Klick oeffnet. */ klubId?: string; /** Klubkuerzel hinter einem Spielernamen. */ kuerzel?: string; /** Karte beim Drueberfahren (nur Geschichten). */ info?: NamenInfo };
export type NamenInfo = { klasse: string | null; verein: string | null; bild: string | null; initialen: string };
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
  /** Wer ist das? Aus der Spielergeschichte, mit anklickbaren Namen; gedruckt nur im grossen Aufmacher. */
  lore?: Text;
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
  /** Warum gerade diese Partie bzw. Meldung: eine Zeile unter der Ueberschrift. */
  grund?: Text;
  /** Zwei Wappen mit Ergebnis (Spiel des Tages). */
  duell?: { a: WegKlub; b: WegKlub; stand: string };
  /** Von-nach-Kasten eines Wechsels. */
  weg?: { von: WegKlub; zu: WegKlub; preis: string };
  /** Balkenvergleich (teuerste Wechsel). */
  balken?: { titel: string; zeilen: Array<{ name: Text; wert: string; anteil: number; jetzt?: boolean }> };
  /** Zusaetzliche Angaben fuer den Textschreiber (nur Server, nicht Anzeige). */
  fakten?: Fakt[];
};

export type WegKlub = { id: string; name: string; logo: string | null; zusatz?: string };

/** Ein belegter Satzbaustein ohne Satz: `feld` = was, `wert` = die Zahl bzw. der Name. Nur oeffentliche Werte. */
export type Fakt = { feld: string; wert: string };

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

/** Die festen Innenseiten (02.01.): alles aus gebuchten Zahlen zum Spieltag der Ausgabe, ohne eingefrorenen Inhalt. */
export type BlattSpieler = { id: string; name: string; kuerzel?: string; bild: Bild };
export type BlattKlub = { id: string; name: string; logo: string | null };
export type Blatt = {
  /** Das wechselnde Feld neben der Titelgeschichte. */
  ueberraschung?: import("@/lib/zeitung/ueberraschung").Ueberraschung | null;
  tabellen: Array<{ liga: number | null; zeilen: Array<BlattKlub & { rang: number; punkte: number; sprung: number }> }>;
  ergebnisse: Array<{ liga: number | null; paarungen: Array<{ a: BlattKlub; b: BlattKlub; stand: string }> }>;
  beste: Array<BlattSpieler & { klub: BlattKlub; pp: number }>;
  markt: {
    anzahl: number;
    summe: number;
    ausland: number;
    zeilen: Array<{ spieler: BlattSpieler; von: BlattKlub | null; zu: BlattKlub & { land: string | null }; tag: number; betrag: number; neu: boolean }>;
    abgeber: Array<BlattKlub & { summe: number }>;
    gebaut: Text[];
  };
  welt: {
    ligen: Array<{ land: string; zeilen: Array<BlattKlub & { punkte: number; rang: number; sprung: number }> }>;
    besten: Array<BlattSpieler & { pp: number }>;
    /** `spieler`: die zehn teuersten Wechsel dorthin (Abloese), fuer das Hover. */
    ziele: Array<{ land: string; anzahl: number; spieler: Array<{ id: string; name: string; abloese: number }> }>;
  };
  menschen: {
    verletzte: number;
    /** `dauer`: Restdauer als fertiger Text, Spanne wie im Postfach („12 bis 20 Spieltage“). */
    laengste: Array<{ spieler: BlattSpieler; klub: BlattKlub; dauer: string }>;
    trainer: Text | null;
  };
  morgen: { titel: Text; text: Text[]; disziplinen: string } | null;
  /** Nach einem Transferfenster: was wirklich gewechselt hat. */
  extrablatt: { zeilen: Blatt["markt"]["zeilen"]; gewinner: Array<BlattKlub & { summe: number }>; verlierer: Array<BlattKlub & { summe: number }>; rekord: Text | null } | null;
};

export type Ausgabe = {
  blatt?: Blatt;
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
