/**
 * TUTORIAL: DIE TOUREN ALS REINE DATEN (Chris, 07.12./13.12.). Kein Text steht in den Seiten, kein Ziel steht im Overlay.
 *
 * Ziele sind CSS-Auswahlen auf stabile `data-testid` der heutigen Seiten (Stand 13.12., Seiten im neuen Stil), nie auf Texte. Faellt ein
 * Anker weg, wird `tests/tutorial-touren.test.ts` rot (Waechter), statt dass eine Tour still ins Leere zeigt. Fehlt ein Ziel zur Laufzeit
 * (Reiter zu, Liste leer, Aufgabe schon erledigt), zeigt die Tour den Schritt nicht und bleibt nie auf einem leeren Rahmen stehen.
 *
 * Art: `P` Pflicht (goldener Rahmen, wartet auf den Klick ins Ziel; „Spaeter“ geht weiter), `K` Kann (gestrichelt), `I` Gut zu wissen.
 * Jeder Schritt sagt, was man tut (`tust`) und warum es sich lohnt (`wirkt`), in hoechstens zwei einfachen Saetzen (21.12.). Aeltere Schritte
 * haben noch `was` (drei Zeilen: Was ist das, Was tust du, Was bewirkt es); neue und ueberarbeitete lassen `was` weg. Du-Form, kurze Saetze.
 */
import type { DelegationBereich } from "@/lib/data/olyDataTypes";
import { MARKT_SCHRITTE, MARKT_TOUREN } from "@/lib/tutorial/touren-markt";
import { TEAM_SCHRITTE, TEAM_TOUREN } from "@/lib/tutorial/touren-team";
import { LIGA_SCHRITTE, LIGA_TOUREN } from "@/lib/tutorial/touren-liga";
import { NDS_REIHE, REST_SCHRITTE, REST_TOUREN, SAISONSTAND_REIHE } from "@/lib/tutorial/touren-rest";

export type SchrittArt = "P" | "K" | "I";

/** Pruefungen gegen den Spielstand: „Pflicht gilt als erledigt, wenn der Spielstand es sagt, nicht wenn geklickt wurde“. */
export type ErledigtPruefung = "budget" | "einsatz-bereit" | "einsatz-abgegeben" | "sponsor";

export type TourSchritt = {
  id: string;
  art: SchrittArt;
  /** CSS-Auswahl des Ziels, immer ein `data-testid`. */
  ziel: string;
  /** Nur in diesen Ansichten (`activeView`); ohne Angabe ueberall. Noetig fuer Anker, die auf jeder Seite stehen (der gelbe Knopf). */
  ansichten?: readonly string[];
  titel: string;
  /** Nur noch in aelteren Schritten; neue Schritte erklaeren sich mit Titel, `tust` und `wirkt`. */
  was?: string;
  tust: string;
  wirkt: string;
  /** Delegierbarer Bereich: ist er an die KI abgegeben (`isBereichDelegiert`), wird der Schritt ausgelassen. */
  bereich?: DelegationBereich;
  erledigt?: ErledigtPruefung;
  /** Nur in Spielen mit Saisonkalender (neue Spiele); sonst entfaellt der Schritt. */
  nurKalender?: boolean;
};

export type Kapitel = {
  id: string;
  titel: string;
  schritte: readonly TourSchritt[];
  /** Kommt erst, wenn alle anderen Kapitel durch sind (der Schritt auf das „?“). */
  zuletzt?: boolean;
};

export type SeitenTour = {
  id: string;
  titel: string;
  ansichten: readonly string[];
  /** Steht diese Auswahl auf der Seite, ist die Seite geladen (unterscheidet z. B. Office von Uebersicht, beide `homeV2`). */
  anker: string;
  /** Schritt-IDs, entweder aus den Kapiteln (ein Text, zwei Verwendungen) oder aus `EIGENE_SCHRITTE`. */
  schritte: readonly string[];
  /** Die Seite gibt es nur mit („nur“) oder nur ohne („ohne“) Saisonkalender. */
  kalender?: "nur" | "ohne";
};

const t = (id: string) => `[data-testid="${id}"]`;
const TAKT = t("foundation-global-next-button");

