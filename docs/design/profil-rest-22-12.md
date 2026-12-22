# Spielerprofil: die drei letzten Reiter (Vertrag, Charakter, Vergleich), Mockup 22.12.

Nur Entwurf, kein Einbau. Auslöser: Chris, 22.12. (Seiten sichten, was leer oder veraltet aussieht). Alle anderen Reiter des Profils sind neu; diese drei fehlen noch.

- Mockups: `public/mockups/profil-rest-22-12/`: `vertrag.html` (`?fall=s1|lang|fremd`), `charakter.html` (`?fall=s1|fremd`), `vergleich.html` (`?fall=s1|fremd`).
- Kopf der App: Kopie von `rahmen.js`/`rahmen.css` aus dem Office-Mockup (PR 3090, von Chris freigegeben). Gemeinsam für die drei Reiter: `profil.js`/`profil.css` (Spielerzeile mit Zustand, Blättern und den neun Reitern).
- Bilder: `/mnt/project-files/profil-rest/`.
- Beispielwerte: Well Done, Saison 1, nach Spieltag 4. Alle Zahlen sind Beispiele; beim Bau liefert das Spiel die echten.

## 1. Vertrag

**Die Frage der Seite:** Was mache ich mit diesem Vertrag, was kostet oder bringt es, und wann geht es?

Schalter: `?fall=s1` (eigene Spielerin, Draft-Vertrag über eine Saison), `?fall=lang` (eigene Spielerin, Saison 4, Vertrag über drei Saisons), `?fall=fremd` (Spielerin eines anderen Klubs).

### Aufbau

1. **Kachelreihe:** Laufzeit („bis einschl. S1“, nie eine nackte Zahl), Gehalt (groß je Saison, klein je Spieltag), Marktwert gegen Kaufpreis, was ein Verkauf bringt, was Auflösen kostet, Stimmung. Jede Kachel mit Auflistung im Hover.
2. **Fahrplan:** eine Zeile je Möglichkeit (Vertrag und Gehalt, Verlängern, Verkaufen gegen Ablöse, andere Klubs sprechen sie an, Freigeben, Auflösen), eine Spalte je Spieltag, dazu Winterfenster, Saisonwechsel und spätere Saisons. Strich „heute“. Grün geht, Gold ist ein Transferfenster, gestreift geht nicht. Die Zeile „Auflösen kostet“ zeigt die Kosten an jedem Spieltag (80 % des Restgehalts, sinkt mit jedem Spieltag). Die Zeile „Verkauf bringt“ zeigt den Verkaufswert an jedem Spieltag (bei Fremden „Ablöse etwa“ als Spanne): so sieht man, was Warten kostet.
3. **Gehalt im Vergleich:** drei Bahnen auf einer Achse (Kader, Liga 1 je Klub, marktüblich mit Untergrenze), Urteil als Schild. Darunter „Leistung fürs Geld“ (Player Points je 1 C, Anteile am Gehaltstopf und an den Team-Punkten) und Gehalt je Saison.
4. **Wert und Verkauf:** Säulen (Kaufpreis, Marktwert je Saison, heute, Verkaufswert), die Wege eines Verkaufs mit Abstand zum Kaufpreis (direkt, Transferliste, Spielervermittler, auslaufen lassen oder Ausstiegsklausel), Abrechnung (was sie gekostet und gebracht hat).
5. **Zusagen und Wünsche:** unsere Zusagen mit Stand (Rolle mit Einsätzen, Klauseln, Boni), ihre Wünsche mit Stand und Moral.
6. **Interessenten:** nur Beobachtetes (Angebote, Anfragen, Vorverträge mit Namen).
7. **Was tun?:** fünf Knöpfe (Verlängern, Verkaufen, Transferliste, Freigeben, Auflösen), je mit der einen Zahl, die zählt, „geht jetzt“ oder ab wann, und drei Folgen (Moral, Vorstand, Kader). Der sinnvollste Weg ist golden. Was nicht geht, ist blass mit Grund.

