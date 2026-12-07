# Saisonziel tauschen im Vorstandsgespräch (Konzept, 07.12.)

Nur Konzept und Mockup, kein Bau. Mockup: `public/mockups/vorstand-ziel-tausch-07-12.html`
(`?ansicht=ziel|ersatz|gegen|antwort|ergebnis|info`, `?still=1` ohne Mockup-Leiste).

## Anlass

Chris, 07.12., im Spiel: „Ich möchte eines der Saisonziele tauschen. Dafür sage ich zu: Gehaltsdeckel.“ Antwort des Antreibers:
„Ablehnung. Der Vorstand hat für diesen Bereich kein anderes Ziel, das zu den übrigen passt.“ Darunter: „Abgelehnt. Das Gespräch ist
verbraucht, Vertrauen hat es nicht gekostet.“

Chris dazu wörtlich:

- „hier muss ein tausch auch möglich sein und ggf. andere ziele zur auswahl oder man muss noch was anbieten können bitte da noch mal neue optionen überlegen“
- „lieblingsspieler verlängern? dafür muss klar sein wer der lieblingsspieler vom vorstand ist!“
- „was nie zur debatte steht ist eher was fürs tutorial oder ein infofenster bzw hover aber nicht was ständig da steht genauso die info für mehrspieler etc auf anderen seiten“

## Befund

Nachgestellt am Abbild vom 07.12. 18:08 (Spielstand „CF1“, nur Kopie gelesen): Death Peaches, Saison 1, kein Spieltag gespielt, Vorstand
„Der Antreiber“ (Sparneigung 2,1), Vertrauen 5,8, Freigabe 90 %, 0 von 2 Gesprächen genutzt. Chris wollte das Finanzziel
„Gehaltsquote: Ligarang in der oberen Hälfte“ tauschen. Die Einschätzung sagte „Zustimmung“ (Gewicht 13,6 gegen Preis 6), der Tausch
selbst scheiterte mit `kein_ersatz`, das Gespräch war weg.

### 1. Der Pool ist nicht durch einen Filterfehler klein, sondern von der Bauart her

Der Tauschpool ist die Kandidatenliste, aus der am Saisonstart die Ziele gezogen werden (`pool`,
`lib/board/team-season-objectives-service.ts:2415`, gebaut aus `candidateDrafts` ab Zeile 2279). Jede Zielart kommt darin höchstens
einmal vor, mit genau einer Latte. Bei den Death Peaches sind das 22 Einträge, im Bereich Finanzen fünf:

| Kandidat | Warum er als Ersatz ausfällt |
|---|---|
| `finance-salary-ratio` | das Ziel, das getauscht werden soll |
| `finance-net-transfer-balance` („Cash-Reserve von 24M halten“, Stand 44) | schon erfüllt, also verworfen (Zeile 3161: ein erfülltes Kandidatenziel wäre geschenkt) |
| `sponsor-base-cash`, `sponsor-rank-target`, `sponsor-axis-target` | gehören dem Sponsor, nicht tauschbar (`istZielTauschbar`, Zeile 3105) |

Die drei übrigen Finanzziele entstehen für dieses Team gar nicht erst:

- `transfer-profit` gibt es in Saison 1 nicht (Zeile 2265).
- `finance-transfer-ceiling` nur bei Finanz-Priorität ab 7 (Zeile 773); die Death Peaches haben 3,05.
- `finance-rebuild-cash-buffer` nur bei Finanz-Priorität ab 8 oder Ehrgeiz bis 4 (Zeile 1723).

Das ist für die Vergabe richtig (ein Antreiber-Vorstand soll kein Sparziel ausrufen), für den Tausch aber eine Sackgasse: gerade Teams
mit ehrgeizigem Vorstand haben im Bereich Finanzen genau ein tauschbares Ziel. Die Filter sind jeder für sich sinnvoll. Es fehlt eine
Stufe, die greift, wenn danach nichts übrig bleibt.

