# Saisonkalender in Wochen (26.12., Gesamtkonzept Etappe 1)

Chris, 26.12., wörtlich: „Ein Kalender in Wochen statt Tag für Tag? Ja, in Wochen“, „Preseason, Winterpause und Postseason mit je drei Wochen? Ja, je drei Wochen“, „Soll Etappe 1 schon in deinem jetzigen Spiel gelten? Nein, nur in neuen Spielen“.

## Aufbau

3 Wochen Preseason, erste Hälfte der Spieltage, 3 Wochen Winterpause, zweite Hälfte, 3 Wochen Postseason. 20 Spieltage sind 29 Wochen; die Zahl folgt `season.matchdayIds` (Winterpause nach `Math.floor(Spieltage / 2)` wie das Fenster zur Saisonmitte, unter 4 Spieltagen keine).

## Stempel

`seasonState.saisonKalender`, ein gemeinsamer Stempel für die ganze Etappe 1. Nur neue Spiele (`ursprung: "neu"`), Rückweg `OLY_SAISON_KALENDER=alt`.

## Abfragen (`lib/season/saison-kalender.ts`)

- `kalenderFuer(gameState)`: `null` = kein Kalender, dann alles wie bisher. Sonst `wochen`, `aktuell` (`nr`, `art`, `imBlock`, `spieltag`, `matchdayId`), `naechsteWoche`, `naechsterHalt`, `abgeschlossen`.
- `istHaltWoche(woche)`: Woche ohne Spiel (gemeinsamer Halt).
- `schliesseKalenderWocheAb(gameState, wocheNr)`: der einzige Weg, eine Halt-Woche zu beenden. Wirkt nur, wenn genau diese Woche dran ist (doppelter Klick oder Mitspieler überspringt nichts). Wer wann fertig ist, entscheidet der Aufrufer.
- Spieltag-Wochen ergeben sich aus dem Spielstand; niemand pflegt sie nach. `seasonState.kalender.erledigtBis` merkt nur die Halt-Wochen.
- Ein gespielter Spieltag beendet die Pause davor. Wer Spieltag 1 oder den ersten Spieltag der Rückrunde bis zum Ende der Pause sperren will, muss das selbst tun (P4, P5).
- Nie `seasonState.kalender` direkt lesen und keine neuen `GamePhase`-Werte.

## Drei Karten (P7, `lib/foundation/drei-karten.ts`; Anzeige auf der Startseite, P8)

`dreiKartenFuer({ gameState, teamId, items, merker })`, `items` aus `buildGameInboxItems`. `null` ohne Kalender.

- Höchstens eine Karte je Bereich: **Markt** (Angebote, Zusage zum Bestätigen, Vorvertrag, Selbstangebot), **Mannschaft** (Kabinen-Briefe, Auflösungswunsch, Trainingswünsche als ein Anliegen), **Verein/Welt** (übrige Briefe, Sponsor, Kredit, Marketing, offene oder geschenkte Truhe).
- **Außerhalb, melden sich wie bisher:** Pflicht-Briefe, alles, was den Spieltag aufhält (Verletzung, Sperre, ungelesene Zusage), Berichte, Aufstellung und andere Routine. Delegierte Bereiche und KI-Teams bekommen dafür keine Karte.
- **Der Rest liegt still im Postfach** (`still`); die Auswahl bucht und liest nichts.
- **Kein Nachrücken:** den `merker` je Team aufheben und zurückgeben. Ein Platz, der in der Woche schon eine Karte hatte, bleibt nach der Antwort leer. Gespeichert je Team in `seasonState.kartenMerker` (`POST /api/karten-merker`).
- **Nichts kommt dauernd wieder (P8):** was Karte war, merkt `merker.gezeigt` mit seinem Stand. Später wird es nur wieder Karte, wenn sich der Stand ändert (neue Meldung, neue Truhe) oder die Frist jetzt abläuft.
- **Derby:** eine Woche vorher eine Karte (Verein/Welt) ohne Meldung, nur mit dem Menschen-Teil `derby`.
- **Reihenfolge je Bereich** (Vorschlag, ungemessen): ablaufende Frist zuerst, dann die Tabelle `RANG` im Modul, bei Angeboten das größere.
- Die Karte trägt nur den Verweis auf die Meldung. Vor der Wahl zeigt die Anzeige nur Taten (`docs/regeln/ereignisse.md`, 23.12.).
- Neue Art von Anliegen: in `ausMeldung` eintragen, sonst bleibt sie still im Postfach. Neue Ereignis-Briefe zählen von selbst.

