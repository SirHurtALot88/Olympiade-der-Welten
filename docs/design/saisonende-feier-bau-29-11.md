# Saisonende-Feier, Rückblick und Erinnerungsfotos: Bau und Abgleich (29.11.)

Vorlage: `public/mockups/saisonende-feier-29-11.html` mit `daten.js`, Erklärung `docs/design/saisonende-feier-29-11.md`, Bilder der Vorlage
`docs/design/saisonende-feier-29-11/`. Chris am 29.11., wörtlich: „Die Meisterfeier kann von mir aus automatisch öffnen. Und der Meister bekommt das Foto
und fehlende Figuren werden jetzt erstmal noch nicht ergänzt.“ Dazu die Empfehlung aus dem Mockup (alte Fotos zeigen eine Figur, sobald es sie gibt), der er nicht
widersprochen hat.

## 1. Was gebaut ist

| Teil | Wo | Inhalt |
|---|---|---|
| Regel | `lib/feier/feier-regel.ts` | Stempel `seasonState.feierRegel = { seasonId, regel }`, Abfrage nur `feierAktiv(gameState)`, Rückweg `OLY_FEIER=aus`, Notbremse `aus-sofort` (nur Server, in `docker-compose.yml` und `.env.example`) |
| Datensatz | `lib/feier/feier-typen.ts`, `erinnerungsfoto.ts` | `ErinnerungsFoto` (Slugs, Plätze, Ränge, Punkte, Requisiten), Aufstellungsregel `v1` aus dem Mockup, rein und ohne Zufall |
| Quelle | `lib/feier/feier-spielstand.ts` | Zwei Wege zum selben Datensatz: im Saisonabschluss (`createSeasonSnapshot`, Feld `erinnerungsfotos` am Schnappschuss) und live direkt nach dem letzten Spieltag |
| Ansicht | `lib/feier/feier-ansicht.ts` | Welche Saison feiert, Rückblick-Zeilen (aus `baueHistorieSaisons`), Auf- und Absteiger, beste Spieler, Medaillenspiegel (aus `seasonState.medaillenVergabe`) |
| Gesehen | `lib/feier/feier-gesehen.ts`, `POST /api/season/feier-gesehen` | Marke je Besitzer in `seasonState.feierGesehen[ownerId]`, hinter `authorizeServerRoomWrite` (Aktion `feier_gesehen`) |
| Auto-Öffnen | `lib/feier/use-feier-auto-oeffnen.ts` | Einmal je Manager und Saison, nie mitten in Arena, Bühne oder Einsatzliste |
| Seite | `app/foundation/saisonende-feier/` | `SaisonendeFeier.tsx` (Feier, Rückblick, Album), `FeierSzene.tsx` (eine Zeichenfunktion), `saisonende-feier.css` (Präfix `sfe-`) |
| Ansichten der Shell | `saisonFeier`, `erinnerungsfotos` | `saisonFeier` hängt am Saisonstand, `erinnerungsfotos` ist ein vierter Reiter der Historie (neben Saison-Archiv, Transfers, Ewige Tabelle, Rekorde) |
| Figuren-Fußabdruck | `data/generated/figuren-fussabdruck.json`, `scripts/baue-figuren-fussabdruck.py` | Sichtbarer Bereich der Standpose je Figur (366 Figuren, 10 kB), damit die Szene jede Figur auf die Fußlinie stellt. Nur gelesen, nichts bestellt |

**Keine neue PixelLab-Generation.** Alle Bühnen, Requisiten und Effektblätter lagen seit dem 24.11. unter `public/sprites/feier/`.

## 2. Auslegung der Entscheidungen

1. **Automatisch öffnen.** Sobald die laufende Saison durch ist (`isSeasonComplete`, also nach dem letzten Spieltag und vor dem Saisonabschluss) und
   die Feier-Regel der Saison „an“ ist, öffnet sich die Ansicht `saisonFeier` einmal von selbst, für jeden menschlichen Manager einmal. Sie ist
   überspringbar (jeder Reiter und jeder Schienenpunkt wechselt weg) und ändert nichts am Ablauf: kein Schritt, den alle bestätigen müssen. „Gesehen“
   steht je Besitzer im Spielstand (`seasonState.feierGesehen`), geschrieben wird nur über die Route mit `authorizeServerRoomWrite`; öffnet sie sich
   für Franky, öffnet sie sich für Chris trotzdem noch einmal. Mitten im Spiel (Arena, Bühne, Einsatzliste) wartet sie, bis der Manager die Ansicht
   verlässt. Danach liegt sie im Album. Delegierte oder abwesende Manager halten nichts auf.
