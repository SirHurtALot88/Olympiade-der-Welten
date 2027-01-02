/**
 * ARENA-HUD „SPIELERLEBNIS“ (28.11., Mockup public/mockups/arena-hud-spielerlebnis-28-11.html, Bau
 * docs/design/arena-hud-bau-28-11.md) -- die Rechnung hinter dem HUD, ohne React und ohne DOM.
 *
 * Chris 28.11.: „bau das, alles mit deinen Empfehlungen“. Die Empfehlungen aus der Konzeptrunde:
 *
 *  IMPACT     = Live-Hochrechnung der PP dieses Spielers auf der Skala, mit der die Saison bucht (C2: Top um 5), ueber
 *               DIESELBE Rechenstelle wie die Buchung (`ppFuerArenaBoxscoreEintrag`, lib/resolve/arena-pp-referenz.ts).
 *               Eingang ist der Rohwert, den der Motor am Ende in den Boxscore schreibt, auf dem bisher gezeigten Stand
 *               (`window.__arena.hudErlebnis()`). Am Ende ist die Hochrechnung der Rohwert selbst -> dieselbe Zahl wie
 *               die Buchung; liegt die gebuchte Zahl vor (Spieltags-Vorschau), steht am Ende genau sie da (gezeigt =
 *               gebucht, auch mit PP-Tagesanker).
 *  ERWARTUNG  = der Impact, den die REINE Eignung (Kachelwert, ohne Form/Moral/Formkarte) im Mittel bringt: Rang der Eignung
 *               unter den Eingesetzten der Liga -> mit der gemessenen Einzelspiel-Rangtreue der Disziplin auf die gemessene
 *               Rohwert-Verteilung (Quantile der PP-Referenz) -> durch die Buchungskurve -> Mittelwert.
 *  ZUSTAND    = Abstand zur EIGENEN Erwartung: On Fire ab +0,8 (nicht fallend, obere Haelfte des Spiels), stark ab +0,35,
 *               unter Wert ab -0,35, laeuft nicht ab -0,8.
 *  NEBEL      = die Erwartung eines Gegners folgt dem Scouting-Nebel: aus der Eignungsstufe (unbekannt 10er, beobachtet 5er,
 *               gescoutet exakt) -- gezeigt wird nur eine Spanne, gerechnet wird mit ihrer Mitte.
 */
import { WERTUNGS_MODUS_TABELLE, wertungsModusAnzeige, type WertungsModus } from "@/lib/resolve/wertungs-modus";

/** Ein Spieler, wie ihn `window.__arena.hudErlebnis()` liefert (s. hudErlebnisStand() in battle-mode.engine.js). */
/** Teamhilfe eines Spielers in einem Spiel (Zaehler des Motors, keine Wertung). */
export type TeamHilfe = { gegeben: number; bekommen: number; gezogen: number; geschoben: number; opferSek: number; gespartSek: number };

export type HudMotorSpieler = {
  n: string;
  seite: number;
  /** Der Rohwert der Buchung auf dem bisher gezeigten Stand (Feldspiel-Boxscore, Buehnen-Summe, Laeuferpunkte). */
  wert: number;
  /** Eigener Fortschritt 0..1 (Feldspiel: Spieluhr; Buehne: eigene Durchgaenge; Bahn: Strecke). */
  fortschritt: number;
  /** "summe": waechst mit dem Spiel; "stand": ist schon ein Zwischenstand der Endgroesse (Platzpunkte, Zweikampf-kg). */
  art: "summe" | "stand";
  torwart?: boolean;
  /** Verletzung als Moment: im Bild schon verletzt -- die Karte zeigt „Angeschlagen“ statt Form (nie „On Fire“). */
  verletzt?: boolean;
  /** Fester Sockel des Werts, der nicht mit dem Spiel waechst (Hockey-Torwart); fehlt = 0. */
  basis?: number;
  brett?: number | null;
  /**
   * Bahn: `zeit` = gefahrene Zeit (im Ziel). Zeitfahren zusaetzlich (28.11., docs/design/zeitfahren-laenger-28-11.md): Live-Platz,
   * Rampe/fahrend, Kamera-Fokus, Start in (s), Prognose der Zielzeit, Abstand zum Hot Seat bzw. zur Bestzeit, letzte Zwischenzeit.
   */
  live?: {
    zeit?: number;
    platz?: number;
    rampe?: boolean;
    faehrt?: boolean;
    fokus?: boolean;
    startIn?: number;
    prognose?: number;
    luecke?: { sek: number; bezug: string };
    zz?: { nr: number; zeit: number };
    /** Spurt-Hatz (29.12.): dort gibt es keine Laufzeit. `rang` = Endplatz (sobald entschieden), `gitter` = an welchem Fallgitter gepackt. */
    hatz?: { rang: number | null; gitter: number | null; welle: number; wellen: number };
    /** Climbing-Mauersturm (30.12.): erreichte Höhe (m), gehaltene Stürze, gelandete und kassierte Treffer; `rolle` im laufenden Durchgang. */
    mauer?: { hoehe: number; rang?: number; halt: number; treffer: number; kassiert: number; geklettert: boolean; oben: boolean; verletzt: boolean; rolle: "klettert" | "wirft" | "wartet" | "fertig" };
  } | null;
  /** Hockey-Shootout (29.11.): Tore, Schuesse, Schussqualitaet (xG) und Torwart-Zahlen auf dem gezeigten Stand. */
  hs?: { tore: number; schuesse: number; xg: number; paraden: number; gegentore: number; twSchuesse: number; dran: boolean } | null;
  /** Basketball-Dreier-Shootout (29.11.): Treffer-Punkte, Wuerfe, Treffer und Wurfguete (erwartete Punkte) auf dem gezeigten Stand. */
  bd?: { punkte: number; wuerfe: number; treffer: number; guete: number; dran: boolean } | null;
  /** Gewichtheben „Die Schicht“ (29.11.): Beitrag zum Silo-kg (ganze kg, wie der Boxscore), Slot, Start- und Stationspfad, Wechsel, Saecke. */
  gs?: { kg: number; slot: number | null; station: number | null; stationen: number[]; wechsel: number; saecke: number } | null;
  /** Football-Goal-Line-Stand (30.11.): Touchdowns, Laeufe, Yards, Blocks (gewonnen / alle) und Guete auf dem gezeigten Stand. */
  /** Teamhilfe (Climbing-Canyon, nur Anzeige): am Seil hochgezogen/angeschoben, selbst Hilfe bekommen, Zeit, die der Helfer dafuer stand, und
   * (geschaetzt) was der Geholfene dadurch gewann; Sekunden in Zuschauzeit. `null`/fehlt = nichts gegeben, nichts bekommen. */
  team?: TeamHilfe | null;
  gf?: { tds: number; laeufe: number; yards: number; bloecke: number; blockSiege: number; guete: number; dran: boolean } | null;
};

export type HudMotorDuell = {
  brett: number;
  a: string[];
  b: string[];
  status: "offen" | "live" | "fertig";
  dran: boolean;
  /** Tennis in Runden (23.12.): Duell angefangen, aber gerade nicht auf dem Platz (es kommt in der nächsten Runde wieder). Nur Anzeige. */
  pause?: boolean;
  stand: [number, number] | null;
  /** Laufender Einzelstand aus Sicht von a: 1 vorn, ½ gleich, 0 hinten, null = nicht begonnen. */
  punkte: number | null;
  /** Hockey-Shootout (29.11.): weniger ist besser (Torwart gegen Torwart nach Gegentoren). */
  weniger?: boolean;
  /** Hockey-Shootout (29.11.): Beschriftung des Duells („Schütze 2“, „Torwart · Gegentore“). */
  label?: string;
  /** Gewichtheben (06.12.): Einheit des Standes („Sinclair“): die Bühne zeigt kg der Größe, gebucht wird die normierte Summe. Fechten: „Durchg.“ bzw. „Treffer“. */
  einheit?: string;
  /** Wort fuer das Duell auf Karte und Kopf, sonst „Duell“ (Fechten: „Gefecht“, wie auf der Leinwand). */
  wort?: string;
};

/**
 * Zeitfahren, Anzeige Scheibe 1 (14.12., docs/design/zeitfahren-anzeige-13-12.md): ein Eintrag je Fahrer in der Reihenfolge des Rangbands (Live-Platz).
 * Zeiten in Zuschauzeit (Sekunden). `schaetzung` = Hochrechnung oder noch ohne Platz (Anzeige mit „~“). Reine Anzeige, gerechnet in 64-06 (`zfAnzeigeStand`).
 */
