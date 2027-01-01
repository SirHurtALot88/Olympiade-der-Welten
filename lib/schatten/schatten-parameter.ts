/**
 * Zahlen der Schatten-Welt (T1). Eine Stelle, damit Messung, Doku und Code dieselben Werte lesen.
 * Herkunft: `/mnt/project-files/analyse-19-12/bericht.md` (Schatten-Schaetzmodell, Szenario "Grundwert 110") und Konzept 11a.
 */
import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import type { KontinentId } from "./schatten-typen";

/** Einnahmen-Grundwert je Klub in C (Konzept 11a nannte 76; das Schaetzmodell zeigte: ab ~110 gehen schwache Kontinente nicht pleite). */
export const GRUNDWERT_EINNAHMEN = 110;
/** Gehaltsquote: Jahresgehalt = Quote x Marktwert x Geldkraft des Kontinents (hoechstens x2). */
export const GEHALT_QUOTE = 0.22;
export const GEHALT_GELDKRAFT_MAX = 2;
/** Liga 2 eines Kontinents verdient weniger. */
export const LIGA2_EINNAHMEN_FAKTOR = 0.85;

/**
 * WELTPREIS (Stempel `auslandGehaltWelt`, 21.12., Chris): das Gehalt ist ueberall gleich, reiche Laender zahlen fuer einen normalen Spieler hoechstens ein paar Prozent mehr
 * (Faktor auf `GEHALT_QUOTE x MW`). Die Geldkraft wirkt nur noch auf die EINNAHMEN.
 */
export const GEHALT_WELT_AUFSCHLAG: Record<KontinentId, number> = { AUR: 1.05, SOL: 1.03, BRU: 1, VES: 1 };
/**
 * BIET-SPIELRAUM (Stempel `auslandGehaltWelt`): im Wettbieten um einen Star (ab `GUT_MW`, mindestens zwei Bieter) darf ein Klub bis zu diesem Anteil ueber den Weltpreis gehen.
 * Nur bei starker Passung (ab `BIET_PASSUNG_VOLL`) voll, sonst die Haelfte. Der Gewinner zahlt nur so viel Aufschlag, wie er braucht, um den zweiten zu schlagen; der Spielraum
 * ist ausserdem ein Gewicht in der Wahl (`BIET_GEWICHT_EXPONENT`), kein harter Deckel.
 */
export const BIET_SPIELRAUM: Record<KontinentId, number> = { AUR: 0.3, SOL: 0.2, BRU: 0.08, VES: 0.04 };
export const BIET_PASSUNG_VOLL = 1;
export const BIET_GEWICHT_EXPONENT = 6;
/**
 * GELDKRAFT mit Weltpreis (Stempel `auslandGehaltWelt`): bei gleichem Gehalt fuer alle bestimmt allein das Geld, wie viel sich ein Klub leisten kann. Die armen Kontinente bekommen etwas
 * weniger Einnahmen als bisher (BRU 0,8 -> 0,70, VES 0,65 -> 0,58), sonst holen sie sich Spieler fuer die sechs Plaetze, die ihnen nicht zustehen (Messung 21.12.: Liga 1 zu unserer
 * oberen Haelfte BRU 1,16 / VES 0,92 statt 0,98 / 0,77). Die reichen Kontinente bleiben wie sie sind.
 */
export const GELDKRAFT_WELT: Record<KontinentId, number> = { AUR: 1.9, SOL: 1.6, BRU: 0.7, VES: 0.58 };

/** Geldkraft je Kontinent (gleich `data/source/schatten-teams.json`; hier fest, damit der Kern ohne Datei rechnet). */
export const GELDKRAFT: Record<KontinentId, number> = { AUR: 1.9, SOL: 1.6, BRU: 0.8, VES: 0.65 }; // @stellschraube welt.geldkraft

/**
 * KAPPE auf die Top-6-Summe (Marktwert der besten sechs) je Klub, als Anteil am BESTEN eigenen Team (Konzept 11a, Leitplanke 4:
 * starker Kontinent 1,0 bis 1,1, schwacher 0,7 bis 0,8). Wirkt auf jeden Kauf und auf die Erstverteilung; so ist ein Cup gegen die
 * Starken knapp, aber nie aussichtslos, und unsere Ligen bluten nicht aus.
 */
export const TOP6_KAPPE: Record<KontinentId, number> = { AUR: 1.1, SOL: 1.1, BRU: 0.8, VES: 0.8 };
/** Liga 2 und kleiner Ruf druecken die Kappe (Kappe x Liga-Faktor x (0,7 + 0,3 x Ruf/100)). */
export const KAPPE_LIGA2 = 0.8;
/** Ueber diesem Vielfachen der Kappe gibt der Klub seinen teuersten Spieler ab (Rueckfederung, Konzept 11a Leitplanke 4). */
export const UEBERSTAERKE = 1.1;

/** Kadergroesse je Kontinent: reiche Klubs halten groessere Kader (unsere Teams ~14), arme kleinere. Start = Erstverteilung, Ziel = Nachfuellen, Mindest = Notverkauf-Grenze. */
export const KADER_START: Record<KontinentId, number> = { AUR: 14, SOL: 14, BRU: 12, VES: 12 };
export const KADER_ZIEL: Record<KontinentId, number> = { AUR: 14, SOL: 14, BRU: 12, VES: 12 };
export const KADER_MIN = MINDESTKADER;
/**
 * GELD ALS BREMSE (Stempel `schattenBremse`, Chris 20.12.: keine harten Deckel). "alt" = Kappe auf die Top-6-Staerke und Kader 14/12 (oben);
 * "neu" = keine Kappe, das Geld bremst (Gehalt gegen Einnahmen, Handgeld gegen Kasse). Der Kern liest nie den Spielstand, der Aufrufer reicht den Wert herein.
 */
