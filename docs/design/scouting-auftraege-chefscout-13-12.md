# Scouting-Aufträge: Chefscout, KI-Aufträge, Gerüchte (PR 3 und 4 von 4, 13.12.)

Baut auf dem Kern (`scouting-auftraege-kern-13-12.md`, PR #2215) auf. **Nur Logik, keine Seite** (die baut ein eigener Thread). Gleicher
Stempel `seasonState.scoutAuftragRegel`, gleicher Rückweg `OLY_SCOUT_AUFTRAEGE=aus`; ohne Stempel ändert sich nichts (Test: gleicher Spielstand,
Referenz).

## Was Chris am 13.12. entschieden hat

Der Chefscout (bei der KI: die KI selbst) ist **Standard**. Der Spieler kann jederzeit selbst einen Auftrag anlegen und überschreibt damit den der
KI; danach übernimmt die KI wieder. KI-Teams nutzen dasselbe wie die Menschen (gleiche Plätze, gleiches Tempo, gleicher Nebel). Gerüchte über den
Suchbereich kommen für alle Teams gleich in die Liga-News.

## Ablauf je Spieltag (`fuehreScoutAuftraegeMitChefscout`, gerufen vom Spieltagsabschluss in `matchday-progress-service.ts`, nicht von `advanceScoutIntelTick`: der Chefscout hängt an der Server-Rechnung, der Scouting-Dienst liegt auch im Browser-Bundle)

1. **Bedarf rechnen** (`berechneScoutBedarf`), nur für Teams, die ihn brauchen (Automatik an und ein Platz frei, oder ein Bedarfs-Auftrag läuft).
   Es ist **dieselbe Rechnung wie beim KI-Kauf**: `buildOrganicDraftFrame` ohne Kandidaten, dann `buildStepTeamState(...).disciplineNeeds`
   (Bedarfsgewicht aus Identität und Kaderlücke). Sortiert: Gewicht absteigend, weniger Abdeckung, Kennung. Höchstens 6 Lücken; „solide“ (ab 55),
   wenn die Disziplin keinen soliden Spieler hat, sonst „stark“ (ab 65). Ergebnis in `stand.bedarf`, der Kern liest nur diese Zeile.
2. **Ruhe im Bedarf (Hysterese):** eine Lücke behält ihren Platz, solange sie unter den besten vier liegt. Wandert der Bedarf eines Auftrags trotzdem,
   fängt dessen Fundliste neu an; das Wissen der alten Funde bleibt (geparkt).
3. **Filter der automatischen Aufträge** (nachgezogen, nie bei Aufträgen des Menschen): Marktwert höchstens die Freigabe des Vorstands, mindestens
   aber die halbe Kasse, nie über der Kasse; Gehalt höchstens der teuerste eigene Spieler; nur freie Spieler.
4. **Freie Plätze füllen:** je Platz ein Auftrag mit Bereich „Bedarf“ (Quelle `chefscout` für Menschen, `ki` für KI-Teams). Der k-te Bedarfs-Auftrag
   nimmt die k-te Lücke (`loeseScoutBereichAuf`).
5. **Der Kern läuft** (Gebühr, Reifen, Sichtung). Aufträge des Menschen laufen zuerst: **der gratis Auftrag gehört dem Menschen**, nicht dem Chefscout.
6. **Auto-Wunschliste** (nur Menschen, Standard an, Schalter `stand.autoWunschliste`): der beste neue Fund jedes Auftrags (unter den besten drei seiner
   Fundliste, noch nicht auf der Liste) kommt ans Ende der Wunschliste, Marke `autoScout` am Eintrag. Höchstens 8 solche Einträge je Team
   (`SCOUT_AUTO_WUNSCH_MAX`); der Mensch löscht sie wie jeden anderen. Die KI führt ihre Merkliste weiter selbst nach Kaufnutzen (keine zweite Liste).
7. **Gerüchte:** höchstens 2 Teams je Spieltag (Hash über Saison, Spieltag, Team, kein Zufall), danach 6 Spieltage Pause je Team. Gespeichert wird nur
   Art und Wert des Bereichs (`seasonState.scoutGeruechte`, höchstens 24). **Nie Filter, nie Stärken, nie Funde.**
8. Jeder Schritt ist **gekapselt**: scheitert die Rechnung, steht eine Warnung im Log und der Spieltag läuft weiter.

## Neue Bereiche im Kern

- **Bedarf:** siehe oben, löst sich je Spieltag in „Disziplin, Stufe“ auf (die Vorschau `scoutSuchfeldGroesse` nimmt die nächste freie Lücke).
- **Rolle** (Nahkampf, Fernkampf, Magie, Heiler, Assassine): öffentlich sichtbar, Quelle ist `data/generated/kampfrollen.json` (787 Figuren, TDM P2), für
  alle anderen das alte Raten des Motors (Heiler-Tag = Heiler, sonst Nahkampf). **Heiler** trifft auch Mischrollen, die heilen (Tag heilt, Bild sagt Kampfart).
  Modul `lib/scouting/scout-rollen.ts`.

## Postfach und Liga-News (abgeleitet, kein neuer Zustand außer den Gerüchten)

- `buildScoutFundeMeldung`: **eine** Meldung je Spieltag mit allen neuen Funden („Scouting: 3 neue Funde“), nur Namen, keine verdeckten Werte.
- `buildScoutGeruechtMeldungen`: Kategorie `news`, die jüngsten drei Gerüchte, nie über das eigene Team. Text `lib/scouting/scout-geruechte-text.ts`
  („Gerücht: Die Giants suchen Verstärkung für Wettessen“; sagt ausdrücklich, dass nicht bekannt ist, wen sie im Blick haben).

## Für den Seiten-Thread

Lesen: `scoutAuftragStand(gs, teamId)` (Aufträge, `bedarf`, `chefscout`, `autoWunschliste`), `chefscoutAktiv`, `loeseScoutBereichAuf` (zeigt, was ein
Bedarfs-Auftrag heute sucht), `scoutGeruchtText`. Schreiben: `setzeScoutChefscout`, `setzeScoutAutoWunschliste`, `legeScoutAuftragAn` (Quelle `mensch`
überschreibt die KI). Nicht im Bau, weil nicht beauftragt: Marke im Transfermarkt, Stärken „Talent“, „Passt zum Team“, „Günstig für sein Können“,
Vorrangsichtung neu ins Suchfeld gekommener Spieler.

## Messung: 31 KI-Teams und Chris' Team über eine Saison

Werkzeug `scripts/miss-scout-auftraege-ki.ts` (Kopie des live-save-Abbilds vom 13.12., Regel ab Spieltag 1 wie bei einem neuen Spiel, 20 Spieltage, nur das
Scouting, Kader bleiben stehen; kein Team hat ein Scouting Office).

| Messwert | Ergebnis |
|---|---|
| Aufträge | 31 `ki` und 1 `chefscout`, je Team 1 (ohne Office gibt es einen Platz) |
| Sichtungen je Team und Saison | 20 (Tempo 1 mal 20 Spieltage), Funde im Median 10, „knapp daneben“ 3 |
| Gebühren | **0,0 C** für alle (der erste Auftrag ist gratis, kein Team hat ein Office, also kein zweiter Platz) |
| Dauer | im Mittel 390 ms je Spieltag für alle 32 Teams (erster Tag 460 bis 720 ms); die KI-Merkliste braucht beim Abschluss ohnehin rund 900 ms |
| Spielstand | Aufträge 0 auf 70 KiB, Wissen 13 auf 128 KiB, Wunschliste +1 KiB, Gerüchte 4 KiB; Wissen und Fundlisten werden je Saison neu gefüllt |
| Gerüchte | 24 in der Saison (Obergrenze greift), 21 verschiedene Teams, 96 % KI (31 von 32 Teams sind KI) |
| Auto-Wunschliste Chris | 4 Einträge, kein Eintrag bei KI-Teams |
| Kaufplan der KI (`planOrganicDraftForTeam`) vorher gegen nachher | 4 Käufe, 4 Käufe, alle unverändert; Endkasse unverändert |
| Funde, die auch auf der freien KI-Merkliste stehen | 3 von 313 (1 %), Grundquote im Markt 1 %: **die Suche ist nicht gezielter als Zufall, aber auch nicht schlechter** |

**Lesart, ehrlich:** Mitten in der Saison kaufen die KI-Teams kaum (4 Käufe in der ganzen Liga), deshalb sieht man am Kaufplan keine Wirkung. Die
Merkliste gilt nur bis zur Freigabe des Vorstands (mitten in der Saison 0 bis 7 C), die Suche geht bis zur halben Kasse, damit überhaupt Spieler im
Suchfeld liegen; mit der engen Freigabe als Marktwert-Grenze blieb das Suchfeld bei vielen Teams leer (erste Messung: Median 2 Sichtungen je Team).
**Offen für das Balancing:** die Messung im Transferfenster (Saison 2, Freigabe groß) wiederholen und prüfen, ob dann mehr Funde auf der Merkliste
landen und ob die KI dort besser kauft. Die Zahlen (Tempo, Plätze, Gebühr) bleiben in `scout-auftrag-tabelle.ts`; mit Offices (Stufe 1 bis 5) kommen
zweite bis vierte Aufträge und die Gebühren hinzu, die der Kern-Test nachrechnet.

## Tests

`tests/scout-chefscout.test.ts` (23 Fälle): Chefscout für zwei Menschen und ein KI-Team, Bedarf (größte Lücke zuerst, k-te Lücke je Auftrag), Filter,
Schalter und Delegation, Idempotenz, Mensch überschreibt und der Chefscout füllt wieder, gratis Auftrag gehört dem Menschen, Hysterese und Wanderung,
Rolle (Datei, Raten, Mischrollen, Suche, Vorschau), Auto-Wunschliste (Schalter, Kontingent, keine Doppelten, nie KI), Fund-Meldung, Gerüchte
(Obergrenze, Pause, deterministisch, nie über das eigene Team, nie Filter oder Funde), Anbindung an den Spieltagsabschluss, Störung hält den Spieltag nie auf.
Der Kern-Test pinnt die Auto-Wunschliste ab (`setzeScoutAutoWunschliste`).
