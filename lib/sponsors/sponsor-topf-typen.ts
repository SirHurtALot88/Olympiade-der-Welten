/**
 * SPONSOR-TOPF: TYPEN (24.11., docs/design/sponsoren-rework-bau-24-11.md; Konzept docs/design/sponsoren-rework-22-11.md).
 *
 * Nur Typen, kein Code: olyDataTypes.ts importiert sie, ohne dass ein Rechenmodul in den Typkreis gezogen wird.
 */
import type { SponsorTyp, SponsorTypWerte } from "@/lib/sponsors/sponsor-typen-modell";

/** Vertragsart: Hebel h auf den Leistungsteil (0,5 / 1,0 / 1,5) und Zieleinsatz (0 / 4 / 8 C). */
export type SponsorVertragsart = "fest" | "leistung" | "praemie";

/** Die vier Farben, aus denen ein Team zwei Farb-Partner waehlt (Klassenfarbe = Disziplinfarbe). */
export type SponsorFarbe = "pow" | "spe" | "men" | "soc";

/**
 * "sterne" (07.12., docs/design/sponsoren-sterne-konzept-07-12.md): derselbe Liga-Topf wie "topf", aber Marken mit 1 bis 5 Sternen, Ruf statt
 * Passung, drei gestufte Angebote, neues Balancing Fest/Leistung/Praemie und Ziele als Bonus. Jede "topf"-Rechnung gilt auch unter "sterne"
 * (`sponsorTopfAktiv`); Vertraege ohne `sponsorTopf.sterne` (aus einer "topf"-Saison weitergerollt) rechnen bis zu ihrem Ende nach "topf".
 */
export type SponsorRegelVersion = "topf" | "sterne" | "alt";

/** Sterne einer Marke: 1 Lokal, 2 Regional, 3 National, 4 Premium, 5 Weltmarke. Feste Markeneigenschaft (`sponsor-marken-sterne.ts`). */
export type SponsorSterne = 1 | 2 | 3 | 4 | 5;
/** Worauf eine Marke besonders achtet: bestimmt, wem sie ein Angebot macht, welches Ziel sie stellt und (3 Sterne) Fest oder Praemie. */
export type SponsorBlick = "erfolg" | "werbewert" | "entwicklung" | "soliditaet" | "treue";
/** Vertragsform (24.12., Stempel `sponsorVertragsform`): wie viel fest ist und wie viel „Bonus bis zu“. */
export type SponsorVertragsformArt = "sicher" | "ausgewogen" | "risiko";
/** Die drei Angebote eines Teams: sicher (Stufe - 1), eigene Stufe, Griff nach oben (Stufe + 1). */
export type SponsorAngebotsStufe = "sicher" | "eigen" | "oben";
/** Die Aufgabe eines Sponsorziels (Konzept 6): jede mit messbarer Groesse, Start, Zielwert und Einfluss. */
export type SponsorZielTyp = "aushaengeschild" | "werbegeld" | "farbplatz" | "entwicklung" | "saisonergebnis" | "termine";