export const KAPITEL: readonly Kapitel[] = [
  {
    id: "faden",
    titel: "Der rote Faden",
    schritte: [
      {
        id: "faden.gelber-knopf", art: "I", ziel: TAKT,
        titel: "Der gelbe Knopf führt dich",
        was: "Der Knopf zeigt immer deinen nächsten Schritt in der Saison. Unter ihm steht der ganze Ablauf.",
        tust: "Wenn du nicht weißt, wohin: Leertaste oder Klick auf den Knopf.",
        wirkt: "Du springst auf die Seite, auf der gerade etwas von dir gebraucht wird. Übersprungen wird dabei nichts.",
      },
      {
        id: "faden.seitenleiste", art: "I", ziel: t("foundation-sidebar"),
        titel: "Alle Seiten links",
        was: "Die Leiste mit allen Bereichen deines Vereins. Ein roter Punkt heißt: dort wartet etwas.",
        tust: "Mit der Maus drüberfahren, dann klappt sie auf.",
        wirkt: "Du kommst überall hin, auch ohne den gelben Knopf.",
      },
      {
        id: "faden.office-reiter", art: "K", ziel: t("foundation-subnav-office"), ansichten: ["homeV2"],
        titel: "Das Office",
        was: "Neben der Übersicht liegt dein Office: Vorstand, Ziele und Prämien.",
        tust: "Klick auf „Office“, wenn du wissen willst, was der Vorstand von dir erwartet.",
        wirkt: "Nichts wird gebucht. Du siehst nur, woran dich der Vorstand misst.",
      },
      {
        id: "faden.vorstand", art: "I", ziel: t("office-vorstand"),
        titel: "Dein Vorstand",
        was: "Der Vorstand gibt dir Geld und ein Saisonziel. Das Vertrauen zeigt, wie zufrieden er ist.",
        tust: "Ziel und Vertrauen merken.",
        wirkt: "Viel Vertrauen heißt mehr freigegebenes Budget. Wenig Vertrauen heißt weniger. Geldstrafen gibt es nie.",
        bereich: "vorstand",
      },
      {
        id: "faden.zum-gespraech", art: "P", ziel: t("office-zum-gespraech"),
        titel: "Zum Budget-Gespräch",
        was: "Vor der Saison verhandelst du einmal mit dem Vorstand.",
        tust: "Klick auf „Zum Gespräch“.",
        wirkt: "Du kommst an den Verhandlungstisch. Ohne Unterschrift startet der Draft nicht. Den Sponsor wählst du in neuen Spielen nach dem Draft.",
        bereich: "vorstand", erledigt: "budget",
      },
    ],
  },
  // Spiele mit Saisonkalender (P8): die neue Startseite und die Assistentin, die von den Einstellungen dorthin gezogen ist.
  {
    id: "woche",
    titel: "Deine Woche",
    schritte: [
      {
        id: "woche.kalender", art: "I", ziel: t("start-kalender"), ansichten: ["homeV2"], nurKalender: true,
        titel: "Dein Kalender",
        tust: "Klick eine Woche an, dann siehst du, was dort ansteht.",
        wirkt: "Der gelbe Knopf springt immer zum nächsten Ereignis.",
      },
      {
        id: "assistentin.vorstellung", art: "I", ziel: t("start-assistentin"), ansichten: ["homeV2"], nurKalender: true,
        titel: "Hallo, ich bin deine Assistentin",
        tust: "Du findest mich hier auf der Startseite, ich nehme dir das Kleine ab.",
        wirkt: "Alles Große bleibt bei dir.",
      },
      {
        id: "assistentin.grenzen", art: "K", ziel: t("start-assistentin"), ansichten: ["homeV2"], nurKalender: true,
        titel: "Gib mir deine Grenzen",
        tust: "Klick auf mich, dann stellst du ein, was ich reparieren, verlängern und schonen darf.",
        wirkt: "Ohne deine Grenzen tue ich nichts.",
      },
      {
        id: "assistentin.karte", art: "I", ziel: t("assistentin"), ansichten: ["homeV2"], nurKalender: true,
        titel: "Hier stellst du sie ein",
        tust: "Stell mit Plus und Minus die Beträge ein und schalte das leichte Training ein oder aus.",
        wirkt: "Daran halte ich mich und sage dir, was bei dir bleibt.",
      },
    ],
  },
  {
    id: "budget",
    titel: "Budget-Gespräch",
    schritte: [
      {
        id: "budget.geld", art: "I", ziel: t("liga-geld"),
        titel: "Erst der Überblick",
        tust: "Schau, was die Liga zahlt und wo die anderen Klubs stehen.",
        wirkt: "So weißt du vor dem ersten Pick, wie viel Gehalt sich trägt und wo der Apron beginnt.",
        bereich: "vorstand",
      },
      {
        id: "budget.lage", art: "I", ziel: t("budget-lage"),
        titel: "So viel Geld gibt dir der Vorstand",
        was: "Vier Töpfe für die Saison: Ablösen, Gehälter, Gebäude und die Rücklage.",
        tust: "Nur lesen. Das ist der Vorschlag, bevor du verhandelst.",
        wirkt: "Mehr als im Topf steht, gibt der Vorstand später nicht frei. Die Kasse allein reicht nicht.",
        bereich: "vorstand",
      },
      {
        id: "budget.weg", art: "K", ziel: t("budget-weg"),
        titel: "Annehmen oder verhandeln",
        was: "Du kannst den Vorschlag nehmen, wie er ist, oder um mehr Geld bitten.",
        tust: "„Vorstandsforderungen ohne Änderung akzeptieren“ unterschreibt seinen Vorschlag und schließt das Gespräch. „Verhandeln“ öffnet die Verhandlung.",
        wirkt: "Jede Bitte kostet Punkte, jede Zusage bringt welche. Gebrochene Zusagen kosten später Vertrauen.",
        bereich: "vorstand",
      },
      {
        id: "budget.hebel", art: "K", ziel: t("budget-hebel"),
        titel: "Verhandeln: bitten und zusagen",
        was: "Du bietest etwas an und bittest um etwas. Der Vorstand antwortet sofort.",
        tust: "Anpassen, bis er zustimmt. Dann weiter zur Vereinbarung.",
        wirkt: "Mehr Ambition heißt ein härteres Ziel. Mehr Geld gibt es dafür nur, wenn der Vorstand mehr freigeben kann.",
        bereich: "vorstand",
      },
      {
        id: "budget.unterschreiben", art: "P", ziel: t("budget-unterschreiben"),
        titel: "Unterschreiben",
        was: "Die Vereinbarung für Saison 1, so wie sie im Spielstand stehen wird.",
        tust: "Klick auf „Unterschreiben“.",
        wirkt: "Die Töpfe gelten ab sofort. Der Draft startet erst, wenn alle Manager unterschrieben haben.",
        bereich: "vorstand", erledigt: "budget",
      },
    ],
  },
  {
    id: "draft",
    titel: "Draft",
    schritte: [
      {
        id: "draft.startwahl", art: "P", ziel: t("draft-startwahl-dialog"),
        titel: "Wie baust du deinen Kader?",
        tust: "Wähle „Draft spielen“ für Pick für Pick, oder „Selbst kaufen“ und hol dir danach Spieler im Transfermarkt.",
        wirkt: "Im Draft sicherst du dir die Besten, bevor andere sie nehmen.",
        bereich: "draft",
      },
      {
        id: "draft.am-zug", art: "I", ziel: t("draft-am-zug"),
        titel: "Wer gerade pickt",
        was: "Hier siehst du, wer jetzt pickt. Der Draft hat kein Zeitlimit.",
        tust: "Einen Spieler im Brett anklicken, um ihn auszusuchen.",
        wirkt: "Bist du dran, wartet der Draft auf dich. Mit dem Schalter „Auto-Pick“ übernimmt dein GM.",
        bereich: "draft",
      },
      {
        id: "draft.brett", art: "K", ziel: t("draft-brett"),
        titel: "Filtern und vergleichen",
        was: "Das Brett mit allen freien Spielern: Suche, Klassenfarben, Eignung und Gehalt.",
        tust: "Zum Beispiel „leistbar“ anklicken oder eine Spalte zum Sortieren.",
        wirkt: "Das Brett zeigt nur noch passende Spieler. An deinem Pick ändert das nichts.",
        bereich: "draft",
      },
      {
        id: "draft.mein", art: "I", ziel: t("draft-mein"),
        titel: "Was der Pick kostet",
        was: "Der ausgesuchte Spieler mit Ablöse aus dem Transfertopf und Gehalt je Saison aus dem Gehaltsrahmen.",
        tust: "Vor dem Pick kurz auf die Zahlen schauen.",
        wirkt: "Ist die Ablöse höher, als du gerade ausgeben darfst (Reserve für die Pflichtplätze zählt mit), ist der Knopf gesperrt.",
        bereich: "draft",
      },
      {
        id: "draft.picken", art: "P", ziel: t("draft-mein-picken"),
        titel: "Picken",
        was: "Dein Zug im Draft. Der ausgesuchte Spieler steht auf dem Knopf.",
        tust: "Klick auf den Knopf. Verhandelst du, öffnet sich das Vertragsfenster.",
        wirkt: "Nach dem Pick ist der Spieler in deinem Kader, Ablöse und Gehalt sind gebucht. Dann ist das nächste Team dran.",
        bereich: "draft",
      },
      {
        id: "draft.vorspulen", art: "K", ziel: t("draft-vor-zu-meinem-pick"),
        titel: "Vorspulen",
        was: "Das Tempo der fremden Picks.",
        tust: "„Vor zu meinem Pick“ anklicken, wenn dir das Zuschauen zu lang dauert.",
        wirkt: "Die anderen Teams picken sofort durch. An ihren Picks ändert das Tempo nichts.",
        bereich: "draft",
      },
    ],
  },
  {
    id: "markt",
    titel: "Transfermarkt",
    schritte: [
      {
        id: "markt.geld", art: "I", ziel: t("tm-geld"),
        titel: "Dein Geld auf dem Markt",
        was: "Transfertopf und Gehaltsrahmen: was frei ist und was der Vorstand freigibt.",
        tust: "Vor jedem Kauf hier schauen.",
        wirkt: "Über die Töpfe hinaus gibt der Vorstand nichts frei, auch wenn die Kasse voll ist.",
        bereich: "transfers",
      },
      {
        id: "markt.umschichten", art: "K", ziel: t("tm-umschichten"),
        titel: "Budget verschieben",
        tust: "Schieb Geld zwischen Transfer- und Gehaltsbudget und bestätige.",
        wirkt: "So kaufst du mehr oder zahlst höhere Gehälter, wobei 2 C Transfer zu 1 C Gehalt je Saison werden.",
        bereich: "transfers",
      },
      {
        id: "markt.filter", art: "K", ziel: t("tm-suche"),
        titel: "Suchen und filtern",
        tust: "Such nach Name oder Disziplin und sortiere die Spalten; ein Klick auf den Namen öffnet das Profil.",
        wirkt: "So findest du schnell, wer deinem Kader wirklich hilft.",
        bereich: "transfers",
      },
      {
        id: "markt.verhandeln", art: "K", ziel: t("tm-verhandeln-oeffnen"),
        titel: "Einen Spieler kaufen",
        tust: "Wähle einen freien Spieler, klick auf „Verhandeln“ und biete; einen Spieler eines anderen Teams bietest du in seinem Profil an.",
        wirkt: "Freie Spieler kosten ihren Marktwert, dazu jede Saison Gehalt und manchmal einmal Handgeld.",
        bereich: "transfers",
      },
      {
        id: "markt.verkaufen", art: "K", ziel: t("tm-reiter-verkauf"),
        titel: "Verkaufen und Transferfenster",
        tust: "Im Reiter „Verkauf“ wählst du einen Spieler und verkaufst ihn oder merkst ihn vor.",
        wirkt: "Du bekommst höchstens den Marktwert, und gewechselt wird nur in den Fenstern Saisonmitte und Saisonwechsel.",
        bereich: "transfers",
      },
      {
        id: "markt.angebote", art: "I", ziel: t("tm-reiter-vorgemerkt"),
        titel: "Angebote und Zusagen",
        tust: "Sieh im Reiter „Zugesagt“ nach deinen Käufen, Verkäufen und Angeboten.",
        wirkt: "Bietet ein anderes Team für deinen Spieler, antwortest du im Postfach.",
        bereich: "transfers",
      },
    ],
  },
  {
    id: "geld",
    titel: "Geld in der Welt",
    schritte: [
      {
        id: "geld.quellen", art: "I", ziel: t("fin-tab-sponsor"), ansichten: ["finances", "credits"],
        titel: "Woher dein Geld kommt",
        tust: "Sieh nach, was reinkommt: TV-Gelder der Liga, Sponsor, Zuschauer und Marketing.",
        wirkt: "Nur so weißt du, wie viel Gehalt du dir leisten kannst.",
      },
      {
        id: "geld.welt", art: "I", ziel: t("fin-tab-guv"), ansichten: ["finances", "credits"],
        titel: "Die Weltwirtschaft",
        was: "Die Welt hat gute und schlechte Jahre. Der Weltfaktor in der GuV zeigt es: 0,9 heißt etwa 10 % weniger Einnahmen.",
        tust: "Nur lesen. Der Pfeil zeigt, wohin es nächste Saison geht.",
        wirkt: "TV-Gelder, Sponsor und Marketing schwanken mit, Zuschauer weniger. Spielerwerte und Gehälter ändern sich nicht, nur dein Bargeld.",
      },
      {
        id: "geld.ausgaben", art: "I", ziel: t("fin-tab-kontoauszug"), ansichten: ["finances", "credits"],
        titel: "Wohin das Geld geht",
        was: "Der Kontoauszug listet jede Buchung: Gehälter, Gebäude, Ablösen, Handgeld, Raten.",
        tust: "Schau auf die Gehälter. Wer fast alles dafür ausgibt, hat nichts mehr für Käufe und Ausbau.",
        wirkt: "Etwas Luft in der Kasse schützt dich im schlechten Jahr.",
      },
      {
        id: "geld.apron", art: "I", ziel: t("fin-tab-apron"), ansichten: ["finances", "credits"],
        titel: "Der Apron bremst die Reichen",
        was: "Eine Linie für die Gehaltssumme, abgeleitet vom Liga-Mittel. Wer weit darüber liegt, zahlt. Wer darunter bleibt, erhält.",
        tust: "Nur lesen. Die Tabelle zeigt, auf welcher Seite jedes Team steht.",
        wirkt: "Ein reicher Klub kann nicht beliebig Stars sammeln. Sparsame Klubs bekommen etwas zurück.",
      },
      {
        id: "geld.vorstand", art: "I", ziel: t("fin-tab-budgets"), ansichten: ["finances", "credits"],
        titel: "Der Vorstand gibt frei, nicht die Kasse",
        was: "Wie viel du ausgeben darfst, bestimmen die zwei Budgets des Vorstands. Eine volle Kasse allein reicht nicht.",
        tust: "Brauchst du mehr, bitte im Budget-Gespräch darum. Je besser die Wirtschaft und dein Vertrauen, desto mehr gibt er frei.",
        wirkt: "Es gibt keine Geldstrafen. Schlechtes Wirtschaften heißt nur: weniger Budget.",
        bereich: "vorstand",
      },
      {
        id: "geld.vertrauen", art: "I", ziel: t("fin-vorstand-kachel"), ansichten: ["finances", "credits"],
        titel: "Vertrauen des Vorstands",
        tust: "Schau auf das Vertrauen und die Freigabe.",
        wirkt: "Je mehr Vertrauen du hast, desto mehr von deinem Geld darfst du ausgeben.",
        bereich: "vorstand",
      },
      {
        id: "geld.umschichten", art: "K", ziel: t("fin-umschicht-angleichen"), ansichten: ["finances", "credits"],
        titel: "Budget angleichen",
        tust: "Schieb den Regler zwischen Transfer- und Gehaltsbudget und drück „Budget angleichen“.",
        wirkt: "So passt dein Budget zu deinem Plan, wobei 2 C Transfer zu 1 C Gehalt je Saison werden.",
        bereich: "vorstand",
      },
      {
        id: "geld.kredite", art: "I", ziel: t("fin-reiter-kredite"), ansichten: ["finances", "credits"],
        titel: "Kredite",
        tust: "Reicht das Geld in der Kasse nicht, leih es dir hier im Reiter „Kredite“, bei der Bank oder bei anderen Teams.",
        wirkt: "Zins und Rate siehst du vorher, die Rate geht dann jeden Spieltag ab.",
      },
      {
        id: "geld.vereinslose", art: "I", ziel: t("tm-reiter-vertraege"), ansichten: ["marketV2"],
        titel: "Vereinslose und Vertragsende",
        was: "Wer keinen Klub hat, kostet keine Ablöse, verlangt aber Handgeld und Gehalt. Der Filter „vereinslos“ zeigt sie.",
        tust: "Rechne Handgeld plus Gehalt über die ganze Laufzeit. Der Reiter Verträge zeigt, wessen Vertrag bald endet.",
        wirkt: "Ein Vertragsende ist ablösefrei, der Spieler geht ohne Erlös. Verlängern oder vorher verkaufen ist oft klüger.",
        bereich: "transfers",
      },
    ],
  },
  {
    id: "gebaeude",
    titel: "Gebäude",
    schritte: [
      {
        id: "gebaeude.topf", art: "I", ziel: t("gebaeude-kpi-topf"),
        titel: "Dein Gebäude-Topf",
        was: "Das Geld, das der Vorstand für Gebäude freigibt.",
        tust: "Vor jedem Ausbau darauf schauen.",
        wirkt: "Mehr als im Topf steht, lässt sich nicht bauen.",
        bereich: "gebaeude",
      },
      {
        id: "gebaeude.stadt", art: "K", ziel: t("gebaeude-stadt"),
        titel: "Deine kleine Stadt",
        tust: "Klick auf ein Gebäude in der Stadt.",
        wirkt: "So siehst du auf einen Blick, was schon steht und was du noch ausbauen kannst.",
        bereich: "gebaeude",
      },
      {
        id: "gebaeude.liste", art: "K", ziel: t("gebaeude-liste"),
        titel: "Deine Gebäude",
        was: "Jedes Gebäude verbessert etwas Dauerhaftes: Training, Einnahmen, Scouting.",
        tust: "Eine Zeile anklicken. Rechts steht dann, was der Ausbau kostet und bringt.",
        wirkt: "Ansehen kostet nichts. Gebaut wird erst mit dem Knopf rechts.",
        bereich: "gebaeude",
      },
      {
        id: "gebaeude.freigabe", art: "I", ziel: t("gebaeude-freigabe"),
        titel: "Was der Vorstand freigibt",
        was: "Zeigt, ob der Ausbau in den freigegebenen Topf passt.",
        tust: "Erst prüfen, dann bestätigen.",
        wirkt: "Passt es nicht, ist der Ausbau gesperrt und sagt dir, warum.",
        bereich: "gebaeude",
      },
      {
        id: "gebaeude.tun", art: "K", ziel: t("gebaeude-tun"),
        titel: "Ausbauen",
        was: "Der Ausbau auf die nächste Stufe.",
        tust: "Bestätigen, oder es für diese Saison lassen.",
        wirkt: "Die Kosten gehen sofort ab, der Unterhalt steigt jede Saison. Die Wirkung kommt erst nach der Bauzeit: je höher die Stufe, desto länger (1 bis 7 Spieltage), ein Bau je Gebäude.",
        bereich: "gebaeude",
      },
    ],
  },
  {
    id: "training",
    titel: "Training",
    schritte: [
      {
        id: "training.halle", art: "I", ziel: t("training-halle"),
        titel: "Die Trainingshalle",
        was: "Hier trainiert dein Kader. Jeder Spieler hat ein Ziel und einen Modus. Die vier Gruppen sind die Achsen: POW Kraft, SPE Tempo, MEN Kopf, SOC Ausstrahlung.",
        tust: "Zuschauen. Die Zahlen daneben zeigen, was ankommt.",
        wirkt: "Training wirkt nach jedem Spieltag. Verletzte trainieren nicht. Junge wachsen schneller, Alte bauen ab, und wer oft spielt, entwickelt sich besser.",
        bereich: "training",
      },
      {
        id: "training.kader", art: "K", ziel: t("training-kader-tabelle"),
        titel: "Wer trainiert was",
        was: "Jeder Spieler bekommt einen Modus und eine Ziel-Disziplin. Leicht, Mittel, Hart: je härter, desto mehr, aber auch desto müder.",
        tust: "Modus je Spieler wählen oder den Vorschlag übernehmen.",
        wirkt: "Härteres Training bringt mehr Entwicklung und drückt die Moral stärker.",
        bereich: "training",
      },
      {
        id: "training.vorlieben", art: "I", ziel: t("training-spalte-vorlieben"),
        titel: "Lieblings-Disziplinen",
        was: "Jeder Spieler mag in dieser Saison zwei Disziplinen und eine nicht.",
        tust: "Wenn es passt: Wünsche erfüllen.",
        wirkt: "Erfüllte Wünsche heben die Moral, ungeliebtes Training drückt sie.",
        bereich: "training",
      },
      {
        id: "training.plan", art: "K", ziel: t("training-plan-aendern"),
        titel: "Plan ändern",
        was: "Der ganze Trainingsplan auf einen Blick, mit Vorschau.",
        tust: "Plan öffnen, Ziele setzen und übernehmen.",
        wirkt: "Die Vorschau zeigt, was ankommt, bevor du übernimmst.",
        bereich: "training",
      },
    ],
  },
  {
    id: "taktik",
    titel: "Taktik und Formkarten",
    schritte: [
      {
        id: "taktik.feld", art: "P", ziel: t("elm-feld"), ansichten: ["lineup", "lineupV2"],
        titel: "Spieler je Disziplin setzen",
        was: "Jeder Spieltag hat zwei Disziplinen. Für jede setzt du alle Plätze, bis zu sechs.",
        tust: "Spieler aus dem Kader auf einen freien Platz ziehen.",
        wirkt: "Nur gesetzte Spieler treten an. Die Zahl am Spieler ist sein Wert in genau dieser Disziplin.",
        bereich: "einsatzliste", erledigt: "einsatz-bereit",
      },
      {
        id: "taktik.karten", art: "K", ziel: t("elm-kartenhand"), ansichten: ["lineup", "lineupV2"],
        titel: "Formkarten legen",
        was: "Karten aus deiner Hand. Du legst sie je Disziplin, sie wirken auf alle deine Spieler dort.",
        tust: "Unten in der Kartenhand auf eine Karte klicken, höchstens zwei je Disziplin. Die zweite darf keine Minuskarte sein.",
        wirkt: "Passt die Kartenfarbe zur Disziplin, zählt die Karte doppelt. Spieler, deren Klasse die Kartenfarbe hat, bekommen die Hälfte des Kartenwerts dazu. Gespielte Karten sind weg.",
        bereich: "einsatzliste",
      },
      {
        id: "taktik.waage", art: "I", ziel: t("elm-waage"), ansichten: ["lineup", "lineupV2"],
        titel: "Die Waage: du gegen den Gegner",
        tust: "Vergleiche nach jedem Umstellen deinen Schnitt mit dem des Gegners.",
        wirkt: "So siehst du sofort, ob deine Aufstellung stärker geworden ist.",
        bereich: "einsatzliste",
      },
      {
        id: "taktik.abgeben", art: "P", ziel: TAKT, ansichten: ["lineup", "lineupV2"],
        titel: "Taktik abgeben",
        was: "Damit gibst du deine Einsatzliste für diesen Spieltag ab. Der Knopf steht oben im Band.",
        tust: "Alle Plätze besetzen, „Abgeben“ klicken und bestätigen. Steht dort „Abgabe gesperrt“, fehlt noch etwas: der Reiter „Prüfung“ sagt, was.",
        wirkt: "Die Arena kann starten. Abgegeben ist fest: Aufstellung, Kapitän und Formkarten dieses Spieltags lassen sich danach nicht mehr ändern.",
        bereich: "einsatzliste", erledigt: "einsatz-abgegeben",
      },
    ],
  },
  {
    id: "arena",
    titel: "Arena",
    schritte: [
      {
        id: "arena.vorraum", art: "I", ziel: t("arena-vorstellung"), ansichten: ["matchdayArena"],
        titel: "Der Vorraum",
        was: "Beide Aufstellungen nebeneinander, bevor es losgeht.",
        tust: "Ansehen, wer gegen wen antritt.",
        wirkt: "Nichts. Ab dem Anpfiff kannst du nur noch zuschauen und eingreifen.",
      },
      {
        id: "arena.start", art: "P", ziel: t("arena-vorstellung-start"), ansichten: ["matchdayArena"],
        titel: "Anpfiff",
        was: "Der Start der Disziplin.",
        tust: "„Zur Arena“ anklicken, sobald die Arena geladen ist. Wer nicht zuschauen will, nimmt „Quick-Sim“.",
        wirkt: "Die Disziplin läuft. Das Ergebnis ist bei beiden Wegen dasselbe.",
      },
    ],
  },
  {
    id: "ergebnis",
    titel: "Ergebnis und Tabelle",
    schritte: [
      {
        id: "ergebnis.tageswertung", art: "I", ziel: t("nds-tageswertung"),
        titel: "So lief dein Spieltag",
        was: "Punkte je Disziplin, dein bester Spieler, wer heiß und wer kalt ist.",
        tust: "Auf Form und Moral schauen.",
        wirkt: "Form und Moral gehen in den nächsten Spieltag mit.",
      },
      {
        id: "ergebnis.tabelle", art: "I", ziel: t("ssm-teamkarte"),
        titel: "Die Tabelle",
        tust: "Merke dir deinen Platz und den Abstand zum Saisonziel.",
        wirkt: "Von deinem Platz hängen TV-Gelder und das Vertrauen des Vorstands ab.",
      },
    ],
  },
  {
    id: "sponsor",
    titel: "Sponsoren und Ziele",
    schritte: [
      {
        id: "sponsor.wahl", art: "P", ziel: t("sponsor-karten"),
        titel: "Einen Sponsor wählen",
        tust: "Wähle Marke und Laufzeit und unterschreibe rechts unten, vor dem ersten Spieltag.",
        wirkt: "Der Sponsor zahlt je Spieltag einen festen Sockel, dazu am Saisonende Geld für Sonderziele und Farb-Partner.",
        bereich: "sponsor", erledigt: "sponsor",
      },
      {
        id: "sponsor.tv", art: "I", ziel: t("st-tv-geld"),
        titel: "TV-Gelder der Liga",
        tust: "Sieh nach, was die Liga zahlt: ein Sockel für alle und ein Anteil nach Leistung, die laufende Saison zählt mit.",
        wirkt: "Je weiter vorne du stehst, desto mehr Geld kommt je Spieltag.",
      },
    ],
  },
  {
    id: "hilfe",
    titel: "Hier findest du alles wieder",
    zuletzt: true,
    schritte: [
      {
        id: "hilfe.knopf", art: "I", ziel: t("tutorial-hilfe-knopf"),
        titel: "Hier findest du alles wieder",
        was: "Das Fragezeichen steht auf jeder Seite an derselben Stelle, links neben dem gelben Knopf.",
        tust: "Klick darauf: Tour dieser Seite, Erste-Saison-Tour oder alles wieder ausschalten.",
        wirkt: "Nichts geht verloren. Jede Tour lässt sich jederzeit wiederholen.",
      },
    ],
  },
];