## Truhen für Heldentaten (26.12., Paket P11)

Chris, 26.12., zu den Ideen 1 bis 6, wörtlich: „alles mit rein!“

- Zusätzlich zu den Ruhm-Truhen: eine **Sensation** (`lib/season/sensation.ts`, dieselbe Funktion wie der Arenabote) bringt einen Gutschein für eine Eisentruhe, ein **Derbysieg** (`derbyAm`) einen für eine Holztruhe. Der Anlass steht auf der Truhe.
- Ein **gehaltenes Versprechen** (Einsätze oder Rolle) bringt einen für eine Holztruhe, je Spieler einmal je Saison, gebucht beim Spieltagswechsel nach der Abrechnung. Das zugesagte Vertragsgespräch zählt nicht: jedes Angebot erfüllt es.
- Nur Spiele mit Saisonkalender. Nie für Geld, KI-Klubs gleich. Sensation und Derby werden gebucht, wenn beide Disziplinen des Spieltags stehen (`lib/ausruestung/ausruestung-helden.ts`).
- Gemessen am 26.12. am laufenden Spiel (12 Spieltage, 40 Teams): 14 Sensationen und 24 Derbysiege, rund 1,6 zusätzliche Truhen je Team und Saison (hochgerechnet, ohne Versprechen).

## Gemeinsame Halte (P3, `lib/season/kalender-halt.ts`)

Eine Halt-Woche endet, wenn jeder Mensch „Fertig“ gemeldet oder die Bereiche dieser Woche an die KI abgegeben hat. Allein genügt ein Klick, ohne Klick geht nie etwas weiter. Die Bildschirme liegen unter `app/foundation/saison-woche/`.

- `kalenderHaltStand(gameState, raum?)`: `null` = gerade kein Halt. Sonst `woche`, `menschen` (`name`, `teamIds`, `status` fertig | offen | delegiert, `offline`), `wartetAuf`, `gesperrt` (`"draft"`). Rein, läuft im Browser und auf dem Server.
- Schreiben nur über `POST /api/kalender/fertig` (`saveId`, `teamId`, `wocheNr`, `fertig`, dazu der Raum-Kontext). Antwort `weiter`, `wartetAuf`; 409 `woche_vorbei`, `draft_laeuft`, `kein_halt`.
- Was beim Ende einer Woche passieren soll (P4 bis P6), hängt an `weiter: true` aus `meldeKalenderFertig`, nie an einem eigenen zweiten Weg.
- Gemerkt je Team in `seasonState.kalender.fertig` (übersteht Neuladen, Wiederverbinden, neuen Raum).
- Mensch = im Raum der Sitz; Teams eines Menschen, der nicht im Raum sitzt, zählen als abwesend und halten ohne Delegation auf. Ein Raum hat heute zwei Sitze, ein dritter Mensch zählt also als abwesend.
- Bereiche je Woche (`bereicheDerWoche`): Preseason 1 Vorstand + Sponsor, 2 Käufe/Verträge, 3 Training + Gebäude + Kapitän; Winterpause Käufe/Verträge; Postseason 1 Taktik, 2 alle Bereiche (nur Voll KI wird nicht abgewartet), 3 Käufe/Verträge.
- Solange der Startdraft offen ist, endet keine Woche. Ein noch offenes Playoff sperrt Postseason Woche 1 nicht (Aufgabe P6).

