# Rote Pflicht-Meldungen in der Inbox: Verletzung und Sperre (16.12.)

Chris, 16.12.: Bei Sperre und Verletzung soll es eine Inbox-Meldung geben. Wie im Football Manager führt die Leertaste zuerst in die Inbox zu den rot markierten Meldungen, die man lesen muss, bevor es weitergeht.

## Was jetzt passiert
- **Meldungen:** Nach jedem gewerteten Spieltag entsteht je neuem Ausfall im eigenen (menschlichen) Team eine Meldung: `Verletzt: <Name>` (Ursache, wie viele Spieltage, wieder einsetzbar ab Spieltag N) und `Gesperrt: <Name>` (Rote Karte oder fünfte Gelbe, 1 Spieltag). Quelle `ausfall_pflicht`, Modul `lib/foundation/inbox-ausfall-pflicht.ts`. KI-Teams bekommen nichts.
- **Rot bis gelesen:** Ungelesen ist die Meldung `critical` (rot, „Hält den Spieltag auf“, Raum Handeln). Gelesen heißt: im Postfach geöffnet (`seasonState.inboxGelesen`, je Manager getrennt). Danach ist sie `info` im Raum „Im Blick“, mit dem Zeichen „Pflicht-Meldung · gelesen“. Der Schweregrad wird beim Bauen der Meldungen aus dem Gelesen-Stand abgeleitet: Postfach, Taktgeber und Weiter-Knopf lesen dieselbe Quelle.
- **Leertaste:** Der Taktgeber kannte schon „kritischer Punkt offen: Leertaste springt hin“. Neu: Pflicht-Meldungen stehen in dieser Reihenfolge ganz vorn (vor roten Schritten des Spieltagsablaufs wie „Einsatzliste setzen“), und der Sprung führt nicht zur Einsatzliste, sondern in die Inbox zu genau dieser Meldung (`oeffnePostfachBeiMeldung`, Fokus-Speicher `postfach-fokus-store.ts`). Jede Leertaste öffnet die nächste ungelesene Pflicht-Meldung; sind alle gelesen, geht sie wie bisher weiter. Der Knopf „Zur Einsatzliste“ in der Meldung geht den normalen Weg.
- **Schreibgeschützt:** In einem schreibgeschützten Spielstand kann „gelesen“ nicht gebucht werden; dort hält die Meldung die Leertaste nicht an.
- **Keine Wertungsänderung:** Es werden nur vorhandene Daten gelesen (`getPlayerAvailabilityView`, `sperreFuer`). Kein Stempel nötig, keine Messung.

## Bilder
`/mnt/project-files/inbox-pflicht/` (Harness mit dem echten `PostfachModern` und den echten Meldungen aus `buildGameInboxItems`; die Leertaste rechnet mit den echten Funktionen `baueTaktPlan`, `entscheideLeertaste`, `ersterKritischerSprung`, nur die Schale um das Postfach ist nachgebaut): Rezept `flock /tmp/oly-aufnahme.lock node scripts/aufnahme-postfach-pflicht.mjs <ordner> 1920x1080,2560x1440`.
Reihenfolge: `1-leertaste-verletzung` (erste Leertaste), `2-leertaste-sperre` (zweite), `3-leertaste-weiter` (alles gelesen). Die zweite Meldung steht in Bild 1 noch rot im Raum Handeln.

## Alter Eintrag „Verletzter Spieler“ (mit gebaut)
`player_health_injury` war kritisch, solange der Spieler verletzt war, und hielt die Leertaste an (Sprung zur Einsatzliste), auch wenn der Spieler gar nicht aufgestellt war. Jetzt (Coordinator-Freigabe 16.12.): rot nur, wenn der Verletzte in der Einsatzliste des kommenden Spieltags steht (dort muss er ersetzt werden), sonst Info. Besteht noch keine Einsatzliste, bleibt es wie bisher kritisch (sie fehlt dann ohnehin als roter Punkt). Die neue Verletzung meldet die Pflicht-Meldung.

## Nicht in diesem Schritt
Karten gibt es bisher nur in Zeitfahren und TDM (`schiri-karten-sperren-16-12.md`), also kommen Sperren auch nur von dort.

## Vorschlag: weitere rote Pflicht-Meldungen über die Saison (nur Vorschlag, nicht gebaut)
Rot nur, wo der Spieler etwas wissen oder entscheiden muss, bevor der Spieltag läuft. Alles andere bleibt Info.

| Ereignis | Warum rot | Hinweis |
|---|---|---|
| Vertrag läuft aus (letzter Spieltag der Laufzeit, vor Saisonende) | Sonst geht ein Spieler ohne Entscheidung verloren | Gibt es als Meldung `roster_contracts`, aber nur gelb/kritisch im Entscheidungsfenster; Pflicht-Lesen wäre neu |
| Forderung eines Spielers oder Kapitäns (Moral, Beziehungen, Spielzeit) | Ignorieren kostet Moral | braucht das Forderungs-System der Beziehungen (B7) |
| Vorstand-Ultimatum oder Vertrauen auf kritischer Stufe | Folgen für Budget und Zielvorgabe | Vorstand-Gespräch kennt Stufen schon |
| Transferangebot oder Vertragsauflösungs-Angebot mit Frist | Läuft ab, wenn man nicht antwortet | `contract_dissolution_offer` ist schon eine Handlung |
| Liga-Strafe, Skandal, Doping-Fund (wenn gebaut) | Betrifft Spieler und Ruf | Dreck-Katalog, noch nicht im Spiel |
| Kader unter Pflichtgröße oder Kasse unter null | Nicht spielbar bzw. Sperre | gibt es schon als kritisch |
| Aufstellung enthält Gesperrte oder Verletzte | Sonst fehlt der Spieler im Duell | Validator meldet es schon in der Einsatzliste |
| Saisonende: Auf- oder Abstieg, Vertragsende-Welle, Prämien | Wichtige Zäsur, ein Pflicht-Brief reicht | Saison-Review existiert als kritisch |
| Event-System (Entscheidungsereignisse mit Antwort) | Kernidee: Brief mit Wahl, Folgen und Gedächtnis | größer, Mockup nächste Woche (Chris) |

Regel für alle: Pflicht-Meldungen nur, wenn eine Handlung oder Kenntnis nötig ist; „gelesen“ genügt, außer bei Entscheidungen, die ausdrücklich beantwortet werden müssen; je Manager getrennt; delegierte Bereiche blockieren die Leertaste nicht.
