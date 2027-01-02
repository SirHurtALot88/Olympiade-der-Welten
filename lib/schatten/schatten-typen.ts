/**
 * SCHATTEN-WELT (T1, 19.12., Konzept `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitt 11/11a, Doku `docs/regeln/schatten-welt.md`).
 *
 * Vier Kontinente mit je 40 Klubs (2 Ligen zu 20) laufen nur mit Zahlen mit: Kader als Spieler-Kennungen, Kasse, Verlauf. Keine Arena,
 * keine Aufstellung, kein Spieltag. Die Kader bestehen aus ECHTEN Spielern des freien Pools (damit spaeter Cup und Auslandsangebote
 * echte Spieler zeigen). Gespeichert wird bewusst klein: je Vertrag drei Zahlen.
 */

export type KontinentId = "AUR" | "SOL" | "BRU" | "VES";

/** Ein Vertrag im Ausland: `p` Spieler-Kennung, `g` Jahresgehalt (C), `e` die LETZTE Saison des Vertrags (Saisonnummer, einschliesslich). */
/** `f`: bei einem Wechsel zugesagtes Gehalt (Stempel `auslandMarkt`), bleibt bis Vertragsende unverändert. */
/** `fest`: bei uns gekauft; der Klub verkauft, ersetzt oder entlaesst ihn bis zum Jahresabschluss nicht (Chris 26.12.: kein „kaufen und direkt entlassen“). */
/** `lh`: von uns hierher verliehen (`lib/leihe/leihe-ausland.ts`): der Kadereintrag waehrend der Leihe; so lange gibt der Klub ihn nicht weiter. */
export type SchattenVertrag = { p: string; g: number; e: number; f?: 1; fest?: 1; lh?: import("@/lib/data/olyDataTypes").RosterEntry };

export type SchattenTeam = {
  /** Kennung wie in `data/source/schatten-teams.json` ("AUR-1-01"). */
  id: string;
  k: KontinentId;
  /** 1 oder 2: Liga des Kontinents. */
  liga: 1 | 2;
  /** Kasse in C (darf negativ werden: Schulden). */
  kasse: number;
  spieler: SchattenVertrag[];
  /** GM des Klubs (Stempel `auslandsGm`, `lib/schatten/auslands-gm.ts`); fehlt = ohne GM. */
  gm?: string;
  /** GELD_LUECKEN: Handgeld und Abfindungen seit dem letzten Saisonwechsel (Geld, das niemand bekam); beim Wechsel fliesst es ins Ausland zurueck. */
  ohneGegenueber?: number;
  /** Nach einer Entlassung: ab welcher Saison der heutige GM da ist und wer vorher da war. */
  gmSeit?: number;
  gmVorher?: string;
  /** Gebaute Ausbaustufen (Stempel `geldVerteilung`, `lib/schatten/auslands-ausbau.ts`); fehlt = keine. */
  ausbau?: number;
  /** Laufende Bankkredite (Stempel `kaderSicherung`, `lib/schatten/schatten-kredit.ts`); fehlt ohne Kredit. */
  kredite?: SchattenKredit[];
};

/** Ein Kredit eines Auslandsklubs: Restschuld, Zinssatz je Saison, Jahresrate (Annuitaet) und offene Raten. Ohne `geber` von der Bank. */
export type SchattenKredit = { rest: number; zins: number; rate: number; raten: number; /** Saison, in der er aufgenommen wurde (nur Stempel `saisonKredit`). */ saison?: number; /** Stempel `geldverleiher`: unser Team, das geliehen hat. */ geber?: string };

/** Geld zwischen einem unserer Teams und einem Auslandsklub, das auf der Seite unseres Teams noch zu buchen ist (`lib/schatten/klub-darlehen.ts`). Betrag positiv. */
export type KlubDarlehenBuchung = { geber: string; klub: string; art: "vergabe" | "zins" | "tilgung"; betrag: number; saison: number };

/** Eine Zeile je Kontinent und Saison (nur Summen), die letzten fuenf Saisons bleiben. */
export type SchattenKontinentJahr = {
  saison: number;
  k: KontinentId;
  /** Kasse plus Kaderwert (Marktwert) aller Klubs des Kontinents. */
  vermoegen: number;
  kasse: number;
  /** Summe der negativen Kassen (positiver Betrag). */
  schulden: number;
  imMinus: number;
  teams: number;
  /** Top-6-Marktwertsumme des besten Klubs, des Mittels der besten drei und aller Klubs, jeweils geteilt durch das beste eigene Team. */
  top1: number;
  top3: number;
  schnitt: number;
  kaderSchnitt: number;
  /** Gehalt geteilt durch Einnahmen (Summe ueber den Kontinent). */
  gehaltsquote: number;
  /** Zahl der Spieler ohne Verein in der ganzen Welt am Ende der Saison. */
  freiePool: number;
  /** Ligafaktor, mit dem die Saison gerechnet wurde. */
  faktor: number;
};