2. **Fotos.** *Jeder Meister* (Liga 1 und Liga 2) bekommt sein Foto: die Siegerehrung mit Pokal bzw. Schale, der Meister mit dem ganzen Kader, Platz 2
   und 3 als Abordnung der fünf PP-besten Spieler. *Zusätzlich* bekommt jedes menschliche Team sein Mannschaftsfoto (Chris, Franky, Ramona je eines),
   egal auf welchem Platz. Das war im Auftrag nicht ganz eindeutig („das Mannschaftsfoto des eigenen, menschlichen Teams bleibt zusätzlich erhalten“ gegen
   „jeder Meister bekommt sein Foto“). Ausgelegt habe ich es als **Meister-Fotos plus die Fotos der menschlichen Teams**: Ein Meister bekommt die Siegerehrung auch dann,
   wenn er ein KI-Team ist; ein menschliches Team bekommt sein Mannschaftsfoto auch dann, wenn es nicht Meister ist. Wer als Mensch Meister ist, hat beide
   (die Siegerehrung und sein Mannschaftsfoto mit Pokal). Im Album steht das eigene Mannschaftsfoto vor den Mannschaftsfotos der anderen Menschen.
3. **Fehlende Figuren.** Nichts wird nachbestellt und nichts ergänzt. Wer keine PixelLab-Figur hat, steht als Porträt-Aufsteller im Bild (Porträt im Rahmen auf einem
   Stab, wie im Mockup). Die Feier sagt es offen („Aufsteller = Spieler ohne PixelLab-Figur“, Balken „n mit Figur / m als Aufsteller“).
4. **Alte Fotos.** Gespeichert wird ein Datensatz, kein Bild. Der Datensatz hält Slug, Name, Saison-PP, Einsätze und Platz jedes Spielers, **nicht**, ob er
   damals eine Figur hatte. Gezeichnet wird mit dem **aktuellen** Figuren-Index (`figurFussabdruck(slug)`): bekommt ein Spieler später eine Figur, steht sie im
   alten Foto an seinem Platz, der Aufsteller verschwindet. Der Platz (vorn oder hinten) ist beim Speichern festgelegt und bleibt; eine nachträglich große Figur
   wird beim Zeichnen kleiner skaliert (Canvas ab 128), wie in der Feier selbst. Die Aufstellungsregel steht als `regel: "v1"` im Datensatz.

## 3. Der Datensatz

Je Foto ein Eintrag in `seasonSnapshots[].erinnerungsfotos[]` (im Browser über die Kurzfassung `foundationSeasonHistory[].erinnerungsfotos`). Er entsteht im
Saisonabschluss, in `buildSeasonSnapshotRecord`, also vor dem Kaderumbau der neuen Saison und über denselben Weg wie `seasonAwards`. Er ist **idempotent**:
liegen die Fotos einer Saison schon im Archiv, bleiben sie, wie sie sind (auch bei einem späteren Neubau des Schnappschusses); ein Fehler beim Bauen reißt den
Schnappschuss nie mit.

```json
{ "id": "foto__season-1__team-<teamId>", "v": 1, "regel": "v1", "saison": "season-1", "nr": 1, "art": "mannschaftsfoto", "liga": 2,
  "buehne": "buehne-liga2",
  "gruppen": [ { "team": "<teamId>", "code": "D-P", "name": "Death Peaches", "rang": 3, "punkte": 45, "k": 0.86,
                 "figuren": [ { "s": "sunny", "n": "Sunny", "pp": 31.8, "e": 16, "x": -19, "y": 214, "r": 0 }, … ] } ],
  "requisiten": [ { "bild": "awards/meister-bronze", "x": 0, "y": 221, "b": 27 }, … ], "aufstieg": true }
```

Gegenüber dem Mockup stehen Name, PP und Einsätze je Figur mit im Datensatz (`n`, `pp`, `e`) und das Team-Kürzel und der Team-Name (`code`, `name`):
Bildunterschrift und Hover-Tafel müssen auch dann stimmen, wenn der Spieler später gegangen ist. Das macht ein Foto rund 60 Byte je Figur größer, ein
Mannschaftsfoto mit zehn Spielern bleibt unter 2 kB (Test). Gemessen im echten Saisonabschluss auf der Wegwerf-Kopie: Siegerehrung Liga 1 1837 Byte,
Siegerehrung Liga 2 2145 Byte, die zwei Mannschaftsfotos 974 und 1037 Byte, zusammen rund 6 kB je Saison (ein PNG derselben Szene hätte mehrere hundert kB).

