/**
 * TUTORIAL: DIE TOUREN ALS DATEN (Konzept `docs/design/tutorial-konzept-07-12.md`, Abschnitt 2). Kein Text steht in den Seiten selbst.
 *
 * Jeder Schritt zeigt auf einen Anker (`data-tutorial="<seite>.<name>"` am Element der Seite). Der Wächter `tests/tutorial-anker.test.ts`
 * prüft, dass jeder Anker hier im Quelltext der Seiten vorkommt: wer beim Umbau einen Anker löscht, bekommt einen roten Test statt einer
 * stillen, kaputten Tour. Vorhandene `data-testid` bleiben für Tests; das Tutorial liest sie nicht.
 *
 * Art: pflicht = goldener Rahmen (ohne diesen Klick geht die Saison nicht weiter), kann = gestrichelt (freiwillig), info = nur lesen.
 * `bereich` ist der Delegations-Bereich (`DELEGATION_BEREICHE`): ist er für das aktive Team an die KI abgegeben, lässt die Tour den Schritt aus.
 * `pflichtId` sagt, woran der Spielstand erkennt, dass die Aufgabe erledigt ist (`tutorial-logik.ts`, `PflichtId`).
 * Ton (Chris, Empfehlung 6): neutrale Du-Form, kurze Sätze, keine Fachwörter ohne Erklärung, der Vorstand spricht nicht als Figur.
 */
import type { DelegationBereich } from "@/lib/data/olyDataTypes";

export type TutorialArt = "pflicht" | "kann" | "info";

/** Die Seiten, auf denen eine Tour laufen kann. `draft-hinweis` ist der Dialog „Selbst picken oder picken lassen“ vor dem Draft. */
export type TutorialSeite =
  | "start"
  | "office"
  | "budget"
  | "draft-hinweis"
  | "draft"
  | "markt"
  | "gebaeude"
  | "training"
  | "einsatz"
  | "arena"
  | "nach"
  | "saison"
  | "sponsor";

export type PflichtId =
  | "budget-unterschrieben"
  | "draft-pick"
  | "einsatz-gesetzt"
  | "einsatz-bestaetigt"
  | "arena-gespielt"
  | "sponsor-gewaehlt";

export type TutorialSchritt = {
  id: string;
  kapitel: number;
  /** Auf welchen Seiten der Schritt gezeigt wird; `null` = auf jeder Seite. */
  seiten: readonly TutorialSeite[] | null;
  anker: string;
  art: TutorialArt;
  titel: string;
  was: string;
  tun: string;
  wirkt: string;
  bereich?: DelegationBereich;
  /** Pflicht-Schritt ist erledigt, wenn der Spielstand es sagt (nicht erst, wenn geklickt wurde). */
  pflichtId?: PflichtId;
  /** Ist das Ziel nicht da, klickt die Tour zuerst diesen Anker (zum Beispiel den Reiter eines mehrstufigen Fensters). */
  oeffneVorher?: string;
  lage?: "oben" | "unten" | "links" | "rechts";
};

export const TUTORIAL_KAPITEL: ReadonlyArray<{ nr: number; titel: string }> = [
  { nr: 1, titel: "Office" },
  { nr: 2, titel: "Budget-Gespräch" },
  { nr: 3, titel: "Draft" },
  { nr: 4, titel: "Transfermarkt" },
  { nr: 5, titel: "Gebäude" },
  { nr: 6, titel: "Training" },
  { nr: 7, titel: "Taktik und Formkarten" },
  { nr: 8, titel: "Arena" },
  { nr: 9, titel: "Ergebnis und Tabelle" },
  { nr: 10, titel: "Sponsoren und Ziele" },
];

export const TUTORIAL_KAPITEL_UNTERTITEL: Record<number, string> = {
  1: "Der rote Faden",
};

export const HILFE_SCHRITT_ID = "hilfe";