### Fremde Spieler

Laufzeit ist sichtbar. Marktwert, Ablöse und Forderung an uns sind Spannen (Breite nach Scout-Wissen). Gehalt, Kaufpreis, Vertragsform, Zusagen, Wünsche und Stimmung sind verdeckt. Die Seite dreht die Frage um: Wann kommen wir an sie heran (Angebot an den Klub, Vorvertrag ab Spieltag 11, ablösefrei), was würde sie bei uns kosten (zwei Wege im Vergleich, Folgen für unseren Gehaltstopf), wer bietet mit. Knöpfe: Angebot machen, Vorvertrag, Scout ansetzen, Merken, Vergleichen.

### Werte: was es gibt

| Wert | Quelle im Spiel |
|---|---|
| Laufzeit „bis einschl.“, Vertragsform, Staffel | `lib/contracts/vertragsende.ts` (`bisEinschlText`), `contractShape`, `yearlySalarySchedule` |
| Gehalt je Saison und Spieltag, Rang und Schnitt im Kader | `TabVertrag.tsx`, `gehaltJeSpieltag` |
| Marktüblich, Untergrenze 70 % | `normalSalary`, `lib/contracts/gehalts-schmerzgrenze.ts` |
| Marktwert heute und je Saison, Kaufpreis | `marketValue`, `historyRows`, `purchasePrice` |
| Verkaufswert heute, Spielervermittler, Transferliste | `buildExpectedSellValueForRosterEntry`, `vermittlerAngebotFuer`, `seasonState.transferliste` |
| Auflösen (80 % Restgehalt, Raten) | `aufloesungsKostenFuer`, `lib/finance/abfindungs-raten.ts` |
| Zusagen: Rolle mit Einsätzen, Klauseln, Boni, Handgeld | `rollenVersprechen`, `einsatzVersprechenFuer`, `ausstiegsKlausel`, `einsatzBonus`, `spieltagBonus`, `weiterverkaufProzent`, `handgeld` |
| Wünsche mit Stand | `PlayerDemandRecord` (Start in Disziplin, Binde, Einsätze, Gebäude, Rolle, Training) |
| Stimmung zum Vertrag, Moral | `contractIntent`, `playerMoraleState` |
| Angebote, Vorverträge | `seasonState.angebote`, `seasonState.vorvertraege`, `lib/market/konkurrenz.ts` |
| Regeln der Zeitpunkte | `pruefeInSaisonVerlaengerung`, `getTransferWindowStatus`, `lib/market/vorvertrag.ts`, `darfFreigegebenWerden` |
| Vorstand bei Verkauf | `computeSellBoardReaction` |
| Fremde: Marktwert-Spanne, Scout-Wissen | `marktwertSpanne`, `scoutWissenProzentFuer` |

### Was fehlt oder zu prüfen ist

1. **Fahrplan als eine Stelle.** Die Regeln gibt es einzeln; eine Funktion „dieser Weg geht jetzt, ab Spieltag X oder nicht, mit Grund“ fehlt. Sie muss dieselben Prüfungen lesen wie die Knöpfe (gezeigt = gebucht).
2. **Marktwert je Spieltag** wird nicht gespeichert, nur je Saison. In Saison 1 zeigt der Verlauf darum nur Kaufpreis, Saisonstart und heute.
3. **Gehalt in der Liga:** einzelne Gehälter Fremder sind verdeckt. Gezeigt wird je Klub Gehaltssumme geteilt durch Kadergröße (öffentlich). Diese Rechnung fehlt als Funktion.
4. **Leistung fürs Geld** (Player Points je 1 C, Anteile) wird heute an drei Stellen einzeln gerechnet; eine gemeinsame Funktion fehlt.
5. **Abrechnung:** gezahltes Gehalt je Spieler über alle Saisons beim Klub: zu prüfen, ob es aus dem Kontobuch kommt oder mitgeschrieben werden muss.
6. **Verkaufswert an einem künftigen Spieltag:** die Kurve im Fahrplan braucht die Preisfunktion für einen beliebigen Spieltag. `vertragsLageFaktor` rechnet aus der Restlaufzeit, das geht also; es fehlt nur der Aufruf „für Spieltag X“.
7. **Interessenten:** eine Sammelliste für den Besitzer (Angebote, Absagen, Vorverträge, Vermittler) fehlt. Wer nur beobachtet oder vormerkt, bleibt bewusst unsichtbar.
8. **Lecks bei Fremden, beim Bau schließen:** Staffel und Vertragsform, marktübliches Gehalt als genaue Zahl, Stimmung und Wünsche werden heute für jeden Kaderspieler geliefert und nicht ausgeblendet.
9. **Fremde:** Spanne für Ablöse und für die Forderung an uns (aus der Marktwert-Spanne abgeleitet) fehlt als Funktion.