**Stempel nach Muster:** neues Spiel ab Saison 1 (`stempleFeierBeimAnlegen`), laufender Spielstand ab dem nächsten Saisonwechsel (die Lade-Migration
`stempleFeierNachLaden` schreibt für die laufende Saison „aus“ fest, `preseason-workflow-service` setzt „an“ für die Folgesaison), Rückweg `OLY_FEIER=aus`
(`aus-sofort` als Notbremse), Abfrage nur über `feierAktiv`.

## 4. Mehrspieler

- Das Betrachter-Team ist `activeManagerTeamId` (nie „das erste menschliche Team“); Kopf, „Dein Team“, die Hervorhebung in den Tabellen und das vorgewählte
  Mannschaftsfoto hängen daran. Die Siegerehrungen sind für alle dieselben.
- „Gesehen“ je Besitzer, geschrieben über `POST /api/season/feier-gesehen` (`authorizeServerRoomWrite`, Aktion `feier_gesehen`, frisch vom Server gelesen,
  nur menschliche Teams, idempotent). Getestet in `tests/feier-gesehen-route.test.ts`.
- Niemand wartet: die Feier ist eine Ansicht, kein Schritt.

## 5. Abgleich mit dem Mockup

Aufnahmen aus der **echten App** (Dev-Server gegen eine Wegwerf-Kopie, Auto-Export aus), bei 1920×1080, 2560×1440 und 1710×1112, jeweils neben dem Mockup-Bild.
Die Wegwerf-Kopie ist ein neues Spiel mit Liga-Draft und einer vollständig simulierten Saison (`scripts/baue-feier-wegwerfkopie.ts`); der Saisonabschluss
lief über den echten Weg (`runLocalSeasonCompletion`), die Erinnerungsfotos entstanden im Schnappschuss. Chris (Black Panthers, Liga 1) und Franky
(Armageddon Aftermath, Liga 2) sind dort menschliche Teams. Es wurde nie in einen echten Spielstand geschrieben.

### 5.1 Bilder

Alle Dateien liegen in `docs/design/saisonende-feier-bau-29-11/`. `paar-<Ansicht>-<Breite>.png` zeigt links das Mockup, rechts die App (1920 und 2560),
`app-<Ansicht>-<Breite>.png` die App allein (1920, 2560, 1710).

| Ansicht | App | Paar Mockup / App |
|---|---|---|
| Siegerehrung Liga 1 | `app-feier-liga1-*.png` | `paar-feier-liga1-*.png` |
| Siegerehrung Liga 2 | `app-feier-liga2-*.png` | `paar-feier-liga2-*.png` |
| Mannschaftsfoto (eigenes Team) | `app-feier-mannschaftsfoto-*.png` | `paar-feier-mannschaftsfoto-*.png` |
| Rückblick | `app-rueckblick-*.png` | `paar-rueckblick-*.png` |
| Album in der Historie | `app-album-*.png` | `paar-album-*.png` |
| Großansicht | `app-album-gross-*.png` | `paar-album-gross-*.png` |
| Live-Stand (direkt nach dem letzten Spieltag, ohne Schnappschuss, öffnet sich von selbst) | `app-live-*.png` | |

### 5.2 Abgleichsliste (drin / angepasst / fehlt)