export const ERSTE_SAISON_TOUR: readonly TutorialSchritt[] = [
  // ---------------------------------------------------------------- Kapitel 1 · Office
  {
    id: "taktgeber", kapitel: 1, seiten: ["start", "office"], anker: "taktgeber.knopf", art: "info", lage: "unten",
    titel: "Der gelbe Knopf führt dich",
    was: "Der Knopf zeigt immer deinen nächsten Schritt in der Saison. Links daneben steht der ganze Ablauf.",
    tun: "Wenn du nicht weißt, wohin: Leertaste oder Klick auf den Knopf.",
    wirkt: "Du springst auf die Seite, auf der gerade etwas von dir gebraucht wird. Übersprungen wird dabei nichts.",
  },
  {
    id: "seitenleiste", kapitel: 1, seiten: ["start", "office"], anker: "shell.seitenleiste", art: "info", lage: "rechts",
    titel: "Alle Seiten links",
    was: "Die Leiste mit allen Bereichen deines Vereins. Ein roter Punkt heißt: dort wartet etwas.",
    tun: "Mit der Maus drüberfahren, dann klappt sie auf.",
    wirkt: "Du kommst überall hin, auch ohne den gelben Knopf.",
  },
  {
    id: "vorstand", kapitel: 1, seiten: ["office"], anker: "office.vorstand", art: "info", bereich: "vorstand", lage: "rechts",
    titel: "Dein Vorstand",
    was: "Der Vorstand gibt dir Geld und ein Saisonziel. Das Vertrauen zeigt, wie zufrieden er ist.",
    tun: "Ziel und Vertrauen merken.",
    wirkt: "Viel Vertrauen heißt mehr freigegebenes Budget. Wenig Vertrauen heißt weniger, Geldstrafen gibt es nie.",
  },
  {
    id: "zum-gespraech", kapitel: 1, seiten: ["office"], anker: "office.zum-gespraech", art: "pflicht", bereich: "vorstand", pflichtId: "budget-unterschrieben",
    titel: "Zum Budget-Gespräch",
    was: "Vor der Saison verhandelst du einmal mit dem Vorstand.",
    tun: "Klick auf „Zum Gespräch“.",
    wirkt: "Du kommst an den Verhandlungstisch. Ohne Unterschrift startet der Draft nicht.",
  },
  // ---------------------------------------------------------------- Kapitel 2 · Budget-Gespräch
  {
    id: "budget-lage", kapitel: 2, seiten: ["budget"], anker: "budget.lage", art: "info", bereich: "vorstand", oeffneVorher: "budget.reiter-lage", lage: "links",
    titel: "So viel Geld gibt dir der Vorstand",
    was: "Vier Töpfe für die Saison: Ablösen, Gehälter, Gebäude und die Rücklage.",
    tun: "Nur lesen. Das ist der Vorschlag, bevor du verhandelst.",
    wirkt: "Mehr als im Topf steht, gibt der Vorstand später nicht frei. Die Kasse allein reicht nicht.",
  },
  {
    id: "budget-hebel", kapitel: 2, seiten: ["budget"], anker: "budget.hebel", art: "kann", bereich: "vorstand", oeffneVorher: "budget.reiter-verhandeln", lage: "links",
    titel: "Verhandeln: bitten und zusagen",
    was: "Du kannst um mehr Geld bitten und dem Vorstand dafür etwas zusagen.",
    tun: "Haken setzen, bis oben „Zusage“ steht. Du kannst auch einfach den Vorschlag nehmen.",
    wirkt: "Jede Bitte kostet Punkte, jede Zusage bringt welche. Gebrochene Zusagen kosten später Vertrauen.",
  },
  {
    id: "budget-unterschreiben", kapitel: 2, seiten: ["budget"], anker: "budget.unterschreiben", art: "pflicht", bereich: "vorstand", pflichtId: "budget-unterschrieben", oeffneVorher: "budget.reiter-vereinbarung", lage: "oben",
    titel: "Unterschreiben",
    was: "Die Vereinbarung für Saison 1, so wie sie im Spielstand stehen wird.",
    tun: "Klick auf „Unterschreiben“.",
    wirkt: "Die Töpfe gelten ab sofort. Der Draft startet erst, wenn alle Manager unterschrieben haben.",
  },
  // ---------------------------------------------------------------- Kapitel 3 · Draft
  {
    id: "draft-startwahl", kapitel: 3, seiten: ["draft-hinweis"], anker: "draft.startwahl", art: "pflicht", bereich: "draft",
    titel: "Selbst picken oder picken lassen",
    was: "Die Frage, ob du den Draft selbst spielst.",
    tun: "„Selbst picken“ wählen. Du kannst später jederzeit abgeben.",
    wirkt: "Wählst du die KI, pickt sie für dich nach deinem Budget.",
  },
  {
    id: "draft-top3", kapitel: 3, seiten: ["draft"], anker: "draft.top3", art: "info", bereich: "draft", lage: "rechts",
    titel: "Du bist dran: drei Vorschläge",
    was: "Die drei Spieler, die jetzt am besten in deinen Kader und dein Budget passen.",
    tun: "Eine Karte anklicken, um den Spieler vorzumerken. Oder im Brett selbst suchen.",
    wirkt: "Läuft die Uhr ab, pickt die KI für dich den ersten Vorschlag.",
  },
  {
    id: "draft-filter", kapitel: 3, seiten: ["draft"], anker: "draft.suche", art: "kann", bereich: "draft", lage: "unten",
    titel: "Filtern und vergleichen",
    was: "Suche, Klassenfarben, Disziplin und der Reiter Liga-Vergleich.",
    tun: "Zum Beispiel einen Namen eintippen, „Bezahlbar“ anklicken oder eine Spalte zum Sortieren.",
    wirkt: "Das Brett zeigt nur noch passende Spieler. An deinem Pick ändert das nichts.",
  },
  {
    id: "draft-profil", kapitel: 3, seiten: ["draft"], anker: "draft.profil", art: "kann", bereich: "draft", lage: "links",
    titel: "Profil ansehen",
    was: "Das ganze Spielerblatt: Attribute, Eignung je Disziplin, Vertragswunsch.",
    tun: "Auf „Profil“ in einer Zeile klicken.",
    wirkt: "Nichts wird gebucht. Du siehst nur mehr, bevor du dich festlegst.",
  },
  {
    id: "draft-geld", kapitel: 3, seiten: ["draft"], anker: "draft.geld", art: "info", bereich: "draft", lage: "links",
    titel: "Was der Pick kostet",
    was: "Ablöse aus dem Transfertopf und das Gehalt je Saison aus dem Gehaltsrahmen.",
    tun: "Vor dem Pick kurz auf „Danach frei“ schauen.",
    wirkt: "Reicht der Topf nicht, ist der Knopf gesperrt und sagt dir, was fehlt.",
  },
  {
    id: "draft-picken", kapitel: 3, seiten: ["draft"], anker: "draft.picken", art: "pflicht", bereich: "draft", pflichtId: "draft-pick", lage: "links",
    titel: "Picken",
    was: "Dein Zug im Draft. Der vorgemerkte Spieler steht auf dem Knopf.",
    tun: "Klick auf „… picken“.",
    wirkt: "Der Spieler ist sofort in deinem Kader, Ablöse und Gehalt sind gebucht. Dann ist das nächste Team dran.",
  },
  {
    id: "draft-vorspulen", kapitel: 3, seiten: ["draft"], anker: "draft.vorspulen", art: "kann", bereich: "draft", lage: "unten",
    titel: "Vorspulen",
    was: "Das Tempo der fremden Picks.",
    tun: "„Vor zu meinem Pick“ anklicken, wenn dir das Zuschauen zu lang dauert.",
    wirkt: "Die anderen Teams picken sofort durch. An ihren Picks ändert das Tempo nichts.",
  },
  // ---------------------------------------------------------------- Kapitel 4 · Transfermarkt
  {
    id: "markt-geld", kapitel: 4, seiten: ["markt"], anker: "markt.geld", art: "info", bereich: "transfers", lage: "unten",
    titel: "Dein Geld auf dem Markt",
    was: "Der Balken zeigt, was aus Transfertopf und Gehaltsrahmen noch frei ist.",
    tun: "Vor jedem Kauf hier schauen.",
    wirkt: "Über den Balken hinaus gibt der Vorstand nichts frei, auch wenn die Kasse voll ist.",
  },
  {
    id: "markt-kaufen", kapitel: 4, seiten: ["markt"], anker: "markt.zeile", art: "kann", bereich: "transfers", lage: "links",
    titel: "Einen Spieler kaufen",
    was: "Die Spielerliste mit Verhandlungstisch: Ablöse, Gehalt, Laufzeit 1 bis 5 Saisons.",
    tun: "Eine Zeile anklicken, dann „Verhandeln“, Laufzeit wählen, bieten.",
    wirkt: "Kauf gebucht, Gehalt läuft jede Saison. Vorzeitig verlängern geht nicht.",
  },
  {
    id: "markt-verkaufen", kapitel: 4, seiten: ["markt"], anker: "markt.verkaufen", art: "kann", bereich: "transfers", lage: "unten",
    titel: "Verkaufen geht immer",
    was: "Der Reiter Verkauf: der Verkaufstisch für deine eigenen Spieler.",
    tun: "Reiter öffnen, Spieler wählen, Erlös ansehen, bestätigen.",
    wirkt: "Geld kommt in die Kasse. Das Restgehalt zahlst du, und der Vorstand merkt sich gute und schlechte Geschäfte.",
  },
  // ---------------------------------------------------------------- Kapitel 5 · Gebäude
  {
    id: "gebaeude-karten", kapitel: 5, seiten: ["gebaeude"], anker: "gebaeude.karten", art: "kann", bereich: "gebaeude", lage: "unten",
    titel: "Deine Gebäude",
    was: "Jedes Gebäude verbessert etwas Dauerhaftes: Training, Einnahmen, Scouting.",
    tun: "Ein Gebäude anklicken. Rechts steht dann, was der Ausbau kostet und bringt.",
    wirkt: "Ansehen kostet nichts. Gebaut wird erst mit dem Knopf rechts.",
  },
  {
    id: "gebaeude-ausbau", kapitel: 5, seiten: ["gebaeude"], anker: "gebaeude.ausbauen", art: "kann", bereich: "gebaeude", lage: "links",
    titel: "Ausbauen",
    was: "Der Ausbau auf die nächste Stufe. Bezahlt wird aus dem Investitionstopf.",
    tun: "Erst prüfen, dann bestätigen. Oder es für diese Saison lassen.",
    wirkt: "Kosten gehen sofort ab, der Unterhalt steigt jede Saison. Geht nur vor dem ersten Spieltag-Ergebnis.",
  },
  // ---------------------------------------------------------------- Kapitel 6 · Training
  {
    id: "training-plan", kapitel: 6, seiten: ["training"], anker: "training.plan", art: "kann", bereich: "training", oeffneVorher: "training.plan-aendern", lage: "unten",
    titel: "Wer trainiert was",
    was: "Jeder Spieler bekommt eine Ziel-Disziplin.",
    tun: "Disziplin je Spieler wählen oder den Vorschlag übernehmen.",
    wirkt: "Training wirkt nach jedem Spieltag. Verletzte trainieren nicht.",
  },
  {
    id: "training-vorlieben", kapitel: 6, seiten: ["training"], anker: "training.vorlieben", art: "info", bereich: "training", oeffneVorher: "training.plan-aendern", lage: "links",
    titel: "Lieblings-Disziplinen",
    was: "Jeder Spieler mag in dieser Saison zwei Disziplinen und eine nicht.",
    tun: "Wenn es passt: Wünsche erfüllen.",
    wirkt: "Erfüllte Wünsche heben die Moral, ungeliebtes Training drückt sie.",
  },
  // ---------------------------------------------------------------- Kapitel 7 · Taktik und Formkarten
  {
    id: "einsatz-feld", kapitel: 7, seiten: ["einsatz"], anker: "einsatz.feld", art: "pflicht", bereich: "einsatzliste", pflichtId: "einsatz-gesetzt", lage: "links",
    titel: "Sechs Spieler je Disziplin setzen",
    was: "Jeder Spieltag hat zwei Disziplinen. Für jede brauchst du sechs Spieler.",
    tun: "Spieler aus dem Kader auf einen freien Platz ziehen.",
    wirkt: "Nur gesetzte Spieler treten an. Die Zahl rechts ist ihr Wert in genau dieser Disziplin.",
  },
  {
    id: "einsatz-formkarten", kapitel: 7, seiten: ["einsatz"], anker: "einsatz.formkarten", art: "kann", bereich: "einsatzliste", lage: "oben",
    titel: "Formkarten für die Disziplin legen",
    was: "Formkarten gelten für eine ganze Disziplin, nicht für einzelne Spieler. Je Disziplin gibt es zwei Plätze: Platz 1 nimmt Plus- oder Minuskarten, Platz 2 nur Pluskarten.",
    tun: "Karte anklicken, um sie zu legen, nochmal anklicken, um sie zurückzunehmen. Passt die Kartenfarbe zur Disziplin, zählt sie voll, sonst zur Hälfte.",
    wirkt: "Die Karte hebt die Form aller sechs gesetzten Spieler. Wer die Klassenfarbe der Karte trägt, bekommt den Farbbonus obendrauf. Eine Minuskarte senkt die Form.",
  },
  {
    id: "einsatz-waage", kapitel: 7, seiten: ["einsatz"], anker: "einsatz.waage", art: "info", bereich: "einsatzliste", lage: "oben",
    titel: "Die Waage: du gegen den Gegner",
    was: "Dein Arenawert gegen den des Gegners, mit allem, was du gerade gesetzt hast.",
    tun: "Nach jedem Umstellen hier schauen, ob es besser geworden ist.",
    wirkt: "Die Waage ist eine Vorschau. Entschieden wird in der Arena.",
  },
  {
    id: "einsatz-bestaetigen", kapitel: 7, seiten: ["einsatz"], anker: "taktgeber.knopf", art: "pflicht", bereich: "einsatzliste", pflichtId: "einsatz-bestaetigt", lage: "unten",
    titel: "Taktik bestätigen",
    was: "Damit gibst du deine Einsatzliste für diesen Spieltag ab.",
    tun: "Klick auf „Taktik bestätigen“ oder Leertaste, wenn die Tour zu ist.",
    wirkt: "Die Arena kann starten. Bis zum Anpfiff darfst du noch umstellen und neu bestätigen.",
  },
  // ---------------------------------------------------------------- Kapitel 8 · Arena
  {
    id: "arena-start", kapitel: 8, seiten: ["arena"], anker: "arena.start", art: "pflicht", pflichtId: "arena-gespielt", lage: "oben",
    titel: "Anpfiff",
    was: "Der Vorraum: beide Aufstellungen nebeneinander.",
    tun: "„Start“ anklicken. Wer nicht zuschauen will, nimmt die Schnellwertung.",
    wirkt: "Die Disziplin läuft. Das Ergebnis ist bei beiden Wegen dasselbe.",
  },
  {
    id: "arena-regie", kapitel: 8, seiten: ["arena"], anker: "arena.regie", art: "info", lage: "oben",
    titel: "Die Regieleiste",
    was: "Unten siehst du, welche Disziplin läuft und wie es steht.",
    tun: "Zuschauen. Die Tabelle dazu liegt hinter dem Knopf in der Leiste.",
    wirkt: "Nichts. Während des Spiels kannst du nichts mehr ändern.",
  },
  // ---------------------------------------------------------------- Kapitel 9 · Ergebnis und Tabelle
  {
    id: "nach-tag", kapitel: 9, seiten: ["nach"], anker: "nach.tageswertung", art: "info", lage: "unten",
    titel: "So lief dein Spieltag",
    was: "Punkte je Disziplin, dein bester Spieler, wer heiß und wer kalt ist.",
    tun: "Auf Form und Moral schauen.",
    wirkt: "Form und Moral gehen in den nächsten Spieltag mit.",
  },
  {
    id: "saison-tabelle", kapitel: 9, seiten: ["saison"], anker: "saison.tabelle", art: "info", lage: "rechts",
    titel: "Die Tabelle",
    was: "Dein Platz in der Liga und der nächste Gegner.",
    tun: "Den Abstand zum Saisonziel merken.",
    wirkt: "Am Saisonende entscheidet der Platz über Prämien und das Vertrauen des Vorstands.",
  },
  // ---------------------------------------------------------------- Kapitel 10 · Sponsoren und Ziele
  {
    id: "sponsor-wahl", kapitel: 10, seiten: ["sponsor"], anker: "sponsor.wahl", art: "pflicht", bereich: "sponsor", pflichtId: "sponsor-gewaehlt", lage: "unten",
    titel: "Einen Sponsor wählen",
    was: "Angebote mit Grundgeld und Bedingungen.",
    tun: "Ein Angebot wählen, vor dem ersten Spieltag.",
    wirkt: "Geld je Spieltag. Hältst du die Bedingung nicht, zahlt der Sponsor weniger.",
  },
];

