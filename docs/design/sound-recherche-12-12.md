# Sound-Recherche: Stadionatmosphäre, Effekte, Fan-Gesänge (12.12.)

Konzeptphase, nichts gekauft. **Stand 13.12.: CC0-Grundstock (25 Dateien, 1,4 MB) liegt unter `public/sound/grundstock/` und ist teilweise verdrahtet, s. dortige README.** Freesound-API aus der Cloud: 401; beschafft über die öffentlichen Seiten (HQ-Vorschau). Bezug: `docs/design/spiel-bibel.md` (Abschnitt Ton: Publikum, Treffer, Pfiffe, Heimpublikum lauter, Kommentatoren, Team-Hymnen später).
**Stand der Recherche:** Lizenzaussagen stammen aus Websuche (Drittseiten, teils widersprüchlich). Vor jedem Kauf oder Bulk-Download den Originaltext der Lizenz auf der Anbieterseite sichern und ins Repo legen (`quellen.json`).

## 1. Was es im Repo schon gibt

- `public/sound/basketball/` (6,8 MB): vier Freesound-CC0-Dateien (Dribbeln, Aufprall, Korb, Buzzer) plus `publikum_jubel.mp3`, `publikum_ambiente.ogg`, mit `quellen.json` (Urheber, Lizenz, URL je Datei). Das ist das Muster für alle weiteren.
- `arena-engine/61-01-kern-boden-kulisse-ton.js`: Ton-Schicht für vier Disziplinen mit `TON_KATALOG`. Jeder Eintrag darf `{synth:...}` (WebAudio-Synthese) oder `{datei:"/sound/<disziplin>/<name>.ext"}` tragen; Dateien werden bevorzugt. Harte Regel dort: `sfx()`/`tonLoopStart()` rufen nie `rr()` (Ton darf die Wertung nie bewegen).
- `app/foundation/discipline-stage/arena/useStageAudio.ts`: Master-Lautstärke und Mute (localStorage), reine Synthese-Cues (Startschuss, Crowd-Swell, Wumms, Stolper).
- Es gibt **keine** Audio-Regel in `CLAUDE.md` oder `docs/regeln/*.md`. Die PixelLab-Regeln gelten nur für sichtbare Assets. Vorschlag: Eine Ton-Regel (`docs/regeln/ton.md`) anlegen, sobald Chris den Grundsatz bestätigt.

## 2. Freie Quellen

| Quelle | Lizenz (laut Recherche) | Namensnennung | Kommerziell | Passung / Bezug in Masse |
|---|---|---|---|---|
| **Freesound**, nur Filter CC0 | je Datei CC0, CC-BY oder CC-BY-NC | CC0 nein | CC0 ja; CC-BY-NC nie | Größte Auswahl an Rempler, Sturz, Jubel, Buhrufe, Pfiff, Wind. Qualität schwankt. Original-WAV nur mit Login, HQ-Vorschau-MP3 ohne. Je Datei prüfen, in `quellen.json` festhalten (wie bei Basketball). Mühsam in Masse, aber saubere Kleinbeschaffung. |
| **Sonniss GDC Game Audio Bundle** (jährlich, 2026 erschienen) | eigene EULA, weltweit, nicht exklusiv, tantiemenfrei | nein | ja | Beste Qualität (Profi-SFX, mehrere 10 GB: Impacts, Kreaturen, Umgebung, Menschenmengen). Ab 2024: kein KI-Training mit den Dateien. Nicht unverändert weiterverkaufen oder auf Freesound stellen (im Spiel eingebaut ist ok). Bezug: Download-Link auf sonniss.com (Mail-Anmeldung), danach lokal sichten. **Beste Hauptquelle.** Lizenztext des jeweiligen Jahrgangs mitspeichern. |
| **OpenGameArt**, Filter CC0 | je Datei | CC0 nein | CC0 ja | Viele Retro-/Fantasy-Effekte, brauchbar für Hindernis- und Kampfgeräusche; Qualität uneinheitlich. Nicht verifiziert in dieser Recherche, vor Nutzung je Datei prüfen. |
| **Kenney Audio** | nach eigener Angabe CC0 (hier nicht neu geprüft) | nein | ja | Sauber und klein, aber eher Arcade/UI (Klicks, Impacts), wenig Stadion. Gut für Menü-Töne. |
| **Pixabay Sound Effects** | Pixabay Content License: kommerziell frei, keine Nennung nötig | nein (Quellen widersprechen sich leicht) | ja, aber kein Weiterverkauf als Einzeldatei | Schneller Zugriff, viel Menge, auch Stadion-Atmos. Kein CC0, Lizenzbild kann sich ändern; je Datei Stand und Datum sichern. Download oft nur per Browser. |
| **BBC Sound Effects (RemArc)** | nur privat, Bildung, Forschung | ja | **nein** | Nicht verwenden. Kommerzielle Nutzung nur über Pro Sound Effects (kostenpflichtig). |

