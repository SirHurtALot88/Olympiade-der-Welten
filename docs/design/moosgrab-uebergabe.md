# Übergabe an den Age-of-Fantasy-PM: Moosgrab und Kartenschmiede

Stand 13.12.2026. Ersetzt als Einstieg `docs/KAMPAGNEN_UEBERGABE.md` (Stand 13.10.). Die alte Datei bleibt
lesenswert für Regelwerk, Audio-Regeln und den Weg von der Mini zur Karte, ist bei Map 3–5 aber überholt.
Sprache mit Chris: Deutsch.

Achtung: Dieses Dokument ist für den Spielleiter geschrieben und enthält alle Wendungen der Kampagne.
Nichts davon gehört in Vorlesetexte, Cues oder sichtbare Kartennamen.

## 1. Worum es geht

Chris spielt mit Freunden (u. a. Franky, Ramona) **OPR Age of Fantasy Quest** mit selbst bemalten Minis.
Chris ist der Spielleiter, die anderen spielen die Heldengruppe. Am Tisch läuft ein Laptop als Spielleiter-Schirm.

- **Kartenschmiede**: Kartenbauer und Spielleiter-Werkzeug auf der Olympiade-Seite, hinter dem Login:
  https://olympiade.duckdns.org/kartenschmiede (Hetzner-Server, siehe `CLAUDE.md`).
  Reiter: Karten, Datenbank, Gruppe, Szenarien, Regeln und **Spielen**.
- **Moosgrab**: die erste Kampagne, fünf Maps, alle im Reiter „Spielen“ spielbar und live.
  Ein Dorf am alten Wald, Menschen werden zu Pilzwesen. Ab Map 4 bekommt die Fantasy Risse, Map 5 ist ein
  Sci-Fi-Chaos-Finale.

## 2. Alle Dokumente und Quellen

### Im Repo

| Dokument | Wofür |
|---|---|
| `docs/design/moosgrab-uebergabe.md` | Dieses Dokument: Einstieg, Stand, offene Punkte |
| `docs/KAMPAGNEN_UEBERGABE.md` | Erste Übergabe (13.10.): Regelwerk am Tisch, Suno-Regeln, Szenario-Format, Mini→Karte, alte offene Fragen |
| `docs/design/moosgrab-spielmodus-konzept.md` | Konzept des Reiters „Spielen“: Vorbilder (Mansions of Madness, Descent, Foundry, Ink …), Leitprinzipien, **Leitlinien von Chris (14.10.)**, Balancing, **Deckung (08.11.)**, Datenmodell, Flags Map 1 → 2 |
| `docs/design/moosgrab-spielmodus-layout.md` | Layout für Chris' 15-Zoll-Laptop (1470 × 830): Zonen, Kopfleiste, Schrittkarte, NPC-Schublade, Log |
| `docs/design/moosgrab-balancing-und-gegner.md` | OPR-Balancing je Stufe, Punkte je Kampf und Map, **Gegnerliste mit Mini-Vorschlägen** |
| `docs/design/moosgrab-besetzung.md` | Welche Minis gebraucht werden, Rolle für Rolle (Stand 13.10., Zahlen teils älter als die Gegnerliste) |
| `apps/kartenschmiede/LIESMICH.md` | Dateiübersicht der Kartenschmiede |
| `apps/kartenschmiede/werkbank/LIESMICH.md` | Werkbank: Karten, die auf ihr Bild warten |
| `apps/kartenschmiede/comfyui/LIESMICH.md` | Lokaler Weg vom Mini-Foto zum Artwork (ComfyUI) |
| `CLAUDE.md`, Abschnitte „Der Server …“ und „CI-Weiche für Moosgrab / Kartenschmiede“ | Server, Live-Test-Login, CI-Weiche |

### Außerhalb des Repos

- **Kampagnenbibel**: Chris' Claude-Docs-Dokument, privat:
  https://claude.ai/code/artifact/47fabd6b-4f74-42cd-8173-7f737e4fa04d
  Reiter: Kampagnenbibel (Überblick, Wahrheit, Bogen, Regeln, Figuren, Gelände, Audio), Map 1, Map 2, Suno-Cues.
  **Nur lesen, nie bearbeiten.** Kommst du nicht heran, Chris um Zugriff bitten.
  Map 3–5 stehen dort nicht ausgeschrieben; die Quelle dafür sind die Map-JSONs.