export type HudZfEintrag = {
  id: number;
  /** Startnummer (Platz in der Startfolge). */
  nr: number;
  n: string;
  seite: number;
  art: "ziel" | "faehrt" | "wartet" | "raus";
  platz: number | null;
  schaetzung: boolean;
  zeit: number | null;
  zumErsten: number | null;
  zumVorder: number | null;
  vorder: string | null;
  punkte: number;
  pos: number;
  startIn: number | null;
  mp: Array<number | null>;
  fokus: boolean;
  /** Rundfahrt (R2): Zeit je Etappe in Zuschauzeit (null = noch nicht gelaufen); `zeit` ist dann die Gesamtzeit. */
  etappen?: Array<number | null>;
  /** Rundfahrt, Solo-Modus (R5): Punkte bis jetzt (abgeschlossene Etappen plus Platz dieser Etappe, falls im Ziel); sonst fehlt das Feld. */
  rfPunkte?: number;
  /** Solo-Modus: Punkte je Etappe, deren Summe `rfPunkte` ist (null = noch nicht gewertet). Nur Anzeige. */
  etPunkte?: Array<number | null>;
  /** Strecken-Abschnitte (S3, nur mit Stempel): Kapitaen (Slot 1) und Spezialitaet (Berg, Sprint, schlechter Untergrund); sonst fehlt das Feld. Nur Anzeige. */
  rolle?: HudZfRolle | null;
  /** Rundfahrt: Persönlichkeitswort (Draufgänger, Duellant, Schleicher, Beschützer, Bollwerk, Opportunist), nur Anzeige im Hover. */
  pers?: string;
};
/** Rahmen am Namen: Kapitaen gelb, Bergfahrer rot, Sprinter gruen, Spezialist fuer schlechten Untergrund weiss (Chris 14.12.). */
export type HudZfRolle = { kap: boolean; typ: "berg" | "sprint" | "spez" | null };
/** Zeitfahren-Rundfahrt (R2, 14.12., docs/design/zeitfahren-rundfahrt-14-12.md Abschnitt 2a): eine Etappe des Satzes. Profil in Metern (Anteil der Strecke, Hoehe), nur bei Berg-Etappen. */
export type HudZfEtappe = {
  nr: number;
  art: "zeitfahren" | "feld";
  typ: string;
  gebiet: string;
  profil: Array<[number, number]> | null;
  berge: number;
  huegel: number;
  bergankunft: boolean;
  abfahrtZiel: boolean;
  stufe?: "fertig" | "laeuft" | "offen";
};
/** Rundfahrt: Etappentafel zwischen zwei Etappen (Daten der gelaufenen Etappe, Gesamtwertung mit Veraenderung, die naechste Etappe). Zeiten in Zuschauzeit. */
export type HudZfTafel = {
  rest: number;
  nr: number;
  von: number;
  art: string;
  typ: string;
  gebiet: string;
  letzte: boolean;
  etappe: Array<{ n: string; seite: number; platz: number; zeit: number; ab: number }>;
  gesamt: Array<{ n: string; seite: number; platz: number; zeit: number; ab: number; vorher: number | null }>;
  naechste: HudZfEtappe | null;
  /** R5: Wertungsmodus der Rundfahrt. Im Solo-Modus steht hier die Punktewertung nach der Etappe (Platz 1 = 12 Punkte), im Team-Modus fehlt das Feld. */
  modus?: "solo" | "team";
  punkte?: Array<{ n: string; seite: number; platz: number; punkte: number }>;
};
export type HudZfRundfahrt = {
  etappe: number;
  von: number;
  /** R5: Solo = Punkte je Etappe nach Platz, Team = Gesamtzeit (im Feld zusammen ins Ziel = gleiche Zeit). */
  modus?: "solo" | "team";
  /** Rollen (Stempel rennRollen): das Team-Ergebnis sind Etappenpunkte, diese Zahlen stehen je Seite; ohne das Feld gilt die Gesamtzeit. */
  etappenpunkte?: [number, number];
  /** Solo-Modus mit Stempel zeitfahrenSoloRang: Gleichstand der Etappenpunkte entscheidet die Gesamtzeit. */
  gleichNachZeit?: boolean;
  /** Solo-Modus ohne den Stempel, letzte Etappe ein Zeitfahren: deren Punkte gingen nach Zieleinlauf, nicht nach Etappenzeit (laufende Spiele). */
  punkteNachZieleinlauf?: boolean;
  satz: HudZfEtappe[];
  /** Noch keine Zeit und kein Platz in dieser Rundfahrt: die Anzeige schreibt „offen“ statt einer Hochrechnung. */
  offen: boolean;
  /** Etappensieger der gelaufenen Etappen (nur Ehrung, keine Punkte); null = noch ohne Zeit. */
  sieger: Array<{ n: string; seite: number; zeit: number } | null>;
  tafel: HudZfTafel | null;
};
/** Zeitfahren, Scheibe 2: ein Rennmoment als Einblender (Zwischenzeit, neue Bestzeit, knapp, Entscheidung, Sieg steht fest). Texte kommen fertig aus der Engine. */
export type HudZfEinblender = {
  id: string;
  art: "zz" | "best" | "knapp" | "letzter" | "fest" | "angriff" | "freund" | "rivale" | "schiri";
  seite: number;
  n: string;
  kopf: string;
  titel: string;
  zeilen: Array<[string, string]>;
};
/** Zeitfahren, Scheiben 2 und 3: Zustand der Regie (welche Regel gilt, Einblender, Tabelle in ruhiger Phase, Bestzeit-Geist). Reine Anzeige. */
export type HudZfRegie = {
  /** 0 keine, 1 Kontakt-Halt, 2 Entscheidung, 3 Zieleinlauf um einen Platz, 4 Messpunkt, 5 Duell, 6 Bester auf der Strecke. */
  regel: number;
  grund: string;
  id: number | null;
  einb: HudZfEinblender | null;
  /** Die Regie blendet die Gesamttabelle ein (ruhige Phase, höchstens dreimal je Rennen). */
  tabelle: boolean;
  tabellenAnz: number;
  geist: { n: string; abstand: number | null; zeit: number } | null;
  duell: { a: number; b: number } | null;
};
/** Beziehung eines Fahrers zu einem aus seiner Gruppe (|Wert| ab 30): Freund/Bund (blau) oder Rivale/Erzfeind (rot). Nur Anzeige. */
export type HudZfBezug = { n: string; art: "freund" | "rivale"; wort: string };
/** Rundfahrt, Feld-Etappe (R7): eine Gruppe auf der Strecke, von vorn nach hinten. `ab` = Abstand zur Gruppe davor in Zuschauer-Sekunden (die erste hat 0). Nur Anzeige. */
export type HudZfGruppe = {
  name: "Spitze" | "Spitzengruppe" | "Hauptfeld" | "Feld" | "Verfolger" | "Nachzügler" | "Abgehängt" | "Gruppe";
  n: number;
  ab: number;
  abM: number;
  mitglieder: Array<{ id: number; n: string; seite: number; fuehrt: boolean; aus: boolean; angriff: boolean; kraft: number; pers?: string; bz?: HudZfBezug[] }>;
};
export type HudZfMessBeste = { n: string; seite: number; zeit: number } | null;
export type HudZfStand = {
  reihe: HudZfEintrag[];
  seiten: [number, number];
  alleFertig: boolean;
  /** Streckenanteile der Messpunkte (0,40 und 0,76) und die beste Zeit dort bzw. im Ziel. */
  mp: number[];
  mpBest: HudZfMessBeste[];
  zielBest: HudZfMessBeste;
  /** Scheiben 2 und 3: Rennmomente, Tabelle in ruhigen Phasen, Geist; fehlt ausserhalb des Zeitfahrens. */
  regie?: HudZfRegie | null;
  /** Rundfahrt (R2): nur mit Stempel zeitfahrenRundfahrt=rundfahrt; die Zeiten im Rangband sind dann Gesamtzeiten. */
  rundfahrt?: HudZfRundfahrt | null;
  /** Rundfahrt, Feld-Etappe (R7): die Gruppen auf der Strecke; fehlt in der Zeitfahr-Etappe und ausserhalb der Rundfahrt. */
  feld?: HudZfGruppe[] | null;
};

