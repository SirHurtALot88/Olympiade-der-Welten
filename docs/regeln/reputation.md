# Vereinsruf und Spieler-Anspruch, Scheibe R1a: nur Anzeige (19.12.2026)

Konzept: `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitte 6, 13 und 18 (Punkt 8). Gerüst: `docs/regeln/verhandlung.md` (Oberschalter V0).

## Was es ist

Ein Spieler wechselt später nicht nur für Geld. Das Team braucht einen **Ruf**, der Spieler einen **Anspruch**, und ein guter Team-Fit senkt den Anspruch. R1a zeigt beides, **wirkt aber auf nichts**: Zusagen, Kauf, Verkauf, KI-Teams und Wertung lesen die Zahlen nicht. Der Fingerabdruck der Wertung bleibt unverändert.

**Vereinsruf (0 bis 100), je Team abgeleitet, nicht gespeichert, nicht die Ruhm-Währung der Truhen:**

| Teil | Höchstens | Rechnung |
|---|---|---|
| Liga | 20 | Liga 1 = 20, Liga 2 = 0; ohne Liga-Trennung neutral 10 |
| Platz | 30 | letzte zwei abgeschlossene Saisons über beide Ligen (`position` der Historie), jüngste 60 %, davor 40 %; eine Saison voll; **noch keine Saison: neutral 15** |
| Titel | 15 | Meistertitel der Liga 1 in den letzten fünf Saisons, je Titel 5 |
| Kaderstärke | 25 | Rang der Kaderstärke (Mittel der besten 6 je Disziplin, Rang gegen alle Teams, wie die Teamseite) |
| Sponsor-Ruf | 10 | Ruf-Wert der Sponsor-Rechnung (`rufFuer`, 0 bis 100) durch 10 |

**Anspruch des Spielers (0 bis 100):** Marktwert-Perzentil über alle Spieler, plus/minus 8 nach Ehrgeiz (Persönlichkeitswert EHR 1 bis 100, 50 = Mitte). Ersatzleute haben kaum, Stars einen hohen.

**Fit senkt den Anspruch:** Team-Fit ab +20 erlaubt ein Team bis zu 20 Punkte unter dem Anspruch, Fit ab −10 verlangt 10 Punkte mehr, dazwischen gerade Linien. „Passt“ heißt: Ruf des Teams ≥ Anspruch + Fit-Wirkung, sonst „zu klein“.

Annahme (nicht im Konzept festgelegt): die Skala des Fits ist die des Marktes (`FIT_SCHWELLEN` enden bei 20), deshalb gilt 20 als „hoch“.

**Nicht gebaut:** „sucht seit X Spieltagen“ (Anspruch sinkt bis −15). Im Spiel gibt es kein Datum „ohne Team seit“; kommt mit E1a (Ablösefreie am Markt).

## Wo es steht

- Rechenstelle `lib/market/vereinsruf.ts`: reine Kerne (`rufTeileKern`, `anspruchKern`, `fitWirkungKern`, `passungKern`), alle Zahlen als benannte Konstanten oben; Spielstand-Teil (`vereinsRufTabelle`, `vereinsRufFuer`, `anspruchAnzeigeFuer`, `fitZuTeam`).
- **Rechnung einmal:** die Ruf-Tabelle aller Teams und das Marktwert-Gefüge der Spieler werden je Stand (Saison, Spieltag, Kader-Fingerabdruck, Archiv) einmal gerechnet und zwischengemerkt, nie beim Klick und nie je Zeile.
- Stempel `seasonState.reputationRegel` (`lib/resolve/reputation-regel.ts`, Rückweg `OLY_REPUTATION=alt`/`aus`). **Gezeigt wird nur, wenn der Oberschalter `verhandlungNeuFuer` wahr ist UND dieser Stempel „neu“ ist** (`reputationAnzeigeAktiv`). Standard heute: Oberschalter `alt`, also nirgends sichtbar. Zum Ansehen auf dem Server `OLY_VERHANDLUNG=neu` setzen (Notbremse `alt-sofort` schaltet alles ab).
- Anzeige: Kachel „Vereinsruf“ in der Kennzahlenleiste der Team-Seite und des Team-Profils (`app/foundation/shared/RufKachel.tsx`, Aufschlüsselung im Hover); „Anspruch“ als Zeile im Spielerprofil (Tab Vertrag) und im Kurzprofil (`AnspruchZeile`), als kleiner Punkt hinter dem Namen im Transfermarkt (`AnspruchMarke kurz`: grün = Ruf passt, rot = zu klein, grau = bekannt ohne Urteil; die Zeile hat keinen Platz für Text, Erklärung im Hover). Der Hover ist `app/foundation/shared/HoverKarte.tsx` (Portal, wird von `clip-path` und `overflow` nicht abgeschnitten).
- Messung am Abbild (nur Lesen): `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/miss-vereinsruf.ts`.
- Tests: `tests/vereinsruf-kern.test.ts`, `tests/vereinsruf-anspruch-nebel.test.ts`, `tests/reputation-regel-stempel.test.ts`.

## Nebel (fremde Spieler)

Der **Ruf ist öffentlich** (Liga, Tabelle und Kaderstärke-Rang sind es schon). Der **Anspruch eines fremden Spielers** steckt Ehrgeiz drin und zeigt deshalb nur mit Scouting-Wissen etwas, nie eine Zahl und nie „~Zahl“, und es gibt keine Sortierung danach:

| Wissen | Quelle | Anzeige |
|---|---|---|
| 0 unbekannt | Aufdeckung unter 40 % bzw. Markt-Stufe 0 | Profil: „unbekannt“; Markt: kein Punkt |
| 1 beobachtet | ab 40 % bzw. Markt-Stufe 1 bis 4 | Stufenwort (sehr hoch, hoch, mittel, bescheiden, kaum) |
| 2 voll gescoutet | 100 % bzw. Markt-Stufe 5 | Wort und „passt“ / „zu klein“ gegen das Team des Betrachters |
| 3 eigener Spieler | Team des aktiven Managers | Zahl, Aufteilung (Perzentil, Ehrgeiz, Fit) im Hover, „passt“ gegen das eigene Team |

## Offen für R1b und danach

Wirkung auf Zusagen (R1b, braucht W0-Freigabe), „sucht seit X Spieltagen“, Anspruch im Verhandlungstisch, KI-Teams, die nach Ruf und Anspruch bieten. Ob die Verteilung (Anspruch gleichmäßig 0 bis 100, Ruf 22 bis 66 im Abbild von Saison 1) die richtige Spannung gibt, entscheidet Chris am Bild, bevor R1b scharf wird.

**Kalibrierpflicht vor dem Scharfschalten (PM, 19.12.):** Der Anspruch muss kalibriert werden, bevor er in R1b auf Zusagen wirkt. Eigene Spieler im Vertrag dürfen nicht mehrheitlich „zu klein“ sein, Ziel grob **mindestens 80 % der eigenen Spieler „passt“** (Abbild Saison 1, Spieltag 9: bei Death Peaches nur 6 von 14 ohne Fit). Stellschrauben: Ruf-Gewichte, Anspruch-Spanne, Fit-Senkung. Messung mit `scripts/miss-vereinsruf.ts`, Saisonläufe nur nach Chris' Ja.