/** Handel einer Saison (Anzeige und Messung): unter den Auslands-Klubs und mit unseren Teams. */
export type SchattenHandelJahr = {
  saison: number;
  /** Zahl und Volumen (C) der Kaeufe unter den Auslands-Klubs. */
  intern: number;
  internVolumen: number;
  /** Zahl und Volumen (C) der Kaeufe von Spielern unserer Teams. */
  vonUns: number;
  vonUnsVolumen: number;
};

/**
 * SCHNELL-WERTUNG der Auslandsklubs (T4, Stempel `schattenWertung`): Tabelle, Ergebnisse und PP der Saison, nur Zahlen, bewusst klein.
 * Klubs werden ueber ihren Index in `SCHATTEN_STAMM` (0 bis 159) angesprochen, Spieler ueber ihre Kennung.
 */
export type SchattenVerletzung = [spielerId: string, spieltag: number, dauer: number, diagnose?: string];

export type SchattenWertungDaten = {
  version: 1;
  /** Saisonnummer, zu der diese Zahlen gehoeren; beginnt eine neue Saison, wird die alte Tabelle zur `vorsaison` (nur Plaetze). */
  saison: number;
  /** Letzter gewerteter Spieltag (1 bis 20) dieser Saison, gegen doppelte Buchung. */
  bisSpieltag: number;
  /** Je Klub (Index in `SCHATTEN_STAMM`): [Punkte, Siege mit 3 Punkten, Siege mit 2 Punkten, Remis, Niederlagen, Punkteverhaeltnis]. */
  tabelle: number[][];
  /** Alle Duelle der Saison flach, je Duell fuenf Zahlen: Spieltag, Disziplin (0 oder 1 des Spieltags), Klub A, Klub B, Verhaeltnis aus Sicht von A (+ A siegt, 0 Remis). */
  duelle: number[];
  /** PP je Spieler der Saison: [Kennung, Summe der PP, Einsaetze, bester Einsatz]. */
  spieler: Array<[string, number, number, number]>;
  /** PP je Disziplin, nur fuer Spieler, die ein Spieler-Tipp nennen kann (Teil `tipp`). */
  jeDisziplin?: Record<string, Record<string, number>>;
  /** Verletzungen der Saison (Stempel `auslandsVerletzungen`): [Kennung, Spieltag der Verletzung, Ausfall in Spieltagen]. Fehlt ohne Regel. */
  verletzungen?: SchattenVerletzung[];
  /** Plaetze der Vorsaison je Klub (Index in `SCHATTEN_STAMM`, Platz in der eigenen Liga, 1 = Meister). */
  vorsaison?: { saison: number; platz: number[] };
  /**
   * Plaetze aller abgeschlossenen Saisons, juengste zuerst, hoechstens fuenf (Stempel `ligageld` = `wertung`: die Mehrjahreswertung des Ligagelds). Je Eintrag wie `vorsaison`:
   * Index in `SCHATTEN_STAMM`, Platz in der eigenen Liga (Liga der jeweiligen Saison, siehe `ausland-liga.ts`). Fehlt in Staenden vor dieser Scheibe.
   */
  platzHistorie?: Array<{ saison: number; platz: number[] }>;
};

/**
 * CHRONIK DER AUSLANDSKLUBS (2.1.27, Chris: „dass wirklich mal die Finanzen da getrackt werden“, Abgänge und Zugänge). Reine Mitschrift für die
 * Teamseite (`lib/schatten/auslands-chronik.ts`), keine Rechenstelle liest sie. Klubs über den Index in `SCHATTEN_STAMM`, -1 = ohne Verein.
 */