export type SchattenBremseModus = "alt" | "neu";
/**
 * Zielkader "neu" (Chris 20.12.): alle 200 Klubs im Schnitt 13 bis 14 Spieler (Hoechstkader 16 = Puffer fuer spontane Kaeufe), starke Klubs eher 14/15.
 * Bei unseren 40 Teams (~13,4) bleiben so gut 300 Spieler (rund 10 %) frei. Start = Erstverteilung, Ziel = Nachfuellen.
 */
export const KADER_ZIEL_NEU: Record<KontinentId, number> = { AUR: 14, SOL: 14, BRU: 13, VES: 12 };
export const KADER_MAX_NEU = 16;
/**
 * AUSLAND_KADER (Stempel `auslandKader`, Chris 21.12.): Zielkader der Auslandsklubs je Gebiet und Liga [Liga 1, Liga 2], INKLUSIVE der Entwicklungsplaetze (wie bei uns 16 + 2). Reiche Gebiete (Aurelien, Solmara)
 * 16,5 / 14,5, Brumeval 12,5 / 12,5, Vesperia 12,5 / 13: dieselben Zahlen wie das Soll des Lohn-Reglers (`LOHN_GEBIET.soll`, Test), sonst drueckt der Regler die Hoehe jede Saison. Eine Kommazahl heisst: ein Teil der
 * Klubs hat einen Platz mehr (fester Hash je Klub, kein Zufall). Der Hoechstkader gilt fuer alle Gebiete gleich (16 + 2 Entwicklungsplaetze, wie bei uns).
 */
export const KADER_ZIEL_GEBIET: Record<KontinentId, readonly [number, number]> = { AUR: [16.5, 14.5], SOL: [16.5, 14.5], BRU: [12.5, 12.5], VES: [12.5, 13] };
export const KADER_MAX_GEBIET = 18;
/**
 * AUSLAND_VOLLE_KADER (Stempel `auslandVolleKader`, Chris 22.12. 21:56): Wunschgroesse der Liga 1 je Gebiet (inklusive Entwicklungsplaetze); Liga 2 bleibt bei `KADER_ZIEL_GEBIET`. Kein Deckel und keine Zusage: wer es nicht
 * bezahlen kann oder keinen freien Spieler mehr findet, bleibt darunter. Aufgefuellt wird in der Rangfolge `VOLLE_KADER_RANG` (kleiner zuerst), solange mehr als `VOLLE_KADER_FREI_REST` Spieler frei sind
 * (der freie Markt fuer unsere Klubs; Vorgabe des Koordinators bis Chris anders entscheidet).
 */
export const VOLLE_KADER_ZIEL: Record<KontinentId, number> = { AUR: 16, SOL: 16, BRU: 16, VES: 14.5 };
export const VOLLE_KADER_RANG: Record<KontinentId, number> = { AUR: 1, SOL: 1, BRU: 2, VES: 3 };
export const VOLLE_KADER_FREI_REST = 70;
/** AUSLAND_VOLLE_KADER: so viel vom Gehaltsrahmen der Erstverteilung darf ein Klub vorab in die zusaetzlichen Plaetze stecken (billige Spieler). */
export const VOLLE_KADER_VORAB_ANTEIL = 0.3;
/**
 * AUSLAND_VOLLE_KADER: `VOLLE_KADER_BREITE` = wie weit die Gehaltssumme beim Auffuellen auf den Wunschkader ueber den Rahmen darf.
 * `VOLLE_KADER_TV_VERSCHIEBUNG` = Umschichtung beim TV-Vielfachen (`AUSLAND_TV_LANDLOHN`), Zahlen von Chris 22.12. 21:56 (Aurelien -0,1, Solmara -0,05, Brumeval +0,05, Vesperia +0,1).
 */
