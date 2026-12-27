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

- Preisnachlass der Liste „Zu haben“ je Runde (Konzept 4.10) ist nicht gebaut.
- Wechsel, die schon beim Nachlegen (`fuehreKiNachfassenAus`) gebucht werden, stehen nicht in `kiMarktRunden.wechsel` und fehlen im Feed.
- Die Vermittler-Zeile („Gebote ansehen“) und „Dir fehlt X C“ aus dem Mockup sind bei den eigenen Geboten nicht gebaut.
- Alle Anteile und Punkte sind ungemessene Startwerte.
