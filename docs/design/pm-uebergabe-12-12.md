# PM-Übergabe 12.12. (abends)

Für die neue PM-Sitzung (Opus). Die alte Sitzung wurde beendet, weil sie zu lang geworden war: Jede Antwort las rund 590.000 Tokens Verlauf, das waren heute 102 Mio. Cache-Lesen, am 07.12. sogar 750 Mio. **Diese Datei ersetzt den alten Verlauf.**

## Zuerst lesen (in dieser Reihenfolge)
1. `CLAUDE.md`, besonders „Regel-Wächter“ unter „Rollen der Modelle“.
2. `docs/design/spiel-bibel.md`: Spiel-Bibel, von Chris am 12.12. durchgesehen.
3. Diese Datei.
4. Nur bei Bedarf:
   - `docs/design/spiel-bibel-interview.md`: Chris' Antworten wörtlich.
   - `docs/design/pm-plan-08-12.md`: Rückstand und offene Punkte.
   - `docs/regeln/arbeitsweise.md`: Regeln vom 08.12. und Wächter.

## Arbeitsregeln (Chris, verbindlich)
- **Höchstens 5 Agenten gleichzeitig.** Der Wächter (`.claude/hooks/`) blockt.
- **Umsetzung immer Sonnet.** Opus und Fable nur mit `Modell-Grund:`-Zeile.
- Konzeptaufträge verweisen auf `docs/design/spiel-bibel.md`.
- **Konzepte zuerst, Balancing einmal am Ende.** In der Konzeptphase keine rho-, Pp- oder Dauer-Messläufe.
- **Aufnahmen bzw. Dev-Server immer nur ein Agent zur Zeit.** Drei gleichzeitig führten zu OOM bei ca. 13 GB, die Platte lief voll.
- **Grundregeln-Block für jeden Agenten:** `/tmp/claude-0/-home-user-Olympiade-der-Welten/e6571a3e-fed1-521c-a49f-0f3b2e7cb9a4/scratchpad/agent-grundregeln.md`. Der Scratchpad ist flüchtig. Fehlt die Datei, neu schreiben; Kern: Worktree mit Sparse ohne `docs/`, merge statt rebase, kein tsc lokal, Locks, Aufnahmen am echten Spielstand, Trailer, Draft-PR.
- **Jeder Bericht an Chris nennt den Verbrauch:** Agenten (Tokens, Anteil Sonnet/Opus/Fable) und PM selbst (neu und Cache-Lesen). Die Zahlen liefert `node scripts/pm-status.mjs`. PM-eigene Zahlen bis zum Wächter-Ausbau per Auswertung des eigenen Transcripts (`~/.claude/projects/…/<session>.jsonl`, `message.usage` je Tag summieren).
  - Chris' Anzeige stand bei 3 %, obwohl Agenten heute ca. 1,6 Mio. Tokens verbraucht hatten. Die Umrechnung 650 k ≈ 3 % ist also noch nicht geeicht. Chris nennt abends seine Prozentzahl.
- **Weckrufe sparen:** Auf PR-Ereignisse wie `subscription.created` und `ready_for_review` nicht reagieren. Nach der Fertigmeldung eines Agenten einmal gesammelt prüfen, nach dem Merge abbestellen.

## Offene PRs (Stand 19:00)
| PR | Inhalt | Stand | Nächster Schritt |
|---|---|---|---|
| #2107 | Arena-Steuerleiste oben, Impact-Leiste unten | Code fertig, Tests grün, **Kontaktbogen fehlt** | Aufnahmen-Agent läuft; danach mergen |
| #2108 | Wächter-Fix (Testdaten, Zählung, Tokens, Bereich) | CI lief | grün → mergen |
| #2109 | 4 Kommentatoren-Porträts (PixelLab, 4 Gen.) | CI lief | grün → mergen |
| #2110 | Kapitän (Profil, Captain-Wahl) | Build-Fix vom PM gepusht (doppelte Stempel-Zeile), **3 Aufnahmen fehlen** | Aufnahmen-Agent; CI; mergen |
| #2111 | Sponsoren-Sterne + Liga-Faktor (nur neue Spiele; GuV −0,3 C bei 1,0, −13 C bei 0,8) | **Overlap „Ziel Platz 2“ bei 2560** | Aufnahmen-Agent fixt; mergen |

