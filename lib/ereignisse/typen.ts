/**
 * EREIGNISSE (22.12., Doku docs/regeln/ereignisse.md). Datentypen des Ereignisbuchs `seasonState.ereignisBuch`.
 * Der gespeicherte Eintrag ist die EINE Quelle fuer Anzeige und Buchung (gezeigt = gebucht).
 */
import type { KaderRolle } from "@/lib/data/olyDataTypes";

export type EreignisEbene = "spieler" | "team" | "liga" | "welt";
export type EreignisAbsender = "kabine" | "vorstand" | "fanblock" | "liga_zeitung";
/** Antwortfrist eines Briefs, wenn die Vorlage keine eigene setzt. */
export const EREIGNIS_FRIST_SPIELTAGE = 2;

/** brief = mit Antworten; schlagzeile = Welt, Pflicht; bericht = ohne Wahl, sofort gebucht. */
export type EreignisArt = "brief" | "schlagzeile" | "bericht";

export type EreignisZusageVorgabe = {
  einsaetze: number;
  spieltage: number;
  gehalten: number;
  gebrochen: number;
  /** Nur Einsaetze in dieser Disziplin zaehlen (`disziplinName` fuer die Anzeige). */
  disziplinId?: string;
  disziplinName?: string;
  /** Die Zusage gilt genau fuer diesen Spieltag (Spiel gegen den alten Klub). */
  nurSpieltag?: number;
  /** "pause": zugesagt ist, NICHT aufzustellen. "sieg": Einsatz zugesagt, die Moral haengt am Ausgang der Disziplin. */
  bedingung?: "pause" | "sieg";
  /** Nur bei "sieg": Moral, wenn die Disziplin verloren geht oder unentschieden endet. */
  verloren?: number;
  /** KABINEN-BRIEFE (M6, lib/ereignisse/katalog-kabine.ts): Versprechen aus der Kabine, ohne Einsaetze, abgerechnet in takt-kabine.ts. */
  kabine?: KabinenZusage;
};

/**
 * "holen": der Wunsch-Freund soll kommen. `ziel` "kader" = zugesagt ist, dass er kommt; "angebot" = nur die Merkliste, erwartet wird ein Angebot.
 * "getrennt": nie mit `partnerId` in derselben Disziplin. `frist` = fertige Anzeige ("bis Spieltag 11" bzw. "bis zum Saisonwechsel").
 */
export type KabinenZusage =
  | { art: "holen"; ziel: "angebot" | "kader"; freundId: string; freund: string; fenster: "mitte" | "wechsel"; frist: string }
  | { art: "getrennt"; partnerId: string; partner: string }
  /** M6 b, Bund-Brief: die beiden stehen oft genug gemeinsam in einer Disziplin. */
  | { art: "zusammen"; partnerId: string; partner: string };

/** SPIELER-TIPP (S38, lib/ereignisse/katalog-tipp.ts): der Stand beim Zustellen, nur mit dem Wissen des Klubs gerechnet (gezeigt = gebucht). */
export type TippTyp = "ehrlich" | "schwaermer" | "eigennuetzig" | "still";
export type TippUrteil = "beste" | "sofort" | "ersatz";
/** Kaderstaerke und Liga-Platz der Disziplin mit dem neuen Spieler, so genau wie der Klub ihn kennt. */
export type TippAussicht = { rangVon: number; rangBis: number; staerkeVon: number; staerkeBis: number };
export type SpielerTipp = TippAussicht & {
  typ: TippTyp;
  urteil: TippUrteil;
  disziplinId: string;
  disziplinName: string;
  /** `null` = vertragslos. */
  klub: string | null;
  ausland: boolean;
  /** Platz heute in der eigenen Liga und wie viele Klubs sie hat. */
  rang: number;
  ligaGroesse: number;
  staerke: number;
  pp: number;
  einsaetze: number;
  ppJe: Array<{ id: string; name: string; pp: number }>;
  /** Marktwert-Spanne nach Wissen des Klubs; `null` = abloesefrei. */
  preis: { von: number; bis: number } | null;
  /** Warum die beiden sich kennen (Vorgeschichte), `null` ohne. */
  anlass?: string | null;
  /** true: der Tipp eines Neuzugangs (Teil `bekannte`), zaehlt nicht zu den zwei Fenster-Tipps. */
  neuzugang?: boolean;
  /** Bisherige Bilanz des Tippgebers beim Zustellen. */
  bilanz?: { tipps: number; gut: number };
  /** Abrechnung nach fuenf Einsaetzen (`takt-tipp.ts`). */
  ergebnis?: "gut" | "ok" | "enttaeuscht";
};

