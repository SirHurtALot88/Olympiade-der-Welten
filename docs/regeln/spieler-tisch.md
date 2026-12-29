# Am Tisch mit dem Spieler (Teil `spieler-tisch`, „Lebendige Welt“ Schritt 6a, 28.12.)

Verlängern über mehrere Runden. Code: `lib/contracts/spieler-tisch-kern.ts` (Gespräch, rein), `spieler-tisch.ts` (Anschluss).
**Teil a ist nur der Rechenkern.** Der Teilname steht in `MENSCHEN_NACHRUESTBAR`, aber noch NICHT in `MENSCHEN_TEILE`: die Oberfläche
(6b) trägt ihn ein, sobald man damit spielen kann. Bis dahin ändert sich in keinem Spiel etwas. Rückweg danach `OLY_MENSCHEN_AUS=spieler-tisch`.

Chris, 28.12.: „rtragspoker am Tisch: mehrere Runden mit dem Spieler, und andere Klubs bieten mit. […] das finde ich halt cool wenn
auslands und eigene clubs noch mit im rennen sind wenn sie wirklich interesse haben, keine sinnlosen angebote. die welt soll da gut
zusammenhängen was auch scouting und effektive performance etc angeht“

## Regeln (Zahlen sind Vorschläge, ungemessen: `SPIELER_TISCH`)

- **Nichts doppelt:** Forderung, Alter mal Laufzeit, Rolle und Klauseln, Zwei Ja, Moral, Vorstand und „ein Star, der nachgibt, bindet sich nur 1 bis 2
  Saisons“ rechnet die bestehende Verlängerung. Unterschrieben wird mit `applyContractRenewalAction` (gezeigt = gebucht).
- **Geduld 5.** Zu wenig geboten kostet 1, weit darunter 2, weniger als schon einmal in dieser Saison 2. Bei 0 ist Schluss, er redet erst im Sommer wieder.
- **Ein Gespräch je Fenster:** Herbst (bis Spieltag 9), Winter (10, 11), Frühjahr (ab 12), Sommer. Neues Fenster, neue Geduld; höchstes Gebot und Verlauf bleiben.
- **Genannt ist genannt:** seine Gegenzahl gilt für dieses Paket (Laufzeit, Form, Rolle, Klauseln) im Fenster, auch wenn die Forderung steigt; er sagt
  dazu ja, und die Zahl geht als `genannteForderungGehalt` durch Vorschau und Unterschrift. Er nennt nie eine Zahl unter seinem Gehaltsboden (`gehaltsBoden`).
- **Volle Forderung ist immer eine Zusage**, für Mensch und KI. Ein Wunsch nach anderen Konditionen steht in `wunsch` und ist keine Bedingung.
- **Mehr Geld dreht ein Nein nie:** ab voller Forderung prüft sein Ja oder Nein das echte Gebot.
- **Star-Preis:** auch der KI-Klub bekommt über 2 Saisons keinen Nachlass auf die Forderung (`contract-negotiation-preview.ts`). Das gilt ohne diesen
  Teil, überall wo `alterLaufzeitRegel` gilt (neue Spiele), bei Verlängerung und Kauf.
- **Nein immer mit Grund** (Zwei-Ja-Satz, Stimmung, Geduld). Er darf trotz fairem Angebot nein sagen.
- **Klub-Hindernisse** (Kasse, Vorstand, Mindestlaufzeit) kosten keine Geduld und schreiben nichts.
- **Nicht ausnutzbar:** Lesen schreibt nie; Neuladen und Abbrechen ändern nichts; jede Antwort wird gemerkt, bevor sie zurückgeht.
- **KI:** `spielerTischEinZug` legt die volle Forderung hin, dieselbe Funktion wie beim Menschen. Die laufenden KI-Wege sind noch nicht umgestellt
  (sie bieten schon heute die Forderung aus derselben Vorschau).
- **Speicher:** `seasonState.spielerTisch` je `teamId|playerId`, nur laufende Saison, höchstens 12 Runden je Spieler.

## Offen

- **Interessenten (Schritt 7):** `interessentenFuer` liefert heute immer eine leere Liste. Festgelegt ist: unter das beste echte Angebot geht er nicht.
- **Gültigkeit eines Angebots** („nur heute“, „3 Spieltage“, „bis Saisonende“), das letzte Gespräch und sinkende Preise ohne Angebot: Schritt 7.
- **6b:** Tisch-Oberfläche, Route (Rechte über `authorizeServerRoomWrite`), bisheriges Verlängerungsfenster für Menschen auf den Tisch lenken.
- Probe: `OLY_APP_SQLITE_PATH=<Kopie unter /tmp> npx tsx scripts/probe-spieler-tisch.ts` (schreibt in die Kopie).