### 2. Echter Fehler: Vorprüfung und Wirkung rechnen verschieden

- Die Vorprüfung im Gespräch (`lib/finance/vorstand-gespraech.ts:200–203`) fragt nur, ob im ganzen Pool irgendein anderes, nicht
  entschiedenes Ziel steht, egal aus welchem Bereich, egal ob tauschbar. Bei den Death Peaches findet sie mehrere, also „geht“.
- Die Wirkung (`tauscheVorstandsZiel`, `team-season-objectives-service.ts:3156–3167`) verlangt dieselbe Kategorie oder denselben
  Bereich, tauschbar, offen und ohne Widerspruch. Übrig bleibt nichts.

Die Seite zeigt deshalb „Er stimmt zu“, und der Antrag endet in einer Ablehnung. Das bricht „gezeigt = gebucht“.

### 3. Echter Fehler: das Gespräch wird verbraucht, obwohl der Vorstand nichts anbieten konnte

`stelleGespraechAntrag` zählt das Gespräch, bevor die Wirkung feststeht, und behält es ausdrücklich auch dann, wenn die Wirkfunktion
ablehnt (`vorstand-gespraech.ts:458–464`, Kommentar „das Gespraech ist trotzdem verbraucht“). Dasselbe gilt für feste Sperren (Zeile 453).

### 4. Weitere Funde auf demselben Weg

- **Keine Auswahl.** Der Tausch nimmt stumm den ersten passenden Kandidaten (Zeile 3166). Der Mensch erfährt erst danach, was er bekommen hat.
- **Scheintausch.** Das Rangziel „Übertreffe die Erwartung (Top 1)“ würde gegen „Rang 1 angreifen“ getauscht: dasselbe Ziel unter anderem Namen.
- **Zusagen werden gebunden, auch wenn sie niemand brauchte.** Der Tausch kostet 6, das Vertrauen allein wog 11,6. Wäre Chris' Tausch
  durchgegangen, hätte er den Gehaltsdeckel trotzdem am Hals gehabt (`bindeZusagen`, `vorstand-gespraech.ts:465`).
- **„Höheres Saisonziel“ ist beim Tausch immer gesperrt** (Zeile 223), auch wenn gar nicht das Rangziel getauscht wird.
- **Die KI führt keine Gespräche** (Dateikopf `vorstand-gespraech.ts:14`), sie ruft nur die Budget-Wirkfunktionen. Ziele tauscht sie nie.
- **Einheit.** Mehrere Ziel-Texte schreiben „24M“ statt „24 C“.

### 5. Lieblingsspieler: heute oft gar keiner, und nirgends benannt

Bestimmt wird er in `ermittleLieblingsspieler` (`lib/board/vorstand-ziele-erweitert.ts:115–137`): bester Spieler des Kaders nach PP der
Vorsaison, in Saison 1 nach den PP der laufenden Saison (Zeile 120). Wer keine PP hat, zählt nicht (Zeile 126). Vor dem ersten Spieltag
der ersten Saison hat niemand PP, also gibt es **keinen Lieblingsspieler**. Genau das ist Chris' Stand. Die Seite listet die Zusage
„Lieblingsspieler verlängern 3“ trotzdem unter „Was ihm wichtig ist“ (`app/foundation/office/OfficeGespraechTab.tsx:174–178`), ohne
Namen, und sperrt sie erst im Antrag mit „Es gibt keinen Lieblingsspieler im Kader“ (`vorstand-gespraech.ts:234`). Gibt es einen, steht
sein Name nur im Zieltext auf der Zielseite, nicht im Gespräch. Für KI-Teams gibt es das Ziel gar nicht (Zeile 171).

## Optionen