/** Letzter Schritt: zeigt auf das „?“. Kommt dran, wenn alle anderen Schritte erledigt sind (oder durch „Tour beenden“ im Menü). */
export const HILFE_SCHRITT: TutorialSchritt = {
  id: HILFE_SCHRITT_ID, kapitel: 10, seiten: null, anker: "tutorial.hilfe", art: "info", lage: "unten",
  titel: "Hier findest du alles wieder",
  was: "Das Fragezeichen im Regieband. Es zeigt, wie viele Seiten-Touren du noch nicht gesehen hast.",
  tun: "Klick darauf, wenn du eine Seite noch einmal erklärt haben willst.",
  wirkt: "Du kannst die Erste-Saison-Tour von dort jederzeit neu starten, Seiten-Touren zurücksetzen oder abschalten.",
};

export const SEITEN_TOUR_TITEL: Record<TutorialSeite, string> = {
  start: "Start",
  office: "Office und Vorstand",
  budget: "Budget-Gespräch",
  "draft-hinweis": "Draft-Start",
  draft: "Draft",
  markt: "Transfermarkt",
  gebaeude: "Gebäude",
  training: "Training",
  einsatz: "Taktik und Formkarten",
  arena: "Arena",
  nach: "Nach dem Spieltag",
  saison: "Saisonstand",
  sponsor: "Sponsoren",
};

