# Scouting: Restspanne und Kennenlernen im Duell (Chris, 21.12.)

Wörtlich: „Scouting kann das Potential niemals vollständig aufdecken, ein bisschen Bereich bleibt wie beim FM meist immer übrig. Und man sollte immer automatisch ein bisschen die Teams scouten, gegen die man im Match aufläuft, also die aktiven Spieler lernt man automatisch etwas kennen.“

## 1. Restspanne beim Potenzial (reine Anzeige, kein Stempel)

- **Zahl: 7 Punkte breit (±3)**, `SCOUT_POTENZIAL_REST` in `lib/scouting/scout-potenzial.ts`. Dieselbe Breite hat die Spanne des Profils bei vollem Scouting (`getScoutingUncertainty(5) = 3`).
- Die Breite folgt weiter dem Wissen (30 Punkte bei 0 bis 25 %, 20 bei 50 %, 10 bei 75 %), fällt aber nie unter 7 (`potenzialBreite(wissen, rest)`); statt „genau ab 95 %“ gilt „7 Punkte ab etwa 82 %“. Der wahre Wert liegt immer drin, nie fest in der Mitte.
- Gilt für **Fremde** auf der Aufträge-Seite und im Scouting-Hub (`scoutPotenzialFuer`, `scoutCaPoZahlen`). Auch der **eigene Kader** behält die Restspanne (PM-Entscheid 21.12.): Aufträge-Seite wie volles Wissen (7 breit), Profil auch bei Scouting-Büro 5 mit ±3 (vorher exakt; `maskPotentialForVisibility`). Nur der Schalter „Nebel aus“ (und die Debug-Sicht) zeigt genau. Achsen-Sterne und Attribut-Decken des eigenen Kaders ab Büro 5 bleiben unverändert (offen, siehe unten).
- **Marktwert-Spanne:** hatte schon einen Rest (Stufe 5 = ±4 %, `spannenHalbbreite`); unverändert. Eigene Spieler und die Verhandlung zeigen weiter genau.
- **Profil-Mitte (PM-Entscheid 21.12.):** Die Spanne des Profils (`getScoutingUncertainty`, Stufe 0..5 = ±16/10/8/6/4/3) ist gleich breit geblieben, der wahre Wert liegt aber je Spieler und Saison an einer festen Stelle darin (15 bis 85 % der Breite, nie genau mittig; `buildScoutPotentialFromScore`, Saat `versatzSaat`). Folge: `scoutRating`, Stufe/Band und Sterne aus der Mitte sind nur noch eine Schätzung; Training, Marktwert-Aufschlag und Wertung lesen weiter den wahren Wert. Reine Anzeige, daher kein Stempel.
- Offen für Chris: Achsen-Sterne und Attribut-Decken des eigenen Kaders ab Scouting-Büro 5 sind weiter exakt (bleiben als Büro-5-Vorteil stehen).

## 2. Kennenlernen im Duell (Stempel `scoutDuell`)

- **Wer an einem Spieltag gegen ein Team antritt, lernt dessen eingesetzte Spieler kennen** (mindestens eine Disziplin gewertet, keine Bank). Beide Seiten der Paarung, Menschen- und KI-Teams gleich.
- **Zahl: +25 Sicherheit je Duell** (eine Wissensstufe, wie ein Kurzbericht), höchstens 50 (`SCOUT_DUELL_GEWINN`, `SCOUT_DUELL_MAX`, `SCOUT_DUELL_JE_TEAM_MAX` = 100 Einträge je Team in `lib/scouting/scout-auftrag-tabelle.ts`). Verblasst wie jede Sichtung (eine Stufe je 16 Spieltage), danach fällt der Eintrag weg.
- **Es stapelt nicht mit Aufträgen:** das Größere aus Auftrags-Wissen, Wunschliste und Duell zählt (`getPlayerScoutCertainty`, `scoutFundWissensStufe`, KI-Sicht `baueKiSichtKontext`). Die Wissensstufe ist Büro + Sicherheit / 25, das Duell hebt sie also um eine Stufe an: engere Marktwert-Spanne, engere Potenzial-Spanne, mehr Werte im Profil.
- Zustand: `seasonState.scoutDuellByTeamId` (`teamId` → `playerId` → `[Sicherheit, Saison, Spieltag]`), Logik `lib/scouting/scout-duell-wissen.ts`, aufgerufen nach jedem Spieltag in `matchday-progress-service.ts` (idempotent je Spieltag, Störung hält den Abschluss nie auf). Fremde-Teams-Schutz kennt das Feld.
- **Stempel** `seasonState.scoutDuell` (`lib/resolve/scout-duell.ts`, Abfrage `scoutDuellAktivFuer`), neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten gewerteten Spieltag, Rückweg `OLY_SCOUT_DUELL=alt`. Keine Messläufe; ändert keine Wertung, nur was Teams wissen (Anzeige und KI-Transfers).
- Geprüft: `tests/scout-duell-wissen.test.ts`, `tests/scout-duell-stempel.test.ts`, `tests/scout-tempo-potenzial.test.ts`, `tests/scout-ca-po-zahlen.test.ts`.

