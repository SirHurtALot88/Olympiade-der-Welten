# Verträge bis zur Saisonmitte entscheiden (Stempel `vertragsMitte`)

## Chris, 23.12., wörtlich

> „Ja, die KI plant zu kurz. Das musst du auf jeden Fall hinbekommen, dass die KI längerfristiger plant. Und vor allen Dingen im letzten Vertragsjahr. Meistens ist es ja so, dass Stars oder so potenziell vorher sogar schon verlängert werden und immer längere Verträge haben, sofern sie das akzeptieren und zufrieden in dem Team sind. […] Das heißt, es macht jetzt auch wenig Sinn, gerade in den großen Teams, wenn die 16, 17 Spieler haben, alle 5 Jahresverträge zu geben. […] spätestens zur Saisonmitte müsste man sich ja ein bisschen entscheiden, okay, welche Leute haben auf jeden Fall eine Zukunft, die Topstars vielleicht schon ein bisschen vorher verlängern oder so. Oder wenn man halt nicht an sie glaubt, dann eben nicht verlängern, weil das Problem ist sonst, dass ab der Saisonhälfte quasi nimmt […] die Ablöse, die du überhaupt noch für einen Spieler generieren könntest, […] immer weiter ab. Und wenn die Verträge auslaufen, dann ist halt der Spieler weg und dann musst du ihn ja auch erstmal ersetzen und das Budget dafür haben“

## Regel

Ergänzt `verlaengerung-plan.md` (verlängern in der Saison) und `laufzeit-plan.md` (Laufzeit nach Rolle, höchstens die Hälfte je Jahr). Gilt für KI-Teams und für Menschen-Teams mit delegiertem Bereich Verträge. Bei 20 Spieltagen:

| Wann | Was die KI tut |
|---|---|
| Spieltag 4 bis 6 | die sechs Wertvollsten im Kader: verlängern, wenn sie wollen und es passt |
| Spieltag 7 bis 9 | alle anderen im letzten Vertragsjahr; Ergänzungsspieler (ab Kaderplatz 10, keine Talente) kommen auf die Liste statt verlängert zu werden |
| gleich beim Nein | wer nicht verlängert wird, kommt auf die Transferliste (auch ein Star), damit bis zur Mitte Angebote eingehen |
| Spieltag 10 (Saisonmitte) | jeder noch offene Vertrag wird ein zweites Mal entschieden: verlängern, verkaufen oder auslaufen lassen |
| Spieltag 11 (Nachlese) | wer noch da ist, wird verlängert; ein Ergänzungsspieler nur, wenn kein freier Spieler zu bekommen ist, der mindestens so viel wert ist |
| Ende des Mitte-Fensters | Spielervermittler nur als letzter Ausweg, nach allen Angeboten aus Liga und Ausland |

Mit Saisonkalender (`saison-kalender.md`, Winterpause) läuft dieser letzte Ausweg nicht beim Spieltagsabschluss, sondern am Ende von Winterpausen-Woche 3.

- **Nicht auf die Liste** kommt, wen der Klub halten will und nur gerade nicht bezahlen kann, wenn die Jahresrechnung aufgeht (`kader-sicherung.md` verlängert dann am Saisonende), und wem nur ein Jahr angeboten würde (Alter).
- **Vermittler** nur, wenn alles zutrifft: kein Angebot liegt vor, der Kader trägt den Abgang (nie unter 12), ein Vertragsloser ist als Ersatz bezahlbar (mindestens 75 % des Marktwerts bei den sechs Besten, sonst 50 %; Gehalt höchstens 1,25-fach), und Erlös minus Ersatzkosten liegt über dem Leistungsverlust bis Saisonende (Marktwert-Abstand zum Ersatz mal Anteil der restlichen Spieltage). Nur KI-Teams, nie für Menschen. Die übrige Liste schickt auslaufende Spieler nicht mehr von selbst zum Vermittler.
- **Verkauf vereinbart:** wen der Klub schon abgegeben hat (angenommenes Angebot, Zusage, Vormerkung), verlängert er nicht mehr.
- **Gehaltsbudget:** die KI verlängert sich nicht weiter darüber hinaus. Eine Erhöhung geht nur, wenn die Gehaltssumme danach ins Budget passt oder nicht höher ist als vor den Verlängerungen dieser Saison. Sonst kommt der Spieler auf die Liste; die sechs Wertvollsten hält der Klub zurück und versucht es später noch einmal.
- **Laufzeit:** Ergänzungsspieler und Unsichere bekommen 2 Jahre (eine weitere Saison, höchstens 3), damit der Klub sie austauschen kann. Liegt die Wunschlänge über dem, was der Klub unterschreiben kann (Kasse eng: höchstens 3), verteilt er auf die höchste erlaubte Länge und eine Saison weniger; die Wertvollsten sind zuerst dran (`bandInReichweite`).
- Diese Regel betrifft nur das letzte Vertragsjahr. Vorzeitiges Verlängern bei längerer Restlaufzeit (Chris 23.12.: „man kann alle spieler vorverlängern“) ist ein eigener Bau.

## Erst fragen, dann verkaufen (28.12., Stempel `erstVerlaengern`)

Befund an zwei Testsaisons: von 14 Auslandsverkäufen auslaufender Top-6 gingen 12 am Spieltag 3 weg (0,67 × Marktwert), bevor die KI ab Spieltag 4 zum ersten Mal gefragt hatte.

