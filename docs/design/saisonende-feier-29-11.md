# Saisonende-Feier, Saison-Rückblick und Erinnerungsfotos: Mockup und Erklärung (29.11.)

Auftrag (Chris, 24.11.): „Das mit der Saisonende-Feier klingt echt cool. Das kann man dann auch immer quasi so als Screenshot
oder sowas wegspeichern. Oder was heißt als Screenshot, aber dass man das irgendwo gespeichert ist, dass man so eine Historie
hat. Wo man dann immer mit den echten Figuren das Team sehen kann, wie die zusammengestanden haben mit dem Pokal oder so.“

Mockup: `public/mockups/saisonende-feier-29-11.html` (kein App-Code, gebaut wird erst nach Chris' OK). Es nutzt den Baukasten
`public/mockups/modern-24-11/` unverändert und gehört zu Zeile 9 des Fahrplans (`seiten-umbau-fahrplan-18-11.md`,
„Saisonende / Finale“). Es zeigt nur die Feier, den Rückblick und das Album. Der Buchungslauf danach (Kassensturz, Entwicklung,
Saisonwechsel) ist ein eigenes Mockup.

![Feier Liga 1](saisonende-feier-29-11/01-feier-liga1-1920.png)

## 1. Die drei Ansichten

| Ansicht | URL | Was sie zeigt |
|---|---|---|
| **Feier** | `?ansicht=feier` mit `&szene=liga1` / `liga2` / `team` | Bühne mit echten Figuren. Zwei Siegerehrungen (je Liga Platz 1 bis 3) und das Mannschaftsfoto des eigenen Teams |
| **Rückblick** | `?ansicht=rueckblick` | Abschlusstabellen beider Ligen, Auszeichnungen, Auf- und Absteiger, Medaillenspiegel, das eigene Team mit Vorstand |
| **Erinnerungsfotos** | `?ansicht=galerie` | Album in der Historie: je Saison drei Fotos, rechts der gespeicherte Datensatz. `&gross=1` öffnet ein Foto groß |

Weitere Schalter: `?ich=V-W` (anderer Manager, Beispiel), `?saisons=1` (nur die echte Saison), `?still=1` (ohne graue Leiste und
ohne Bewegung, für Aufnahmen).

### 1.1 Feier

- **Siegerehrung je Liga.** Der Meister steht mit dem **ganzen Kader** in der Mitte, vor ihm der Pokal (Liga 1) oder die
  Meisterschale (Liga 2). Platz 2 steht links, Platz 3 rechts, jeweils als **Abordnung der fünf PP-besten Spieler**, damit
  niemand übereinander steht. Am Banner hängen Wappen im Lorbeerkranz, „Meister“, Teamname, Liga, Saison und Punkte.
- **Mannschaftsfoto.** Jeder menschliche Manager bekommt ein Foto seines ganzen Kaders, egal auf welchem Platz. Pokal oder
  Schale gibt es nur als Meister, auf Platz 2 und 3 das Silber- oder Bronze-Emblem, sonst nichts. Ein Aufstieg bekommt
  Konfetti und „Aufstieg“ am Banner. Für die Death Peaches in Saison 1: Platz 3 in Liga 2, 45 Punkte, Aufstieg.
- **Jubel ohne neue Animation.** Die Figuren zeigen die vorhandene Standpose (`south.png`) und hüpfen per CSS mit
  versetztem Takt. Konfetti und Feuerwerk sind die PixelLab-Effektblätter vom 24.11. „Feier abspielen“ lässt Platz 3,
  Platz 2, Meister, Pokal, Banner und Konfetti nacheinander erscheinen.
- **Bildunterschrift wie auf einem echten Mannschaftsfoto:** „Hinten v. l.: … · Vorn v. l.: …“. Dazu zeigt die Maus über
  einer Figur Name, Team, PP und Einsätze.
- **Rechte Spalte:** Podest mit den drei Wappen, die drei Teams mit Punkten und Erwartungsrang, das eigene Team (Platz,
  Erwartungsrang, Vorstand) und „Wer im Bild steht“ (Figuren und Aufsteller je Team).

![Mannschaftsfoto](saisonende-feier-29-11/03-feier-mannschaftsfoto-1920.png)

### 1.2 Rückblick

Vier Spalten, alles auf einem Schirm: Abschlusstabelle Liga 1 und Liga 2 (sortierbar, Punkte gesamt und nach Farbe,
Erwartungsrang grün oder rot), Auszeichnungen der Saison mit Platz 2 und 3, Auf- und Absteiger, Medaillenspiegel je Liga und
das eigene Team mit Vertrauen des Vorstands, Freigabe für die nächste Saison, Kasse und Kaderwert.

![Rückblick](saisonende-feier-29-11/04-rueckblick-1920.png)

### 1.3 Erinnerungsfotos

Das Album liegt unter Welt › Historie. Je Saison eine Zeile mit drei Fotos: Siegerehrung Liga 1, Siegerehrung Liga 2, das
eigene Mannschaftsfoto. Ein Klick wählt ein Foto, rechts steht der Datensatz, der dafür im Spielstand liegt. „Groß ansehen“
(oder Doppelklick) öffnet das Foto über die ganze Fläche.

![Album](saisonende-feier-29-11/05-galerie-1920.png)

## 2. Was gespeichert wird

Gespeichert wird **kein Bild**, sondern ein kleiner Datensatz je Foto. Feier, Album-Kachel und Großansicht zeichnet im Mockup
dieselbe Funktion (`szeneHtml`) aus genau diesem Datensatz (`baueFoto`). Das ist der Beweis, dass das Foto später jederzeit
wieder so entsteht, wie die Figuren zusammenstanden.

```json
{
  "id": "foto__season-1__liga1",
  "v": 1, "regel": "v1",
  "saison": "season-1", "liga": 1,
  "art": "siegerehrung",
  "buehne": "buehne-banner",
  "gruppen": [
    { "team": "G-G", "name": "Golden Gladiators", "rang": 1, "punkte": 48, "k": 0.8,
      "figuren": [ { "s": "sunny", "x": -19, "y": 212, "r": 0 }, … ] },
    { "team": "C-S", "name": "Cold Steel", "rang": 2, "punkte": 46, "k": 0.7, "figuren": [ … ] },
    { "team": "S-S", "name": "Silver Soldiers", "rang": 3, "punkte": 44, "k": 0.7, "figuren": [ … ] }
  ],
  "requisiten": [ { "bild": "pokal-liga1", "x": 0, "y": 222, "b": 32 } ]
}
```

| Feld | Bedeutung |
|---|---|
| `saison`, `liga`, `art` | Welche Saison, welche Liga, Siegerehrung oder Mannschaftsfoto |
| `buehne` | Welche Kulisse (`public/sprites/feier/buehne-banner.png` oder `buehne-liga2.png`) |
| `gruppen[].team`, `name`, `rang`, `punkte` | Team mit Platz und Punkten **zum Zeitpunkt der Feier**. Der Name steht mit drin, falls ein Team später anders heißt |
| `gruppen[].k` | Größe der Figuren dieser Gruppe |
| `figuren[].s` | Figuren-Slug (Namensteil der Spieler-ID, wie im Index `data/generated/figuren-sprites.json`) |
| `figuren[].x`, `y`, `r` | Platz auf der Bühne in Kulissen-Pixeln (x ab Bühnenmitte, y = Fußlinie) und Reihe (0 vorn, 1 hinten) |
| `requisiten[]` | Pokal, Schale, Emblem, Scheinwerfer mit Platz und Breite |
| `regel`, `v` | Version der Aufstellungsregel und des Formats, damit alte Fotos nach einer Änderung gleich bleiben |

**Größe:** rund 0,8 kB für ein Mannschaftsfoto mit zehn Spielern, rund 1,6 kB für eine Siegerehrung mit 24 Spielern. Zwölf
Fotos aus vier Saisons liegen im Mockup zusammen bei etwa 14 kB. Ein PNG derselben Szene hätte mehrere hundert kB.

**Ablage (Vorschlag):** `seasonSnapshots[].erinnerungsfotos[]`, also im Archiv der Saison neben `finalStandings` und
`seasonAwards`. Geschrieben wird einmal im Saisonende-Lauf (`buildSeasonReview`), idempotent, vor dem Kaderumbau der neuen
Saison. Damit hält das Foto den Kader fest, der die Saison beendet hat. Ein Regel-Stempel
`seasonState.feierRegel = { seasonId, regel: "an" | "aus" }` mit Rückweg `OLY_FEIER=aus` folgt dem Muster der anderen Regeln.

**Was nicht im Datensatz steht:** die Bilder selbst (liegen lokal unter `public/sprites/`), die Maße der Figuren (kommen aus
dem Figuren-Index) und abgeleitete Texte (Bildunterschrift, Banner).

**Aufstellungsregel v1** (deterministisch, ohne Zufall): Spieler nach Saison-PP sortiert. Vorn stehen kleine Figuren, dann
Aufsteller, höchstens die Hälfte des Kaders. Hinten stehen große Figuren (Canvas ab 128) und der Rest. In jeder Reihe steht
der PP-Beste in der Mitte, die anderen abwechselnd nach außen. Vor dem Meister bleibt eine Lücke für den Pokal.

## 3. Figuren: echt, wo es sie gibt

Die Szene nutzt nur vorhandene PixelLab-Figuren und deren Standpose. **Keine neue Figur, keine neue Animation.** Der Stand im
echten Spielstand am Ende der Saison 1:

| Team | Platz | Spieler | mit Figur | ohne Figur |
|---|---|---:|---:|---:|
| Golden Gladiators | 1. Liga 1 | 14 | 5 | 9 |
| Cold Steel | 2. Liga 1 | 11 | 3 | 8 |
| Silver Soldiers | 3. Liga 1 | 12 | 5 | 7 |
| Undercover Agents | 1. Liga 2 | 13 | 6 | 7 |
| Royal Court | 2. Liga 2 | 13 | 7 | 6 |
| Death Peaches (Chris) | 3. Liga 2 | 10 | 10 | 0 |
| alle 32 Teams | | 375 | 133 | 242 |

Spieler ohne Figur stehen im Mockup als **Porträt-Aufsteller** (das vorhandene Porträt in einem Rahmen auf einem Stab). So
fehlt niemand, und es ist sichtbar, wer noch keine Figur hat. Der Kader menschlicher Teams hat nach der Regel vom 21.11. immer
alle Figuren, deshalb ist das eigene Mannschaftsfoto vollständig. Ob für die Meister und das Podest nachbestellt wird, ist
Frage 1 in Abschnitt 7.

## 4. Datenquellen

Quelle ist das Live-Abbild vom 29.11. (Branch `live-save`, Spielstand `new-game-1795114260527-nzr0z9`, Saison 1 am 27.11.
archiviert), nur gelesen. `scripts/mockup-saisonende-feier-daten.py` schreibt daraus
`public/mockups/saisonende-feier-29-11/daten.js`.

| Im Mockup | Quelle | Stand |
|---|---|---|
| Abschlusstabellen, Punkte, Punkte nach Farbe, Kasse, Kaderwert | `seasonSnapshots[0].finalStandings` | echt |
| Auf- und Absteiger | `leagueMovementLogs` | echt |
| Kader, Player Points, Einsätze, Klasse | `seasonSnapshots[0].playerPerformances`, `players` | echt |
| Wer eine Figur hat, Maße der Figur | `data/generated/figuren-sprites.json`, `public/sprites/figuren/<slug>/south.png` | echt |
| MVP, beste Spieler je Farbe (Platz 1 bis 3), Spieler des Spieltags | aus `playerPerformances` gerechnet (`pps`, `powPoints` …, `mvpCount`) | echt |
| Beste Einzelwertung, Most Improved Player | `seasonSnapshots[0].seasonAwards` | echt, MIP nach der alten Regel (im UI markiert) |
| Erwartungsrang | `teamSeasonObjectives` (Saison 1, `expectation-rank`) | echt, siehe Frage 6 |
| Vertrauen des Vorstands am Saisonende, Freigabe | `previousSeasonBoardConfidence`, Stufen aus CLAUDE.md | echt |
| Medaillenspiegel | Disziplin-Ränge aus `teamDisciplineRankSnapshots` (Spieltag 20) | Ränge echt, **Medaillen Beispiel**: die Regel galt in Saison 1 noch nicht |
| Satz des Vorstands | | **Beispiel-Text** |
| Saisons 2 bis 4 im Album | erfundene Platzierungen mit den echten Kadern der Saison 1 | **Beispiel** |
| Franky als Manager der Vigilante Wranglers | im echten Spielstand ein KI-Team | **Beispiel** |

Echte Ergebnisse der Saison 1: Liga 1 Golden Gladiators (48) vor Cold Steel (46) und Silver Soldiers (44). Liga 2 Undercover
Agents (49) vor Royal Court (47) und Death Peaches (45), alle drei steigen auf. Absteiger: Wrecking Legionnaires, Raging
Lunatics, Black Panthers. MVP nach Player Points: Galactus (51,8).

## 5. Mehrspieler

- **Die Feier ist für alle dieselbe.** Die beiden Siegerehrungen werden einmal je Saison erzeugt und liegen im gemeinsamen
  Spielstand. Jeder Manager sieht dieselben Figuren an denselben Plätzen.
- **Jeder Manager hat seine eigene Sicht.** Kopf, „Dein Team“, die Hervorhebung in den Tabellen und das Mannschaftsfoto
  kommen aus `activeManagerTeamId`. Im Mockup schaltet die graue Leiste zwischen Chris (Death Peaches, echt) und Franky
  (Vigilante Wranglers, Beispiel) um.
- **Ein Mannschaftsfoto je menschlichem Team.** Im Album sieht jeder Manager sein eigenes Foto, die Fotos der anderen
  Menschen sind über das Teamprofil erreichbar.
- **Niemand wartet.** Die Feier ist eine Ansicht, kein Schritt, den alle bestätigen müssen. „Weiter zur Saison 2“ gehört dem
  Saisonwechsel, nicht der Feier. Wer delegiert hat oder abwesend ist, findet die Feier später im Album.
- **Geschrieben wird nur auf dem Server** im Saisonende-Lauf, nicht aus dem Browser eines Managers.

## 6. PixelLab und Bilder

**0 neue Generationen.** Alle Requisiten gab es schon: `public/sprites/feier/` wurde am 24.11. mit dem Restguthaben bestellt
(PR #1747, Herkunft in `public/sprites/feier/quellen.json`): Pokal, Meisterschale, Podest, zwei Bühnen, Banner, Lorbeerkranz,
Scheinwerfer, Sektflasche, Siegermedaille, roter Teppich, Konfetti und Feuerwerk als Effektblätter. Dazu die Embleme aus
`public/sprites/awards/`.

Guthaben: In dieser Umgebung liegt kein `PIXELLAB_API_KEY`, `/balance` war deshalb nicht lesbar. Der letzte dokumentierte
Stand in den `quellen.json` ist 1,41 Generationen, das Abo lief laut CLAUDE.md um den 27.11. aus. Bestellt wurde nichts.

Im Mockup benutzt: beide Bühnen, Pokal, Schale, Podest (rechte Spalte), Lorbeerkranz, Scheinwerfer, Konfetti, Feuerwerk,
Meister-Embleme Gold, Silber, Bronze. Nicht benutzt: roter Teppich, Sektflasche, Siegermedaille, leeres Banner.

Per CSS statt PixelLab, weil nichts bestellt werden konnte: der Rahmen und Stab der Porträt-Aufsteller, die Schatten unter
den Figuren und die Namensschilder von Platz 2 und 3. Beim Bau sollten Aufsteller-Rahmen und Schild als PixelLab-Requisit
kommen (2 Generationen), sobald wieder Guthaben da ist.

## 7. Entscheidungen (Fragen an Chris)

1. **Fehlende Figuren der Meister.** Sollen die Teams auf der Bühne alle Figuren bekommen?
   - a) Nein, Aufsteller bleiben (0 Generationen, so im Mockup).
   - b) Nur die beiden Meister, jede Saison (Saison 1: 16 Figuren, etwa 390 Generationen bei rund 24,5 je Figur wie am 21.11.).
   - c) Meister und die Abordnungen von Platz 2 und 3 (Saison 1: 22 Figuren, etwa 540 Generationen).
   - Meine Empfehlung: a) jetzt, b) sobald wieder Guthaben da ist. Das passt zu deiner Idee vom 17.11., Figuren nur für
     Spieler zu erzeugen, die wirklich im Rampenlicht stehen. Ohne Freigabe bestellt niemand etwas.
