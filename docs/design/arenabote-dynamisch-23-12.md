# Der Arenabote: mehr Markt, Gerüchte und Aktuelles (Konzept 23.12.)

Stand: Konzept, Mockup und Textproben. **Kein Spielcode.** Gebaut wird erst nach Chris' „bau das“.

- Mockup: `public/mockups/arenabote-dynamisch-23-12.html` (Schalter oben oder per URL: `?ausgabe=a|b|c`, `&seite=1|2`, `&text=neu|heute`)
- Aufnahmen: `docs/design/arenabote-dynamisch-23-12/` (1920×1080 und 2560×1440)
- Alle Proben, Aufträge, Prüfberichte und Werkzeuge: `/mnt/project-files/abnahme/arenabote-dynamisch-23-12/`

## 1. Worum es geht (Chris, 23.12.)

Wörtlich, aus drei Nachrichten vom 23.12.:

> „Können wir mal in nem spiel die Arena haben und dort mehr Fokus auchcauf Gerüchte transfers etc legen? Wie in echt? Quais Gerüchteküche, Transfers, Verhandlungen, So was passiert aktuell, Verletzungen, Rekorde usw. Dynamischer vllt dass es auch mal mit api läuft sonnet selber formuliert und du daraus lernst und verbesserst oder so? Geht sowas?“ (06:36, die Aufzählung stand im Original untereinander)

> (06:55) „Daher lass uns das wirklich nur zum Upgraden benutzen, dass die API mal schreibt, wirklich dynamisch und auf die Ereignisse reagiert, weil daran kann man ja ein paar Bausteine irgendwie machen, die sich auch wirklich auf die Features beziehen, dass wir ja jetzt auch Verletzungen haben, Depressionen und was weiß ich was. […] das soll jetzt nicht auf jedes Team zugeschnitten sein, sondern das muss ja für alle gleichermaßen passen.“

> (07:00) „Der Fokus sollte schon auf Liga 1 oder auf der gespielten Liga liegen. […] Vielleicht hier und da mal so ein kleiner Verweis ans Ausland, wenn da was Spannendes passiert. […] Oder so Breaking News, wenn so wirklich so Superstars mal wechseln.“

Daraus vier Vorgaben für dieses Konzept:

1. **Mehr Gewicht** auf Gerüchte, Transfers, Verhandlungen, „Das passiert gerade“, Verletzungen und Rekorde.
2. **Kein Textmodell im laufenden Spiel.** Ein Modell schreibt ab und zu Probeausgaben aus echten Spieldaten, und aus den guten Formulierungen werden neue feste Bausteine. Die Zeitung im Spiel bleibt aus Bausteinen gebaut.
3. **Eine Zeitung für alle.** Chris, Franky und Ramona lesen dieselbe Ausgabe. Das eigene Team steht nur drin, wenn es wirklich die Nachricht ist.
4. **Schwerpunkt gespielte Liga**, dann die andere eigene Liga, Ausland nur bei Großem. Dazu eine **Eilmeldung**, wenn ein Superstar wechselt, und der Saisonstand.

## 2. Was heute fehlt (an echten Spielständen gezählt)

Geprüft an zwei Kopien: dem echten Spielstand „CF new“ (Spieltag 4) und einem Testlauf über eine ganze Saison.

- **Transferfenster zur Saisonmitte (Testlauf, Ausgabe 12):** 51 Wechsel, davon 23 ins Ausland, 6 geplatzte Verhandlungen. Die heutige Ausgabe druckt **keinen einzigen** davon.
- **Woche danach (Ausgabe 13):** 10 Vorverträge unterschrieben, darunter Vhor'Nath, die Nummer 2 der PP-Liste. Die heutige Ausgabe druckt **keinen**.
- **Verletzungen:** Im Testlauf fehlen zur Saisonmitte acht Spieler, einer davon 15 Spieltage mit „Koma nach Kopftreffer“. In der Zeitung steht davon heute nichts.
- **Eigenes Team:** In den Ausgaben 1 bis 5 von „CF new“ nennen 2 bis 4 von 12 Meldungen den Klub des einen Mitspielers. Bei 20 Klubs wäre etwa eine Meldung zu erwarten. Das Gefühl „immer Well Done“ stimmt also, und es ist so gebaut (Abschnitt 4).

