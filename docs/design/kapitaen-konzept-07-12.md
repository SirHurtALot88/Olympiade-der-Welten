# Kapitän neu gedacht: ein Profil aus Wirkungen (Konzept, 07.12.)

Anlass (Chris, 07.12., wörtlich): „ich finde beim kapitän sollte je nach stats oder traits des captains andere faktoren mehr oder
weniger positiv sein die sich dann aufsummieren. Das konzept bitte auch noch mal mit fable neu denken da kann man mehr draus machen“.

Mockup: `public/mockups/kapitaen-07-12.html` (`?ansicht=wahl|kachel|moment`, `&still=1`, `&wahl=<Name>`, `&kader=alle`, `&sort=<faktor>`).
Aufnahmen: `docs/design/kapitaen-07-12/`. Nichts davon ist gebaut; alle Zahlen der Wirkung sind Vorschlag bis zu Chris' „bau das“.

## 1. Befund: was der Saison-Kapitän heute rechnet

Es gibt zwei Dinge, die „Kapitän“ heißen. Dieses Konzept betrifft nur das erste.

| | Saison-Kapitän (Binde) | Captain der Einsatzliste (C) |
|---|---|---|
| Gilt für | ein Team, eine Saison | einen Spieler in einer Disziplin |
| Speicher | `gameState.teamCaptains[]` | Aufstellungseintrag `isCaptain` |
| Code | `lib/morale/team-captain-service.ts` | `lib/resolve/kapitaen-regel.ts`, Stempel `seasonState.kapitaenRegel` |
| Wirkung | siehe unten | Zuschlag Faktor × Eignung im Formkanal (≈ Beitrag × 1,5) |

**Führungswert** = 0,32 × Charisma + 0,20 × Wille + 0,18 × Entschlossenheit + 0,16 × Übersicht + 0,08 × MVS + Trait-Bonus
(+4 je Eloquent, Motivated, Ambitious, Disciplined, Resourceful, Loyal; +1,5 je Renegade, Scandalous).
**Rolle** (`style`): Antreiber, wenn Eloquent oder Charisma ≥ 70; sonst Zuchtmeister, wenn Renegade, Scandalous oder Torment ≥ 65; sonst
Taktiker, wenn Übersicht oder Intelligenz ≥ 70; sonst Wildcard bei Gambler; sonst Anführer. **Die Rolle ist nur ein Etikett, sie ändert keine Zahl.**

| Wirkung laut Dialog | Formel | Wo sie wirklich ankommt |
|---|---|---|
| Moral-Puffer | Führung ÷ 18, zwischen 1 und 6 | `player-morale-service.ts`: nur wenn die Summe der **Forderungen** eines Spielers negativ ist, wird sie um den Puffer kleiner. Kein Puffer bei Niederlagen, Bank, Müdigkeit. |
| Rivalitäts-Druck | Führung ÷ 3,5, zwischen 4 und 24 % | nur im Legacy-Rechenweg, nur bei Einsatzstufe „Push“, dort höchstens 1,5 Punkte Abzug. In Battle-Spielständen ersetzt das Arena-Ergebnis das Legacy-Ergebnis in allen zwanzig Disziplinen; in `lib/foundation/battle-arena/` kommt der Wert nicht vor. **Praktisch wirkungslos.** |
| Vorstands-Druck | Führung ÷ 40, höchstens 2,0 | `team-season-objectives-service.ts`: senkt den gefühlten Druck (Skala 1 bis 10). Wirkt. |
| Team-Power | Führung ÷ 9 (höchstens 8), davon ein Viertel | Team-Powers sind seit 23.08. abgeschaltet (`TEAM_POWERS_ENABLED = false`). **Tot.** Die Chips blenden den Wert schon aus, der Erklärsatz im Dialog verspricht ihn noch. |
| (nicht gezeigt) `conflictSoftenChancePct` | Führung ÷ 2,5 | wird gespeichert, von keiner Spiellogik gelesen. **Tot.** |

Dazu, ohne Bezug zum Führungswert: +6 Moral für den Binde-Träger; −12 bis −15 Moral in der Folgesaison für einen abgesetzten Kapitän mit
Ego-Trait; Forderung „captaincy“; Sponsorziel `captain_era`; ein Erfolg; Postfach-Hinweis, wenn keiner ernannt ist.