2. **Wird ein altes Foto besser, wenn später eine Figur dazukommt?** Der Datensatz hält nur den Slug fest. Vorschlag: ja, das
   Foto zeigt die Figur, sobald es sie gibt (der Aufsteller verschwindet). Wer es streng historisch will, friert zusätzlich
   „hatte Figur: ja/nein“ ein.
3. **Platz 2 und 3 als Abordnung von fünf oder als ganzer Kader?** Drei ganze Kader sind bis zu 40 Figuren auf einer Bühne,
   das stapelt sich. Vorschlag: Abordnung auf der Siegerehrung, ganzer Kader nur beim Meister und im Mannschaftsfoto.
4. **Wer bekommt ein Mannschaftsfoto?** Vorschlag: jedes menschliche Team jede Saison, KI-Teams nur als Meister (über die
   Siegerehrung). Alternative: alle 32 Teams, dann 34 Datensätze je Saison (etwa 30 kB) und überall Aufsteller.
5. **Echtes Bild zum Teilen.** Soll es zusätzlich „Als Bild speichern“ (PNG-Download im Browser) geben? Das läge nicht im
   Spielstand und wäre nur zum Verschicken da.
6. **Welcher Erwartungsrang zählt?** Im Archiv der Saison 1 stimmt der Erwartungsrang bei 22 von 32 Teams genau mit dem
   Endplatz überein. Er wird offenbar während der Saison nachgezogen. Für Feier und Vorstand wäre der zu Saisonbeginn
   **eingefrorene** Erwartungsrang aussagekräftiger (derselbe Anker wie bei den Sponsoren). Soll das Archiv ihn so festhalten?