export const VOLLE_KADER_BREITE: Record<KontinentId, number> = { AUR: 0.3, SOL: 0.3, BRU: 0.15, VES: 0 };
export const VOLLE_KADER_TV_VERSCHIEBUNG: Record<KontinentId, number> = { AUR: -0.1, SOL: -0.05, BRU: 0.05, VES: 0.1 };
/** AUSLAND_AUF_ABSTIEG (Stempel `auslandAufAbstieg`, Chris 29.12.): weitere Umschichtung beim TV-Vielfachen, Summe ueber alle Gebiete null. */
export const AUSLAND_AUF_AB_TV_VERSCHIEBUNG: Record<KontinentId, number> = { AUR: -0.1, SOL: -0.1, BRU: 0.1, VES: 0.1 };
/** KADER_NACH_BEDARF (Stempel `kaderNachBedarf`, 22.12.): Zielkader Liga 2 der reichen Gebiete 13 statt 14,5 (Liga 1 AUR/SOL bleibt bei 16 und mehr), damit 150 bis 250 Spieler frei bleiben. */
export const KADER_ZIEL_NACH_BEDARF: typeof KADER_ZIEL_GEBIET = { AUR: [16.5, 13], SOL: [16.5, 13], BRU: [12.5, 12.5], VES: [12.5, 13] };
/** "neu": beim Nachfuellen und Aufruesten darf die Gehaltssumme diesen Anteil der Einnahmen nicht uebersteigen (Luft fuer Zins, Verwaltung und Zukaeufe). */
export const GEHALT_ANTEIL_FUELLEN = 0.9;
/** "neu": Anteil des Gehaltsrahmens, den die besten sechs Plaetze bei der Erstverteilung beanspruchen duerfen (ersetzt die Top-6-Kappe als Rahmen des Platz-Budgets). */
export const TOP6_GEHALT_ANTEIL = 0.75;
/** "neu": Marktwert, mit dem die Erstverteilung das Gehalt fuer die noch offenen Kaderplaetze zuruecklegt (ein Klub plant seinen Kader, die Stars fressen nicht das ganze Budget). */
export const FUELL_MW = 12;
/** Mit Weltpreis (Stempel `auslandGehaltWelt`) legt ein Klub fuer die offenen Plaetze Fuellspieler-Gehalt bei diesem Marktwert zurueck: im Pool gibt es kaum Spieler unter 12 (Messung 21.12.: 10 von 500), der Median der Freien liegt bei 19. */
export const FUELL_MW_WELT = 18;
/** "neu": ab diesem Marktwert ist ein freier Spieler "gut": der erste Klub, der ihn bezahlen kann, holt ihn noch im selben Fenster. */
export const GUT_MW = 40;
/** Wer sich als Vertragsloser selbst anbietet (Stempel `vertragsloseAngebot`), zaehlt fuer die sofortige Verpflichtung schon ab diesem Anteil von `GUT_MW` als gut genug (Gewicht, kein Zwang). */
export const SELBST_ANGEBOT_GUT_ANTEIL = 0.5;
/** "neu": Verlaengerungs-Wahrscheinlichkeit am Vertragsende. Wertvolle Spieler fruehzeitig, Kern meist, Schwache und zu Teure laufen aus. */
export const VERLAENGERN_GUT = 0.95;
export const VERLAENGERN_KERN_NEU = 0.8;
export const VERLAENGERN_REST = 0.3;
export const VERLAENGERN_ZU_TEUER = 0.3;
/** Ein Vertrag gilt als "zu teuer fuer die Leistung", wenn das Gehalt dieses Vielfache des Ziel-Gehalts (aus dem Marktwert) uebersteigt. */
export const ZU_TEUER_FAKTOR = 1.25;

/** Bei Ueberstaerke gibt ein Klub bis zu dieser Kadergroesse Spieler ab (danach fuellt er guenstig wieder auf). */
export const KADER_MIN_UEBERSTAERKE = MINDESTKADER;
/** Anteil des freien Pools, der bei der Erstverteilung bewusst frei bleibt (~500 von ~2.400). */
export const FREI_ANTEIL = 0.05;

/** Rueckenlage: Gehaltssumme darf nie mehr als dieser Anteil der Einnahmen sein. */
export const GEHALT_ANTEIL_MAX = 0.97;
/** Kauf nur mit Rest nach Ruecklage (25 % der Gehaltssumme). */
export const RUECKLAGE_ANTEIL = 0.25;
/**
 * Wer aus dem freien Pool kommt, ist vertragslos und kostet keine Ablöse (Chris 18.12.: Vertragsende ist ablösefrei); der Klub zahlt nur ein
 * Handgeld in Hoehe dieses Anteils am Jahresgehalt (reiche Klubs mehr, arme weniger). Verkauft ein Klub (Notverkauf, Ueberstaerke, Tausch),
 * bekommt er diesen Anteil am Marktwert (Befund P1a: ein Verkauf bringt im Mittel etwa 0,36 x Marktwert). Die erste Probe mit Ablöse 1,05 / 0,9
 * (Konzeptwert) trieb 34 von 40 schwachen Klubs in die Schulden.
 */
export const HANDGELD_ANTEIL = 0.5;
export const VERKAUF_ANTEIL = 0.36;
/**
 * GELD_KREISLAUF (Scheibe W1, Stempel `geldKreislauf`, Chris 20.12.): "neu" = ein Klub bekommt fuer Spieler, die er an den freien Pool abgibt
 * (Ersetzen, Rueckfederung, Notverkauf), nichts mehr (kein `VERKAUF_ANTEIL`); wer einen Spieler mit laufendem Vertrag loswird, zahlt dem Spieler
 * eine Abfindung. "alt" = bisherige Rechnung (36 % Marktwert). Der Kern liest nie den Spielstand, der Aufrufer reicht den Wert herein.
 */
export type GeldKreislaufModus = "alt" | "neu";
/**
 * Abfindung beim Loswerden eines Spielers mit laufendem Vertrag, als Anteil des Restgehalts. Konzept (Abschnitt 7): Faktor 0,25 bis 1,0 je
 * Spieler; W1 nimmt die Mitte, die Verhandlung je Spieler kommt mit W3. Das Geld verlaesst die Welt (Senke, kein Gegenueber).
 */
export const ABFINDUNG_FAKTOR = 0.5;
/**
 * Stempel `vertragAufloesen` (Chris 22.12.: "der standard wäre 80%"): Abfindung = dieser Anteil des GESAMTEN Restgehalts, bei uns und im Ausland; der Spieler ist dafuer sofort frei.
 * Die EINE Zahl; `ABFINDUNG_FAKTOR` gilt nur noch fuer Spielstaende ohne den Stempel.
 */
