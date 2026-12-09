# PM-Stand und Plan (08.12.)

Chris hat gefragt: „Diese ganzen Punkte und die Zusammenfassung, was erledigt werden muss, das kannst du auch jetzt schon einmal runterschreiben, auch mit den anderen offenen Punkten, damit ich einmal sehe, was du als nächstes alles angehst, was die Probleme waren und wie es dann nächste Woche besser und effizienter weitergeht.“

Dieses Dokument ist die Arbeitsgrundlage für Samstag, 12.12., 16:05 Uhr.

---

## 1. Was schiefgelaufen ist

Am Dienstag waren schon 94 % des Kontingents verbraucht.

- **Zu viele Agenten gleichzeitig.**
  - Bis zu 18 Agenten liefen parallel auf einem Rechner mit 15 GB RAM.
  - Builds, tsc und Messläufe wurden reihenweise vom Speicher abgebrochen, dann neu gestartet und bezahlt.
  - Agenten warteten stundenlang auf Sperren.
- **Opus statt Sonnet für die Umsetzung.** Football, Fechten, Overlays, HUD, Kamera, Shootout und Bahn liefen auf Opus. Laut Regel baut Sonnet.
- **Zu lange Messläufe.** Mehrere Saisons mit zwei Saatstämmen, und der Agent lief die ganze Zeit mit.
  - Allein am 07.12. hatten 9 Agenten je 450.000 bis 770.000 Tokens, über 20 Agenten zusammen rund 9 Millionen.
- **Jede Meldung sofort ein neuer Agent.** Fünf Agenten haben gleichzeitig in der Arena gearbeitet. Folgen: Abstimmungsaufwand, Merge-Konflikte und doppelte Arbeit.
- **„Fertig“ ohne Beweis.** „HUD überall fertig“ stimmte nicht. Chris musste Basketball, Fechten, Staffel und Takeshi einzeln melden. Daraus wurden drei zusätzliche Agenten.
- **CI- und PR-Ereignisse.**
  - Jedes CI-Ereignis weckt den PM.
  - Die festen Zählwerte in Wächter-Fixtures (`arena-sonden-schluessel`) und die Stempel-Klammerketten in drei Dateien haben fast jeden Merge in einen Konflikt gezogen.

## 2. Neue Arbeitsregeln

Chris hat sie am 08.12. bestätigt. Sie kommen am Samstag als erster Schritt in `docs/regeln/arbeitsweise.md`.

1. **Höchstens 5 Agenten gleichzeitig.**
2. **Sonnet setzt um.** Opus nur für unabhängige Reviews, Wertungsänderungen und heikle Eingriffe in die Arena-Engine. Fable nur für echte Konzeptfragen, mit klarem Umfang.
3. **Ein Agent pro Bereich, nicht pro Symptom.** Zum Beispiel ein Arena-Agent, der die Arena-Punkte nacheinander abarbeitet.
4. **Live-Meldungen sammeln.** Während einer Spielsitzung sammeln, nach Bereich sortieren, ein Auftrag je Bereich. Sofort nur bei echten Blockern.
5. **Kurze Simulationen.**
   - Standard sind 1 Saatstamm und 1 Saison bzw. ein kleines n.
   - Ein zweiter Saatstamm nur bei knappen Ergebnissen.
   - Messläufe laufen als Hintergrund-Skript; der Agent prüft erst bei der Fertigmeldung.
6. **Verbrauchswarnung.** Ab 15 bis 20 % an einem Tag warnt der PM. Das ist keine harte Sperre. Der PM meldet die Token-Zahl jedes Agenten.
7. **„Fertig“ nur mit Kontaktbogen.** Gilt für alle 20 Disziplinen und jedes Format. Die Regel steht schon in `docs/regeln/ui-stil.md`, seit #2048.
8. **tsc und volle Testläufe nur in der CI.** Lokal nur gezielte Tests.
9. **Standard-Briefing als Datei** (`docs/regeln/agent-briefing.md`). Locks, Endzeilen, Speicher und PR-Format stehen dort, statt in jedem Auftrag wiederholt zu werden.
10. **Kleine PRs, am selben Tag gemergt.** Fertige Agenten sofort beenden.