Weitere Funde:
- **Alle Zahlen hängen linear an einer einzigen Zahl.** Zwei Kapitäne mit gleichem Führungswert sind identisch; Traits zählen nur als
  Zuschlag auf diese Zahl, negative Traits kosten nie etwas.
- **Die Formel steht dreimal im Code** (`team-captain-service.ts`, `player-demands-service.ts` `selectTeamCaptain`,
  `ai-player-demand-fulfillment-service.ts`).
- **Ohne ernannten Kapitän rechnet `selectTeamCaptain` still mit dem rechnerisch Besten.** Für den Moral-Puffer ist die Wahl damit egal,
  solange man ohnehin den Besten nähme.
- **Wertung:** Der Saison-Kapitän berührt die arena-gebuchte Wertung heute nicht. Einziger Umweg ist die Moral (höchstens ±2/3 % Eignung).
- **Datenfehler im Spielstand:** Devlish trägt den Trait „Maniupulative“ (Tippfehler). Das Mockup liest ihn als Manipulative.

Angezeigt wird der Kapitän im Dialog (`TeamModern.tsx`), in der Profil-Kachel (`TeamProfil.tsx`, Zeile „Moral-Puffer, Rivalitäts-Druck“),
im Manager-Office und im Team-Drawer.

## 2. Neues Modell: acht Wirkungen, jede eine Summe

Jede Wirkung ist eine **Stufe von −2 bis +5**. Die Stufe ist eine reine Summe aus vier Quellen:

```
Stufe = (Attribut-Mix − 40) ÷ 12  +  Rollen-Bonus  +  Summe der Trait-Boni und -Mali  +  Teampassung      begrenzt auf −2 … +5
Wirkung = Stufe × fester Wert je Stufe
```

Attribut-Mix 40 ergibt Stufe 0, 100 ergibt +5, 16 ergibt −2. Ein schwacher Kapitän ist damit nicht nur wirkungslos, er kostet.

| Wirkung | Attribut-Mix | Traits (+1, kleiner +0,5 / −1, kleiner −0,5) | je Stufe | Spanne | wirkt auf |
|---|---|---|---|---|---|
| **Rückhalt** | Charisma 50, Spirit 30, Wille 20 | Caring, Loyal, Altruistic, Fair (½) / ColdBlooded, Egomaniac, Cruel, Diva (½) | 1 Moralpunkt weniger Verlust je Ereignis | +2 … −5 | Moral |
| **Aufrichten** | Entschlossenheit 40, Wille 40, Spirit 20 | Motivated, FiredUp, Fearless (½), Ambitious (½) / FaintHearted, Timid, Lazy (½) | 0,5 Moral für alle nach verlorenem Spieltag | −1 … +2,5 | Moral |
| **Kabinenfrieden** | Charisma 40, Übersicht 35, Intelligenz 25 | Eloquent, Fair, Relaxed (½), Cool (½), Caring (½) / Manipulative, Devious, Vindictive, Diva, Feisty (½), Paranoid (½) | 6 % weniger Ärger aus Forderungen und Bank | +12 % … −30 % | Moral |
| **Draht zum Vorstand** | Charisma 40, Intelligenz 30, Entschlossenheit 30 | Loyal, Disciplined, Eloquent (½), Ambitious (½) / Scandalous, Renegade, Mercenary, Cheater | 0,4 Vorstands-Druck | +0,8 … −2,0 | Vorstand |
| **Strahlkraft** | Charisma 70, Spirit 30 | Sexy, FanFavorite, Eloquent (½) / Scandalous, Cheater, Cruel (½), Timid (½) | 1 Prozentpunkt Team-Anteil am Werbegeld | −2 … +5 | Marketing |
| **Spielplan** | Intelligenz 50, Übersicht 50 | Resourceful, Flexible (½), Diligent (½) / Lazy (½), Obsessive (½), Gambler (½) | 0,4 Form auf die Kapitäns-Karte | −0,8 … +2,0 | **Wertung (Form)** |
| **Nervenstärke** | Wille 50, Spirit 25, Übersicht 25 | Fearless, Cool, ColdBlooded, Relaxed (½) / FaintHearted, Timid, Paranoid (½), Feisty (½) | 0,3 Form im Rivalen-Duell | −0,6 … +1,5 | **Wertung (Form)** |
| **Härte** | Entschlossenheit 40, Ausdauer 30, Torment 30 | Disciplined, Diligent, Healthy (½) / Lazy, Gambler (½), FaintHearted (½) | 1,5 % weniger Erschöpfungs-Aufbau | +3 % … −7,5 % | Belastung |