## 3. Die neue Ausgabe: zwei Seiten

Eine normale Ausgabe hat künftig zwei Seiten statt einer. Beide füllen den Bildschirm ohne Scrollen.

**Seite 1, „Sport & Aktuelles“**

| Platz | Inhalt |
|---|---|
| Eilmeldung (rotes Band, nur wenn es eine gibt) | Superstar wechselt oder unterschreibt, Rekordablöse, schwere Verletzung eines Stars |
| Aufmacher | die größte Geschichte der Liga, egal von welchem Klub; darunter ein Kasten „Auf Seite 2“ |
| Vom Spieltag | drei Meldungen: Überraschung, Spieler des Spieltags, Serie oder Spiel des Spieltags |
| Saisonstand | Tabelle (oben 7, unten 3, mit Pfeilen), ein Satz dazu, Kasten „Aus Liga 2“ |
| Das passiert gerade | Kurzmeldungen mit Marke: Vertrag, Markt, Bau, Serie, Ausland |
| Lazarett | Meldung plus Liste: wer fehlt, womit, wie lange, wann zurück |
| Rekorde | Meldung plus neue Saisonbestwerte und die PP-Liste der Saison |

**Seite 2, „Markt & Gerüchte“**

| Platz | Inhalt |
|---|---|
| Transfers | die drei größten Wechsel als Meldung, darunter die Liste der teuersten mit Ablöse |
| Verhandlungstisch | geplatzte Gespräche, Körbe, Einigungen, die erst im nächsten Fenster vollzogen werden; darunter Verträge (verlängert, geplatzt, neu auf der Transferliste) |
| Gerüchteküche | vier Gerüchte mit Hitze-Anzeige (heiß, lauwarm, kalt) |
| Was wurde aus unserem Gerücht? | die Zeitung prüft sich selbst: Volltreffer, halb richtig, Ente; dazu die Trefferquote |
| Kommentar der Redaktion | eine These aus gezählten Tatsachen |

In einer ruhigen Woche ohne Wechsel rücken die Gerüchte über die ganze Breite (Mockup, Ausgabe A, Seite 2). Sonderausgaben (Halbzeit, Saisonende) bleiben, wie sie sind.

Im Mockup zeigt der Schalter „Heute im Spiel“ dieselbe Ausgabe mit den heutigen Texten daneben.

## 4. Eine Zeitung für alle

### Wo die heutige Zeitung Menschen-Klubs bevorzugt

| Stelle | Heute | Neu |
|---|---|---|
| Punkte je Meldung (`naehe` in `lib/zeitung/baustein.ts`) | plus 25 Punkte, sobald ein Klub eines Menschen vorkommt | entfällt |
| Füllregel (`lib/zeitung/ausgabe.ts`) | jede Ausgabe **muss** mindestens eine Meldung je Menschen-Klub haben, notfalls wird eine andere verdrängt | entfällt |
| Tabellentext (Z01) | jeder Menschen-Klub ab Rang 3 bekommt einen eigenen Satz | nur Spitze, Schluss, größter Sprung |
| Tabelle | Menschen-Klubs immer gezeigt und markiert | oben 7, unten 3, keine Markierung |
| Spruchband (Z39), Leserbrief (Z56) | immer die Kurve der Menschen-Klubs | die Kurve, bei der gerade etwas los ist |
| Überraschung, Zitat (Z28), Kabine (Z55) | bei Auswahl wird der Menschen-Klub vorgezogen | es zählt nur der Nachrichtenwert |
| Liga (`ladeSaison` in `lib/zeitung/lage.ts`) | die Zeitung zeigt die Liga des Lesers. Zwei Mitspieler in verschiedenen Ligen lesen zwei verschiedene Zeitungen | eine Ausgabe für das ganze Spiel |

