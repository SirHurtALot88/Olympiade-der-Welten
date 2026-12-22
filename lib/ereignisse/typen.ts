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
  /** Beziehung zweier Spieler, beide Richtungen. Nur mit aktivem Beziehungs-Stand. `wer` = kurze Beschreibung der Paare. */
  | { art: "beziehung"; paare: Array<{ a: string; b: string; punkte: number }>; wer: string }
  /** Binde umhaengen wie von Hand (samt deren Moral-Preis mitten in der Saison). */
  | { art: "kapitaen"; spielerId: string; wer: string; rolle: "kapitaen" | "vize" }
  /** Trainingsmodus dieser Spieler umstellen (wie im Training von Hand, jederzeit wieder aenderbar). */
  | { art: "training"; spielerIds: string[]; modus: "leicht" | "mittel"; wer: string }
  /** Zustand eines Gebaeudes, `punkte` auf 0 bis 100. */
  | { art: "zustand"; facilityId: string; punkte: number; sperren?: boolean; wer: string }
  | ({ art: "zusage"; spielerId: string; wer: string } & EreignisZusageVorgabe)
  /** Versprechen, das nicht an Einsaetzen haengt. `satz` = fertige Zeile am Brief, beim Zustellen geschrieben. */
  | { art: "wette"; wette: EreignisWetteVorgabe; satz: string };

/**
 * `rang`: bis Spieltag `bisSpieltag` mindestens Rang `zielRang` (gehalten/gebrochen in Vertrauens-Punkten).
 * `kauf`: bis dahin ein neuer Spieler (gebrochen in Fans-Prozent).
 */
export type EreignisWetteVorgabe = { art: "rang" | "kauf"; bisSpieltag: number; zielRang?: number; kaeufeVorher?: number; minStaerke?: number; gehalten: number; gebrochen: number };

export type EreignisWette = EreignisWetteVorgabe & { status: "offen" | "gehalten" | "gebrochen"; geschlossenSpieltag?: number };

export type EreignisOption = {
  id: string;
  label: string;
  detail: string;
  folgen: EreignisFolge[];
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
  titel: string;
  text?: string[];
  kacheln?: { label: string; wert: string }[];
  optionen?: EreignisOption[];
  standardOptionId: string | null;
  fristSpieltage: number | null;
  antwort?: EreignisAntwort | null;
  zusage?: EreignisZusage | null;
  wette?: EreignisWette | null;
};

export type EreignisBuch = {
  version: 1;
  eintraege: EreignisEintrag[];
  /** Weltfaktor der Vorsaison, beim Saisonwechsel gemerkt (Anlass fuer W01/W02). */
  weltfaktorVorsaison?: { seasonId: string; factor: number } | null;
};