**Rollen-Bonus** (die Rolle wird wie heute bestimmt, bekommt aber endlich Wirkung):

| Rolle | Bonus |
|---|---|
| Anführer | Rückhalt +1, Draht zum Vorstand +1 |
| Antreiber | Aufrichten +1, Strahlkraft +1 |
| Taktiker | Spielplan +1, Nervenstärke +1 |
| Zuchtmeister | Härte +2, Rückhalt −1 (Härte kostet Wärme) |
| Wildcard | Nervenstärke +1, Kabinenfrieden −1 |

**Teampassung:** Klassenfarbe des Kapitäns gleich Hauptfarbe des Teams: Rückhalt +0,5 und Strahlkraft +0,5.

Was die einzelnen Wirkungen genau tun:
- **Rückhalt** ersetzt den heutigen Moral-Puffer und gilt für jedes negative Moral-Ereignis eines Mitspielers (Forderung, Bank, Niederlage), nicht nur für Forderungen.
- **Aufrichten** greift einmal nach einem verlorenen Spieltag, für den ganzen Kader.
- **Kabinenfrieden** belebt die tote Konflikt-Zahl: der Moral-Abzug aus verfehlten Forderungen und Bankfrust schrumpft prozentual.
- **Draht zum Vorstand** ist der heutige Kanal (`perceivedPressure`), Höchstwert bleibt 2,0. Neu: ein Skandal-Kapitän macht den Vorstand nervöser. Keine Geldstrafe, keine Sperre.
- **Strahlkraft** ist ein neuer Posten „Kapitän“ im Team-Anteil der Marketing-Rechnung (`marketing-modell.ts`), innerhalb der Grenzen 15 bis 70 %. Kein Ersatz für das Aushängeschild.
- **Spielplan:** die erste gelegte Pluskarte des Spieltags ist die **Kapitäns-Karte**; ihre Farbträger bekommen den Zuschlag.
- **Nervenstärke** ersetzt den toten Rivalitäts-Druck: im Duell gegen einen Rivalen (Beziehungstabelle `lib/rivalries/team-rivalries.ts`) bekommen alle Aufgestellten den Zuschlag.
- **Härte** senkt den Aufbau von Erschöpfung im Kader (`lib/fatigue/`), nicht die Verletzungs-Regel selbst.

**Deckel, damit nichts explodiert:**
1. Jede Wirkung einzeln: −2 … +5.
2. **Form-Deckel:** Spielplan und Nervenstärke zusammen höchstens **+3,0 Form je Spieler und Disziplin** (untere Grenze −1,4).
3. **Kapitän auf dem Platz:** Spielplan und Nervenstärke wirken voll nur in Disziplinen, in denen der Kapitän selbst aufgestellt ist, sonst halb.
4. **Gesamtdeckel:** Summe aller positiven Stufen höchstens 24; darüber werden die positiven Stufen anteilig gekürzt. Im heutigen Kader erreicht ihn niemand (Höchstwert 19,9).

Es wird nur addiert, nie multipliziert.

### Was es „mehr“ gibt (Auswahl, bewusst klein gehalten)

- **Kapitäns-Moment im Spieltag.** Kein neuer Würfel. Der Moment ist die Bühne für eine Wirkung, die ohnehin gebucht wird: Bauchbinde vor der
  Disziplin (Nervenstärke im Rivalen-Duell, Kapitäns-Karte), Zeile in der Bilanz nach dem Spieltag (Aufrichten). Höchstens einer je Disziplin.
  Negative Stufe: derselbe Moment in Rot.
- **Vize-Kapitän.** Zweite Wahl. Er gibt die Hälfte seiner besten Wirkung dazu (innerhalb der Deckel) und trägt die Binde mit eigenem
  Profil, solange der Kapitän verletzt ist oder das Team verlassen hat. Das belohnt Paare, die sich ergänzen (Taktiker plus Rückhalt).
