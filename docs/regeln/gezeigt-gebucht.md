# Gezeigt = gebucht

Chris, 01.01.: „D-P 0 Pkt? Warum?“ (Battlefield, Saison 1, Spieltag 5: im Bild gewann D-P, gebucht wurde Platz 3.)

## Regel
Was die Arena zeigt, ist genau das, was gebucht wird. Beide Seiten bekommen dieselben Angaben: Kader, Aufstellung, Saat, Mutatoren **und den
ganzen Regel-Umschlag** (`formatByDisciplineId`). Ein neues Umschlag-Feld gilt erst als fertig, wenn es in allen Wegen ankommt:

| Weg | Datei |
|---|---|
| Arena (beide Disziplinen des Tages, Umschlag „alle“) | `FoundationBattleArenaHost.tsx` |
| Buchung: Duelle | `bereiteFixturesVor`, `arena-node-runner.ts` |
| Buchung: Takeshi und Staffel | `bahnPodFormatUmschlag` |
| Buchung: Battlefield und Mini-Deathmatch | `lib/battle/pod-format-umschlag.ts` |
| Eingabe-Hash (verwirft veraltete Vorberechnungen) | `arena-eingabe-hash.ts` |

Zwei Disziplinen dürfen im Umschlag nicht dasselbe Feld mit verschiedenen Werten füllen: unter „alle“ gewinnt das letzte.

## Was am 02.01. gefunden wurde
- **Battlefield, Mini-Deathmatch:** seit dem Kampfart-Nachtrag (30.12.) kannte nur die Arena die Kampfart der neuen Figuren. Die Buchung bekam gar
  keinen Umschlag. Stempel `podKampfart`, Schalter `OLY_POD_KAMPFART`, Rückweg `=alt`. Laufende Spielstände wechseln ab dem nächsten nicht gebuchten
  Spieltag. Gebuchte Spieltage bleiben, wie sie sind; ihre Wiedergabe lässt die Kampfart weg und endet wie gebucht. Ausnahme: stand am selben Tag
  TDM oder I-Spy, bleibt sie drin, dann kann die alte Wiedergabe abweichen.
- **Zeitfahren:** `schiri` ist im Einzel-Umschlag „neu“, unter „alle“ überschreibt das TDM es mit „an“. In der Arena pfiff deshalb kein Schiri, in der
  Buchung schon (Zehntel Unterschied). Der Motor nimmt jetzt beide Werte. Reine Anzeige, kein Stempel.

## Fehlt das Arena-Spiel
Chris, 02.01.: „ich hatte, glaube ich, irgendeine Disziplin, die immer noch sofort berechnet wurde, ohne dass ich in eine Arena oder so gekommen bin“.
Alle 20 Disziplinen haben ein Spiel im Bild. Liegt es beim Öffnen nicht vor, holt die Arena es erst zweimal still nach (2 s, 5 s). Danach ist
„Arena erneut laden“ der Hauptknopf (rechnet das Spiel neu), „Ohne Spiel werten“ steht daneben. Nie wieder nur ein Wertungsknopf
(`arena-lade-zustand.ts`).

## Prüfen
- Test über alle 20 Disziplinen: `tests/arena-gezeigt-gleich-gebucht.test.ts`.
- An einer Kopie des Spielstands: `OLY_APP_SQLITE_PATH=<Kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npx tsx scripts/pruefe-gezeigt-gebucht.ts <saveId> battlefield@matchday-11 10`