## Lange Wochen im Nebenlauf (27.12.)

Winterpause 1–3 und Postseason 1–2 rechnet ein eigener Prozess (`lib/season/wochen-nebenlauf.ts`, `scripts/wochen-lauf.ts`), damit der Server erreichbar bleibt; der Spielstand ist solange gesperrt und wird einmal am Ende geschrieben. Rückweg `OLY_WOCHEN_NEBENLAUF=aus`; unter 1300 MB frei (`OLY_WOCHEN_NEBENLAUF_MIN_FREI_MB`) oder wenn das Kind scheitert, ohne zu schreiben, rechnet wie bisher der Server.

## Postseason-Wochen (P6, `lib/season/saisonende-wirkungen.ts`)

- Ende Woche 1: offene Aufstiegsduelle werden zu Ende gerechnet (wie vor dem Saisonwechsel), danach die Saisonabrechnung.
- Ende Woche 2: Saisonwechsel bis einschließlich Karriereenden und Vertragsphase. Woche 3 zeigt Abschiede und auslaufende Verträge.
- Nach Woche 3: „Saison N+1 beginnen“ öffnet das Transferfenster (abgemachte Wechsel, Auslandsklubs) und startet die neue Saison; offene Vertragsentscheidungen sperren den Knopf. Balken „Die anderen Klubs räumen auf“ in Prozent.
- Die KI-Kaufrunden (Nachrücken, Ausland, Nachkauf) laufen mit Kalender **nur** im Preseason-Lauf nach „Fertig“ in Woche 2 (`lib/season/nachhol-runden.ts`, Merker `seasonState.kiNachholRunden`), nicht mehr beim Saisonwechsel.
- „Die KI soll das machen“ (Woche 3, `lib/contracts/ki-uebernimmt-vertraege.ts`) entscheidet einmalig die offenen Verträge wie bei übergebenem Bereich, nie unter die Mindestkadergröße; die Delegation bleibt.
- Ehrungen am Abend: fünf Feier-Auszeichnungen plus Schnäppchen und Comeback aus `awardsVergabe`; der Schnäppchen-Wert fremder Spieler bleibt verdeckt.
- Ein Karriereende erscheint nur, wenn es im Winter entschieden wurde (`karriereBuch.spieltag` vor dem letzten Spieltag).
- Die Wand (`seasonState.saisonWand`, `POST /api/saisonende/wand`) ist reine Erinnerung.
- Mit Kalender zeigt das Saisonfinale diese Schritte nur noch an; Playoff-Weiter und selbstöffnende Feier entfallen. Spiele ohne Kalender bleiben unverändert.

## Assistentin für die Routine (P12, `lib/assistent/`)

Ausbau der Delegation, nur Spiele mit Kalender. Der Mensch setzt je Team Grenzen: Gebäude reparieren bis X C je Woche, auslaufende Verträge bis X C Gehalt für Y Saisons verlängern, „Müde trainieren leicht“ (ab „überlastet“, 50). Ohne Vorgaben tut sie nichts.

- Sie hilft nur in Bereichen, die der Mensch **selbst** führt; an die KI abgegebene fasst sie nicht an.
- Gleiche Dienste und Phasen-Riegel wie der Mensch (Reparieren also nur im Management-Fenster zwischen den Saisons), nur Wissen aus dessen Dialogen.
- Grenzfälle bleiben beim Menschen: Gehalt über der Grenze, fremde Angebote, Abschiedsgedanken, Ablehnung, Gehaltsbudget, Apron, „lohnt sich nicht“.
- Sie läuft nach jedem gewerteten Spieltag und jeder Woche ohne Spiel, **nie beim Klick auf eine Vorgabe** (nur die Trainingsregel wirkt sofort, sie ist umkehrbar). Wer eine Stufe selbst setzt, behält recht, bis der Spieler wieder frisch ist.
- Anzeige seit P8 auf der Startseite („Deine Woche“, `app/foundation/assistentin/`), nicht mehr in den Einstellungen. Texte aus `assistent-stand.ts` (`assistentinLage`). Schreibweg `POST /api/assistent`.