- **Wechsel mit Preis.** Zur Saisonpause frei. Mitten in der Saison einmal: ganzer Kader −3 Moral, der Neue wirkt am ersten Spieltag halb,
  der Abgesetzte verliert −5 Moral (mit Ego-Trait wie heute −12 bis −15). Kostet nie Geld.
- **Postfach und Kachel.** Jede gebuchte Wirkung steht als Ursache in der Moral des Spielers, in der Spieltags-Bilanz und im Saisonverlauf der Kachel.
- **Teampassung** (siehe oben) als Bezug zu den Teamfarben.

Bewusst nicht dabei: Zufalls-Ereignisse, eigene Kapitäns-Fähigkeiten mit Aufladung, Wirkung auf Transfers oder Gehälter, ein zweiter Zuschlag auf das C der Einsatzliste.

## 3. Rechenbeispiel (Abbild live-save 07.12. 18:00 UTC, Spielstand „CF1“, Death Peaches, Saison 1, Spieltag 1)

Death Peaches ist ein SOC-Team (Identität soc 9,65). Die acht Kandidaten des Screenshots stehen genau so im Abbild.

**Vision** (Mage, Taktiker; Ambitious, Motivated, Resourceful / Mercenary, ColdBlooded; Intelligenz 95, Übersicht 84, Wille 83, Charisma 45)

| Wirkung | Attribute | Rolle | Traits | Stufe | Wirkung |
|---|---:|---:|---|---:|---|
| Rückhalt | +1,4 | | ColdBlooded −1 | +0,5 | Moralverlust je Ereignis −0,5 |
| Aufrichten | +2,3 | | Motivated +1, Ambitious +0,5 | +3,8 | +1,9 Moral nach Niederlage |
| Kabinenfrieden | +2,6 | | | +2,6 | Ärger −16 % |
| Vorstand | +1,9 | | Ambitious +0,5, Mercenary −1 | +1,4 | Druck −0,6 |
| Strahlkraft | +0,8 | | | +0,8 | Team-Anteil +0,8 Punkte |
| Spielplan | +4,1 | +1 | Resourceful +1 | +5,0 (Deckel) | Kapitäns-Karte +2,0 Form |
| Nervenstärke | +3,1 | +1 | ColdBlooded +1 | +5,0 (Deckel) | +1,5 Form im Rivalen-Duell |
| Härte | −0,4 | | | −0,4 | Erschöpfung +0,6 % |
| **Summe** | | | | **+18,7** | Form zusammen +3,5, gedeckelt auf +3,0 |

**Seraphene** (Bard, Antreiber; Eloquent, Sexy / Manipulative; Charisma 85): Rückhalt +3,0 (Teamfarbe +0,5), Aufrichten +2,5, Kabinenfrieden
+2,2 (Eloquent +1, Manipulative −1), Vorstand +2,8, **Strahlkraft +5,0** (Attribute +3,0, Antreiber +1, Sexy +1, Eloquent +0,5, Teamfarbe
+0,5, Deckel), Spielplan +1,0, Nervenstärke +1,3, Härte +0,5. **Summe +18,3**, Form im besten Fall +0,8.

**Flimmera** (Tactician, Taktiker; Caring, Healthy, Loyal; Spirit 82, Übersicht 77): **Rückhalt +4,4** (Attribute +2,4, Caring +1, Loyal +1),
Aufrichten +1,2, Kabinenfrieden +3,0, Vorstand +2,7, Strahlkraft +2,7, Spielplan +3,5, Nervenstärke +3,1, Härte −0,7. **Summe +19,9**.

Lesart: Nach der alten Zahl liegt Vision klar vorn (66,3 / 62,5 / 56,7). Nach dem Profil sind die drei fast gleich stark, aber verschieden:
Vision gewinnt Duelle, Seraphene bringt Geld und Vorstandsruhe, Flimmera hält die Kabine zusammen. Am anderen Ende: Devlish (Zuchtmeister)
hat Härte +2,7, kostet aber Rückhalt −1,1; Bubblegrim kommt auf Summe −1,3 mit Rückhalt −2,0 und Nervenstärke −0,9.

## 4. Balance-Grenzen