export type EreignisFolge =
  /** Wissen ueber einen Spieler auf mindestens `ziel` Prozent (Scout-Kraft). */
  | { art: "scoutWissen"; spielerId: string; ziel: number; wer: string }
  /** `betrag` > 0 kostet das Team Geld (C). Wird genau einmal gebucht. */
  | { art: "kasse"; betrag: number; an: string }
  /** KARTEN-GESPRAECH (Regel `kartenStrafen`): wer diese eine Karte zahlt; ersetzt die Hausregel. `cent` = gebuchte Strafe der Karte. */
  | {
      art: "karte";
      seasonId: string;
      matchdayId: string;
      disziplinId: string;
      spielerId: string;
      wer: string;
      karte: "gelb" | "zeit" | "rot";
      cent: number;
      zahler: "klub" | "spieler";
      klubstrafe: boolean;
      antwort: "passt" | "ruegen" | "selbst" | "klubstrafe";
      haltung: "einsichtig" | "normal" | "stur";
    }
  /** KABINENBRIEF B01: die Antwort auf die Bestechung, am Fall im Buch. `ab` = Spieltag der Antwort, `strafeCent` = Strafe in den Liga-Topf. */
  | { art: "bestechung"; seasonId: string; matchdayId: string; spielerId: string; wer: string; antwort: 1 | 2 | 3 | 4; haltung: "einsichtig" | "normal" | "stur"; strafeCent?: number; ab?: number }
  /** Er will weg (zweimal in der Saison auf den Kosten sitzen geblieben). Steht erst nach der Wahl da. */
  | { art: "wechselwunsch"; spielerId: string; wer: string }
  /** SCHICKSALSTAGE: legt die Wahl im Zustand `seasonState.schicksal` ab (einzige Buchung); `text` = die fertige Folgenzeile,
   *  `tat` = was schon vor der Wahl dastehen darf. */
  | { art: "schicksal"; schicksalId: string; wahl: string; text: string; ton: "p" | "m" | "n"; tat?: string }
  /** `grund` = kurzer Satzteil, warum es diesen Spieler so trifft (lib/ereignisse/charakter.ts). */
  | { art: "moral"; spielerIds: string[]; punkte: number; wer: string; grund?: string }
  | { art: "vertrauen"; punkte: number }
  | { art: "fans"; prozent: number; grund?: string }
  /** Setzt auf die Transferliste (der Name „vormerken“ steht in alten Ereignisbuechern). */
  | { art: "vormerken"; spielerId: string; wer: string }
  /** AUFSTAND (S93): nimmt den Spieler wieder von der Transferliste. */
  | { art: "listeRunter"; spielerId: string; wer: string }
  /** Vorschuss: die Auszahlung steht als Kasse-Folge daneben, das Geld kommt in Raten je Spieltag zurueck. */
  | { art: "vorschuss"; spielerId: string; wer: string; betrag: number; raten: number }
  /** Nur Anzeige: Moral, die eine bestehende Spielregel wegen dieser Antwort selbst bucht (z. B. der Kapitaenswechsel). */
  | { art: "regel"; wer: string; punkte: number; dauer: string }
  /** Spieler auf die Merkliste des Managers (nur Ansicht, keine Spieltatsache). */
  | { art: "merken"; spielerIds: string[]; wer: string }
  /** Die Scouts suchen einen Nachfolger derselben Klasse (neues Suchprofil, nur menschliche Manager). */
  | { art: "suchauftrag"; spielerId: string; wer: string; className: string }
  /** Zweite Rate: wird zwei Spieltage nach dem Brief abgebucht und steht dann in einem eigenen Nachtrag. */
  | { art: "rate"; betrag: number; an: string }
  /** Ausgang haengt am direkten Duell des Spieltags; abgerechnet in einem eigenen Nachtrag. */
  | { art: "duellwette"; spielerIds: string[]; gegnerId: string; gegner: string; spieltag: number; moralSieg: number; fansSieg: number; moralNiederlage: number; fansNiederlage?: number }
  /** Beziehung zweier Spieler, beide Richtungen. Nur mit aktivem Beziehungs-Stand. `wer` = kurze Beschreibung der Paare. */
  /** `narbe`: dazu auf die Narbe von a zu b. `narbeWeniger`: Narbe beider um so viel Richtung 0. `verdeckt`: vor der Wahl nichts zeigen. */
  | { art: "beziehung"; paare: Array<{ a: string; b: string; punkte: number; narbe?: number; narbeWeniger?: number }>; wer: string; verdeckt?: boolean }
  /** BACKSTAGE (katalog-backstage.ts): Wette, Formkarten-Wort oder Hinweis. `satz` = Zeile nach der Wahl; abgerechnet in takt-backstage.ts. */
  | { art: "backstage"; satz: string; spiel: BackstageSpiel }
  /** Binde umhaengen wie von Hand (samt deren Moral-Preis mitten in der Saison). */
  | { art: "kapitaen"; spielerId: string; wer: string; rolle: "kapitaen" | "vize" }
  /** Versprechen „bleibt auch naechste Saison“: abgerechnet am ersten Spieltag der neuen Saison (lib/ereignisse/takt-spieler.ts). */
  | { art: "bleibt"; spielerId: string; wer: string; gebrochen: number; fans: number }
  /** Trainingsmodus dieser Spieler umstellen (wie im Training von Hand, jederzeit wieder aenderbar). */
  | { art: "training"; spielerIds: string[]; modus: "leicht" | "mittel"; wer: string }
  /** Zustand eines Gebaeudes, `punkte` auf 0 bis 100. */
  | { art: "zustand"; facilityId: string; punkte: number; sperren?: boolean; wer: string }
  | ({ art: "zusage"; spielerId: string; wer: string } & EreignisZusageVorgabe)
  /** Versprechen, das nicht an Einsaetzen haengt. `satz` = fertige Zeile am Brief, beim Zustellen geschrieben. */
  | { art: "wette"; wette: EreignisWetteVorgabe; satz: string }
  /** WORT_ZAEHLT: seine Kaderrolle neu festlegen; `stern` = trotz gefallener Werte bekraeftigt. `satz` = fertige Anzeigezeile. */
  | { art: "rolle"; spielerId: string; wer: string; rolle: KaderRolle; stern: boolean; satz: string }
  /** GESPRAECH_ZWEI: Gehalt je Saison neu setzen, der Vertrag laeuft sonst weiter. */
  | { art: "gehalt"; spielerId: string; wer: string; alt: number; neu: number; satz: string }
  /** GESPRAECH_ZWEI: ein Versprechen geben wie aus der Ansprache (dieselbe Pruefung und Buchung, lib/morale/versprechen.ts). */
  | { art: "versprechen"; spielerId: string; wer: string; versprechen: VersprechenArt; satz: string }
  /** PRESSE: wirkt auf die laufende Geschichte des Klubs. Vor der Wahl unsichtbar, danach steht `satz`. */
  | { art: "presse"; wirkung: import("@/lib/morale/presse-kern").PresseWirkung; satz: string };