Das eigene Team kommt weiter vor: wenn es gewinnt, verliert, kauft, verkauft, sich jemand verletzt. Es bekommt nur keinen Sonderplatz mehr.

### Was „gespielte Liga“ heißt

- **Gespielte Liga** ist jede Liga, in der mindestens ein Mensch einen Klub führt.
- **Alle Menschen in derselben Liga** (heute der Normalfall): Diese Liga bekommt Aufmacher, Spieltag und Tabelle. Die andere eigene Liga steht im Kasten „Aus Liga 2“ und überall dort, wo sie die größere Nachricht hat (Markt, Gerüchte, Rekorde, Eilmeldung).
- **Menschen in beiden Ligen:** Beide Ligen sind gleichberechtigt. Seite 1 zeigt zwei kurze Tabellen (je die ersten fünf), der Aufmacher ist die größte Geschichte aus beiden, die Meldungen vom Spieltag wechseln sich ab. Seite 2 ist ohnehin für beide Ligen gemeinsam.
- **Ausland:** höchstens eine Kurzmeldung, und nur bei Großem: ein Spieler aus den ersten zehn der PP-Liste geht ins Ausland, eine Rekordablöse, oder ein Auslandsklub kauft in einem Fenster drei oder mehr Spieler aus unseren Ligen.

## 5. Welche echten Daten jede Rubrik tragen

Alles hier steht schon im Spielstand. Die Zeitung erfindet nichts.

| Rubrik | Quelle im Spielstand | Was fehlt |
|---|---|---|
| Transfers | `transferHistory` (Spieler, von, zu, Ablöse, Art) | nichts |
| Unterschrieben (Vorvertrag) | `seasonState.vorvertraege`, Status zugesagt | nichts |
| Verhandlungstisch | `seasonState.angebote` (Status, Zahl der Runden), `vorvertraege` (Korb), `auslandsAngebotListe` | nichts |
| Verträge | `contractEvents` (verlängert), `gescheiterteVerlaengerungen`, `transferliste` | Vertrags-Ereignisse tragen nur eine Uhrzeit, keinen Spieltag |
| Gerüchte | offene Angebote und Vorverträge der Computer-Klubs, deren Wunschliste (`transferWishlist`, Stufe 1 bis 3) | Gedächtnis, was die Zeitung gemeldet hat |
| Lazarett | `injuryEvents` (Diagnose, Schwere, Dauer, Disziplin) | alte Spielstände haben keine Diagnose; wer die Liga verlassen hat, muss aus der Liste |
| Rekorde | gebuchte Spieltage (Bestwert je Disziplin, bester PP-Tag, Zuschauer), PP-Liste | Rekorde über mehrere Saisons brauchen das Rekordbuch |
| Bau | `facilityEvents` (fertiggestellt) | ebenfalls nur Uhrzeit, kein Spieltag |
| Seelische Leiden | 14 Leiden sind beschrieben (`lib/leiden/`), aber noch nicht gebucht | die Mechanik selbst |
| Sperren | nichts | es gibt noch keine Sperre für Spieler |
| Streit, Unruhe | Ereignis-Briefe (`ereignisBuch`), z. B. öffentliche Entschuldigung | nur wenige Ereignisse sind schon gebaut |

**Die eine technische Voraussetzung: Ausgaben einfrieren.** Heute wird jede alte Ausgabe bei jedem Öffnen neu aus dem aktuellen Spielstand gebaut. Deshalb können Klubs in alten Ausgaben in der falschen Liga stehen, und die Zeitung kann nicht wissen, welches Gerücht sie vor drei Wochen gedruckt hat. Vorschlag: Jede Ausgabe wird nach dem Spieltag **einmal** gebaut und im Spielstand abgelegt. Alte Ausgaben bleiben danach, wie sie waren.

## 6. Die Gerüchteküche

Jedes Gerücht hat einen **echten Kern** aus dem Spielstand. Erfunden wird nichts, aber nicht jedes Gerücht wird wahr.