export type AuslandsChronik = {
  /** Saison, ab der mitgeschrieben wird. */
  seit: number;
  /** Je abgeschlossener Saison: je Klub fünf Zahlen [Kaderwert, Gehälter, Kasse (alle am Saisonende), Einnahmen, gezahlte Gehälter der Saison]. */
  saisons: Array<{ saison: number; w: number[] }>;
  /** Wechsel: [Saison, 0 = Saisonmitte / 1 = Saisonende, Spieler, von Klub, an Klub, Ablöse, Marktwert]. Wechsel unserer Teams stehen in `transferHistory`. */
  wechsel: Array<[number, 0 | 1, string, number, number, number, number]>;
};

export type SchattenWeltDaten = {
  version: 1;
  /** Siehe `AuslandsChronik`; fehlt in Ständen, in denen noch kein Fenster seit dem Einbau lief. */
  chronik?: AuslandsChronik;
  /** Saisonnummer, NACH deren Ende die Welt angelegt wurde (die Klubs spielen ab der naechsten mit). */
  angelegtNach: number;
  /** Saisonnummer des letzten Jahresabschlusses (gegen doppelte Buchung). */
  letzterAbschluss: number;
  /** AUF- UND ABSTIEG (Stempel `auslandAufAbstieg`): je Saisonende, wer die Liga gewechselt hat; fehlt ohne Regel. */
  aufAbstieg?: Array<{ saison: number; auf: string[]; ab: string[] }>;
  teams: SchattenTeam[];
  verlauf: SchattenKontinentJahr[];
  /** Handel der letzten Saisons (T5 bis T7); fehlt in Staenden vor dieser Scheibe. */
  handel?: SchattenHandelJahr[];
  /** Kennung der letzten Handelsrunde unter den Klubs (`<saison>:ende` oder `<saison>:mitte`), gegen doppeltes Rechnen. */
  letzteHandelsrunde?: string;
  /** Schnell-Wertung der laufenden Saison (T4); fehlt ohne Stempel `schattenWertung` und in Staenden vor dieser Scheibe. */
  wertung?: SchattenWertungDaten;
  /** Stempel `ligageld` (20.12.): die Welt rechnet das Ligageld (Sockel + Preisgeld nach Platz, Liga 2 halb, Geldkraft des Kontinents) neben ihrem eigenen Topf. Wird je Saison nach dem Stempel gesetzt. */
  ligageld?: boolean;
  /** Zusatz zu `ligageld` (Stempelwert `wertung`, 21.12.): das Ligageld folgt der Mehrjahreswertung (Plaetze der letzten Saisons) statt dem Preisgeld der laufenden Saison. */
  ligageldWertung?: boolean;
  /** Zusatz zu `ligageldWertung` (Stempelwert `laufend`, 21.12.): die Schnell-Wertung der laufenden Saison zaehlt mit Gewicht 5, dazu die vier letzten Vorjahre. */
  ligageldLaufend?: boolean;
  /** Sponsor-Topf je Auslandsliga (`<Kontinent>-<Stufe>`) der letzten Saison, Bezug der Bremse (nur mit Stempel `auslandBuchung`). */
  topf?: Record<string, number>;
  /** Stempel `geldverleiher`: noch nicht bei unserem Team gebuchte Darlehens-Zahlungen; `verbucheKlubDarlehen` raeumt sie ab. */
  darlehenBuchungen?: KlubDarlehenBuchung[];
};

/** Statische Angaben je Klub (`data/source/schatten-teams.json`): Name und Ruf aendern sich im Spiel nicht. */
export type SchattenTeamStamm = {
  id: string;
  kuerzel: string;
  name: string;
  kontinent: KontinentId;
  liga: string;
  ligaName: string;
  ligaStufe: 1 | 2;
  ruf: number;
  schwerpunkt: string;
  story: string;
  farben: [string, string];
};

export type SchattenKontinentStamm = {
  id: KontinentId;
  name: string;
  staerke: "stark" | "schwach";
  geldkraft: number;
  lore: string;
  farben: [string, string];
  ligen: Array<{ id: string; name: string; teams: number }>;
};

/**
 * EIN AUSLANDSANGEBOT an eines unserer Teams (T5 bis T7, `seasonState.auslandsAngebotListe`). Steht im Spielstand, damit Anzeige,
 * Moral und Vollzug dieselbe Zahl lesen (gezeigt = gebucht).
 *
 * Ablauf: `offen` (Postfach, Mensch entscheidet; die KI entscheidet sofort) -> `angenommen` (vorgemerkt) -> `vollzogen` im Fenster zur
 * Saisonmitte; oder `abgelehnt` / `verfallen` (Folge: Moral) / `entfallen` (beim Vollzug ging etwas nicht mehr: Kasse, Kader, Deckel).
 */
