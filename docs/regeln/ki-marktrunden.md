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

## Das Ausland bietet mit (28.12.)

Chris: „die Regeln gelten für alle, auch im Ausland.“ Vorher kam in den drei Runden kein einziges Angebot von einem Auslandsklub.

| Schritt | Auslandsklubs bieten | unsere KI-Klubs kaufen im Ausland |
|---|---|---|
| `auftakt` | nur bei Menschen (höchstens 3) | nein |
| `runde1`, `runde2` | bei allen (höchstens 8) | ja, in derselben Gebots-Rechnung |
| `runde3` | nur bei KI-Klubs (höchstens 6) | ja, in derselben Gebots-Rechnung |

- Dieselbe Welle wie zum Saisonwechsel (`erzeugeAuslandsAngebote` mit `AuslandsRunde`), dieselben Prüfungen: eigene Kasse, voller Kader, Gehalt, Spieler-Zustimmung,
  Nachlegen nach Absage, Handschlag (wer vergeben ist, wird nicht umworben; zugesagtes Geld und Plätze sind gebunden).
- Die Deckel je Team (Verkäufe, Angebote) zählen über alle Runden zusammen; kein Kader fällt unter das Minimum.
- Rechenlast: je Schritt rechnet ein Viertel der Auslandsklubs mit Geld. Unsere Klubs vergleichen Liga und Ausland in EINER Vorbereitung je Klub
  (`auslandTeams`): vom Ausland nur, was höchstens 70 % der Kasse an Marktwert hat, davon die 60 stärksten. Die Verkaufschance der Liste zählt in den
  Runden nur für Menschen. Nach den Runden läuft der große Einkauf im Ausland wie bisher (`nachhol-runden.ts`).
- Auf der Marktseite stehen Angebote aus dem Ausland neben denen der Liga (annehmen, verhandeln, absagen).
- „Zu haben“ zeigt auch Spieler von Auslandsklubs (Probe 28.12.: 25 von 31 Karten aus dem Ausland).
- „Die KI soll das machen“ beantwortet auch die Angebote aus dem Ausland (ohne Nachlegen).
- **Gegenforderung** (`fordereAuslandsGegenangebot`, einmal je Angebot, Marktseite und Postfach): Der Klub geht bis zu 8 bis 30 % über sein Gebot
  (je Angebot fest gewürfelt, begrenzt durch Höchstpreis, Kasse und Kader). Darin ist der Wechsel abgemacht; etwas darüber nennt er sein letztes
  Wort; über 120 % seiner Grenze steigt er aus (zählt wie eine Absage). Nach einer Forderung gibt es kein Nachlegen.
- **Weiter nicht im Ausland:** kein Verhandlungstisch mit mehreren Runden, Klauseln oder Tausch (nur die eine Gegenforderung), keine Leihe, kein Rückkaufrecht (so gewollt).
- Die Spieler-Reaktion beim Nachlegen eines Auslandsklubs gibt es wie in der Liga (Stempel `kiBeobachter`, einmal je Spieler und Saison; „will gehen“ ab 1,2-fachem Gehalt).
- Probe 28.12. (Kopie des Live-Stands, eine Marktwoche samt großem Einkauf): Liga → Ausland 6 Wechsel (130 C, höchstens 2 je Klub), Ausland → Liga
  10 Wechsel (98 C); Geschäfte unter unseren Klubs 21 wie vorher; je Klick 0 bis 1 s mehr im Messprozess.
- **Schwächt das die Liga?** Gerechnet, kein Saisonlauf: Durchschnitt der Liga unverändert (Gesamtwert 54,7, Marktwert 21,3). Weg sind 6 Spieler
  (Schnitt Marktwert 25,9), neu 15 (21,2). Der Verlust sind je Jahr rund 0,2 % des Liga-Marktwerts, ohne Entwicklung und Nachwuchs gerechnet.
- Warum unsere Klubs in den Runden selten im Ausland kaufen: die Kasse (Mitte rund 23 C, Marktwert im Ausland Mitte 27 C) und in der Rangfolge
  liegen Liga-Ziele meist vorn.

## Geschäfte unter KI-Klubs (27.12.)

- **Vor dem ersten Gebot fragt der Klub den Preis** (`lib/ai/kaeufer-tischpreis.ts`, dieselbe Rechnung wie die Antwort des Verkäufers) und
  bietet ihn nur, wenn er ihn zahlen kann und will. Vorher bot er auf seine eigene, zu niedrige Schätzung, und die Verhandlung platzte sofort.
  Geprüft werden alle Wunschziele; unbezahlbare zählen nicht mit.