| Hitze | Echter Kern | Wortwahl |
|---|---|---|
| Heiß | Ein Computer-Klub hat dem Spieler wirklich ein Angebot oder einen Vorvertrag vorgelegt, unterschrieben ist nichts | „Nach Informationen des Arenaboten …“ |
| Lauwarm | Der Spieler steht ganz oben auf der Wunschliste eines Computer-Klubs | „Angeblich …“, „Dem Vernehmen nach …“ |
| Kalt | Der Name steht irgendwo hinten auf einer Wunschliste | „Es wird getuschelt …“, „kann gut eine Ente sein“ |

**Auflösung.** Die Zeitung merkt sich jedes Gerücht. Wird es wahr, platzt es oder läuft es zum Fensterende aus, steht das unter „Was wurde aus unserem Gerücht?“. Im Testlauf: Von vier heißen Gerüchten aus Ausgabe 12 haben drei gestimmt, eines ist geplatzt (der Spieler unterschrieb woanders). Daraus wird die Trefferquote der Saison.

**Was nie in der Zeitung steht:**

- Pläne, Merklisten und laufende Verhandlungen der **Menschen**. Ein Mitspieler darf aus der Zeitung nie erfahren, was der andere vorhat. Abgeschlossene Wechsel und unterschriebene Vorverträge sind öffentlich, auch die der Menschen.
- **Summen** von Angeboten und laufenden Verhandlungen. Die Ablöse steht erst drin, wenn der Wechsel vollzogen ist.
- **Gründe**, die etwas über die Kasse verraten (zum Beispiel „Geld reichte nicht“), Kassenstände, Kredite, Leihen fremder Klubs.
- Wahre Werte unter dem Scouting-Nebel. Die Zeitung nennt nur, was gebucht und für alle sichtbar ist: Punkte, PP, Ergebnisse, Ränge.

## 7. Neue Bausteine (Z61 bis Z88)

Die Beispielzeilen stammen aus den Proben. Jeder Baustein bekommt wie heute mehrere Fassungen, damit er sich nicht wiederholt.

### Markt

| Nr. | Baustein | Auslöser | Beispiel aus der Probe |
|---|---|---|---|
| Z61 | Bilanz des Fensters (Aufmacher) | Fenster zu, mindestens 10 Wechsel | „Das Fenster ist zu, Flinkbrand kostete 62,1 C. 23 der 51 Wechsel führen ins Ausland.“ |
| Z62 | Wechsel vollzogen | jeder Wechsel mit Ablöse, die größten zuerst | „Für 32,5 C verlässt Haekazura Project Suicide in Richtung Sunburnt Bulls nach Solmara. Sonnenschutz ist in der Ablöse nicht enthalten.“ |
| Z63 | **Eilmeldung** | Wechsel oder Unterschrift eines Spielers aus den ersten fünf der PP-Liste, oder die teuerste Ablöse der Saison | „Vhor'Nath, Nummer 2 der PP-Liste, unterschreibt bei Hostile Takeover.“ |
| Z64 | Vorvertrag unterschrieben | Vorvertrag zugesagt | „Der Tank verlässt Natures Wrath zum Saisonende ablösefrei und bindet sich für 2 Saisons.“ |
| Z65 | Korb | Spieler lehnt das Angebot eines Computer-Klubs ab | „Die Hell Raisers blitzten ab: Marlowe entschied sich für ein anderes Angebot.“ |
| Z66 | Verhandlung geplatzt | Angebot zwischen Computer-Klubs gescheitert, mit Zahl der Runden | „Nach 2 Runden war Schluss. Der Kaffee soll noch warm gewesen sein, heißt es nirgends.“ |
| Z67 | Einigung, Vollzug im nächsten Fenster | Angebot angenommen, noch nicht vollzogen | „… sind sich einig, vollzogen wird im nächsten Fenster.“ |
| Z68 | Verlängert | Vertrag verlängert | „Die Raging Lunatics verlängern mit Vorath, dem drittbesten Punktesammler der Liga, um 2 Saisons.“ |
| Z69 | Verlängerung geplatzt | gescheiterte Verlängerung eines Computer-Klubs, ohne Grund | „Die Verlängerung … ist vorerst gescheitert.“ |
| Z70 | Neu auf der Transferliste | Eintrag auf der Liste, mit dem öffentlichen Anlass | „… setzen Tank Grumpp auf die Transferliste, weil der Kader zu groß ist.“ |
| Z71 | Ausland klopft an | Auslandsangebot abgelehnt (Entscheidung eines Computer-Klubs) | „Aurelien fragte an, die Antwort war kurz.“ (neu zu schreiben) |
| Z72 | Vertragsende naht | Spieler aus den ersten 20 der PP-Liste im letzten Vertragsjahr | „Bei den Silver Soldiers laufen 11 Verträge aus.“ |

