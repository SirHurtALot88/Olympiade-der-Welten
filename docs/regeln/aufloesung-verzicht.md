# Auflösen mit Verzicht (Teil `verzicht` der Spur Menschen, 28.12.)

**Chris (28.12.):** 80 % Restgehalt bleibt der Standard. Verzicht nur, wenn er den Klub mag, aber nicht zufrieden ist oder kaum spielt, oder wenn er dringend spielen will. Wer nur sauer ist, schenkt nichts.

## Regel
Eine Funktion: `aufloesungMitVerzicht` (`lib/market/aufloesung-verzicht.ts`). Vorschau, Buchung, Spielerwunsch-Angebot, Vormerkung und KI lesen sie; gezeigt = gebucht.

| Lage | Bedingung | Verzicht |
|---|---|---|
| mag den Klub | Klub-Verhältnis ab 12, oder LOY ab 63 nach einer Saison ohne Groll; dazu Moral unter 45 oder Einsätze unter 25 % | Anteil nach Moral und Charakter (15 bis 75 %, `resolveDissolutionWaiverShare`) |
| will spielen, neuer Klub wartet | spielt kaum und (EHR ab 55, höchstens 23 Jahre oder Moral unter 45); ein Klub will ihn und er würde Ja sagen | derselbe Anteil, je Spielzeit höchstens das Gehalt beim neuen Klub |
| sauer | Moral unter 45, mag den Klub nicht | nichts |
| zufrieden | Moral ab 60 und spielt | nichts, er will nicht weg |

Ein verletzter Spieler zählt nicht als „spielt kaum“. Wessen Angebot abgelehnt wurde, der verzichtet in derselben Saison auf nichts.

Ein neuer Klub wird nie erfunden: offenes Auslandsangebot, Vorvertrag, lebendes Angebot, KI-Gebot oder ein Wunsch im Klub-Plan, den der Klub jetzt zahlen kann.

## Spielerwunsch
Mit der Regel bietet nur an, wer auch nachlässt (auch über Moral 34). Wer nur sauer ist, macht kein Angebot. Ablehnen kostet 5 Moral, wenn er den Klub mag, sonst 20 wie bisher.

## Stempel und Rückweg
Teil `verzicht` in `menschenRegel` (neue Spiele, nachrüstbar am Saisonwechsel), Rückweg `OLY_MENSCHEN_AUS=verzicht`. Wirkt nur mit `vertragAufloesen` und `aufloesungOhneMarktwert`. Es gibt nie Erlös, Raten bleiben wie sie sind, nichts wird zusätzlich gespeichert. Wirkt nicht auf die Wertung.

## Offen
Die Zahlen sind ungemessene Vorschläge. Das Profil zeigt den Standardbetrag mit Hinweis. Die Planung der KI-Kaderrechnung (`organic-squad`) rechnet vorsichtig mit dem Standard, gebucht wird der Betrag nach Verzicht.
