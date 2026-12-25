# Farbkonzept (Chris, 19.12., freigegeben)

**Stand:** Von Chris am 19.12. freigegeben („bitte mergen“), Kästchen-Art C · FM-Art per Karte gewählt. Diese Datei gilt für jeden neuen Farb-Bau. Umgestellt ist noch keine Seite: gebaut ist nur das Mockup `public/mockups/farbkonzept-19-12.html` (`?tab=skala|modus|kenn|draft`, `?k=zahl|voll|fm`). Der Umbau folgt in kleinen PRs nach Abschnitt 10; bis dahin beschreibt `docs/regeln/ui-stil.md`, Abschnitt „Stufenfarbe“, den Stand im Code.

**Chris, 19.12. (wörtlich):** „… mit der Farbgebung von Blau zu Grün zu Gelb, Orange und Rot, dass wir da ein für alle Mal was Sinnvolles festlegen … was wir standardmäßig nutzen können, damit wir, wenn wir da was dran ändern, das für alle Seiten gleich ändern … Und da muss sowas drin sein wie was Absolutes von 0 bis 100 und dann zum Beispiel relativ von 0 bis 100 … auf der Teamseite, wenn ich mich vergleichen möchte mit der Liga, dann bringt es mir ja nichts, wenn ich mich mit den besten Spielern der Welt vergleiche, sondern dann will ich mich ja nur mit denen in meiner Liga vergleichen.“

**Chris, 19.12. zu den Kästchen (FM27-Bild):** „du kannst die kästchen auch anders herum färben, das finde ich sieht sogar noch besser aus … hellblau ist hier auch top dann grün hinterlegt dann der grüne rahmen … vllt können wir das ähnlich gestalten, nur halt für unser farbschema?“

## 1. Vier Aufgaben, vier Formen

Farbe hat in der App genau vier Aufgaben. Jede hat ihre eigene Form, damit dieselbe Farbe nie zwei Dinge gleichzeitig bedeutet.

| Die Farbe sagt | Farben | Form | Nie |
|---|---|---|---|
| **Wie gut?** (Stufe) | Blau, Grün, Gelb, Orange, Rot | Kästchen um die Zahl, Füllung eines Balkens | als Streifen oder Etikett |
| **Besser oder schlechter?** (Richtung) | Grün, Rot, Grau für null | Pfeil und Vorzeichen (▲ +2,4 / ▼ −6 / ± 0) | als Kästchen; nie Blau, Gelb, Orange |
| **Was ist das?** (Kennfarbe) | Power rot, Speed grün, Mental blau, Social gold | Streifen links, Etikett, Icon | auf einer Zahl oder einem Balken |
| **Wo bin ich?** (Bedienung) | Gold | aktiver Reiter, gewählte Zeile, mein Team | auf einer Zahl, auch nicht bei Rang 1 |

Weil Rot, Grün, Blau und Gold in zwei Familien vorkommen, entscheidet die **Form**: Streifen oder Etikett ist immer eine Kennfarbe, Kästchen oder Balken ist immer eine Wertung.

## 2. Stufe: fünf Farben, sieben Kästchen

Blau ist immer das Beste, Rot immer das Schwächste. Grün und Orange haben je zwei Halbstufen.

| Nr. | Name | Farbe | Kästchen (Variante C) | Im Vergleich (relativ) | Attribute fest 0 bis 100 |
|---|---|---|---|---|---|
| 1 | Spitze | Blau | gefüllt | beste 10 % | ab 80 |
| 2 | Sehr stark | Grün | gefüllt | nächste 10 % | 70 bis 79 |
| 3 | Stark | Grün | Rahmen | nächste 10 % | 60 bis 69 |
| 4 | Mittelfeld | Gelb | nur Zahl | mittlere 40 % | 45 bis 59 |
| 5 | Schwächer | Orange | Rahmen | nächste 10 % | 38 bis 44 |
| 6 | Schwach | Orange | gefüllt | nächste 10 % | 30 bis 37 |
| 7 | Sehr schwach | Rot | gefüllt | unterste 10 % | unter 30 |

Die fünf Farben behalten die Anteile 10 / 20 / 40 / 20 / 10 (Chris, 16.12.) und die Attribut-Grenzen 80 / 60 / 45 / 30 (Chris, 16.12.). Neu sind nur die Halbstufen bei 70 und 38.