### Gerüchte

| Nr. | Baustein | Auslöser | Beispiel aus der Probe |
|---|---|---|---|
| Z73 | Gerücht heiß | offenes Angebot eines Computer-Klubs | „Ein Vorvertrag liegt angeblich auf dem Tisch, die Tinte fehlt noch.“ |
| Z74 | Gerücht lauwarm | Wunschliste ganz oben | „Ein Wunschzettel ist freilich kein Vertrag.“ |
| Z75 | Gerücht kalt | Wunschliste hinten | „Das kann gut eine Ente sein, und sie watschelt schon recht auffällig.“ |
| Z76 | Aufgelöst, mit Trefferquote | ein gedrucktes Gerücht ist entschieden | „Unterschrieben hat Philip Marlowe bei den Lunatics. Fünfzig Prozent nennen wir intern Präzision.“ |

### Aktuelles

| Nr. | Baustein | Auslöser | Beispiel aus der Probe |
|---|---|---|---|
| Z77 | Lazarett mit Diagnose | neue Verletzung ab 2 Spieltagen oder eines Spielers aus den ersten 25 der PP-Liste | „Fox von Cold Steel erlitt im Mini DM eine schwere Stichwunde in die Seite und kehrt an Spieltag 17 zurück.“ |
| Z78 | Zurück | Rückkehr nach mindestens 4 Spieltagen | neu zu schreiben |
| Z79 | Schwere Verletzung eines Stars (Eilmeldung) | „schwer“ oder „sehr schwer“ bei einem Spieler aus den ersten zehn der PP-Liste | neu zu schreiben |
| Z80 | Seelisches Leiden | **wartet auf die Mechanik** | Regel unten |
| Z81 | Sperre | **wartet auf die Mechanik** | noch nichts |
| Z82 | Unruhe im Klub | Ereignis mit öffentlicher Antwort (z. B. öffentliche Entschuldigung, Wechsel angeboten) | neu zu schreiben |
| Z83 | Neuer Saisonbestwert | Bestwert einer Disziplin fällt | „… erreicht Ratatomb 108,2 und löst Malagor von den Hell Raisers ab, der bei 98,2 stand.“ |
| Z84 | Bestwert selbst verbessert | derselbe Spieler überbietet sich | „Den hatte Jolia Noireclair selbst an Spieltag 6 aufgestellt. Wer sonst soll es auch tun.“ |
| Z85 | Bau fertig | Gebäude fertiggestellt | „Hostile Takeover hat das Reha-Zentrum der Stufe 1 fertig gebaut.“ |
| Z86 | Aus der anderen Liga | immer | „Die Cash Creators führen mit 31,5 Punkten …“ |
| Z87 | Blick ins Ausland | nur bei Großem (Abschnitt 4) | neu zu schreiben |
| Z88 | Kommentar der Redaktion | eine gezählte Auffälligkeit | „Unsere These: Die Liga ist zur Nachwuchsabteilung fremder Kassen geworden.“ |