- **Gleiche Regel für Mensch und KI** (28.12., Chris' Meldung: Gebote an ihn weit unter Wert): der Käufer fragt bei jedem Verkäufer der Liga
  denselben Preis, egal ob die KI antwortet oder ein Mensch selbst entscheidet. Kann oder will er ihn nicht zahlen, bietet er nicht.
- **Kein Angebot ohne Abnehmer für den Rückspieler** (28.12., `lib/ai/ki-tausch-abnehmer.ts`): muss der Käufer vorher einen Spieler verkaufen,
  braucht es jetzt einen Klub, der ihn nimmt, bezahlen kann und noch einen Platz frei hat; ein Platz trägt nur ein Geschäft. Ein Klub über dem
  Höchstkader bietet so gar nicht. Angebot und Wechsel rechnen dieselbe Funktion.
- Wer in welcher Runde rechnet, steht in `MARKT_SCHRITT` (`anteil`).
- **Vollzugs-Takt** (`vollzuege`, `lib/market/vollzugs-takt.ts`): nur wegen der Rechenzeit bucht ein Klick eine begrenzte Zahl Wechsel; weitere
  reine KI-Geschäfte bleiben „angenommen“ und gehen im nächsten Schritt durch (der letzte Schritt bucht alle). Menschen und bezahlte Wechsel warten nie.
- Messen (Sommerfenster ohne Spiele, nur auf einer Kopie): `OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/miss-marktrunden.ts`.
  Probe 27.12. (Kopie des Live-Stands): vorher 41 Versuche, 5 Wechsel im Fenster, 30-mal „Verhandlung geplatzt“; nachher 19 Versuche,
  22 Wechsel (316 C, 11 Käufer), kleinster Kader 12, je Klick 1 bis 10 s im Messprozess (vorher 1 bis 9 s).

## Vorrechnen: „Weiter“ ohne Wartezeit (28.12.)

Die KI-Runde rechnete beim Klick mehrere Sekunden. Jetzt rechnet ein Kindprozess sie schon, während die Seite offen ist; der Klick übernimmt nur
noch (`lib/season/markt-vorrat.ts`, Rechnung `markt-vorrat-rechnung.ts`). Gilt für „Zum Angebot“ (Woche 1) und die drei Runden.

- **Gleiches Ergebnis:** übernommen wird nur, wenn die Stand-Kennung noch die ist, auf der gerechnet wurde; Prüfen und Schreiben ohne `await`
  dazwischen. Jedes Gebot, jede Antwort und das „Fertig“ eines Mitspielers ändern sie, dann wird neu gerechnet (bzw. beim Klick wie bisher).
- **Wann gerechnet wird:** beim Öffnen einer Wochen-Seite (`POST /api/kalender/vorrechnen`) und nach jedem „Fertig“; ein Wächter sieht 20 Minuten
  lang alle 1,5 s nach und rechnet nach einer ruhigen Spanne neu. Klickt man, während genau dieser Stand gerechnet wird, wartet der Klick darauf.
- **„Die KI soll das machen“:** solange Angebote an den Menschen offen sind, werden ihre Antworten mit vorgerechnet; die Route übernimmt erst die
  Antworten, das „Fertig“ danach die Runde. Antwortet er selbst, ändert sich der Stand und es wird neu gerechnet.
- **Speicher:** höchstens ein Kindprozess (gemeinsamer Rechenplatz, weicht jeder anderen großen Rechnung, niedrige Priorität). Lieber gar nicht als
  knapp: Start nur ab 1000 MB frei (`OLY_MARKT_VORRAT_MIN_FREI_MB`), je MB Stand über 40 MB (serialisiert) 4 MB mehr. Abbruch unter 400 MB,
  alle 100 ms geprüft (der Kern beendet bei Speichernot zuerst den Kindprozess); dann rechnet der Klick wie bisher. Gemessen 28.12. (Cloud,
  Stand serialisiert 39 MB): Kindprozess in der Spitze 430 bis 445 MB (davor 580 bis 690), Server rund 40 MB mehr und danach nichts (davor
  rund 160 MB dauerhaft bis zum Klick).
- **Nachsehen von außen:** `/api/health` → `marktVorrat` (vorgerechnet, übernommen, ausgelassen, abgebrochen, Spitze, Tiefststand; nur Zahlen).
- **Sparsam bleiben:** der Stand geht als Datei hin und zurück (`/tmp/oly-markt-vorrat-<pid>/`), nicht über IPC; der Vorrat liegt auf der Platte,
  nicht im Server. Playwright wird in `arena-headless-runner.ts` erst beim Browser-Start geladen. Wer im Kind etwas Schweres dazulädt, misst neu.
- Fehlen noch zwei Menschen, wird nicht vorgerechnet.
- Rückweg `OLY_MARKT_VORRAT=aus` (compose und `.env`). Nachsehen: `[markt-vorrat]` im Server-Log. Test: `tests/markt-vorrat.test.ts`.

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