### Vorschlag CI (Chris entscheidet am Samstag)

- **Sammel-Branch je Tag statt direkt auf main.**
  - Merges gehen ohne Warten in den Sammel-Branch.
  - CI-Fehler werden dort gesammelt behoben.
  - Einmal täglich geht ein grüner Stand nach main.
  - Main deployt automatisch auf den Live-Server. „Erst alles mergen, dann CI fixen“ direkt auf main würde ein rotes Spiel live bringen und Chris' laufenden Spielstand treffen.
- **PRs nicht mehr einzeln abonnieren.** Stattdessen ein Merge-Durchgang pro Stunde.
- **Wächter-Fixtures rechnen ihre Anzahl selbst.** Kein fester Zählwert mehr in `arena-sonden-schluessel.json`.
- **Stempel zentral registrieren.** Nicht mehr in drei Dateien als Klammerkette (`save-repository`, `legacy-matchday-result-apply-service`, `neues-spiel-regelstand`).
- **Kontaktbogen als GitHub-Workflow.** Build und Aufnahmen laufen in der CI und kommen als Anhang zum PR. Es gibt keinen lokalen Build mehr.

### Grundsatz Disziplinen (Chris, 09.12., wörtlich)

„wir müssen erstmal konzepte erstellen für jede diszi die funktionieren, gut aussehen und interessant sind, wenn die umgesetzt sind UND von mir abgenommen dann kannst du am ende einen lauf balancing machen anstatt immer test läufe zu machen ob rho etc noch passen. das müssen wir EINMAL am ende machen“

Folgen für die Arbeit:
- **Reihenfolge je Disziplin:** Konzept (Fable: Mockup + Erklärung), dann Chris' „bau das“, dann Umsetzung (Sonnet), dann Abnahme durch Chris (Optik, Spielgefühl). Keine rho-, Pp- oder Dauer-Messläufe zwischendurch.
- **Balancing einmal am Ende:** ein gebündelter Lauf über alle 20 Disziplinen (rho ≥ 0,75, Pp ≤ 25, Spieldauer). Danach den Fingerabdruck einmal neu schreiben.
- **Bis dahin schützt ein Stempel den Live-Spielstand:** Neue Disziplin-Mechaniken kommen hinter einen Regel-Stempel (Rückweg `=alt`). Live bleibt die abgenommene Wertung aktiv, bis das End-Balancing durch ist. Der Fingerabdruck-Wächter bleibt damit grün, ohne Zwischenmessungen.
- Diese Regel in `docs/regeln/abnahme-arena.md` und `docs/regeln/arbeitsweise.md` eintragen (Einzeiler in CLAUDE.md).

### Vision „dreckiger Sport“ (Chris, 09.12., höchste Priorität für die Disziplinen)

Chris: Olympiade der Welten ist eine Sportsimulation auf dreckigem Sport (Vorbild „Mean, Ugly, Dirty Sports“, Teamfight Manager, „Eslabong“ – bei Chris nachfragen, was gemeint ist). Rempler, Angriffe, sich gegenseitig fertigmachen, Rivalität zwischen Teams. Nahkämpfer prügeln direkt aufeinander ein, Fernkämpfer (Hunter, Ranger, Magier mit Fernzaubern) sind an ihren Waffen erkennbar und halten Abstand. Die Slots sollen jedem Charakter eine eigene Persönlichkeit geben. Basketball: Defense, Steals, Rebounds, Würfe erschweren müssen sichtbar sein. Staffel: Rempler. TDM: Movement, Ranger fliehen. Chris will das nicht je Disziplin einzeln diktieren müssen.