export type HudMotorStand = {
  disc: string;
  chassis: "feldspiel" | "buehne" | "bahn" | "kampf";
  laeuft: boolean;
  done: boolean;
  tempo: number;
  stand: string;
  uhr: string;
  phase: string;
  suffix: string;
  wertungsModus: WertungsModus | null;
  pod: { art: "mini-dm" | "bahn" | "battlefield"; teams: Array<{ seite: number; name: string; platz: number | null; anzeige: string; ziel?: number; pct?: number; farbe?: string; liga?: number | null; /** Große Staffel: Punkte, wenn es so ins Ziel geht (Leiter der Teamzahl), `null` ohne Leiter. */ ligaVorschau?: number | null; /** Große Staffel: Bilanz-Eintrag nach Vierteln („3P“, „2P“, „U“, „N“). */ bilanz?: string | null; ueberrundet?: boolean; lebend?: boolean[]; raus?: boolean; orte?: Array<{ mein: boolean; doppelt: boolean; gefahr: boolean }>; info?: string }> | null; paarungen?: Array<{ titel: string; text: string }> | null } | null;
  /** Große Staffel (Anschluss B1, 84-03/84-05): ein Rennen mit der ganzen Liga im Rundkurs (5 bis 20 Teams) statt der Vierergruppe; `null`/fehlt bei jeder anderen Bahn. */
  staffelGross?: { runde: number; runden: number; punkteLeiter: number[]; bilanzSpalte: string[]; teams: number; eigeneSeite: number | null } | null;
  spieler: HudMotorSpieler[];
  duelle: HudMotorDuell[] | null;
  /**
   * Solo-Duelle ohne feste Bretter (Auftritt-Buehnen, Bahnen): die Paarung, nach der der Motor den Stand zaehlt (wmSoloPaarung),
   * Platz 1 zuerst; `a` = Heim, `b` = Gast, `stand` = die gepaarten Werte, `punkte` 1 / ½ / 0 aus Sicht von `a`, `null` = nicht begonnen.
   */
  soloPaare?: Array<{ a: string; b: string; stand: [number, number]; punkte: number | null }> | null;
  /** Breaking: besiegte Gegner je Seite [heim, gast] wie in der Buchung; die grossen Zahlen zeigen diese statt der noch Stehenden (`seiten`). */
  besiegt?: [number, number] | null;
  fortschritt: number;
  /** Seitenstand im Mass der Buchung (Feldspiel-Punkte, Buehnenstand, Bahn-Teamstand), `null` ohne. */
  seiten: [number, number] | null;
  /** Fechten: die grossen Einblendungen kommen von der Leinwand (Tafel, Gefecht-Beginn, Sturz); die Seite zeigt keinen eigenen Einblender. */
  ohneEinblender?: boolean;
  /** Bahn: die Zeitsummen beider Seiten als Text („7:02,2 gegen 5:21,4“, Hochrechnung waehrend des Rennens). */
  zusatz: string | null;
  /** Zeitfahren (Einzelstart): Rangband, Live-Platz, Abstaende, Messpunkt-Bestzeiten; fehlt in allen anderen Disziplinen. */
  zf?: HudZfStand | null;
  /** Bahn: `seiten` ist die Punktesumme (Ein Mass, Zeiten nur Info). */
  einMass?: boolean;
  /** Bahn, alte Regel des Zeitfahrens: die Zeitsumme entscheidet, `seiten` ist nur 1/0. */
  zeitMass?: boolean;
  /** Hockey (29.11.): "shootout", wenn der Spieltag als Shootout laeuft. */
  hockeyModus?: "shootout";
  /** Basketball (29.11.): "dreier", wenn der Spieltag als Dreier-Shootout laeuft. */
  basketballFormat?: "dreier";
  /** Dreier-Shootout (30.11.): Kopfzeile des laufenden Fensters aus dem Motor („Duell 2 von 4“ bzw. „Ohne Gegner · Name“), dieselbe
   * Zaehlweise wie Canvas-Uhr und Duell-Leiste; `duellDurchgang` „2. Durchgang“, sobald es mehr als einen gibt. */
  duellText?: string | null;
  duellDurchgang?: string | null;
  /** Gewichtheben (29.11.): "schicht", wenn der Spieltag als Sandsack-Schicht laeuft. */
  gewichthebenFormat?: "schicht" | "seil";
  /** Tauziehen (30.12.): gespielte Sekunden der drei Zuege (die Uhr zaehlt je Zug herunter). */
  seilDauer?: number;
  /** Football (30.11.): "goalline", wenn der Spieltag als Goal-Line-Stand laeuft. */
  footballFormat?: "goalline";
  /** Climbing (30.12.): "mauersturm", wenn die Arena die Burgmauer spielt (Stand = Höhenmeter). */
  climbingFormat?: "mauersturm";
  /**
   * Showcase, Doppelbuehne (Nachbesserung S2, 18.12.): Lesestand fuer das Kopfband, aus showcaseGunstStand/showcaseDoppelStand (Motor 46-07 `showcaseHudBlock`), dieselbe Quelle wie Kopf, Zwischenstand und Buchung.
   * Eine Runde je Act-Paar (so viele wie die groesste Teamgroesse, 2 bis 6); `gunst` je Runde nur ueber bereits gezeigte Durchgaenge, `null` solange die Runde nicht begonnen hat. Fehlt ausserhalb der Doppelbuehne.
   */
  showcase?: {
    runde: number;
    rundenZahl: number;
    runden: Array<{ r: number; status: "offen" | "live" | "fertig"; heim: string | null; gast: string | null; gunst: [number, number] | null; sieger: 0 | 1 | null; ensemble: [number, number]; ereignisse?: string[] }>;
    /** Gunst-Summe beider Seiten (gerundet, wie der Seitenstand im Modus Team-Score). */
    gunst: [number, number];
    /** Gewonnene Runden (Gleichstand einer Runde = ½), wie der Seitenstand im Modus Solo-Duelle. */
    rundenSiege: [number, number];
    /** Stand in Worten (29.12.): wer nach Runden fuehrt und wie viel Prozent des Publikums gerade bei wem sind. */
    satz: string;
    /** Jury-Schlusswertung (S4, 20.12.): nur mit Doppelbuehne UND juryRegel "neu"; Mittel der drei zaehlenden Noten je Seite, Zuschlag auf die Gunst (Heim plus, Gast minus) erst nach der Ergebnistafel. */
    jury?: { aktiv: boolean; gezeigt: [boolean, boolean]; mittel: [number, number]; ergebnis: boolean; zuschlag: number; gekippt: boolean };
  } | null;
  /** Football-Goal-Line-Stand (30.11.): Serie, Versuch, Yards bis zur Linie, Laeufer, Touchdowns je Seite (nur im Format). */
  goalline?: { serie: number; serien: number; versuch: number; versuche: number; seite: number; yards: number; laeufer: string; td: [number, number] } | null;
};

/** Regel fuer den Zustand (Chris' Mockup 28.11., Empfehlung uebernommen). */
export const HUD_ZUSTAND_REGEL = {
  feuer: 0.8,
  stark: 0.35,
  schwach: -0.35,
  kalt: -0.8,
  /** „nicht fallend“: der Impact darf ueber das letzte Stueck des Spiels um hoechstens so viel gesunken sein. */
  trendMin: -0.06,
  /** Fenster fuer den Trend, in Spielfortschritt (7 % des Spiels, wie im Mockup). */
  trendFenster: 0.07,
  /** On Fire / laeuft nicht erst ab so viel EIGENEM Fortschritt: am Anfang ist die Hochrechnung fast nur Erwartung. */
  mindestFortschritt: 0.15,
} as const;

export type HudZustand = "fire" | "gut" | "norm" | "schw" | "kalt" | "wartet" | "angeschlagen";

export const HUD_ZUSTAND_TEXT: Readonly<Record<HudZustand, string>> = {
  fire: "On Fire",
  gut: "stark",
  norm: "wie erwartet",
  schw: "unter Wert",
  kalt: "läuft nicht",
  wartet: "wartet",
  angeschlagen: "Angeschlagen",
};

/** Mauersturm: dieselben Zustände in den Worten der Mauer (nur die beiden lauten ändern sich). */
export const HUD_ZUSTAND_TEXT_MAUERSTURM: Readonly<Record<HudZustand, string>> = {
  ...HUD_ZUSTAND_TEXT,
  fire: "Stürmt hoch",
  kalt: "hängt fest",
  wartet: "verteidigt",
};

/**
 * Gemessene Rangtreue je Spiel (rho, `data/generated/disziplin-abnahme.json` -> `rhoJeSpiel`, Stand 07.12.: Gast-Modus sym, s. docs/regeln/abnahme-arena.md). Waechter
 * tests/arena-hud-erlebnis.test.ts haelt sie gleich. Wie gut die Eignung ein einzelnes Spiel vorhersagt -- daraus die
 * Streuung um die Erwartung.
 */
export const HUD_RANGTREUE_JE_SPIEL: Readonly<Record<string, number>> = {
  basketball: 0.762,
  hockey: 0.809,
  gewichtheben: 0.839,
  "speed-schach": 0.913,
  showcase: 0.872,
  eiskunstlauf: 0.89,
  breaking: 0.905,
  wettessen: 0.908,
  tennis: 0.838,
  fechten: 0.871,
  staffel: 0.947,
  "takeshis-castle": 0.919,
  "time-trial": 0.906,
  spurt: 0.891,
  climbing: 0.868,
  football: 0.832,
  "i-spy": 0.829,
  battlefield: 0.882,
  tdm: 0.94,
  "mini-dm": 0.8,
};

const RANGTREUE_RUECKFALL = 0.8;