7. **Wo erscheint die Feier im Ablauf?** Vorschlag: nach dem letzten gewerteten Spieltag öffnet sich die Feier einmal von
   selbst (überspringbar), danach liegt sie im Album. Der Buchungslauf (Kassensturz, Entwicklung) kommt erst danach.
8. **Medaillen in der Feier.** Sobald die Medaillen-Regel gilt (ab Saison 2), kann die Feier die Disziplin-Medaillen und die
   neuen Awards aus `awards-historie-24-11.md` mit Emblem zeigen. Sollen die Award-Gewinner dann auch als Figur auf die Bühne
   (dritte Szene „Ehrung der Besten“)? Das bräuchte Figuren für Spieler fremder Teams (siehe Frage 1).

## 8. Abgleich und Sichtprüfung

Aufgenommen mit Playwright-Chromium unter `flock /tmp/oly-aufnahme.lock`, direkt aus der Datei, ohne Dev-Server. Geprüft bei
1920×1080, 2560×1440 und 1710×1112: kein Seitenscroll, kein überlaufender Text (automatisch gemessen), keine fehlenden Bilder,
Figuren nicht gestapelt. Bilder unter `docs/design/saisonende-feier-29-11/`:

| Datei | Ansicht |
|---|---|
| `01-feier-liga1-1920.png`, `-2560`, `-1710` | Siegerehrung Liga 1 |
| `02-feier-liga2-1920.png` | Siegerehrung Liga 2 (Death Peaches rechts als Dritter) |
| `03-feier-mannschaftsfoto-1920.png`, `-2560`, `-1710` | Mannschaftsfoto Death Peaches |
| `04-rueckblick-1920.png`, `-2560`, `-1710` | Saison-Rückblick |
| `05-galerie-1920.png`, `-2560`, `-1710` | Album mit vier Saisons |
| `06-galerie-gross-1920.png`, `-2560`, `-1710` | Großansicht eines Fotos (Beispiel-Saison 3) |
| `07-galerie-nur-echt-1920.png` | Album nur mit der echten Saison 1 |
| `08-feier-franky-beispiel-1920.png` | Sicht eines zweiten Managers (Beispiel) |

