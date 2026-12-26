/**
 * SEITEN-INFO (07.12.): die Erklär- und Regeltexte der Seiten an EINER Stelle.
 *
 * Chris, 07.12., wörtlich: „was nie zur debatte steht ist eher was fürs tutorial oder ein infofenster bzw hover aber nicht was
 * ständig da steht genauso die info für mehrspieler etc auf anderen seiten“.
 *
 * Dauerhafte Regel- und Erklärblöcke stehen nicht mehr auf der Seite, sondern hier. Die Seite zeigt nur den ⓘ-Knopf im Band
 * (`<SeitenInfo seite="…" />`, `components/foundation/info-fenster/SeitenInfo.tsx`); das Tutorial kann dieselben Texte importieren
 * (`SEITEN_INFO`, `seitenInfoFuer`). Reine Daten, kein React, keine Spielstandabhängigkeit.
 *
 * Auszeichnung in den Texten: `**fett**`. Mehrspieler-Hinweise stehen hier als Regel (gilt für jedes Team gleich);
 * eine Statuszeile auf der Seite bleibt nur, wenn der Bereich tatsächlich delegiert ist.
 *
 * Das Vorstandsgespräch (`office.gespraech`, 13.12.) steht hier ebenfalls; die Vorstandsseite selbst bleibt ohne Info-Fenster.
 */

export type InfoAbschnitt = {
  readonly titel: string;
  /** Fließtext, ein Eintrag je Absatz. */
  readonly absaetze?: readonly string[];
  /** Kurze Einzelregeln als Liste. */
  readonly punkte?: readonly string[];
};

export type SeitenInfoInhalt = {
  readonly titel: string;
  readonly abschnitte: readonly InfoAbschnitt[];
};

