/**
 * STELLSCHRAUBEN-REGISTER (Chris 20.12.): eine Liste der Master-Schrauben grosser Systeme, damit beim Rebalancen sofort klar ist,
 * WO jede Schraube greift, WAS sie mitbewegt und WIE man die Wirkung misst. Konzept: `docs/regeln/stellschrauben.md`.
 *
 * Stand S1: nur Ordnung. Das Register aendert kein Spielverhalten; die Tags `@stellschraube <id>` stehen als Kommentar an der Stelle,
 * an der die Schraube spaeter (S2) als Multiplikator mit Neutralwert 1,0 angeschlossen wird. Waechter: `tests/stellschrauben-register.test.ts`.
 * Aufgelistet wird mit `npx tsx scripts/stellschrauben-liste.ts` (`--schreiben` erneuert die Tabelle in der Fachdatei).
 */

export type StellschraubenSystem = "Wirtschaft" | "Gehalt" | "Marketing" | "Fans" | "Arena" | "Transfer" | "Entwicklung" | "Welt";

/** `angeschlossen` = genau eine Austrittsstelle mit Tag im Code; `geplant` = noch keine einzelne Stelle (Hinweis steht im Eintrag), kein Tag erlaubt. */
export type StellschraubenStatus = "angeschlossen" | "geplant";

export type Stellschraube = {
  /** `system.name`, klein, ohne Umlaute; derselbe Wert steht im Tag. */
  id: string;
  system: StellschraubenSystem;
  /** Deutscher Name fuer Chris. */
  name: string;
  /** Ein Satz: was ein Wert ueber 1,0 bedeutet (Neutralwert ist immer 1,0). */
  richtung: string;
  /** Datei und Funktion, an der die Schraube wirkt (bei `angeschlossen` traegt genau diese Datei den Tag). */
  austritt: { datei: string; stelle: string };
  /** Was sich automatisch mitbewegt; wer dreht, muss das wissen. */
  koppelt: string;
  /** Wann man an der Schraube dreht. */
  symptom: string;
  /** Befehl, der die Wirkung prueft. */
  messung: string;
  status: StellschraubenStatus;
};

const BENCHMARK = "npx tsx scripts/wirtschafts-benchmark/lauf.ts";