### Verkaufswert: so ist gerechnet (Koordinator, 22.12.)

Verkaufswert heute = Marktwert mal Vertragslage (`lib/resolve/normal-preis.ts`, Stützen `NORMAL_VERTRAG_STUETZEN` in `lib/market/abloese-modell.ts`): zwei Saisons Rest oder mehr 100 %, eine Saison Rest 75 %, eine halbe 50 %, am Ende 0, dazwischen gerade Linie. Rest = volle Restsaisons plus der noch nicht gespielte Teil der laufenden.

- Amber, Vertrag bis einschl. S1, Marktwert 23,9 C, nach Spieltag 4: Rest 0,8 Saisons, 65 %, **15,5 C**. Zu Saisonbeginn wären es 17,9 C, im Winterfenster 12,0 C.
- **Nach dem Winterfenster gibt es im letzten Vertragsjahr keine Ablöse mehr** (`nurNochAbloesefrei` in `lib/market/vorvertrag-lesen.ts`): andere Klubs dürfen ab Spieltag 11 direkt mit ihr sprechen (Vorvertrag), sie wechselt dann ablösefrei zum Saisonwechsel. Der Fahrplan zeigt ab Spieltag 11 darum 0.
- Spielervermittler: 78 bis 82 % des Verkaufswerts (Stand main). Transferliste: meist etwas unter Verkaufswert.
- Fremde: dieselbe Rechnung auf die Marktwert-Spanne (Johanna 24 bis 33 C, also 16 bis 21 C heute, 12 bis 17 C im Winter).

### Annahmen im Mockup

- Bei langen Verträgen steht Verlängern als „erst im letzten Vertragsjahr“. Vom Koordinator bestätigt (Regel seit 28.11., `lib/foundation/team-seite-karten.ts`).
- Die Transferliste zeigt keine Moral-Wirkung, weil ich im Spiel keine gefunden habe.
- Der Vorvertrag steht bei eigenen Spielern als Gefahr im Fahrplan („andere Klubs sprechen sie an“), bei fremden als unsere Chance.

## 2. Charakter

**Die Seite beantwortet:** Wie tickt dieser Mensch, wie geht es ihm, und mit wem in der Kabine kann er?

### Aufbau

