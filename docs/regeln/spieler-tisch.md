# Am Tisch mit dem Spieler (Teil `spieler-tisch`, „Lebendige Welt“ Schritt 6, 28.12.)

Verlängern über mehrere Runden. Code: `lib/contracts/spieler-tisch-kern.ts` (Gespräch, rein), `spieler-tisch.ts` (Anschluss),
`spieler-tisch-ansicht.ts` / `-texte.ts`, Route `app/api/contracts/spieler-tisch`, Oberfläche `app/foundation/spieler-tisch`.
Der Teil steht in `MENSCHEN_TEILE` (neue Spiele) und `MENSCHEN_NACHRUESTBAR`. Rückweg `OLY_MENSCHEN_AUS=spieler-tisch`.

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

## Oberfläche (6b)

- **Gilt der Teil, verlängern Menschen nur am Tisch.** `/api/contracts/renewal` (Schreiben, Vorschau mit Gebot) und „Verlängerung vormerken“
  antworten `spieler_tisch_pflicht`; die restliche Vorschau kommt ohne Schwellen. Ist das Gespräch zu, lehnt auch
  `applyContractRenewalAction` ab (`spieler_tisch_beendet`), also auch Assistentin und Winterpause.
- **Zum Browser geht keine Schwelle**, keine „Zusage ab“-Zahl, keine Karrierejahre, kein Potenzial.
- **Doppelklick und zweiter Tab:** `bieten` braucht den Stand (`marke`), den man gesehen hat, sonst `stand_veraltet`.
- Liegt das Gebot genau auf der Forderung, gibt es nur „Einschlagen“.
- **Versprechen ist kein Hebel** am Tisch (nicht im Kern 6a).
- **Erwartete Rolle (nur mit diesem Teil, Tisch, Brief und Akte gleich, `erwarteteRolleImTeam`):** Rang nach der Stärke, die man sieht
  (OVR), Ego eine Stufe höher; wer ab 5 gewerteten Spieltagen mindestens jeden zweiten spielt, erwartet mindestens Rotation.

## Offen

- **Interessenten (Schritt 7):** `interessentenFuer` liefert heute immer eine leere Liste. Festgelegt ist: unter das beste echte Angebot geht er nicht.
- **Gültigkeit eines Angebots** („nur heute“, „3 Spieltage“, „bis Saisonende“), das letzte Gespräch und sinkende Preise ohne Angebot: Schritt 7.
- Probe: `OLY_APP_SQLITE_PATH=<Kopie unter /tmp> npx tsx scripts/probe-spieler-tisch.ts` (schreibt in die Kopie).

## Tempo (28.12.)

- Eine Runde ohne Unterschrift speichert nur `seasonState.spielerTisch` in die `game_metadata`-Zeile (`kleines-speichern.ts`, Feld `spielerTischNachtrag`; Rückweg `OLY_KLEINES_SPEICHERN=aus`). Die Speicher-Nummer zählt weiter, Neuladen und zwei Fenster schenken keine Geduld zurück. Erst die Unterschrift speichert voll.
- Die Tisch-Vorschau lässt die Rückschau (`verhandlungsInfo`, rund 150 ms je Vorschau) weg (`ohneRueckschau`); Zahlen der Verhandlung bleiben gleich.
- Gemessen am Server: Runde 0,2 bis 0,3 s (vorher 1,5 bis 2,8 s), Öffnen unter 0,15 s, erstes Öffnen nach Neustart 1,1 s (Spielstand laden), Unterschrift 1,3 s.

## Gehalt aus dem Gespräch (31.12.)

Chris, 31.12., wörtlich: „ich finde man sollte verhandeln und nicht direkt auf das ganze hoch gehen sondern normal in die verhandlungen rein gehen können!“

- Im Gespräch „Spieler will reden“ (S91) heißt die Antwort für Menschen **„Gehalt verhandeln“** und öffnet diesen Tisch (`lib/contracts/spieler-tisch-gehalt.ts`). Verhandelt wird **nur das Gehalt**, zwischen heute und seinem Wunsch; der Vertrag läuft weiter wie bisher.
- Seine Forderung ist der Wunsch aus dem Brief (gedeckelt, `menschen.md` „Wann ein Gehalt zählt“). Wie weit er nachgibt (Vorschläge, ungemessen, `GEHALTS_NACHGEBEN`): Boden ist, was er bei einer **normalen Verlängerung** am Tisch verlangen würde (sonst zahlte man hier mehr als bei einem neuen Vertrag), Söldner halten darüber 35 % bis zum Wunsch fest, ruhige und treue nichts, sonst 15 %; liegt die normale Forderung nicht tiefer, gilt ab 90 / 60 / 75 % der Lücke zwischen heute und Wunsch. Mindestens 20 % der Lücke gibt es immer. Er kommt je Runde bis zur Mitte entgegen; unter der Hälfte des Wegs zu seiner Schwelle ist es frech und kostet zwei Geduldspunkte. Geduld, genannte Zahl und Kosten je Runde kommen aus `spieler-tisch-kern.ts`; das Gespräch hat einen Geduldsvorrat, auch über Spieltage.
- **Anzeige „Wo ihr steht“** (alle Tisch-Gespräche, statt der Linien-Grafik; Chris 31.12.: „keine gute grafik“): eine Skala, deine Angebote von links, die Forderung von rechts, die Lücke beschriftet, frühere Runden blass.
- **Einigung:** Antwort „gehalt“ mit dem ausgehandelten Betrag, Moral wie bei voller Zahlung, in dieser Saison fragt er nicht noch einmal nach Gehalt.
- **Er steht auf:** wird wie „Nein sagen“ gebucht (nie härter), am Brief steht „Keine Einigung“.
- **Zurück:** nichts gebucht, das Gespräch bleibt offen; ohne Antwort gilt am Fristende „Später klären“.
- KI-Klubs verhandeln nicht: sie zahlen die volle Forderung oder antworten anders wie bisher.
