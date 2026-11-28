# Team-Seite im neuen Stil: Bau (28.11.)

Vorlage: `public/mockups/team-seite-modern-28-11.html`, Erklärung `docs/design/team-seite-modern-28-11.md`. Chris: „bau das, alles mit
deinen Empfehlungen“. Gebaut ist die Seite **Team** (vorher „Teams“) als eigene Komponente mit eigenem CSS; der alte Neue Look hängt für
Kader und Depth Chart nicht mehr im Pfad.

## 1. Was gebaut ist

| Teil | Datei |
|---|---|
| Seite, Kopf, Reiter, Kader (Karten und Liste), Kapitänswahl | `app/foundation/team-modern/TeamModern.tsx` |
| Depth Chart (vier Achsen-Tafeln, Engstellen, tragende Spieler) | `app/foundation/team-modern/TeamDepthChart.tsx` |
| Stil (eine Einheit `--tsu`, Tokens des Broadcast-Fundaments) | `app/foundation/team-modern/team-modern.css` |
| Rechenstelle Depth Chart, Engstelle, Nebel | `lib/foundation/team-seite-modell.ts` |
| Raster, Verkaufen-/Verlängern-Knopf | `lib/foundation/team-seite-karten.ts` |
| Verdrahtung | `app/foundation/teams-v2/FoundationTeamsViewHost.tsx`, Reiter `depth` in `use-foundation-page-state.ts` |
| Tests | `tests/team-seite-modell.test.ts`, `tests/team-seite-struktur.test.ts` |
| Aufnahmen | `scripts/screenshot-team-seite-bau.ts` (`--paare` setzt Mockup | App zusammen) |

Reiter im Kopf der Seite: **Kader · Depth Chart · Verträge · Transfers · Profil**. Verträge und Transfers sind die vorhandenen Ansichten
(`FoundationTeamsDetailPanel`) unter demselben Kopf, Profil springt ins Team-Profil. Die Shell-Unterleiste der alten Teams-Seite ist weg.
Navigation und Schiene heißen „Team“. „alle 32 Teams“ in der Brotkrume führt in die Ranks.

Alle Zahlen kommen aus vorhandenen Rechenstellen (gezeigt = gebucht): OVR/PP/MVS und Ränge aus den Kaderzeilen und der Rating-Map,
MW-Anzeige über `resolveMwVkAnzeige` (Hauptzahl VK, Klammer VK − MW grün/rot; VK nur beim eigenen Team, sonst Marktwert), Form und Moral über
`baueFormMoralAnzeige` (Moral als `BcMoralGesicht`), Kaderstärke und Ränge über `buildTeamDisciplineRankRowsFromGameState` (Mittel der besten 6,
Rang 1 ist der beste, groß gegen die eigene Liga, klein gegen alle 32), Einsatzplätze aus dem Spielplan (`buildSeasonDisciplinePlayerCountMap`).
Gehalt groß je Saison, klein je Spieltag. Verkaufen und Verlängern öffnen die vorhandenen Fenster (`openMarketSellModal`,
`openContractRenewalNegotiation` → Verhandlungstisch), kein eigener Dialog.

## 2. Entscheidungen (Empfehlungen, von Chris freigegeben) und ihre Umsetzung

- **Karten Standard, Umschalter zu Liste.** Die Liste ist eine sortierbare Tabelle im selben Stil (die Karten-Sortierchips sortieren beide).
- **Verlängern grau mit Hinweis** außerhalb des letzten Vertragsjahres (`verlaengernStatus`): Knopf bleibt sichtbar, gestrichelt, der Tooltip nennt den
  Grund (Restlaufzeit, Phase, Rechte). Verkaufen kennt keine Kadergrößen-Bremse (Chris 24.11.), nur Rechte und Phase (Verkauf öffnet am Saisonende).
- **Engstelle relativ zum Liga-Schnitt.** Fähig ist, wer mindestens `0,8 × E_d` erreicht (geklemmt 35 bis 75); `E_d` = Mittel der Eignung aller
  Spieler der Liga, die in ihrem Kader auf einem Einsatzplatz der Disziplin stehen (ohne Verletzte). Eine Reihe ist Engstelle, wenn
  weniger Fähige da sind als Plätze. Gemessen am Live-Abbild 28.11. (Saison 2, 32 Teams): `E_d` 41 bis 59 (Mittel 50), Schwelle 35 bis 47; die feste 60
  machte im Median 19 von 20 Disziplinen zu Engstellen (Spanne 15 bis 20), die relative Schwelle 8 von 20 (Spanne 1 bis 16). Der erste Entwurf
  (Anteil 0,85, im Median 11) war noch zu laut; 0,8 trennt die Teams. Die Zahlenfarben (ab 80, 60, 45) bleiben absolut. Formel steht im Kopf von
  `team-seite-modell.ts` und im Tooltip der Reihe.
- **Form und Moral auf der Karte**, Moral als Gesicht in Farbe plus Zahl, dazu „verletzt“ (nicht einsetzbar, in seiner Verletzungs-Disziplin 50 %) und „müde“.

