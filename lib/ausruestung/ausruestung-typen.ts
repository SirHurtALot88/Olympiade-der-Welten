/**
 * AUSRUESTUNG: TYPEN (Phase 1a, 22.11., docs/design/ausruestung-pilot-bauplan-22-11.md, Konzept zwischen-den-spieltagen-22-11.md §§ 58-66).
 *
 * Besitz steht auf der OBERSTEN Ebene des Spielstands (`gameState.ausruestung`), je Team getrennt. Phase 1a kennt nur BESITZ:
 * Lager, Materialien, Teile, Ruhm, Truhen. Nichts davon beruehrt die Wertung (`wirkung: "keine"`).
 */
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";

export type AusruestungAttribut = PlayerGeneratorAttributeKey;

export type Seltenheit = "standard" | "selten" | "episch" | "legendaer";

export type FamilieId = "lederruestung" | "plattenpanzer" | "robe" | "handschuhe" | "schuhe" | "helm" | "umhang" | "amulett";

export type MaterialId = "seil" | "eisen" | "feder" | "linse" | "rauchkraut" | "kristall" | "banner" | "leder";

/** Die vier Disziplinfarben (Power, Speed, Mental, Social). */
export type DisziplinFarbe = "pow" | "spe" | "men" | "soc";

export type TruhenArt = "holz" | "eisen" | "gold";

export type PflegeAffix = "robust" | "pflegeleicht" | "leicht";

/** Ein Affix: `+X auf ein Attribut` (laeuft spaeter wie jeder Bonus durch die Matrix) oder ein Pflege-Affix. */
export type Affix =
  | {
      art: "attribut";
      attribut: AusruestungAttribut;
      wert: number;
      /** Zweischneidig: das Affix ist 1,5-mal so gross und zieht ein anderes Attribut herunter (Wert negativ). */
      malus?: { attribut: AusruestungAttribut; wert: number } | null;
      /** Eingeschraenkt: wirkt nur in einer Disziplinfarbe oder in einer einzelnen Disziplin, dafuer 1,5-mal so gross. */
      nur?: { farbe: DisziplinFarbe } | { disziplin: string } | null;
    }
  | { art: "pflege"; pflege: PflegeAffix };

/** Ein Ausruestungsteil im Lager. Teile sind eigene Gegenstaende mit Kennung, Materialien dagegen Stapel. */
export type Teil = {
  id: string;
  familie: FamilieId;
  seltenheit: Seltenheit;
  name: string;
  affixe: Affix[];
  /** Woher: Truhe (Art) oder Spielstart. Nur Anzeige und Verlauf. */
  herkunft: { quelle: "truhe"; truhe: TruhenArt; kisteNr: number } | { quelle: "start" };
};

export type MaterialStapel = { material: MaterialId; anzahl: number };

/** Ein belegter Lagerplatz: ein Teil oder ein Materialstapel. */
export type LagerPlatz = { art: "teil"; teil: Teil } | { art: "material"; stapel: MaterialStapel };

/** Ein Fund einer Truhe: Ausruestung oder Material. Vor der Wahl im Spielstand gespeichert. */
export type Fund = { art: "teil"; teil: Teil } | { art: "material"; material: MaterialId; anzahl: number };

export type OffeneKiste = {
  truhe: TruhenArt;
  kisteNr: number;
  /** Spieltag-Zaehler (Ausruestung), an dem die Kiste aufging. */
  spieltag: number;
  funde: [Fund, Fund, Fund];
  /** Wie die Kiste bezahlt wurde: Ruhm oder Gutschein (nur fuer die Anzeige). */
  bezahlt: "ruhm" | "gutschein";
  /** Ruhm-Regel 2: die Truhe, die bezahlt und mit Teilen zu `truhe` aufgewertet wurde (nur Anzeige und Verlauf). */
  aufgewertetVon?: TruhenArt;
  /** Anlass aus einer Heldentat (P11): steht auf der Truhe. */
  anlass?: string;
};

export type TruhenGutscheine = Record<TruhenArt, number>;

/** Eine Zeile des Verlaufs (kurz gehalten, letzte Zeilen): fuer Meldungen in der Seite. */
export type AusruestungVerlauf = {
  spieltag: number;
  text: string;
};

/** Ein Ergebnis einer Disziplin an einem Spieltag, wie es in der Ruhm-Tafel steht (gespeichert beim Buchen: gezeigt = gebucht). */
export type RuhmTagSeite = {
  disziplin: string;
  seite: "d1" | "d2";
  ergebnis: "sieg" | "remis" | "niederlage" | "platz";
  /** Nur bei `platz` (Pod): 1 bis 4. */
  platz?: number;
  punkte: number;
  favorit: boolean;
};

/** Ruhm eines Spieltags nach Quellen (nur fuer Teams von Menschen gespeichert, hoechstens `VERLAUF_MAX` Tage). */
export type RuhmTag = {
  seasonId: string;
  matchdayId: string;
  /** Nummer in der Saison (1-basiert), `null`, wenn die ID nicht in der Saison steht. */
  nr: number | null;
  antritt: number;
  punkte: number;
  favorit: number;
  /** Holz-Gutschein fuer den Liga-Tagesbesten einer Disziplin. */
  tagesbester: boolean;
  seiten: RuhmTagSeite[];
};

export type RuhmHerkunft = { antritt: number; punkte: number; favorit: number };