| Mockup-Feature | Stand | Anmerkung |
|---|---|---|
| Siegerehrung je Liga, Meister mit ganzem Kader, Platz 2 und 3 als Abordnung | drin | Aufstellungsregel `v1` 1:1 portiert |
| Banner mit Wappen im Lorbeerkranz, Titel, Team, Liga, Saison, Punkte | drin | |
| Pokal (Liga 1), Schale (Liga 2), Emblem Platz 2 und 3, Scheinwerfer | drin | |
| Konfetti, Feuerwerk, Hüpfer, „Feier abspielen“ | drin | Effektblätter vom 24.11., bewegungsarm: still |
| Mannschaftsfoto | angepasst | jedes menschliche Team, Fotowahl-Chip je Foto, eigenes zuerst |
| Bildunterschrift „Hinten / Vorn v. l.“, Hover mit Name, Team, PP, Einsätze | drin | |
| Aufsteller für Spieler ohne Figur | drin | alte Fotos zeigen die Figur, sobald es sie gibt |
| Szene füllt die linke Spalte | angepasst | die App hat Shell-Kopf und Band: die Bühne passt sich Höhe und Breite an (Seitenverhältnis 1,66), Ränder links und rechts |
| Porträt-Leiste bei schmalem Bildschirm | angepasst | nur die 7 PP-Besten statt 14 (eine Zeile) |
| Rechte Spalte: Podest, drei Teams, eigenes Team, „Wer im Bild steht“ | drin | |
| „erwartet n.“ / Erwartungsrang | angepasst | „Start n.“ und Platzgewinn aus dem eingefrorenen `startplatz` des Schnappschusses (Frage 6 des Mockups bleibt offen) |
| Vorstand (Vertrauen, Freigabe) | angepasst | live „vorläufig“, Freigabe erst nach dem Saisonabschluss |
| Rückblick: zwei Abschlusstabellen, sortierbar | drin | Spalte „Erw.“ ersetzt durch „±“ gegen den Start; Spalten breiter, damit Teamnamen seltener gekürzt werden |
| Auszeichnungen MVP und beste Spieler je Farbe | drin | aus der Spielerliste der Saison |
| Spieler des Spieltags, Beste Einzelwertung, Most Improved Player | fehlt | Platz „Katalog folgt“; kommt mit PR #1793 (Awards), die noch nicht auf main ist |
| Auf- und Absteiger | drin | |
| Medaillenspiegel | drin | aus `seasonState.medaillenVergabe`, beste 8, sortierbar; ohne Buchung ehrlicher Hinweis |
| Dein Team (Kasse, Kaderwert, Ränge, Bester Spieler) | drin | |
| „Der Vorstand“-Satz (Beispiel-Text) | angepasst | „Fazit der Saison“ aus Fakten (Aufstieg, Start, Endplatz, Freigabe), nichts erfunden |
| Album: Wand je Saison, Datensatz rechts, Großansicht | drin | neueste Saison zuerst, Kacheln in natürlicher Höhe |
| Platzhalter „entsteht am Saisonende“ | fehlt | bei mehreren menschlichen Teams nicht eindeutig |
| Beispiel-Marken, graue Mockup-Leiste, Franky-Umschalter | entfallen | in der App wirkt der aktive Manager (`activeManagerTeamId`) |

Korrekturschleife (selbst angesehen): (1) Bühne füllte die ganze Höhe, Bildunterschrift unsichtbar: jetzt Zelle mit Seitenverhältnis. (2) Porträt-Leiste bei 1710
zweizeilig abgeschnitten: eine Zeile. (3) Medaillenspiegel mit 16 Zeilen unlesbar, Karte „Dein Team“ unten abgeschnitten: 8 Zeilen. (4) Album-Kacheln in
Zeilenhöhe gestreckt: natürliche Höhe. (5) Betrachter der Kopie war ein KI-Team: Wegwerf-Kopie korrigiert, URL-Parameter `team`.
Kein Seitenscroll bei allen Aufnahmen (gemessen), keine fehlenden Bilder. Einzige Ellipsen sind lange Teamnamen in Tabellen (mit Hover-Titel).
Die Aufnahmen `app-franky-*` und `app-live-*` entstanden, während der Dev-Server noch kompilierte (Bühnenbilder teilweise noch nicht geladen); sie belegen Sicht
des zweiten Managers und den Live-Stand (Daten, Auto-Öffnen), nicht die Optik.

## 6. Prüfungen

- `npx tsc --noEmit -p tsconfig.next.json`: grün.
- Neue Tests: `tests/saisonende-feier.test.ts` (21), `tests/saisonende-feier-seite.test.tsx` (4), `tests/feier-gesehen-route.test.ts` (4): alle grün.
- Quelltext-Wächter: 178 von 180 Dateien grün; rot `arena-kulisse-motor` (kein passender Chromium lokal) und `basketball-puste-regel` (Zeitüberschreitung unter Last, nicht berührt).
- Saisonwechsel auf der Wegwerf-Kopie: `scripts/pruefe-saisonwechsel-stempel.ts` gibt es auf main nicht, deshalb `scripts/e2e-saisonende-am-save-abbild.ts` (alle Prüfungen bestanden) und der echte Abschluss (`runLocalSeasonCompletion`: 4 Fotos im Archiv) sowie ein voller Saisonwechsel der Simulation (`feierRegel` der Folgesaison „an“, Fotos bleiben im Archiv).
- Wertungs-Fingerabdruck: GESAMT `e27ce647f22b (93)`, unverändert (Engine und `lib/resolve` nicht berührt).

## 7. Was fehlt

- Awards-Katalog (PR #1793) in der Feier: Platz „Katalog folgt“ ist da, die Konflikte in `season-snapshot-service.ts` und `foundation-season-history-projection.ts` sind klein.
- Album über mehrere Saisons in Bildern: die Kopie hat eine Saison (der Code sortiert neueste zuerst und scrollt in sich).
- Frage 6 (eingefrorener Erwartungsrang), „Als Bild speichern“ (Frage 5) und die Ehrung der Besten (Frage 8) bleiben offen.