export function normalVerteilung(x: number): number {
  // Abramowitz-Stegun 7.1.26 (wie lib/training/eignung-aus-attributen.ts)
  const t = 1 / (1 + (0.3275911 * Math.abs(x)) / Math.SQRT2);
  const y =
    1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

export function probit(p: number): number {
  const q = Math.min(1 - 1e-6, Math.max(1e-6, p));
  let lo = -8;
  let hi = 8;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (normalVerteilung(mid) < q) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Rohwert an einer Stelle q (0..1) der gemessenen Verteilung: linear zwischen den Quantilen, aussen festgehalten. */
export function wertAusQuantil(q: number, quantile: ReadonlyArray<readonly [number, number]>): number {
  if (quantile.length === 0) return 0;
  if (q <= quantile[0]![0]) return quantile[0]![1];
  for (let i = 1; i < quantile.length; i += 1) {
    const [p1, w1] = quantile[i]!;
    if (q <= p1) {
      const [p0, w0] = quantile[i - 1]!;
      return p1 > p0 ? w0 + ((w1 - w0) * (q - p0)) / (p1 - p0) : w1;
    }
  }
  return quantile[quantile.length - 1]![1];
}

/** Umkehrung von `wertAusQuantil`: an welcher Stelle (0..1) der Verteilung ein Wert liegt. Auf flachen Stuecken die Mitte. */
export function quantilVonWert(wert: number, quantile: ReadonlyArray<readonly [number, number]>): number {
  if (quantile.length === 0) return 0.5;
  let unten: number | null = null;
  let oben: number | null = null;
  for (let i = 0; i < quantile.length; i += 1) {
    const [p1, w1] = quantile[i]!;
    if (w1 === wert) {
      unten ??= p1;
      oben = p1;
    } else if (w1 > wert) {
      if (unten != null) break;
      if (i === 0) return quantile[0]![0];
      const [p0, w0] = quantile[i - 1]!;
      return p0 + ((p1 - p0) * (wert - w0)) / (w1 - w0);
    }
  }
  if (unten != null) return (unten + oben!) / 2;
  return quantile[quantile.length - 1]![0];
}

/** Ab so vielen gebuchten Einsaetzen beschreibt der Spieltag selbst, was „üblich“ ist. */
export const HUD_TAG_MINDEST_EINSAETZE = 16;

/**
 * VERTEILUNG DES SPIELTAGS (22.12., Chris: „alle unter der Erwartung“): die gebuchten PP aller Eingesetzten dieser Disziplin
 * (beide Ligen) als Quantile. Die Erwartung wird darin abgelesen statt in der gezogenen Referenz: die passte bei mehreren
 * Disziplinen nicht mehr zum heutigen Motor (Schnellschach 0,89 gebucht gegen 1,84 erwartet, Showcase 0,74 gegen 1,95).
 * So liegt die Erwartung im Mittel genau bei dem, was gebucht wurde. Nur Anzeige. `null` bei zu wenigen Einsaetzen.
 */
export function tagesPpQuantile(pps: readonly number[]): Array<[number, number]> | null {
  const sortiert = pps.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (sortiert.length < HUD_TAG_MINDEST_EINSAETZE || sortiert[sortiert.length - 1]! <= 0) return null;
  return sortiert.map((w, i): [number, number] => [(i + 0.5) / sortiert.length, w]);
}

/** Gauss-Hermite (Wahrscheinlichkeitsform), 9 Knoten: Erwartungswert ueber eine Standardnormale. */
const GH_KNOTEN: ReadonlyArray<readonly [number, number]> = [
  [-4.512745863399783, 2.234584400774658e-5],
  [-3.20542900285647, 0.002789141321231769],
  [-2.07684797867783, 0.04991640676521787],
  [-1.0232556637891326, 0.24409750289493917],
  [0, 0.4063492063492063],
  [1.0232556637891326, 0.24409750289493917],
  [2.07684797867783, 0.04991640676521787],
  [3.20542900285647, 0.002789141321231769],
  [4.512745863399783, 2.234584400774658e-5],
];

/**
 * Lage einer Eignung in der Gruppe der Eingesetzten (Mittelrang, 0..1). Gleichstand zaehlt halb -- dieselbe Eignung hat
 * dieselbe Erwartung.
 */
export function eignungsLage(eignung: number, gruppe: readonly number[]): number {
  if (gruppe.length === 0 || !Number.isFinite(eignung)) return 0.5;
  let unter = 0;
  let gleich = 0;
  for (const g of gruppe) {
    if (g < eignung) unter += 1;
    else if (g === eignung) gleich += 1;
  }
  return (unter + gleich / 2 + 0.5) / (gruppe.length + 1);
}

/**
 * TAGESFAKTOR FUER DIE ANZEIGE (Erwartung vom 13.12., „Erwartete Punkte erklaeren“): Gebucht werden die PP mit dem Tagesanker
 * (`lib/resolve/pp-tagesanker.ts`): die ungedeckelten C2-PP aller Spieler beider Ligen werden so skaliert, dass die besten drei
 * des Tages im Mittel bei 5,5 liegen, danach folgt die weiche Kappe. Die Erwartung der Anzeige rechnete bisher ohne diesen Faktor
 * (mit hartem Deckel 5) und lag damit je nach Disziplin um bis zu 30 bis 40 Prozent unter den gebuchten PP (Hockey, I-Spy,
 * Eiskunstlauf, Showcase, TDM). Hier der typische Faktor einer Disziplin: die erwarteten besten drei von `feldGroesse` Spielern
 * (Ordnungsstatistik einer Gleichverteilung) aus der gemessenen Verteilung. Der Faktor schwankt von Tag zu Tag nur wenig
 * (Standardabweichung 0,0 bis 0,13, nachgemessen mit 150 Zufallstagen je Disziplin). Nur Anzeige; die Buchung bleibt unberuehrt.
 */
export function typischerTagesFaktor(input: {
  quantile: ReadonlyArray<readonly [number, number]>;
  /** Ungedeckelte C2-PP eines Rohwerts (`ppFuerArenaBoxscoreEintrag` mit `deckel: false`). */
  ppUngedeckelt: (wert: number) => number;
  /** Anzahl Spieler, ueber die der Tagesanker verteilt: Eingesetzte beider Ligen in dieser Disziplin. */
  feldGroesse: number;
  ziel?: number;
  topK?: number;
}): number {
  const n = Math.max(1, Math.floor(input.feldGroesse));
  const k = Math.min(input.topK ?? 3, n);
  let summe = 0;
  for (let i = 1; i <= k; i += 1) summe += Math.max(0, input.ppUngedeckelt(wertAusQuantil(1 - i / (n + 1), input.quantile)));
  const anker = summe / k;
  return anker > 0 ? (input.ziel ?? 5.5) / anker : 1;
}

/** Rang einer Eignung in der Gruppe (1 = die beste Eignung; Gleichstand teilt sich den besseren Rang). */
export function eignungsRang(eignung: number, gruppe: readonly number[]): number {
  let besser = 0;
  for (const g of gruppe) if (g > eignung) besser += 1;
  return besser + 1;
}

/**
 * KURZER HINWEIS, WIE DIE ERWARTUNG ENTSTEHT (Chris, 13.12.): „Eignung 61 = Rang 47 von 128 → üblich 1,9 PP“. Reine Anzeige zur
 * selben Rechnung (`erwartungAusEignung`); unter Scouting-Nebel nur die Stufe, nie der genaue Rang (der verriete die Eignung).
 */
export function erwartungsHinweis(input: {
  eignung: number | null;
  nebel: { von: number; bis: number; exakt: boolean; ausScouting?: boolean } | null;
  gruppe: readonly number[];
  erwartung: number;
  erwartungSpanne: [number, number] | null;
}): string {
  const pp = (x: number) => de1(x);
  if (input.eignung == null || !input.nebel) return `Eignung unbekannt → mittlere Erwartung ${pp(input.erwartung)} PP`;
  if (!input.nebel.exakt) {
    const sp = input.erwartungSpanne;
    return `Eignung ${input.nebel.von}–${input.nebel.bis} (${input.nebel.ausScouting ? "dein Scouting" : "nicht gescoutet"}) → üblich ${sp ? spanneText(sp) : pp(input.erwartung)} PP`;
  }
  const rang = eignungsRang(input.eignung, input.gruppe);
  const mind = input.erwartung <= HUD_ERWARTUNG_MINDEST_PP + 1e-9 ? " (Untergrenze)" : "";
  return `Eignung ${Math.round(input.eignung)} = Rang ${rang} von ${input.gruppe.length} → üblich ${pp(input.erwartung)} PP${mind}`;
}

export type HudErwartung = { pp: number; wert: number };

/**
 * ERWARTUNG AUS DER REINEN EIGNUNG: Rohwert und PP, die ein Spieler an dieser Stelle der Eignungs-Verteilung im Mittel
 * bringt. `ppAusWert` ist die Buchungskurve (ppFuerArenaBoxscoreEintrag), `quantile` die gemessene Rohwert-Verteilung der
 * Referenz, `rho` die Einzelspiel-Rangtreue: z_wert = rho * z_eig + sqrt(1 - rho^2) * Rauschen.
 */
export function erwartungAusEignung(input: {
  lage: number;
  rho: number;
  quantile: ReadonlyArray<readonly [number, number]>;
  ppAusWert: (wert: number) => number;
}): HudErwartung {
  const rho = Math.min(0.99, Math.max(0, Number.isFinite(input.rho) ? input.rho : RANGTREUE_RUECKFALL));
  const zEig = probit(input.lage);
  const streu = Math.sqrt(1 - rho * rho);
  let pp = 0;
  let wert = 0;
  for (const [x, gewicht] of GH_KNOTEN) {
    const w = wertAusQuantil(normalVerteilung(rho * zEig + streu * x), input.quantile);
    wert += gewicht * w;
    pp += gewicht * input.ppAusWert(w);
  }
  return { pp, wert };
}

/**
 * MINDESTERWARTUNG (Chris, 13.12.): „von keinem Spieler erwartet man 0“. Die gemessene Verteilung ist unten flach (in den meisten
 * Disziplinen liegt das untere Viertel der Eignung bei 0,04 bis 0,2 PP), daher kam fuer schwache Spieler eine Erwartung von
 * etwa 0,0 heraus und „+3,4 zur Erwartung“ las sich wie „+3,4 gegen nichts“. Die Anzeige-Erwartung hat deshalb eine Untergrenze
 * von 0,3 PP (22.12.: vorher 0,5; an den gebuchten Spieltagen lagen damit 59 bis 65 % des schwachen Drittels darunter, mit 0,3
 * sind es 51 bis 56 %). Nur Anzeige: Wertung, PP-Kurve und der Rohwert fuer die Hochrechnung (`wert`) bleiben unveraendert.
 */
export const HUD_ERWARTUNG_MINDEST_PP = 0.3;

export function erwartungMitMindestwert(e: HudErwartung): HudErwartung {
  return e.pp >= HUD_ERWARTUNG_MINDEST_PP ? e : { ...e, pp: HUD_ERWARTUNG_MINDEST_PP };
}

/**
 * ERWARTUNG EINES EINSATZES AN EINEM GEBUCHTEN SPIELTAG: die EINE Funktion für Arena-HUD, Spielende und die Buchung
 * (`erwartetePp` an der Einsatzzeile). Lage der Eignung unter allen Eingesetzten der Disziplin an dem Tag, gelesen in den gebuchten
 * PP dieses Tages (`tagesPpQuantile`), mindestens `HUD_ERWARTUNG_MINDEST_PP`. Unbekannte Eignung zählt als Mitte.
 */
export function erwartungImSpieltag(input: {
  disciplineId: string;
  eignung: number | null;
  gruppe: readonly number[];
  tagQuantile: ReadonlyArray<readonly [number, number]>;
}): number {
  const lage = input.eignung == null ? 0.5 : eignungsLage(input.eignung, input.gruppe);
  const { pp } = erwartungAusEignung({ lage, rho: rangtreueFuer(input.disciplineId), quantile: input.tagQuantile, ppAusWert: (w) => w });
  return erwartungMitMindestwert({ pp, wert: 0 }).pp;
}

/**
 * Wer an dem Spieltag in der Disziplin eingesetzt war und welche Motor-PP dort gebucht werden, aus den Team-Zeilen der Vorschau.
 * HUD-Kontext und Buchung lesen dieselbe Funktion (`erwartungImSpieltag`).
 */
export function tagesErwartungsGrundlage(
  teamResults: ReadonlyArray<{ entries?: ReadonlyArray<{ playerId?: string | null; pointsAwarded?: number | null; arenaBoxscoreImpactApplied?: boolean }> | null }> | null | undefined,
): { eingesetzteIds: string[]; tagesPp: number[] } {
  const zeilen = teamResults ?? [];
  return {
    eingesetzteIds: [...new Set(zeilen.flatMap((z) => (z.entries ?? []).map((e) => e.playerId)).filter((id): id is string => typeof id === "string" && id.length > 0))],
    tagesPp: zeilen.flatMap((z) => (z.entries ?? []).flatMap((e) => (e.arenaBoxscoreImpactApplied && typeof e.pointsAwarded === "number" ? [e.pointsAwarded] : []))),
  };
}

/**
 * LAUFENDER IMPACT AUF DER SKALA DES SPIELTAGS (22.12.): der hochgerechnete Rohwert wird an seiner Stelle in der gezogenen
 * Rohwert-Verteilung in die PP des Spieltags uebersetzt. Beim Anpfiff steht er genau auf der Erwartung (kein „alle unter Wert“
 * durch Rechenversatz), mit dem Fortschritt geht dieser Ausgleich auf null. Am Ende ersetzt ihn ohnehin der gebuchte Wert.
 */
export function impactImSpieltag(input: {
  hochgerechnet: number;
  erwartetRoh: number;
  erwartung: number;
  fortschritt: number;
  quantile?: ReadonlyArray<readonly [number, number]> | null;
  tagQuantile?: ReadonlyArray<readonly [number, number]> | null;
  /** Die Umrechnung dieses Spieltags (`ppAusTagesKurve`): geht vor den Quantilen und trifft am Ende genau die Buchung. */
  ppAusTag?: (wert: number) => number | null;
}): number {
  const pp = (wert: number) => input.ppAusTag?.(wert) ?? wertAusQuantil(quantilVonWert(wert, input.quantile ?? []), input.tagQuantile ?? []);
  const p = Math.min(1, Math.max(0, Number.isFinite(input.fortschritt) ? input.fortschritt : 0));
  return Math.max(0, pp(input.hochgerechnet) + (1 - p) * (input.erwartung - pp(input.erwartetRoh)));
}

/** Bis zu diesem Spielanteil wächst der laufende Impact erst hinein: ein einzelner früher Treffer ist noch kein Spitzenwert. */
export const HUD_IMPACT_ANLAUF = 0.25;

/**
 * GEZEIGTER IMPACT IM LAUFENDEN SPIEL (Chris, 31.12.: „verschiedene Ratings zu Beginn … das ist fake“): nur das bisher Gesehene, in PP
 * übersetzt (`pp` = Umrechnung des gezeigten Rohwerts). Keine Erwartung, keine Eignung. Beim Anpfiff stehen alle auf 0, ab
 * `HUD_IMPACT_ANLAUF` steht die volle Umrechnung; am Ende damit genau der Wert der Buchung. Die Hochrechnung mit Erwartung
 * (`impactImSpieltag`) bleibt nur für die Zustandswörter („auf Kurs“).
 */
export function impactBisher(input: { pp: number; fortschritt: number }): number {
  const p = Math.min(1, Math.max(0, Number.isFinite(input.fortschritt) ? input.fortschritt : 0));
  return Math.max(0, input.pp) * Math.min(1, p / HUD_IMPACT_ANLAUF);
}

/** Vor diesem Spielanteil sagt ein Zustandsschild nichts aus, außer der Spieler hat schon selbst etwas getan. */
export const HUD_SCHILD_AB = 0.1;

/**
 * DARF DAS ZUSTANDSSCHILD SCHON STEHEN? (31.12.): beim Anpfiff stand unter jeder 0,0 „Wie erwartet“. Erst wenn der Spieler etwas getan hat
 * oder ein Zehntel des Spiels vorbei ist. „wartet“ und „angeschlagen“ sind Tatsachen und stehen immer.
 */
export function zustandsSchildSichtbar(input: { zustand: HudZustand; fortschritt: number; hatGetan: boolean }): boolean {
  if (input.zustand === "wartet" || input.zustand === "angeschlagen") return true;
  return input.fortschritt >= HUD_SCHILD_AB || (input.hatGetan && input.fortschritt > 0);
}

/** Der Satz unter „On Fire“ und beim Spieler des Spiels (Chris, 13.12.): „Impact 3,4 (+2,2)“, der Abstand zur Erwartung in Klammern. */
export function erwartungsSatz(impact: number, erwartung: number): string {
  return `Impact ${de1(impact)} (${vorzeichen1(impact - erwartung)})`;
}

export function rangtreueFuer(disciplineId: string): number {
  return HUD_RANGTREUE_JE_SPIEL[disciplineId] ?? RANGTREUE_RUECKFALL;
}

/**
 * HOCHRECHNUNG DES ROHWERTS: was der Spieler am Ende haette, wenn er den Rest des Spiels so spielt, wie seine Eignung es
 * erwarten laesst. Summen (Boxscore, Buehnenpunkte) bekommen den erwarteten Rest dazu, Zwischenstaende (Platzpunkte) werden
 * mit der Erwartung gemischt. Bei Fortschritt 1 ist es genau der Rohwert -- also die gebuchte Groesse.
 */
export function hochrechnung(input: { wert: number; fortschritt: number; erwartet: number; art: "summe" | "stand"; basis?: number }): number {
  const p = Math.min(1, Math.max(0, Number.isFinite(input.fortschritt) ? input.fortschritt : 0));
  if (p >= 1) return input.wert;
  // Ein fester Sockel (Hockey-Torwart) steckt im Wert schon ab Spielbeginn -- nur der Rest waechst mit dem Spiel.
  if (input.art === "summe") return input.wert + (1 - p) * (input.erwartet - (input.basis ?? 0));
  return p * input.wert + (1 - p) * input.erwartet;
}

/** Zustand aus dem Abstand zur eigenen Erwartung (s. HUD_ZUSTAND_REGEL). */
export function hudZustand(input: { impact: number; erwartung: number; trend: number; obereHaelfte: boolean; fortschritt?: number }): HudZustand {
  const frueh = (input.fortschritt ?? 1) < HUD_ZUSTAND_REGEL.mindestFortschritt;
  // Auf eine Nachkommastelle wie angezeigt: wer „+0,8“ sieht, sieht auch „On Fire“ (gezeigt = geregelt).
  const d = Math.round((input.impact - input.erwartung) * 10) / 10;
  if (!frueh && d >= HUD_ZUSTAND_REGEL.feuer && input.trend > HUD_ZUSTAND_REGEL.trendMin && input.obereHaelfte) return "fire";
  if (!frueh && d <= HUD_ZUSTAND_REGEL.kalt) return "kalt";
  if (d >= HUD_ZUSTAND_REGEL.stark) return "gut";
  if (d <= HUD_ZUSTAND_REGEL.schwach) return "schw";
  return "norm";
}

export type NebelStufeHud = 0 | 1 | 2;

/** Eignung unter Scouting-Nebel: unbekannt 10er-Stufe, beobachtet 5er-Stufe, gescoutet exakt (CLAUDE.md, 18.11.). */
export function eignungImNebel(eignung: number, stufe: NebelStufeHud): { von: number; bis: number; mitte: number; exakt: boolean } {
  if (stufe >= 2 || !Number.isFinite(eignung)) return { von: eignung, bis: eignung, mitte: eignung, exakt: true };
  const breite = stufe === 1 ? 5 : 10;
  const von = Math.floor(eignung / breite) * breite;
  const bis = Math.min(100, von + breite);
  return { von, bis, mitte: (von + bis) / 2, exakt: false };
}

/**
 * DIE ERWARTUNG, WIE DER BETRACHTER SIE SEHEN DARF: eigenes Team und gescoutete Gegner exakt; sonst aus der Mitte der
 * Eignungsstufe gerechnet und als Spanne (Unter- bis Obergrenze der Stufe) gezeigt. Zwei Gegner in derselben Stufe haben
 * damit dieselbe Erwartung -- die exakte Eignung sickert nicht ueber den Strich, den Abstand oder den Zustand durch.
 */
export function erwartungImNebel(
  eignung: number | null,
  stufe: NebelStufeHud,
  erwartungFuer: (eignung: number | null) => HudErwartung,
  /** Spannen-Spiel: die Disziplin-Spanne aus dem Scouting (wie im Profil) ersetzt die Stufen-Rundung. */
  scoutSpanne: { von: number; bis: number } | null = null,
): { erwartung: HudErwartung; spanne: [number, number] | null; nebel: (ReturnType<typeof eignungImNebel> & { ausScouting?: boolean }) | null } {
  if (!scoutSpanne && (eignung == null || !Number.isFinite(eignung))) return { erwartung: erwartungFuer(null), spanne: null, nebel: null };
  const nebel = scoutSpanne
    ? { von: scoutSpanne.von, bis: scoutSpanne.bis, mitte: (scoutSpanne.von + scoutSpanne.bis) / 2, exakt: scoutSpanne.von === scoutSpanne.bis, ausScouting: true }
    : eignungImNebel(eignung as number, stufe);
  if (nebel.exakt) return { erwartung: erwartungFuer(scoutSpanne ? nebel.mitte : eignung), spanne: null, nebel };
  return { erwartung: erwartungFuer(nebel.mitte), spanne: [erwartungFuer(nebel.von).pp, erwartungFuer(nebel.bis).pp], nebel };
}

/** Spanne der Erwartung unter Nebel als Text; sind beide Enden gleich gerundet, steht nur die eine Zahl („0,5“ statt „0,5–0,5“). */
export function spanneText(sp: readonly [number, number]): string {
  return de1(sp[0]) === de1(sp[1]) ? de1(sp[1]) : `${de1(sp[0])}–${de1(sp[1])}`;
}

/** Eine Zahl mit Komma und einer Nachkommastelle. */
export function de1(x: number): string {
  return (Math.round(x * 10) / 10).toFixed(1).replace(".", ",");
}

export function vorzeichen1(x: number): string {
  const r = Math.round(x * 10) / 10;
  if (r === 0) return "±0,0";
  return (r > 0 ? "+" : "−") + de1(Math.abs(r));
}

/** Liest einen Stand wie "3 : 1", "29,8 : 39,5" oder "2,5 : 1,5" (Motor #score). `null`, wenn er keine zwei Zahlen hat. */
export function parseStand(text: string): [number, number] | null {
  const teile = text.split(":").map((t) => t.trim());
  if (teile.length !== 2) return null;
  const zahl = (t: string) => Number(t.replace(/\s/g, "").replace(",", "."));
  const a = zahl(teile[0]!);
  const b = zahl(teile[1]!);
  return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
}

export type HudWertungsMass = {
  art: "summe" | "duell" | "pod";
  zeichen: string;
  marke: string;
  satz: string;
  /** Was ein schwacher Spieler kostet (dieselbe Zeile wie in der Einsatzliste, `wertungsModusAnzeige().folge`); bei Gruppen leer. */
  folge: string;
  /** Lange Erklaerung nur als Hover (Etikett und Satz); ohne sie ist der Hover `satz` + `folge`. Doppelbuehne des Showcase (S2): der Satz im Band ist kurz. */
  erklaerung?: string;
};

/** Das Wertungsmass-Band aus DERSELBEN Quelle wie Einsatzliste und Banner (`wertungsModusAnzeige`). */
/** Große Staffel: statt „Vierergruppe“ das Rennen der ganzen Liga (25.12., Chris' Staffel-Meldung). Reine Beschriftung. */
export function grosseStaffelMass(mass: HudWertungsMass, teams: number): HudWertungsMass {
  return { ...mass, zeichen: String(teams), marke: "Große Staffel", satz: `Alle ${teams} Teams in einem Rennen. Gewertet wird der Platz in der Liga.` };
}

export function hudWertungsMass(...a: Parameters<typeof hudWertungsMassKern>): HudWertungsMass {
  const [disciplineId, modus, playerCount, istPod, , formatVariante, tdmSerie] = a;
  const kern = hudWertungsMassKern(...a);
  if (istPod) return { ...kern, folge: "" };
  // Doppelbuehne (S2): kein Duell-Paarungs-Satz („Starke gleichen einen schwachen Spieler aus“), die Erklaerung steht im Hover
  if (disciplineId === "showcase" && formatVariante === "doppel") return { ...kern, folge: "" };
  if (disciplineId === "climbing" && formatVariante === "mauersturm") return { ...kern, folge: "" };
  const m = modus ?? WERTUNGS_MODUS_TABELLE[disciplineId]?.heute ?? null;
  return { ...kern, folge: wertungsModusAnzeige(disciplineId, m, playerCount, tdmSerie)?.folge ?? "" };
}

function hudWertungsMassKern(
  disciplineId: string,
  modus: WertungsModus | null,
  playerCount: number | null,
  istPod: boolean,
  /** Hockey (29.11.): "shootout" -> der Satz des Shootouts (Mockup public/mockups/hockey-shootout-29-11.html). */
  hockeyModus?: "shootout" | null,
  /** Format-Variante des Spiels (29.11.): "dreier" (Basketball) bzw. "schicht" (Gewichtheben) -> der Satz dieses Formats. */
  formatVariante?: "dreier" | "schicht" | "seil" | "goalline" | "doppel" | "mauersturm" | null,
  /** TDM (05.12.): `false` = Einzelgefecht statt Serie, `"respawn"` = Format Respawn (13.12.; `tdmSerieFuer`). */
  tdmSerie?: boolean | "respawn" | null,
): Omit<HudWertungsMass, "folge"> {
  if (disciplineId === "basketball" && formatVariante === "dreier") {
    return modus === "solo"
      ? { art: "duell", zeichen: "1v1", marke: "Solo-Duelle",
          satz: "Dreier-Shootout: Slot gegen Slot nach Treffer-Punkten in 30 Sekunden, über alle Durchgänge. Gleich viele gewonnene Duelle = Unentschieden." }
      : { art: "summe", zeichen: "Σ", marke: "Team-Score",
          satz: "Dreier-Shootout: alle Treffer-Punkte zählen zusammen (Ball 1, Moneyball 2, 3-Punkte-Ball 3). Die Wurfgüte zählt nicht fürs Ergebnis. Gleiche Summe = Unentschieden." };
  }
  if (disciplineId === "climbing" && formatVariante === "mauersturm") {
    return modus === "solo"
      ? { art: "duell", zeichen: "1v1", marke: "Solo-Duelle", satz: "Mauersturm: Slot gegen Slot nach Höhe und Würfen." }
      : { art: "summe", zeichen: "Σ", marke: "Höhenmeter", satz: "Mauersturm: die Höhenmeter aller Kletterer zählen zusammen.",
          erklaerung: "Beide Teams klettern gleichzeitig, jedes an seiner Burg. Oben werfen ein Gegner und die Schiris. Gewertet werden nur die Höhenmeter am Ende; gleiche Summe = Unentschieden." };
  }
  if (disciplineId === "showcase" && formatVariante === "doppel") {
    // Doppelbuehne (S2): ernstes Etikett, kurzer Satz im Band, die Erklaerung nur als Hover (Spielvokabular wie lib/resolve/showcase-regel.ts)
    const solo = modus === "solo";
    return {
      art: "summe",
      zeichen: "2×",
      marke: "Doppelbühne · Publikum-Gunst",
      satz: "Je Runde ein Act pro Team gleichzeitig · das Ensemble verstärkt",
      erklaerung:
        "Je Runde steht von jedem Team ein Act gleichzeitig auf der Bühne (Heim links, Gast rechts). Das Publikum vergibt Gunst nach der Leistung der Acts; das Ensemble der übrigen Teammitglieder verstärkt seinen Act um höchstens 8 %, die Helfer warten bereit. " +
        (solo
          ? "Gewertet werden Solo-Duelle: je Runde gewinnt das Team mit der höheren Gunst, ein Gleichstand zählt ½. Der Spielstand oben sind die gewonnenen Runden."
          : "Gewertet wird der Team-Score: die Gunst aller Runden zählt zusammen. Der Spielstand oben ist die Gunst-Summe, gleiche Summe = Unentschieden."),
    };
  }
  if (disciplineId === "gewichtheben" && formatVariante === "seil") {
    return { art: "summe", zeichen: "Σ", marke: "Gewonnene Züge",
      satz: "Tauziehen: erst ziehen alle, dann ein Einzelduell, dann die Entscheidung. Wer die meisten Züge holt, gewinnt." };
  }
  if (disciplineId === "gewichtheben" && formatVariante === "schicht") {
    return modus === "team"
      ? { art: "summe", zeichen: "Σ", marke: "Team-Score",
          satz: "Die Schicht: alle gleichzeitig an drei Stationen, 150 Sekunden. Es zählt das Silo-kg des Teams, also die tatsächlich transportierten Kilogramm. Gleiche Summe = Unentschieden." }
      : { art: "duell", zeichen: "1v1", marke: "Solo-Duelle",
          satz: "Die Schicht: Slot gegen Slot nach dem eigenen Beitrag zum Silo-kg (ganze kg, wie im Boxscore). Gleich viele kg = Remis, ein Duell zählt dann ½." };
  }
  if (disciplineId === "football" && formatVariante === "goalline") {
    return modus === "solo"
      ? { art: "duell", zeichen: "1v1", marke: "Solo-Duelle",
          satz: "Goal-Line-Stand: Slot gegen Slot nach dem Impact über das ganze Spiel (Blocks, Schub, letzter Yard). Gleicher Impact = Unentschieden." }
      : { art: "summe", zeichen: "Σ", marke: "Team-Score",
          satz: "Goal-Line-Stand: alle Touchdowns zählen zusammen, vier Versuche je Serie von der 1- bis 5-Yard-Linie. Gleich viele Touchdowns = Unentschieden." };
  }
  if (disciplineId === "hockey" && hockeyModus === "shootout") {
    return modus === "solo"
      ? { art: "duell", zeichen: "1v1", marke: "Solo-Duelle",
          satz: "Shootout: Schütze gegen Schütze nach Toren im eigenen Fenster, Torwart gegen Torwart nach Gegentoren. Gleich viele gewonnene Duelle = Unentschieden." }
      : { art: "summe", zeichen: "Σ", marke: "Team-Score",
          satz: "Shootout: alle Tore zählen zusammen, jeder Puck ist ein Tor wert. Gleiche Summe = Unentschieden." };
  }
  if (istPod) {
    return { art: "pod", zeichen: "4", marke: "Vierergruppe", satz: "Vier Teams im selben Wettkampf. Gewertet wird die Platzierung in der Gruppe." };
  }
  const m = modus ?? WERTUNGS_MODUS_TABELLE[disciplineId]?.heute ?? null;
  const anzeige = wertungsModusAnzeige(disciplineId, m, playerCount, tdmSerie);
  if (!anzeige) return { art: "summe", zeichen: "Σ", marke: "Team-Score", satz: "Es zählt die Summe des Teams." };
  return {
    art: anzeige.modus === "solo" ? "duell" : "summe",
    zeichen: anzeige.modus === "solo" ? "1v1" : "Σ",
    marke: anzeige.marke,
    satz: `${anzeige.erklaerung} ${anzeige.remis}`,
  };
}

/**
 * WANN DIE ANDEREN SPIELE DES SPIELTAGS IHR ERGEBNIS ZEIGEN (Empfehlung zu Chris' Frage 3): jedes andere Spiel steht als
 * „läuft“ und zeigt sein gebuchtes Ergebnis erst, wenn das eigene Spiel einen festen Punkt zwischen 55 % und 95 % erreicht
 * hat (je Paarung fest aus ihren Team-Ids). So bewegt sich die Live-Tabelle im Spiel, ohne dass ein erfundener Zwischenstand
 * entsteht; das eigene Ergebnis kommt nie aus der Vorschau.
 */
export function andereSpieleFertigBei(heimTeamId: string, gastTeamId: string): number {
  let h = 2166136261;
  for (const c of `${heimTeamId}|${gastTeamId}`) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return 0.55 + 0.4 * ((h % 1000) / 1000);
}

/** Team-Punkte aus einem Stand (2/1/0, Chris 30.08.; `sieg` = 3 in Disziplinen mit 5 oder 6 Slots, 13.12.). */
export function teamPunkteAusStand(a: number, b: number, sieg = 2): [number, number] {
  return a > b ? [sieg, 0] : a < b ? [0, sieg] : [1, 1];
}

/**
 * Liegt Seite `seite` in diesem Duell vorn (gewonnen oder laufend in Führung)? Für die Zustandsmarke: wer sein Duell gewinnt,
 * „läuft“ nicht „nicht“ – höchstens „unter Wert“ (Abgleich 29.11.: Crumbsage 8:2 als „läuft nicht“).
 */
export function duellVorn(d: Pick<HudMotorDuell, "status" | "stand" | "punkte" | "weniger">, seite: 0 | 1): boolean {
  if (d.status === "fertig" && d.punkte != null) return seite === 0 ? d.punkte > 0.5 : d.punkte < 0.5;
  // Hockey-Shootout: Torwart gegen Torwart -- weniger Gegentore liegt vorn.
  if (d.stand && d.weniger) return seite === 0 ? d.stand[0] < d.stand[1] : d.stand[1] < d.stand[0];
  if (d.stand) return seite === 0 ? d.stand[0] > d.stand[1] : d.stand[1] > d.stand[0];
  if (d.punkte != null) return seite === 0 ? d.punkte > 0.5 : d.punkte < 0.5;
  return false;
}

/**
 * IMPACT-RATING UNTEN (07.12., Chris: Steuerung nach oben, unten das kompakte Impact-Rating beider Teams): die beiden Gruppen der
 * Leiste. Links das EIGENE Team (aktives Team des Betrachters, `ownTeamId` aus `activeManagerTeamId`, nie ein fest gedachtes Team),
 * rechts der Gegner; ist das eigene Team nicht an diesem Spiel beteiligt (Zuschauer, Delegation), bleibt es bei Heim links, Gast rechts.
 * Je Gruppe alle Spieler im Einsatz nach Impact absteigend (Rang 1 ist der beste, bei Gleichstand die Reihenfolge des Motors).
 * Reine Anordnung: die Zahlen sind die der Spielerkarten und des Leistungsblatts, hier wird nichts gerechnet.
 */
export function impactRatingGruppen<T extends { seite: 0 | 1; impact: number }>(
  spieler: readonly T[],
  teams: { ownTeamId: string | null; heimTeamId: string; gastTeamId: string },
): Array<{ seite: 0 | 1; eigen: boolean; spieler: T[] }> {
  const eigeneSeite: 0 | 1 = teams.ownTeamId && teams.ownTeamId === teams.gastTeamId && teams.ownTeamId !== teams.heimTeamId ? 1 : 0;
  return ([eigeneSeite, (1 - eigeneSeite) as 0 | 1] as const).map((seite) => ({
    seite,
    eigen: !!teams.ownTeamId && (seite === 0 ? teams.heimTeamId : teams.gastTeamId) === teams.ownTeamId,
    spieler: spieler
      .map((x, i) => ({ x, i }))
      .filter(({ x }) => x.seite === seite)
      .sort((a, b) => b.x.impact - a.x.impact || a.i - b.i)
      .map(({ x }) => x),
  }));
}

/**
 * Ergebnis eines Duells als Text („3:0“, „2,5:0,5“). Ohne eigenen Zahlenstand (Einzelpartie) zaehlt das Urteil des fertigen
 * Duells („1:0“, „0:1“, „½:½“); `null`, solange es nichts zu zeigen gibt (dann steht ein Strich).
 */
export function duellStandText(d: Pick<HudMotorDuell, "status" | "stand" | "punkte">, trenner = ":"): string | null {
  const z = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ","));
  if (d.stand) return `${z(d.stand[0])}${trenner}${z(d.stand[1])}`;
  if (d.status !== "fertig" || d.punkte == null) return null;
  return d.punkte > 0.5 ? `1${trenner}0` : d.punkte < 0.5 ? `0${trenner}1` : `½${trenner}½`;
}