Vorschlag (Antwort an Chris 09.12., ab Samstag ausarbeiten):
1. **Leitbild-Dokument** `docs/design/leitbild-dreckiger-sport.md`: Säulen, Vorbilder, je Disziplin „so sieht dreckig hier aus“, plus ein **Kontakt-Check**, den jedes Konzept bestehen muss (Teil des Kontaktbogens). Chris nimmt das Leitbild einmal ab.
2. **Ein gemeinsamer Kern für alle 20 Disziplinen**, statt 20 Einzellösungen:
   - Kampfrollen aus Klasse und Waffe: Nahkampf, Fernkampf, Magie, Heiler, Assassine.
   - Verhaltens-KI je Figur: Zielwahl (Schwache picken, Boss fordern, Rache), Positionierung (Ranger halten Abstand, Tank schützt), Charakter aus Slots und Attributen.
   - Körperkontakt: Kollision, Rempler, Rückstoß, Taumeln, Tackle.
   - Dreck-Ebene: Fouls, Revanche, Rivalitäten.
   - Trefferfeedback: Aufblitzen, Rückstoß, Staub, VFX.
3. **Umkehr der Architektur, wo nötig:** Das sichtbare Geschehen entscheidet das Ergebnis, statt ein vorab gerechnetes Ergebnis nur nachzuspielen. Balancing einmal am Ende (Grundsatz oben).
4. **Pilot TDM** (reinste Form), dann Fechten/Kampf, Basketball (Defense, Steal, Rebound, Block), Staffel/Bahn (Rempler), Football. Chris bekommt früh kurze Videos zu sehen.
5. **Animations-Baukasten statt aller Figuren:** wenige wiederverwendbare Posen (Nahkampfschlag, Schuss/Zauber, Treffer, Niederschlag, Schubsen, Abwehr/Arme hoch, Klettern, Steal/Rebound). Nur für die ca. 100 aktiven bzw. bekannten Charaktere, in Monatsschüben mit freiem Guthaben. Jeder Schub mit Kostenschätzung zur Chris-Freigabe.

### Vision behalten und durchsetzen (Chris, 09.12.)

