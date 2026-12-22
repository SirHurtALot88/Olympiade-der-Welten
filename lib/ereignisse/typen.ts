/**
 * EREIGNISSE (22.12., Doku docs/regeln/ereignisse.md). Datentypen des Ereignisbuchs `seasonState.ereignisBuch`.
 * Der gespeicherte Eintrag ist die EINE Quelle fuer Anzeige und Buchung (gezeigt = gebucht).
 */

export type EreignisEbene = "spieler" | "team" | "liga" | "welt";
export type EreignisAbsender = "kabine" | "vorstand" | "fanblock" | "liga_zeitung";
/** brief = mit Antworten; schlagzeile = Welt, Pflicht; bericht = ohne Wahl, sofort gebucht. */
export type EreignisArt = "brief" | "schlagzeile" | "bericht";

export type EreignisZusageVorgabe = { einsaetze: number; spieltage: number; gehalten: number; gebrochen: number };

export type EreignisFolge =
  /** `betrag` > 0 kostet das Team Geld (C). Wird genau einmal gebucht. */
  | { art: "kasse"; betrag: number; an: string }
  /** `grund` = kurzer Satzteil, warum es diesen Spieler so trifft (lib/ereignisse/charakter.ts). */
  | { art: "moral"; spielerIds: string[]; punkte: number; wer: string; grund?: string }
  | { art: "vertrauen"; punkte: number }
  | { art: "fans"; prozent: number; grund?: string }
  | { art: "vormerken"; spielerId: string; wer: string }
  /** Spieler auf die Merkliste des Managers (nur Ansicht, keine Spieltatsache). */
  | { art: "merken"; spielerIds: string[]; wer: string }
  /** Zweite Rate: wird zwei Spieltage nach dem Brief abgebucht und steht dann in einem eigenen Nachtrag. */
  | { art: "rate"; betrag: number; an: string }
  /** Ausgang haengt am direkten Duell des Spieltags; abgerechnet in einem eigenen Nachtrag. */
  | { art: "duellwette"; spielerIds: string[]; gegnerId: string; gegner: string; spieltag: number; moralSieg: number; fansSieg: number; moralNiederlage: number; fansNiederlage?: number }
  /** Beziehung zweier Spieler, beide Richtungen. Nur mit aktivem Beziehungs-Stand. `wer` = kurze Beschreibung der Paare. */
  | { art: "beziehung"; paare: Array<{ a: string; b: string; punkte: number }>; wer: string }
  /** Binde umhaengen wie von Hand (samt deren Moral-Preis mitten in der Saison). */
  | { art: "kapitaen"; spielerId: string; wer: string; rolle: "kapitaen" | "vize" }
  | ({ art: "zusage"; spielerId: string; wer: string } & EreignisZusageVorgabe);

export type EreignisOption = {
  id: string;
  label: string;
  detail: string;
  folgen: EreignisFolge[];
  /** Nachzahlung an die Liga: auch ohne Geld in der Kasse faellig, die Antwort ist nie gesperrt. */
  zwang?: boolean;
  /** Gleiche nette Geste an dieselben Personen: 2. Mal halb, 3. Mal ein Viertel (Gewoehnung). */
  geste?: string;
};

export type EreignisZusage = EreignisZusageVorgabe & {
  spielerId: string;
  /** Erster Spieltag (1-basiert), der zaehlt. */
  abSpieltag: number;
  bisSpieltag: number;
  status: "offen" | "gehalten" | "gebrochen" | "entfallen";
  stand: number;
  /** Gesetzt beim Abschluss. */
  geschlossenSpieltag?: number;
};

export type EreignisAntwort = {
  optionId: string;
  von: "mensch" | "ki" | "frist";
  spieltag: number;
  /** Wirklich gebuchte Folgen (nach Gewoehnung). */
  wirkung: EreignisFolge[];
  geste?: string;
};

export type EreignisEintrag = {
  id: string;
  katalogNr: string;
  ebene: EreignisEbene;
  absender: EreignisAbsender;
  art: EreignisArt;
  /** Meldung unter „Info“: keine Pflicht, keine Frist, die Antwort ist nur ein Knopf; zaehlt nicht als Brief. */
  info?: boolean;
  /** Nachtrag zu einem frueheren Brief (Rate, Rueckfluss, Duell-Ausgang): zaehlt nicht als neuer Brief. */
  nachtrag?: boolean;
  /** Pflicht: sperrt „Weiter“ des eigenen Managers, keine Frist, keine Standardantwort. */
  pflicht: boolean;
  teamId: string;
  spielerId?: string | null;
  seasonId: string;
  /** Der Brief liegt „vor Spieltag <spieltag>“ im Postfach (1-basiert). */
  spieltag: number;
  matchdayId: string;
  /** Welcher Takt-Platz verbraucht wurde (Welt-Briefe: "welt"). */
  platz: EreignisEbene;
  /** Welt-Brief mit mehreren Meldungen: die Katalognummern darin. */
  teile?: string[];
  titel: string;
  text?: string[];
  kacheln?: { label: string; wert: string }[];
  optionen?: EreignisOption[];
  standardOptionId: string | null;
  fristSpieltage: number | null;
  antwort?: EreignisAntwort | null;
  zusage?: EreignisZusage | null;
};

export type EreignisBuch = {
  version: 1;
  eintraege: EreignisEintrag[];
  /** Weltfaktor der Vorsaison, beim Saisonwechsel gemerkt (Anlass fuer W01/W02). */
  weltfaktorVorsaison?: { seasonId: string; factor: number } | null;
  /** Ausblick (Mittel der spaeteren Prognose) der Vorsaison, Anlass fuer W03. */
  ausblickVorsaison?: { seasonId: string; wert: number } | null;
};
