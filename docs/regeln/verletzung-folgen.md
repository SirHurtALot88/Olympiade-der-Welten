# Schwere Verletzungen mit Folgeschäden (Stempel `verletzungsFolgen`, Chris 20./21.12.)

**Anlass (Chris 20./21.12.):** Verletzungen über die Ausdauerverletzung hinaus können Attribute kosten, passend zur Art. Keine Hardcaps. Der Wurf fällt im Bild, auch die Ausdauerverletzung innerhalb der Disziplin (heute zählt der Verletzte die ganze Disziplin 50 %, zu hart gerechnet). Konzept Fassung 3 (21.12.): `/mnt/project-files/transferwelt/verletzung-folgeschaeden-20-12.md`, Rechenmodell `verletzung-folgeschaeden-skripte/` (`mc2.py` Fassung 2, `mc4.py` Fassung 3).

## Stempel

`seasonState.verletzungsFolgen` (`lib/resolve/verletzungs-folgen.ts`, Abfrage nur `verletzungsFolgenFuer` bzw. `verletzungsFolgenAktivFuer`), **nur neue Spiele** (Marke `ursprung: "neu"`, Muster Karriereende). Rückweg `OLY_VERLETZUNG_FOLGEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort` (keine Einsatzverletzung mehr, sofort für jeden Spielstand). Der Moment (V2) hat den eigenen Stempel `verletzungsMoment` (unten), der Folgeschaden (V4) den Stempel `verletzungsSchaden` (unten). **Keine Messung ohne Chris' Ja.**

## Stand der Schritte (Bauplan V1 bis V10, je eine PR)

| Schritt | Inhalt | Stand |
|---|---|---|
| V1 | Schwere, Dauer, Art, Moment (nur Rechnung) | gebaut |
| V2 | Moment in der Wertung (vor dem Moment voll, danach 50 % bzw. 0) | gebaut für TDM, Zeitfahren, Mini-DM, Breaking, Gewichtheben, Große Staffel, Hockey, Football und Fechten (Abschnitt „Moment in der Arena“), weitere Disziplinen offen |
| V3 | Benannte Verletzungen und Anzeige (Inbox, Profil, Listen) | gebaut (Arena-Kommentar folgt mit V9) |
| V4 | Folgeschaden buchen (Attribut-Konto, Erholung, Narbe), Anzeige in Akte und Postfach | gebaut (Abschnitt „Folgeschaden“ unten) |
| V7 (Teil Reha) | Reha-Zentrum senkt Dauer und Chance der Einsatzverletzung, 6 % je Stufe (Stempel `rehaVerletzung`, Abschnitt „Reha“ unten) | gebaut |
| V5, V6, V8 bis V10 | Marktwert/Potenzial, Anfälligkeit, KI-Bewertung von Reha, Wächter, Zeitfahren und TDM im Bild | offen |

## V1: was gebaut ist