Chris: „du musst mir sagen können, wie du es schaffst, das zu behalten und als Projektmanager auch durchzudrücken … dass wir so Guardrails haben … ob es Sinn macht, eine Fragerunde zu machen, dass du mich Dinge fragst zu den Disziplinen mit Handlungsvorschlägen aus anderen Spielen.“ Ziel: Es soll richtig Spaß machen, auch allein gegen die KI. Welt, Charaktere und Teams stehen im Mittelpunkt (seit über 20 Jahren Chris' Projekt). Dazu kommt minimale Interaktion mit dem eigenen Team während der Disziplin.

Samstag, direkt nach Schritt 0 (Wächter):
1. **Vision-Interview:** in Blöcken. Allgemein: Welt, Rivalitäten, Spaß solo gegen die KI, Eingriffe während des Spiels, Muss-/Nie-Listen. Danach je Disziplin Fragen mit 2–3 konkreten Vorschlägen aus Vorbildern (Mean Ugly Dirty Sports, Blood Bowl, Speedball 2, Teamfight Manager, NBA Jam, Mario Strikers u. a.). Chris wählt oder korrigiert.
2. **Ergebnis:**
   - `docs/design/leitbild-dreckiger-sport.md` (Design-Bibel)
   - 20 Disziplin-Steckbriefe: Fantasie, was man sieht, was der Spieler entscheidet, Dreck-Elemente, Rollen, „berechnet wird, was man sieht“
   - Chris nimmt beides einmal ab.
3. **Guardrails:**
   - Leitbild-Kern (3–5 Sätze) in CLAUDE.md; das Leitbild ist Pflichtlektüre im Agenten-Briefing für jede Disziplin-Aufgabe.
   - Konzept-Tor: Ohne erfüllte Steckbrief-Checkliste wird kein Konzept vorgelegt.
   - Phasen-Schalter: In der Konzeptphase meldet der Wächter jeden Messlauf (rho, Pp, Dauer) als Verstoß.
   - Konzeptänderungen nur über Chris, mit Datum im Steckbrief. Agenten ändern kein Konzept eigenmächtig.
   - „Fertig“ nur nach Chris' Abnahme mit Video.
   - Ein Vision-Board (20 Disziplinen × Kriterien) zeigt den Stand auf einen Blick.
   - Der wöchentliche Prüfer prüft auch die Vision-Kriterien.
   - Wenn Chris unzufrieden ist: zuerst die Leitplanke reparieren, dann das Symptom.

### Ergänzungen Chris, 09.12. abends (Vision-Umsetzung)

- **Simulation = Bild, technisch:** Eine deterministische Simulation mit Saat. Server und Browser rechnen mit demselben Code.
  - KI-Begegnungen laufen kopflos in Node, ohne Grafik und ohne Chromium, nacheinander.
  - „In ein Topspiel reinspringen“ = mit derselben Saat neu abspielen; kein Speicher nötig.
  - Live-Eingriffe des Menschen werden als Eingaben mit Zeitstempel gespeichert und vom Server nachgerechnet.
  - Zu prüfen: Rechenzeit je Begegnung auf dem Server (3,7 GB RAM, alter Prozessor). Kein Upgrade möglich; Festplatte kann Chris zubuchen.
  - Der Server-Arena-Pfad über Chromium (`lib/battle/arena-chromium-*`) soll durch den Node-Pfad (`--node`) ersetzt werden.
- **Formate:** Mindestens 20 Disziplinen, jede als Team- und als Solo-Wertung (Solo bei 3v3 endet z. B. 2:1). Dazu **je Disziplin zwei klar verschiedene Varianten**, damit pro Saison beide vorkommen.
  - Stand: Varianten gibt es erst für 6 Disziplinen (Spurt 3, Hockey, Breaking, Basketball, Football, Gewichtheben), 14 fehlen.
  - Am Samstag Übersichtstabelle 20 × Varianten × Modus erstellen.
- **Kampfrollen per Bildsichtung:** Jeden Charakter anhand von Spielerbild und Figur taggen: Nahkampf, Fernkampf, Magie, Heiler, Waffe. Viele Rogues sind Fernkämpfer, also sauber prüfen.
  - Zuerst die ca. 300 aktiven Charaktere (Sonnet mit Bildern), Stichprobe durch Chris.
- **Persönlichkeiten nutzen:** Sie existieren schon (`persoenlichkeits-taxonomie-konzept-08-11.md`, `kontakt-persoenlichkeit-16-11.md`, Kontakt-Regler Schritt 0 `arena-engine/20-02`, Kampf `52-01`), wirken aber nur in wenigen Disziplinen.
  - Verhalten aus Slots, Attributen, Traits und Persönlichkeit: relentless/reckless Tanks, Rogues jagen Fernkämpfer und stauben Kills ab, Tanks schützen Heiler.
- **Schiedsrichter:** Spieler beschweren sich, der Schiedsrichter verwarnt, das steht im Log, wo es passt (z. B. Takeshi). Eine Schiedsrichter-Figur braucht Chris-Freigabe.
- **Animations-Pilot:** Liste „benötigt / vorhanden“ für den gemeinsamen Kern. Alle Figuren und Animationen für die zwei Testteams bauen (welche zwei, fragt der PM bei Chris nach).
  - Kosten messen, dann hochrechnen. Faustregel heute: 1 Generation je Richtung, 3 Richtungen (W gespiegelt), also etwa 3 je Animation und Figur. 10 Animationen × 30 Figuren ≈ 900 Generationen, plus fehlende Standfiguren.
  - Bei 5000 im Monat (davon höchstens 1200 für GMs, Sponsoren, Items) reicht das für rund 120 Figuren mit 10 Animationen im Monat.

### Spiel-Bibel: Kern und Leitplanke (Chris, 09.12. spätabends)

- **Korrektur Kern:** Olympiade der Welten ist ein **Fantasy-Sport-Manager mit Auto-Battling**, kein reines Sportspiel. „Wie ein Football-Manager in brutal, mit Multiplayer, mit Auto-Battling“. Was man sieht und was ausgeführt wird, ist wie bei **Teamfight Manager**; Ziel: mit dem Team an die Spitze. Eigener Stil und eigene Optik, **Dark Fantasy**. Vorbilder: Teamfight Manager (Hauptvorbild), Mean Ugly Dirty Sports.
- **Interview läuft ab sofort im Chat** (Chris: Reden kostet wenig). Antworten wörtlich sammeln; daraus wird die Bibel.
- **Bibel kurz halten:** `docs/design/spiel-bibel.md`, höchstens ca. 150 Zeilen. Kern (5 Sätze) als Einzeiler-Block in CLAUDE.md.
- **Wächter für die Vision:**
  - Bei Konzept-, Design- und Disziplin-Aufträgen (Fable-Konzepte, Disziplin-Bau, Mockups) muss das Briefing auf die Bibel verweisen. Der Agenten-Wächter prüft das bei Fable und bei Beschreibungen mit Disziplin- oder Konzept-Bezug.
  - Bugfixes und kleine Teilaufträge brauchen die Bibel nicht.
  - Der PM kennt die Bibel immer, sie wird beim Sitzungsstart als Kurzfassung angezeigt.

### Technik-Entscheidungen Chris, 09.12. spätabends

- **Reihenfolge am Spieltag:**
  - Die Partien der Menschen (Chris, Franky; bei Vierer-Disziplinen höchstens 8 Teams im eigenen Kosmos) zuerst vorab simulieren, damit es schnell losgeht.
  - Alle übrigen Begegnungen von D1 und D2 rechnet der Server im Hintergrund, während die Menschen zuschauen.
  - **Harte Vorgabe:** keine 20 Minuten. Ziel: KI-Rest eines Spieltags in höchstens 2 Minuten auf dem Server; am Samstag messen.
- **Konferenzschaltung:** In der Live-Tabelle während der eigenen Partie sieht man den Stand der anderen Begegnungen zur gleichen Spielminute („Mavericks gegen Zero Heroes, Minute 3“). Nach der Disziplin kann man in jede Begegnung hineinspringen (Neuabspielen mit derselben Saat).
- **Ruckeln bei Takeshi (24 Läufer):** Ursache ist noch ungemessen. Am Samstag profilieren: Logik und Zeichnen trennen (feste Logiktakte, Zeichnen interpoliert), Zeichenkosten senken.
- **Zeichnen:** nur im Browser des Spielers. Der Server rechnet nur und braucht dafür kein Chromium.
- **Varianten-Regel:** Jede Disziplin hat mindestens 2 klar verschiedene Varianten. Über die Varianten hinweg muss es Team **und** Solo geben. Ergibt eine Variante als Solo keinen Sinn (Basketball 6v6), kommt eine dritte Variante dazu, z. B. Streetball 1v1 auf einen Korb. Das gilt ebenso für Battlefield u. a.
- **Kampfrolle und Waffe als festes Spielerfeld** in den Stammdaten (wie die Attribute), einmal per Bildsichtung befüllt, von Chris korrigierbar.
- **Animationen:** Doppelnutzung über Disziplinen hinweg suchen (Angriff in TDM, Mini-DM, Rempeln usw.). Mit Blick auf 1.0 gehen die Generationen künftig vor allem in Disziplin-Assets und Animationen, weniger in GMs und Sponsoren.
- **Kamera- und Bühnenkonzept (Fable):** keine einzelne Bitmap als Feld (nur bei I-Spy o. ä. ok). Gekachelte Strecken, denen die Kamera folgt (Time Trial), mehrere Perspektiven.
  - Chris' Idee: **2D-isometrisch (2,5D)**. Die Figuren sind schon `low top-down` mit 8 Richtungen als Standfigur, die Animationen bisher nur S/O/N (W gespiegelt).
  - Die Logik läuft auf einer Bodenebene (x/y), damit stehen Figuren nebeneinander statt sich zu überdecken und schubsen sich in alle Richtungen. Die Kulissen werden isometrisch gebaut.
  - Kostenfrage: Diagonalen brauchen 5 statt 3 Richtungen je Animation (ca. +67 %).

## 3. Was in den letzten Tagen gemergt wurde, und wie sicher es ist

Ehrlich gesagt: Bei allen gemergten PRs war die CI grün. Wo die Wertung berührt wird, stimmt der Fingerabdruck mit dem Soll überein. Im Bild geprüft ist aber nicht alles. Den Gesamtcheck am Live-Spielstand über alle 20 Disziplinen gibt es noch nicht; er ist Schritt 2 am Samstag.

| PR | Inhalt | Prüfstand |
|---|---|---|
| #2042 | D-P-Kader komplett, 40 neue Tode, Blutfarben, Nord-Reparaturen | Kontaktbögen vom PM gesichtet |
| #2049 | Lauf-Streifen von 11 Figuren repariert | Kontaktbogen vom PM gesichtet |
| #2043 | Bahn: Blickrichtung folgt der Strecke, Laufen nie als Angriff | Bildfolge Staffel gesichtet |
| #2046 | Fechten: Ausfall trifft am Körper, Parade, Riposte, Doppeltreffer-Banner korrekt | Bildfolge gesichtet |
| #2045 | Football Goal-Line: Ball als Sprite, Snap, Kontakt und Tackles | Bildfolge gesichtet |
| #2050 | Neues HUD als Vorgabe nach jedem Disziplinwechsel, alter Seitenmodus weg | Chris' Ablauf plus Staffel und Tennis gesichtet, **übrige Disziplinen nicht im Bild** |
| #2047 | Overlays: Vierergruppen, Parallel-Ergebnisse, Live-Tabelle, LEISTUNG je Spieler | Staffel und Fechten bei 1920 gesichtet, **Feldspiel, Bühne, Kampf-Pod und Takeshi nicht im Bild** |
| #2040 | Alte Einlauf-Vorstellung entfernt | Basketball vorher/nachher; Mutator-Chips, Gegner-Aufschlüsselung und Basketball-Skillkarte fallen weg (siehe offene Punkte) |
| #2039 | Einsatzliste: Kapitän gezeigt = gebucht, Aufschlüsselung mit Rollenpassung, Porträt im Kreis | Bild gesichtet, nur 1920 |
| #2041 | Erklärkästen ins ⓘ-Infofenster | nur CI, **keine Aufnahmen** |
| #2035 | Gast-Rückfall symmetrisch (Wertung, Stempel) | CI und Fingerabdruck, Stempel-Lücke behoben |
| #2037 | Training: Leicht < Mittel < Hart, Wunsch wirkt über Moral | CI |
| #2051 | Trainingstempo 1,5 (Stempel, ab Saisonwechsel) | CI, Fingerabdruck, 4 Tests |
| #2038 | er/sie, sein/ihr nach Geschlecht | CI |
| #2036 | Bauzeit für Gebäude | CI |
| #2033 | Flow nach den Transfers zu Gebäuden und Training | CI |
| #2031 | Vertragsende = Verkauf zum VK (Regeltext) | CI |
| #2048 | Regel: Arena-Vorgaben gelten für alle 20 Disziplinen, Kontaktbogen-Pflicht | Doku |

Durch die vielen parallelen Agenten ist nach heutigem Stand nichts verloren gegangen. Alle angehaltenen Arbeiten liegen als WIP auf ihren Branches, siehe Abschnitt 4. Die Merge-Konflikte hat der PM aufgelöst und jeweils über CI und Syntaxprüfung abgesichert. Ein **Live-Check aller 20 Disziplinen** steht trotzdem noch aus.

## 4. Angehaltene Arbeit (WIP-Branches, nicht gemergt)

| Branch | Stand | Was fehlt |
|---|---|---|
| `claude/sponsoren-sterne-bau-07-12` | Sterne-Sponsoren, Liga-Faktor ohne Kader-Ersatz. GuV bei F 1,0: −1,2 bis +2,2 C; F 0,8: −14,4 C | Nachmessung (Zusage 80 %, Schere S1), Aushängeschild-Ziel ab S2 zu schwer, Aufnahmen, PR |
| `claude/kapitaen-bau-07-12` | Kapitänsprofil, alle Disziplinen ≤ 5 pp, Tests grün | Aufnahmen, Mockup-Abgleich, PR |
| `claude/tutorial-bau-07-12` | Etappen 1–3, 30 Schritte | Bildprüfung mehrerer Seiten, Texte aus `seiten-info.ts`, Etappe 4 |
| `claude/punkte-grossdisziplinen-07-12` | 3/1,5/0 bei 5–6 Startern, Pod 3-2-1-0, Arena-Programm. S1 gemessen: 50,8 % der Punkte aus großen Disziplinen | S2/S3, zweiter Saatstamm, Platz 3 im 2er-Pod 0,5 Punkte, Aufnahmen, PR |
| `claude/spieltagswertung-sortierung-07-12` | Regel `tabellenDifferenz`, Sortierung, Solo-Fehler in E1 umgangen | Kalibrierung als Tore beider Seiten (D-P 2045:1359 ≈ 10:4, C-C 1554:801 ≈ 6:1), Messtabelle an Chris |
| `claude/feldspiel-kamera-07-12` | Kamera folgt der Aktion, Minimap, Knopf | Aufnahmen, Phase B (größeres Feld) messen |
| `claude/basketball-shootout-countdown-07-12` | Knappe Uhr, Tempo sichtbar, rho ≥ 0,78 | k=2 unter dem Ziel 0,80, Fingerabdruck, Bildfolge, PR |
| `claude/arena-leiste-oben-07-12` | Steuerleiste oben, Impact unten | Prod-Durchgang mit Aufnahmen, PR |
| `claude/arena-spielende-mockup-07-12` | Mockup des Spielende-Screens | Browser-Prüfung, an Chris |
| `claude/vorstand-ziel-tausch-konzept-07-12` | Mockup Zieltausch, Lieblingsspieler, ⓘ | Browser-Prüfung, an Chris. Zwei echte Fehler gefunden: Vorprüfung ≠ Wirkung, und das Gespräch wird trotz Systemablehnung verbraucht |

## 5. Offene Punkte aus Chris' Meldungen (für Samstag)

**Arena**
- Takeshi neu denken, Konzept mit Fable: Wellen zu je 4 Figuren, Zwischenzeiten, Geist. Die Karte füllt heute nur die halbe Fläche, die Etiketten stapeln sich.
- Bahn-Disziplinen: sichtbarer Kontakt (Rempeln, Positionskampf, Überholen).
- Time Trial: Fokus per Klick auf Spieler, selbst scrollen im Höhenprofil.
- Wieder ins HUD: Mutator-Chips, Gegner-Aufschlüsselung, Basketball-Skillkarte (fehlen seit #2040).
- Solo/Team vorher klar: Einsatzliste und Score-Banner zeigen den Modus. Team-Modus als Summe (85:57), Solo-Modus als Duelle (5:0).
  - Chris, 09.12. (Bild Aufstellung Wettessen/Gewichtheben): Schon in der Aufstellung, in der Kopfzeile je Disziplin (D1 · WETTESSEN, D2 · GEWICHTHEBEN) und in der Einsatz-Zeile, muss stehen, ob Team-Disziplin (Summe zählt) oder Solo 1v1 (Duelle zählen). Gelesen aus `lib/resolve/wertungs-modus.ts`, gezeigt = gebucht.
- Diagonal-Animationen SO/NO: offene Frage an Chris, „mit Laufen zuerst“ oder nur A/T/T.
- Neue Figuren für Neyrissa und Keg (A-A), nur mit Chris' Freigabe.
- Fechten-Taktik: Finten, vor und zurück.
- Automatischer Arena-Sichtwächter über alle 20 Disziplinen.

**Seiten**
- Einsatzliste: mehr Platz für die Slots, Hover-Infos verdecken keine Karten, Gegner-Aufstellung kompakt daneben.
- Spieler-Forderungen sichtbar markieren, mit Annehmen und Ablehnen.
- Nebel-Bereiche in Spielerlisten, Markt, Draft und Liga-Vergleich in Stufenfarben (blau → grün → gelb → orange → rot).
- Vorstandsgespräch nach dem Mockup umbauen, inklusive der zwei Fehler aus Abschnitt 4.

**Regeln und Wertung**
- Stempel-Lücke bei `nurBattle`-Regeln in Nicht-Battle-Spielständen (gefunden bei #2035).
- Trainingstempo: ein einzelner Spieler mit +61 Attributpunkten prüfen. Ob die Bänder 10/20/40/20/10 mit Abbau in % vom MW nachjustiert werden, entscheidet Chris.
- Formkarten-Plätze: Im Code nimmt Platz 1 Plus oder Minus, Platz 2 nur Plus. Chris hatte es umgekehrt beschrieben. Eine Minus-Karte senkt die eigene Form. Klärung durch Chris.

### Nachträge Chris, 09.12. (neues Spiel, Saison 1)

- **TDM mit Respawn statt fünf gleichförmiger Runden:** Ausgeschaltete steigen nach ein paar Sekunden wieder ein. Dynamik: Manche picken schwache Gegner raus, manche legen sich mit Stärkeren an oder fordern den Boss heraus. Konzept zuerst (Fable-Mockup + Erklärung), dann Wertung neu abnehmen (rho, Pp, Fingerabdruck).
- **Kader/Ausrüstung:** Items per Drag & Drop auf die Plätze ziehen; mit Pfeil hoch/runter durch die Spieler wechseln.
- **Lager-Vorschau (Übersicht „Lager · 1 von 16“):** Item-Icons direkt zeigen statt Textkachel „Stand…“.
- **Spieltagswertung:** „U“ (Unentschieden) gelb einfärben (S grün, N rot bleiben).
- **Gewichtheben („normales“) und Wettessen:** komplettes optisches Rework; beim Wettessen passiert optisch bisher nichts. Am Samstag erst Brainstorming mit Chris, dann Mockup.
- **Spieltagswertung zwischen D1 und D2:** Nach D1 stehen Gesamt, Rang (#) und Saison-Rang nur als Schloss bzw. „–“ da. Chris: „hier standardmäßig auch das ergebnis zeigen, also das 3:0 z. B.“ Gemeint ist vermutlich der Zwischenstand nach den bereits gespielten Disziplinen (Gesamt und Rang vorläufig), nicht erst nach dem Abpfiff der letzten. Lesart am Samstag kurz mit Chris bestätigen.
- **Basketball 1v1 als neues Format (Konzept):** 1v1 nach normalen Streetball-Regeln auf einen Korb, mit Steals, Blocks, Moves, Würfen und Dunks. Ausarbeiten als Format-Variante neben 5v5 und Shootout (`FORMAT_VARIANTEN`), Solo-Wertung (Duelle zählen). Zuerst Fable-Konzept mit Mockup, Balancing erst im End-Lauf.

## 6. Reihenfolge am Samstag

1. Arbeitsregeln eintragen (Abschnitt 2), CI-Vorschlag an Chris.
2. Live-Check: Kontaktbogen aller 20 Disziplinen am aktuellen Spielstand, möglichst schon per Skript bzw. CI-Workflow (Sichtwächter). Daraus die Fehlerliste.
3. Fast fertige WIP-Branches abschließen, in dieser Reihenfolge: Kapitän, Steuerleiste, Sponsoren-Sterne, Punkte. Je ein Sonnet-Agent, höchstens 5 parallel.
4. Konzepte an Chris: Spielende-Mockup, Vorstands-Zieltausch, Takeshi-Wellen.
5. Danach die Punkte aus Abschnitt 5, gebündelt je Bereich: Arena, Seiten, Regeln.