1. **Kachelreihe:** Charakter (Begriff, die zwei auffälligsten Werte), Moral (Gesicht in Farbe plus Zahl, Veränderung, Rang im Kader), Rolle (aus der Stärke und aus der Zusage), Kapitän (ihre Führung und ihr Teamgeist), Beziehungen, liebste Disziplinen.
2. **Charakter:** Netz der neun Werte statt neun Balken, dazu gestrichelt der Kader-Schnitt und die Mitte 50. Auffällige Werte (13 und mehr von der Mitte weg) sind golden. Darunter die neun Werte als Zahl mit Kader-Schnitt, Rang und Veränderung, die Herkunft als Leiste (Wesenszüge, Unterklassen, Attribute, Gesinnung, Klasse) und „Warum dieser Begriff“. Hover über jedem Wert: Ausgang 50, jeder Beitrag einzeln, heute.
3. **Wesenszüge:** je Wesenszug eine Karte mit dem, was er im Spiel bewirkt (Training, Verhandlung, Fans, Mutator, Prägung des Charakters), dazu eine Karte „Herkunft“ für Unterklassen, Gesinnung, Klasse und Attribute.
4. **Moral:** Linie Spieltag für Spieltag über die ganze Saison, Kader-Schnitt als Strich, Hover je Spieltag mit den Gründen. Darunter „Was sie freut“ und „Was sie ärgert“ mit Zahl, Start und heute, Platz im Kader, Stimmung zum Vertrag.
5. **Vorlieben und Wünsche:** liebste Disziplinen mit Eignung, Vorlieben im Training dieser Saison mit Moral-Wirkung, Wünsche an den Klub mit Stand.
6. **Kabine:** Rolle, Kapitän, Abstand zum Kader. Alle Mitspieler in einer Liste: Begriff, Beziehung in beide Richtungen auf einer Achse, Stufe, und wie ähnlich die beiden ticken, mit dem größten Unterschied („Fairness 34 : 84“). Gruppen: ticken ähnlich, dazwischen, ticken ganz anders. Darunter Gegner aus den Spielen.

Die Seite ist in Saison 1 gefüllt: Charakter, Wesenszüge, Herkunft, Vorlieben, Wünsche und der Charakter-Abstand zu jedem Mitspieler stehen ab dem ersten Tag fest. Moral und Beziehungen wachsen mit jedem Spieltag.

### Fremde Spieler

Nie eine Zahl und nie eine Schätzung (Chris, 16.12.). Im Netz steht nur der Begriff; Achsen, die der Begriff bei jedem Träger hoch setzt, tragen das Wort „hoch“, alle anderen ein Fragezeichen. Leiste der Wissensstufen (unter 40 % unbekannt, ab 40 % Begriff, 100 % dazu Beiwort und Auffälliges in Worten, Zahlen nie). Gesichtete Wesenszüge mit Wirkung, verdeckte als gestrichelte Karte. Statt Moral: was jeder von außen sieht, und was nur ihr Klub weiß. Dazu „Was mehr Wissen aufdeckt“ (heute, nach einem Auftrag, voll) und ein Knopf „Scout ansetzen“. Rechts „Würde sie zu uns passen?“: ihr Begriff neben den Zahlen unserer eigenen Spieler, plus was unsere Spieler von ihr halten.

### Werte: was es gibt

| Wert | Quelle im Spiel |
|---|---|
| Neun Werte, Begriff, Beiwort, Herleitung je Wert | `persoenlichkeitVon`, `persoenlichkeitsHerleitung` in `lib/persoenlichkeit/persoenlichkeit-kern.ts`, Matrix `data/source/persoenlichkeit-matrix.json` |
| Wissensstufen bei Fremden | `lib/persoenlichkeit/persoenlichkeit-anzeige.ts` (unter 40 unbekannt, ab 40 Begriff, 100 Beiwort) |
| Wesenszüge deutsch | `lib/traits/trait-anzeige.ts` |
| Wirkung im Training | `LEGACY_TRAIT_TRAINING_FACTOR_PCT`, `TRAINING_FORM_POSITIVE_TRAITS` in `lib/training/trait-training-signal.ts` |
| Wirkung in der Verhandlung (Rolle, Geduld) | `ROLLEN_PREIS`, `GEDULD_SPIELER` in `lib/market/kaderrolle.ts` |
| Wirkung bei den Fans (Reichweite, Ton) | Tabelle `TRAITS` in `lib/marketing/marketing-daten.ts` |
| Mutator des Spieltags | Listen in `lib/lineups/legacy-lineup-modifiers.ts` (wirkt nur auf die Form) |
| Moral heute, Vorwert, bis zu 8 Gründe mit Zahl | `playerMoraleState` |
| Vorlieben im Training, Wünsche, Zusagen | Stempel `trainingsVorlieben`, `trainingsWunsch`, Zusagen wie im Reiter Vertrag |
| Liebste Disziplinen | `preferredDisciplineIds` am Spieler |
| Beziehungen in beide Richtungen, Stufen | `seasonState.spielerBeziehungen`, `stufeVon` in `lib/beziehungen/spieler-beziehungen.ts`, Punkte je Begegnung in `lib/beziehungen/begegnungen.ts` |
| Rolle, Kapitän, Führungszuschlag | `lib/market/kaderrolle.ts`, `lib/morale/kapitaens-binde.ts`, `kapitaensFuehrungsZuschlag` |