- **Regelquellen und Ideengeber:**
  - OPR Age of Fantasy und Age of Fantasy Quest: Grundregeln, Punkte, Wellen nach Stufe, Deckung.
  - Warhammer Quest: Blackstone Fortress: 4 Aktionswürfel.
  - Warhammer Quest Dunkelwasser: Verhaltenswürfel, „befallen statt tot“. Das Regelwerk selbst wurde nicht übernommen.
  - Epic Encounters (Steamforged, D&D 5e), am 08.11. angeschaut. Übernommen wurde nur die Deckungsregel.
    Die „Hort-Aktion“ deckt Map 5 mit dem Ausatmen schon ab. Bossphasen merken wir uns für später (Abschnitt 8).
- **Werkzeuge bei Chris:**
  - Suno für die Audio-Cues.
  - ChatGPT bzw. Gemini für Kartenbilder, mit dem Mini-Foto als Vorlage.
  - Geländesymbole kommen von game-icons.net (CC BY 3.0).

## 3. Stand der Kampagne

| Map | Titel | Ton, Dauer, Tisch | Kern | Kämpfe und Boss |
|---|---|---|---|---|
| 1 | Der kranke Waldrand | Horror, Rettung · 2,5 h · 60 × 60 | Sporenuhr, drei Suchmarker, die Quelle. Die Frau (Lene) retten, sie wird trotzdem zur Erblühten. | Sporenlinge, Boss **Die Erblühte** (130 P.). Danach Cue 01B-5 mit dem Kupferanhänger. Keine Rast. |
| 2 | Die Kapelle ohne Priester | Stille, Rollenspiel · 2,5 h · 60 × 60 | Lärm-Leiste, Geduld, Mutter Hedda in der Krypta. Rast in der Krypta (einmal ganz heilen). | Zuckendes Grab, die drei stehen auf, die Gemeinde. Kampf nur bei Lärm oder Glocke. |
| 3 | Das Dorf bei Nacht | Schleichen, Misstrauen, Häuserkampf · 3 h · 60 × 60 | Brunnen öffnen; Überlebende in den Keller (Frau mit Kindern, Wirtin, Junge). Folgen aus Map 2. | Familie Harm, Gemeinde, Boss **Der Schmied** (125 P.). |
| 4 | Unter dem Brunnen | „Fantasy bekommt Risse, absichtlich zu viel“ · 2 h · 60 × 60 | Wurzelgänge werden zu Metall. Vier Runden nach dem Erwachen durchhalten oder durch den Schacht. Fundstücke: Erkennungsmarke, Protokoll, Probe, tote Probe. | Leere Rüstungen, **Der Gelehrte** (110 P.). Der Verwundete ist Verbündeter. |
| 5 | Das Herz von Moosgrab | Chaos-Finale, dann Flucht · 3 h · 120 × 80 | Drei Adern durchtrennen, die Glut überladen, lebend den Schacht hinauf. Kampagnenende. | Boss **Der Rufer** (175 P.) mit dem Gelehrten, Rüstungen und Kleinvieh. Danach Flucht vor dem **Glutleib** (190 P.). |

Map 1 bis 5 übernehmen ihre Folgen automatisch über Flags und Leisten im Spielstand. Die Atemzug-Leiste
läuft über die ganze Kampagne.

## 4. Wahrheit und Wendungen (nur Spielleiter)

- **Hintergrund:** Vor etwa 40 Jahren stürzte eine Forschungsstation „als Stern“ in den Wald. Sie züchtete ein
  Pilzgeflecht als lebende Waffe. Das Dorf baute den Brunnen auf das zugeschüttete Loch. Das Geflecht lernt
  erst Tiere, dann Menschen, dann Namen. Daher die Namensregel mit Sporenpunkten.
- **Thousand-Sons-Wendung (Map 4/5):**
  - Die „Gestalten in Rüstungen ohne Nähte“ sind leere Rüstungen. Als Minis dienen Rubric Marines.
  - Der Gelehrte und der Rufer sind Zauberer. Als Minis dienen Thousand-Sons-Sorcerer.
  - Der Verwundete aus Map 4 ist der eine **Überlebende** (Space Marine, 145 P.). In Map 5 kämpft er mit,
    und seine Punkte zählen zur Gruppe (`verbuendeteZaehlen`).
  - Lebt der Gelehrte nach Map 4 noch, steht er im Finale am Herz.