export type AuslandsAngebotStatus = "offen" | "angenommen" | "abgelehnt" | "verfallen" | "vollzogen" | "entfallen";

export type AuslandsAngebotRecord = {
  id: string;
  seasonId: string;
  /** Unser Team (Verkaeufer), Eintrag im Kader und Spieler. */
  teamId: string;
  activePlayerId: string;
  playerId: string;
  /** Der Klub im Ausland (`data/source/schatten-teams.json`) und sein Kontinent. */
  kaeuferId: string;
  kontinent: KontinentId;
  /** Anzeigenamen (Klub und Kontinent), damit das Postfach keine Stammdaten laden muss. */
  kaeuferName: string;
  kontinentName: string;
  /** Gebotene Ablöse in C (Brutto, vor dem Restgehalt, das wie bei jedem Verkauf abgezogen wird). */
  betrag: number;
  /** Unser Verkaufswert (VK) zur Zeit des Angebots; der Aufschlag ist `betrag - vk`. */
  vk: number;
  /** Stempel `auslandsPreis` "neu": Preis = MW mal (1 + Spanne mal Anteil); `luecke` = Anteil des MW, der in die Top-6 des Kaeufers geht (0..1). */
  preisRegel?: "neu";
  luecke?: number;
  /** Restgehalt (Buyout), das wie bei jedem Verkauf vom Brutto abgeht; erwarteter Erloes = `betrag - restgehalt`. */
  restgehalt: number;
  mw: number;
  /** Jahresgehalt beim Auslandsklub und heutiges Gehalt bei uns (C). */
  gehaltDort: number;
  /** Stempel `auslandMarkt`: `gehaltDort` ist zugesagt und wird so gebucht. */
  gehaltFest?: boolean;
  /** Stempel `kaufBedarf`: der Klub hat gezielt gesucht (statt nur nach Marktwert), und wofuer. */
  bedarf?: "nachfolge" | "spezialist" | "talent";
  /** Mit `bedarf` = "spezialist": der gesuchte Kernwert. */
  bedarfKern?: "pow" | "spe" | "men" | "soc";
  /** Stempel `auslandMarkt`: Angebot aus dem Fenster zum Saisonwechsel (eigene Zählung je Fenster). */
  fenster?: "wechsel";
  /** Beim Nachlegen: was der umworbene Spieler sagt und die Moral, die daraus gebucht wurde. */
  reaktion?: { punkte: number; satz: string };
  /** Gegenforderung des Verkaeufers (einmal je Angebot); `betrag` ist danach die Zusage bzw. das letzte Wort des Klubs. */
  gefordert?: number;
  /** Aus welchem Schritt der Marktwoche (`lib/ai/ki-markt-runde.ts`) das Angebot kommt. */
  marktRunde?: string;
  gehaltJetzt: number;
  /** Letzte Saison des angebotenen Vertrags (Saisonnummer). */
  vertragsEnde: number;
  status: AuslandsAngebotStatus;
  /** Gebuchte Spieltage zur Zeit der Erstellung bzw. der Entscheidung (Moral-Abbau und Verfall rechnen daran). */
  erstelltSpieltag: number;
  entschiedenSpieltag?: number;
  /** Wer entschieden hat: `mensch` oder `ki`. */
  entscheidung?: "mensch" | "ki";
  /** Mutige Auslandsklubs (Stempel `kiDirektAusland`): wie oft der Klub nach einer Absage schon nachgelegt hat. */
  nachgebote?: number;
  /** Diese Absage hat der Klub mit einem hoeheren Angebot beantwortet; fuer die Moral zaehlt erst die letzte. */
  nachgelegt?: boolean;
  /** Warum `entfallen` oder `abgelehnt` (nur Anzeige). */
  grund?: string;
  /** Tatsaechlich gebuchter Erloes nach Restgehalt (nur `vollzogen`). */
  erloes?: number;
  /**
   * Der Verkaeufer wollte verkaufen (22.12.): Angebot auf die Transferliste oder Verkauf durch den Spielervermittler. Zaehlt nicht in die
   * Deckel. `wunschpreis` wie beim Angebot ausgeschrieben (beim Vermittler `null`).
   */
  /** VERKAUFSWEGE: Gebuehr des Spielervermittlers, geht beim Wechsel vom Betrag ab. */
  vermittlerGebuehr?: number;
  verkaufsweg?: { art: "transferliste" | "vermittler"; wunschpreis: number | null };
};