- **Zahlen an einer Stelle:** `lib/verletzung/verletzungs-tabelle.ts` (Gefahr je Disziplin, Schweren, Dauern, Faktoren, Schadensanteile für V4), Arten und Mischung `lib/verletzung/verletzungs-arten.ts`, Wurf `lib/verletzung/verletzungs-wurf.ts` (rein, deterministisch, keine Importe aus dem Fatigue-Dienst).
- **Einsatzverletzung neben der Ausdauerverletzung:** ein Wurf je Spieler und Disziplin-Seite in `applyFatigueAndInjuryAfterMatchday` (nur bei Stempel `neu`). Gefahr 10 / 3 / 0,2 % je Einsatz (hoch / mittel / niedrig), Anteile leicht / mittel / schwer / sehr schwer 70 / 23,5 / 5 / 1,5 %, Erschöpfung ×0,7 bis ×1,3, Schonen ×0,85, Pushen ×1,15 (die höhere Seite des Spielers). Die Ausdauerverletzung bleibt unverändert daneben.
- **Eichung der Häufigkeit (22.12., ersetzt die vom 21.12.):** Vorgabe zusammen mit der Ausdauerverletzung rund 8 % je Einsatz (Chris: „zwischen Fußball und Rugby, Tendenz Rugby“), Zuwachs fast nur aus leichten Fällen, schwer plus sehr schwer höchstens rund 0,4 je Team und Saison, Lücke in der Aufstellung bei Kader 12 höchstens rund 5 % der Spieltage. Gerechnet im vereinfachten Modell (kein Messlauf): 7,9 % je Einsatz, rund 6 Einsatzverletzungen je Team und Saison (240 in 40 Teams), 0,35 schwere, Lücke bei Kader 12 an 3,6 %, bei Kader 14 an 0,2 % der Spieltage.
- **Schwere:** leicht 40 % (1 Spieltag), mittel 33 % (2 bis 3), schwer 20 % (4 bis 8), sehr schwer 7 % (9 bis 16). „Schwer“ und „sehr schwer“ wandern mit schwacher Gesundheit (`exp((50−Health)/80)`), Erschöpfung (×0,85 bis ×1,15) und Alter (3 % je Jahr über 30). Keine Deckel, nur Verschiebung.
- **Dauer über `injuryUntilMatchday`:** Spieltag der Verletzung plus Dauer, am Saisonende abgeschnitten (`normalizeAvailabilityForNewSeason` stellt zum Saisonwechsel auf gesund); der Rest steht als `ueberhangSpieltage` am Ereignis, damit V4/V7 ihn fortführen können.
- **Felder am `InjuryEventRecord`** (nur unter Stempel `neu`): `ursache` (`einsatz`/`ausdauer`), `schwere`, `art`, `disziplinId`, `moment`, `ueberhangSpieltage`; `unavailableForMatchdays` ist jetzt eine Zahl. Eine Ausdauerverletzung trägt Schwere `leicht`, die letzte Disziplin-Seite und einen Moment mit Gewicht auf dem letzten Drittel.
- **Nicht in V1:** der Moment wirkt noch nicht auf die Wertung (V2), kein Attributschaden (V4), keine Anzeige außer dem Kommentartext des Highlights (V3). Die Einsatzverletzung steht deshalb **nicht** in der Roll-Map (`buildMatchdayInjuryRollMap`): sonst würde der alte 50-%-Abzug in der ganzen Disziplin plötzlich auch sie treffen (genau das „zu hart“, das V2 behebt). V2 hängt sie dort ein.
- **Der Fingerabdruck der Wertung bewegt sich in V1 nicht** (er läuft über die Arena-Engine, V1 ändert nur die Buchung nach dem Spieltag).

## V3: benannte Verletzungen (Chris 22.12.: „beispielhafte Verletzungen mit passender Ausfalllänge“, Richtung Rugby)

- **Liste:** `lib/verletzung/verletzungs-diagnosen.ts`. Je Art und Schwere mindestens vier Namen, jeder mit eigener Spanne innerhalb der Schwere (leicht 1, mittel 2 bis 3, schwer 4 bis 8, sehr schwer 9 bis 16), einzelne nur in bestimmten Disziplinen (z. B. Leistenbruch nur Gewichtheben). Ausdauerverletzungen haben eigene Listen (Körper, Kopf, Wettessen).
- **Wahl:** erst Art, Schwere, Dauer wie in V1, dann ein Name, dessen Spanne die Dauer ohne Reha enthält. Fest je Saat, gespeichert als `diagnose` am Ereignis (gezeigt = gebucht). Die Liste ändert keine Häufigkeit und keine Dauer.
- **Marken ohne Wirkung:** `chronisch` und `leiden` (IDs aus `lib/leiden`), für die Leiden-Schritte.
- **Anzeige:** eine Quelle `lib/verletzung/verletzungs-anzeige.ts` (`verletzungsAngabeFuer`: Name, Schwere, Ursache, Restdauer). Ohne Namen (alter Regelstand) bleiben die bisherigen Texte.
- **„× 50 %“:** eine reine Einsatzverletzung trägt `ohneAbzug`; die Leistung an ihrem Spieltag ist nicht halbiert (bis V2). Jede Anzeige fragt `halbiertAmSpieltag`.