Im Mockup sind die neun Werte, Begriffe und Wesenszüge aller gezeigten Spieler mit der Matrix des Spiels aus den echten Spielerdaten gerechnet. Moral, Beziehungen und Wünsche sind Beispielwerte.

### Was fehlt oder zu prüfen ist

1. **Moral je Spieltag** wird nicht aufbewahrt (nur heute, der Vorwert und bis zu 8 Gründe). Für die Linie muss je Spieltag ein Wert mit seinen Gründen mitgeschrieben werden. Alte Spieltage zeigen dann nichts.
2. **Passende und schwierige Mitspieler:** eine Passung zweier Spieler gibt es im Spiel nicht. Das Mockup zeigt nur, was sich aus vorhandenen Zahlen ablesen lässt: den Abstand über die neun Werte und den größten Unterschied. Das hat heute keine Wirkung. Der Schritt, der Charakter und Beziehungen verbindet (Begegnungen zählen je nach Charakter mehr oder weniger, P5 im Konzept vom 16.12.), ist nicht gebaut. Erst dann wäre „passt“ oder „schwierig“ eine echte Aussage.
3. **Anlass einer Beziehung** („zwei Rempler im Hockey“) wird nicht gespeichert, nur der Stand in beide Richtungen. Im Mockup steht der Anlass bei den Gegnern als Beispiel.
4. **Veränderung der neun Werte** ist im Spielstand noch leer (Schritt P6). Die Spalte zeigt darum einen Strich.
5. **Wirkung je Wesenszug an einer Stelle:** die Wirkungen liegen in vier Tabellen. Für die Karten braucht es eine Funktion, die sie je Wesenszug sammelt (gezeigt = gebucht).
6. **Liebste Disziplinen:** ob und wie stark sie heute wirken, habe ich nicht nachgeprüft. Die Karte zeigt sie darum nur mit Eignung, ohne Wirkung.
7. **Fremde:** ob Unterklassen und liebste Disziplinen fremder Spieler ohne Scouting sichtbar sind, ist zu prüfen. Die Zahlen in „Was mehr Wissen aufdeckt“ sind aus der Regel der Spannen abgeleitet (Stärke und Eignung 20 bis 0 Punkte breit, Potenzial 30 bis 7), die Stufe 75 % ist ein Beispiel.
8. **Geschichte des Spielers** (Text): Amber und Johanna haben in den Daten keinen. Eine Tafel dafür gibt es darum nicht.

### Abweichung von Chris' Entscheidung vom 16.12., bitte ansehen

Chris hat am 16.12. entschieden: keine Sätze zur Wirkung der neun Werte, die Werte stehen wie Attribute, Aufteilung per Hover. Das ist eingehalten: die neun Werte haben keinen einzigen Wirkungssatz. Der neue Auftrag wollte aber „Wesenszüge mit ihrer Wirkung im Spiel“. Darum stehen Wirkungen nur bei den Wesenszügen, und dort als Zahl je Bereich, nicht als Satz.

## 3. Vergleich

**Die Seite beantwortet eine Frage:** Wer von diesen zwei oder drei Spielern hilft uns wo mehr, und was kostet das je Leistung?

„Hilft uns“ ist gegen den eigenen Kader gerechnet, nicht Wert gegen Wert. **Beitrag** in einer Disziplin: um wie viele Punkte Eignung unsere Startreihe besser ist, weil dieser Spieler da ist. Beim eigenen Spieler ist das seine Eignung minus die des Ersten, der sonst nachrückt. Beim fremden ist es seine Eignung minus die des Spielers, den er verdrängt. Wer bei uns auf der Bank säße, hat Beitrag 0.

