/** Die Assistentin erzählt (27.12., „Erzähl mir …“): was sie zurückgibt. Nur Daten, keine Regel und keine Buchung. */

export type RueckblickAuswahl = "seit" | "saison" | "letzte";

export const RUECKBLICK_AUSWAHL: ReadonlyArray<{ id: RueckblickAuswahl; label: string }> = [
  { id: "seit", label: "Seit dem letzten Mal" },
  { id: "saison", label: "Diese Saison" },
  { id: "letzte", label: "Letzte Saison" },
];

/** Ein Stück Text; Namen tragen ihre Kennung und werden in der Anzeige zum unterstrichenen Profil-Link. */
export type RueckblickStueck = string | { art: "spieler" | "klub"; id: string; name: string };

export type RueckblickSatz = {
  stuecke: RueckblickStueck[];
  /** Woher der Satz stammt (Gegenlesen, nicht angezeigt). */
  quelle: string;
};

export type RueckblickBereich =
  | "verlauf"
  | "star"
  | "ueber2"
  | "glanz"
  | "ueber"
  | "unter"
  | "unter2"
  | "derby"
  | "schluessel"
  | "kauf"
  | "kaufbilanz"
  | "verkauf"
  | "disziplin"
  | "verletzung"
  | "versprechen"
  | "abschied";

/** Ein Stichpunkt: eine Aussage mit Einordnung. Punktzahlen stehen nur im Hinweis beim Darüberfahren. */
export type RueckblickPunkt = RueckblickSatz & {
  bereich: RueckblickBereich;
  marke: string;
  /** Bedeutung, Überraschung und Nähe zum Klub; nur zur Auswahl, nie angezeigt. */
  gewicht: number;
  /** Etwas, das nicht gut lief: mindestens eines davon kommt hinein, wenn es eines gibt. */
  kritisch?: boolean;
  hinweis?: string;
  /** Bild: Porträt dieses Spielers, sonst Wappen dieses Klubs. */
  playerId?: string;
  teamId?: string;
};

export type Rueckblick = {
  auswahl: RueckblickAuswahl;
  titel: string;
  /** Ein Satz zum Bogen. */
  bogen: RueckblickSatz;
  punkte: RueckblickPunkt[];
  /** Die knapp nicht hineingekommenen (zum Gegenlesen). */
  knapp: RueckblickPunkt[];
};

/** Der Stand, bis zu dem sie zuletzt erzählt hat. */
/** `transfers`: Zeitpunkt (ISO) des jüngsten Transfers beim Merken. */
export type RueckblickMarke = { seasonId: string; spieltage: number; transfers: string };

export type RueckblickGemerkt = { bis: RueckblickMarke; davor: RueckblickMarke | null };
