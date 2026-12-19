# Gehalt neu: Die Forderung entsteht aus der Lage des Spielers

Stand 19.12.2026, dritte Fassung (Besitzstand-Zeile erst ab 5 %, Einsatzzeit und Waage große gegen kleine Teams, siehe Abschnitt 3.2 und 11) nach Chris' Rückmeldungen von 17:55 bis 17:26 UTC; zweite Fassung nach Chris' Rückmeldung von 17:55 (Altstar-Verzicht kleiner und nur begründet, Forderungen sind nicht immer bekannt). Nur Konzept, kein Spielcode, nichts gemessen. Alle Zahlen sind Startwerte. Die Beispielzahlen sind mit der Spielerdatei (`data/generated/oly-player-stats.json`, 2.984 Spieler) von Hand nachgerechnet, nicht im Spiel gelaufen.

Gelesen dafür: `transferwelt/gesamtkonzept.md` (Abschnitte 5 bis 8, 13, 14, 18), `transferwelt/gehalt-fm-vergleich.md`, `alter/konzept.md` (Abschnitte 3, 4, 9, 13), `docs/regeln/gehaltskurve.md`, `forderung-aufschlag.md` (PR #2571), `handgeld.md` (PR #2577), `lib/player-formulas/salary-engine.ts`, gezielt `lib/morale/player-morale-service.ts` und `lib/contracts/vertragswert.ts`.

## 1. Für Chris in Kürze

**Dein Einwand stimmt.** Heute ist das Gehalt im Kern `Marktwert geteilt durch 5` plus ein paar Zuschläge. Gehaltskurve, Aufschläge und Handgeld haben daran nur gedreht. Zwei Spieler mit gleichem Marktwert fordern fast dasselbe, egal ob der eine 20 ist und durch die Decke geht und der andere 33 und abbaut. Und niemand meldet sich, solange sein Vertrag läuft.

**Neu gibt es zwei Zahlen statt einer:**

1. **Das Marktgehalt:** Was ein Spieler dieser Stärke, mit dieser Saisonleistung und dieser Entwicklung in der Liga gerade wert ist. Das ist für alle Vereine gleich.
2. **Die Forderung:** Was er von **diesem** Verein haben will. Sie hängt an seiner Lage: Was verdient er heute? Wie reizvoll ist das Team für ihn? Wollen ihn andere wirklich? Wie lange wartet er schon ohne Angebot?

**Daraus entstehen genau die Geschichten, die du beschrieben hast:**

- **Der junge Aufsteiger** mit Billigvertrag merkt, dass er das Dreifache wert ist. Er wird unzufrieden und meldet sich in der Inbox: „Ich will über mein Gehalt reden.“ Du kannst zahlen, vertrösten oder ablehnen. Ablehnen kostet Moral und endet beim Wechselwunsch.
- **Der Altstar** hängt erst an seinem alten Gehalt (Stolz). Abstriche für ein gutes Team macht er nur, wenn es begründet ist: Seine Werte sind wirklich stark gesunken **und** seine Persönlichkeit passt dazu (titelhungrig oder treu). Der Verzicht ist klein, zusammen höchstens 20 %. Ein Ego-Typ macht gar keine Abstriche.
- **Der teure Ladenhüter** bleibt nicht ewig hängen. Ohne Angebot schmilzt erst sein Stolz, danach sinkt die Forderung Runde für Runde bis auf einen Boden. Irgendwann lohnt er sich für jemanden.
- **Der normale Stammspieler** merkt davon fast nichts. Die Liga wird nicht teurer, das Geld verteilt sich anders.

- **Man kennt nicht jede Forderung.** Klar ist sie nur bei Spielern ohne Verein und bei Spielern auf der Transferliste. Bei allen anderen sieht man eine Spanne, und erst eine Anfrage deckt die Zahl auf (Abschnitt 3.4).

Alles gilt für Menschen und KI-Teams gleich, über dieselbe Rechenstelle. Nichts davon ist Würfel, jede Zeile steht mit Grund im Hover.

## 2. Was heute gilt (nachgesehen)

| Baustein | Heute | Problem |
|---|---|---|
| Grundgehalt | `Marktwert / 5` plus Attribut-Anteile, mal Charakterzüge (`salary-engine.ts`) | hängt nur an der Stärke |
| Forderung im Gespräch | Grundgehalt mal Faktorbündel 0,5 bis 1,45 (Teamfit, Charakter, Laufzeit, Vertragsform, kleine Tagesvarianz) | kennt weder den alten Vertrag noch Nachfrage noch Zeit |
| Gehaltskurve L1 (#2567, gemergt, Standard alt) | Statusfaktor nach Marktwert-Rang, Stars teurer | bleibt eine Funktion des Marktwerts |
| Aufschläge V4 und L2 (#2571, Draft) | Ego, Talent, Interessenten bis +40 %, Leistung bei Verlängerung −5 bis +10 % | nur Zuschläge obendrauf |
| Handgeld H1 (#2577, Draft) | einmalig 0/20/40/60 % vom Jahresgehalt | Nebenzahlung, keine Forderungslogik |
| Laufender Vertrag | Gehalt steht fest bis zum Ende. Die Moral kennt „Gehalt liegt unter Erwartung“ ab 25 % Abstand (`player-morale-service.ts`) | der Spieler tut nichts, außer etwas schlechter gelaunt zu sein |
| Verlängerung | Marktgehalt mal 1,05 (`VERTRAGSWERT.NACHVERHANDLUNG`) | jeder zahlt denselben Aufschlag, egal ob glücklich oder nicht |
| Spieler ohne Verein | fordert immer dasselbe | bleibt ewig liegen, wenn er zu teuer ist |

## 3. Die neue Grundformel

```
Marktgehalt  =  Gehaltsleiter(Rang)  ×  Leistung  ×  Verlauf

Forderung an ein Team  =  Marktgehalt  ×  Besitzstand  ×  Reiz des Teams  ×  Nachfrage  ×  Ego
```

Danach kommen wie heute Laufzeit-Forderung, Vertragsform und Vertrauensbruch dazu. Rahmen: Die Forderung liegt immer zwischen dem **0,55-Fachen und dem 1,60-Fachen des Marktgehalts**. Ego und Interessenten zusammen heben höchstens um 30 %. Nur ein echtes Gegenangebot darf darüber hinaus (Regel vom 18.12. bleibt).

### 3.1 Marktgehalt (für alle Vereine gleich)

**Gehaltsleiter.** Eine Tabelle „Rang in der Liga ergibt Gehalt“. Sie wird einmal aus den heutigen Gehältern geeicht, enthält die Gehaltskurve L1 schon und wird wie die Luxussteuer-Linien **zum Saisonbeginn eingefroren**. Die Summe aller Gehälter der Liga bleibt beim Umstellen gleich. Werte aus der Spielerdatei (gerundet):

| Rang nach Stärke | Marktwert etwa | Gehalt heute | Leiter neu |
|---|---:|---:|---:|
| unteres Viertel | 17 | 5,2 | 4,6 |
| Mitte | 25 | 7,2 | 6,8 |
| oberes Viertel | 35 | 9,8 | 9,8 |
| beste 10 % | 48 | 13,0 | 14,1 |
| beste 5 % | 58 | 15,2 | 17,2 |
| beste 2 % | 69 | 17,8 | 21,4 |
| die Spitze | 92 | 22,8 | 27,9 |

**Leistung (0,90 bis 1,15).** Wer in dieser Saison über dem lag, was man von seiner Preisklasse erwartet, ist mehr wert. Quelle ist der Leistungsrang in der Marktwert-Stufe, den es schon gibt (`bracketLeistungsFaktor`, 0,65 bis 1,65). Rechnung: `(Faktor − 1) × 0,25`, begrenzt auf −10 % bis +15 %. Wer nicht gespielt hat, bekommt 1,00.

**Verlauf (0,85 bis 1,15).** Der Markt zahlt für die Zukunft. Zwei Teile, zusammen begrenzt auf −15 % bis +15 %:

- **Entwicklung:** halbe Marktwert-Änderung der letzten Saison, höchstens ±10 %. Der Marktwert ist immer exakt sichtbar, also verrät das nichts Verdecktes. Den eingefrorenen Saison-Marktwert gibt es schon.
- **Alter** (sobald das Alter gebaut ist): bis 21 Jahre +5 %, 22 bis 23 +3 %, 24 bis 29 nichts, dann 30: −2 %, 31: −4 %, 32: −6 %, 33: −8 %, ab 34: −10 %. Mit angekündigter „Letzter Saison“ −15 %. Der Abschlag ist bewusst klein, weil der sinkende Marktwert den Abbau schon enthält.

### 3.2 Forderung (für jedes Team eine eigene)

**Besitzstand: der alte Vertrag.** Niemand verzichtet gern.

- Verdient er **mehr** als sein Marktgehalt, fordert er `Marktgehalt + Stolz × (altes Gehalt − Marktgehalt)`. Stolz ist 0,6, bei loyalen und bescheidenen Typen 0,4, bei Ego-Typen 0,8 (aus den Persönlichkeitswerten). Hat ihm der Verkäufer das Restgehalt schon ausbezahlt, gilt der halbe Stolz.
- Verdient er **weniger**, fordert er einfach sein Marktgehalt. Daraus entsteht die Gehaltslücke (Abschnitt 4).

**Reiz des Teams: Geld gegen Sport, aber nur mit Grund** (nach Chris' Rückmeldung neu gefasst). Jeder Rabatt hat eine eigene Zeile mit Ursache. Ohne Ursache gibt es keinen.

| Grund | Bedingung | Wirkung |
|---|---|---|
| **Ruf und Spielzeit** | gilt für alle. Ruf des Teams gegen seinen Anspruch (Scheibe R1, darin stecken Tabellenplatz, Titel und Kaderstärke) und sein Rang im Kader (die besten 6) | −3 % bis +1,5 %. Bis 23 Jahre −5 % bis +2,5 %, und die Spielzeit zählt mehr als der Ruf. Ein zu kleines Team schlägt nur halb so stark auf, wie ein Team über dem Anspruch Rabatt gibt. Wer spielen will, bekommt den Stammplatz-Rabatt nur in der Zeile Einsatzzeit, auf der Bank wird er teurer |
| **Titelhunger** | nur wenn alle drei stimmen: Seine Werte sind **stark gesunken** (Marktwert mindestens 15 % unter seinem besten Saison-Marktwert der letzten drei Saisons), er ist **ehrgeizig** (Persönlichkeitswert Ehrgeiz ab 60), und das Team steht **klar über** seinem Anspruch | bis −8 % |
| **Treue** | nur beim eigenen Verein: mindestens zwei Saisons da, **loyal** (Loyalität ab 60), Moral gut | −3 % bis −7 % |
| **Einsatzzeit** (neu 19.12.) | nur wer spielen will (Ehrgeiz ab 60, kein Ego-Typ) und nur mit Stammplatz (Platz 1 bis 4). Gemessen an seinem Rang im stärksten Team der Liga: je 6 Plätze besser gibt die vollen 10 % | bis −10 % (Bank in der Spitze, Stammspieler im kleinen Team) |
| **Schmerzensgeld** | er ist unzufrieden bzw. will weg. Ein zu kleines Team allein löst keins mehr aus | +6 % |
| **Ego-Typ** | Rampenlicht hoch und Teamgeist niedrig | **kein Rabatt**, aus keinem Grund. Er hängt außerdem stärker am alten Gehalt (Stolz 0,8) |

**Waage (Chris 19.12.):** Heute zahlen kleine Teams im Schnitt mehr als große. Das soll sich die Waage halten: Einsatzzeit-Rabatt und der halbierte Aufschlag für kleine Teams heben sich im Liga-Schnitt auf. Am Abbild vom 19.12. gemessen (Forderung ÷ Marktgehalt an die 10 stärksten gegen die 10 schwächsten Teams): alle +0,6 %, Stars +0,7 %, „will spielen“ +3,1 % (auf der Bank wird, wer spielen will, teurer), übrige −0,5 %. Ziel: ungefähr gleich, große Teams für Stars eher leicht teurer.

**Besitzstand in der Anzeige:** Die Zeile „Hängt am alten Gehalt“ steht erst ab 5 % des Marktgehalts da. Kleinere Beträge rechnen mit, sind aber kein eigener Grund (sonst wirkt es, als hänge jeder am alten Gehalt). Der Stolz schmilzt mit der Standzeit: Runde 3 bis 7 nimmt er ab, ab Runde 7 fordert er nur noch Marktgehalt mit Reiz, Nachfrage und Ego, ab Runde 8 sinkt es weiter. Diese „Untergrenze in der Verhandlung“ zeigt die Tabelle je Spieler.

Alle Rabatte zusammen: **höchstens 20 %**. Im Normalfall sind es 0 bis 5 %. Einen Verzicht für ein gutes Team gibt es also nur bei einem Spieler, der wirklich abgebaut hat und vom Typ her dazu passt. Wer noch stark ist, verlangt sein Geld. Die genaue Zuordnung der neun Persönlichkeitswerte legt die erste Bau-Scheibe fest.

Das Alter braucht der Reiz nicht. „Stark gesunken“ wird am Marktwert gemessen, den es heute schon gibt. Nur der Bestwert der letzten drei Saisons muss je Spieler neu gemerkt werden.

**Nachfrage: was der Markt wirklich bietet.**

- **Nach oben** (bleibt wie V4): je echtem Interessenten +5 %, höchstens +15 %. Mit einem echten Gegenangebot fordert er dessen Gehalt.
- **Nach unten (neu): die Standzeit.** Für Spieler ohne Verein und für gelistete Spieler zählt jede **Marktrunde** ohne Angebot (ein Spieltagsabschluss oder eine Gebotsrunde im Fenster, der Saisonwechsel zählt als fünf Runden):
  - Runde 0 bis 2: volle Forderung.
  - Runde 3 bis 7: Der Stolz schmilzt gleichmäßig weg. In Runde 7 fordert er nur noch sein Marktgehalt.
  - Ab Runde 8: je Runde 3 % weniger, bis zum Boden beim 0,60-Fachen des Marktgehalts (etwa in Runde 20, also nach einer Saison).
  - Ein ernsthaftes Angebot (mindestens 80 % der aktuellen Forderung) hält die Uhr für zwei Runden an, setzt sie aber nicht zurück. Im Profil steht „ohne Angebot seit X Spieltagen“.

**Ego** (bleibt wie V4): Ehrgeiz und Rampenlicht hoch, bis +15 %.

### 3.3 So sieht es der Mensch

Am Verhandlungstisch und im Profil des eigenen Spielers steht die Forderung mit ihren Zeilen, zum Beispiel:

```
Marktgehalt                 15,6   (Leiter 18,7 · Leistung −5 % · Verlauf −12 %)
Hängt am alten Gehalt      +44 %   „Ich habe 27 verdient.“
Ruf und Spielzeit           −3 %   Spitzenteam, er wäre die Nummer 5 im Kader
Titelhunger                 −8 %   Werte stark gesunken (−35 % seit dem Bestwert), ehrgeizig
Treue                       −5 %   seit 4 Saisons hier, loyal
Forderung                   18,9
```

Diese volle Aufschlüsselung gibt es nur, wenn die Forderung bekannt ist (nächster Abschnitt). Der Marktwert bleibt immer exakt sichtbar.

### 3.4 Nicht jede Forderung ist bekannt (Chris 19.12.)

Gehaltsforderung und Ablöse eines Spielers stehen nicht einfach offen da. Wie viel man weiß, hängt an seiner Lage:

| Lage des Spielers | Ablöse | Gehaltsforderung |
|---|---|---|
| **eigener Spieler** | – | bekannt, mit allen Zeilen |
| **ohne Verein** (ablösefrei) | 0, bekannt | **bekannt.** Er sucht einen Verein und nennt seine Zahl |
| **auf der Transferliste** | **bekannt.** Das Team nennt den Preis, den es gern hätte | enge Spanne. Die genaue Zahl kommt mit der ersten Anfrage |
| **unter Vertrag, nicht gelistet** | **verdeckt**, nur eine Spanne | **verdeckt**, nur eine Spanne |

**So entsteht die Spanne:** Gerechnet wird mit allem, was der Betrachter weiß. Was er nicht weiß, geht mit seiner ganzen möglichen Breite ein. Öffentlich sind immer Marktwert, Alter, Ruf der Teams und die Gehaltsleiter. Mit jeder Scouting-Stufe kommen Dinge dazu (Saisonleistung, Persönlichkeits-Wort, Zufriedenheit), und die Spanne wird enger. Die wahre Zahl liegt immer in der Spanne, aber **nicht in der Mitte**. Das hält die Nebel-Regel ein: nie „ungefähr Zahl“ um den wahren Wert, und Sortieren oder Filtern nach Forderung nutzt nur die Untergrenze der Spanne.

| Wissen | Gehaltsforderung sieht so aus | Beispiel (wahr: 18,9) |
|---|---|---|
| nur Öffentliches | breite Spanne aus der Leiter | „13 bis 27“ |
| Scouting-Stufe 1 | Leistung und Verlauf bekannt | „14 bis 23“ |
| Scouting-Stufe 2 | dazu Persönlichkeits-Wort und Zufriedenheit | „18 bis 22“ |
| nach einer Anfrage | genaue Zahl mit allen Zeilen | 18,9 |

**Aufdecken kostet etwas:** Die genaue Zahl gibt es erst mit einer **Anfrage** (beim Spieler ohne Verein direkt, sonst beim Verein) oder in der Verhandlung. Eine Anfrage ist echtes Interesse. Sie zählt als Interessent und kann seine Forderung um 5 % heben. Bei nicht gelisteten Spielern antwortet der Verein mit seiner Ablöse-Vorstellung (mit dem Zuschlag für nicht Gelistete aus dem Gesamtkonzept) oder mit „nicht zu haben“.

**Gilt für alle gleich:** Auch KI-Teams planen mit der Spanne und müssen anfragen. Die Käufer-Bewertung hat dafür schon die Regel „Unbekanntes vorsichtig ansetzen“. **Folge für Gebautes:** Der Richtpreis der Ablöse (P1a, heute reine Anzeige) darf für fremde, nicht gelistete Spieler künftig nur noch als Spanne erscheinen. Das ist eine eigene kleine Scheibe (Abschnitt 10, N1).

## 4. Laufender Vertrag: Gehaltslücke, Nachverhandlung, Wechselwunsch

**Gehaltslücke = Forderung an den eigenen Verein geteilt durch das aktuelle Gehalt.** Geprüft wird nur zu den zwei Transferfenstern (Saisonmitte und Saisonwechsel), nicht an jedem Spieltag.

| Lücke | Zustand | Folge |
|---|---|---|
| unter 1,25 | zufrieden | nichts. Unter 0,93 gilt er als gut bezahlt (Moral-Plus, gibt es schon) |
| 1,25 bis 1,5 | fühlt sich unterbezahlt | Moral-Abzug (gibt es schon), Wort im Profil und in der Kaderliste |
| ab 1,5 | **will nachverhandeln** | Pflicht-Meldung in der Inbox, Eintrag in der Spielerakte |
| ab 2,0 | **dringend** | wie oben, aber Vertrösten geht nicht mehr |

Loyale Typen haben um 0,15 höhere Schwellen, Ego-Typen um 0,15 niedrigere.

**Die Meldung:** „Kaito will über sein Gehalt reden. Er verdient 5,0. Spieler wie er bekommen rund 14. Zwei Vereine beobachten ihn.“ Drei Antworten:

1. **Neu verhandeln.** Er nimmt 10 % weniger als auf dem freien Markt (Lohn dafür, dass du früh handelst). Das neue Gehalt gilt ab dem nächsten Spieltag. Die Laufzeit darf dabei um höchstens zwei Saisons länger werden. Kein Handgeld. Moral steigt, der Wechselwunsch ist weg.
2. **Vertrösten** (einmal): „Nach der Saison reden wir.“ Das ist ein Versprechen. Bis dahin ist Ruhe. Wird es gebrochen, zählt es doppelt.
3. **Ablehnen.** Moral sinkt, der Wechselwunsch steigt eine Stufe.

**Wechselwunsch in drei Stufen** (eine Wahrheit mit der Risiko-Anzeige aus dem Gesamtkonzept): ruhig, unzufrieden, will weg. Bei „will weg“ ist es öffentlich: Die Ablöse sinkt (Faktor 0,75, steht schon im Ablöse-Modell), er verlängert bei dir nur noch mit 10 % Aufschlag, und ist das Team für seinen Anspruch viel zu klein, gar nicht mehr (Tyrael-Regel). Er spielt weiter, es gibt keinen Streik. Die Wirkung läuft nur über das bestehende Moral-System.

**Bremsen gegen Dauerärger:** nie im Draft-Jahr (dafür gibt es das Vorrecht), nie in der ersten Halbsaison nach einer Unterschrift, höchstens eine Meldung je Spieler und Saison. Schätzung: 10 bis 25 Fälle je Saison in der ganzen Liga, also im Mittel alle ein bis zwei Saisons einer je Team. Mit der heutigen Entwicklung (kaum Sprünge) eher weniger, mit Wunderkindern aus dem Alter-Konzept eher mehr.

**Verhältnis zur Regel „Kein vorzeitiges Verlängern“:** Die Regel bleibt für den Manager. Er kann weiterhin niemanden vorzeitig billig binden. Die Nachverhandlung kommt nur vom Spieler und macht den Vertrag teurer, nicht billiger. Dabei darf die Laufzeit um höchstens zwei Saisons wachsen (PM-Entscheid 19.12.). Sonst zahlt man mehr und verliert ihn trotzdem bald.

**Der umgekehrte Fall** (er verdient viel mehr, als er wert ist): Er meldet sich nicht, er ist gut bezahlt. Das Problem hat der Verein: Wer ihn kaufen will, bekommt seine Forderung mit Besitzstand, also teuer. Erst die Standzeit löst das.

## 5. Fünf typische Spieler

Leiter-Werte aus der Tabelle oben, alles gerundet. „Heute“ ist das Gehalt, das die heutige Formel bei einem neuen Vertrag verlangen würde.

| | 1. Junger Aufsteiger | 2. Altstar beim Spitzenteam | 3. Teurer Ladenhüter | 4. Normaler Stammspieler | 5. Star im zu kleinen Team |
|---|---|---|---|---|---|
| Alter | 20 | 33 | 34 | 26 | 25 |
| Marktwert | 17, jetzt 39 | Bestwert 95, letzte Saison 80, jetzt 62 | 38, fallend | 35 | 66, jetzt 70 |
| Altes Gehalt | 5,0 (noch 2 Jahre) | 27,0 (läuft aus) | 22,0 (ausgelaufen) | 9,5 (läuft aus) | 14,0 (noch 1 Jahr) |
| Typ | ehrgeizig | ehrgeizig und loyal | stolz | unauffällig | ehrgeizig |
| Leiter | 10,9 | 18,7 | 10,6 | 9,8 | 21,6 |
| Leistung | +10 % | −5 % | −10 % | 0 | +10 % |
| Verlauf | +15 % | −12 % | −15 % | +1 % | +3 % |
| **Marktgehalt** | **13,8** | **15,6** | **8,1** | **9,9** | **24,5** |
| Besitzstand | keiner | +44 % | +60 % (Rahmen) | keiner | keiner |
| Reiz des Teams | −2 % (kleines Team, aber Stammplatz) | −16 % (Ruf −3, Titelhunger −8, Treue −5) | 0 (Mittelfeld) | −4 % (Platz im Kader, etwas Treue) | +11 % (Team deutlich zu klein) |
| Nachfrage und Ego | +16 % (2 Interessenten, etwas Ego) | 0 | 0 | 0 | +21 % (2 Interessenten, Ego) |
| **Forderung** | **15,6** | **18,9** | **13,0** | **9,5** | **32,9** |
| Heute zum Vergleich | 10,6, aber erst in 2 Jahren | 16 bis 17 von jedem Verein | 10,4 für immer | 10,3 | 17,9 |

**Hinweis zur dritten Fassung:** Die Beispielzahlen stammen aus der zweiten Fassung. Seitdem schlägt ein zu kleines Team nur halb so stark auf und Schmerzensgeld gibt es nur bei Unzufriedenheit (+6 %). Beispiel 5 liegt deshalb bei etwa 32 statt 32,9, wenn er unzufrieden ist, sonst bei etwa 30. Die Tests rechnen mit den neuen Werten.

**Was dann passiert:**

1. **Junger Aufsteiger.** Lücke 15,6 zu 5,0, also 3,1: dringend. Er meldet sich im nächsten Fenster. Nachverhandelt kostet er rund 14 statt 5. Der kleine Verein muss sich entscheiden: bezahlen oder zu Geld machen, solange zwei Jahre Vertrag einen guten Preis bringen. Heute würde er zwei Jahre für 5,0 weiterspielen.
2. **Altstar.** Von 27,0 auf 18,9. Der größte Teil davon ist kein Verzicht, sondern die Lage: Er ist am Markt nur noch 15,6 wert, weil seine Werte um 35 % gefallen sind. Sein Stolz hebt die Forderung zuerst auf 22,5. Der **echte Verzicht für das Spitzenteam sind 16 %** (22,5 auf 18,9), und jede Zeile hat ihren Grund: gesunkene Werte, Ehrgeiz, Treue. Drei Gegenproben:
   - **Derselbe Spieler als Ego-Typ:** kein Rabatt, mehr Stolz. Er fordert 24,7 von jedem Verein. Das zahlt keiner, also läuft bei ihm die Standzeit.
   - **Derselbe Spieler, aber noch stark** (Marktwert nur von 95 auf 88 gefallen): kein Titelhunger-Rabatt. Er verlangt praktisch sein Marktgehalt, Abstriche gibt es höchstens über Ruf und Treue (zusammen bis 8 %).
   - **Ein schwaches Team aus Liga 2 fragt an:** 24,9 (Stolz plus Schmerzensgeld). Heute würde er von allen dasselbe verlangen.
3. **Ladenhüter.** Start bei 13,0, niemand bietet. Nach Runde 7 fordert er 8,1, zur halben Saison etwa 7,4, nach einer ganzen Saison 4,9. Irgendwo zwischen 5 und 7 lohnt er sich als Führungsspieler für ein kleineres Team. Heute steht er für 10,4 da, bis das Spiel endet.
4. **Stammspieler.** Verlängert für 9,5 statt 10,3. Der Normalfall wird leicht günstiger, weil der pauschale Verlängerungs-Aufschlag von 5 % entfällt. Das gleicht die teureren Fälle aus.
5. **Star im zu kleinen Team.** Lücke 2,4: dringend. Beim eigenen Verein fordert er 32,9, bei einem Spitzenteam 28,8. Er ist für den Großen billiger als für den Kleinen, aber nur um die kleine Zeile Ruf und Spielzeit und weil dort kein Schmerzensgeld anfällt. Bleibt das Team zu klein, verlängert er am Ende gar nicht (Tyrael-Regel). Die ehrliche Antwort ist Verkaufen oder Aufsteigen.

**Ehrlich dazu:** Beim Altstar sinkt die Forderung auch heute schon, weil sein Marktwert sinkt. Neu ist, dass er erst an seinem alten Gehalt hängt, dass ein begründeter kleiner Verzicht möglich ist und dass die Forderung mit der Zeit nachgibt, wenn niemand zahlt.

## 6. Mensch und KI

- **Eine Rechenstelle** `gehaltsforderungFuer(gameState, player, teamId)` für Anzeige, Verhandlung, Buchung, KI-Planer und Moral. Gezeigt gleich gebucht.
- **KI als Arbeitgeber:** Sie beantwortet den Nachverhandlungs-Wunsch über den Vertragswert W, den es schon gibt: neuer Vertrag gegen Verkaufen jetzt gegen unzufrieden behalten und ablösefrei verlieren. Reiche Teams zahlen, arme verkaufen. So wandern Aufsteiger nach oben, ohne Sonderregel.
- **KI als Käufer:** Sie rechnet mit der Forderung an ihr eigenes Team, und zwar nur so genau, wie sie sie kennt (Spanne oder Zahl, Abschnitt 3.4). Die Käufer-Bewertung (KB1) rechnet dieses Gehalt in ihre Zahlungsbereitschaft.
- **Nebel:** Die KI rechnet nur mit dem, was ein Mensch in ihrer Lage sähe (Marktwert, Alter, öffentlicher Ruf, eigenes Scouting-Wissen). Für die genaue Zahl muss auch sie anfragen.
- **Mehrspieler:** Wünsche hängen am Team (`activeManagerTeamId`, Besitz über `ownerId`), Schreibwege über `authorizeServerRoomWrite`. Ist der Bereich Verträge delegiert, antwortet die KI. Ein Spieltag wartet nie: Wer bis zum Ende des Fensters nicht antwortet, hat vertröstet, beim zweiten Mal abgelehnt.

## 7. Was aus L1, V4, L2 und Handgeld wird

| Baustein | Im neuen Modell | Stempel |
|---|---|---|
| **L1 Gehaltskurve** (#2567) | **geht auf** in der Gehaltsleiter. Perzentil-Rechnung und Normierung werden weiterverwendet | `gehaltskurve` bleibt als Rückweg, liefert im neuen Modell 1 |
| **V4 Ego** | **bleibt** als Zeile | `forderungAufschlag` |
| **V4 Interessenten, Gegenangebot** | **bleiben**, bekommen die Standzeit als Gegenstück nach unten | `forderungAufschlag` |
| **V4 Talent** | **ersetzt** durch den Verlauf (gleiche Spanne bis +15 %, aber aus Sichtbarem) | entfällt im neuen Modell |
| **V4 Deckel +40 %** | **ersetzt** durch den Rahmen 0,55 bis 1,60 und höchstens +30 % aus Ego und Interessenten. Mit dem Verlauf bleibt es bei rund +40 % | – |
| **L2 Leistung** | **geht auf** in der Leistung im Marktgehalt, gilt dann bei jedem Vertrag, Spanne −10 bis +15 % | `verlaengerungLeistung` liefert im neuen Modell 0 |
| **5 % Verlängerungs-Aufschlag** | **entfällt**, ersetzt durch die Zeilen Treue (Rabatt) und Schmerzensgeld (Aufschlag) | – |
| **Handgeld H1** (#2577) | **bleibt unverändert**. Es rechnet vom verhandelten Jahresgehalt und folgt damit von selbst. Kein Handgeld bei Nachverhandlung und Verlängerung | `handgeldRegel` |
| Altes Faktorbündel 0,5 bis 1,45 | Charakter, Wesen, Vertrauensbruch, Laufzeit und Vertragsform **bleiben**. Teamfit wandert in den Reiz (er senkt schon den Anspruch). Die Tagesvarianz **entfällt** (nichts ist Würfel) | – |
| Moral „unter Erwartung“ | **ersetzt** durch die Stufen der Gehaltslücke | – |
| Zusage-Wert V2 (noch nicht gebaut) | Die Zeile Geld misst gegen die neue Forderung. Die Zeile Reputation wird halbiert (±10), weil der Reiz jetzt schon im Preis steckt. Die harte Tyrael-Grenze bleibt | Hinweis für V2a |
| Ablöse, Vertragswert W, Apron, Laufzeit 1 bis 5 | **unverändert** | – |

Die offenen PRs #2571 und #2577 können so gemergt werden, wie sie sind. Das neue Modell baut darauf auf und schaltet nur einzelne Zeilen stumm.

## 8. Übergang von heute, Stempel und Rückweg

- **Stempel** `seasonState.gehaltsModell` mit den Werten `alt` und `lage`, Abfrage nur über `gehaltsModellFuer(gameState)` in `lib/resolve/`. Server-Schalter `OLY_GEHALTSMODELL=alt` (Standard), `lage`, Notbremse `alt-sofort`. Er wirkt nur unter dem Oberschalter `OLY_VERHANDLUNG=neu`.
- **Zwei Unterstempel**, einzeln abschaltbar: `forderungStandzeit` (`OLY_FORDERUNG_STANDZEIT=aus`) und `nachverhandlung` (`OLY_NACHVERHANDLUNG=aus`). Anlegen mit `node scripts/neue-regel.mjs`.
- **Neues Spiel:** ab Saison 1. **Laufender Spielstand:** ab dem nächsten Saisonwechsel, weil die Leiter dort eingefroren wird.
- **Bestehende Verträge werden nie umgerechnet.** Ihr Gehalt ist ab dann der Besitzstand.
- **Schonfrist:** In der ersten Halbsaison nach dem Umstellen gibt es keine Nachverhandlungs-Wünsche, damit nicht am ersten Tag die halbe Liga anklopft.
- **Draft:** Festkonditionen bleiben, sie nehmen das Marktgehalt ohne Lage. Das Draft-Vorrecht rechnet mit der vollen Formel.
- **Arena-Wertung unberührt**, Fingerabdruck bleibt gleich.
- **Neue Daten:** Leiter-Stützstellen im Saisonstand, je Spieler die Marktrunden ohne Angebot (dasselbe Feld wie „sucht seit“ aus dem Gesamtkonzept), je Spieler der beste Saison-Marktwert der letzten drei Saisons, je Kadereintrag Gehaltswunsch und Wechselwunsch-Stufe, je Team die Liste der Spieler, deren Forderung es durch Anfrage schon kennt. Alles klein, kein Verlauf je Spieltag.

## 9. Wirkung auf Luxussteuer und Sponsorentopf (geschätzt, nicht gemessen)

**Gehaltssumme der Liga.** Beim Umstellen gleich (die Leiter ist darauf geeicht). Danach wirken im Schnitt: Leistung etwa −1 %, Verlauf etwa −1 % (mehr Abbauende als Wunderkinder), Reiz und Treue etwa −1 bis −2 % bei Verlängerungen, der entfallene Verlängerungs-Aufschlag etwa −1 %, Ego und Interessenten etwa +2,5 % (Tabelle aus #2571), Nachverhandlungen etwa +2 % (rund 20 Spieler bekommen ihr höheres Gehalt früher). **Erwartung: innerhalb von ±3 % der heutigen Summe.** Belastbar wird das erst mit der Rechnung am Abbild (Scheibe G0).

**Luxussteuer (Apron).** Die Linien hängen am mittleren Team-Gehalt der eigenen Liga (heute etwa 77, also Linie 1 bei rund 92 und Linie 2 bei rund 108).

- Die Gehaltskurve allein brachte im Modell: Steuer-Summe mal 1,8, Teams über Linie 1 von 3,1 auf 4,6. Das war als unkritisch bewertet.
- Das neue Modell ändert daran wenig: Kleine Teams zahlen ihre Aufsteiger höher, der Median steigt etwas. Der Altstar-Verzicht ist jetzt so klein und selten, dass er die Team-Summen kaum bewegt. Schätzung: 4 bis 5 Teams über Linie 1, Steuer-Summe etwa mal 1,6 bis 1,8 gegenüber heute.
- Ein Star für 32,9 ist gut ein Drittel von Linie 1. Zwei solche Stars plus normaler Kader liegen sicher über Linie 2. Das ist gewollt.
- **Prüfpunkt:** Eine Nachverhandlung mitten in der Saison erhöht die Bemessung zum Saisonende voll. Vorschlag: so lassen. Wer zahlt, zahlt auch die Abgabe.

**Sponsorentopf.** Der Topf gleicht Kosten gegen Plan-Einnahmen aus. Eine höhere oder niedrigere Liga-Summe schlägt deshalb kaum auf das Liga-Vermögen durch, das zeigte schon das Wirtschafts-Modell. Bei ±3 % sind das höchstens etwa 90 C in der ganzen Liga je Saison. **Was sich wirklich ändert, ist die Verteilung:**

- Teams mit vielen Aufsteigern zahlen früher mehr. Das trifft eher arme Teams. Ihr Ausweg ist der Verkauf mit Ablöse, der vorher gar nicht nötig war.
- Schwache Teams zahlen Schmerzensgeld (bis +10 %), wenn sie für einen Spieler deutlich zu klein sind, bekommen dafür Junge über die Spielzeit etwas günstiger (bis −8 %).
- Spitzenteams sparen nur im begründeten Einzelfall (abgebauter, ehrgeiziger oder treuer Spieler, höchstens 20 %).

**Risiko „Die Starken bekommen alles billiger“:** nach der Überarbeitung klein. Ein Rabatt braucht gesunkene Werte und die passende Persönlichkeit, Junge gewichten die Spielzeit höher als den Ruf, und der Apron trifft genau die Teams mit vielen Stars. **Neues Risiko:** Aufsteiger machen arme Teams ärmer, wenn sie zahlen statt verkaufen. Wie oft das vorkommt, zeigt die Rechnung am Abbild und danach das Wirtschafts-Modell.

## 10. Bauplan in kleinen Scheiben

Je Scheibe ein PR, Umsetzung Sonnet, Review durch den PM. Erst Rechnung, dann nur Anzeige, dann scharf.

| Nr. | Inhalt | Wirkung | Braucht |
|---|---|---|---|
| **G0** | Rechenskript `scripts/gehalts-lage-tabelle.ts` am Abbild: Marktgehalt und Forderung für alle Spieler, Summe gegen heute, Lücken-Verteilung (wie viele über 1,25, 1,5, 2,0), Team-Summen gegen die Apron-Linien. Kein Saisonlauf | keine | nichts |
| **G1** | Rechenstelle `lib/contracts/gehalts-lage.ts` (rein) mit Stempel `gehaltsModell`, Tests, eingefrorene Leiter, Zuordnung der Persönlichkeitswerte (Ehrgeiz, Loyalität, Ego-Typ, Stolz), Bestwert des Marktwerts je Spieler | keine | G0 |
| **G2** | Anzeige für **eigene** Spieler: Zeile „Marktgehalt“ und Forderungs-Hover mit allen Zeilen im Profil (Reiter Vertrag) und am Verhandlungstisch, Wort zur Gehaltslücke in der Kaderliste | nur Anzeige | G1, R1a |
| **N1** | Bekanntheit: eine Sicht-Funktion „Zahl, Spanne oder unbekannt“ für Gehaltsforderung und Ablöse je Betrachter-Team (Abschnitt 3.4). Marktliste und fremde Profile zeigen Spannen, Sortieren nur nach der Untergrenze, der Richtpreis aus P1a wird für fremde, nicht gelistete Spieler zur Spanne | nur Anzeige | G1, TL1 |
| **N2** | Anfrage deckt auf: Anfrage beim Spieler oder Verein, zählt als Interessent, Antwort mit Zahl oder „nicht zu haben“. KI-Teams fragen ebenso | Markt | N1, V1 |
| **G3** | Forderung scharf bei Kauf und Verlängerung für Mensch und KI. Alle Gehalts-Aufrufer auf die eine Funktion (Vorschau, Schnellkauf, Verlängerung, W, KI-Planer), L1, L2 und V4-Talent im neuen Modell stumm | Gehalt | G2, #2571 |
| **G4** | Standzeit: Zähler „ohne Angebot seit“, Absinken, Anzeige im Markt | Gehalt freier Spieler | G3, E1a |
| **G5** | Gehaltslücke als Moral-Ursache mit Stufen, ersetzt die 25-%-Regel | Moral | G3 |
| **G6** | Nachverhandlung: Pflicht-Meldung, drei Antworten, Versprechen, Wechselwunsch-Stufen, Eintrag in die Akte. Nutzt die Verhandlungsmaske V4b | Verträge, Moral | G5, V4b |
| **G7** | KI: Antwort auf Wünsche über W, Altstars halten oder abgeben, Käufer-Bewertung liest die Forderung | KI-Verhalten | G6, KB1 |
| **G8** | Alter anschließen: Alters-Teil im Verlauf, Wunschlaufzeit ab 31 höchstens 2 | Gehalt | A0 bis A2 |
| **G9** | Wirtschafts-Modell um das neue Gehalt erweitern. Ganz am Ende und nur nach Chris' Ja: Gegenprobe über drei Saisons auf einer Kopie, dann Einschalten | – | Chris' Ja |

G0 bis G2 und N1 können sofort starten und ändern nichts am Spiel. Du siehst dann echte Zahlen für deinen eigenen Kader, bevor irgendetwas scharf wird.

## 11. Entschieden

**Von Chris (19.12. 17:55):**

- Ein Verzicht von 40 % ist zu krass. Abstriche gibt es nur, wenn die Werte wirklich stark gesunken sind und die Persönlichkeit es trägt. Umgesetzt in Abschnitt 3.2 (eigene Zeilen mit Bedingung, zusammen höchstens 20 %) und im Beispiel 2.
- Nicht alle Forderungen sind bekannt. Klar sind sie bei Ablösefreien und bei Gelisteten (dort nennt das Team seinen Preis). Umgesetzt in Abschnitt 3.4.

**Vom PM (19.12.):**

- Bei einer Nachverhandlung darf die Laufzeit um höchstens zwei Saisons wachsen.
- Ein Ego-Typ macht keine Abstriche.
- Der Messlauf auf einer Kopie kommt ganz am Ende und nur nach Chris' Ja.

**Im Konzept selbst entschieden:**

- Die Stärke bleibt die Grundlage, aber nur noch als eine von sechs Zutaten. Ganz ohne Stärke geht es nicht: Bessere Spieler verdienen mehr.
- Der Reiz des Teams steht im Preis und nicht mehr versteckt in der Zusage. Das ist besser lesbar.
- Geprüft wird nur zu den zwei Fenstern, keine Meldungen an normalen Spieltagen.
- Kein Streik, keine Leistungsverweigerung. Unzufriedenheit läuft über Moral und Wechselwunsch.
- Kein Handgeld bei Nachverhandlung.
- Der Boden liegt beim 0,60-Fachen des Marktgehalts. Tiefer geht keiner, sonst kippt das Gefüge unten.
- Die Tagesvarianz in der Forderung fällt weg.
- Chris 19.12. (17:26 UTC): kleine Teams sollen nicht mehr zahlen als große. Einsatzzeit-Rabatt bis −10 % für Spieler, die spielen wollen; Aufschlag für kleine Teams halbiert; Schmerzensgeld nur noch bei Unzufriedenheit. Gemessen in `scripts/gehalts-lage-tabelle.ts` (Abschnitt Waage).
- Kein Spielervermittler, keine Prämien je Einsatz (wie im FM-Vergleich schon begründet).
- Die eigene Forderung der eigenen Spieler ist immer bekannt. Bei Gelisteten ist die Ablöse bekannt und die Gehaltsforderung eine enge Spanne.
- Eine Anfrage zählt als Interessent. Wer nur neugierig ist, treibt den Preis.
- Ein Mockup ist für die Formel nicht nötig. Für die Spannen in der Marktliste (N1) reicht das Muster der Potenzial-Spanne, die es schon gibt.

## 12. Offene Fragen an Chris

Keine mehr. Die drei Fragen der ersten Fassung sind entschieden (Abschnitt 11).

## 13. Nicht geprüft, ehrlich

- Keine Zahl ist gemessen. Die Leiter ist über alle 2.984 Spieler normiert, im Spiel wird über die Spieler unter Vertrag normiert (wie bei L1), das verschiebt die Werte um wenige Prozent.
- Wie oft die Gehaltslücke 1,5 wirklich überschritten wird, hängt an der Entwicklungsregel (heute neu5, geplant neu6 mit Wunderkindern). Die 10 bis 25 Fälle je Saison sind eine Schätzung.
- Die Ruf-gegen-Anspruch-Skala ist noch nicht geeicht (Scheibe R1b). Die Reiz-Zahlen in den Beispielen setzen eine geeichte Skala voraus.
- Ob das aktuelle Gehalt fremder Spieler heute sichtbar ist, habe ich nicht nachgesehen. Davon hängt ab, wie eng die Spanne ohne Scouting ist.
- Wie die Potenzial-Spanne ihren Nebel heute genau baut, habe ich nicht gelesen. N1 soll dasselbe Muster nutzen und muss das zuerst prüfen.
- Welche Stellen im Code heute ein Gehalt ausrechnen, habe ich nur aus den Regel-Dateien übernommen, nicht vollständig gesucht. Das ist die Hauptarbeit von G3.
- Wie die neun Persönlichkeitswerte genau auf Stolz, Titelhunger, Treue und Ego-Typ abgebildet werden, legt G1 fest. Die Schwellen (ab 60) sind Startwerte.
- Verkauf zwischen Teams mit laufendem Vertrag (V7a) ist noch nicht gebaut. Dort muss die Forderung an den Käufer dieselbe Funktion nutzen.
