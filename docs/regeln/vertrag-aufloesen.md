# Vertrag auflösen geht immer (Stempel `vertragAufloesen`, 22.12.)

**Chris, wörtlich (22.12.):** „Vertrag auflösen geht immer, restlichen spieltage + vertragsjahre werden dann ausbezhalt“

**Chris, wörtlich (22.12.), zur Höhe:** „also im grunde hat der spieler das recht seinen kompletten vertrag ausbezahlt zu bekommen, sagen wir mal der standard wäre 80% dann wird es etwas günstiger die hälfte war darauf bezogen wenn er zur mitte der saison entlassen wird mit 0,5 seasons restlaufzeit quasi Laufzeit müsste also Als Datum Dort stehen Vertrag bis einsch. S1 und nicht eine 1 das wäre irreführend
Wenn er 4 Jahre vertrag hat müsste man 4 Jahre zahlen, aber sagen wir davon dann 80% dafür ist er sofort freigestellt“

## Regel
- **Wann:** jederzeit, für Mensch und KI, auch ausserhalb der Transferfenster und mit leerer Kasse. Gesperrt nur, solange die Saisonwechsel-Buchung selbst läuft.
- **Höhe:** 80 % (`ABFINDUNG_ANTEIL_AUFLOESUNG`, `lib/schatten/schatten-parameter.ts`, die eine Zahl) des gesamten restlichen Gehalts: Gehalt × offene Spieltage dieser Saison, dazu jedes weitere Vertragsjahr mit seiner echten Jahresrate aus dem Zahlungsplan. Kein Mindestbetrag mehr (das „halbe Jahr mindestens“ und die 50 % entfallen). Der Spieler ist sofort frei.
- **Zahlung:** reicht die Kasse, wird alles sofort gezahlt. Sonst läuft die **ganze** Summe in Raten je Spieltag: je Spielzeit ihr Betrag, gleichmässig auf die noch offenen Spieltage. Eine Rate ist nie höher als das Gehalt je Spieltag; die Kasse darf dabei ins Minus gehen (wie beim Gehalt).
- **Raten sind eine feste Ausgabe:** Kontoauszug (Zeile je Spieltag), Prognose (Finanzseite und erwartete Spieltagsbuchung), Kreditprüfung (offene Raten der Saison gehen von den Planeinnahmen ab), Gehalts-Obergrenze der KI (Fixkosten).
- **Sperre danach:** wer aufgelöst wird, ist bis zum Fenster der nächsten Saison NUR für den alten Klub gesperrt, alle anderen dürfen ihn sofort holen (Chris 22.12., `transfer-sold-cooldown.ts`, Details `vereinslos-sofort.md`).
- **Mindestkader:** die Auflösung wird nie gesperrt. Menschen sehen im Dialog eine Warnung; die KI füllt über den vorhandenen Mindestkader-Weg auf.
- **Wege:** Knopf „Vertrag auflösen“ (Verkaufsfenster und Transfermarkt „Mein Kader“), Abgabe an den freien Markt ohne Käufer (`abgabe-aufloesung.md`), KI-Verkaufsrunden. Alle lesen `aufloesungsKostenFuer` (`lib/market/abgabe-aufloesung.ts`): gezeigt = gebucht = von der KI abgewogen.
- **Auflösung auf Spielerwunsch** (`aufloesung-ohne-marktwert.md`): Betrag wie bisher (nicht erlassener Rest), aber nie mehr an der Kasse gesperrt, sondern in Raten.
- **Ausland:** ein Abgang an den freien Pool kostet dieselben 80 % (`abfindungAnteilFuer`), dort weiter je Saison gerechnet und ohne Raten (die Klubs durften schon immer ins Minus).

## Stempel und Rückweg
`seasonState.vertragAufloesen` (`lib/resolve/vertrag-aufloesen.ts`): **nur neue Spiele**. Rückweg `OLY_VERTRAG_AUFLOESEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`, nur Server. Schon vereinbarte Raten (`seasonState.abfindungsRaten`) laufen in jedem Fall weiter. Raten gibt es nur mit Finanzen je Spieltag (sonst sofort). Wirkt nicht auf die Wertung.

## Offen
- Die Wirkung auf KI-Kassen und Kaderumschlag ist nicht gemessen (Messlauf nur nach Chris' Ja).
- Die Ansicht „Vertrag bis einschliesslich Saison N“ ausserhalb dieses Dialogs baut der Thread zur Laufzeit-Anzeige.