## Dauer als Spanne (Chris 02.01., reine Anzeige)
Wortlaut: „bei schweren Verletzungen, wie zum Beispiel hier bei Nile Deep, 16 Spieltage Pause, dass gesagt wird, weiß ich nicht, 12 bis 20 Spieltage Pause. Und je näher man dem Ende kommt, desto genauer wird es dann entsprechend. Und wenn er in Behandlung ist […] dann ist es natürlich eher am unteren Ende.“
- **Nie die gebuchte Dauer zeigen.** Laufende Verletzungen nur über `verletzungsAngabeFuer` / `ausfallDauerFuer` (`lib/verletzung/verletzungs-anzeige.ts`), Rechnung in `verletzungs-spanne.ts`. Summen über `verpasstBisher`, Vorschauen über `ausfallFuerVorschau` (bis zum oberen Ende).
- Bis 3 Spieltage (Dauer oder Rest) genau; darüber halbe Dauer als Breite; wird nur enger. Reha-Stufe beim Verletzen (`InjuryEventRecord.rehaStufe`) rückt die echte Dauer ans untere Ende; die Verkürzung selbst steht unter „Reha“.

## Wächter

`tests/verletzungs-diagnosen.test.ts` (Spannen, Abdeckung, Anzeige, keine Halbierungs-Anzeige bei Einsatzverletzung).

`tests/verletzungs-folgen-wurf.test.ts` (Modelltest gegen `mc2.py`: Häufigkeit, Schwereanteile, mittlere Dauer 1,8, Mischung der Arten, Faktoren), `tests/verletzungs-folgen-buchung.test.ts` (Buchung, Sperre folgt der Dauer, Replay, Notbremse), `tests/verletzungs-folgen-stempel.test.ts`, `tests/verletzungs-folgen-rundreise.test.ts`.

## Katalog je Disziplin (Stempel `verletzungsKatalog`, Chris 23.12.)

**Chris 23.12. (Sprachnachricht):** „dass sie in der Disziplin normale Verletzungen kriegen können, dass das angebunden ist an die Arten der Verletzungen [...] So dass das auch dann entsprechend zur Disziplin passt.“ Konzept: `/mnt/project-files/plan/verletzungen-je-disziplin-22-12.md`.

- **Nur Verteilung:** Ob, wie schwer und wie lange bleibt der Wurf wie oben (gleiche Saat, gleiche Quote). Der Katalog entscheidet Körperteil und Name (`lib/verletzung/verletzungs-zuordnung.ts`).
- **Neu:** Körperteil Fuß und Knöchel (Art `fuss`, Speed/Dexterity), zusätzliche Körperteile je Disziplin (`ZUSATZ_ANTEILE`), Bisse, Feuer und Einzelnamen (`ZUSATZ_DIAGNOSEN`). Ein neu freigeschaltetes Körperteil (außer Fuß) zieht nur die Namen der Vorfall-Liste dieser Disziplin.
- **Gesperrt, bis der Moment im Spiel existiert** (Feld `gesperrt` mit Grund bzw. `GESPERRTE_NAMEN`): alle vier Hai-Namen (Football), Feuer und Pech, Bisse und Gabel beim Wettessen, verätzter Rachen, Dornen (Takeshi), Ablenker und Schubsen (Schach). Ebenso „Verätztes Auge“ (nirgends ein Säure-Moment), im Schach jede Augenverletzung durch Schlag oder Stich, im I-Spy durchstochenes Auge und zertrümmerte Augenhöhle. Freischalten: Disziplin in `nur` aufnehmen und aus `gesperrt` streichen.
- **Für den Anschluss an die Arena:** `verletzungs-vorfaelle.ts` nennt je Disziplin Name, Auslöser und Stand (`ausloeserFuer`).
- **Stempel:** `seasonState.verletzungsKatalog` (`lib/resolve/verletzungs-katalog.ts`), Standard `neu`, neue Spiele ab Saison 1, laufende ab dem nächsten gewerteten Spieltag; Rückweg `OLY_VERLETZUNG_KATALOG=alt`. Gebuchte Verletzungen behalten ihren Namen. Die Ausdauerverletzung bleibt unverändert.
- **Wächter:** `tests/verletzungs-zuordnung.test.ts`.