**Ton bei Verletzungen und Leiden.** Lazarett-Meldungen sind ernst und ohne Pointe (Bibel: Verletzung wiegt schwerer als Tod). Für seelische Leiden gilt zusätzlich: Die Zeitung schreibt nur, was der Klub mitteilt (Leiden, Dauer), nie eine Vermutung über den Grund, nie etwas aus Moral oder verdeckten Werten, kein Witz, und die Rückkehr bekommt eine eigene freundliche Meldung. Schon heute gibt es Diagnosen wie „Flashbacks nach dem Gemetzel“; die laufen in dieselbe Regel.

**Was kein Baustein werden kann:** Witze über einen bestimmten Namen. „Bei einem Berserker namens Kindness lohnt sich wohl das Kleingedruckte“ funktioniert nur bei diesem einen Spieler. So etwas ginge nur mit einer kleinen Kartei von Hand geschriebener Zeilen für bekannte Figuren.

## 8. Wie das Modell hilft, ohne im Spiel zu laufen

**Redaktionswerkstatt.** So sind die Proben in diesem Konzept entstanden, und so entstehen künftig neue Bausteine:

1. Aus einer Spielstand-Kopie zieht ein Skript das **Faktenblatt** einer Ausgabe: nur gebuchte, öffentliche Daten, schon gefiltert nach den Regeln aus Abschnitt 6.
2. Daraus wird ein **Schreibauftrag** je Meldung (Tatsachen, Länge, Ton, Grammatik der Klubnamen).
3. Ein Modell schreibt die Ausgabe nach dem **Redaktionshandbuch** (eine Seite Regeln, Vorbilder, „so nicht“-Liste).
4. Ein **Faktenprüfer** sucht in jeder Meldung nach Zahlen, Namen, Zitaten und Geldwörtern, die nicht im Auftrag standen, und nach Gerüchten, die als Tatsache formuliert sind.
5. Die besten Sätze werden zu festen Bausteinen mit Lücken. Was schief klang, kommt auf die „so nicht“-Liste.

Das kostet kein API-Guthaben, weil es in einem Arbeits-Thread wie diesem läuft, und es läuft nur, wenn es neue Features gibt oder Texte sich abnutzen.

**„Daraus lernen“, ehrlich gesagt:** Das Modell lernt nicht von selbst. Was bleibt, ist das, was wir aufschreiben: das Handbuch, die Vorbilder, die „so nicht“-Liste, und die Bausteine selbst. Jede Werkstatt-Runde startet mit dem Stand der letzten. Zusätzlich möglich: **Daumen hoch oder runter** an jeder Meldung im Spiel (im Mockup schon zu sehen). Die Daumen würden wie die In-Game-Meldungen gesammelt und in der nächsten Runde gelesen.

**Ergebnis der beiden Runden:**

| Probe | Meldungen | Wörter | Funde des Prüfers |
|---|---|---|---|
| A, ruhige Woche | 14 | 450 | 0 |
| B, Transferfenster | 25 | 733 | 2: „vier teuerste Wechsel“ (nachgezählt, stimmt) und „fremder Kassen“ (Bild, keine Zahl) |
| C, Woche danach | 23 | 587 | 1: „aus der dritten Reihe“ (Redewendung) |
| B mit dem kleinen Modell (Haiku) | 25 | 792 | 1 (wie B) |

Kein erfundener Name, keine erfundene Zahl, kein erfundenes Zitat, keine Summe. Der Prüfer ist bewusst streng und meldet auch Redewendungen.

Was die erste Runde gelehrt hat (alles Mängel am Auftrag, nicht am Modell): ein roher Gebäudename („analytics_room“), fehlende Artikel („vor Loaded Dice“), ein unwichtiger Rang 167, dreimal derselbe Schlusssatz. Nach der Korrektur blieb in Runde 2 eine Wendung übrig („Die Coined Cobras nach Aurelien zahlen“ statt „aus Aurelien“), die steht jetzt auf der „so nicht“-Liste.