export const ABFINDUNG_ANTEIL_AUFLOESUNG = 0.8;
/** Bei der Erstverteilung und beim Nachfuellen darf die Gehaltssumme diesen Anteil der Einnahmen (Faktor 1) nicht ueberschreiten. */
export const GEHALT_ANTEIL_START = 0.88;
/** Startkasse = Ruecklage-Anteil x Gehaltssumme + dieser Anteil x Einnahmen. */
export const START_KASSE_EINNAHMEN = 0.5;
/** Notverkauf, wenn die Kasse unter diesen Anteil der Einnahmen faellt. */
export const NOTVERKAUF_AB = -0.3;
export const ZINS = 0.1;
export const VERWALTUNG = 0.02;

/** Wie lange ein Vertrag laeuft (Erstverteilung und Neuverpflichtung): Gewichte fuer 1..4 Saisons. */
export const LAUFZEIT_GEWICHTE: ReadonlyArray<readonly [number, number]> = [
  [1, 0.15],
  [2, 0.3],
  [3, 0.3],
  [4, 0.25],
];
/** Wer in den besten acht des Klubs steht, wird mit dieser Wahrscheinlichkeit verlaengert; alle anderen gehen ablösefrei. */
export const VERLAENGERN_KERN = 0.75;
export const KERN_GROESSE = 8;

export const VERLAUF_SAISONS = 5;

/* ------------------------------------------------------------------ Auslandsangebote und Handel (T5 bis T7, 19.12.) */

/** Aufschlag auf den Verkaufswert (VK) unserer Teams: starke Kontinente zahlen mehr, schwache nur den normalen Verkaufswert. */
export const AUSLAND_PREIS_AUFSCHLAG: Record<KontinentId, number> = { AUR: 1.25, SOL: 1.15, BRU: 1.0, VES: 1.0 };
/**
 * Auslandspreis dynamisch (Stempel `auslandsPreis`, 20.12.): Preis = MW × (1 + Spanne(MW) × Anteil). Die Spanne kommt aus der alten Bracket-Tabelle
 * (`SALE_FACTOR_BRACKET_RANGES`, hoechster Faktor je Marktwert-Stufe: billige Spieler 1,5, teure 1,2) mal `AUSLAND_SPANNE_ANTEIL_AN_BRACKET`:
 * Chris 20.12. „das waeren die maximalen Faktoren, eher darunter, weil heute mehr Geld in die Liga kommt“. Der Anteil ist je Kontinent ein
 * Grundanteil und waechst bis 1, wenn der Spieler eine Luecke im Top-6 des Kaeufers fast perfekt fuellt (knappes Angebot, Ausnahme).
 */
export const AUSLAND_SPANNE_ANTEIL_AN_BRACKET = 0.8;
/**
 * Stempel `vkWeg` (Chris 21.12.): keine Bracket-Tabelle mehr. Der hoechste Faktor wird stetig aus dem Marktwert gelesen (Logarithmus zwischen den
 * beiden Eckpunkten, ausserhalb gedeckelt): billige Spieler (um 12 C) 1,5, teure (ab 100 C) 1,2, dieselben Eckwerte wie die alte Tabelle.
 */
export const AUSLAND_HOECHST_OHNE_BRACKET = { mwKlein: 12, faktorKlein: 1.5, mwGross: 100, faktorGross: 1.2 } as const;
export const AUSLAND_ANTEIL_GRUND: Record<KontinentId, number> = { AUR: 0.4, SOL: 0.3, BRU: 0.15, VES: 0.15 };
/** Luecken-Nutzen (Anteil des Spieler-MW, der in die Top-6-Summe des Kaeufers geht) zwischen diesen Schwellen: 0 → Grundanteil, 1 → voller Anteil. */
export const AUSLAND_LUECKE_VON = 0.8;
export const AUSLAND_LUECKE_BIS = 1.0;
/** Stempel `auslandsMarktpreis` (Chris 24.12.): so viel ueber dem Marktwert zahlt das Ausland hoechstens, und nur bei echter Kaderluecke. */
export const AUSLAND_LUECKE_AUFSCHLAG_MAX = 0.2;
/** Stempel `auslandPreisGleich` (Chris 28.12.): fuer Stammkraefte und die besten sechs bietet ein Klub, der sie braucht, bis zu diesem Vielfachen des Marktwerts. */
export const AUSLAND_STAMM_HOECHSTGEBOT = 1.6;
/** KI-Teams nehmen an, wenn der Preis um diesen Anteil der Spanne ueber dem MW liegt (alt: fest 1,4 × MW). */
export const AUSLAND_KI_ANNAHME_ANTEIL = 0.6;

/** Preis beim Handel der Auslands-Klubs untereinander: Vielfaches des Marktwerts, je nach Kontinent des KAEUFERS. */
export const HANDEL_PREIS_FAKTOR: Record<KontinentId, number> = { AUR: 1.2, SOL: 1.1, BRU: 0.9, VES: 0.8 };