/* ====================================================================================================================
 * ZEITFAHREN, EINE RANGLISTE (29.12.): die Reihenfolge und die EINE Zahl je Fahrer. Ersetzt Spielerkarten, Rangband und
 * Gruppenleiste. Reine Anzeige, nichts wird geschätzt, was die Engine nicht liefert: ohne gemessene Zeit zählt die Lage auf der
 * Strecke, ein Abstand steht nur, wo es ihn gibt (Gruppenlücken der Feld-Etappe), sonst ein Strich.
 * ==================================================================================================================== */

/** „Etappe“: Zeit der laufenden Etappe. „Gesamt“: Gesamtzeit bzw. Punkte der Rundfahrt. */
export type ZfRangAnsicht = "etappe" | "gesamt";
export type ZfRangWert = { art: "fuehrt" | "zeit" | "abstand" | "punkte" | "start" | "strich"; text: string; hochrechnung: boolean };
export type ZfRangZustand = "raus" | "verletzt" | "am Ende";
export type ZfRangZeile = {
  key: string;
  eintrag: HudZfEintrag;
  platz: number | null;
  wert: ZfRangWert;
  zustand: ZfRangZustand | null;
  /** Kraftvorrat in Prozent; nur die Feld-Etappe liefert ihn, sonst null. */
  kraft: number | null;
};