export type BackstageSpiel =
  | { typ: "wette"; a: string; b: string; spieltag: number; preis: boolean }
  | { typ: "karte"; spielerId: string; kartenIds: string[]; bis: number }
  | { typ: "hinweis" };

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
  /** Nachzahlung an die Liga: auch ohne Geld in der Kasse faellig, die Antwort ist nie gesperrt. */
  zwang?: boolean;
  /** Gleiche nette Geste an dieselben Personen: 2. Mal halb, 3. Mal ein Viertel (Gewoehnung). */
  geste?: string;
  /** TEXTBAUSTEINE: was der Manager dabei sagt. Nur Anzeige, verraet keine Folgen. */
  satz?: string;
  /** TEXTBAUSTEINE: wie der Spieler reagiert; erst nach der Wahl zu sehen. */
  reaktion?: { id: string; text: string };
  /** Nur „nein“ im Gehaltsgespraech: seine Reaktion, wenn die Verhandlung am Tisch platzt. */
  reaktionGeplatzt?: { id: string; text: string };
};

/** VERSPRECHEN (M8, lib/morale/versprechen.ts): wofuer das Wort gegeben wurde. Ohne Angabe: Einsaetze. */
export type VersprechenArt = "einsaetze" | "rolle" | "vertrag" | "gebaeude";