Ein KI-Klub lehnt ein Auslandsgebot **unter Marktwert** für einen der sechs Wertvollsten mit auslaufendem Vertrag ab, solange er ihm nicht abgesagt hat. Als Absage zählt: Abgabe-Merker, gescheiterte Verlängerung dieser Saison, Freigabe, Klub-Plan „abgeben“. Geschützt ist er nur, solange eine Verlängerung realistisch ist: reicht die Kasse (KI-Kassen-Tor) oder das Gehaltsbudget nicht für seine Forderung, geht er an das Gebot, auch unter Marktwert. Ohne den Schutz bleibt: Kasse im Minus, ab Kaderplatz 7, Saisonwechsel-Fenster. Ein Gebot ab Marktwert nimmt er wie bisher an. Nur Ausland; in der Liga gilt die Preisrechnung.

Rückweg `OLY_ERST_VERLAENGERN=alt`; laufende Spiele ab dem Saisonwechsel. Code: `lib/contracts/erst-verlaengern.ts`.

### Neue Spiele: erst fragen, dann verkaufen für jeden auslaufenden Vertrag (28.12., Stempel `verlaengernVorVerkauf`)

Bietet das Ausland im laufenden Spiel für einen Spieler eines KI-Klubs (oder eines delegierten Teams) mit auslaufendem Vertrag, legt der Klub ihm **im selben Abschluss zuerst** sein Verlängerungsangebot vor (derselbe Weg wie die Verlängerung im laufenden Spiel, nur sofort statt am Prüf-Spieltag; Spieler sagt nach „Zwei Ja“). Erst danach antwortet er auf das Gebot:

- verlängert: Gebot abgelehnt;
- der Klub will ihn (beste sechs) und kann ihn bezahlen, ohne Nein: abgelehnt, auch über Marktwert;
- Nein (von Spieler oder Klub) oder Geld fehlt: verkauft, aber **nicht unter Marktwert mal Vertragslage** (`normal-preis.md`; letztes Jahr 75 bis 50 %, mit Verkaufswegen mindestens 65 % bis zum Winterfenster). Ein billigerer eigener Listenpreis gilt weiter.

Menschen-Teams entscheiden selbst, das Fenster zum Saisonwechsel bleibt wie bisher. Nur neue Spiele, Rückweg `OLY_VERLAENGERN_VOR_VERKAUF=alt`.

## Maß halten (28.12., Stempel `kiVertragsMass`, nur neue Spiele)

Befund aus dem Fünf-Saisons-Test: Liga 2 bei 120 % der festen Einnahmen (15 von 20 Klubs darüber), und von den zugesagten Vertragsgesprächen der KI platzten fast alle. Ursache der geplatzten Gespräche: wer Wort halten wollte, sagte nur mit Angebot zu; wer es brechen wollte, sagte immer zu.

- **Zusagen:** Ein KI-Klub sagt ein Vertragsgespräch nur zu, wenn er nach dem nächsten Spieltag wirklich ein Angebot vorlegen würde (sonst verspricht er etwas anderes oder nichts). Unzuverlässige Sportchefs brechen selten: Gespräche werden mit 80 bis 100 % gehalten (`KI_HAELT_GESPRAECH`).
- **Gehälter:** Beim Verlängern (auch vorzeitig) zählt die Gehaltssumme, die der Kader nächste Saison trägt, gegen die festen Einnahmen. Über 100 % wird nur noch mit Rücklage angehoben (halbe Kasse über der halben Jahreseinnahme), die sechs Wertvollsten und wen der Klub-Plan halten will, haben 10 % mehr Raum. Wer nicht passt, kommt auf die Liste (Wichtige erst an der Saisonmitte). Auslaufende am Mindestkader von 12 und Menschen ohne Delegation sind nie betroffen; ein gleiches oder kleineres Gehalt sperrt nur das Minus.

- **Kredite und Abstieg:** Geliehenes Geld ist keine Rücklage. Nach einem Abstieg zählen am Saisonende höchstens die üblichen festen Einnahmen der neuen Liga. Liegt die Kasse ohne Kredite im Minus, werden nur noch die Wichtigen verlängert. Am Saisonende werden die Wichtigen nie gesperrt (sie gingen sonst ablösefrei).
- **Wagnis nach dem Abstieg** (Chris, 29.12.: „ne legit taktik, sollte aber nicht immer der alltag bleiben“): Manager mit Ehrgeiz plus Risikofreude ab 13 wagen den Wiederaufstieg auf Pump, höchstens ein Viertel der Absteiger (mindestens einer). Sie verlängern und leihen im Jahr danach wie bisher. Alle anderen sparen und leihen nichts für Zukäufe (außer unter dem Mindestkader). Wer gewagt hat und unten bleibt, gibt in der Saison danach bei Minus auch teure Wichtige ab. Die Abstiegsklausel (29.12.) steht in `abstiegsklausel.md`.

Rückweg `OLY_KI_VERTRAGS_MASS=alt`. Code: `lib/contracts/gehaltsmasse.ts`, `lib/contracts/abstiegs-wagnis.ts`, `lib/morale/versprechen.ts`.

## Stempel

`seasonState.vertragsMitte`, Abfrage `vertragsMitteAktivFuer`. Der Code-Standard gilt nur für neue Spiele; **in der compose-Datei steht `laufend`** (23.12., Chris startet sein neues Spiel vor dem Merge): laufende Spiele sind ab dem nächsten Spieltag dabei. Kommt die Regel erst nach der Saisonmitte, verlängert die KI in dieser Saison wie bisher und die Fristen gelten ab der nächsten (`vertragsMitteFristenGelten`). Rückweg `alt`, Notbremse `alt-sofort`. Merker `seasonState.vertragsMitteAbgabe` (je Saison).

Code: `lib/contracts/vertrags-mitte.ts`, `vertrags-mitte-merker.ts`, `ki-verlaengerung-in-saison.ts`, `lib/market/ki-markt-liste.ts`.

**Stammspieler nicht verschenken** (29.12., Stempel `stammHalten`): siehe `stamm-halten.md`.