### Aufbau

1. **Oben:** zwei oder drei Spielerkarten (Bild, Klasse in Klassenfarbe, Stärke, Potenzial, Marktwert, Gehalt, Vertrag, Charakter-Begriff), jede mit eigener Linie (hell durchgezogen, violett gestrichelt, türkis gepunktet). Rechts das **Urteil**: ein Satz („Amber hilft uns am meisten …“) und je Spieler eine Zeile: vorn in wie vielen Disziplinen, Beitrag gesamt als Balken, am stärksten in welchen Ecken, Kosten je Punkt Beitrag, Wirkung auf die Kaderstärke.
2. **Disziplinen:** alle 20, je Spieler Eignung im Farbkästchen und daneben der Beitrag oder „Bank“. Letzte Spalte: wer hilft uns mehr und um wie viel, „gleichauf“ oder „keiner spielt“. Summenzeile.
3. **Netz und Attribute:** die acht Ecken mit allen Spielern übereinander, darunter die zwölf Attribute nebeneinander mit „vorn“.
4. **Preis und Leistung:** wer er ist (Alter, Potenzial, Moral, Wesenszüge), was er kostet (Ablöse, Gehalt, Vertrag, drei Saisons zusammen), was er bringt (Player Points, je Einsatz, Beitrag), Preis je Leistung (Player Points je 1 C Gehalt, Kosten je Punkt Beitrag, Marktwert je Punkt Stärke). Bester Wert je Zeile grün.
5. **Wirkung im Kader:** je Spieler „ohne ihn“ oder „mit ihm“: Kaderstärke, wer nachrückt, wen er verdrängt.

### Fremde Spieler

Alles, was wir nicht genau wissen, steht als Spanne im gestreiften Kästchen (Eignung, Attribute, Potenzial, Marktwert, Ablöse, Forderung an uns). Gehalt heute und Moral sind verdeckt. Das Urteil rechnet mit dem, was wir wissen: überlappen die Spannen, steht „wohl, noch offen“ statt einer Zahl, der Gesamtbeitrag ist selbst eine Spanne, und im Satz steht „wohl“. Die Spanne liegt nie mittig um den wahren Wert.

### Werte: was es gibt

| Wert | Quelle im Spiel |
|---|---|
| Vergleichs-Reiter heute (Netz, Attribute, Disziplinen, Leistung, Markt) | `app/foundation/spielerprofil/vergleich/`, `lib/foundation/spielerprofil-vergleich-modell.ts` |
| Wirkung im Kader | `scoutKaderWirkung`, `baueScoutKaderKontext` in `lib/scouting/scout-kaderwirkung.ts`; `wirkungMitKandidat`, `wirkungOhneSpieler` in `lib/market/transfermarkt-kaderstaerke.ts` |
| Spannen bei Fremden | `scoutSichtFuer` in `lib/scouting/scout-sicht.ts`, Breite nach `scoutWissenProzentFuer` |
| Ablöse, Forderung, Vertrag | wie im Reiter Vertrag |
| Player Points, Einsätze | Saisonwerte des Spielers (öffentlich) |

### Was fehlt oder zu prüfen ist