- **Hedda hat weiche Handlungsrüstung.** Beim letzten Treffer stirbt sie nicht. Die Kerze geht aus, und sie
  flieht durch den Gang zum Eiskeller (`hedda_geflohen`). Nur wer ihr bewusst nachsetzt (Taste N), tötet sie.
  In Map 3 zeigt sie sich an der Luke des Eiskellers und sagt nur noch einen Satz. Die Wirtin traut den
  Helden dann nicht.
- **Finale (Map 5):**
  - Map 5 rechnet eine Stufe härter als gewählt (`stufePlus: 1`).
  - Vor dem Durchbruch gibt es eine letzte Rast im Schacht: alles heilen, Atemzug +1.
  - Solange der Rufer steht, lässt sich die Glut nicht überladen. Fällt er, werden die Rüstungen ruhig.
  - „Ausatmen“ ist die Hort-Aktion des Herzens.
  - **Wer hält die Glut:** Lebt der Überlebende, bleibt er (oder ein Held an seiner Stelle). Sonst bleibt ein
    Held, oder die Gruppe nimmt die **kurze Lunte** (alle rennen, vier Runden).
  - Bei der Flucht kommen keine neuen Wellen. Nur der Glutleib kriecht aus der Glut, langsamer als die Helden.
  - **Umkehren** beim Durchbruch: kein Kampf, das Bad Ending.
  - Zwei Gerettete aus Map 3 bedeuten in Map 5 das Seil.

## 5. Feste Entscheidungen von Chris (nicht neu verhandeln)

**Kampagne und Gruppe**
- Keine feste Heldengruppe. Audio und Texte sagen „ihr“, nie einzelne Heldennamen. Gegner können später
  Gefährten werden.
- Gleiche Regeln für alle Spieler, keine Einsteiger- oder Profi-Varianten.
- Keine Spoiler (Abschnitt 9).

**Leitlinien vom 14.10. (gelten für jede Map, Details im Spielmodus-Konzept)**
- Aufgebaut wird nur, wenn gekämpft wird. Story-Orte erzählt Chris.
- Keine Fragen an Chris, was in der letzten Map war. Die App zieht alles aus dem Spielstand
  (`folgen`, `beimStart`).
- Geplant wird auf Normal: 50 % der Heldenpunkte, Bezug 340 Heldenpunkte. Ein Kampf startet höchstens mit
  einer Welle, der Rest kommt als Nachschub.
- Rast nach OPR: nach jeder Map 3 Wunden und 3 Power. Ganz heilen nur an einem sicheren Ort, einmal.
- Aufträge verraten nichts. Sporenpunkte haben ein Gesicht. Beute landet beim Helden und lässt sich
  weitergeben.

**Balancing (14.10.)**
- Die Stufe vom Abendbeginn gilt für jeden Kampf: 25 / 50 / 75 / 100 % der Heldenpunkte
  (Leicht / Normal / Schwer / Albtraum).
- Die Werte der Gegner bleiben, nur die Anzahl ändert sich. Bosse und Story-Gegner stehen auf jeder Stufe.
- Chris sieht keine Lücke bei den Schwierigkeitsgraden (08.11.). Keine neuen Stufen bauen.

**Deckung (08.11.)**
- +1 auf den Verteidigungswurf gegen Beschuss, wenn das Ziel in oder hinter Deckung steht. Nicht stapelbar.
- Im Nahkampf zählt Deckung nicht.
- Hinter Gelände, das die Sicht blockiert, kann man nicht schießen.
- Gilt für beide Seiten. „Zielsuchend“ und „Ignoriert Deckung“ heben sie auf.
- Die Regel steht im Lage-Fenster und in der Gelände-Legende.

**Regelwerk am Tisch** (Details in `docs/KAMPAGNEN_UEBERGABE.md`)
- 4 Aktionswürfel, Fähigkeitsstufen 0–3, Schicksalswürfel.
- Initiative abwechselnd wie in OPR.
- Gegner-Verhaltenswürfel mit ruhiger und wütender Tabelle.
- Seit #1281 heißt es LP statt Zäh.

**Karten**
- Keine Karten auf Verdacht. Jede Karte entsteht aus einer Mini, die Chris bemalt und zeigt.
- Rollen in der Kartenschmiede: nur Held und Gegner.
- Rahmen und Stufe hängen fest an den Punkten.
- Gegner als Postkarte quer, Helden als Heldenbogen A4.

## 6. Technik