**Von Hand nachgezogen** (im Mockup, nach Chris' Vorgabe „eine Zeitung für alle“): In Probe A war der Aufmacher noch die Niederlage von Well Done, weil die Vorlage aus der heutigen Zeitung kam. Im Mockup ist der Aufmacher der Tabellenführer, das Spiel von Well Done eine normale Meldung, und der Tabellentext nennt Well Done nicht mehr. Ebenfalls von Hand: die drei Kästen „Aus Liga 2“ und zwei Meldungen am Verhandlungstisch in Probe C. Die Datei `textproben.md` markiert diese Stellen.

**Das kleine Modell (Haiku)** schreibt richtig, aber trocken und wiederholt sich. Für die Werkstatt lohnt Sonnet.

### Zum Vergleich: die laufende API-Fassung

Würde ein Modell jede Ausgabe im Spiel selbst schreiben, läge eine Ausgabe mit Claude Sonnet 5.6 bei etwa 5 bis 7 US-Cent, eine Saison mit 22 Ausgaben also bei rund 1 bis 2 Dollar (Preisliste von Anthropic, abgerufen am 23.12.: 2 Dollar je Million Eingabe-Tokens, 10 Dollar je Million Ausgabe-Tokens; die Token-Zahlen sind aus den Zeichenzahlen der Proben geschätzt). Dafür bräuchte der Server einen Schlüssel, Internet, einen Faktenprüfer zur Laufzeit und die Bausteine als Rückfall, und genau das wollen wir nach Chris' Entscheidung nicht.

## 9. Bau in Scheiben (nach Chris' „bau das“)

| Scheibe | Inhalt | Größe |
|---|---|---|
| Z-1 | Eine Zeitung für alle: Bevorzugung raus, eine Ausgabe für beide Ligen, Kasten „Aus Liga 2“ | klein |
| Z-2 | Ausgaben einfrieren; Spieltag an Vertrags- und Bau-Ereignissen | mittel |
| Z-3 | Seite 2 „Markt & Gerüchte“ mit Z61 bis Z72 | groß |
| Z-4 | Gerüchte mit Hitze und Auflösung, Z73 bis Z76 (braucht Z-2) | mittel |
| Z-5 | Eilmeldung, Lazarett, Rekorde, Kommentar: Z63, Z77 bis Z79, Z83 bis Z88 | mittel |
| Z-6 | Leiden, Sperre, Unruhe (Z80 bis Z82), sobald die Mechanik da ist | später |
| Z-7 | Daumen im Spiel und Sammelweg | klein, wahlweise |

Jede Scheibe ist reine Anzeige plus, bei Z-2, eine Ablage im Spielstand. Die Wertung wird nicht berührt.

## 10. Fragen an Chris

1. **Zwei Seiten** (Sport und Aktuelles, Markt und Gerüchte) oder lieber alles auf einer? Empfehlung: zwei, damit die Schrift groß bleibt und Platz für Listen ist.
2. **Seelische Leiden:** Soll die Zeitung das Leiden beim Namen nennen („pausiert wegen einer Depression“), ernst und als Mitteilung des Klubs, oder nur „fehlt aus gesundheitlichen Gründen“? Empfehlung: beim Namen nennen, sonst erfährt man es von anderen Teams nie.
3. **Körbe für Mitspieler:** Wenn ein Mensch mit einem Angebot abblitzt, bleibt das privat. Einverstanden? Empfehlung: ja, privat.
4. **Daumen** an den Meldungen im Spiel: gewünscht?

## 11. Verbrauch

- Sonnet 5.6: 6 Schreibläufe, zusammen rund 0,43 Mio. Tokens.
- Haiku 5.5: 2 Schreibläufe, zusammen rund 0,24 Mio. Tokens.
- Opus: 0.
- Fable (dieser Thread: Lesen, Daten, Mockup, Konzept): der weit überwiegende Teil, geschätzt über 90 %. Die genaue Zahl steht in der App; Selbstschätzungen der Threads waren bisher unzuverlässig.
- API-Kosten: 0. Es wurde kein Schlüssel angelegt und kein bezahlter Aufruf gemacht.