### Sie denkt mit (27.12., `lib/assistent/vorausschau.ts`)

Chris, 27.12., wörtlich: „Punkt 1 finde ich super. Punkt 2 finde ich auch super.“ (an Zusagen und Fristen erinnern, vor dem Spieltag warnen, auch wegen müder Topspieler vor Derby oder Paradedisziplin), „Punkt 3 finde ich auch gut“ (Anfragen sortieren). Kein Flüstern beim Verhandeln. Zum Übernehmen: nicht in der Aufstellung, markiert, „aber man trotzdem ja die Möglichkeit hat, es trotzdem zu tun“.

- Höchstens ein großer Satz je Kalenderwoche, der wichtigste zuerst; „So machen“ und „Lass mal“ lassen sie bis zur nächsten Woche ruhen (außer es brennt: Verletzter aufgestellt, zu wenig Fitte). Ohne Anlass schweigt sie.
- Sie liest drei Spieltag-Wochen voraus, nur Wissen des Menschen, und nennt dieselbe Erschöpfung wie die Taktik-Seite; nie etwas über ein Karriereende.
- **„Soll pausieren“** (`seasonState.pausenMarken`, je Team und Spieltag): der Spieler verlässt die offene Aufstellung, der Platz bleibt frei. „Lücken füllen“, „Beste Aufstellung“ und die Aufstellungs-KI nehmen ihn nur, wenn sonst ein Platz leer bliebe. Selbst aufstellen löscht die Marke. Danach bestätigt sie („Erledigt, X pausiert heute. Y kann einspringen.“); „Doch nicht“ nimmt Marke und freien Platz zurück.
- Anfragen: die zwei ernsten liegen oben; unter der Grenze des Menschen (`anfragenAbProzent`, Standard aus) sagt sie nach dem Spieltag ab, auch in der Winterpause statt der 85 %. Selbst ausgeschriebene und laufende Verhandlungen bleiben.

**Einblendung auf den Seiten (27.12.).** Chris: „müsste die assistentin nicht als overlay quasi auf den seiten auftauchen und anbieten was sie tun kann und wenn man sie weg klickt wird sie nur noch so ien kleines icon am rand bis man sie wieder einblendet oder so?“ Nur neue Spiele („wenn sie im neuen ist passt“). Unten rechts, je Seite das Passende (`lib/assistent/einblendung.ts`); ohne Passendes nur das Symbol am Rand mit der Zahl neuer Anliegen. Weggeklickt bleibt weg (Browser-Merker je Spielstand und Team). Nicht in Arena, Draft, Wochenseiten und auf der Startseite mit Kalender (dort steht ihre Karte). **Verdeckt nichts (28.12.):** Die Karte sitzt nur dort, wo unter ihr weder Knopf noch Text oder Bild liegt (`app/foundation/assistentin/freier-platz.ts`, laufend nachgemessen); sonst bleibt sie das Symbol am Rand, ein Klick holt sie trotzdem. Die Anfragenzahl zählt Angebote aus dem Ausland mit (ohne Verhandlungstisch, sie führen ins Postfach).

## Startseite mit Kalender (P8, `app/foundation/start-kalender/`)

Nur Spiele mit Kalender und eigene Teams; alle anderen behalten `HomeModern`. Zwei Sichten: „Start“ (Kalender mit 29 Wochen, nächstes Spiel, die Karten, Assistentin, was läuft, Tabelle) und „Deine Woche“ (Karten groß, Assistentin mit Grenzen). Die eine Kopfzeile trägt Woche und „Weiter“: erst zu den Karten, dann der nächste Schritt; nur Dringendes hält auf (liegengelassene Meldungen nicht). In Wochen ohne Spiel übernimmt die jeweilige Wochenseite, sobald es sie gibt.