export const SEITEN_INFO = {
  "office.gespraech": {
    titel: "Vorstandsgespräch: so antwortet der Vorstand",
    abschnitte: [
      {
        titel: "So antwortet er",
        absaetze: [
          "**Dein Gewicht gegen den Preis.** Das Gewicht ist dein Vertrauen mal 1,25 (ältere Spielstände: mal zwei) plus die Punkte deiner Gegenleistungen. Reicht es, stimmt er zu. Reicht es knapp nicht, macht er einen Gegenvorschlag mit der kleinsten passenden Gegenleistung. Nur wenn es weit daneben liegt, lehnt er ab.",
        ],
      },
      {
        titel: "Wann du sprechen kannst",
        punkte: [
          "**Zwei Gespräche je Saison.** Zustimmung und angenommener Gegenvorschlag verbrauchen eines, Ablehnung und gesperrte Bitten nicht.",
          "**Ein Zweites Gespräch abzugeben** kostet ein späteres Gespräch dieser Saison.",
          "**Ziele tauschen geht immer:** es gibt stets drei Ersatzangebote, nie „kein Ersatz“.",
          "**„Vorstandsforderungen ohne Änderung akzeptieren“** schließt das Gespräch: kein Vertrauen, kein verbrauchtes Gespräch, alles bleibt wie es ist.",
        ],
      },
      {
        titel: "Die drei Charaktere",
        punkte: [
          "**Antreiber:** liebt Ehrgeiz, höhere Latten und Zusatzziele.",
          "**Kaufmann:** liebt Zahlen, Bindung und Vertrauen in der Bilanz.",
          "**Kassenwart:** liebt eingefrorenes Gehaltsbudget und Ruhe.",
        ],
      },
      {
        titel: "Was nie zur Debatte steht",
        punkte: [
          "**Keine Geldstrafen.** Der Vorstand gibt nur weniger Budget frei.",
          "**Verkaufen bleibt immer erlaubt.** Das Einfrieren des Gehaltsbudgets ist weich: Umschichten kostet dann 0,3 Vertrauen.",
        ],
      },
      {
        titel: "Mehrspieler",
        absaetze: ["**Je Team getrennt.** Jedes Team führt sein eigenes Gespräch; die KI rechnet mit denselben Regeln."],
      },
    ],
  },
  "office.praemien": {
    titel: "Prämien: so funktioniert es",
    abschnitte: [
      {
        titel: "Regeln",
        punkte: [
          "**Zahlt aus dem Gehaltstopf.** Die Freigabe des Vorstands gilt auch hier, hart.",
          "**Nur wer spielt, verdient.** Verletzte sind nicht einsetzbar und bekommen keine Siegprämie.",
          "**Gebucht je Spieltag.** Wie Gehalt und Sponsor-Rate.",
        ],
      },
      {
        titel: "Moral, nicht Leistung",
        absaetze: [
          "**Prämien bewegen die Moral, nie direkt die Leistung.** Die Moral wirkt wie heute über Form und Moral auf die Eignung; die Rangtreue der Disziplinen bleibt unberührt.",
        ],
      },
      {
        titel: "Mehrspieler",
        absaetze: [
          "**Je Team getrennt.** Jedes Team legt seine Prämien selbst fest. Die KI nutzt Prämien noch nicht.",
        ],
      },
    ],
  },

  finanzen: {
    titel: "Finanzen: Regeln und Herkunft der Zahlen",
    abschnitte: [
      {
        titel: "Gezeigt = gebucht",
        absaetze: ["Die Zahlen auf dieser Seite stehen genau so im Kontoauszug und in der GuV. Es gibt keine zweite Rechnung."],
      },
      {
        titel: "Die Sperre des Vorstands",
        absaetze: [
          "Die Sperre ist hart und gilt für jeden Kauf, jeden Vertrag und jedes Gebäude, für Mensch und KI gleich.",
          "Der Vorstand nimmt nichts weg: Das Geld bleibt auf dem Konto, nur ein Teil davon ist ausgebbar. Über dem Budget gibt es keine neuen Käufe mit Ablöse, aber auch keinen Zwangsverkauf. Eigene Spieler verlängern und Vertragslose holen geht in neuen Spielen immer.",
          "In Saison 1 gibt der Vorstand beide Budgets voll frei. Sein Urteil kommt nach der ersten Saison.",
        ],
      },
    ],
  },

  sponsoren: {
    titel: "Sponsoren: Vertragsarten, Passung, Laufzeit",
    abschnitte: [
      {
        titel: "Drei Vertragsarten, eine Marke",
        absaetze: [
          "Alle zahlen bei Erwartungsrang fast dasselbe. Sie unterscheiden sich darin, wie stark jeder Tabellenplatz zählt: Fest ×0,5, Leistung ×1, Prämie ×1,5.",
        ],
      },
      {
        titel: "Passung",
        absaetze: [
          "Es gibt keine Seltenheitsstufen mehr. Die Passung (±5 %) hebt oder senkt den Grundbetrag leicht und stammt zu zwei Dritteln aus der Beliebtheit deines Kaders, zu einem Drittel aus der Treue zur Marke. Über die Liga ist sie neutral.",
        ],
      },
      {
        titel: "Laufzeit",
        absaetze: [
          "Vertragsart und Marke sind für die Laufzeit fest. Treuebonus +1 C im zweiten, +2 C im dritten Jahr. Der Erwartungsrang wird jede Saison neu gesetzt.",
        ],
      },
    ],
  },

  marketing: {
    titel: "Marketing: Fans, Fanfarbe und ihre Regeln",
    abschnitte: [
      {
        titel: "Deine Aktion",
        absaetze: [
          "Alle vier Spieltage wählst du höchstens eine Aktion. Jede bringt etwas und kostet woanders. Manche gibt es nur nach einem Anlass.",
          "Was Klubs damit zusätzlich holen, zahlen alle aus dem Werbetopf der Liga. Am Ende des Abschnitts wird ausgeglichen.",
        ],
      },
      {
        titel: "So gewinnst du Fans",
        absaetze: [
          "Besser abschneiden, als dein Kader erwarten lässt. Siege und Serien. Beliebte Spieler holen und halten. Am Saisonende zählen Platz, Titel und Aufstieg.",
          "Ohne Anlass kehren die Fans langsam zur Stammkundschaft zurück.",
        ],
      },
      {
        titel: "Farbe der Fans",
        absaetze: [
          "Die Farbe driftet beim Saisonwechsel mit deinem Kader und deinem Erfolg und wirkt als Farb-Glied der Passung (höchstens ±5 %).",
        ],
      },
      {
        titel: "Die Regel",
        absaetze: [
          "Beim Saisonwechsel wandert jede Farbe ein Stück zum Ziel: je zur Hälfte der Anteil der Klassenfarben im Kader und der Anteil deiner Punkte nach Disziplinfarbe. Der Schritt ist 10 % (Saisonziel verfehlt), 15 % (erreicht) oder 20 % (Titel oder Farb-Meister).",
          "Keine Farbe entfernt sich mehr als 6 Punkte vom Startwert, die Summe bleibt 20. Ein Fanprofil kippt nicht in einer Saison.",
        ],
      },
    ],
  },

  merkliste: {
    titel: "Merkliste: wofür sie da ist",
    abschnitte: [
      {
        titel: "Was gemerkte Teams bewirken",
        absaetze: ["Gemerkte Teams stehen zusätzlich zu den menschlich geführten vor jedem Spieltag in der Arena."],
      },
      {
        titel: "Mehrspieler",
        absaetze: ["Die Liste gehört dir allein. Jeder Manager führt seine eigene."],
      },
    ],
  },

  transfermarkt: {
    titel: "Transfermarkt: Regeln zu Kauf und Verkauf",
    abschnitte: [
      {
        titel: "Verkaufen",
        absaetze: [
          "Verkaufen ist immer erlaubt, auch unter Marktwert. Ob es sich lohnt, zeigt die Spalte rechts im Verkaufsfenster: Erlös, frei werdendes Gehalt und die Lücke im Kader.",
          "Fällt der Kader unter die Pflichtgröße, wird im selben Fenster nachgekauft.",
        ],
      },
      {
        titel: "Scouting-Nebel",
        absaetze: ["Fremde Werte stehen als Stufen: 10er ungescoutet, 5er beobachtet, exakt erst gescoutet. Den Marktwert Fremder siehst du in neuen Spielen nur als Spanne."],
      },
    ],
  },

  "team.tiefe": {
    titel: "Tiefe: wie „fähig“ gemessen wird",
    abschnitte: [
      {
        titel: "Fähig",
        absaetze: [
          "„Fähig“ misst gegen den Liga-Schnitt der Disziplin (80 % des Einsatzschnitts aller Teams), nicht gegen eine feste Zahl.",
          "Fremde Teams: Eignung nur in den Stufen, die du erkundet hast.",
        ],
      },
    ],
  },

  "einsatzliste.gegner": {
    titel: "Gegner-Blick: so liest du ihn",
    abschnitte: [
      {
        titel: "Formkarten",
        absaetze: ["Ungespielte Pluskarten verfallen am Saisonende. Wer viel übrig hat, kann noch zulegen, verschenkt aber Punkte, wenn er sie nicht einsetzt."],
      },
      {
        titel: "Eignung der Gegner",
        absaetze: ["Gezeigt wird die rohe Disziplin-Eignung, nicht der Platzwert mit Rolle und Einsatz. Grau heißt: innerhalb der Unsicherheit."],
      },
      {
        titel: "Gruppen-Disziplinen",
        absaetze: ["In Gruppen-Disziplinen zählt die Platzierung unter vier Teams, nicht das direkte Duell. Die Gegner sind Schätzungen aus ihrem Kader."],
      },
    ],
  },
} as const satisfies Record<string, SeitenInfoInhalt>;

export type SeitenInfoId = keyof typeof SEITEN_INFO;

export function seitenInfoFuer(id: SeitenInfoId): SeitenInfoInhalt {
  return SEITEN_INFO[id];
}