- **Laufender Agent (Sonnet):** „Aufnahmen nachholen“, nacheinander #2111 → #2107 → #2110. Er nutzt die Worktrees `/home/user/wt-sponsor-bau`, `/home/user/wt-leiste` und `/home/user/wt-kapitaen-bau`. **Diese nach dem Merge löschen**, sie fressen Platte.
- **Platte:** 252 GB, beim letzten Check 6,8 GB frei. Alte `/tmp/abbild-*.sqlite` (je 229 MB) regelmäßig löschen.

## Entscheidungen von heute (nicht noch einmal fragen)
- **Interview fertig, Bibel abgenommen.**
  - 2,5D gilt für **alle 20 Disziplinen**, keine Altlasten. Das alte Gewichtheben wird komplett neu gebaut.
  - **Formel 1 ist Vorbild der Übertragung.**
  - Tabu ist nur der Standard (kein Rassismus u. Ä.).
  - KI-Schwierigkeitsgrade sind erwünscht, Konzept offen: bessere Entscheidungen, nie bessere Zahlen.
- **Kommentatoren:**
  - In der Kabine **Gorrak + Vex** für alle 20 Disziplinen.
  - In der Halle **Silas + Werbesprecher**, je 10 Disziplinen, als Hallensprecher (Einlauf, Siegerehrung, Sponsoren-Spots, Show-Disziplinen).
  - **Brutus raus.**
- **Stimmen** (Fish Audio, Modell `s3-pro-free` = 0 €, API-Schlüssel per Proxy, Header `Authorization: Bearer platzhalter`):
  - **Gorrak: `3b0b5d834e134b5ab7460ebb7676c72e`** („Stoic Orc Warrior“, Casting 5 Nr. 3, immer mit Ork-Filter; Chris 12.12. abends). Die frühere Stimme `a118a546…` ist verworfen.
  - **Vex: `d056e4cabd094165b66a1acd65e00cc0`** („Witch“, britisch, edel), immer `(sarcastic)`.
  - **Silas: `f7af7c05cc6042d8a8f90be8bb233044`** („Old Goblin“), mit Markern `(excited) (theatrical)`.
  - **Werbesprecher: `b6cd2532e0664256b56f776ccda2bcf9`** („Classic Radio DJ“).
  - Gefühls-Marker am Satzanfang funktionieren: `(sarcastic)`, `(angry)`, `(excited)`, `(sad)`, `(theatrical)`.
  - **Tempo für schnelle Ansagen: `prosody.speed = 1.15`.** 1,3 ist zu schnell.
  - ElevenLabs: Gratis-Konto per API gesperrt (Cloud-Proxy), Bibliotheksstimmen nur im Abo. Nicht weiterverfolgen.
- **Formulierungen (Chris, 12.12.):** Sprüche müssen sauber und idiomatisch auf Deutsch sein, keine wörtlich übersetzten englischen Wendungen. Negativbeispiel: „Amber trifft. Facecloak fällt. Überraschung: niemand.“ Jede Textbibliothek bekommt vor dem Vertonen eine Sprachprüfung.
- **Porträts:** Vex, Silas und Werbesprecher passen. **Gorrak wirkt zu jung** (kein graues Haar, kein abgebrochener Hauer). Neubestellung kostet 1 Generation: `scripts/pixellab-gm-portraets.py kommentator-neu gorrak-schaedelspalter`. Chris fragen.
- **Hörseiten:**
  - Demo-Szene: https://claude.ai/artifact/9yi5e2U7Br3LtGH81cgXv3
  - Casting 2: https://claude.ai/artifact/DSjRkN34FnxSoCEwsmgts6
  - Casting 3: https://claude.ai/artifact/Miwf7Mr1BqkPZ3Egeic6VZ
- **Wächter-Kontingent:** `.claude/pm/config.json` → `tageskontingent_tokens = 21,7 Mio.` (vorläufig, siehe oben).
- **Wöchentlicher Regel-Prüfer:** geplante Aufgabe sonntags 19:37 mit Sonnet, Funde gehen in die Verstoß-Liste.