export type TeamAusruestung = {
  ruhm: number;
  /** Teile: Zaehler, kein Lagerplatz (Bauplan C7). Aus Zerlegen und nicht gewaehlten Funden. */
  teile: number;
  lager: LagerPlatz[];
  gutscheine: TruhenGutscheine;
  /** Anlaesse der Gutscheine aus Heldentaten (26.12., P11), aelteste zuerst. Wer einen Gutschein dieser Art oeffnet, verbraucht den ersten. */
  anlaesse?: Array<{ art: TruhenArt; text: string }>;
  offeneKiste: OffeneKiste | null;
  /** Wie viele Kisten dieses Team geoeffnet hat: Teil der Wuerfel-Saat, nie zurueckgesetzt. */
  kisten: number;
  /** Spieltag-Zaehler des letzten Ruhm-Golds; `null` = noch nie. */
  letztesRuhmGold: number | null;
  verlauf: AusruestungVerlauf[];
  /** Ruhm-Regel 2 (05.12.): Ruhm je Spieltag nach Quellen, nur fuer Menschen. Alte Spielstaende haben das Feld nicht. */
  ruhmTage?: RuhmTag[];
  /** Ruhm-Regel 2: insgesamt verdienter Ruhm nach Quelle (alle Teams). */
  ruhmHerkunft?: RuhmHerkunft;
  /**
   * PHASE 2 (06.12.): Belegung je Spieler `{ [playerId]: [teilId|null, teilId|null] }` (zwei freie Plaetze, Entscheidung 1). Die Teile
   * stehen in `getragen`, NICHT im Lager (ein getragenes Teil belegt keinen der 16 Lagerplaetze). Fehlt bei alten Staenden.
   */
  belegung?: Record<string, [string | null, string | null]>;
  /** Die Teile, die gerade getragen werden (Quelle der Wahrheit fuer `belegung`; ein Teil hoechstens einmal). */
  getragen?: Teil[];
};

export type AusruestungSpielstand = {
  version: 1;
  /** Saat des Spielstands: einmal beim Anlegen festgelegt, danach nie mehr geaendert. */
  saat: string;
  /** Zaehlt die gebuchten Spieltage (fuer den Gold-Abstand), je Spieltag einmal. */
  spieltage: number;
  teams: Record<string, TeamAusruestung>;
  /** Schon gutgeschriebene Wertungen, Schluessel `<seasonId>|<matchdayId>:<seite>` bzw. `<seasonId>|<matchdayId>`. Wird beim Saisonwechsel gekuerzt. */
  gebucht: Record<string, true>;
  /** Platzierungs-Gold je Saison (`<seasonId>:halbzeit`, `<seasonId>:ende`), je einmal. */
  platzierungGebucht: Record<string, true>;
  /**
   * PHASE 2: was ein Browser von FREMDEN Teams sehen darf (Getragenes ist offen, das Lager nicht; Konzept §54). Nur in der gefilterten
   * Nutzlast gesetzt (`ausruestung-sicht.ts`); der Server liest direkt aus `teams`.
   */
  offen?: Record<string, { belegung: Record<string, [string | null, string | null]>; getragen: Teil[] }>;
  /**
   * PHASE 2 (Review 06.12.): die Belegung je Team, WIE SIE BEI DER BUCHUNG eines Spieltags war, Schluessel `<seasonId>|<matchdayId>`.
   * Wird mit dem ersten Commit des Spieltags (D1) geschrieben und nie ueberschrieben; Buchung der zweiten Seite und Anzeige gebuchter
   * Spieltage lesen sie statt der Live-Belegung (Bauplan C4). Bei Regel „attribute“ steht je gebuchtem Spieltag IMMER ein Schluessel (leer = nichts getragen); alle Spieltage der laufenden Saison bleiben stehen. Offen (Getragenes ist oeffentlich).
   */
  /**
   * NOTBREMSE (`OLY_AUSRUESTUNG=aus-sofort`, Review 06.12.): nur in der gefilterten Browser-Nutzlast gesetzt (`ausruestung-sicht.ts`). Die Seite zeigt dann
   * „Ausrüstung pausiert“ ohne Schreib-Knoepfe; der Server-Stand kennt das Feld nicht.
   */
  bremse?: true;
  schnappschuss?: Record<string, Record<string, { belegung: Record<string, [string | null, string | null]>; getragen: Teil[] }>>;
};

export type AusruestungWirkung = "keine" | "attribute";

/** Ein Eintrag der Wechselliste des Regel-Stempels: gilt ab Spieltag `ab` (`null` = ab Saisonbeginn). */
export type AusruestungRegelWechsel = {
  ab: string | null;
  besitz: boolean;
  wirkung: AusruestungWirkung;
  schmiede: 0 | 1 | 2 | 3 | 4 | 5;
  effekte: "aus" | "pilot1";
  /** PHASE 2 (06.12., Entscheidung 2): Deckel des Eignungs-Aufschlags je Spieler und Disziplin. Fehlt = 8. */
  deckel?: number;
  /** PHASE 2 (06.12., Entscheidung 3): Regler auf den Aufschlag (Start 1,0), gedreht statt Katalogwerte zu aendern. Fehlt = 1. */
  regler?: number;
};

export type AusruestungRegelStempel = {
  seasonId: string;
  wechsel: AusruestungRegelWechsel[];
};
