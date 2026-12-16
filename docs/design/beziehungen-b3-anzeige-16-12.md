# Beziehungen B3: Anzeige in Spielerakte und Aufstellung (16.12.)

Scheibe B3 des Konzepts `beziehungen-15-12.md` (Abschnitt 6). **Reine Anzeige**, keine Wertungsänderung, keine Messläufe. Der Fingerabdruck der Wertung bleibt gleich (es wird nur gelesen).

## Was neu ist
- `lib/beziehungen/beziehungen-anzeige.ts`: baut aus `seasonState.spielerBeziehungen` die Zeilen für die Akte (`beziehungenAnzeigeFuer`) und den Zusammenhalt einer Aufstellung (`zusammenhaltFuer`). Ohne Stand (Regel aus) liefern beide `null`, die Oberfläche zeigt dann nichts.
- **Spielerakte:** neuer Reiter „Beziehungen“ (`app/foundation/spielerprofil/TabBeziehungen.tsx`, Id `relations`), nur sichtbar, wenn das Spiel Beziehungen führt (`sichtbareProfilReiter`). Bis zu drei Freunde und drei Rivalen (ab Bekannter +10 bzw. Reibung −10), je Zeile Porträt, Name, Team, **Stufe als Wort**, Stufenleiste, Narbe-Marke, ein Satz aus Tatsachen und die Gegenrichtung („Umgekehrt: Reibung“). Rechts „Sicht der anderen“ (wer den Spieler deutlich einschätzt, ohne Erwiderung). Unten die vier Feldwirkungen aus dem Mockup.
- **Aufstellung:** neuer Reiter „Zusammenhalt“ im Kontext-Blatt der Einsatzliste (`ZusammenhaltPanel.tsx`): Freundespaare, Reibung im Team, die Paare der gewählten Seite, „Was daraus folgt“, Hinweis „bleibt deine Entscheidung“.
- Bund in `#4da3ff` (sf-blau), nie gelb.

## Bewusst nicht gebaut (ehrlich)
- **Anlass-Satz und Zeitleiste „Große Ereignisse“:** der Stand speichert keinen Ereignis-Text. Gezeigt wird nur, was er weiß (Story-Geschwister, Narbe, gleiches Team, Gegenrichtung). Für den echten Anlass braucht es ein kleines, gedeckeltes Ereignis-Protokoll in der Buchung (Folge-Scheibe).
- **Bänder zwischen den Plätzen** auf dem Aufstellungsfeld (Mockup Reiter 2): nicht ohne Sicht in der echten, gewachsenen Einsatzliste gebaut; der Zusammenhalt steht im Kontext-Blatt.
- **„Stimmung durch Beziehungen“:** gehört zu B7 (nicht gebaut), wird deshalb nicht angezeigt.
- Transfermarkt-Hinweis und Inbox-Zeilen (B3-Rest).

## Nebel und Mehrspieler
Nicht voll gescouteter fremder Spieler (`hatNebel`): die Akte zeigt nur „verdeckt“, keine Namen, keine Stufen. Die Beziehung selbst liegt einmal in der Welt, gelesen wird nichts Team-spezifisches fest; kein `teams[0]`, kein „Chris“.

## Prüfung
`tests/beziehungen-anzeige.test.ts` (6 Tests). Sichtprüfung per Harness `scripts/aufnahme-beziehungen-b3.mjs` (echte Komponenten, Daten aus dem echten Kern) bei 1920×1080 und 2560×1440: Akte voll, leer, verdeckt, Zusammenhalt. Kein Seitenscroll, kein Überlauf. Der Harness zeigt nicht die echte Einsatzliste, nur das Blatt.