/** Hoechstens so viele Verkaeufe an das Ausland je Team und Saison (angenommen oder vollzogen). */
export const AUSLAND_MAX_VERKAUF_JE_TEAM = 1;
/** Hoechstens so viele Angebote je Team und Saison (jeder Status), damit das Postfach nicht zuwaechst. */
export const AUSLAND_MAX_ANGEBOTE_JE_TEAM = 2;
/** Hoechstens so viele Verkaeufe an das Ausland in der ganzen Liga je Saison (Deckel gegen Ausbluten). */
export const AUSLAND_MAX_VERKAUF_LIGA = 6;
/** Hoechstens dieser Anteil der Summe aller Marktwerte unserer Kader darf je Saison ins Ausland gehen. */
export const AUSLAND_VOLUMEN_ANTEIL = 0.03;
/** Neue Angebote je Welle (Spieltag 3 und Fensteroeffnung zur Saisonmitte) in der ganzen Liga. */
export const AUSLAND_WELLE_MAX = 4;
/** Spieltage (gebuchte), an denen eine Welle entsteht: dieser Spieltag der ersten Haelfte und das Fenster zur Saisonmitte. */
export const AUSLAND_WELLE_SPIELTAG = 3;
/** Nur Spieler ab dieser Marktwert-Rangstufe (Anteil der besten Spieler unserer Kader) bekommen Angebote. */
export const AUSLAND_NUR_BESTE_ANTEIL = 0.35;
/** Unser Team muss nach dem Verkauf mindestens so viele Spieler behalten. */
export const AUSLAND_KADER_MIN_NACH_VERKAUF = MINDESTKADER;
/** Stempel `abgangsRegeln`: ein Mensch darf immer verkaufen, unter so vielen Spielern wird nur gewarnt. */
export const AUSLAND_KADER_WARNUNG_UNTER = MINDESTKADER;
/**
 * MUTIGE AUSLANDSKLUBS (Stempel `kiDirektAusland`, Chris 22.12.: „gerade von auslands teams erwarte ich aggressiveres bieten weil nu dafuer sind die da“, „die Wirtschaft muss nur
 * in sich geschlossen sein“). Kein Deckel fuer die Liga und das Volumen mehr: die Kasse der Klubs ist die Bremse. Sie bieten ueber Marktwert und legen nach einer Absage nach.
 * Der Mindestkader (`MINDESTKADER`) kommt aus der Regel selbst.
 */
export const AUSLAND_MUT = {
  welleMax: 24,
  verkaufJeTeam: 3,
  angeboteJeTeam: 6,
  nurBesteAnteil: 0.7,
  /** Erstes Gebot mindestens dieses Vielfache des Marktwerts (wenn der Klub es bezahlen kann). */
  preisBodenMw: 1.1,
  /** Nach einer Absage so oft nachlegen, je um diesen Anteil. */
  nachlegenMax: 2,
  nachlegenSchritt: 0.15,
} as const;

/** Ein einzelner Kauf darf hoechstens diesen Anteil der freien Kasse (nach Ruecklage) des Klubs kosten. */
export const AUSLAND_KASSE_ANTEIL_MAX = 0.5;
/**
 * AUSLAND-SCHUTZ (Stempel `auslandSchutz`, Chris 01.01.): Anteil der Abloese, den ein Klub aus Brumeval/Vesperia einem Klub aus Aurelien/Solmara
 * fuer dessen Aussortierten zahlt. 0 = der Spieler wechselt ohne Abloese (der reiche Klub spart Gehalt und Abfindung, das Geld bleibt im schwachen Land).
 */
export const AUSLAND_SCHUTZ_ABLOESE_ANTEIL = 0; // @stellschraube welt.auslandSchutzAbloese
/** Passung: starke Kontinente nehmen Spieler ab diesem Vielfachen des Klub-Durchschnitts je Top-6-Platz, schwache nur bis zu diesem Vielfachen. */
export const PASSUNG_STARK_MIN = 0.9;
export const PASSUNG_SCHWACH_MAX = 1.25;

/** Handel unter den Klubs je Runde: hoechstens dieser Anteil aller Klubs kauft einen Spieler. */
export const HANDEL_KAEUFER_ANTEIL = 0.125;
/** Ein Verkaeufer gibt einen Top-6-Spieler nur zu mindestens diesem Vielfachen des Marktwerts ab, alle anderen zu diesem. */
export const HANDEL_VERKAUF_MIN_TOP6 = 1.0;
export const HANDEL_VERKAUF_MIN_REST = 0.8;

/** Moral (gezeigt = gebucht, `lib/schatten/auslands-moral.ts`): Lockung durch ein offenes Grossklub-Angebot und Folge der Verweigerung. */
export const AUSLAND_LOCKUNG_AB_GEHALTSVERHAELTNIS = 1.25;
export const AUSLAND_LOCKUNG_MAX = 4;
export const AUSLAND_VERWEIGERT_MIN = 2;
export const AUSLAND_VERWEIGERT_MAX = 8;
/** Die Folge der Verweigerung baut sich ueber so viele gebuchte Spieltage linear ab. */
export const AUSLAND_VERWEIGERT_SPIELTAGE = 6;
/** Wer in dieser Saison schon einmal ein Angebot verweigert hat, spuert die naechste Verweigerung um diesen Faktor staerker. */
export const AUSLAND_VERWEIGERT_WIEDERHOLUNG = 1.25;

/**
 * HANDSCHRIFT (20.12.): Staerke der Vorliebe beim Einkauf. Erstverteilung: Gewicht eines Klubs x exp(Staerke x Passung) (Passung -2 bis +1,4 gibt
 * Faktor 0,14 bis 4). Auffuellen auf den Zielkader: Passung 1 gleicht diese Marktwert-Punkte Abstand zum 20er-Schnaeppchen aus.
 * Staerke-Wahl (unter Mindestkader, Aufruesten): Marktwert x exp(Staerke x Passung). Alles weich: Preis, Kappe und Kasse entscheiden zuerst.
 */
export const PASSUNG_ERSTVERTEILUNG = 1;
export const PASSUNG_AUFFUELLEN_MW = 6;
export const PASSUNG_STARK_STAERKE = 0.35;

