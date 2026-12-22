# Vorvertrag bei auslaufenden Verträgen (Stempel `vorvertrag`, 22.12.)

Chris, 22.12.: „wenn ein Vertrag ausläuft und ein anderer Club zeigt Interesse und einigt sich mit einem Spieler an Spieltag 16, dann hat der ja noch einen Club. Aber
wir wissen ja, dass er ausläuft und das heißt, er kann den Spieler dann direkt ansprechen und mit dem Spieler verhandeln. Der muss ja nicht mehr mit dem Club verhandeln.
Und dann kann der Spieler sich entscheiden, wenn er noch ein Angebot von seinem eigenen Club oder anderen kriegt, welches Angebot nehme ich an.“
„Sondern der ist nur auf dem Transfermarkt, wenn sein Vertrag ausgelaufen ist, zum Saisonende.“

## Ablauf

- **Wer:** Spieler im Kader mit Restlaufzeit 1, nicht in der letzten Karrieresaison, noch ohne Zusage.
- **Keine Ablöse mehr:** auf Spieler im letzten Vertragsjahr gibt es kein Angebot an den Klub (`nurNochAbloesefrei`), auch vor der Saisonmitte nicht.
- **Ausnahme mit `normalPreis` (neue Spiele, 22.12.):** bis einschließlich Winterfenster (und im Fenster zum Saisonwechsel) geht beides: Sofortkauf gegen kleine Ablöse (Mitte rund 50 % des Marktwerts, neuer Vertrag mit dem Käufer) oder Vorvertrag ablösefrei. Nach dem Winterfenster und nach einer Zusage nur noch Vorvertrag. Chris, 22.12.: „Direkter Kauf ist super wichtig … Der Spieler wechselt dann ja zur Saisonmitte oder zum Saisonende sofort zum anderen Club.“
- **Wann:** ab gebuchter Saisonmitte (bei 20 Spieltagen ab Spieltag 11) bis zum letzten gebuchten Spieltag.
- **Angebot:** Gehalt und Laufzeit direkt an den Spieler, keine Ablöse, der alte Klub wird nicht gefragt. Angeboten werden kann nur, was er annehmen würde (Verdikt der
  bestehenden Verhandlung). Handgeld nach der Handgeld-Regel für Vertragslose, gebucht beim Wechsel. Gehaltssperre des Vorstands auf die
  nächste Saison gerechnet: weiterlaufende Verträge + Vorverträge + Angebot ≤ heutiges Gehaltsbudget. Höchstens 3 offene je Team.
- **Extra-Handgeld und Nachbessern** (Stempel `handgeldAufschlag`): siehe `handgeld.md`. Andere Bieter werden im Kasten und im Postfach genannt.
- **Entscheidung:** nach 2 Spieltagsabschlüssen, spätestens vor dem letzten Spieltag. Punkte = Wechselwille + 200 × (Gehalt / Marktgehalt − 1); höchste gewinnen.
- **Eigener Klub:** Mensch verlängert wie gewohnt. Liegt sein Angebot in den Punkten unter dem besten fremden, ist die Verlängerung gesperrt („mehr Gehalt nötig“),
  nach einer Zusage ganz. Draft-Picks dürfen bei fremden Angeboten auch in Saison 1 verlängert werden. KI-Klubs bieten ihre normale Verlängerung dagegen.
- **Wechsel:** im Vertrags-Tick am Saisonende direkt ins neue Team, ohne Ablöse, nie vereinslos. Wer zugesagt hat, kann nicht mehr verkauft werden.
- **Ohne Zusage:** wie bisher (Verlängern oder Vertragsende, dann ablösefrei am Markt, `vereinslosAbloese`).
- **Auslandsklubs:** ihre Angebotswelle spricht auslaufende Spieler direkt an (nur mit mindestens dem heutigen Gehalt) statt eine Ablöse zu bieten.
- **KI-Teams:** je Abschluss etwa jedes dritte, höchstens ein neues und zwei offene Angebote.
- **Alter** (`vorvertrag-alter.ts`): KI-Klubs zahlen ab 30 weniger über Marktgehalt (ab 35 höchstens 0,95-fach, im Abbau nochmal 10 % weniger) und binden sich kürzer
  (ab 32 bzw. im Abbau 2 Saisons, ab 35 eine). Auslandsklubs kürzen die Laufzeit ebenso.
- **Postfach:** eigener umworbener Spieler steht unter „Handeln“, alle Gebote in einer Meldung mit Frist, hält den Spieltag nie auf; danach Zusage bzw. Absage.

Zahlen (`VORVERTRAG` in `lib/market/vorvertrag-lesen.ts`) sind ungemessene Vorschläge.

## Nicht gebaut

- Eigene Teams sprechen keine auslaufenden Spieler **bei Auslandsklubs** an (Kauf im Ausland ist ein eigener Auftrag).
- Kein Kaderrollen-Gespräch im Vorvertrag.

## Technik

Nur neue Spiele. Rückweg `OLY_VORVERTRAG=alt`, Notbremse `alt-sofort`. Vorgänge in `seasonState.vorvertraege`. Code: `lib/market/vorvertrag.ts` (Angebot, Entscheidung, KI),
`vorvertrag-vollzug.ts` (Tick), `vorvertrag-lesen.ts` (Fragen), Test `tests/vorvertrag.test.ts`.