## Moment in der Arena (Stempel `verletzungsMoment`, Chris 23.12.)

**Chris 23.12. (Sprachnachricht):** „Verletzung in den Disziplinen bitte mit reinbringen, weil es soll nicht nach der Disziplin quasi erst geguckt werden [...] man muss es ja in-game sehen.“

- **Der Wurf bleibt** in Häufigkeit und Schwere wie bisher, wird aber **vor** dem Motorlauf bestimmt (`lib/verletzung/verletzungs-moment.ts`, `planeVerletzungsMoment`, Spieler-Feld `vm`). Vorschau, Arena, Quick-Sim und Buchung lesen denselben Wurf.
- **Der Motor hängt ihn an einen echten Moment:** TDM (nur Respawn-Format) an Ausschaltung, Treffer oder Stachelfalle (`82-02`), Zeitfahren an Sturz, Rausschub oder Abprall (`64-09`). Mini-DM an Treffer, Ausschaltung oder Unfall, Breaking an Treffer oder Unfall, Gewichtheben an den eigenen Heben bzw. der Schicht, Große Staffel an Kontakt oder Fehltritt (24.12.). Kam keiner vor, ein Unfall ohne Fremdeinwirkung, der im Bild zu sehen ist. Verursacher und Opfer stehen in Rechnung und Bild direkt beieinander; Fernkampf verletzt nicht.
- **Wirkung:** vor dem Moment volle Leistung, danach leicht und mittel 50 %, schwer und sehr schwer raus (`NACH_DEM_MOMENT`). Wer den Moment in Disziplin 1 hatte, geht in eine angeschlossene Disziplin 2 schon angeschlagen (`ab: 0`). In nicht angeschlossenen Disziplinen bleibt alles wie bisher.
- **Zu sehen (als Szene):** Einblendung „VERLETZT“ mit „X verletzt sich im Zweikampf mit Y: Diagnose. Weiter mit halber Kraft.“ (bleibt ihre volle Zeit stehen). Die Figur geht mit der vorhandenen Pose zu Boden, hält sich rund 2 s und steht wieder auf (`vmSturzPose`, `11-02`); wer ausscheidet, bleibt liegen. Marke an der Figur, Spielerkarte zeigt „Angeschlagen“ statt Form (nie „On Fire“).
- **TDM:** „VERLETZT“ direkt über der Figur, Kamera hält Opfer und Verursacher, beide zuletzt gezeichnet, Wort-Einblender schweigen solange. **Bild = Wertung:** wer liegt, tut im folgenden Takt nichts (kein Schritt, kein Schlag, kein Heilen, kein Abfangen; nur mit aktivem Stempel).
- **Zeitfahren:** liegende Figur als Ganzes und Marke aufrecht werden nach der Szene obenauf gezeichnet.
- **Mini-DM, Breaking, Gewichtheben, Staffel (24.12.):** die Figur liegt, ein Schild an der Figur nennt die Diagnose. In der Großen Staffel schneidet die Regie sofort auf den Verletzten, und das Schild fällt nie aus den vier gezeigten Schildern.
- **Diagnose passt zur Folge:** wird mit halber Kraft weitergemacht, zieht der Moment statt Kollaps, Ohnmacht oder Gehirnerschütterung eine harmlosere Diagnose derselben Stufe (`weiterspielbareDiagnose`), bis das Ausscheiden dafür gebaut ist (Aufgabe 2.7). Gebucht wird der gezeigte Name.
- **Danach:** Ereignis und Spielerakte tragen Disziplin und Verursacher (`verursacherId`, `verursacherName`, `vorfallArt`).
- **Stempel:** `seasonState.verletzungsMoment` (`lib/resolve/verletzungs-moment.ts`), Standard `neu`, **nur neue Spiele**, nur Battle-Modus und zusammen mit `verletzungsFolgen`. Rückweg `OLY_VERLETZUNG_MOMENT=alt`, Notbremse `alt-sofort`.
- **Hockey (30.12., `34-06`, nur Feldspiel, nicht im Penaltyschießen):** Moment am ersten sitzenden Bodycheck nach dem Zeitpunkt, an dem Opfer oder Checker den Plan hat und beide höchstens 2 m auseinander stehen; sonst nach spätestens 35 % Spielzeit ein Unfall. Die Spieluhr steht für die Szene (wie bei einer Unterbrechung), die Kamera fährt heran, Unbeteiligte werden blass und rücken weg, der Gegner steht daneben, das Schild sitzt an der Figur, das große Band kommt erst danach, unter dem Namen bleibt „ANGESCHLAGEN“ bzw. „AUSGESCHIEDEN“. Schwer: Der Spieler wird an die Bande gezogen, sein Team spielt in Unterzahl; fällt der Torwart aus, geht der beste verbliebene Feldspieler ins Tor. Wächter `tests/verletzungs-moment-hockey.test.ts`, Aufnahme `scripts/aufnahme-hockey-verletzung.mjs`, Film aus der App `scripts/aufnahme-hockey-verletzung-app.mjs`.
- **Football (30.12., `33-06`, Spiel und Goal Line):** Im Spiel nach dem Zug und vor der Buchung, an einem Zweikampf (Lauf, Fang, Sack, Fumble; Ballträger und Zupackender höchstens 2 m), sonst nach spätestens 30 % Spielzeit ein Unfall; die Uhr steht für die Szene, aus diesem Zug entsteht kein Streit, im Zusammenschnitt folgt die Szene auf den gezeigten Zug. In der Goal Line beim Vorabrechnen (Läufer gegen Tackler oder Block-Paar), die Szene ist eine Pause im Zeitplan. Schwer: Der Spieler liegt an der Seitenlinie, sein Team spielt mit einem weniger. Wächter `tests/verletzungs-moment-football.test.ts`, Film `scripts/aufnahme-verletzung-app.mjs`.
- **Fechten (30.12., `44-12`):** Ab dem Gang nach Anteil `ab` ficht der Verletzte mit den gekürzten Werten, ausgeschieden trifft er nicht mehr. Verursacher ist der Gegner der Bahn, wenn sein Stoß in diesem Gang sitzt, sonst Unfall. Schon verletzt angetreten gibt keinen zweiten Moment. Im Bild Sturz auf der Planke, Schild mit Diagnose; wer ausgeschieden ist, bleibt liegen, stürzt nicht in den Schlund, und der Gegner bekommt die übrigen Gänge kampflos.
- **Neue Disziplin anschließen:** in `MOMENT_DISZIPLINEN` eintragen, Motor liest `spieler.vm`, meldet `r.verletzungen`. Auslöser je Disziplin: `ausloeserFuer`.
- **Wächter:** `tests/verletzungs-moment-motor.test.ts`, `tests/verletzungs-moment-buchung.test.ts`, `tests/verletzungs-moment-stempel.test.ts`.