/* ------------------------------------------------------------------ Auslandsstaerke nach Kontinent (Stempel `auslandNiveau`, 20.12.) */

/**
 * AUSLAND_NIVEAU (Chris 20.12.): Rangfolge der Staerke AUR > SOL > unsere Liga > BRU > VES, ohne harten Deckel und mit den Kadern 14/14/13/12.
 * Befund: der freie Pool hat Median-Marktwert 27, unsere Kader 17,5; weil der Marktwert aus dem Rang ueber ALLE Spieler kommt, kann man die Auslandsspieler
 * nicht einfach abwerten (das verschiebt die Werte unserer Spieler mit). Stattdessen bekommt jeder Kontinent ein Zielband im Pool (Rangfolge nach
 * Marktwert, 0 = staerkster, 1 = schwaechster Spieler ohne Kader): AUR die obere, VES die untere Haelfte. Wer zu stark fuer das Band ist, wird nur mit
 * sinkender Wahrscheinlichkeit genommen (e^-(Abstand/Breite)^2) und bleibt frei, auch fuer unsere Teams. Wer schwaecher ist, wird kaum gebremst.
 * Der Kern liest nie den Spielstand; der Aufrufer reicht die Rangfolge herein.
 */
export type AuslandNiveauModus = "alt" | "neu";
/** Mitte des Zielbands je Kontinent (Lage im Pool, 0 = Spitze). */
export const NIVEAU_MITTE: Record<KontinentId, number> = { AUR: 0.4, SOL: 0.44, BRU: 0.54, VES: 0.66 };
/** Liga 2 zielt um so viel weiter unten. */
export const NIVEAU_LIGA2_PLUS = 0.16;
/** Hoher Ruf (100) zielt um die Haelfte dieses Werts weiter oben, niedriger Ruf (0) weiter unten. */
export const NIVEAU_RUF_WIRKUNG = 0.1;
/** Breite des Bands nach oben (zu starke Spieler fallen steil ab) und nach unten (schwaechere Spieler werden kaum gebremst). */
export const NIVEAU_BREITE_OBEN = 0.12;
export const NIVEAU_BREITE_UNTEN = 0.6;
/** Auffuellen (Kader-Ziel): Punkte (Marktwert-Abstand zum 20er-Schnaeppchen) je Einheit des Logarithmus der Passung. */
export const NIVEAU_AUFFUELLEN_MW = 2;
/**
 * SPITZENSPIELER (Chris 20.12.): „Die Ultra-Top-Stars duerfen nicht ohne Team bleiben.“ Wer zu den staerksten `NIVEAU_SPITZE` (Anteil der Spieler ohne Kader,
 * etwa die besten 70) gehoert, zaehlt fuer das Zielband als Spieler auf der Lage `NIVEAU_SPITZE_LAGE` (Mitte des Bands der reichen Kontinente): AUR und SOL
 * nehmen sie ohne Bremse, ARME Kontinente weiter kaum. So findet jeder Star einen Klub (Geld und Kader entscheiden), nur die naechste Stufe darunter bleibt frei.
 */
export const NIVEAU_SPITZE = 0.02;
export const NIVEAU_SPITZE_LAGE = 0.41;
/** Pflichtkader unserer Teams: ein Auslandsklub darunter nimmt bei der Erstverteilung notfalls auch zu starke Spieler (die schwaechsten der Abgelehnten). */
export const NIVEAU_PFLICHTKADER = MINDESTKADER;
/**
 * AUSLAND_REICHTUM (Stempel `auslandReichtum`, Chris 21.12.): die Stars gehen in die REICHSTEN Ligen. Gewuenschtes Staerke-Verhaeltnis der Liga 1 zu unserer Liga 1 (= 1,0):
 * Aurelien 1,6 / Solmara 1,3 / Brumeval 0,85 / Vesperia 0,65, je +-0,1 (Messung `scripts/schatten/messe-startdraft-mw.ts`). Reichtum eines Klubs = dieses Verhaeltnis (auf Aurelien
 * Liga 1 = 1 bezogen) x Liga-Faktor (Liga 2 deutlich weniger) x kleiner Ruf-Zuschlag. Die Klubs werden nach Reichtum geordnet; der Klub an Platz c von n Kaderplaetzen bekommt als
 * Zielstaerke `1 - c/Spieler ohne Kader` (1 = der staerkste Spieler ohne Kader, 0 = der schwaechste), also die Spieler, die bei einer reinen Reihenfolge nach Reichtum zu ihm kaemen.
 * Die Erstverteilung gewichtet jeden Klub fuer einen Spieler mit exp(-(Abstand/Breite)^2), nie unter `boden` (kein Deckel, nur Gewichtung; ein Spieler findet immer einen Klub, und
 * sind die Passenden voll, rutscht er durch). Aenderbar (Messung mit `--param=breite:0.2,boden:0.01`).
 */
export const REICHTUM_NIVEAU: Record<KontinentId, number> = { AUR: 1.6, SOL: 1.3, BRU: 0.85, VES: 0.65 };
export const REICHTUM = { liga2: 0.55, ruf: 0.2, breite: 0.1, boden: 0.00001 };
/**
 * SCHNELL-WERTUNG (T4, Stempel `schattenWertung`): Zahlen der Rechnung ohne Arena. Gemessen an UNSERER Liga (`scripts/schatten/probe-wertung.ts`, Abbild
 * Spielstand "CF new"): der Staerkere gewinnt etwa 84 %, das Remis kommt in etwa 9 % vor, Median |Verhaeltnis| 3, PP und Eignung haengen mit r etwa 0,65 zusammen (Echtwerte: 83 bis 86 %, 9 %, 3, 0,55 bis 0,80).
 */