## 9. Korrekturen aus der Sichtprüfung

Vier Durchgänge, jeweils selbst angesehen:

1. Konfetti lag als ein einziges, stark vergrößertes Blatt über der Szene und verdeckte Banner und Figuren. Jetzt neun Kacheln
   in passender Pixelgröße, hinter den Figuren und hinter der Bannerschrift.
2. Figuren waren zu klein, Platz 3 ragte rechts aus dem Bild, eine große Figur verdeckte Aufsteller. Figuren größer,
   Abordnungen nach innen gerückt, große Figuren (Canvas ab 128) kleiner skaliert und in die hintere Reihe.
3. Bei Teams mit vielen Aufstellern standen die Reihen genau hintereinander. Die Reihen stehen jetzt auf Lücke.
4. In der Großansicht schienen die Figuren der Album-Kacheln durch. Jede Szene ist jetzt eine eigene Ebene.
5. Rückblick: Auszeichnungen und Teamnamen waren abgeschnitten, die Spalte „Gold“ auch. Spalten neu verteilt, Award-Zeile
   dreizeilig (Titel, Gewinner, Platz 2 und 3).
6. Album: Die Unterzeile lag über den Figuren, jetzt steht sie unter dem Bild. Die Kacheln zeigen den unteren Teil der Bühne größer.
7. Ein Porträt fehlte (Jump & Slash, die Datei heißt `jump-slash.jpg`). Das Datenskript sucht den Dateinamen jetzt nach.

Bekannte Grenzen des Mockups: Die Bildunterschrift des Meisters braucht bei 14 Spielern zwei Zeilen. Figuren mit Flügeln
überlappen ihre Nachbarn leicht, wie auf einem echten Gruppenfoto. Die Bühnen haben eine andere Pixeldichte als die Figuren
(Kulisse etwa vierfach, Figuren etwa dreifach vergrößert).
