# Marktrunden der KI (Paket K4, Stempel `kiFensterPlan`)

Chris, 27.12.: „Der Markt sollte viel reagieren.“ Preseason-Marktwoche in drei Runden (Auftakt, Gegenangebote, Deadline Day), Sommerfenster
über die Saisonende- und Preseason-Wochen. Und: „Pirate Crew legt nach, weil ich Along abgelehnt habe. Das ist zum Beispiel gut, weil das so eine
Dynamik zeigt, dass sie ihn wirklich haben wollen.“

**Nur neue Spiele**, Runden ab Saison 2 (in Saison 1 gibt es den Startdraft). Rückweg `OLY_KI_FENSTER_PLAN=alt`.

## Ablauf

| Zeitpunkt | Schritt | Wem die KI bieten darf |
|---|---|---|
| Ende Saisonende-Woche 1 und 2 | `abend`, `abschiede` | allen |
| Ende Preseason-Woche 1 (Start Marktwoche) | `auftakt` | nur Menschen |
| alle fertig mit „Auftakt“ | `runde1` | allen |
| alle fertig mit „Gegenangebote“ | `runde2` (höhere Eröffnung) | allen |
| alle fertig mit „Deadline Day“ | `runde3`, dann der große Einkauf | nur KI |

- Jeder Schritt läuft je Saison genau einmal (`seasonState.kiMarktRunden`), egal wie viele Menschen klicken.
- Die Woche endet erst nach der dritten Runde (`kalender.marktRunde`); eine veraltete Runde wird abgelehnt wie eine veraltete Woche.
- KI-Geschäfte fallen erst, nachdem die Menschen geklickt haben: kein Vorsprung der KI. In der Preseason gilt das Fenster dafür als offen
  (wie bei den Nachholrunden); die Nachrück-Runde dort entfällt.
- Nachlegen nach einer Absage läuft je Runde mit (`fuehreKiNachfassenAus`); „später“ heißt in der Marktwoche: nächste Runde.
- Rechnung `lib/ai/ki-markt-runde.ts`, Stand `lib/season/markt-runden-stand.ts`, Anzeige `lib/foundation/saison-woche/markt-runden.ts`
  (Runden, Gebots-Leiter) und `markt-feed.ts` (Feed, eigene Gebote).

## Geschäfte unter KI-Klubs (27.12.)

- **Vor dem ersten Gebot fragt der Klub den Preis** (`lib/ai/kaeufer-tischpreis.ts`, dieselbe Rechnung wie die Antwort des Verkäufers) und
  bietet ihn nur, wenn er ihn zahlen kann und will. Vorher bot er auf seine eigene, zu niedrige Schätzung, und die Verhandlung platzte sofort.
  Geprüft werden alle Wunschziele; unbezahlbare zählen nicht mit.
- **Delegierte Menschen-Teams zählen mit:** antwortet die KI für den Verkäufer (Transfers abgegeben), fragt der Käufer genauso den Preis.
  Vorher bot er dort blind, und jede Verhandlung platzte.
- **Kein Angebot ohne Abnehmer für den Rückspieler** (28.12., `lib/ai/ki-tausch-abnehmer.ts`): muss der Käufer vorher einen Spieler verkaufen,
  braucht es jetzt einen Klub, der ihn nimmt, bezahlen kann und noch einen Platz frei hat; ein Platz trägt nur ein Geschäft. Ein Klub über dem
  Höchstkader bietet so gar nicht. Angebot und Wechsel rechnen dieselbe Funktion.
- Wer in welcher Runde rechnet, steht in `MARKT_SCHRITT` (`anteil`).
- **Vollzugs-Takt** (`vollzuege`, `lib/market/vollzugs-takt.ts`): nur wegen der Rechenzeit bucht ein Klick eine begrenzte Zahl Wechsel; weitere
  reine KI-Geschäfte bleiben „angenommen“ und gehen im nächsten Schritt durch (der letzte Schritt bucht alle). Menschen und bezahlte Wechsel warten nie.
- Messen (Sommerfenster ohne Spiele, nur auf einer Kopie): `OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/miss-marktrunden.ts`.
  Probe 27.12. (Kopie des Live-Stands): vorher 41 Versuche, 5 Wechsel im Fenster, 30-mal „Verhandlung geplatzt“; nachher 19 Versuche,
  22 Wechsel (316 C, 11 Käufer), kleinster Kader 12, je Klick 1 bis 10 s im Messprozess (vorher 1 bis 9 s).

## Was der Browser bekommt

Angebote, Gebote und Vermittler-Anfragen gehen ohne die Rechengrößen der KI-Klubs an den Browser (`lib/market/angebote-sicht.ts`); beim
Speichern gelten dafür immer die Werte des Servers. `kiZahlung` steht dort auf 0: die Anzeige erkennt daran den KI-Klub am Tisch.

## Anzeige auf der Marktseite

- „Seit der letzten Runde“: Wechsel, mehrere lebende Gebote für denselben Spieler, Nachlegen, weitere Gebote an mich, Ausstiege. Höchstens
  fünf, je Spieler eine Zeile, gewichtet nach Betroffenheit, gebotenem Betrag, Rivale, eigener Liga. Steht groß, wo die Fläche sonst leer wäre.
- Nie gezeigt: Gebote anderer Menschen, Obergrenzen der KI, Beträge fremder Gebote gegen meines, Marktwerte (auch nicht zum Sortieren).
- „Deine eigenen Gebote“ mit Stand; auf eine Gegenforderung zahlen, verhandeln oder lassen (bestehende Route `/api/transfermarkt/angebote`).
- „Weiter“ sagt, wohin es geht („Zum Angebot“, „Zu den Gegenangeboten“, „Zum Deadline Day“, „Zu Woche 3“).

- Blieb ein Schritt liegen (Neustart), kommt er beim nächsten „Fertig“ zuerst.

## Der umworbene Spieler

Legt ein Klub bei einem Menschen nach, sagt der Spieler, wie er das sieht (je Spieler einmal je Saison, Stempel `kiBeobachter`,
`lib/market/umworben-reaktion.ts`): Treue +2, zieht es ihn hin −3 (ehrgeizig, käuflich, Diva, selbstverliebt) bzw. −1, kalt +1, merkt seinen Wert −1.

## Winter

Im Fenster zur Saisonmitte zieht der Gehalts-Puffer die Gehälter nicht mehr ein zweites Mal ab. Bei dringendem Bedarf (zwei verletzte
Kernspieler, Kader drei unter dem Ziel oder zwei Disziplinen ab Rang 16) zählt nur der halbe Puffer; der Sparer hält dann statt seiner vollen
Rücklage den normalen Puffer seines Typs. Nur KI; für Menschen gilt
weiter die Freigabe des Vorstands.

## Offen

- Die Vermittler-Zeile („Gebote ansehen“) und „Dir fehlt X C“ aus dem Mockup sind bei den eigenen Geboten nicht gebaut.
- Alle Anteile und Punkte sind ungemessene Startwerte.