| Wirkung | greift in die Wertung? | Größe im Vergleich | Was vor dem Scharfschalten nötig ist |
|---|---|---|---|
| Spielplan, Nervenstärke | **ja, als Form** im Aufstellungseintrag (Adapter), nicht im Motor | zusammen höchstens +3,0 Form je Spieler. Zum Vergleich: Formkarte 2 bis 8, Spitze 12; Ausrüstung Deckel 8; C der Einsatzliste 0,16 bis 0,35 × Eignung (bei Eignung 50 sind das 8 bis 17); Form ±2 %, Moral ±2/3 % | Stempel, gezeigt = gebucht (Einsatzliste, Vorstellungs-Tafel und Adapter lesen dieselbe Funktion), Vorlauf-Hash prüfen (Form ist enthalten), Fingerabdruck mit `--soll-pruefen` nachweisen (Erwartung: unverändert, weil der Motor nicht angefasst wird), Einfluss-Messung je Disziplin |
| Härte | indirekt, über Erschöpfung der Folgespieltage | höchstens −7,5 % Aufbau | gegen `lib/fatigue/erholungskorridor-simulation.ts` messen |
| Rückhalt, Aufrichten, Kabinenfrieden | nur über Moral | wenige Moralpunkte von 100, in der Arena unter 0,2 % Eignung | Tests der Moral-Ursachen |
| Draht zum Vorstand, Strahlkraft | nein | Druck höchstens −2,0 wie heute; Werbegeld höchstens +5 Punkte Team-Anteil | Marketing-Messung `scripts/miss-marketing-saison.ts` |

- **Abnahme (rho ≥ 0,75, Pp ≤ 25):** Die Abnahme misst gegen die reine Eignung ohne Form, Moral, Formkarten, Ausrüstung. Der Kapitän
  liegt im Formkanal und damit außerhalb dieser Messung, genau wie Formkarten und das C. Rezepte, Kanäle und Matrix bleiben unberührt.
- **Vorgeschlagene Einfluss-Messung** (neu, Muster `scripts/miss-kapitaen-arena.mjs`): je Disziplin 50 Spiele mit und ohne +3,0 Form auf
  die Aufgestellten. Zielwert: Siegquote verschiebt sich um höchstens 3 Prozentpunkte. Liegt eine Disziplin darüber, wird dort der Wert je
  Stufe halbiert (Tabelle je Disziplin wie bei `kapitaen-arena-faktoren.json`).
- **Kein Stapeln mit dem C:** Ist der Saison-Kapitän in einer Disziplin auch C, ändert sich am C-Zuschlag nichts; es gibt keinen dritten Bonus.
- **Verletzung:** Ein verletzter Kapitän steht nicht auf dem Platz. Seine Form-Wirkungen entfallen, der Vize übernimmt.

## 5. Mensch und KI, Mehrspieler, Delegation

- **Gleiche Regel für alle 32 Teams.** Die KI wählt mit derselben Funktion: höchste gewichtete Summe, Gewichte aus der Lage des Teams
  (hoher Vorstands-Druck: Draht zum Vorstand zählt doppelt; Rivalen im Spielplan: Nervenstärke; wenig Kasse: Strahlkraft).
- **Je Team getrennt**, aktives Team aus `activeManagerTeamId`, Schreibweg wie heute über `authorizeServerRoomWrite`. Nichts hängt an Chris oder `teams[0]`.
- **Delegierbar** über den Bereich der Kader- und Moralführung: voll selbst (Mensch wählt), Halbautomatik (Vorschlag ist vorgewählt, Mensch
  bestätigt), voll KI. Ist am ersten Spieltag keiner ernannt, wird der Vorschlag automatisch ernannt und im Postfach gemeldet. Ein Spieltag
  wartet nie. Das ersetzt die heutige stille Rechnung mit dem „rechnerisch Besten“.
- **Profil frisch je Spieltag** aus den aktuellen Attributen (Training zählt), der gebuchte Spieltag speichert das benutzte Profil.

## 6. Regel-Stempel

`seasonState.kapitaenRegel` ist schon vergeben (C in der Arena). Vorschlag für den neuen Stempel:

- `seasonState.kapitaensProfil = { seasonId, regel: "profil" | "alt" }`, Modul `lib/resolve/kapitaens-profil-regel.ts`, Abfrage nur
  `kapitaensProfilFuer(gameState)`. Anlegen mit `node scripts/neue-regel.mjs kapitaensProfil --env OLY_KAPITAENS_PROFIL`.