/** Alle Anker, die irgendeine Tour braucht (für den Wächter-Test). */
export function alleTourAnker(): string[] {
  const anker = new Set<string>([HILFE_SCHRITT.anker]);
  for (const s of ERSTE_SAISON_TOUR) {
    anker.add(s.anker);
    if (s.oeffneVorher) anker.add(s.oeffneVorher);
  }
  return [...anker].sort();
}

export function schrittFuerId(id: string): TutorialSchritt | null {
  if (id === HILFE_SCHRITT_ID) return HILFE_SCHRITT;
  return ERSTE_SAISON_TOUR.find((s) => s.id === id) ?? null;
}

/** Die Schritte einer Seiten-Tour: dieselben Texte wie in der Erste-Saison-Tour (ein Text, zwei Verwendungen). */
export function seitenTourSchritte(seite: TutorialSeite): TutorialSchritt[] {
  return ERSTE_SAISON_TOUR.filter((s) => s.seiten?.includes(seite));
}

/** Seiten, die eine Seiten-Tour haben (Reihenfolge wie im Menü). */
export const SEITEN_MIT_TOUR: readonly TutorialSeite[] = (Object.keys(SEITEN_TOUR_TITEL) as TutorialSeite[]).filter(
  (seite) => seitenTourSchritte(seite).length > 0,
);