/** Schritte, die nur eine Seiten-Tour braucht (die Kapitel der Erste-Saison-Tour tragen die uebrigen). */
export const EIGENE_SCHRITTE: readonly TourSchritt[] = [
  {
    id: "start.hero", art: "I", ziel: t("hm-hero"),
    titel: "Dein Verein in sechs Kacheln",
    was: "Tabelle, nächstes Spiel, offene Punkte, Sponsorziel, Form und Verletzte.",
    tust: "Mit der Maus darüber für Einzelheiten, ein Klick öffnet die Seite dazu.",
    wirkt: "Nichts wird gebucht.",
  },
  {
    id: "start.entscheidungen", art: "I", ziel: t("hm-entscheidungen"),
    titel: "Was zu tun ist",
    was: "Der nächste Schritt und die offenen Punkte aus dem Postfach, das Dringende zuerst.",
    tust: "Eine Zeile anklicken, dann landest du auf der passenden Seite.",
    wirkt: "Blau ist der nächste Schritt, orange ist wichtig, grau hat Zeit.",
  },
  {
    id: "start.kasse", art: "I", ziel: t("hm-kasse"),
    titel: "Deine Kasse",
    was: "Kassenstand nach jedem Spieltag, gestrichelt die Hochrechnung bis zum Saisonende.",
    tust: "Nur lesen. Die Seite „Finanzen“ zeigt alles genauer.",
    wirkt: "Zahlen sind in C, große Zahlen gelten je Saison, kleine je Spieltag.",
  },
  {
    id: "office.ziel", art: "I", ziel: t("office-ziel-expectation-rank"),
    titel: "Das Saisonziel",
    was: "Die Zielplatzierung, an der dich der Vorstand misst.",
    tust: "Merken. Die übrigen Ziele stehen darunter.",
    wirkt: "Erreichte Ziele heben das Vertrauen, verfehlte senken es.",
    bereich: "vorstand",
  },
  {
    id: "nds.form", art: "I", ziel: t("nds-form"),
    titel: "Form nach dem Spieltag",
    was: "Wer nach dem Spieltag heiß und wer kalt ist: die Form deiner Spieler, daneben ihre Moral.",
    tust: "Durchlesen. Es gibt hier nichts zu entscheiden.",
    wirkt: "Form und Moral gehen in den nächsten Spieltag mit.",
  },
  {
    id: "saison.gegner", art: "I", ziel: t("ssm-naechster-gegner"),
    titel: "Der nächste Gegner",
    was: "Wer als Nächstes kommt und wie stark er ist.",
    tust: "Hinschauen, bevor du aufstellst.",
    wirkt: "Nichts wird gebucht.",
  },
  {
    id: "saison.steht", art: "I", ziel: t("ssm-steht-auf-dem-spiel"),
    titel: "Was auf dem Spiel steht",
    was: "Punkte und Abstände, die an diesem Spieltag etwas ändern.",
    tust: "Nur lesen.",
    wirkt: "Hilft dir zu entscheiden, wie viel dir dieser Spieltag wert ist.",
  },
  {
    id: "sponsoren.termin", art: "I", ziel: t("sponsor-termin"),
    titel: "Der Sponsorentermin",
    was: "Zweimal je Saison lädt ein Sponsor zum Werksbesuch. Er zahlt dafür, aber ein benannter Spieler verliert eine Form-Stufe.",
    tust: "Zusagen, absagen oder an die KI geben. Wird sie angeboten, nimmst du die Eisentruhe statt des Geldes.",
    wirkt: "Nur bei Zusage kommt das Geld, und der Spieler hat am nächsten Spieltag weniger Form. Antwortest du nicht, entscheidet nach zwei Spieltagen die KI.",
    bereich: "sponsor",
  },
  {
    id: "kredite.rahmen", art: "I", ziel: t("kre-kennzahlen"),
    titel: "Deine Kredite",
    tust: "Sieh oben nach, wie viel du schuldest und dir noch leihen kannst.",
    wirkt: "Weniger Schulden lassen dir mehr Spielraum für Käufe und Gehälter.",
  },
  {
    id: "kredite.aufnehmen", art: "K", ziel: t("kre-aufnehmen"),
    titel: "Geld leihen",
    tust: "Stell Betrag und Laufzeit ein und vergleiche Zins und Rate.",
    wirkt: "Gebucht wird erst mit diesem Knopf, die Rate geht dann jeden Spieltag ab.",
  },
  {
    id: "kredite.angebote", art: "I", ziel: t("kre-angebote"),
    titel: "Wer dir Geld gibt",
    tust: "Vergleiche die Angebote von Bank und Teams.",
    wirkt: "Der günstigste Zins spart dir Geld über die ganze Laufzeit.",
  },
  ...MARKT_SCHRITTE,
  ...TEAM_SCHRITTE,
  ...LIGA_SCHRITTE,
  ...REST_SCHRITTE,
];