/** Was eine Marke unter "sterne" an ihrem Angebot und spaeter am Vertrag festschreibt. */
export type SponsorSterneProfil = {
  /** Regel `sponsorMix`: Zielanteil am Basiswert statt an den Sternen (am Angebot festgehalten). */
  mix?: boolean;
  /** Regel `sponsorSterneGewicht`: Gewicht des Sternunterschieds (am Angebot festgehalten; fehlt = `SPONSOR_MIX.sternGewicht`). */
  sternGewicht?: number;
  /** Regel `sponsorTypen`: Charakter des Sponsors und seine Faktoren (am Angebot festgehalten, siehe `sponsor-typen-modell.ts`). */
  typ?: SponsorTyp;
  typWerte?: SponsorTypWerte;
  sterne: SponsorSterne;
  hausfarbe: SponsorFarbe;
  blick: SponsorBlick;
  stufe: SponsorAngebotsStufe;
  /** Angebotene Vertragsarten (nicht jede Marke bietet jede Art). */
  arten: SponsorVertragsart[];
  laufzeiten: Array<1 | 2 | 3>;
  /** Ziel-Typ der Marke (aus dem Blick) und Hoechstbetrag des Ziel-Bonus in C; 1 Stern: kein Ziel. */
  zielTyp: SponsorZielTyp | null;
  zielMax: number;
  /** Sponsorentermine je Saison (0 bis 2). */
  termine: number;
  /** Treuebonus im 1. / 2. / 3. Vertragsjahr in C. */
  treue: [number, number, number];
  /** Stempel `sponsorTreue`: der Treuebonus zaehlt die Saisons mit der Marke ueber Verlaengerungen hinweg. */
  treueUeberSaisons?: boolean;
  /** Stempel `sponsorVertragsform`: die Form dieses Angebots; dann ist `zielMax` der „Bonus bis zu“ aus dem Sponsorwert, festgeschrieben bei der Unterschrift. */
  form?: SponsorVertragsformArt;
  /** Stempel `sponsorTreue`, Liga 2: fester Zuschlag auf den Sockel in C je Saison (statt eines groesseren Zielbonus). */
  sockelPlus?: number;
  /** Ein Satz: warum diese Marke anklopft (Ruf, Farbe, Blick). */
  warum: string;
  /** Die Sterne dieses Angebots wurden ausgelost (Stempel `sponsorLos`); die Seite zeigt dann Stufe gegen Ruf statt „Sicher / Griff nach oben“. */
  los?: boolean;
};

/** Eine Praemien-Marke: wer Rang `rang` oder besser erreicht, bekommt `betrag` (Trefferquote `quote` aus der festen Rangverteilung). */
export type SponsorPraemienMarke = { name: "Soll" | "Ueberraschung" | "Sensation"; rang: number; quote: number; betrag: number };

/** Ruf des Teams (0 bis 100), zerlegt, und die Ruf-Stufe 1 bis 5 nach dem Platz in der eigenen Liga. */
export type SponsorRufStand = {
  wert: number;
  stufe: SponsorSterne;
  platz: number;
  saison1: boolean;
  teile: Array<{ key: "beliebtheit" | "ambition" | "erfolg" | "werbewert" | "ruhm" | "verlaesslichkeit"; gewicht: number; wert: number }>;
};

/** Alles, was der Stichtag je Team festschreibt (Grundbetrag, Passung, Hebel, Erwartungsrang, Plan-Posten). */
export type SponsorTopfTeamStand = {
  teamId: string;
  liga: 1 | 2;
  /** Erwartungsrang, ungerundet, je Liga auf Summe 136 geschoben. Derselbe Anker wie beim Vorstand. */
  erwartungsrang: number;
  /** Beliebtheit (TeamIdentity.popularity), Eingang des Marktgroessen-Terms. */
  beliebtheit: number;
  /** Hebel der Vertragsart (0,5 / 1 / 1,5); ohne Vertrag 1. */
  hebel: number;
  vertragsart: SponsorVertragsart | null;
  /** Passung, normiert auf Liga-Mittel 1,00 (0,95 bis 1,05 vor der Normierung). */
  passung: number;
  /** Treuebonus dieser Saison in C (0 / 1 / 2). */
  treue: number;
  /** Grundbetrag G (ohne Treuebonus), nach Vorab-Zusage. */
  grundbetrag: number;
  /** Plan-Posten (Kosten B, uebrige Einnahmen P, Kaderwert W) am Stichtag. */
  kosten: number;
  planEinnahmen: number;
  kaderwert: number;
  /** Die zwei Farb-Partner; leer ohne Vertrag. */
  farben: SponsorFarbe[];
  /**
   * NUR UNTER "sterne" und nur fuer Vertraege mit Sternen: Sternfaktor (ersetzt die Passung), Wagnis-Faktor der Vertragsart (0,98 / 1 / 1,02),
   * Zielrang, Garantie, Leistungs-Konditionen, Praemien-Marken und das eingefrorene Ziel. Alle Betraege in C je Saison.
   */
  sterne?: {
    sterne: SponsorSterne;
    sternfaktor: number;
    wagnis: number;
    zielrang: number;
    garantie: number;
    fest: number;
    sockel: number;
    jePlatz: number;
    deckel: number;
    marken: SponsorPraemienMarke[];
    zielMax: number;
    ziel: { typ: SponsorZielTyp; start: number; ziel: number; null: number; schwelle?: number } | null;
  };
};