## 3. Mehrspieler, Nebel, Lesemodus

- Betrachter-Team kommt aus `activeManagerTeamId` (`viewerTeamId`), nie aus einem festen Namen. Knöpfe nur bei `selectedTeamCanManage` und eigenem Team.
- Fremde Teams: dieselbe Seite im Lesemodus. Eignung im Depth Chart nur in den Nebelstufen (unbekannt 10er, beobachtet 5er, gescoutet exakt), sortiert
  und gezählt nach dem unteren Rand der Stufe, Gleichstand nach Name; Form, Moral, Belastung, VK und Gehalt nur beim eigenen Kader.
- Merkliste: Stern am Team (Kopf) und am Spieler (Karte), über denselben Schreibweg wie bisher.
- Kapitänswahl bleibt erreichbar (Knopf „Kapitän wählen“ trägt den Anker `foundation-teams-captain-picker` der Checkliste, Dialog mit Kandidaten,
  Führungswertung und Effekten).

## 4. Abgleich Mockup | App (drin / angepasst / fehlt)

Bildpaare: `docs/design/team-seite-bau-28-11/paar-*.png` (oben Mockup, unten App), Einzelbilder `app-*-1920.png` / `app-*-2560.png`.
Ansichten: Kader, Depth Chart, Depth Chart mit Fokus-Spieler, Verlängern-Fenster, Verkaufen (nur 1920), Liste, Kapitänswahl. Beides bei 1920×1080 und 2560×1440, ohne Seitenscroll (außer Verkaufen, s. u.), 0 JS-Fehler.
Stichproben über Disziplinen entfallen: die Seite zeigt alle zwanzig Disziplinen in einem Bild. **Fremdes Team** (Zero Heroes, Lesemodus) aufgenommen: `app-fremd-kader-*.png`, `app-fremd-depth-*.png` – Kopf „Nur Ansicht“, keine Knöpfe, Gehälter „nur eigenes Team“, Marktwert exakt. Im Live-Abbild ist der Scouting-Nebel aus, die Eignungen stehen deshalb exakt; die Nebelstufen sind durch Tests (`team-seite-modell.test.ts`) belegt, nicht im Browser gesehen. **Nicht aufgenommen:** MacBook-Probe 1710×1112.

**Drin:** Holo-Porträtkarten mit Glanzrahmen Bronze/Silber/Gold/Diamant und Holo ab Top 10; OVR·PP·MVS mit Liga-Rang und Stufenrahmen; vier Achsen mit
Saison-PP der Achse; CA/PO-Sterne; Klassen- und Rassen-Icon; MW mit VK-Klammer; Gehalt groß/klein; Vertrag mit Form; Form/Moral; Verkaufen/Verlängern;
freie Plätze; Sortierchips; Karten|Liste; Fußzeile mit Legende; vier Achsen-Tafeln mit Ø beste 6 und Rang; Einsatz/Bank-Linie; dünne Reihen rot; Engstellenliste;
tragende Spieler mit Fokus (dimmt den Rest); Reihenfolge Spielplan/Liga-Rang/Engstellen; Legende; „ohne X (verl.)“; müde-Punkt; Verhandlungsfenster.

**Angepasst:**
- Der Kopf der Seite (Wappen, Reiter, Kennzahlen) sitzt unter dem Shell-Kopf der App statt im Regieband des Mockups: Karten sind dadurch rund 20 % niedriger.
- MW-Hauptzahl ist der VK, nicht „MW | VK“ nebeneinander (Chris 28.11., #1767).
- Kopf-Kennzahl „Gehälter“ und „Kaderwert“ nur beim eigenen Team; fremd steht „nur eigenes Team“ bzw. „Marktwert exakt sichtbar“.
- Zusätzlich zum Mockup: Stern (Merkliste), Kapitän-Marke und -Knopf, „Lesemodus“-Marke.
- Verträge, Transfers: die vorhandenen Ansichten (Mockup 24.11. ist noch nicht gebaut), Profil: Sprung ins Team-Profil.

**Fehlt / offen:**
- Übersicht aller 32 Teams als eigene Ansicht: nur über „alle 32 Teams“ → Ranks. Ein anderes Team ansehen geht über den Picker „Aktives Team“ der Schiene.
- Die alte Fassung (`FoundationTeamsNewLook.tsx`, 2484 Zeilen) liegt noch im Repo, wird aber nicht mehr gerendert. Ihre elf Tests lesen sie als Quelltext;
  Entfernen samt Tests ist ein eigener Schritt.
- Verkaufen öffnet weiter das bestehende Verkaufs-Panel (Transfermarkt · Verkauf), das als Seitenabschnitt UNTER der Seite erscheint und die Seite scrollen lässt (nicht als Fenster über der Seite). Das ist der vorhandene Verkaufsweg; ein Fenster im Stil des Verhandlungstischs ist offen. Hinweis zur Aufnahme: im Spiel öffnet Verkaufen nur im Saisonende-Fenster; die Aufnahme entstand auf einer Kopie des Live-Abbilds mit Phase `transfer_sell_phase`.
