# Auflösen mit Verzicht (Teil `verzicht` der Spur Menschen, 28.12.)

**Chris (28.12.):** 80 % Restgehalt bleibt der Standard. Verzicht nur, wenn er den Klub mag, aber nicht zufrieden ist oder kaum spielt, oder wenn er dringend spielen will. Wer nur sauer ist, schenkt nichts.

## Regel
Eine Funktion: `aufloesungMitVerzicht` (`lib/market/aufloesung-verzicht.ts`). Vorschau, Buchung, Spielerwunsch-Angebot, Vormerkung und KI lesen sie; gezeigt = gebucht.

| Lage | Bedingung | Verzicht |
|---|---|---|
| zufrieden | Moral ab 60, auch auf der Bank | nichts, er will nicht weg |
| will spielen, neuer Klub wartet | Moral unter 45 **und** unter 25 % Einsätze, erst ab der halben Saison (mindestens 5 Spieltage); ein Klub will ihn und er würde Ja sagen | Anteil nach Moral und Charakter (15 bis 75 %, `resolveDissolutionWaiverShare`), je Spielzeit höchstens das Gehalt beim neuen Klub |
| mag den Klub | Moral unter 45; Klub-Verhältnis ab 12, oder LOY ab 63 nach einer Saison ohne Groll | derselbe Anteil |
| sauer | Moral unter 45, mag den Klub nicht, kein Klub wartet | nichts |

Einsätze zählen nur aus dieser Saison (`einsaetzeDieserSaison`, Formverlauf), nie der Laufbahn-Zähler `appearances`. Ein verletzter Spieler zählt nicht als „spielt kaum“. Wessen Angebot abgelehnt wurde, der verzichtet in derselben Saison auf nichts.

Ein neuer Klub wird nie erfunden: offenes Auslandsangebot, Vorvertrag, lebendes Angebot, KI-Gebot oder ein Wunsch im Klub-Plan, den der Klub jetzt zahlen kann. Klubs aus Klub-Plan und KI-Geboten werden nicht beim Namen genannt.

Der Browser kennt den Klub-Plan nicht: der Server legt die Antworten für die geführten Teams in den ausgelieferten Stand (`lib/market/verzicht-stand.ts`), gespeichert wird das nie.

## Spielerwunsch
Mit der Regel bietet nur an, wer auch nachlässt (auch über Moral 34). Wer nur sauer ist, macht kein Angebot. Ablehnen kostet 5 Moral, wenn er den Klub mag, sonst 20 wie bisher.

## Stempel und Rückweg
Teil `verzicht` in `menschenRegel` (neue Spiele, nachrüstbar am Saisonwechsel), Rückweg `OLY_MENSCHEN_AUS=verzicht`. Wirkt nur mit `vertragAufloesen` und `aufloesungOhneMarktwert`. Es gibt nie Erlös, Raten bleiben wie sie sind, nichts wird zusätzlich gespeichert. Wirkt nicht auf die Wertung.

## Offen
Die Zahlen sind ungemessene Vorschläge. Das Profil zeigt den Standardbetrag mit Hinweis. Die Planung der KI-Kaderrechnung (`organic-squad`) rechnet vorsichtig mit dem Standard, gebucht wird der Betrag nach Verzicht.