/** Relative Streuung der Tagesleistung eines Spielers (Leistung = Eignung x (1 + Streuung x z)). */
export const WERTUNG_STREUUNG = 0.23;
/** Mass des Punkteverhaeltnisses: Verhaeltnis = gerundet(Mass x (A - B) / Mittel(A, B)), hoechstens +-10 wie im echten Duell. */
export const WERTUNG_MASS = 13;
export const WERTUNG_VERHAELTNIS_MAX = 10;
/**
 * PP-Skala wie bei uns (Maximum 5, `PP_SKALA_MAX`). Die Kurve `PP = 5 x (L / L0) ^ gamma` wird an zwei Punkten der Verteilung UNSERER Liga festgemacht: der Median-Einsatz
 * bekommt `WERTUNG_PP_ZIEL_P50`, das obere Zehntel beginnt bei `WERTUNG_PP_ZIEL_P90` (gemessen an den gebuchten Einsaetzen im Spielstand "CF new", 20.12., n = 1160:
 * Median 1,09, p90 4,19, Mittel 1,60, Max 4,96).
 */
export const WERTUNG_PP_MAX = 5;
export const WERTUNG_PP_ZIEL_P50 = 1.1;
export const WERTUNG_PP_ZIEL_P90 = 4.2;
/** Wiederholungen der Stichprobe unserer Liga je Einsatzplatz (Anker der PP-Kurve). */
export const WERTUNG_REFERENZ_ZIEHUNGEN = 16;

/* ------------------------------------------------------------------ AUSLAND_BUCHUNG (Stempel `auslandBuchung`, 20.12.) */
/**
 * Gleiche Buchung fuer alle 200 Klubs (Chris 20.12.). "alt" = ein ersetzter Auslandsspieler geht in den freien Pool (Abfindung) und die Einnahmen sind eine freie
 * Formel (`einnahmenVon`). "neu" = der Ersetzte geht zuerst an einen Klub, der ihn bezahlen kann (Ablöse), und die Einnahmen folgen wie bei uns einem Sponsor-Topf.
 * Der Kern liest nie den Spielstand, der Aufrufer reicht den Wert herein.
 */
export type AuslandBuchungModus = "alt" | "neu";
/** Topf je Auslandsliga = dieser Satz x Summe der Ligagehaelter (wie unser Sponsor-Topf, Konzept 15.7). */
export const AUSLAND_TOPF_SATZ = 1;
/** Der Topf einer Liga aendert sich je Saison hoechstens um diesen Anteil (Bremse gegen Aufschaukeln von Gehalt und Topf). */
export const AUSLAND_TOPF_BREMSE = 0.06;
/** Fester Ueberschuss je Klub neben dem Topf (Fans, Marketing, Bande): Anteil an Grundwert x Geldkraft x Liga-2-Faktor x Ruf-Gewicht. Eichung am Abbild (20.12.): bei 0,26 lag die Marge der reichen Ligen bei 10 % und sie hortete (Kasse +15 % je Jahr); bei 0,18 liegt sie bei 5 bis 12 % (reich unten, schwach oben). */
export const AUSLAND_TOPF_UEBERSCHUSS = 0.18;
/** Elastizitaet des festen Ueberschusses gegenueber dem Weltfaktor (der Topf selbst folgt voll, wie der Sponsor bei uns; Tickets 0,6 und Marketing 0,8 im Spiel). */
export const AUSLAND_UEBERSCHUSS_ELASTIZITAET = 0.7;

/* ------------------------------------------------------------------ AUSLAND_GELD (Stempel `auslandGeld`, 21.12.) */
/**
 * Dieselben Geldregeln wie unsere Liga (Chris 21.12.: „das Ausland soll nach den Saetzen, die wir konfiguriert haben, einfach TV-Gelder bekommen; Sponsoren und Fan-Einnahmen bekommen die ganz normal;
 * nur die TV-Gelder sind in den zwei Top-Gebieten ein Vielfaches und in den anderen zwei niedriger; keine Ausnahmeregelung“). `docs/regeln/schatten-welt.md`, Abschnitt „Ausland-Geld“.
 *
 * TV-GELD (Ligageld, `lib/sponsors/ligageld-modell.ts`) = Vielfaches des Ligagelds UNSERER Liga je Kontinent (unsere Liga = 1). Eichung am Abbild (`scripts/schatten/probe-niveau.ts --geld=neu --tv=...`, 21.12.):
 * mit den Anfangswerten aus dem Staerke-Zielverhaeltnis (1,45 / 1,22 / 0,88 / 0,55) reicht das feste Geld bei Weltpreis 0,22 x MW nur fuer Kader von zehn Spielern, 30 bis 40 arme Klubs gehen unter zehn und
 * ins Minus. Erst ab etwa dem 1,4-fachen davon (2,1 / 1,8 / 1,3 / 1,1) bleiben alle Klubs solvent (1 von 160 im Minus nach drei Abschluessen, Kader 11 bis 12). Die Staerke liegt dann ueber dem Ziel (siehe Doku).
 */