export type SponsorTopfEingefroren = {
  /** Gesamtfaktor F dieser Saison (Grundwert x Konjunktur). */
  faktor: number;
  /** Betriebsteil K_B (geklammert), K_B roh, Kader-Ersatz K_E, Uebertrag, Topf T, Hauptsponsor-Topf T_H. */
  betriebsteil: number;
  betriebsteilRoh: number;
  kaderErsatz: number;
  uebertrag: number;
  topf: number;
  hauptTopf: number;
  /** Farb-Topf je Farbe: [Liga 1, Liga 2] in C. */
  farbTopf: [number, number];
  /** Summe der Treueboni (vorab aus dem Topf genommen). */
  treueSumme: number;
  /** STERNE: Summe der Ziel-Reserven (Plan 50 % des Ziel-Bonus, vorab aus dem Topf genommen). */
  zielReserve?: number;
  /**
   * LIGA-WERT-RUECKKOPPLUNG (Entscheidung 1, 23.11.: "die Liga bleibt im Wert"): Liga-Wert (Summe Kasse + Summe Kaderwert) am Stichtag, die Abweichung
   * gegen den Stichtag der Vorsaison und die daraus fortgeschriebene, angewandte Korrektur des Topfs (C, positiv = Topf kleiner).
   */
  ligaWert: number;
  ligaWertDrift: number | null;
  wertKorrektur: number;
  sigma: number;
  teams: Record<string, SponsorTopfTeamStand>;
  gesperrtAm: string;
};

export type SponsorTopfVorlaeufig = {
  topf: number;
  /** Vorlaeufiger Grundbetrag je Team (ohne Zusage-Abschlag); die Vorab-Zusage ist 90 % davon. */
  grund: Record<string, number>;
};

/** Ein Sponsorentermin: Entscheidung statt Wuerfel (max. 2 je Saison und Team). */
export type SponsorTermin = {
  id: string;
  seasonId: string;
  teamId: string;
  /** Spieltag-Index (1..N), nach dem der Termin ansteht. */
  nachSpieltag: number;
  /** "truhe" (Ruhm-Regel 2, 05.12.): statt der 1,5 C eine Eisentruhe als Sachleistung, gleiche Form-Kosten. */
  status: "offen" | "zugesagt" | "abgesagt" | "truhe";
  /** Benannter Spieler, der bei Zusage am naechsten Spieltag Form -1 hat. */
  spielerId: string | null;
  betrag: number;
  entschiedenVon?: "mensch" | "ki";
  entschiedenAm?: string;
  /** Niemand hat geantwortet, die KI hat entschieden (M11a, nur neue Spiele): steht dann im Postfach. */
  ohneAntwort?: true;
};