| | Was | Wirkung | Urteil |
|---|---|---|---|
| A | Nur die zwei Fehler beheben: Vorprüfung nutzt dieselbe Funktion wie die Wirkung, eine Systemablehnung verbraucht kein Gespräch | Chris verliert kein Gespräch mehr, der Tausch geht aber weiter oft nicht | zu wenig, aber als Sofort-Fix richtig |
| B | A plus Auswahl: der Vorstand zeigt alle passenden Kandidaten, auch aus anderen Bereichen | Tausch geht fast immer, bei kleinen Pools trotzdem nicht | besser, Sackgasse bleibt möglich |
| C | B plus „dasselbe Ziel, andere Latte“ und Gegenleistungen mit Gegenvorschlag | Tausch geht immer, jede Ablehnung hat einen Ausweg | **Empfehlung** |
| D | Freie Zielwahl aus einem Katalog | einfach, aber der Vorstand verliert seine Stimme, und leichte Ziele werden zur Regel | verworfen |

## Empfehlung (Option C)

### 1. Tausch ist immer möglich: drei Angebote in fester Reihenfolge

Eine neue reine Funktion `zielTauschAngebote(gameState, teamId, zielId)` liefert die Angebote. Anzeige, Einschätzung und Buchung lesen
nur sie. Sie füllt bis zu drei Plätze:

1. **Gleicher Bereich, andere Zielart.** Wie heute, aber ein schon erfüllter Kandidat fällt nicht weg, sondern kommt mit angehobener
   Latte (Beispiel: Cash-Reserve 36 C statt 24 C bei Stand 44 C).
2. **Dasselbe Ziel, andere Latte.** Leichter mit halbem Lohn oder schwerer mit anderthalbfachem Lohn. Das geht bei jedem Ziel mit
   einer Zahl als Marke (Rang, Betrag, Anzahl), also bei allen frei vergebenen Zielen. Dieser Platz ist die Garantie, dass es immer
   ein Angebot gibt.
3. **Anderer Bereich.** Nur wenn Platz 1 leer bleibt oder der Charakter den anderen Bereich bevorzugt (Antreiber: Sport und Kabine,
   Kassenwart: Finanzen, Kaufmann: Kader).

Scheintausche (Rangziel gegen Rangziel gleicher Marke) fliegen raus. Die Widerspruchsprüfung bleibt, wie sie ist.

Jede Angebotskarte zeigt: Bereich und Herkunft, Marke, Stand, Abstand, Schwierigkeit (aus dem Abstand zur Marke, mit der Zahl daneben),
Lohn bei Erreichen und Wirkung bei Verfehlen, wo man das Ziel verfolgt, und den Preis beim eigenen Vorstand samt „reicht“ oder „fehlen x“.

### 2. Der Preis hängt vom Angebot ab

Die Rechnung bleibt die bekannte, ohne Würfel: Gewicht = Vertrauen × 2 + Wert der Gegenleistungen, gegen den Preis der Bitte.

| Angebot | Antreiber | Kaufmann | Kassenwart |
|---|---|---|---|
| gleichwertiger Ersatz (Grundpreis, wie heute) | 6 | 6 | 6 |
| anderer Bereich | +3 | +3 | +3 |
| leichtere Latte | +8 | +5 | +3 |
| schwerere Latte | −4 | −3 | −2 |

Die Aufschläge für die leichtere Latte sind die Hälfte der vorhandenen Werte für „Ziel senken“ im Budget-Gespräch (16 / 10 / 6). Alle
Zahlen sind Startwerte zum Messen.

### 3. Gegenleistungen: jede nennt, worauf sie sich bezieht