1. **Beitrag je Disziplin** für zwei oder drei Spieler nebeneinander: die Kaderwirkung gibt es, aber nicht im Profil und nicht je Disziplin als Zahl mit „wen verdrängt er“. Braucht eine Funktion, die für jeden Spieler und jede Disziplin Eignung, Startplatz ja oder nein, Beitrag und den Verdrängten liefert.
2. **Urteil mit Spannen:** die Regel „sicher, wenn sich die Spannen nicht überlappen“ ist ein Vorschlag aus dem Mockup.
3. **Kosten je Punkt Beitrag** ist neu: Gehalt plus ein Drittel der Ablöse, geteilt durch den Beitrag. Die Verteilung der Ablöse auf drei Saisons ist ein Vorschlag.
4. **Player Points je 1 C Gehalt** und **Marktwert je Punkt Stärke** gibt es nicht als gemeinsame Funktion (wie im Reiter Vertrag).
5. **Dritter Spieler:** der Reiter kann heute nur einen Gegner. Auswahl aus Kader, Merkliste und Suche fehlt für den dritten Platz.
6. **Geprüft, das Mockup weicht ab:** siehe „Baunotiz: Spannen bei Fremden“ unten.
7. **Bewusst weggelassen:** Form von heute. Der Vergleich soll die Frage „wer hilft uns“ über die Saison beantworten, nicht für einen Spieltag.

### Baunotiz: Spannen bei Fremden (geprüft 22.12., Koordinator-Hinweis)

Das Mockup rechnet die Spannen mit einer eigenen, vereinfachten Formel. Im Spiel gilt `lib/scouting/scout-spanne.ts` (Aufruf über `scoutSichtFuer` und `scoutListenSichtFuer` in `lib/scouting/scout-sicht.ts`). Beim Bau gilt das Spiel, nicht das Bild.

| | Im Spiel | Im Mockup | Folge für den Bau |
|---|---|---|---|
| **Attribute bei 100 % Wissen** | alle zwölf genau, Breite 0 (`attributSpanne`, Stand „genau“) | Camille (100 %) zeigt Spannen wie Power 43–51 | **Falsch im Bild.** Camilles Attribute stehen als genaue Zahl im normalen Farbkästchen, ohne Streifen. |
| **Stärke und Eignung bei 100 %** | genau (`SCOUT_SPANNEN`, Rest 0) | genau | passt |
| **Potenzial bei 100 %** | bleibt 7 Punkte breit (Rest 7) | Spanne | passt |
| **Attribute unter 100 %** | werden nacheinander aufgedeckt, in fester Reihenfolge je Spieler und Team (`attributWissenFuerAnteil`, `SCOUT_AUFDECK_GRENZEN`): bis 75 % eines nach dem anderen als Bereich (20 Punkte breit), bis 90 % nacheinander als Note (8 breit), bis 100 % nacheinander genau. Was noch nicht dran war, zeigt nichts. | Johanna (55 %) zeigt alle zwölf als etwa 13 Punkte breite Spanne | **Falsch im Bild.** Bei 55 % sind 8 von 12 Attributen als 20 Punkte breiter Bereich sichtbar, 4 sind verdeckt („?“). Die Spalte „vorn“ bleibt bei verdeckten Attributen leer. |
| **Eignung unter 100 %** | Breite je Disziplin verschieden: 20 × Anteil der Matrixgewichte, die noch unbekannt sind (unbekannt zählt voll, Bereich halb, Note ein Fünftel). Bei 55 % im Schnitt etwa 13 Punkte. | überall gleich, etwa 8 Punkte | Bild zeigt die Spannen zu eng. Mit echten Breiten sind bei Johanna mehr Disziplinen „noch offen“. |
| **Lage der Spanne** | der wahre Wert liegt irgendwo in der Spanne, auch am Rand | nicht mittig | passt |

Das Urteil („sicher“ nur ohne Überlappung, sonst „wohl, noch offen“) bleibt wie entworfen, es rechnet dann mit den echten Spannen. Dasselbe gilt für das Netz der acht Ecken (Achsen POW, SPE, MEN, SOC haben im Spiel eigene Spannen).

### Annahmen im Mockup

- Der Beitrag zweier Spieler wird einzeln gerechnet. Kämen beide zusammen, wäre die Summe kleiner (sie nehmen sich Plätze weg). Der Hover sagt das.
- Zeilen mit Hover sind in den Tabellen technisch ohne eigenes Rechteck. `profil.js` setzt den Hover darum selbst unter die Zeile. Das betrifft auch die Tabellen im Reiter Vertrag.