export const STELLSCHRAUBEN: readonly Stellschraube[] = [
  {
    id: "wirtschaft.konjunktur",
    system: "Wirtschaft",
    name: "Konjunktur (Weltwirtschafts- und Salary-Faktor)",
    richtung: "Ueber 1,0 = staerkere Ausschlaege des Saisonfaktors (heute Wuerfel 0,82 bis 1,24), unter 1,0 = ruhigere Konjunktur.",
    austritt: { datei: "lib/resolve/sponsor-regel.ts", stelle: "einnahmenFaktorFuer" },
    koppelt: "Sponsor (Elastizitaet 1), Marketing (0,8), Tickets (0,6); Medaillen und Ziele bleiben konstant; der Sponsor-Topf folgt den Gehaeltern.",
    symptom: "Liga insgesamt zu reich oder zu arm, Kassen schaukeln zu stark von Saison zu Saison.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "marketing.ertrag",
    system: "Marketing",
    name: "Marketing-Ertrag",
    richtung: "Ueber 1,0 = mehr Marketing-Geld an der Kasse (Teammarke und Team-Anteile), Werbegeld und Moral bleiben.",
    austritt: { datei: "lib/marketing/marketing-team.ts", stelle: "ansKasse" },
    koppelt: "Der Sponsor-Topf ist Kosten minus Einnahmen: mehr Marketing senkt den Sponsor, das Liga-Vermoegen bleibt nahezu gleich.",
    symptom: "Marketing traegt zu wenig oder zu viel zum Teameinkommen bei, Schere reich/arm.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "fans.wachstum",
    system: "Fans",
    name: "Fan-Wachstum",
    richtung: "Ueber 1,0 = Fanzuwachs und -verlust je Spieltag und Saisonende groesser.",
    austritt: { datei: "lib/arena/fan-modell.ts", stelle: "wendeFanGruendeAn" },
    koppelt: "Fanbasis -> Ticket- und Dauerkartengeld, Stimmung, Marketing-Reichweite.",
    symptom: "Fanbasen bewegen sich zu traege oder zu wild, Spitze und Unterbau laufen auseinander.",
    messung: "npx vitest run tests/fan-modell*.test.ts --pool=forks --maxWorkers=2",
    status: "angeschlossen",
  },
  {
    id: "arena.ertrag",
    system: "Arena",
    name: "Arena-Ertrag (Tickets, Dauerkarten)",
    richtung: "Ueber 1,0 = mehr Ticket- und Dauerkartengeld.",
    austritt: { datei: "lib/arena/arena-stand.ts", stelle: "mehrere Aufrufe von einnahmenFaktorFuer(…, \"arena\") (arena-stand, arena-guv); fuer S2 erst auf eine Stelle zusammenziehen" },
    koppelt: "Sponsor sinkt automatisch (Topf), Fanbasis steuert die Nachfrage.",
    symptom: "Stadion zu lukrativ oder Ausbau lohnt sich nie.",
    messung: BENCHMARK,
    status: "geplant",
  },
  {
    id: "gehalt.index",
    system: "Gehalt",
    name: "Welt-Lohnindex",
    richtung: "Ueber 1,0 = alle Gehaelter teurer (Gehalt = Forderung x Index fuer alle Klubs der Welt).",
    austritt: { datei: "lib/resolve/gehalts-modell.ts", stelle: "noch offen: Rechenstelle der Forderung (Wirtschaftssystem-Scheibe, docs/regeln/wirtschaftssystem-welt.md)" },
    koppelt: "Sponsor-Topf (= Gehaelter), Ruecklage, Kadergroesse, Kaufkraft.",
    symptom: "Gehaltsbudget-Anteil der Teams ausserhalb 72 bis 84 %.",
    messung: BENCHMARK,
    status: "geplant",
  },
  {
    id: "transfer.preise",
    system: "Transfer",
    name: "Abloese-Preise",
    richtung: "Ueber 1,0 = alle Abloesen teurer (Richtpreis und Gebote).",
    austritt: { datei: "lib/market/abloese-modell.ts", stelle: "abloeseFuerMitStufe" },
    koppelt: "Handgeld, Raten, Kaeufer-Gebot (KB1a), Auslandspreise, Kassen der Verkaeufer.",
    symptom: "Abloese durch Marktwert geteilt zu hoch oder zu niedrig, zu wenig oder zu viele Wechsel.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "transfer.handgeld",
    system: "Transfer",
    name: "Handgeld",
    richtung: "Ueber 1,0 = Handgeld-Staffel hoeher.",
    austritt: { datei: "lib/contracts/handgeld.ts", stelle: "berechneHandgeld" },
    koppelt: "Kassen von Kaeufern, Bietgefechte, Verlaengerungsquote.",
    symptom: "Teams koennen sich keine Neuen leisten oder verschleudern die Kasse.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "entwicklung.tempo",
    system: "Entwicklung",
    name: "Entwicklungs-Tempo",
    richtung: "Ueber 1,0 = Spieler entwickeln sich je Saison schneller (Liga-Thermostat und Korridor ziehen mit).",
    austritt: { datei: "lib/training/entwicklung-neu.ts", stelle: "entwicklungsParameterFuer" },
    koppelt: "Marktwert, Gehaltsforderung, Alter und Abbau; Korridor Liga-Schnitt -1 bis +1.",
    symptom: "Liga-Schnitt der Netto-Entwicklung ausserhalb des Korridors, Spitze zu schwach oder zu stark.",
    messung: "npx tsx scripts/prognose-entwicklung.ts",
    status: "angeschlossen",
  },
  {
    id: "welt.geldkraft",
    system: "Welt",
    name: "Geldkraft der Kontinente",
    richtung: "Ueber 1,0 = Kaufkraft und Einnahmen eines Kontinents hoeher (je Kontinent ein Wert).",
    austritt: { datei: "lib/schatten/schatten-parameter.ts", stelle: "GELDKRAFT" },
    koppelt: "Einnahmen und Gehaltsrahmen der Auslandsklubs, Auslandsangebote, Preise.",
    symptom: "Auslandsklubs horten Kasse oder bluten aus, Schere AUR/VES zu gross oder zu klein.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "wirtschaft.geldschere",
    system: "Wirtschaft",
    name: "Schere Liga 1 zu Liga 2 auf alle Einnahmen (Geldregel)",
    richtung: "Ueber 1,75 = Liga 1 bekommt je Klub mehr vom selben Gesamtgeld (heute 1,75 : 1), die Summe beider Ligen bleibt.",
    austritt: { datei: "lib/sponsors/geld-rest-modell.ts", stelle: "GELD_REST.schere" },
    koppelt: "TV-Geld und fester Sponsor beider Ligen, Vorstandsbudget.",
    symptom: "Eine Liga hat dauerhaft zu viel oder zu wenig Geld fuer ihre Gehaelter.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "wirtschaft.bonusquote",
    system: "Wirtschaft",
    name: "Erwartete Quote der Sponsorboni (Geldregel)",
    richtung: "Ueber den gemessenen 63 %/50 % = mehr Boni werden vorab abgezogen, der Rest (TV, Sponsor) sinkt.",
    austritt: { datei: "lib/sponsors/geld-rest-modell.ts", stelle: "GELD_REST.bonusQuote" },
    koppelt: "Rest ueber TV und Sponsor; der Sponsoren-Umbau stellt beide Ligen auf 60 %.",
    symptom: "Die Kassen wachsen oder schrumpfen am Saisonende staerker als erwartet, weil Boni anders ausfallen.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "wirtschaft.vorstandpraemie",
    system: "Wirtschaft",
    name: "Erwartete Vorstandspraemien je Klub (Geldregel)",
    richtung: "Hoeher = mehr wird vorab abgezogen, TV und fester Sponsor sinken.",
    austritt: { datei: "lib/sponsors/geld-rest-modell.ts", stelle: "GELD_REST.vorstandPraemieJeTeam" },
    koppelt: "Rest ueber TV und Sponsor, Vorstandsbudget; die Praemien selbst bleiben unveraendert.",
    symptom: "Die Kassen wachsen am Saisonende staerker oder schwaecher als der Faktor vorgibt.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "wirtschaft.lohnwachstum",
    system: "Wirtschaft",
    name: "Lohnwachstum neuer Vertraege je Saison (Geldregel)",
    richtung: "Ueber 1,5 % = neue Vertraege werden schneller teurer, TV und Sponsor ziehen mit; 0 = keine Gehaltsinflation.",
    austritt: { datei: "lib/sponsors/geld-rest-modell.ts", stelle: "GELD_REST.lohnWachstumJeSaison" },
    koppelt: "Gehaltsforderungen (auch Ausland), Grundlinie, TV und Sponsor, Vorstandsbudget.",
    symptom: "Die Wirtschaft stagniert oder sinkt trotz neutralem Faktor bzw. waechst zu schnell.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "wirtschaft.grundlinie",
    system: "Wirtschaft",
    name: "Grundlinie der Geldregel (Anteil an den Kosten)",
    richtung: "Ueber 0,25 = TV und Sponsor haengen staerker an den Kosten der ersten Regel-Saison (mit Wachstum), sinkende Gehaelter druecken die Einnahmen weniger.",
    austritt: { datei: "lib/sponsors/geld-rest-modell.ts", stelle: "GELD_REST.grundlinieAnteil" },
    koppelt: "Rest ueber TV und Sponsor, Kassensumme.",
    symptom: "Einnahmen sinken Saison fuer Saison mit (Spirale) oder die Kassen wachsen bei neutralem Faktor stark.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "sponsor.sternfaktor",
    system: "Wirtschaft",
    name: "Sternfaktoren des Sponsorwerts (Vertragsformen)",
    richtung: "Weiter gespreizt = mehr Abstand zwischen den Angeboten, aber auch zwischen starken und schwachen Klubs einer Liga.",
    austritt: { datei: "lib/sponsors/sponsor-vertragsform-modell.ts", stelle: "SPONSOR_VERTRAGSFORM.sternfaktor" },
    koppelt: "Sponsorwert je Angebot, Abstand in der Liga, TV-Geld als Ausgleich.",
    symptom: "Die Angebote sehen alle gleich aus, oder ein Klub zieht finanziell davon.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "sponsor.markenmittel",
    system: "Wirtschaft",
    name: "Markenanteil zum Liga-Schnitt (Vertragsformen)",
    richtung: "Hoeher = kleinerer Abstand zwischen starken und schwachen Klubs einer Liga, die Marke zaehlt weniger.",
    austritt: { datei: "lib/sponsors/sponsor-vertragsform-modell.ts", stelle: "SPONSOR_VERTRAGSFORM.markenMittel" },
    koppelt: "Sponsorwert je Klub; die Summe der Liga und die Sternfaktoren bleiben.",
    symptom: "Ein Klub zieht finanziell davon, oder die Marke eines Klubs ist am Geld nicht mehr zu spueren.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "sponsor.planquote",
    system: "Wirtschaft",
    name: "Planquote der Sponsorboni (Vertragsformen)",
    richtung: "Hoeher = kleinerer Hoechstbonus bei gleicher Erwartung.",
    austritt: { datei: "lib/sponsors/sponsor-vertragsform-modell.ts", stelle: "SPONSOR_VERTRAGSFORM.planQuote" },
    koppelt: "Bonus bis zu je Form, Plan-Boni der Geldregel.",
    symptom: "Die erreichten Boni liegen dauerhaft weit ueber oder unter der Planung.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "sponsor.kiwahl",
    system: "Wirtschaft",
    name: "Wie stark die KI den Bonus gewichtet",
    richtung: "Hoeher = die KI nimmt oefter Risiko (meiste Sterne), niedriger = oefter Sicher.",
    austritt: { datei: "lib/sponsors/sponsor-vertragsform-modell.ts", stelle: "SPONSOR_VERTRAGSFORM.ki" },
    koppelt: "Verteilung der KI auf Sicher, Ausgewogen, Risiko; Geld der Liga.",
    symptom: "Fast alle KI-Klubs waehlen dieselbe Form.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "wirtschaft.gehaltsbremse",
    system: "Wirtschaft",
    name: "Gehaltsbremse der Geldregel (heute aus)",
    richtung: "Ueber 0 = eine Gehaltserhoehung zaehlt nur teilweise in die Kosten, TV und Sponsor steigen weniger mit.",
    austritt: { datei: "lib/sponsors/geld-rest-modell.ts", stelle: "GELD_REST.gehaltsBremse" },
    koppelt: "Rest ueber TV und Sponsor, Gehaltsspirale.",
    symptom: "Gehaelter steigen Saison fuer Saison, weil jede Erhoehung sofort mehr TV-Geld bringt.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "welt.ligaschere",
    system: "Welt",
    name: "Schere Liga 1 zu Liga 2 je Land",
    richtung: "Naeher an 1 = Liga 2 bekommt mehr vom selben Topf (0,5 = 2:1, 0,625 = 2:1,25, 0,75 = 2:1,5); die Summe je Land bleibt.",
    austritt: { datei: "lib/resolve/geld-verteilung.ts", stelle: "GELD_VERTEILUNG.liga2Anteil" },
    koppelt: "Gehaltsrahmen beider Ligen (Ausland), Staerke der Liga 1 der schwachen Laender gegen unsere Liga.",
    symptom: "Liga 2 kommt mit den Gehaeltern nicht hin, waehrend Liga 1 Geld hortet.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "bau.puffer",
    system: "Wirtschaft",
    name: "Geldpuffer der KI vor dem Bauen",
    richtung: "Hoeher = KI-Klubs bauen erst mit mehr Geld auf dem Konto, kleine Klubs seltener.",
    austritt: { datei: "lib/resolve/geld-verteilung.ts", stelle: "GELD_VERTEILUNG.bau.pufferMin" },
    koppelt: "Gebaeude-Ausgaben, Unterhalt, Kassen der kleinen Klubs.",
    symptom: "Kleine Klubs bauen sich leer oder niemand baut mehr.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
  {
    id: "bau.ausland",
    system: "Wirtschaft",
    name: "Ausbau der Auslandsklubs: Anteil des Baugelds je Saison",
    richtung: "Hoeher = reiche Auslandsklubs bauen schneller und horten weniger.",
    austritt: { datei: "lib/resolve/geld-verteilung.ts", stelle: "GELD_VERTEILUNG.ausland.jahresAnteil" },
    koppelt: "Kassen im Ausland, Unterhalt, Transferbudget der Auslandsklubs.",
    symptom: "Auslandsklubs horten weiter oder haben kein Geld mehr fuer Spieler.",
    messung: BENCHMARK,
    status: "angeschlossen",
  },
];

export function stellschraubeAusId(id: string): Stellschraube | undefined {
  return STELLSCHRAUBEN.find((s) => s.id === id);
}