| Gegenleistung | Antr. | Kaufm. | Kassenw. | Bezug, der auf der Karte steht | Folge bei Bruch | Stand |
|---|---|---|---|---|---|---|
| Höheres Saisonziel | 8 | 5 | 2 | welches Ziel, welche neue Marke | −0,5 Vertrauen | vorhanden; Sperre beim Tausch nur noch, wenn das Rangziel selbst getauscht wird |
| Zusatzziel übernehmen | 5 | 4 | 2 | das konkrete Ziel aus dem Pool, das der Vorstand vorschlägt | erreicht voller Lohn, verfehlt −0,20 Vertrauen | **neu** |
| Freigabe eine Stufe tiefer | 4 | 4 | 4 | Stufe und Betrag (90 % → 80 %) | kein Bruch möglich | vorhanden im Budget-Gespräch; gesperrt, wenn das Budget schon ausgegeben ist |
| Vertrauen einsetzen | 3 | 3 | 3 | Wert vorher und nachher, Freigabe danach | kein Bruch möglich | vorhanden |
| Lieblingsspieler verlängern | 3 | 4 | 5 | Name, Klasse, Vertragsende, Gehalt danach | −0,5 Vertrauen | vorhanden; neu mit Namen |
| Gehaltsbudget einfrieren | 2 | 4 | 6 | Betrag des Gehaltsbudgets, Betrag des Verzichts | siehe Frage 1 | vorhanden als „Gehaltsdeckel“ |
| Zweites Gespräch abgeben | 2 | 2 | 2 | Gespräche danach | kein Bruch möglich | **neu** |
| Rücklage voll halten | 1 | 3 | 5 | Betrag der Rücklage, Betrag des Verzichts | −0,3 Vertrauen | vorhanden im Budget-Gespräch |

Geprüft und nicht übernommen:

- **Teil des Transfer- oder Gehaltsbudgets zurückgeben.** Das sind bereits „Freigabe eine Stufe tiefer“, „Rücklage voll halten“ und
  „Gehaltsbudget einfrieren“. Ein vierter Geld-Hebel wäre derselbe Verzicht unter neuem Namen.
- **Jugend- bzw. Entwicklungszusage.** Geht im Zusatzziel auf: der Vorstand kann „XP sinnvoll investieren“ oder „Trainingszentrum
  aufbauen“ als Zusatzziel vorschlagen, wenn es zum Charakter passt.
- **Marketing-Termin des Stars.** Hätte nur Gewicht, wenn es etwas kostet (ein Trainingstag des Aushängeschilds). Das greift ins
  Training ein und braucht eine eigene Regel. Zurückgestellt, siehe Frage 3.
- **Verzicht auf eine Sonderforderung.** Ist „Zweites Gespräch abgeben“.

Nichts davon ist eine Geldstrafe oder ein harter Deckel. Der Name „Gehaltsdeckel“ sollte verschwinden, weil er wie die verbotene Regel
klingt: vorgeschlagen ist „Gehaltsbudget einfrieren“.

**Er nimmt nur, was er braucht.** Gebunden werden die Gegenleistungen mit dem höchsten Wert für den Charakter, bis der Preis gedeckt
ist. Was darüber hinaus angeboten war, geht zurück und steht so im Ergebnis.

### 4. Ablehnung mit Gegenvorschlag, und wann ein Gespräch verbraucht ist

- Der Vorstand sagt nie nur Nein. Fehlt etwas, nennt er bis zu zwei Wege: die für ihn wertvollste freie Gegenleistung, die die Lücke
  schließt, und das Angebot aus der Liste, das mit dem jetzigen Gewicht schon reicht. Der Mensch kann einen Weg annehmen, selbst
  nachlegen oder zurückziehen.
- Der Text der Antwort hängt am Charakter: der Antreiber vermisst Ehrgeiz, der Kassenwart Sicherheit, der Kaufmann rechnet vor.
- **Verbraucht** ist ein Gespräch, wenn etwas vereinbart ist oder der Mensch nach einem Gegenvorschlag zurückzieht.
- **Nicht verbraucht** ist es, wenn die Ablehnung am System lag: feste Sperre, kein Angebot, Wirkfunktion lehnt ab. Die Seite sagt dann
  „Das hat kein Gespräch gekostet“ und nennt den Grund.

### 5. Lieblingsspieler sichtbar machen