- Neues Spiel ab Saison 1. Laufender Spielstand (auch „CF1“, der in Saison 1 am ersten Spieltag steht) ab dem nächsten Saisonwechsel;
  gebuchte Spieltage behalten die alte Regel.
- Rückweg `OLY_KAPITAENS_PROFIL=alt` (neue Saisons bleiben alt), Notbremse `=alt-sofort`. Nur Server (compose und `deploy/hetzner/.env`), kein `NEXT_PUBLIC`.
- Aufräumen im selben Bau: die drei Kopien der Formel auf eine Funktion; `teamPowerModifierPct` und `conflictSoftenChancePct` nicht mehr
  anzeigen; Erklärsatz des Dialogs ersetzen; Trait-Schreibweise „Maniupulative“ über einen Alias auffangen.

## 7. Mockup: was es zeigt

| Ansicht | Inhalt | echt / erfunden |
|---|---|---|
| a · Kapitän wählen | sortierbare Vergleichstabelle (Rolle, Traits, acht Balken, Summe, alte Führung), Umschalter „Die 8 von heute / Ganzer Kader“, rechts Profil mit Stärken und Schwächen in Klartext, Herleitung je Wirkung, Form-Deckel, Knöpfe Kapitän / Vize / Abbrechen | Spieler, Attribute, Traits, alte Führung echt; Wirkungen gerechnet nach Abschnitt 2 |
| b · Kachel im Team | Kapitän mit Vize und aktueller Wirkung, Zähler der Saison, sortierbarer Verlauf je Spieltag, Postfach der Kabine, Preis eines Wechsels | Verlauf und Postfach erfunden (Spielstand steht am ersten Spieltag) |
| c · Kapitäns-Moment | Bauchbinde vor Speed-Schach im Rivalen-Duell, daneben die Buchung je Aufgestelltem mit Form-Deckel, Gegenbeispiel mit negativem Kapitän | Rivalität Death Peaches / Armageddon Aftermath echt (beide −2); Aufstellung und Karte erfunden; Hintergrund ist ein CSS-Platzhalter |

Aufnahmen (deviceScaleFactor 1, ohne Seitenscroll, automatisch auf überstehende und abgeschnittene Elemente geprüft), je in 1920×1080 und 2560×1440:
`wahl`, `wahl-seraphene`, `wahl-kader-devlish` (ganzer Kader, sortiert nach Härte), `kachel`, `moment`.

## 8. Offene Fragen an Chris, mit Empfehlung

1. **Darf der Saison-Kapitän in die Wertung?** Empfehlung: ja, klein, nur als Form (Spielplan, Nervenstärke, zusammen höchstens +3,0).
   Ohne das bleibt er ein reines Kabinen- und Vereinsthema. Wenn nein: die beiden Wirkungen entfallen, es bleiben sechs.
2. **Negative Stufen?** Empfehlung: ja, bis −2. Erst dadurch ist ein schlechter Kapitän eine echte Fehlentscheidung und negative Traits zählen.
3. **Vize-Kapitän jetzt oder später?** Empfehlung: gleich mitbauen, er löst zugleich „Kapitän verletzt oder verkauft“.
4. **Wechsel mitten in der Saison:** einmal, −3 Moral für den Kader, erster Spieltag halbe Wirkung. Empfehlung: so. Alternative: nur zur Saisonpause.
5. **Rolle:** heutige Herleitung behalten (Empfehlung, kleinster Eingriff) oder aus dem Profil ableiten (stärkste Wirkung bestimmt die Rolle)?
   Auffällig heute: vier Sprinter gelten wegen Scandalous oder Torment als Zuchtmeister.
6. **Alle Kaderspieler wählbar** statt nur der besten acht? Empfehlung: ja, mit Umschalter wie im Mockup, weil ein Spezialist bei niedriger Summe sinnvoll sein kann.
7. **Strahlkraft im Team-Anteil am Werbegeld** oder lieber auf die Beliebtheit des Teams? Empfehlung: Team-Anteil, weil er schon eine gezeigte Zerlegung hat.
8. **Kapitän auf dem Platz** (voll nur, wenn er selbst aufgestellt ist): Empfehlung ja, das gibt der Aufstellung eine zusätzliche Abwägung.