## Ansage vor dem Spieltag (P8, 27.12., `lib/ansage/ansage.ts`)

**Seit 02.01. in neuen Spielen durch die Herausforderungen ersetzt (`herausforderungen.md`).** Teil `ansage` der Regel `menschenRegel`, nur neue Spiele mit Kalender. Höchstens eine je Spieltag und Klub, freiwillig. Drei Vorschläge: eine der zwei Disziplinen „holen“ oder „X ist heute der Beste im Team“ (stärkster gesunder Spieler in den zwei Disziplinen, zählt nur bei Aufstellung).

| Lage (Kaderstärke-Rang der Liga) | klappt: Fans / Moral | schief: Fans / Moral |
|---|---|---|
| Favorit | +1 / 0 | −3 / −1 |
| offen (auch „bester Spieler“) | +3 / +1 | −3 / −1 |
| Außenseiter | +6 / +3 | −4 / −2 |

- Fans = `seasonState.arena[team].stimmung`, Moral je Spieler über `bucheMoral`. **Nie Punkte oder Wertung.** Remis: nichts.
- Nicht ausnutzbar: gemessen (gebuchte Ergebnisse gegen Ränge) holt der Favorit 79 %, knapp 45 %, der Außenseiter 16 %. Sicher bringt fast nichts, mutig ist im Schnitt ein Minus.
- Zu ist die Wahl, sobald der Manager eine Arena-Ansicht öffnet oder ein Ergebnis steht. Gezeigt = gebucht: `POST /api/ansage` lehnt ab, wenn die Lage sich geändert hat.
- KI-Klubs sagen nach Charakter und sparsam an (je Spieltag etwa jeder achte). Die Ansage des Gegners steht in einer Zeile auf der Startseite.
- Arenabote K09: verfehlte Ansagen (eine von Menschen sicher, höchstens eine von der KI), gehaltene nur bei Außenseiter.

## Gegnervorschau (27.12., `lib/foundation/start-kalender/gegner-vorschau.ts`)

Chris 27.12., wörtlich: „Und ich fände es gut, und zum Beispiel im Taktik-Screen, wenn man schon irgendwo die gegnerische Aufstellung zeigt. […] dann sollte man auch zumindest mal die Spielernamen da irgendwo reinpacken, selbst wenn die Slots falsch sind […] Okay, nächster Spieltag ist gegen die. Das ist das Team, das ist der Star. Da musst du aufpassen.“

- In „Nächstes Spiel“ (nur Startsicht): Liga-Platz und letzte Tagespunkte des Gegners, „Auf den musst du aufpassen“ (Star nur aus dem Kader des Tagesgegners: wer in seiner Disziplin im Liga-Vergleich am weitesten vorne steht, nur aus sichtbaren Werten, nicht wer die höchste Zahl hat), je Disziplin beide Ränge, Urteil ab 3 Plätzen Abstand, erwartete Namen, Verletzte. Vierergruppe und Staffel: die drei stärksten Gegner mit je einem Namen, der Rest wird gezählt.
- Klick auf eine kommende Woche: Kurzfassung in der Auskunftszeile.
- Keine zweite Rechnung: Namen und Spannen aus `schaetzeGegnerAufstellung`, Ränge nach Kaderstärke (`buildTeamDisciplineRankRowsFromGameState`, wie die Disziplin-Leiste im Teamprofil; nicht die Saisonpunkte). Im Spannen-Spiel gibt es Namen auch ohne Scouting (als Vermutung beschriftet), auf der Taktik-Seite genauso. Verletzte stehen nie in der Prognose des laufenden Spieltags.
- Zeile „Ihr Manager: …“ aus `managerCharakterFuer` (nichts Eigenes gerechnet), nur bei KI-Gegnern und in Spielen mit der Regel `kiDuell`, weil der Charakter nur dort wirkt.