- Links auf der Seite steht ständig die Karte „Sein Lieblingsspieler“: Porträt, Name, Klasse in Klassenfarbe, Rasse, Vertragsende,
  Gehalt (groß je Saison, klein je Spieltag), ein Satz zum Grund, und was Verlängern und Verkaufen bedeuten.
- Vorschlag für die Lücke vor dem ersten Spieltag: gibt es noch keine PP, ist der Liebling das gewählte Aushängeschild
  (`gewaehltesAushaengeschild`, `lib/marketing/marketing-kontext.ts`), sonst der Spieler mit dem höchsten Marktwert. Bei den Death
  Peaches ist das Runo (Hero, Marktwert 27,87 C). Die Wahl bleibt wie heute für die Saison fest, weil sie im Ziel gespeichert wird.
- Dieselbe Regel gilt dann für KI-Teams, sobald sie das Ziel bekommen.

### 6. Infofenster statt Dauertext

Von der Seite verschwinden „Was nie zur Debatte steht“, der Mehrspieler-Hinweis, „Der Vorstand antwortet fest, ohne Würfel…“, „Wann du
sprechen kannst“ und die Tabelle „Wer dir gegenübersitzt“. Sie stehen im Infofenster hinter dem ⓘ im Regieband und im Tutorial.

Im Arbeitsverzeichnis liegt dafür schon ein Baustein eines anderen Auftrags (`components/foundation/info-fenster/SeitenInfo.tsx`, Texte
in `lib/foundation/seiten-info.ts`, noch nicht auf `main`). Das Mockup übernimmt dessen Optik und Aufbau (Titel, Abschnitte mit
goldener Überschrift, Schließen per ✕, Klick daneben, Escape). Der Kommentar dort spart die Vorstandsseite ausdrücklich für diesen
Umbau aus; die Texte gehören als `SEITEN_INFO["office.gespraech"]` dazu. Neu gegenüber dem Baustein: eine kleine Tabelle im Fenster
(die drei Charaktere), dafür braucht `InfoAbschnitt` ein optionales Feld `tabelle`.

Ständig sichtbar bleiben nur Dinge, die sich auf den eigenen Stand beziehen: wer gegenübersitzt, was ihm wie viel wert ist (mit dem
konkreten Bezug), sein Lieblingsspieler, die Einschätzung.

### 7. KI-Teams

Die KI nutzt dieselben drei Funktionen (`zielTauschAngebote`, `beurteileGespraech`, `stelleGespraechAntrag`), ohne Seite:

- **Wann:** einmal je Saison in der Liga-Pause nach Spieltag 10, dem letzten Tag des Tauschfensters, neben
  `entscheideKiVorstandMassnahmen`.
- **Was:** höchstens ein Tausch, und nur für ein gefährdetes verbindliches Ziel, das mehr als ein Viertel der Marke entfernt ist.
- **Welches Angebot:** nach der vorhandenen Doktrin (`kiCharakter`): vorsichtig nimmt den gleichwertigen Ersatz, normal die leichtere
  Latte, aggressiv die schwerere.
- **Welche Gegenleistung:** nur solche, die sie sicher halten kann (Vertrauen einsetzen, zweites Gespräch abgeben, Zusatzziel). Das
  Zusatzziel fließt wie jedes Ziel in die KI-Neigung (`getTeamObjectiveAiBias`).
- **Delegation:** hat ein Mensch „Käufe, Verkäufe, Verträge“ delegiert, spricht die KI für sein Team nach denselben Regeln und lässt
  stehen, was er selbst vereinbart hat.
- Vor dem Scharfschalten eine Messung mit 32 KI-Teams (`scripts/miss-teamfinanzen-saison.ts`): wie oft getauscht wird und ob das
  mittlere Vertrauen der Liga wandert.

### 8. Regel-Stempel

- **Ohne Stempel, sofort:** die zwei Fehler (Vorprüfung gleich Wirkung, Systemablehnung verbraucht kein Gespräch) und die
  Lieblingsspieler-Karte. Das ändert keine Regel, es macht die Seite ehrlich.