/** Ab diesem Kraftvorrat (Prozent) heißt es „am Ende“: nur wer wirklich leer ist, sonst stünde es im Schlussteil bei fast allen. */
export const ZF_KRAFT_AM_ENDE = 6;

export function zfZeit(sek: number): string {
  const zehntel = Math.round(sek * 10) / 10;
  const m = Math.floor(zehntel / 60);
  const r = zehntel - m * 60;
  return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1).replace(".", ",")}`;
}

/** Den Umschalter „Etappe / Gesamt“ braucht es erst, wenn beides etwas anderes sagt: Solo-Wertung oder ab Etappe 2. */
export function zfUmschalterNoetig(rf: HudZfRundfahrt | null | undefined): boolean {
  return !!rf && (rf.modus === "solo" || !!rf.etappenpunkte || rf.etappe >= 2);
}

export function zfMitglied(zf: HudZfStand, id: number): { gruppe: HudZfGruppe; mitglied: HudZfGruppe["mitglieder"][number] } | null {
  for (const gruppe of zf.feld ?? []) {
    const mitglied = gruppe.mitglieder.find((m) => m.id === id);
    if (mitglied) return { gruppe, mitglied };
  }
  return null;
}

/** Abstand zur Spitze auf der Straße aus den Gruppenlücken (`ab` je Gruppe zur Gruppe davor); null ohne Gruppen. */
function zfStrassenAbstand(zf: HudZfStand, id: number): number | null {
  let summe = 0;
  for (const gruppe of zf.feld ?? []) {
    summe += gruppe.ab;
    if (gruppe.mitglieder.some((m) => m.id === id)) return summe;
  }
  return null;
}

export function zfRangliste(zf: HudZfStand, optionen: { ansicht: ZfRangAnsicht; verletzt?: ReadonlySet<string> }): ZfRangZeile[] {
  const rf = zf.rundfahrt ?? null;
  const gesamt = optionen.ansicht === "gesamt" || !rf;
  const idx = rf ? rf.etappe - 1 : 0;
  const folge = new Map(zf.reihe.map((r, i) => [r, i] as const));
  const imRennen = zf.reihe.filter((r) => r.art !== "raus");
  const solo = gesamt && (rf?.modus === "solo" || !!rf?.etappenpunkte) && !rf.offen;

  // Zeit, nach der geordnet wird (null = noch keine)
  const zeiten = new Map<HudZfEintrag, number | null>(imRennen.map((r) => [r, gesamt ? r.zeit : (r.etappen?.[idx] ?? (idx === 0 ? r.zeit : null))] as const));
  let ausVorEtappen = false;
  if (gesamt && rf && idx > 0 && !solo && imRennen.every((r) => zeiten.get(r) == null)) {
    // Vor dem ersten Messpunkt der neuen Etappe steht die Gesamtwertung der gelaufenen Etappen (echte Zeiten)
    for (const r of imRennen) {
      const vor = (r.etappen ?? []).slice(0, idx);
      if (vor.length === idx && vor.every((v): v is number => v != null)) {
        zeiten.set(r, vor.reduce((a, b) => a + b, 0));
        ausVorEtappen = true;
      }
    }
  }

  const lage = (a: HudZfEintrag, b: HudZfEintrag) =>
    Number(a.art === "wartet") - Number(b.art === "wartet") || (a.art === "wartet" ? (a.startIn ?? 0) - (b.startIn ?? 0) : b.pos - a.pos) || folge.get(a)! - folge.get(b)!;
  const mit = solo
    ? imRennen.filter((r) => r.rfPunkte != null).sort((a, b) => b.rfPunkte! - a.rfPunkte! || folge.get(a)! - folge.get(b)!)
    : imRennen.filter((r) => zeiten.get(r) != null).sort((a, b) => zeiten.get(a)! - zeiten.get(b)! || folge.get(a)! - folge.get(b)!);
  const mitSatz = new Set(mit);
  const ohne = imRennen.filter((r) => !mitSatz.has(r)).sort(lage);
  const strasse = mit.length === 0 && !!zf.feld?.length;
  const erster = mit[0] ?? null;

  const wertVon = (r: HudZfEintrag, i: number): ZfRangWert => {
    const strich: ZfRangWert = { art: "strich", text: "–", hochrechnung: false };
    if (solo) {
      if (r.rfPunkte == null || !erster) return strich;
      const zurueck = erster.rfPunkte! - r.rfPunkte;
      return r === erster ? { art: "fuehrt", text: "führt", hochrechnung: false } : { art: "punkte", text: zurueck === 0 ? "0 P" : `−${Math.round(zurueck)} P`, hochrechnung: r.art !== "ziel" };
    }
    const t = zeiten.get(r);
    if (t != null && erster) {
      const hoch = !ausVorEtappen && (r.art === "faehrt" || erster.art === "faehrt");
      if (r !== erster) return { art: "abstand", text: `+${de1(Math.max(0, t - zeiten.get(erster)!))} s`, hochrechnung: hoch };
      return r.art === "ziel" && !ausVorEtappen ? { art: "zeit", text: zfZeit(t), hochrechnung: false } : { art: "fuehrt", text: "führt", hochrechnung: hoch };
    }
    if (r.art === "wartet") return { art: "start", text: `Start ${zfZeit(r.startIn ?? 0)}`, hochrechnung: false };
    if (strasse) {
      const ab = zfStrassenAbstand(zf, r.id);
      if (ab == null) return strich;
      return i === 0 ? { art: "fuehrt", text: "führt", hochrechnung: false } : { art: "abstand", text: ab < 0.05 ? "gleichauf" : `+${de1(ab)} s`, hochrechnung: false };
    }
    return strich;
  };

  const zeile = (r: HudZfEintrag, platz: number | null, i: number): ZfRangZeile => {
    const kraft = zfMitglied(zf, r.id)?.mitglied.kraft ?? null;
    const key = `${r.seite}|${r.n}`;
    const zustand: ZfRangZustand | null =
      r.art === "raus" ? "raus" : optionen.verletzt?.has(key) ? "verletzt" : r.art === "faehrt" && kraft != null && kraft <= ZF_KRAFT_AM_ENDE ? "am Ende" : null;
    return { key, eintrag: r, platz, wert: r.art === "raus" ? { art: "strich", text: "–", hochrechnung: false } : wertVon(r, i), zustand, kraft };
  };

  return [
    ...mit.map((r, i) => zeile(r, i + 1, i)),
    ...ohne.map((r, i) => zeile(r, strasse && r.art !== "wartet" ? i + 1 : null, i)),
    ...zf.reihe.filter((r) => r.art === "raus").map((r) => zeile(r, null, -1)),
  ];
}

/** Ein Rennmoment der Engine als EIN kurzer Satz (statt Kopf plus Zahlenblock). */
export function zfMeldungsSatz(e: HudZfEinblender): string {
  const zeile = (beginn: string) => e.zeilen.find(([l]) => l.startsWith(beginn));
  if (e.art === "best") {
    const zeit = zeile("Zeit")?.[1];
    return `Bestzeit: ${e.n}${zeit ? `, ${zeit}` : ""}`;
  }
  if (e.art === "zz" && e.kopf.startsWith("Messpunkt")) {
    const platz = zeile("Platz")?.[1]?.replace(/\.$/, "");
    return platz === "1" ? `${e.n} am ${e.kopf} vorn` : platz ? `${e.n} am ${e.kopf} auf Platz ${platz}` : `${e.n} am ${e.kopf}`;
  }
  if (e.art === "knapp") {
    const ab = zeile("Abstand auf ");
    return ab ? `${e.n} nur ${ab[1].replace(/^[+−]/, "")} hinter ${ab[0].slice("Abstand auf ".length)}` : `Knapp: ${e.n}`;
  }
  if (e.art === "letzter" && e.zeilen[0]) return `${e.zeilen[0][0]} ${e.zeilen[0][1]}`;
  if (e.art === "angriff") {
    const wort: Record<string, string> = { Angriff: "greift an", Mitgegangen: "bleibt dran", Nachjagen: "jagt nach", "Ablösung": "geht aus dem Wind", Schlusssprint: "zieht an" };
    if (wort[e.kopf]) return `${e.n} ${wort[e.kopf]}`;
  }
  if (e.art === "schiri") return `${e.kopf} für ${e.n}`;
  return e.titel;
}

/** Stand hinter „X gewinnt“: die Zahl des Siegers steht zuerst. `seiten` ist Heim, Gast. */
export function siegerStandZahlen(seiten: readonly [number, number] | readonly number[], fmt: (v: number) => string): string {
  const a = seiten[0]!;
  const b = seiten[1]!;
  return `${fmt(Math.max(a, b))} : ${fmt(Math.min(a, b))}`;
}