**Kästchen-Art: C · FM-Art (Chris, 19.12., entschieden per Karte).** Sie gilt künftig auf allen Seiten. Die drei Arten zum Vergleich (im Mockup oben rechts umschaltbar):
- **A · Zahl farbig:** Stand heute, nur die Zahl trägt die Farbe.
- **B · Alles gefüllt:** jedes Kästchen ist gefüllt. In großen Tabellen sehr bunt.
- **C · FM-Art (gewählt):** je weiter ein Wert von der Mitte weg ist, desto kräftiger das Kästchen. Die Mitte bleibt ruhig, Stärken und Schwächen springen ins Auge.

**Farbtöne (freigegeben 19.12.):** `--stufe-blau #5cd0ff` (Eisblau, heute #4da3ff), `--stufe-gruen #62d394` (unverändert), `--stufe-gelb #f0dc50` (heute #f2d544), `--stufe-orange #f79a3e` (heute #f2a03d), `--stufe-rot #ee4540` (heute #ff6058). Gründe: Das heutige Blau ist kaum von Mental-Blau (#62a6ec) zu unterscheiden, und Chris' FM-Vorbild nutzt Hellblau. Orange und Rot rücken auseinander. Geprüft am 19.12. auf dunklem Grund (#0c1017): Nachbarfarben bleiben bei Rot-Grün-Schwäche unterscheidbar (kleinster Abstand 10,6), bei normaler Sicht mindestens 15,5; dunkle Schrift auf allen fünf Füllungen ist gut lesbar (Kontrast mindestens 5,1 zu 1). Die Zahl steht immer dabei, Farbe ist nie die einzige Auskunft.

**Balken:** Länge ist der Wert, Füllfarbe ist die Stufe. Nie die Bereichsfarbe, nie der Rang als Länge.

## 3. Zwei Skalen: Absolut und Relativ

| Die Seite fragt | Skala | Verglichen wird mit | Seiten |
|---|---|---|---|
| Wie gut ist dieser Spieler? | **Absolut** | allen Spielern im Spiel (auch Liga 2, Ersatzbank und Spieler ohne Kader). Disziplinwerte, Bereiche und Stärke: Grenzen aus der Verteilung aller Spieler (10 / 20 / 30 / 70 / 80 / 90 %). Attribute: feste Grenzen aus Abschnitt 2 | Spielerprofil, Spielerkarte, Markt, Draft-Liste, Scouting, Spielerliste, Training (Eignung) |
| Wo stehe ich in meiner Liga? | **Relativ (Liga)** | Spieler: die besten sechs je Kader der eigenen Liga, je Disziplin. Teams: die Teams der eigenen Liga | Team-Seite, Depth Chart, Aufstellung, Kaderstärke, Liga-Tabellen, „Meine Ränge“, „Teams der Liga“, Finanz-Ränge |
| Wie ist der Zustand? | **Fest** | niemandem. Feste Grenzen je Wert, dieselben Kästchen | Moral, Belastung, Vertrauen des Vorstands, Wissen beim Scouting |

- **Absolut heißt:** gleiche Zahl, gleiche Farbe, auf jeder Seite und für jeden Mitspieler.
- **Jede Tafel trägt oben rechts ein Schild**, das die Skala nennt: „Absolut“, „Liga 1“ oder „Fest“. So ist immer klar, was Blau gerade bedeutet.
- **Umschalter** „Absolut | Liga“ im Spielerprofil und in der Spielerliste (wie im FM); Standard ist die Skala aus der Tabelle.
- **Rang und Kosten** sind immer Liga-Werte.
- **Mehrspieler:** Die Liga ist die Liga des aktiven Teams (`activeManagerTeamId`), nie ein fest verdrahtetes Team.

**Warum zwei Skalen (gemessen am Live-Stand 19.12., Spielstand „CF new“, 2.984 Spieler, Liga 1):** Die Starter der Liga 1 (beste sechs je Kader, 2.400 Werte) sind auf der Skala aller Spieler zu 16 % blau, 30 % grün, 48 % gelb, 7 % orange und fast nie rot. Für den Vergleich mit den Gegnern sagt das wenig. Relativ sind es immer 10 / 20 / 40 / 20 / 10. Beispiel: Dorga, Staffel 38, ist absolut Mittelfeld, in Liga 1 aber sehr schwach.

**„Absolut“ ist nicht „die Besten der Welt“ (Chris’ Rückfrage 19.12., danach „dann passt es für mich“):** Von den 2.984 Spielern stehen nur 536 in einem Kader. Gegen alle gemessen ist die Skala deshalb mild, gegen die Starter der eigenen Liga streng. Beispiel Well Done, Mini DM 69: absolut blau (Grenze 65,2), in Liga 1 grün (Grenze 68,8). In Liga 2 gilt das nur halb: Dort sind absolut weniger Starter blau (8 % statt 10 %), aber auch viel weniger orange oder rot (14 % statt 30 %). Auf Seiten nie „Welt“ schreiben, sondern „Absolut“ bzw. „alle Spieler“.

**Warum Disziplinwerte nicht die feste Attribut-Skala nutzen:** Auf den Grenzen 80 / 60 / 45 / 30 wären nur 2 % aller Disziplinwerte blau und 59 % orange oder rot. Attribute verteilen sich dagegen passend (12 % blau, 28 % grün, 20 % gelb, 17 % orange, 23 % rot).

## 4. Richtung: Plus und Minus

- **Grün heißt besser für mich, Rot heißt schlechter für mich.** Vorzeichen und Pfeil zeigen die Richtung der Zahl.
- Weniger Gehalt ist grün, obwohl ein Minus davor steht. Ein besserer Tabellenplatz ist grün.
- Keine Änderung ist grau (± 0).
- Ein Abstand (zum Beispiel „−14,7 zur Spitze“) ist keine Veränderung und bleibt ohne Farbe.

## 5. Weniger ist besser

Die Stufe richtet sich immer nach „gut für mich“, nie nach „große Zahl“. Rang 1 ist blau, das günstigste Team bei Gehältern ist blau (Rangregel: Rang 1 ist immer der Beste). Die rechnende Stelle bekommt dafür nur den Hinweis „weniger ist besser“. Bei 20 Teams: Rang 1 und 2 blau, 3 bis 6 grün, 7 bis 14 gelb, 15 bis 18 orange, 19 und 20 rot.

## 6. Kennfarben

- Bereichsfarben bleiben wie am 16.12. festgelegt (`--bereich-pow/spe/men/soc`).
- **Jede Disziplin trägt die Farbe ihres Bereichs**, es gibt keine 20 eigenen Disziplinfarben. Reihenfolge überall POW, SPE, MEN, SOC; zweispaltig stehen POW und SPE links, MEN und SOC rechts (Chris, 19.12.). Gruppen werden mit Abstand voneinander abgesetzt.
- **Jede Klasse trägt die Farbe ihres Bereichs** (`app/foundation/classVisuals.ts`).
- **Icons gehören dazu (Chris, 19.12.: „fehlen nur die icons der klassen und diszis dabei dann wärs top“):** Jede Disziplin, jede Klasse und jeder Bereich steht mit seinem Icon (`public/discipline-icons/`, `public/class-icons/`, Bausteine `app/foundation/DisciplineIcon.tsx` und `ClassIcon.tsx`). Das Icon ist Teil der Kennfarbe: immer links vom Namen, in engen Tabellenköpfen über dem Kürzel (Name beim Überfahren), in engen Zeilen die Klasse nur als Icon vor dem Spielernamen. Icons werden nie nach Stufe umgefärbt und stehen nie in einem Stufen-Kästchen. Die Disziplin-Icons sind dunkel gemalt; klein sind sie im Mockup leicht aufgehellt (`brightness(1.4)`), beim Bau am echten Bild prüfen.

## 7. Sonderfälle

- **Nebel:** gestrichelter Rahmen, es zählt die Untergrenze des sichtbaren Bereichs, nie der wahre Wert. Nebel-Kästchen sind nie gefüllt.
- **Scouting-Spannen** (Chris 22.12., Stempel `scoutSpannen`, nur neue Spiele): Bei Fremden stehen keine Noten F bis S+ mehr, sondern „?“ und dann die Spanne. Die Farbe folgt der **Mitte** der Spanne (30–60 wie eine 45), nicht der Untergrenze. Der Rahmen bleibt gestrichelt.
- **Kein Wert**, weniger als 5 Vergleichswerte oder keine Spreizung: keine Farbe, keine Erfindung.
- **Hover:** Jedes Kästchen erklärt sich (Wert, Stufe, Platz im Vergleichsfeld, Skala), mit `components/foundation/broadcast/HoverKarte.tsx`.

## 8. Die eine Stelle

Alle Seiten fragen `lib/foundation/stufen-farbe.ts`. Dort steht heute schon die Regel 10 / 20 / 40 / 20 / 10 und die feste Attribut-Skala. Dazu kam mit Schritt 1 (19.12., gebaut):

- **Eine Funktion** `stufeFuer({ wert, skala, feld, wenigerIstBesser })` mit `skala: "absolut" | "liga" | "fest"`. Sie liefert Stufe 1 bis 7, Farbe und Kästchen-Art. Die Kästchen-Art (A, B, C) steht nur dort.
- **Ein Baustein** `WertKaestchen` (Zahl, Nebel, Hover) und ein Baustein `WertBalken`. Keine Seite baut ein Kästchen selbst.
- **Ein Baustein für Veränderungen:** `Delta` in `components/foundation/broadcast/Delta.tsx` (kennt schon `umgekehrt`); `NlDeltaChip` und die handgeschriebenen Klassenpaare entfallen.
- **Tokens** nur in `app/globals.css`: `--stufe-*`, `--bereich-*`, neu `--richtung-gut` und `--richtung-schlecht`.
- **Wächter:** ein Test verbietet eigene Hex-Werte für Stufenfarben und eigene Ton-Funktionen außerhalb dieser Stelle (Muster `tests/bereichsfarben-eine-palette.test.ts`).

## 9. Wo es heute abweicht (Code-Suche 19.12.)

Zeilennummern sind der Stand vom 19.12. und können sich verschieben.

| Nr. | Stelle | Heute | Verstoß |
|---|---|---|---|
| 1 | Draft „Meine besten 6“: `app/foundation/draft-modern/DraftErgebnis.tsx:394`, `draft-ergebnis.css:81` | ab 65 grün, unter 45 grau, dazwischen blau (#7fb0ff) | **Blau ist die Mitte, Grün das Beste** (Chris' Meldung 19.12. „Farblogik umgekehrt“) |
| 2 | Draft „Meine Ränge“: `DraftLiga.tsx:98`, `DraftErgebnis.tsx:381`, `draft-modern.css:342` | Rang bis 5 grün, unteres Drittel rot, sonst blau; Balkenlänge ist der Rang | Blau als Mitte, feste Rang-Grenze, kein Gelb und Orange |
| 3 | Draft „Teams der Liga“: `DraftLiga.tsx:140` | Zahlen ohne Wertung | fehlt (Chris, 19.12.) |
| 4 | Ränge: `app/foundation/ranks-v2/RanksModern.tsx:72` und `:80` | Rang 1 gold, obere 25 % grün, untere 25 % rot | eigene Viertel, Gold als Wertung |
| 5 | Altes Team-Profil: `app/foundation/team-profile/TeamProfileNewLook.tsx:201` (`getDepthRatingTone`) | fest 80 / 60 / 40, ohne Gelb | eigene Grenzen |
| 6 | `components/foundation/new-look/nl-tones.ts:44` | `elite` = #5b9bff, gleiches Blau wie `men` | eigener Blauton, Stufe und Kennfarbe gleich |
| 7 | rund 10 CSS-Dateien (unter anderem transfermarkt-modern, home-modern, spieltagswertung-modern, kapitaen, arena-hud-erlebnis, sponsoren-sterne) | legen `--gut` und `--warn` selbst fest; `--warn` ist dort Rot, `--nl-warn` ist Orange | eigene Farbwerte, gleicher Name mit zwei Bedeutungen |
| 8 | Plus und Minus | zwei Bausteine (`Delta` mit `umgekehrt`, `NlDeltaChip` mit `invert`), mehr als sechs Klassenpaare; Gehaltsänderung an vier Stellen von Hand gedreht | keine eine Stelle |
| 9 | Bestenliste, alte Seite (`getAllTimeAreaTone`) | erledigt: Seite am 23.12. durch die neue Bestenliste ersetzt | – |
| 10 | Training: `TrainingCompactNewLook.tsx:345` (`getPotentialTone`), `training-view-shared.tsx:64` (`getDevelopmentTone`, zwei Kopien) | eigene Grenzen | eigene Skala |
| 11 | Markt und Sponsoren: `getNeedMatchTone` (72 / 48 / 26), `schnaeppchenKlasse`, `getSponsorCoverageTone` (100 / 85 %) | eigene Grenzen | eigene Skala (dürfen als „Fest“ bleiben, aber über die eine Stelle) |
| 12 | Bereichsfarben und Disziplin-Zuordnung | Hex-Werte zusätzlich in `lib/market/disziplin-reihenfolge.ts:21`, `RanksModern.tsx:63`; Zuordnung Disziplin zu Bereich viermal im Code | mehrere Quellen |
| 13 | Blau | drei Töne: #4da3ff (Token), #5b9bff (`--nl-elite`), #7fb0ff (Draft) | ein Ton |

Schon regelgerecht: `lib/foundation/quartile-tone.ts`, `lib/foundation/ranks-modern.ts` (`teamStufenKlasse`, `spielerStufenKlasse`), `ligaFarbe` in `lib/foundation/team-seite-modell.ts`, Spielerliste, Markt und Scouting über `stufen-farbe.ts`.

## 10. Bau (kleine PRs, nur Anzeige, kein Stempel)

1. **Kern (gebaut 19.12.):** Halbstufen, `stufeFuer` mit den drei Skalen (`absolut`, `liga`, `fest`; Hilfen `stufe7GrenzenAusFeld`, `ligaFeldAusKadern`), `WertKaestchen`, `WertBalken`, `SkalaSchild` (`components/foundation/broadcast/WertKaestchen.tsx`), neue Farbtöne und `--richtung-*` in `globals.css`, Wächter `tests/farbkonzept-eine-stelle.test.ts`. Noch keine Seite umgestellt; die alten 5er-Funktionen bleiben bis zum letzten Seiten-PR. Offen: `Delta` und `HoverKarte` (Hover ist bis dahin `title`). Aufnahme der Bausteine: `scripts/aufnahme-farbkonzept-kern.tsx`.
2. Draft (Nr. 1 bis 3), weil Chris das gemeldet hat.
3. Team-Seite, Depth Chart, Aufstellung mit Schild „Liga“. **Team-Seite gebaut 19.12.** (Kader mit Karten und Liste, Kopfkachel-Hover, Verträge, Überblick fremder Teams): OVR, Kernwerte und Marktwert im `WertKaestchen` (Skala Liga, Feld `ligaFeldJeKader` in `lib/foundation/team-seite-modell.ts`: beste sechs je Kader der Liga des gezeigten Teams), Disziplin-Rang im Überblick gegen die Plätze 1 bis Ligagröße (weniger ist besser), Schild „Liga 1“ an jeder Tafel, Hover über `HoverKarte`, `Delta` liest `--richtung-gut`/`--richtung-schlecht`. **Depth Chart gebaut 19.12.** (Schritt 3): Zellen im `WertKaestchen` (Skala Liga, Feld `DepthReihe.feld` = `ligaFelder`, beste sechs je Kader der Liga), bei Nebel mit vorgerechneten Grenzen statt Feld (Hover nennt keinen Platz), Schild an jeder Achsen-Tafel; `ligaFarbe`, `eignungsFarbe` und `LIGA_FARB_GRENZEN` entfernt. Die Einsatzliste (Aufstellung) zeigt keine Stufenfarben auf Zahlen und bleibt unverändert; PP und Einsätze der „Tragenden Spieler“ folgen dem alten Pool (Schritt 6). Offen auf der Team-Seite: PP und MVS der Karten (bleiben neutral), Gehälter (kein „gut/schlecht“ für einen Spieler), Vertrauen des Vorstands (feste Grenzen fehlen).
4. Spielerprofil, Spielerkarte, Spielerliste mit Umschalter. **Spielerprofil gebaut 19.12.** (Überblick und Kurzprofil): Disziplinwerte und OVR im `WertKaestchen` (Skala Liga, Feld `modell.liga` aus `baueLigaFelder` in `lib/foundation/spielerprofil-modell.ts`, beste sechs je Kader der Liga des Spielers, bei Vertragslosen der Liga des Betrachters), Schild „Liga 1“ an „Hier ist er stark“ und „Absolut“ an den Attributen, Attribute im Kästchen mit `WertBalken` auf der festen Skala 0 bis 100 (Notenbuchstaben neben der Zahl entfallen), Platz im Kader und bei dir „weniger ist besser“ gegen die Plätze 1 bis N, Liga- und Alle-Platz tragen die Stufe des Disziplinwerts daneben (sonst wäre 72 grün und „Liga #16“ blau), Nebel gestrichelt mit Untergrenze und ohne Platz im Hover (`app/foundation/spielerprofil/stufen-anzeige.tsx`). Offen: Umschalter Absolut | Liga (heute fest Liga), Reiter Disziplinen im ganzen Profil (`TabDisziplinen.tsx`, noch alte `stufenFarbe`), Entwicklung, Spielerkarte, Spielerliste.
5. Markt, Scouting, Training. **Markt und Scouting gebaut 20.12.** (Kennfarben und Gold raus aus Balken und Zahlen, Regler, Laufzeit, Historie, Vorgemerkt neutral): Scouting-Fähigkeiten und Disziplinkacheln im `WertBalken`/`WertKaestchen` (Skala Liga, sieben Stufen; Grenzen aus den Spielern der eigenen Liga über `scoutStufenGrenzen`, `lib/scouting/scout-stufen-grenzen.ts`, Nebel gestrichelt nach Untergrenze), Schild „Liga“. Offen: die Marktliste selbst (POW bis SOC, Disziplinzellen) steht noch auf den alten fünf Stufen (`stufenKlasseFuer`), ebenso Vergleichsdialog. **Training gebaut 20.12.** (Reiter Kader, Spieler, Plan, dazu die Gebäude-Funde): Belastung im `WertKaestchen` auf der Skala Fest (`BELASTUNG_GRENZEN_7`, weniger ist besser, Schild „Fest“), Attribute im Kästchen (Fest 0 bis 100, Schild „Absolut“), Eignung je Disziplin im Kästchen (Skala Liga über `scoutStufenGrenzen`, Schild „Eigene Liga“), Attribut-Balken im Plan als `WertBalken`; die Heatmap-Zellen sind neutral abgestuft (Bereichsfarbe nur am Bandkopf, Gold = gewählt, Weiß = beste Zelle), Intensität, Wegetiketten und Bremsmarken neutral. Die eigene Stufenlogik `lib/training/eignung-kaestchen.ts` ist entfernt. Offen: Vorlieben-Rosa und -Violett (Kennfarbe der Vorliebe), die klassische Seite `?training=klassisch` (`getPotentialTone`, `getDevelopmentTone`).
6. Ränge, Bestenliste, altes Team-Profil.
   **Home, Office und Finanzen gebaut 20.12.** (nur Anzeige): Seiten-Tokens `--gut`/`--warn` und `--bc-gut`/`--bc-warn` zeigen auf `--richtung-gut`/`--richtung-schlecht`, `--acht` auf `--stufe-orange` (kein altes Rot #ff6058 mehr). Home: Kaderstärke-Rang der 20 Disziplinen im `WertKaestchen` (Skala Liga, Plätze 1 bis Ligagröße, weniger ist besser, Rand links nur bei Stärke und Schwäche, Schild mit dem Liganamen), die festen Rang-Grenzen 1–3 / 4–6 / 7–10 und ihre Legende entfallen. Office: Vertrauens-Bogen in den fünf Stufenfarben (Skala Fest, Blau ist das Beste, Schild „Fest“), „In der Liga“ als Platz im Kästchen. Finanzen: Kasse in der Liga-Tabelle im Kästchen (Skala Liga, fremde Spannen gestrichelt nach Untergrenze), Apron-Abstand ohne Farbe (ein Abstand ist keine Veränderung). Offen: Kader-Kacheln auf Home (Gesamtwert), Tabelle und Form bleiben Ergebnis-/Zonenfarben, Formkarten-Kennfarben im Office (`--k-*`) bewusst unverändert.
7. Plus und Minus auf den einen Baustein; `--gut` und `--warn` in den CSS-Dateien auf Tokens.

Je PR: Aufnahme am aktuellen Spielstand bei 1920×1080 und 2560×1440, vorher und nachher.

## Vertragsende und Gehaltsunterschied (Chris, 25.12.)

**Chris, 25.12. (wörtlich):** „auslaufend bitte rot, nächste season gelb“ und „Verlängern mit +3,8 ist negativ fürs team daher rot nicht grün“.

- **Vertragsende:** endet mit der laufenden Saison `--richtung-schlecht` (rot), mit der nächsten `--stufe-gelb`, länger ohne eigene Farbe. Nach der Saisonende-Alterung zählt die kommende Saison als laufende. Schon verlängert zählt das neue Ende. Die Farbe kommt nur aus `app/foundation/shared/VertragsEnde.tsx` (`vertragsEndeFarbe`, Rechnung `vertragsEndeNaehe` in `lib/contracts/vertragsende.ts`); Vergangenes (Transfer-Chronik) bekommt `neutral`.
- **Gehaltsunterschied:** mehr Gehalt ist rot, Ersparnis grün (Abschnitt 4), auch wenn ein Plus davorsteht.