- **Motor:** `apps/kartenschmiede/spiel-motor.js` (Plain JS, ohne DOM, getestet). Er spielt einen Schrittgraphen
  ab: Bedingungen `wenn`, Flags, Leisten, Runden, Ereignisse, Antwortwahl, Gegner mit verdeckten
  Zustandsstufen, Verbündete, Nachschub, Rückgängig.
- **Oberfläche:** `apps/kartenschmiede/spiel.js`. Tasten:
  - Leertaste weiter, Backspace zurück
  - 1–4 Antwort, R Runde, A Cue
  - Tab, + und − für die Gegner
- **Maps:** `apps/kartenschmiede/kampagnen/moosgrab/map1.json` … `map5.json`.
  - Wichtige Felder: `lage`, `auftraege`, `leisten`, `flags`, `audio`, `figuren`, `gegner`, `fog`,
    `rundenende`, `ereignisse`, `schritte`, `beimStart`, `heldenInfo`, `stufePlus`,
    `verbuendeteZaehlen`, `budgetFrei`.
  - Eine neue Map kommt in `SPIELMODUS_MAPS` in `lib/kartenschmiede/seite.ts`.
- **Gelände und Szenarien:** `apps/kartenschmiede/szenarien.js` (`ARTEN`, `GELAENDE`).
- **Regeln und Punkte:** `apps/kartenschmiede/regeln.js` (`punkte`, `preisVon`, `simuliere`, `balanceTest`).
- **Katalog:** `apps/kartenschmiede/katalog.js` (`GRUNDBESTAND`). Regeltexte nur mit bekannten Symbol-Kürzeln
  (`{A2}`, `{DS1}`, `{P1}` …).
- **Ablage auf dem Server:** Karten, Gruppen, Szenarien, **Spielstände** und Audio liegen als Dateien unter
  `kartenschmiede/` im Volume `oly-data`. Routen in `lib/kartenschmiede/routen.ts`.
- **Prüfen vor jedem PR:**
  ```sh
  npx vitest run tests/kartenschmiede.test.ts
  npx eslint --quiet apps/kartenschmiede lib/kartenschmiede tests/kartenschmiede.test.ts --ignore-pattern "apps/kartenschmiede/vendor/**"
  npx tsx scripts/kartenschmiede-eigenstaendig.ts /tmp/ks.html
  ```
  Die Testdatei enthält unter anderem:
  - Spoiler-Prüfung aller Vorlese- und Ansagetexte
  - Balancing über alle fünf Maps (Normal höchstens 15 % über Budget, auf Schwer wächst jeder Kampf mit)
  - Zufallsläufe als Kette von Map 1 bis 5
  - CI-Weiche

  Die eigenständige HTML-Seite eignet sich für Browser-Tests mit Playwright (Chromium unter
  `/opt/pw-browsers/chromium`).
- **CI-Weiche (seit 18.10.):** Ein PR, der nur Kartenschmiede-Dateien ändert, fährt nur den Job
  `kartenschmiede` (etwa 4 Minuten) statt der ganzen Oly-CI.
  - Kartenschmiede-Dateien sind `apps/kartenschmiede/`, `lib/kartenschmiede/`, `tests/kartenschmiede*.test.ts`,
    `scripts/kartenschmiede-*` und `docs/design/moosgrab-*.md`.
  - Die Liste steht in `scripts/ci-nur-kartenschmiede.sh`.
  - Eine einzige Datei außerhalb, auch unter `app/`, startet die volle CI.
  - Neue Doku deshalb als `docs/design/moosgrab-*.md` anlegen.
- **Live-Tests:** Für Tests auf dem Server gibt es den Benutzer **Franky**. Das Passwort hat Chris, es
  gehört nie ins Repo.
  - Die Spielstand-Liste der Kartenschmiede teilen sich alle Benutzer.
  - Eigene Test-Spielstände danach löschen: `DELETE /api/kartenschmiede/spielstaende/<id>`, nur die mit
    `gespeichertVon: "Franky"`.
  - Chris' Spielstände nie anfassen.

## 7. Arbeitsweise mit Chris

- **Freigabe:** Kartenschmiede- und Moosgrab-PRs mergen, sobald die CI grün ist. Der Server baut jeden neuen
  `main`-Commit selbst (Auto-Deploy).