Fazit freie Quellen: Sonniss als Rückgrat, Freesound-CC0 für Lücken, Pixabay nur als Notnagel. BBC raus. Sauber heißt: jede Datei mit Urheber, Lizenz, URL in `quellen.json`; Lizenztext der Sonniss-Pakete einmal ins Repo (`public/sound/LIZENZEN/`).

## 3. KI-Erzeugung

### Soundeffekte
- **ElevenLabs Sound Effects:** Gratisstufe ist ausdrücklich nicht kommerziell und verlangt Nennung (unser Konto zusätzlich gesperrt). Bezahlstufen laut Drittseiten: Starter ca. 5 bis 6 USD/Monat (30.000 Credits, kommerzielle Lizenz), Creator ca. 22, Pro ca. 99 USD. Ein Effekt kostet grob 200 Credits je Erzeugung, Starter reicht also für etwa 150 Versuche. Für etwa 60 Spezialeffekte (Lava-Brodeln, Station-Summen, Fantasy-Impacts), die es frei nicht gibt, wäre ein Monat Starter genug. Preise widersprechen sich bei Drittseiten, Preisseite prüfen.
- **Stable Audio** (Stability): Bezahlstufe ca. 12 USD/Monat mit kommerziellen Rechten, Trainingsdaten lizenziert (AudioSparx); Gratisstufe nicht kommerziell; **keine Gesangsstimme**. Gut für Atmos-Loops und Hymnen-Instrumentals.

### Sprechchöre mit Fish Audio (Probe gemacht)
- Fish ist Sprach-Synthese (TTS), kein Gesang. Für kurze Rufe ("Hell Raisers! Hell Raisers!") reicht das. Echte gesungene Melodien kann es laut Recherche nicht.
- **Probe:** vier Stimmen (Orc Warlock, Warhammer Ork, Stoic Orc, Dark Villain), `model: s3-pro-free`, je ein Aufruf. Mischung per ffmpeg: Variante A nur Summe der vier Stimmen; Variante B zwölf Schichten (jede Stimme dreimal, Tonlagen 0,92 bis 1,09 per `asetrate`, Versätze 10 bis 100 ms), Hochpass 120 Hz, Tiefpass 7 kHz, Echo-Kette 60/120/220/380 ms als Stadionhall, Kompressor, Limiter. Hörprobe mit allen Varianten und den vier Rohstimmen: `scratchpad/stimmtest/chor/hoerprobe.html` (eingebettetes Audio, 340 KB). **Bewertung erst nach Chris' Anhören**; ich konnte nicht hören. Erwartung: Rufe wirken wie eine kleine Gruppe, nicht wie 20.000 Fans. Verbesserung: mehr Schichten, Rufe kürzer und rhythmisch (Pausen im Text), Publikums-Rauschen darunter mischen, in der Engine zusätzlich Jubel-Bett leise einblenden (verdeckt die Synthese-Kanten).
- **Lizenz-Warnung:** `s3-pro-free` ist ein Gratismodell. Das kostenlose Web-Konto verbietet laut Recherche kommerzielle Nutzung; für die API-Ausgabe ist die Lage in den Quellen unklar. Das Spiel ist kommerziell denkbar, also **vor Release auf Bezahlmodell umstellen** (S2.1 Pro, laut Drittseiten ca. 15 USD je 1 Mio. UTF-8-Bytes, also für 100 Rufe von je 40 Zeichen Cent-Beträge) und die Nutzungsbedingungen schriftlich sichern. Probe ist nur Hörprobe, nichts davon wandert ins Spiel.
- Alternative bei Zweifel: Rufe selbst einsprechen lassen (Freunde) oder ElevenLabs Starter (kommerziell klar).