export const AUSLAND_TV_VIELFACHES: Record<KontinentId, number> = { AUR: 2.1, SOL: 1.8, BRU: 1.3, VES: 1.1 }; // @stellschraube welt.auslandTv
/**
 * TV-GELD JE GEBIET (Stempel `geldGebiet`, 21.12., Endmodell `/mnt/project-files/gehalt-analyse/geldmodell-stadion-21-12.md`, Variante V7 `m100/330/200/55/30`): Vielfaches des Ligagelds UNSERER Liga
 * (Olympiade 1). Aurelien 3,3 und Solmara 2,0 (je 0,1 weniger als vorher, zugunsten Vesperia), Brumeval 0,55 und Vesperia 0,3 liegen UNTER unserem TV-Geld (Chris 21.12.: „in den anderen zwei niedriger“).
 * Sponsoren (`AUSLAND_SPONSOR_MITTE`) und Fans (`AUSLAND_PUFFER_JE_KLUB`) bleiben fuer alle gleich, so wie im Modell (`ohneKraftEigen`). Gilt nur mit `auslandGeld` UND `lohnGebiet`, weil erst der
 * Lohn je Gebiet (Hoehe und Aufschlag) die Gehaelter an dieses Geld bindet.
 */
export const AUSLAND_TV_GEBIET: Record<KontinentId, number> = { AUR: 3.3, SOL: 2.0, BRU: 0.55, VES: 0.3 };
/**
 * TV-GELD ZUM LOHN JE LAND (22.12., Stempel `auslandLohn`): die Loehne sind jetzt unsere Forderung mal Landesfaktor (`lohn-land.ts`), also deutlich hoeher als vorher.
 * Ohne mehr Geld gehen im Modell 7 bis 8 Klubs je Saison pleite. Ersetzt die TV-Vielfachen der anderen Stufen, solange die Regel gilt.
 */
// @stellschraube
export const AUSLAND_TV_LANDLOHN: Record<KontinentId, number> = { AUR: 4.5, SOL: 2.8, BRU: 0.75, VES: 0.5 };
/** ABSAGE BEI DER VERLAENGERUNG (Stempel `auslandLohn`): ab diesem Vielfachen des Schnitts der besten sechs seines Klubs ist ein Spieler ihm "deutlich voraus". */
// @stellschraube
export const LAND_ABSAGE_UEBER_KLUB = 1.25;
/** BREITE (Stempel `auslandLohn`, Chris 22.12.: die Topligen machen ihre Plaetze voll, 16+ im Schnitt): beim Nachruecken darf die Gehaltssumme um diesen Anteil ueber dem ueblichen Rahmen liegen. Gemessen: `docs/regeln/ausland-lohn.md`. */
// @stellschraube
export const LAND_BREITE_ZUSCHLAG: Record<KontinentId, number> = { AUR: 0.15, SOL: 0.15, BRU: 0, VES: 0 };
/** Eigene Sponsoren: C je Klub (Mittel beider Ligen) bei Weltfaktor 1, fuer ALLE Kontinente gleich (unser fester Topf: `festerEigenerTopf` 18 C je Klub). Liga 2 bekommt die Haelfte, Verteilung nach Ruf-Gewicht. */
export const AUSLAND_SPONSOR_MITTE = 18;
/** Fans, Marketing, Bande: Puffer je Klub (Liga 1, bei Weltfaktor 1), fuer alle Kontinente gleich, Liga 2 mal `LIGA2_EINNAHMEN_FAKTOR`. Zaehlt NICHT zum Gehaltsrahmen (wie bei uns). */
export const AUSLAND_PUFFER_JE_KLUB = 16;
/** Gehaltsrahmen = dieser Anteil der FESTEN Einnahmen (TV-Geld + eigene Sponsoren), wie unser Vorstand bei Vertrauen 5 (`GEHALT_ZIELQUOTE` 1,0). */
export const AUSLAND_GEHALT_ZIELQUOTE = 1;
/** Marktwert, mit dem ein Klub mit `auslandGeld` Gehalt fuer die offenen Kaderplaetze zurueckLEGT (Fuell-Reserve in Erstverteilung, guten Freien und Auffuellen). Hoeher als `FUELL_MW_WELT`: mit festem Geld bleiben die billigen Spieler nicht uebrig, die Mitte des Pools kostet mehr. */
export const AUSLAND_GELD_FUELL_MW = 20; // @stellschraube welt.auslandFuell

/**
 * VERLETZUNGEN IM AUSLAND (22.12., Stempel `auslandsVerletzungen`): Risiko je Einsatz am ersten und am letzten Spieltag, dazwischen gleichmaessig steigend.
 * Im Schnitt 4,5 % wie bei unseren Teams mit der neuen Kurve (rund 7 Verletzungen je Klub und Saison); hinten raus mehr, weil dort auch bei uns die Erschoepfung steigt.
 *
 * @stellschraube Haeufigkeit der Verletzungen im Ausland.
 */
export const AUSLAND_VERLETZUNG_RISIKO_VON = 0.02;
export const AUSLAND_VERLETZUNG_RISIKO_BIS = 0.07;

/** Erschoepfung, mit der die Verletzungs-Tabelle im Ausland rechnet (unsere Teams liegen im Saisonschnitt bei rund 34; im Ausland gibt es keine). */
export const AUSLAND_VERLETZUNG_ERSCHOEPFUNG = 35;
/** `@stellschraube` Aushilfe: fehlen einem Auslandsklub wegen Verletzungen Leute, springt je offenem Platz jemand mit diesem Anteil der mittleren Klub-Eignung ein. */
export const AUSLAND_AUSHILFE_STAERKE = 0.5;