- **Mit Stempel:** Angebote mit anderer Latte, Preis je Angebot, neue Gegenleistungen, „nur binden, was nötig ist“, Verbrauch erst bei
  Vereinbarung, Liebling vor dem ersten Spieltag, KI-Tausch.
  - Name `zielTauschRegel`, Stand in `seasonState.zielTauschRegel`, Modul `lib/resolve/ziel-tausch-regel.ts`, Abfrage nur über
    `zielTauschRegelFuer(gameState)`.
  - Rückweg `OLY_ZIEL_TAUSCH=alt` (ab dem nächsten Spieltag wieder der alte Ein-Ersatz-Tausch), Notbremse `=alt-sofort`.
  - Neues Spiel ab Saison 1. Laufender Spielstand ab dem nächsten Spieltag, nicht erst zum Saisonwechsel: die Regel betrifft nur
    künftige Gespräche, kein gebuchter Spieltag ändert sich. Schon getroffene Vereinbarungen behalten ihre Regel.
  - Anlegen: `node scripts/neue-regel.mjs ziel-tausch-regel --env OLY_ZIEL_TAUSCH`.

## Was das Mockup zeigt

Death Peaches, Stand vom 07.12., Chris' echter Fall bis zum Ende gespielt:

1. **Ziel wählen:** die vier Vorstandsziele als Karten mit Marke, Stand, Abstand und Wirkung. Das Sponsor-Ziel steht als „nicht tauschbar“ darunter.
2. **Ersatzangebote** für „Gehaltsquote“: Cash-Reserve 36 C (Preis 6, reicht), Gehaltsquote Rang 12 mit Umschalter auf Rang 6 (Preis 14, fehlen 2,4), Team-Moral 68 (Preis 9, reicht).
3. **Gegenleistung:** acht Karten mit Punktwert, Bezug und Folge. Chris bietet wie im echten Versuch das eingefrorene Gehaltsbudget (2). Zwei Karten sind mit Grund gesperrt.
4. **Antwort:** der Antreiber lehnt nicht ab, es fehlen 0,4. Weg 1: Zusatzziel „Spieltagsmedaille holen“. Weg 2: die Cash-Reserve nehmen.
5. **Ergebnis:** getauscht, Zusatzziel gebunden, das Einfrieren zurückgegeben, Gespräch 1 von 2 verbraucht.
6. **Infofenster** geöffnet.

Echt sind Team, Vorstand, Vertrauen, Freigabe, Ziele, Stände, Vertrauenswirkungen, die vorhandenen Punktwerte und Runos Daten. Vorschlag
sind die Angebote mit anderer Latte, die Preisaufschläge, die zwei neuen Gegenleistungen, Runo als Liebling vor dem ersten Spieltag,
das Gehalt nach Verlängerung (7,9 C, Annahme) und alle Texte des Vorstands. Die genaue Liste steht im Kopfkommentar des Mockups.

Geprüft bei 1920×1080 und 2560×1440: kein Seitenscroll, keine Überlappung, kein abgeschnittener Text, Schriften RaniraSeason und
Barlow Condensed lokal.

## Fragen an Chris

1. **Gehaltsbudget einfrieren:** Heute ist die Zusage eine harte Sperre (kein Umschichten ins Gehalt bis Saisonende). Soll sie weich
   werden, also Umschichten bleibt möglich und kostet dann 0,3 Vertrauen? Empfehlung: ja, das passt zu „keine harten Deckel“.
2. **Lieblingsspieler vor dem ersten Spieltag:** einverstanden mit Aushängeschild, sonst höchster Marktwert? Bei dir wäre das Runo.
3. **Marketing-Termin des Stars** als weitere Gegenleistung (das Aushängeschild verliert einen Trainingstag): jetzt mit aufnehmen oder
   weglassen? Empfehlung: weglassen, bis die Marketing-Seite umgebaut ist.