## 3. Scouting-Spannen aus Attribut-Wissen (Stempel `scoutSpannen`, Chris 22.12.)

- **Fremde Spieler:** Eignung je Disziplin, Stärke, Potenzial, POW bis SOC und Attribute stehen als Spanne („?“, solange ein Attribut unbekannt ist). Keine Noten F bis S+. Farbe nach der Mitte der Spanne. Eigene Spieler bleiben exakt.
- **Breiten ohne Wissen:** Stärke und Eignung 20 (Rest 0: bei vollem Wissen genau, Koordinator 22.12.), Potenzial 30 (Rest 7), Attribut 20, später 8. Die Disziplin wird enger, je mehr Gewicht ihrer Attribute bekannt ist.
- **POW bis SOC haben zwei Lesarten** (Schnitt der Disziplinen: Disziplin-Reiter, Markt; Schnitt der drei Attribute: Attribute-Kasten im Profil, Chris 20./21.12.). Jede Spanne liegt um die Zahl, die derselbe Kasten bei vollem Wissen zeigt (`achsen` bzw. `attributAchsen`).
- **Lage:** Der wahre Wert liegt überall in der Spanne gleich oft, engere Spannen liegen in den weiteren. Ragt eine Spanne über die Skala (0, 100, Potenzial 120), wird sie verschoben, nicht gekürzt. Werte darüber bleiben unverschoben.
- **Büro-Stufe zählt nicht** als Attribut-Wissen. Die eine Stelle für „wie viel weiß ein Team“ ist `scoutWissenProzentFuer` (`lib/scouting/scout-sicht.ts`), Rechnung in `lib/scouting/scout-spanne.ts`.
- **Alle Ansichten lesen dieselbe Spanne** (23.12.): Profil, Markt, Ränge, „Spieler“, beide Team-Ansichten, Gegner-Aufstellung und Arena über `scoutSichtFuer` (Brücke `lib/scouting/scout-fremd.ts`, keine zweite Rechnung). Sortiert und gefiltert wird nach der Mitte der Spanne. Wächter `tests/scout-spannen-alle-seiten.test.ts`.
- Nur neue Spiele, Rückweg `OLY_SCOUT_SPANNEN=alt`. Reine Anzeige.

### Lage je Spiel neu (Stempel `spannenSaat`, Chris 23.12.)

„Wenn ich einmal ein Spiel starte und bei denselben Personen steht immer 40 bis 60 … irgendwann weiß ich ja, was die haben. … es muss schon eine gewisse Variation drin bleiben, damit man auch diese Hit-or-Miss-Sachen hat.“

- Beim Anlegen bekommt das Spiel eine eigene Saat (aus seiner saveId, die je neuem Spiel Zufall enthält). Sie geht in jeden Lage-Schlüssel ein (`mitSpannenSaat`): Eignung, Stärke, Potenzial, Achsen, Attribute, Aufdeck-Reihenfolge, Marktwert-Spanne, Schätzung der KI, Irrtum der Scout-Note.
- Innerhalb eines Spiels fest. Breiten und Gleichverteilung bleiben. Neue Lage-Schlüssel immer durch `mitSpannenSaat` führen.
- Nur neue Spiele, Rückweg `OLY_SPANNEN_SAAT=alt`.

### Gehalt im Startdraft als Spanne (Stempel `draftGehaltSpanne`, Chris 23.12.)

„Hatten wir nicht gesagt, auch beim Draft, dass zumindest Gehalt und Marktwert ein bisschen verschleiert sind? Jetzt vielleicht nicht so krass wie im normalen Spiel, aber da haben wir es ja auch verschleiert.“

- Solange der Startdraft offen ist, zeigen freie Spieler ihr Gehalt als Spanne: `lib/draft/draft-gehalt-anzeige.ts`, Breite 2/3 der üblichen (`DRAFT_GEHALT_SPANNE_ANTEIL`), eigene Lage (aus der Ablöse-Spanne nicht zurückrechenbar). Nach dem Pick steht der eigene Spieler genau da.
- Sperren („Gehalt zu hoch“, „nur leistbare“) rechnen mit der echten Zahl (`DraftZeile.gehaltEcht`). Sortieren und Filtern nehmen den unteren Rand. Markt-Feed und Draft-Sicht liefern keine genaue Zahl.
- Die KI wählt nach ihrer Marktwert-Schätzung; der vor dem Kauf erfragte Preis (`kaufPreis`) begrenzt nur Kasse und Topf und wird gebucht.
- Nur neue Spiele, Rückweg `OLY_DRAFT_GEHALT_SPANNE=alt`.

**Nach dem Pick (23.12.):** „Alle Picks“ zeigt das Gehalt fremder Kader weiter als dieselbe Spanne (`draftGehaltSpanneNachPick`), sonst wäre der Nebel dort umgangen. Der eigene Kader steht genau da.