export type EreignisZusage = EreignisZusageVorgabe & {
  spielerId: string;
  /** Erster Spieltag (1-basiert), der zaehlt. */
  abSpieltag: number;
  bisSpieltag: number;
  status: "offen" | "gehalten" | "gebrochen" | "entfallen";
  stand: number;
  /** Gesetzt beim Abschluss. */
  geschlossenSpieltag?: number;
  /** War im Fenster verletzt oder gesperrt: dann gilt die Zusage nicht als gebrochen. */
  verhindert?: boolean;
  art?: VersprechenArt;
  /** Nur bei `art: "rolle"`: die versprochene Kaderrolle. */
  rolle?: KaderRolle;
  /** KI-Klub: haelt er sein Wort (Charakter des Sportchefs)? `false` = die Aufstellung nimmt keine Ruecksicht darauf. */
  haelt?: boolean;
  /** Nur bei `art: "vertrag"`: dem Spieler wurde ein Angebot vorgelegt (egal mit welchem Ausgang). */
  gespraech?: boolean;
  /** Nur bei `art: "gebaeude"`: Zielstufe des Trainingszentrums und Termin als laufende Spieltagszahl (`bauPosition`). */
  gebaeude?: { zielStufe: number; fristPos: number };
  /** Aus einem Gespraech unter vier Augen (S91): ein Bruch laesst es platzen. */
  beschwerde?: true;
  /** Um Aufschub wurde gebeten (einmal je Versprechen). */
  aufschub?: "ja" | "nein";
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
  /** Welcher Takt-Platz verbraucht wurde (Welt-Briefe: "welt", Kabinen-Briefe: "kabine"). */
  platz: EreignisEbene | "kabine" | "tipp" | "schicksal" | "endspurt" | "nachtrag" | "karte";
  /** Kabinen-Briefe: der zweite Spieler (Wunsch-Freund bzw. Streitgegner), bleibt auch im schlanken KI-Eintrag. */
  partnerId?: string;
  tipp?: SpielerTipp;
  /** Gespraech (S91): worueber er sich beschwert. Bleibt auch im schlanken KI-Eintrag. */
  /** Geplatztes Gespraech (S91) schon in einen Wechselwunsch oder in keinen uebersetzt: wird nicht noch einmal gelesen. */
  beschwerdeErledigt?: true;
  /** PRESSE: dieses geplatzte Gespräch bzw. gehaltene Wort wurde schon in eine Geschichte gelesen (oder verworfen). */
  presseGelesen?: true;
  beschwerde?: { grund: "einsaetze" | "gehalt"; vergleichId: string; stark: boolean };
  /** Welt-Brief mit mehreren Meldungen: die Katalognummern darin. */
  teile?: string[];
  titel: string;
  text?: string[];
  /** Meldung ohne Wahl: ein Knopf, der zur passenden Seite fuehrt. */
  knopf?: { label: string; ansicht: "scoutingCenterV2" } | null;
  kacheln?: { label: string; wert: string }[];
  /** Schon beim Zustellen passiert und gebucht („Schon passiert“), unabhaengig von der Antwort. */
  vorab?: EreignisFolge[];
  optionen?: EreignisOption[];
  standardOptionId: string | null;
  fristSpieltage: number | null;
  /** Vorschuss: so viele Raten sind schon zurueckgeflossen. */
  zurueck?: number;
  antwort?: EreignisAntwort | null;
  zusage?: EreignisZusage | null;
  /** Quittung eines Versprechens (ZE1): die Moral zum Ausgang, nur Anzeige (gebucht wird an der Zusage). */
  ausgangMoral?: number;
  wette?: EreignisWette | null;
};

export type EreignisBuch = {
  version: 1;
  eintraege: EreignisEintrag[];
  /** Weltfaktor der Vorsaison, beim Saisonwechsel gemerkt (Anlass fuer W01/W02). */
  weltfaktorVorsaison?: { seasonId: string; factor: number } | null;
  /** Ausblick (Mittel der spaeteren Prognose) der Vorsaison, Anlass fuer W03. */
  ausblickVorsaison?: { seasonId: string; wert: number } | null;
};