### Musik und Hymnen
- **Suno:** kommerzielle Nutzung nur auf bezahlten Plänen (Pro ca. 8 USD/Monat, Premier höher), nur für während des Abos erzeugte Titel. Neuer Download-Deckel seit September 2026 (laut Drittquelle). Rechtsstreit mit der Musikindustrie läuft; Urheberrecht an KI-Musik ist schwach (Suno behält laut Quelle Teile). Mit Gesang möglich: ein Mini-Hymnen-Prompt je Team.
- **Udio:** Lage widersprüchlich (Nutzungsbedingungen angeblich nicht kommerziell, Downloads zeitweise gesperrt). **Nicht empfohlen.**
- **Stable Audio:** sauberste Rechtslage, aber nur Instrumental.
- Praktisch: Hymne = Instrumental (Stable Audio) plus Sprechgesang/Chor (Fish bzw. ElevenLabs) per ffmpeg gemischt, oder Suno nur für die 32 Mini-Hymnen (ein Abo-Monat, alle Titel in diesem Monat erzeugen und sofort laden).

## 4. Empfehlung

1. **SFX-Grundstock:** Sonniss GDC (Impacts, Menge, Pfiffe, Gong, Umgebungen) plus Freesound-CC0 für Lücken. Alles mit `quellen.json` und gesichertem Lizenztext. Kosten 0 EUR.
2. **Besondere Welt-Atmo und Fantasy-Effekte** (Lava, Station, Hindernisse), die es frei nicht passend gibt: ein Monat ElevenLabs Starter (ca. 5 bis 6 USD) oder Stable Audio (ca. 12 USD), alles in einem Monat erzeugen und sichern.
3. **Teamrufe:** Fish-Chor wie in der Probe, je Team 2 bis 3 Rufe (Name-Ruf, Name-Klatsch-Rhythmus, Buhruf gegen Gast), mit Jubel-Bett darunter. Vorher auf bezahltes Fish-Modell wechseln (Cent-Beträge) und Bedingungen sichern.
4. **Mini-Hymnen** (Chris: "später"): Stable Audio Instrumental plus Chor-Schicht; Suno nur wenn Chris Gesang will und das Abo-Risiko akzeptiert. Erst nach Rufen und SFX.
5. **Kein Kauf ohne Chris' Ja.** Gesamtkosten Schätzung: 0 bis etwa 30 EUR einmalig.

## 5. Mengengerüst

| Gruppe | Anzahl | Hinweis |
|---|---|---|
| Publikum (Jubel kurz/lang, Buh, Oh, Seufzen, Applaus, Ambiente-Loops Heim/Gast) | ca. 25 | je 2 bis 6 s, Loops 20 bis 40 s |
| Spielereignisse (Treffer, Sturz, Rempler, Knochen, Wurf, Landung, Pfiff, Startschuss, Zielgong, Buzzer, Countdown) | ca. 60 | 3 Varianten je Haupt-Ereignis, gegen Wiederholung |
| Hindernis/Disziplin-Geräusche (20 Disziplinen) | ca. 80 | 3 bis 5 je Disziplin |
| Welt-Atmo-Loops (Lava, Wind, Station-Summen, Wasser, Höhle, Eis, ...) | ca. 12 | je 30 s Loop |
| Team-Rufe (32 Teams x 3) | ca. 96 | je 1 bis 3 s |
| Mini-Hymnen (32 x 20 bis 40 s), später | 32 | |
| Menü/UI | ca. 15 | Kenney |