- PRs anderer Sessions nicht anfassen.
- Befehle für Chris immer **ohne** `#`-Kommentar am Zeilenende schreiben (zsh).
- `package-lock.json` und `next-env.d.ts` nicht mit committen. Sie ändern sich lokal durch `npm install`.
- **Szenario-Format, das Chris mag:**
  - Hauptziel, Nebenziel, Spezialregel, Belohnung, Folgen, Spielleiter-Hinweis.
  - Je Teil ein Spielleiter-Blatt: Auslöser, was sie sehen, Aktionstabelle, „weiter, wenn …“.
  - NPCs bekommen Kernsätze, Zusätze und „was sie nicht weiß“.
- **Audio-Cues (Suno):**
  - Jeder Track endet mit `[Church Bell Toll]`, der Anweisung, wörtlich „Ihr seid am Zug.“ und `[End]`.
  - Nach jedem `[Pause]` und jedem Geräusch-Tag den Sprecher-Tag neu setzen.
  - Kommen Cue-Texte von Chris, wortgleich mit den `audio`-Einträgen der Map abgleichen (zuletzt Map 1, #1279).
- **Von der Mini zur Karte** (ausführlich in `docs/KAMPAGNEN_UEBERGABE.md`):
  - Chris schickt Fotos. Daraus baust du Karte und Bild-Prompt und legst beides in die Werkbank
    (Status „wartet auf Bild“).
  - Kommt das Bild, wandert es nach `assets/`, `BILDER` und `VORLAGEN`. Die Karte geht als JPG an Chris.
  - **Lehren für Bild-Prompts** (#1281):
    - filmische Szene statt Mini-Optik, Hochformat 4:5
    - Geschlecht und Körperform der Mini übernehmen
    - keine dazuerfundenen Waffen, matte Oberflächen
- Kampagnenstand mit Chris an seinen Live-Abenden ausrichten. Seine In-Game-Meldungen landen auf dem Branch
  `bug-reports` (siehe `CLAUDE.md`).

## 8. Offen

1. **Cue-Texte:**
   - 01B-4A „Die Frau aus den Wurzeln“ liegt nur bei Suno. Optional: ohne Track spielt Chris die Frau live.
   - Von 01B-5 „Was von ihr blieb“ steht nur eine Notiz in `map1.json`.
   - Beide einfügen, wenn Chris die Texte schickt.
2. **Werkbank:**
   - „Pilzbrut von Moosgrab“ (3er-Trupp, 45 P.) wartet auf ihr Bild.
   - „Ritterin des Schwarzen Grals“ ist fertig.
3. **Minis für die Rollen:**
   - Viele Gegner laufen noch mit Platzhalter-Vorlagen (Gegnerliste, Spalte Miniatur).
   - Karten erst bauen, wenn Chris Fotos schickt; Werte bleiben, Name und Bild passen sich an.
4. **Bossphasen „im Hinterkopf“** (Chris, 08.11.): ein Boss mit zwei Phasen, etwa ab halben LP.
   Erst angehen, wenn ein Boss ohnehin überarbeitet wird.
5. **Alte offene Fragen vom 13.10.** Seither in keinem Dokument entschieden; vor einer Änderung Chris fragen:
   - Boss-Modus
   - Aktionswürfel zugleich als Zauberwurf
   - Befallene mit 3 und 2 Würfeln
   - Preise einiger Fähigkeiten (Liste in der alten Übergabe)
6. **Ideen aus dem Konzept, nie beauftragt:**
   - Spieleransicht auf einem zweiten Gerät
   - Szenario-Editor im Browser
   - Druck des Abendprotokolls
7. **Weitere Kampagnen:** Ob nach Moosgrab eine zweite Kampagne kommt, ist offen.
   Zusatzmissionen erzeugt der Reiter Szenarien schon (Schauplatz × Ziel × Komplikation).

## 9. Fallstricke

- **Spoiler-Wörter**, die in keinem Spieler-Text, Cue oder Kartennamen stehen dürfen:
  Station, Labor, Soldat, Myzel, Marine, Forschung, Experiment, Thousand, Rubric, Sorcerer, Reaktor.
  Der Spoiler-Test fängt einen Teil davon, aber nicht alles.
- **Entfernungen** am Tisch in Kartenbreiten und Kartenlängen, nicht in Zoll („Messen ohne Zollstock“).
- **Die Kampagnenbibel nie bearbeiten.**
- Ein veraltetes Server-Abbild sieht aus wie ein gültiger Stand. Vor Messungen auf Spielständen
  `npx tsx scripts/pruefe-spiegel-frische.ts` fahren (siehe `CLAUDE.md`).