## Einblendung „Die Saison läuft“ (`SaisonLauf.tsx`)

Ist seit dem letzten Besuch eine Woche vergangen, läuft der Kalender sichtbar bis heute. Reine Anzeige (nur im Browser gemerkt), überspringbar per Knopf, Leertaste, Enter oder Esc, aus bei „weniger Bewegung“.

## Wochenseiten und Preseason (P4, `app/foundation/saison-woche/`)

In einer Halt-Woche ersetzt die Wochenseite die Startseite. Rahmen und rechte Spalte (`WochenSeite`, `WochenSpalte`) teilen sich alle Phasen; eine neue Seite meldet sich in `wochen-seiten.ts` und in `WOCHEN_MIT_SEITE` (`lib/season/kalender-sperre.ts`). Was am Ende einer Woche passiert, steht in `lib/season/wochen-wirkungen.ts`.

- Preseason 1 Vorstand und Sponsor, 2 der große Markt, 3 der Kader steht.
- **KI-Klubs kaufen erst, wenn in Woche 2 alle Menschen „Fertig“ gemeldet haben** (`lib/season/preseason-markt.ts`); Saison 1 hat dafür den Draft.
- Nach Woche 3 ist das Fenster zu: Formkarten liegen bereit und die Apron-Linien stehen (`schliesseTransfersNachPreseasonAb`), „Transfers finalisieren“ entfällt. Liegengebliebene Vorschläge (Binde, Dauerkarten, Training, Gesicht, Werbegeld, Prämien) werden mit „Fertig“ übernommen.
- Die drei Marktvorschläge in Woche 2 passen **zusammen** in Ablöse, Gehalt, Kasse und Kaderplatz, heben verschiedene Disziplinen, und keiner will allein mehr als das halbe freie Gehalt (`preseason/markt-vorschlaege.ts`, nur Vorschlag, kein Deckel). Gibt es weniger, stehen weniger da.
- Vorstandskarten nennen, was man dafür verspricht; „mehr“ kommt aus der Freigabe oder, wenn er die nicht gibt, aus der Rücklage.
- „Nichts tun“ kauft, verkauft und unterschreibt nichts; erst „Die KI soll das machen“ übergibt die Woche.
- **„Die KI soll das machen“ in Woche 2** (nur Stempel `kiFensterPlan`, `POST /api/transfermarkt/ki-antwortet`): beantwortet die offenen Angebote an das eigene Team wie ein KI-Klub (`lib/market/ki-antwortet-angebote.ts`: annehmen, mehr fordern, absagen; Handschlag- und Mindestkader-Schutz) und beendet die Woche bzw. Runde. Gekauft wird nichts, eigene Gespräche und Bestätigungen bleiben liegen. Der Satz unter dem Knopf sagt das.

## Rivale und Neustart (27.12.)

- **Rivale aus der eigenen Liga** (`getPrimaryTeamRivalry`; Vorstandsziel, Verhandlungstisch): nur Spiele mit Kalender und zwei Ligen. Zuerst zählt, wen das eigene Team am wenigsten mag; ohne echte Rivalität in der Liga die stärkste Abneigung, ohne Abneigung keiner. Laufende Spielstände ohne Kalender bleiben.
- **Winterwoche und Neustart** (`lib/season/winter-durchgang.ts`): „Fertig“ schreibt mit dem Schließen der Woche den Merker `seasonState.winterDurchgangOffen`; der Durchgang löscht ihn im selben Schreibvorgang. Liegt er noch, holen Serverstart und das nächste „Fertig“ den Durchgang genau einmal nach.

## Winterpause (P5)

Drei Wochen: anbieten, verhandeln, letztes Wort. Ein Bildschirm mit bis zu vier Zeilen (Verkauf, Kauf, Vertrag), gemerkt in `seasonState.winterpause` (nur Zeilenliste, Wochennotizen, „zurückgestellt“; der Rest kommt aus Angeboten und Kader).