## Nächste Schritte (in dieser Reihenfolge)
1. **PRs mergen**, sobald CI grün ist und die Aufnahmen da sind (#2108, #2109 sofort; #2111, #2107, #2110 nach dem Aufnahmen-Agenten). Worktrees aufräumen.
2. **Wächter-Ausbau (Sonnet):**
   - PM-Sitzung mitzählen (`transcript_path` aus dem SessionStart-Hook, je Tag neu und Cache getrennt, Anzeige „PM (Opus)“).
   - Fehlalarm des Vision-Wächters beheben: „Mockup-Abgleich“ in einem Aufnahme-Auftrag ist kein Konzept; die Wortliste schärfen.
3. **Namen einsprechen (Sonnet, 0 €):**
   - Gorrak und Vex sprechen alle Spieler- und Teamnamen, je zwei Betonungen (neutral, aufgeregt).
   - Ablage dauerhaft im Repo unter `public/audio/kommentar/namen/<stimme>/` mit Index-JSON. Größe prüfen (ca. 300 aktive Spieler + 32 Teams; Platzbedarf vorher schätzen).
   - Fair Use: in Schüben.
4. **Auf Chris' „Go“ warten** (gefragt, noch offen):
   - **Bereichs-Steckbriefe** `docs/bereiche/<bereich>.md` (je 1 Seite: Ziel, relevante Bibel-Leitplanken, Chris-Entscheidungen, Stand, Aufgaben, Dateien), dazu ein **Auftrags-Baukasten** `scripts/agent-auftrag.mjs` (Grundregeln + Steckbrief + Aufgabe).
   - Danach das **Kern-Konzept** mit Fable: Kampf- und Kontakt-Kern, 2,5D-Bühne und Kamera. Dann den Pilot TDM bauen.
5. **Wellen 2 und 3 der kleinen Positionen** (ohne Konzept):
   - Trainingstempo 1,5 inkl. Ausreißer +61
   - Shootout-Countdown
   - Time-Trial-Fokus und Scrollen
   - Solo/Team-Kennzeichnung in der Aufstellung
   - **Spieltagswertung „Beide Ligen“: Ergebnis (z. B. 3:0) immer zeigen**
   - Kader Drag & Drop und Pfeiltasten
   - Markierungen für Forderungen
   - Scouting-Farben auf den Restseiten
   - nurBattle-Stempellücke
6. **Danach laut Bibel-Reihenfolge:** Disziplin-Steckbriefe in 4 Gruppen (Fable) → Umbau Disziplin für Disziplin (Sonnet, 2,5D, Kontaktbogen) → Kommentar-System → Dreck-System → End-Balancing.

## Nachtrag 19:10 (nach Chris' Go)
- **Laufend bzw. fertig:**
  - Kern-Konzept (Fable): Ergebnis kommt als PR mit `docs/design/kern-konzept-12-12.md` und Mockup `public/mockups/kern-2-5d-12-12.html`. Chris vorlegen.
  - **Bereichs-Steckbriefe und Baukasten: PR #2114** (`docs/bereiche/`, `scripts/agent-auftrag.mjs`, `docs/regeln/agent-grundregeln.md`, Sichtprüfungs-Regel).
  - **Porträts v2 in PR #2109:** Gorrak alt und grantig, Silas untot. Chris hat sie gesehen.
  - **Namensprobe:** https://claude.ai/artifact/7e6LEZaXaSpoENX1caVKF1. Chris' Urteil abwarten, dann alle Namen einsprechen.
- **WICHTIG, Wächter nicht aushebeln:**
  - `scripts/agent-auftrag.mjs` aus #2114 schreibt ohne `--konzept` eine „neutrale Bibel-Zeile“ in den Auftrag, nur damit der Vision-Wächter nicht falsch anschlägt. Das schwächt den Wächter und widerspricht Chris' Vorgabe („schau dass niemand die Wächter bricht“).
  - **Richtig ist:** Nach dem Merge von #2108 die Wächter-Logik so ändern, dass nur Beschreibung und Abschnitt „Aufgabe“ auf Konzept- bzw. Mockup-Wörter geprüft werden, nicht der eingebettete Steckbrief und nicht das Wort „Mockup-Abgleich“. Danach die Notlösung aus `agent-auftrag.mjs` entfernen, mit Tests. #2114 erst danach bzw. zusammen mergen.
- **Neue Chris-Regel 12.12.:** Assets und sichtbare Änderungen erst nach eigener Sichtprüfung (Bild ansehen, im Spiel sauber) als fertig melden.

## Kommentartexte: wer schreibt sie (Vorschlag an Chris, 12.12.)
Der missglückte Satz „Überraschung: niemand“ stammte vom PM selbst (Opus) im Agentenauftrag, nicht von Sonnet. Das Problem war die fehlende Sprachprüfung, nicht das Modell. Vorgeschlagener Ablauf:
1. **Stilprobe durch Fable** (`Modell-Grund: kreatives Schreiben / Konzept`):
   - Ein Stil-Leitfaden je Figur mit Ton, Wortschatz und Do/Don't, dazu gute und schlechte Beispiele.
   - Dazu ca. 40 Mustersätze (Gorrak, Vex, Silas, Werbespot) zu typischen Ereignissen.
2. **Chris bewertet die Muster** (gut, schlecht, warum). Das ergänzt den Leitfaden.
3. **Sonnet schreibt die Masse** nach Leitfaden und Mustern.
4. **Sprachprüfung jeder Zeile** gegen den Leitfaden (idiomatisches Deutsch, keine Anglizismen-Übersetzung, Pointe sitzt) durch einen getrennten Prüf-Agenten (Fable oder Opus), dazu Stichproben durch Chris. Erst dann vertonen.

## Offene Fragen an Chris
- Go für Steckbriefe, Baukasten und Kern-Konzept?
- Gorrak-Porträt neu bestellen (1 Generation)?
- Name für den Werbesprecher?
- Abends die aktuelle Prozentzahl für die Eichung.

## Nachtrag 19:40 (Chris' Entscheidungen)
- **Silas:** Porträt v3b (knochenbleich, goldene Augen, kantiges Gesicht) ist gesetzt (PR #2109).
- **Werbesprecher:** Er soll kein Goblin mehr sein, Chris wünscht sich mehr Mut bei der Rasse. Vier Varianten sind bestellt: Höllen-Vertreter (Imp), Satyr-Crooner, Echsen-Verkäufer und sprechende Truhe (Mimik). Chris wählt aus.
- **Gorrak-Stimme ist NICHT fest:** Die alte Stimme klingt nach Turnier-Ansager, und alle zwölf Kandidaten aus Casting 4 sind „schlecht und wenig orkisch“. Gesucht ist ein Ork-Veteran in den Fünfzigern: im Ruhestand, aber kein Greis, kräftig, guttural, knurrig. Casting 5 läuft mit breiterer Suche und einem Ork-Filter (ffmpeg, tiefer und rauer).
- **Aussprache:** Laut Chris klingen die Sprechtexte (Lautschrift-Schreibweise für die deutsche TTS) fast immer besser als das Original. Deshalb bekommt jeder Name, den eine deutsche Stimme falsch lesen könnte, einen Sprechtext. Englische Namen werden englisch ausgesprochen, einzelne deutsch (zum Beispiel Ivera = „Iwehra“). Das Lexikon mit Regeln ist in Arbeit, Priorität haben die Kader der 32 Teams.
- **Kern-Konzept (PR #2115):** Chris findet die Raute (2,5D isometrisch) „richtig cool“. Die übrigen Fragen aus Abschnitt 8 hat er noch nicht beantwortet.
- **Idee für später (nicht bauen, nur merken):** Aus dem Iso-Look ließe sich ein rundenbasierter Modus machen, aber nur im Einzelspieler und am ehesten für die Kampf-Disziplinen. Im Mehrspieler würde das ausarten. Bei Gelegenheit in die Ideen-Liste der Bibel aufnehmen.

## Nachtrag 20:10
- **Gorrak:** Casting 5, Kandidat 3 mit Ork-Filter (Chris).
- **Namen:** Englische Namen werden im Original vorgelesen, Teams immer. Einen Sprechtext bekommen nur nicht-englische Namen (Chris: „Original gefällt mir doch besser“). Ein Agent spricht alle 471 Kadernamen mit Gorrak und Vex ein (Branch `claude/kommentar-namen-12-12`).
- **Bau gestartet** (Phase „bau“ in `.claude/pm/config.json`):
  - TDM-Pilot B1, Iso-Bühne (`claude/tdm-kern-b1-buehne`)
  - Diagonalen und Schiedsrichter-Entwurf (`claude/iso-diagonalen-schiris-12-12`)
  - Rolle/Waffe-Vorschlag: PR #2116, 439 Spieler, 71 strittig
- **Waffenliste (PM-Entscheid):** Die elf Werte aus #2116 gelten: Schwert, Axt, Hammer, Speer, Dolch, Fäuste, Klauen, Bogen, Schusswaffe, Stab, Zauberhand.
- **Hinweis aus #2116:** Nur 166 von 439 Kaderspielern haben eine eigene PixelLab-Figur. Fernkampf ist mit 24 Spielern knapp. Die Testteams sollten je mindestens zwei Fernkämpfer haben.

## Nachtrag 23:00 (Stand für die nächste PM-Sitzung)
**Entscheidungen Chris:**
- **Gorrak** = Fish `f389411d1f424002b029075e2d9925a5` („Orc Warlock“), ohne Filter.
- **Vex** wie bisher.
- **Werbesprecher** = Satyr-Crooner, die Truhe bleibt als Maskottchen.
- **Silas** = v3b.
- **Namen:** englische im Original, nur nicht-englische als Sprechtext.
- **Iso-Raute für alle 20** ist gesetzt.
- **Testteams** bestehen nur aus Spielern mit echter Figur und dürfen frei zusammengestellt sein. Das ist meine Verletzung vom Abend: Ich hatte ein KI-Team mit Glatzkopf-Figuren genommen.
- **Raster-Regel:** Umgebung in derselben Pixelstärke wie die Figuren, Chibi-Stil.
- **Etappen-Profile:** Die Pp-Abweichung zählt über den Satz der Strecken (neue Regel in `docs/regeln/abnahme-arena.md`, kommt mit #2124).

**Gemergt am 12.12.:**
- #2108 Wächter-Fix
- #2109 Porträts
- #2111 Sponsoren-Sterne
- #2112 Übergabe
- #2115 Kern-Konzept
- #2107 Steuerleiste (Squash, Bilder als WebP)
- #2117 Diagonalen und 10 Schiri-Porträts
- #2118 Namen Gorrak/Vex
- #2122 Iso-Bühne B1: TDM läuft in der Raute, Sonde `window.__arena.testKader`

**Offen:**
- **#2124 Iso-Konzept alle 20** (dritte Fassung, Fable): mergen, sobald grün. Klickbares Mockup als Artefakt: https://claude.ai/artifact/HLduFrDzjBfSKVDtZFGUgA
- **Pflicht-Paket** 1.650 bis 2.365 Generationen ist NICHT freigegeben. Chris will zuerst Zeitfahren komplett gebaut sehen.
- **Zeitfahren-Bau:** Agent auf `claude/zeitfahren-iso-12-12` (Plan Z0 bis Z6, baut Z0 bis Z3 ohne Bestellung).
- **Kommentar-Bausteine** (Fable-Stilprobe, Zeitfahren und allgemein) auf `claude/kommentar-bausteine-12-12`. Danach mit Gorrak und Vex vertonen (Fish, 0 €), Sprachprüfung.
- **Vertonung aller rund 3.000 Namen**, Vex zuerst, dann der neue Gorrak, auf `claude/kommentar-namen-alle-12-12`. Pool auf dem Daten-Branch `kommentar-audio-pool`. Der Weg auf die externe Server-Platte muss noch eingerichtet werden.
- **#2110 Kapitän:** Bild des Kapitäns-Moments fehlt.
- **#2114 Steckbriefe:** Wächter-Notbehelf in `agent-auftrag.mjs` entfernen, die Wächter-Logik prüft nur Beschreibung und Aufgabe.
- **#2116 Rolle/Waffe:** 11 strittige Fälle für Chris.
- **#2123 Figuren-Lücken** (Doku): 273 von 439 Kaderspielern ohne Figur.
- **Wächter-Bug:** Das Ende von Agenten, die per Hand-back abschließen, wird oft nicht erfasst. Dann erscheinen Falschmeldungen „agent-zu-lang“, die bisher per `--erledigt` abgehakt wurden.
- **PixelLab-Guthaben** etwa 2.702.

**Verbrauch:** Chris meldet 13 % Wochennutzung am Abend des 12.12. Fable-Konzept rund 1,9 Mio Tokens, die PM-Sitzung ist sehr groß. **Neue PM-Sitzung starten.**
