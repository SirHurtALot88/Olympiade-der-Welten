# Showcase: Doppelbühne (Scheibe S2, 18.12.)

Teil der Talentshow-Reihe S1 bis S6 (S1: isometrische Bühne, S2: diese Regel, S3 bis S6: Sabotage, Requisitenwahl, Jury-Schlusswertung, Besetzung, HUD). Chris' Beschlüsse: je Runde steht ein Act **jedes Teams gleichzeitig** auf der Bühne (die zwei Auftrittsplätze aus S1), sechs Runden à etwa 40 s, bei vollem Kader (k=6) etwa vier Minuten, keine Zeitlupe. Die Publikum-Gunst ist ein Balken wie beim Tauziehen; ihre Summe über alle Runden ist die Publikumsstimme und in S2 das Endergebnis (die Jury-Schlusswertung kommt in S4).

## Stempel und Rückweg

- `seasonState.showcaseRegel` (`lib/resolve/showcase-regel.ts`, Abfrage `showcaseRegelFuer`/`showcaseDoppelbuehneAktivFuer`), Schalter `OLY_SHOWCASE=alt` (Notbremse `alt-sofort`/`aus-sofort`). Code-Vorgabe „neu“ (neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel); die Server-Vorgabe in `deploy/hetzner/docker-compose.yml` ist `alt`, bis Chris nach der Messung freigibt (wie `OLY_TDM_FORMAT`).
- Der Umschlag (`formatByDisciplineId.showcaseRegel`) trägt nur den Rückweg `"alt"`; ohne Feld rechnet die Engine die Doppelbühne (wie TDM mit `tdmFormat:"serie"`). Der Eingabe-Hash der Showcase-Spieltage enthält den Stempel.
- Messhebel `window.__arena.showcaseRegel("alt"|"neu"|null)`; Schutzsumme `SHOWCASE-ALT` (Zeilen `spiele showcase/alt`, `spieleBuehneAuftritt showcase/alt`) muss die Werte der Zeilen vor S2 treffen, `SHOWCASE-DOPPEL` schützt die neue Regel. Die Gruppen älterer Regeln (BUEHNE-INHALT-ALT, DAUER-ALT, WERTUNGSMODUS-ANDERS/-HEUTE) rechnen ihre Showcase-Zeilen mit der alten Talentshow und bleiben bit-gleich.
- Die isometrische Bühne aus S1 hängt weiter an `arenaKern`, nicht an dieser Regel.

## Ablauf und Rechnung (Modul 46-01)

- **Runden:** je Team nach reiner Eignung aufsteigend sortiert, Runde r stellt den r-ten Schwächsten beider Teams gegeneinander (der Stern am Schluss). Runden = größtes Team (k=6: sechs; k=2: zwei, nicht gestreckt; hat ein Team keinen Act mehr, tritt nur das andere auf, die Gunst gilt voll).
- **Durchgänge je Spieler unverändert:** jeder Spieler behält seine 20 Durchgänge mit denselben `rr()`-Würfen und dem Rezept in `40-05`; Einzelleistung, `u.summe` und PP laufen über den bestehenden Pfad. Neu ist nur die Mannschaftswertung.
- **Takt:** ein Tick enthüllt das Durchgangspaar beider Acts und dauert `rundenDauer × 2` (2 s), 20 Paare = 40 s je Runde, dazu 3 s Pause und Zwischenstand-Tafel je Rundengrenze (`buehneBlockGrenzen`); k=6 etwa 255 s.
- **Rollen als Tendenz:** wer nicht auftritt, ist je Runde Ensemble oder Helfer. Wahrscheinlichkeit fürs Ensemble `1/(1+exp(−(Spirit + 0,25·Charisma − 0,5·(Intelligenz+Geschick) − 0,2·Torment − 25)/18))`, die Entscheidung ein fester Hash je Spieler und Runde (`cypherHash`, kein `rr()`), nie eine Quote. Hat ein Team in der Runde keinen Act, sind alle Helfer.
- **Gunst eines Durchgangs** = Punkte des Acts (Rezept: Charisma 27 über GRUNDLAGE/PUBLIKUM, Spirit 16 und Determination 14 über GRUNDLAGE/NERVEN/AUSDAUER, …) × (1 ± Ensemble-Zuschlag). Zuschlag Heim = `clamp(0,30 × (E_heim − E_gast), −0,08, +0,08)`, Gast das Negative: höchstens ±8 % der Rundengunst. `E_team = Σ über Ensemble-Mitglieder (Stärke − 0,5) / (k−1)`, Stärke = (NERVEN + AUSDAUER)/200 (Kanäle des bestehenden Rezepts, keine neue Hauptkanal-Gewichtung, Matrix unberührt). Helfer tragen in S2 nichts bei (ihre Wirkung kommt mit S3).
- **Stand:** Gunst je Runde kumuliert (nur enthüllte Durchgänge), Führungswechsel mit Schwelle `max(6 Punkte, 3 % der Rundensumme)`; Seitenstand = gerundete Gunstsumme; im Wertungsmodus „Solo-Duelle“ zählt je Runde der Sieger (Gleichstand ½). Eine Funktion (`showcaseGunstStand`) für Kopf, Zwischenstand, Endstand, Buchung und Bild.

## Im Bild (Modul 46-07, nur Anzeige)

Beide Acts gleichzeitig auf ihren Plätzen; das Ensemble steht im Ring von 1,35 m um den Act (höchstens 1,6 m) und kreist langsam, mit gestricheltem Teamkreis; Helfer stehen bereit in der Kulissengasse und klatschen. Gunst-Plakette an der Rückwand (Heim links, Gast rechts, Prozent, Streifen je Runde mit Rundenstand), in Nahaufnahmen ein kleiner Balken über dem Act. Regie: Rundenbeginn (beide Acts), Ensemble-Einsatz (nah), Führungswechsel, Rundenende, stärkster Durchgang, Buzzer. Publikum jubelt je Hälfte. Lesestand `window.__showcaseIsoQa().doppel` (Gunst, Runde, Rollen mit Abstand, Acts) für das HUD „Spielerlebnis“ (S6).

## Prüfung

`node scripts/pruefe-showcase-doppel-s2.mjs` (k=2..6 ganzes Spiel, Abstand, Rundenzahl, Dauer), Aufnahmen `scripts/aufnahme-showcase-doppel-s2.mjs` (Motor-Seite) und `scripts/aufnahme-showcase-doppel-app-s2.mjs` (echte App, HUD 80 %). rho, Pp-Abweichung und Spieldauer im gebuchten Format sind noch **nicht gemessen** (Chris misst, danach Server-Vorgabe auf „neu“).