Gesamt rund 320 Dateien. **Format:** Opus in Ogg (`.ogg`, 48 kbps Mono für SFX, 64 kbps Stereo für Atmo/Hymnen; Safari seit 2022 unterstützt Opus im Ogg-Container nicht überall, deshalb Fallback `.mp3` für Safari oder `.m4a`; Chris nutzt MacBook, vor Entscheidung auf Safari testen). Größe geschätzt: SFX ca. 6 MB, Atmo ca. 5 MB, Rufe ca. 3 MB, Hymnen ca. 8 MB: **etwa 20 bis 25 MB**. Laden nach Bedarf je Disziplin (Katalog je Disziplin, nicht alles beim Start).

## 6. Technische Einbindung

- Bestehenden `TON_KATALOG` weiterverwenden: je Eintrag `{datei:...}`, Rückweg auf Synthese bleibt. Ein gemeinsamer Ton-Dienst (ein `AudioContext`, Gain-Busse: `sfx`, `publikum`, `kommentar`, `musik`), gesteuert vom vorhandenen Master-Regler.
- Alles dekodieren und als `AudioBuffer` halten (kurze SFX), Loops per `AudioBufferSourceNode` mit Fade; Pool statt `new Audio` für Gleichzeitigkeit; Zufalls-Variante und Tonhöhen-Streuung (±3 %) per Hilfsgenerator, der **nie** `rr()` der Wertung aufruft (bestehende Regel, sonst ändert Ton den Fingerabdruck).
- **Lautstärke nach Fan-Signal:** Publikums-Bus = Grundpegel + Gewicht aus Heim-/Gast-Fanzahl, Heim lauter (Spiel-Bibel); Highlights (Tor, Rekord, Verletzung) heben kurz an (Swell 0,5 s hoch, 2 s runter). Heim- und Gast-Rufe auf zwei Spuren, Heim deutlich lauter.
- **Ducking unter dem Kommentar:** Publikums- und Musik-Bus per `GainNode.gain.setTargetAtTime` auf etwa 35 bis 45 % absenken, solange eine Kommentarzeile läuft (Start/Ende vom Kommentar-Player), Release 400 ms.
- Autoplay-Sperre: Kontext erst nach Klick (Play-Button) starten, wie beim Basketball-Ton.
- Mehrspieler: Ton-Einstellungen je Browser (localStorage), nie je Spielstand.
- Messen: keine Auswirkung auf rho/Pp/Dauer; Ton hängt nur an Anzeige-Ereignissen.

## 7. Offene Fragen an Chris

1. Hörprobe anhören: reicht der Fish-Chor als "Fan-Gruppe"? Wenn nein, ElevenLabs/Stable Audio probieren (ein Abo-Monat).
2. Freigabe für einen Monat Bezahl-Abo (ElevenLabs Starter oder Stable Audio, 5 bis 12 USD) und Fish-Bezahlmodell für die Rufe?
3. Gesang gewünscht (Suno) oder reichen Rufe plus Instrumental?
4. Soll ich `docs/regeln/ton.md` mit Lizenzregel (nur CC0/Sonniss/bezahlte Lizenz, `quellen.json` je Datei) anlegen?

Quellen: Sonniss (80.lv, gamefromscratch, rekkerd), ElevenLabs-Preise (saascrmreview, dev.to), Suno/Udio/Stable Audio (stability.ai Vergleich, fast.io, licenseorg.com), Pixabay/Freesound (open.windriver.com Lizenzliste, Freesound-FAQ), BBC RemArc (cdm.link, techradar), Fish Audio (docs.fish.audio Preise, activepieces, smallest.ai). Alles Drittangaben, nicht gegen Originalverträge geprüft.