- Kein Spieltag läuft: kein Training, keine Erschöpfung, kein Spieltagsgeld, keine Fristen in Spieltagen.
- **Ein Durchgang der Klubs je Woche**, erst beim Wochenende (`lib/season/winterpause-wirkung.ts`). Während der Woche beantwortet `/api/transfermarkt/angebote` nichts sofort; angenommene Wechsel laufen trotzdem gleich.
- Woche 3 verfällt, was bei Menschen offen ist. Der Spielervermittler aus „Verträge bis zur Saisonmitte“ (`vertrags-mitte.md`) kommt erst dann, nach allen Angeboten.
- Verlängern über denselben Verhandlungstisch wie überall (`VerlaengerungsTischHost`). „X C zusagen“ gibt es nur, wenn der Spieler zu genau dieser Forderung der Vorschau sofort Ja sagt; das ist die Zahl aus dem Verlängerungsfenster. Die Marktformel-Zahl im Profil heißt „marktüblich“, nicht „Forderung“.
- **Genannter Preis** (`winterKaeuferAntwortet`): Liegt er über dem, was der KI-Klub zahlen will, bietet er einmal dagegen. Er steigt nur aus, wenn der Preis über dem 1,5-fachen Marktwert liegt (`WINTER_PREIS_UEBERZOGEN`).
- **Kleine Anfragen** (erste Anfrage unter 85 % Marktwert, `WINTER_KLEIN_ANTEIL`, Spieler nicht selbst ausgeschrieben) sagt die Assistentin beim Wochenende ab. Bis dahin stehen sie oben rechts und lassen sich zurückholen (`winterpause.geholt`).
- „Die KI soll das machen“ (`lib/season/winterpause-ki.ts`) führt die ganze Woche: Anfragen beantworten, Gegenforderungen bis 1,15-fachem Marktwert zahlen, Einigungen abschließen, in Woche 1 und 2 ein Gebot, auslaufende Verträge verlängern wie bei KI-Klubs. Zurückgestellte bleiben liegen, kleine Anfragen überlässt sie der Assistentin. Anfragen beantwortet dieselbe Rechnung wie in der Marktwoche (`ki-antwortet-angebote.ts`). Der Satz unter dem Knopf sagt das. Wer seine Transfers ganz delegiert hat, bekommt das bei jedem Wochenende von selbst. Der Steuermodus im Spielstand ändert sich nie.
- **Nach einem Ja** (Gespräch mit dem Spieler, letzte Bestätigung) steht der Schritt einzeln unter „Diese Woche“ (`winterNaechsteSchritte`): „Vertrag anbieten“ öffnet das Verhandlungsfenster, bestätigt wird auf der Zeile bzw. im Postfach.
- Während das Wochenende läuft, steht „Die Klubs verhandeln …“ über der Seite.
- Offen: Verhandeln läuft über den bisherigen Weg (Preis nennen bzw. nachbessern); der neue Tisch hängt an `verhandelt` in `WinterpauseSeite`.

## Kasse, Sponsorziel und „Heute gegen uns“ (27.12., nur Anzeige)

- Unter „Das braucht dich“ stehen zwei Kacheln (`GeldKacheln.tsx`): Kasse bis Saisonende mit tiefstem offenen Stand und Sponsorziel. Beide lesen `startseite.neu`, also dieselbe Rechnung wie Finanz- und Sponsorseite; ein Klick öffnet die jeweilige Seite.
- Auf dem Teamprofil des Tagesgegners steht links „Heute gegen uns“ (`lib/foundation/start-kalender/heute-gegen-uns.ts`): Ränge und erwartete Namen aus `baueGegnerVorschau`, keine eigene Rechnung. Der Verlauf bleibt über „Verlauf“ erreichbar. Die Ränge sind überall der Kader-Rang wie in der Disziplin-Leiste darunter (auch in „Nächstes Spiel“), nicht die Saisonpunkte, damit auf einer Seite nie zwei Ränge stehen.
