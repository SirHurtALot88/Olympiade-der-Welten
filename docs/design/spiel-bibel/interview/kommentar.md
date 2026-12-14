# Interview: Kommentatoren, Stimmtests, Casting

Teil des Interview-Rohmaterials (Chris' Antworten wörtlich), am 14.12. aus `docs/design/spiel-bibel-interview.md` aufgeteilt; Inhalt unverändert. Neue Antworten unten an die passende Themen-Datei anhängen, nichts löschen. Verzeichnis: `docs/design/spiel-bibel-interview.md`.

## Kommentatoren (09.12.)

- **Vier Kommentatoren in zwei Duos**, die sich abwechseln:
  - **Duo 1:** Ork-Ex-Champion mit zu vielen Kopftreffern (Name offen, „Grimbart Krull“ passt nicht) + **Silas Velvet** (untoter, schmieriger Showmaster, Name bleibt so).
  - **Duo 2:** **Vex Nightshade** (zynische Dunkelelfen-Reporterin, Deadpool-Mundwerk) + **Brutus Bonecrack** (gutmütiger Riese, versteht keinen Sarkasmus). Chris: „die liebe ich“.
  - Der Troll ist raus.
- **Anforderung Stimme:** klingt wie Menschen, **keine Roboterstimme**.
  - Muss automatisch durchprogrammiert sein, kein manuelles Copy-Paste durch Chris.
  - Chris würde bei Bedarf ein Abo buchen; Suno nutzt er bisher manuell für Vorlesungen.
- **Antwort des PM (Weg ohne laufende Kosten):**
  - Die Simulation liefert Ereignisse.
  - Eine einmal erzeugte Textbibliothek liefert Zeilen mit Platzhaltern, als Duo-Dialoge, mit Sperre gegen Wiederholung.
  - Die Stimmen werden einmalig über einen TTS-Dienst mit menschlich klingenden Stimmen vertont (Kandidat ElevenLabs; Preise vorher prüfen) und liegen als Audiodateien fest im Spiel.
  - Namen wie in FIFA als Namensruf plus Satz. Der Text-Log nennt immer alle Namen.
  - **Zuerst ein Stimmtest** (Deutsch gegen Englisch, je Kommentator ca. 20 Zeilen), dann Entscheidung.

## Kommentatoren: Entscheidungen und Kosten (09.12.)

- **Ork-Kommentator: Gorrak Schädelspalter.**
  - Duo 1: Gorrak Schädelspalter + Silas Velvet.
  - Duo 2: Vex Nightshade + Brutus Bonecrack.
- **Spezialzeilen** (dritter Titel, Derby, Revanche, Comeback): „richtig nice“.
- **Stimme:** Chris weiß aus eigener Erfahrung (Moosgrab-Erzähler mit Hintergrundmusik), dass es menschlich klingen kann.
  - Suno ist inzwischen bei Downloads limitiert, kein Weg.
  - **Es muss komplett über den PM per API laufen, Chris darf nichts von Hand machen.**
  - Chris ist bereit zu zahlen, muss aber die Kosten kennen. Vorbild: wie NBA 2K und FIFA kommentieren.
- **Kostenschätzung PM (Stand Drittquellen 12/2026, vor dem Kauf auf elevenlabs.io prüfen):**
  - Bedarf: ca. 3.600 Zeilen × ca. 100 Zeichen ≈ 360k Zeichen, Namensrufe ca. 20k, Neuversuche ca. 30 %, zusammen **ca. 500k Zeichen**.
  - **ElevenLabs Pro (99 $/Monat, 600k Credits): ein Monat reicht**, danach kündigen.
  - Alternative Creator (22 $/Monat, 121k): ca. 4–5 Monate, kostet am Ende ähnlich viel, dauert länger.
  - Die kommerzielle Lizenz ist ab Starter enthalten.
  - Chris' einziger Handgriff: Abo buchen und den Schlüssel einmal ins sichere Formular eintragen (`request_credential`).

## Kommentatoren: Aufteilung und Neuberechnung (09.12.)

- **Chris' Vorschlag:** **beide Duos, aber fest Disziplinen zugewiesen** (10 Disziplinen Duo A, 10 Duo B). So gibt es Abwechslung, ohne alles doppelt zu vertonen.
  - Alternative: nur ein Duo, Vex Nightshade + Silas Velvet. Brutus könnte langweiliger sein; offen.
- **Jeder der 4 spricht jeden Namen.**
- **Qualität:** **Es darf nicht aus Einzelwörtern zusammengesetzt sein** („klingt hingeschissen“). Maßstab NBA 2K, „wie aus einem Guss“.
  - PM-Lösung: nur ganze Sätze. Namen höchstens als eigener Ruf am Satzanfang oder -ende, mit Pause, wie bei FIFA. Viele Sätze kommen ganz ohne Namen aus.
- **Neuberechnung PM** (Preise Drittquellen, vor Kauf prüfen; ca. 90 Zeichen je Zeile, +30 % Reserve):
  - **Je Disziplin (Beispiel Basketball, voll):** ca. 25 Ereignistypen × (10 Ansagen + 6 Antworten) + 30 Disziplin-Intro und -Ende ≈ 430 Zeilen ≈ **50k Zeichen**.
  - **Allgemein je Duo** (Pre-Show: Tabellenplatz, Form, Star, Derby, Heim/Gast; Verletzung, Foul, Schiri, Revanche usw.): ca. 520 Zeilen, für 2 Duos ≈ **120k Zeichen**.
  - **Namen:** 4 Stimmen × ca. 330 Namen (300 aktive Spieler + 32 Teams) × 2 Betonungen ≈ **40k Zeichen**.
  - **Stufe „voll“** (20 × 50k + 120k + 40k ≈ 1,16 Mio.): 1 Monat Scale (299 $) oder 2 Monate Pro (198 $).
  - **Stufe „Basis“** (ca. 200 Zeilen je Disziplin, ≈ 680k): ca. 1 Monat Pro + kleiner Zukauf, ≈ 100–120 $.
  - **Eine Disziplin voll inkl. Pre-Show** passt in **1 Monat Creator (22 $)**.
  - Die Duo-Aufteilung halbiert die Disziplin-Zeilen gegenüber „alle 4 sprechen alles“.
- **Stimmtest im 6-$-Starter-Monat:** 4 Stimmen, kurze Basketball-Sequenz mit Namensruf. Prüft, ob es aus einem Guss klingt, dazu Deutsch gegen Englisch.

- **Nachtrag Gruppe A:**
  - **Battlefield Solo = Duell um einen Punkt:** Jeder steht an einem Punkt, wer ihn hält bzw. gewinnt, punktet.
  - Mini-DM, zweite Variante: weiter offen.

## Stimmtest, Ergebnisse (09.12. abends)

- **ElevenLabs:** Der Schlüssel war eingetragen, aber das Gratis-Konto wurde sofort gesperrt („unusual activity“, Cloud-Proxy). Eigene Stimmen und Bibliotheksstimmen (z. B. „Roderich“, Chris' Tipp für Gorrak) gehen per API nur im bezahlten Abo (Starter 6 $). Verbraucht: 0 Zeichen.
- **Fish Audio:** Die freien Modelle `s2.1-pro-free` und `s3-pro-free` funktionieren über die API ohne Guthaben. Hörseite: https://claude.ai/artifact/P7vNnnPaE92AY1TeuLMDBY (Skripte im Scratchpad `stimmtest/`).
  - **Gorrak: Favorit Stimme 2 = Fish-Bibliotheksstimme „Orc Warlock“** (`f389411d1f424002b029075e2d9925a5`), Modell S3 Pro. Chris: „schon mega“.
  - **Silas:** bisher bestes ist Stimme 7 = „Dramatischer Antagonist“ (deutsch, `bc6bcdf0c25e438d8e0b3746341a6f01`, S3). Klingt aber nicht nach untotem, übertriebenem Showmaster. Runde 3 (Silas 10–16): Zirkusdirektoren, Showmaster, Vampire sowie Stimme 7 mit Gefühls-Markern.
- **„Free“ bei Fish:** laut Doku 0 $ unter Fair-Use, gedacht für Test, Prototyp und Entwicklung.
  - Keine Garantie für Latenz und Verfügbarkeit; Gleichzeitigkeit nach Tarif begrenzt (429 → später erneut versuchen).
  - **Kommerzielle Nutzung des freien Endpunkts ist nicht eindeutig geregelt.** Vor einer Veröffentlichung die AGB prüfen bzw. das Bezahlmodell nutzen.
  - **Bibliotheksstimmen sind von Nutzern hochgeladen.** Für das fertige Spiel eine eigene Stimme anlegen, keine Promi- oder Figuren-Klone.
- **Stand 09.12. spät:**
  - Gorrak bleibt bei **Stimme 2 (Orc Warlock)**. Silas 9 („Rubilax“, deutsch, `12a8291411d24cc9966c2a0ec31e8e54`) „könnte auch für den Ork passen“, 2 ist aber besser.
  - **Silas: neuer Favorit Stimme 15** = „Dramatischer Antagonist“ **mit Gefühls-Markern** `(excited) (theatrical)`, `(sarcastic)`, `(sad)` im Text (S3 versteht sie). Trifft aber den „untoten, krassen, evtl. nervigen Game-Master“ noch nicht.
  - Runde 4 auf der Hörseite: Gorrak 10–15 (Troll, Oger, Haudegen), Silas 17–23 (schrille Showtypen, alle mit Markern).
  - **Chris: „wenn es fürs Erste free ist, können wir einiges damit generieren“.** Plan: Die ganze Bibliothek kostenlos mit `s3-pro-free` erzeugen, sobald Stimmen und Texte stehen. In Schüben (Fair Use, keine Nacht-Massenläufe), mit Protokoll; die Dateien liegen dauerhaft bei uns.

## Kommentatoren, Casting 2 (12.12.)

- **Vex: Favorit Stimme 4 = Fish-Bibliotheksstimme „Witch“** (britisch, edel; `d056e4cabd094165b66a1acd65e00cc0`, S3, Sarkasmus-Marker).
- **Brutus ist raus.** „gefällt mir nicht … den brauchen wir nicht.“
- Ramonas Idee (je Duo ein Mann und eine Frau) gefällt. Chris überlegt laut:
  - Silas weiblich zusammen mit dem Ork, oder
  - **Gorrak + Vex als ein Duo** und Silas vorerst weglassen, „weil der einfach nur so Wortwitze macht“.
  - Chris: „Ich mag den Sarkasmus von ihr, so Deadpool-mäßige Sprüche wäre richtig geil. Und dann noch so ein verbitterter alter Orkkrieger, der immer seine Geschichten erzählt und auch ein bisschen mehr aggro drauf ist.“
- **PM-Vorschlag** (offen, bis Chris bestätigt):
  - **In der Kabine Gorrak + Vex** für alle 20 Disziplinen: Mann und Frau, Aggro-Veteran und Sarkasmus.
  - **Silas wird Hallensprecher bzw. Showmaster in der Arena** statt Kommentator. Er macht Einlauf, Siegerehrung, Sponsoren-Ansagen (die Spots spricht der Werbesprecher) und moderiert Show-Disziplinen (Showcase, Wettessen, Takeshi) vor Ort.
  - Damit braucht Silas keinen Partner, und nichts wird doppelt vertont.