## Reha (Stempel `rehaVerletzung`, Chris 21.12.)

**Regel (Chris, sinngemäß):** pro Reha-Stufe 6 % kürzere Verletzungen und 6 % weniger Chance, sich zu verletzen, relativ gerechnet: Stufe 5 also 30 % weniger. Eine Verletzung von 1 Spieltag bleibt 1 Spieltag. Konzept: `/mnt/project-files/gebaeude/konzept-21-12.md` Abschnitt 4.

- **Zahlen:** `lib/verletzung/verletzungs-reha.ts` (`REHA_PROZENT_JE_STUFE = 6`, `rehaMinderungPct`, `rehaDauer`). Stufe 1 bis 5 = 6 / 12 / 18 / 24 / 30 %, mal Gebäude-Effizienz (Zustand, wie jede Gebäudewirkung, `getRecoveryInjuryReductionPct` in `facility-effects.ts`).
- **Chance:** die Gefahr der Einsatzverletzung wird mit `1 − Minderung` multipliziert. Dieselbe Wurfzahl entscheidet wie ohne Reha, es verschwindet also nur ein Teil der Verletzungen, keine kommt dazu (Schwere, Art und Moment der übrigen bleiben gleich).
- **Dauer:** erst die Dauer der Schwere wie bisher, dann `Dauer × (1 − Minderung)`, gerundet **per Los** aus derselben festen Saat (Beispiel Stufe 1, Dauer 3: 2,82, also 82 % der Fälle 3 und 18 % der Fälle 2). 1 Spieltag bleibt 1, keine Verletzung wird kürzer als 1. Das Ereignis trägt die gekürzte Dauer; der Wurf liefert zusätzlich `dauerOhneReha`.
- **Die alte Reha-Erholung bleibt** (+4 bis +24 je Spieltag gegen Ermüdung und damit gegen Ausdauerverletzungen) und wirkt nicht noch einmal doppelt: die 6-%-Regel gilt nur für die Einsatzverletzung. Die Ausdauerverletzung ist fest 1 Spieltag und hat daher keine Dauer, die zu kürzen wäre.
- **Nicht in diesem Schritt:** die Erholung des Folgeschadens (V4, 1 bis 3 Spieltage) kürzt die Reha nicht. Die KI bewertet Reha schon über den Verletzungsdruck im Plan, eine eigene Aufwertung kommt mit V8.
- **Stempel:** `seasonState.rehaVerletzung` (`lib/resolve/reha-verletzung.ts`, Abfragen `rehaVerletzungFuer`, `rehaVerletzungAktivFuer`, `rehaMinderungWirktFuer`), **nur neue Spiele** (Marke `ursprung: "neu"`). Wirkt nur zusammen mit `verletzungsFolgen` = „neu“, weil es sonst keine Einsatzverletzung gibt. Rückweg `OLY_REHA_VERLETZUNG=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.
- **Anzeige = Buchung:** am Gebäude steht hinter dem Katalogtext „· −18 % Verletzungsdauer und -chance“ (Karte, Stufenleiter, Ausbau-Vorschau), aber nur, wo `rehaMinderungWirktFuer` wahr ist (`lib/facilities/reha-wirkung-anzeige.ts`, Zeilenfeld `rehaAktiv`). Die Stufenzahl ist nominal wie alle Katalogtexte; der Zustand skaliert die Wirkung im Wurf.
- **Wächter:** `tests/reha-verletzung-rechnung.test.ts` (Leiter, Los-Rundung, Wurf: −30 % Chance, keine erfundene Verletzung, bit-gleich ohne Minderung), `tests/reha-verletzung-buchung.test.ts` (Saison: weniger Fälle und Ausfalltage, Stempel alt und Notbremse, Replay), `tests/reha-verletzung-stempel.test.ts`, `tests/reha-verletzung-rundreise.test.ts`, `tests/reha-verletzung-anzeige.test.ts`. Keine Messläufe (Messung nur nach Chris' Ja).

## Folgeschaden (Stempel `verletzungsSchaden`, V4, Chris 30.12.)

**Chris:** „Schwere Verletzungen kosten noch keine Werte“, Prio (30.12.). Schaden passend zur Art (20./21.12.), keine Hardcaps. **22.12.:** vorübergehende Schwächung, „regeneration von 50-100% möglich über 1-3 Spieltage nach der Verletzung“; das ersetzt die Erholung über 10 bzw. 20 Spieltage aus Fassung 3. **30.12. (gilt für schwer und sehr schwer):** „Bei einer schweren Verletzung soll es nicht zu 100% zurückkommen, 50.“ und „20-50% reg“.

- **Wer:** nur die Einsatzverletzung ab „mittel“, unsere Klubs und das Ausland. Leicht, Erschöpfung und Training kosten nie (Trainingsverletzungen treffen nur Alte, die schon abbauen).
- **Wie viel** (`verletzungs-tabelle.ts`): Chance 12 / 40 / 75 %, Primärattribut der Art 8 / 21 / 42 % des Werts, Zweitattribut die Hälfte, mal Zufall (log-normal, Mittel 1). Zurück kommen (gewürfelt) bei mittel 50 bis 100 %, bei schwer und sehr schwer 20 bis 50 %, gleichmäßig über 1 / 2 / 3 Spieltage nach der Rückkehr.
- **Gerechnet** (30.12., nur die Würfelrechnung, 40 Klubs, 240 Einsatzverletzungen je Saison, Attribute aus dem Live-Stand, kein Saisonlauf): 14 Fälle mit Schaden je Saison, 183 verlorene Punkte, 104 bleibend. Je Fall verloren / bleibend / Marktwert bleibend: mittel 5,4 / 1,3 / −1 %, schwer 14,2 / 9,3 / −5 %, sehr schwer 28,8 / 18,7 / −11 %. Nach zehn Saisons höchstens rund 1.040 bleibende Punkte, 0,3 % aller Attributpunkte der 40 Klubs (Karriereenden nehmen davon wieder heraus).
- **Konto:** `setzeAttributAbzug(…, "verletzung", …)`, derselbe Bogen für Wertung, Arena, KI, Marktwert. Verlauf je Fall in `player.verletzungsSchaeden`.
- **Kein doppelter Abbau, kein Nachholen:** der gemerkte Saisonstart wandert mit (die Bremsen der Entwicklung sehen den Verlust nicht), und Entfaltung wie Wachstumsformel messen die Luft zum Potenzial ohne den Abzug (`verletzungs-abzug.ts`).
- **Anzeige:** Akte (Karriere, „Verlorene Werte“; Marke an den Attributen; Zeile „Verletzung (heute)“); im Überblick je Attribut im Klartext „32 → 19, erholt sich auf 25“ (`attributSchadenText`), Postfach (beim Schaden und nach der Erholung). Zahlen nur für den eigenen Klub.
- **Buchung:** `bucheVerletzungsSchadenNachSpieltag`, nach Leiden, vor dem Marktwert. Auslandsverletzungen kommen am Spieltag danach an; die vom letzten Spieltag einer Saison bleiben ohne Schaden.
- **Schalter:** neue Spiele; Rückweg `OLY_VERLETZUNG_SCHADEN=alt` (gibt alle Abzüge zurück), Notbremse `alt-sofort`. Wirkt nur zusammen mit `verletzungsFolgen`.
- **Offen:** Anfälligkeit (V6), Potenzial-Anzeige (V5).
- **Wächter:** `tests/verletzungs-schaden-buchung.test.ts`, `tests/verletzungs-schaden-stempel.test.ts`.

## Potenzial (Stempel `potenzialSchaden`, Chris 01.01.)

**Chris:** „wirken sich leiden und shcwere verletzungen wirkklich auf spieler und deren entwicklung aus? Ich finde das könnte sich auch auf deren potential auswirken“. Zu den Beispielen dazu: „sieht gut aus“.

- **Verletzung:** nur schwer und sehr schwer. Sobald die Erholung abgeschlossen ist, fehlt der bleibende Attributverlust auch beim Potenzial: Schätzung, wahrer Wert (`potenzialUnsicher`) und Obergrenze des betroffenen Attributs. Der Wert wandert nach `VerletzungsSchadenRecord.imPotenzial`, damit `ohneVerletzungsAbzug` ihn nicht ein zweites Mal als Luft rechnet.
- **Was sich ändert:** Die erreichbare Gesamtstärke war über die Wachstumsrechnung schon vorher um die Narbe gesenkt. Neu ist, dass das gezeigte Potenzial, Marktwert und KI das wissen und dass das verletzte Attribut nicht wieder aufgefüllt wird.
- **Leiden:** nur Stufe 3 beim Beginn oder chronisch. Solange es da ist, zählt die Hälfte seines Abzugs; nach der Heilung bleibt ein Fünftel davon (`POTENZIAL_SCHADEN_ZAHLEN`). Leichte ändern nichts.
- **Selten andersherum:** nach einer sehr schweren Verletzung oder einem ausgeheilten schweren Leiden mit 8 % ein Plus auf Wille und Entschlossenheit.
- **Code:** `lib/progression/potenzial-schaden-spieltag.ts`, Buchung nach Leiden und Folgeschaden, vor dem Marktwert. Gilt auch im Ausland. Anzeige ohne Zahlen: Akte (Karriere), Postfach, Leiden-Hover.
- **Schalter:** nur neue Spiele; Rückweg `OLY_POTENZIAL_SCHADEN=alt` (gibt alles zurück), Notbremse `alt-sofort`.
- **Wächter:** `tests/potenzial-schaden-buchung.test.ts`, `tests/potenzial-schaden-stempel.test.ts`.