export type SponsorRegelStempel = {
  seasonId: string;
  version: SponsorRegelVersion;
  /** Grundwert des Saisonfaktors (1,00); die Konjunktur der Saison steht in `eingefroren.faktor`. */
  saisonfaktor: number;
  /** kappa: 1 = Kader-Ersatz im Topf (Chris, 23.11.). In Saison 1 wirkt er nicht. */
  kaderErsatz: 0 | 1;
  /** Betriebsteil K_B der VORSAISON, Bezug der 15-%-Bremse. Fehlt in Saison 1 (Richtwert 32 x 62 C). */
  betriebsteilVorjahr: number | null;
  uebertrag: number;
  /** Erste Topf-Saison eines Spielstands, der vorher nach dem alten System lief: keine Bremse (es gibt keinen Betriebsteil der Vorsaison, der Richtwert gilt nur fuer neue Spiele). */
  ohneBremse?: boolean;
  /** Liga-Wert am Stichtag der Vorsaison und die dort angewandte Korrektur (Bezug der Rueckkopplung); `null` in der ersten Topf-Saison. */
  ligaWertVorjahr?: number | null;
  ligaWertKorrektur?: number;
  vorlaeufig: SponsorTopfVorlaeufig | null;
  eingefroren: SponsorTopfEingefroren | null;
  termine?: SponsorTermin[];
  /** Notbremse (OLY_SPONSOR_REGEL=aus-sofort): Grundbetrag zahlt weiter, Leistungsteil und Farb-Partner sind aus. */
  notbremse?: boolean;
  /**
   * LIGA-FAKTOR FUER ALLE EINNAHMEN (Chris, 07.12., nur neue Spiele): "alle" = kein Kader-Ersatz, keine Bremse, keine Liga-Wert-Korrektur; der
   * Faktor der Saison wirkt voll auf den Sponsor-Topf und gedaempft (Elastizitaet) auf Tickets und Marketing; Medaillen konstant
   * (Abfrage `einnahmenFaktorFuer`). Fehlt = bisher.
   */
  einnahmenFaktor?: "alle";
  /**
   * Elastizitaet je Bereich (Chris 07.12.: „marketing/arena ein wenig anders schwanken lassen als sponsoren … trifft die bereiche unterschiedlich“):
   * Bereichsfaktor = 1 + e x (F - 1). Sponsor 1 (voll), Arena 0,6, Marketing 0,8. Medaillen sind konstant (kein Faktor). Beim Anlegen festgeschrieben.
   */
  einnahmenElastizitaet?: { arena: number; marketing: number };
  /** "sterne": Verlaesslichkeit der Vorsaison je Team (0..100, zugesagte Termine), vom Saisonwechsel aus dem alten Stempel uebernommen. */
  verlaesslichkeit?: Record<string, number>;
  /** "sterne": Ruf je Team, beim Saisonwechsel bzw. Anlegen eingefroren (er bestimmt die Sterne der Angebote dieser Saison). */
  ruf?: Record<string, SponsorRufStand>;
  /** EIGENE SPONSOREN (S6): Ruf-Wert (0..100) der beiden Vorsaisons je Team, neueste zuerst; der Saisonwechsel schiebt den eingefrorenen Ruf der gerade beendeten Saison nach vorn. Speist den traegen Ruf (50/30/20). */
  rufVerlauf?: Record<string, number[]>;
  /** "sterne": Stand der Messgroesse des Sponsorziels je Team nach jedem gewerteten Spieltag (Verlauf auf der Seite, Postfach-Meldungen). */
  zielVerlauf?: Record<string, Array<{ spieltag: number; wert: number }>>;
};

/** Der Vertragsteil des neuen Systems; haengt am `TeamSponsorContract` und rollt mit ihm ueber die Laufzeit. */
export type SponsorTopfVertrag = {
  vertragsart: SponsorVertragsart;
  /** Gewaehlte Laufzeit 1 bis 3 und das erreichte Vertragsjahr (1 = erstes). */
  laufzeit: 1 | 2 | 3;
  jahr: number;
  farben: SponsorFarbe[];
  /** Saisons, die das Team vor diesem Vertrag schon mit dieser Dachmarke gespielt hat (0 bis 3), fuer die Passung. */
  treueSaisons: number;
  /** Wer hat gewaehlt: Mensch, KI, delegierte KI, Auto-Fuellung am Stichtag, Ueberfuehrung aus dem alten System. */
  gewaehltVon: "mensch" | "ki" | "delegiert" | "auto" | "ueberfuehrt";
  /** Zieleinsatz in C (0 / 4 / 8); abgeleitet aus der Vertragsart, hier eingefroren. */
  zielEinsatz: number;
  /**
   * Nur bei `gewaehltVon: "ueberfuehrt"`: der Anker (Erwartungswert) des alten Vertrags in C je Saison, damit die Seite die Aenderung beim
   * Wechsel auf den Topf offen zeigen kann ("kein Vertrag verliert beim Saisonwechsel Geld ohne Anzeige").
   */
  vorherAnker?: number | null;
  /** Felder, die die KI gefuellt hat, obwohl ein Mensch gewaehlt hat ("von" je Feld); leer = alles vom Waehlenden. */
  kiFelder?: Array<"vertragsart" | "laufzeit" | "farben">;
  /** GELD_REST (24.12.): der bei der Unterschrift gezeigte feste Betrag (und der Grundbetrag dazu). Er gilt am Stichtag derselben Saison; das TV-Geld faengt die Differenz auf. */
  zugesagt?: { seasonId: string; garantie: number; grund: number };
  /** "sterne": das Profil der Marke (Sterne, Hausfarbe, Blick, Arten, Ziel, Termine, Treue). Fehlt = Vertrag rechnet nach "topf". */
  sterne?: SponsorSterneProfil;
};