export const SEITEN_TOUREN: readonly SeitenTour[] = [
  { id: "start", titel: "Startseite", ansichten: ["homeV2"], anker: t("hm-hero"), kalender: "ohne", schritte: ["start.hero", "start.entscheidungen", "start.kasse", "faden.gelber-knopf"] },
  { id: "start-kalender", titel: "Startseite", ansichten: ["homeV2"], anker: t("start-kalender-seite"), kalender: "nur", schritte: ["woche.kalender", "assistentin.vorstellung", "assistentin.grenzen", "assistentin.karte", "faden.gelber-knopf"] },
  { id: "office", titel: "Office", ansichten: ["homeV2"], anker: t("office-modern"), schritte: ["faden.vorstand", "office.ziel", "faden.zum-gespraech"] },
  { id: "budget", titel: "Budget-Gespräch", ansichten: [], anker: t("budget-gespraech"), schritte: ["budget.lage", "budget.weg", "budget.hebel", "budget.unterschreiben"] },
  { id: "draft", titel: "Draft", ansichten: [], anker: t("draft-brett"), schritte: ["draft.am-zug", "draft.brett", "draft.mein", "draft.picken"] },
  { id: "markt", titel: "Transfermarkt", ansichten: ["marketV2"], anker: t("transfermarkt-modern"), schritte: ["markt.geld", "markt.umschichten", "markt.filter", "markt.verhandeln", "markt.verkaufen", "markt.angebote"] },
  { id: "finanzen", titel: "Finanzen und Geld", ansichten: ["finances", "credits"], anker: t("finanzen-modern"), schritte: ["geld.quellen", "geld.welt", "geld.ausgaben", "geld.apron", "geld.vorstand", "geld.vertrauen", "geld.umschichten", "geld.kredite"] },
  // Nach „finanzen“: der Reiter „Kredite“ liegt auf derselben Seite, sein Anker steht nur dort (der spaetere Treffer gewinnt).
  { id: "kredite", titel: "Kredite", ansichten: ["finances", "credits"], anker: t("kre-kennzahlen"), schritte: ["kredite.rahmen", "kredite.aufnehmen", "kredite.angebote"] },
  { id: "gebaeude", titel: "Gebäude", ansichten: ["facilitiesOverviewV2"], anker: t("foundation-facilities-v2"), schritte: ["gebaeude.topf", "gebaeude.stadt", "gebaeude.liste", "gebaeude.freigabe", "gebaeude.tun"] },
  { id: "training", titel: "Training", ansichten: ["trainingCompact"], anker: t("training-modern"), schritte: ["training.halle", "training.kader", "training.vorlieben", "training.plan"] },
  { id: "taktik", titel: "Taktik und Formkarten", ansichten: ["lineup", "lineupV2"], anker: t("lineup-modern"), schritte: ["taktik.feld", "taktik.karten", "taktik.waage", "taktik.abgeben"] },
  { id: "arena", titel: "Arena", ansichten: ["matchdayArena"], anker: t("arena-vorstellung"), schritte: ["arena.vorraum", "arena.start"] },
  { id: "nds", titel: "Nach dem Spieltag", ansichten: ["nachDemSpieltag"], anker: t("nach-dem-spieltag"), schritte: NDS_REIHE },
  { id: "saisonstand", titel: "Saisonstand", ansichten: ["seasonV2"], anker: t("saisonstand-modern"), schritte: SAISONSTAND_REIHE },
  { id: "sponsoren", titel: "Sponsoren", ansichten: ["prize"], anker: t("sponsoren-modern"), schritte: ["sponsor.wahl", "sponsor.tv", "sponsoren.termin"] },
  ...MARKT_TOUREN,
  ...TEAM_TOUREN,
  ...LIGA_TOUREN,
  ...REST_TOUREN,
];

const alleSchritte = (): TourSchritt[] => [...KAPITEL.flatMap((k) => k.schritte), ...EIGENE_SCHRITTE];

export function findeSchritt(id: string): TourSchritt | undefined {
  return alleSchritte().find((s) => s.id === id);
}

export function findeKapitelVonSchritt(schrittId: string): Kapitel | undefined {
  return KAPITEL.find((k) => k.schritte.some((s) => s.id === schrittId));
}

export function schritteDerSeitenTour(tour: SeitenTour): TourSchritt[] {
  return tour.schritte.map((id) => findeSchritt(id)).filter((s): s is TourSchritt => s != null);
}

/** Alle Ziel-Kennungen (`data-testid`), die die Touren brauchen: Grundlage des Waechter-Tests. */
export function alleZielKennungen(): string[] {
  const aus = (auswahl: string) => /data-testid="([^"]+)"/.exec(auswahl)?.[1];
  const ids = [...alleSchritte().map((s) => aus(s.ziel)), ...SEITEN_TOUREN.map((x) => aus(x.anker))];
  return Array.from(new Set(ids.filter((x): x is string => Boolean(x))));
}
