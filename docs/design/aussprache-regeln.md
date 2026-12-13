# Aussprache der Namen für die Kommentatoren-Stimmen

Stand 12.12. (Chris' Entscheidungen vom 12.12.). Lexikon: `data/kommentar/aussprache-lexikon.json` (alle 3.016 Namen: Priorität 1 = 439 Spielernamen der 32 Kader und 32 Teamnamen, Priorität 2 = 2.545 Namen aus Markt und Pool). Fertige Rufe: `public/audio/kommentar/namen/` mit `index.json`.

## Grundregel

- **Englische Namen** (Teams und Spieler, die aus englischen Wörtern oder gängigen englischen Vornamen bestehen) werden in der **Original-Schreibweise** an die TTS gegeben, nicht als Sprechtext. Chris: Original klingt bei englischen Namen besser. Feld `vorlesen: "original"`.
- **Sprechtext nur bei Namen, die nicht englisch sind:** deutsche Namen (Ivera wird „Iwehra“) sowie fantastische oder fremdsprachige Namen (Xochiquibana, Qafsiel, Zognkzod). Feld `vorlesen: "sprechtext"`, der Text steht im Feld `sprechtext`.
- **Teams sind immer `original`.** Namen ohne Sprechtext sind ebenfalls `original`.
- Gemischte Namen (englisches Wort plus fantastischer Name, etwa Jhin Fate) bekommen den Sprechtext.
- Im Lexikon bleibt bei `original`-Einträgen der alte Sprechtext als Rückfall stehen, wird aber nicht gesprochen.

Beispiele: Black Knight, Golden Gladiators, Phoebe, Greybeard: `original`. Ivera (Iwehra), Aelindra (Eilindra), Qafsiel (Kafsiel), Krag'Zul (Krag Sul): `sprechtext`.

## Umschreibregeln für Sprechtexte

| Schreibung | Sprechtext | Beispiel |
|---|---|---|
| th (stimmlos) | s | Amalyth: Ammalis |
| th (stimmhaft) | d | Father: Fahder |
| ee, ea | ie | Greybeard: Greibierd |
| y am Anfang | j | Yamira: Jamira |
| y als Vokal | i bzw. ai | Hydra: Haidra |
| w | w, vor dunklem Vokal u | Duskwhisper: Daskuisper |
| wr | r | Wraith: Rehs |
| ou, ow | au oder ou nach Klang | Hound: Haund |
| sh | sch | Nightshade: Naitscheid |
| ch (englisch) | tsch | Charity: Tschärriti |
| j, g (weich) | dsch | Jack: Dschäk |
| v | w | Velveth: Welwes |
| z (englisch) | s | Zephie: Sefi |
| x am Anfang | s | Xelara: Selara |
| c vor e, i, y | s; sonst k | Cyra: Saira, Colossus: Kolossus |
| ph | f | Phoenix: Fienix |
| ae (englisch) | ei | Aelindra: Eilindra |
| ae, oe, ue (deutsch) | ä, ö, ü | Kloeschen: Klöschen |
| Doppelkonsonant nach kurzem Vokal | setzen | Mavericks: Mäwerikks |
| Zahlen, Buchstaben | ausgeschrieben, englische Lautung | MIRA-K4: Mira Kei Fohr |
| Apostroph | Leerzeichen | Krag'Zul: Krag Sul |
| & | ännd | Jump & Slash: Dschamp ännd Släsch |

Bindestrich nur, wo Betonung oder zwei getrennte Vokale es brauchen (Jau-ren-wo).

## Stimmen und Aufnahme

- Fish Audio, Modell `s3-pro-free` (0 €). Wortlaut ist nur der Name, Stimmung kommt über Emotionsmarken.
- **Gorrak Schädelspalter (neu, Chris 12.12.):** Modell `f389411d1f424002b029075e2d9925a5` („Orc Warlock“), **ohne jeden Filter**. Die frühere Stimme `3b0b5d83…` samt Ork-Filterkette entfällt, alle Gorrak-Dateien sind neu eingesprochen.
- **Vex Nightshade:** Modell `d056e4cabd094165b66a1acd65e00cc0`, ohne Filter.

## Stimmungen

| Stimmung | Text | Wer |
|---|---|---|
| `ruhig` | `{name}.` | alle |
| `ruf` | `(excited) {name}!`, Tempo 1,15 | alle |
| `spott` | `(deadpan) {name}.` (seit 13.12., vorher `(sarcastic)`; Pool noch alt) | Teams, Kader |
| `wuetend` | `(angry) {name}!` | Teams und Kader (seit 13.12.), nicht Pool |
| `enttaeuscht` | `(sad) {name}…` | nur Teams |

Teams haben je Stimme 5 Fassungen (die Teamnamen hört man oft), Spieler 3.

**Wirkung der Marken** (Vorprobe an Black Panthers, Cold Steel, Golden Gladiators, Vex, ffmpeg): `(angry)` ist kürzer (bis 0,3 s) und im Mittel 1 bis 7 dB lauter als `ruhig`, die Spitze liegt bis 12 dB höher; `(sarcastic)` ist bis 0,3 s länger und gedehnt; `(sad)` ist 3 bis 5 dB leiser; `(excited)` ist kürzer und bis 7 dB lauter. Die Alternativen `(contemptuous)` und `(disappointed)` wirkten nicht stärker als `(sarcastic)` und `(sad)`, daher bleiben die ersten Marken. Bei einzelnen sehr kurzen Wörtern ist der Unterschied klein, bei Teamnamen deutlich hörbar.

## Ablage

- **PR-Ordner** `public/audio/kommentar/namen/<gorrak|vex>/<slug>-<stimmung>.ogg`: Teams (5 Stimmungen) und Kader Priorität 1 (ruhig, ruf, spott), mono Opus 32 kbit/s, Stille vorn und hinten gekürzt. Obergrenze 90 MB (Stand 26 MB). `index.json` führt alle 3.016 Namen; Priorität-2-Namen tragen nur `pool: true`.
- **Pool (Priorität 2)** liegt nicht im PR, sondern auf dem Daten-Branch `kommentar-audio-pool` (orphan, gleiche Ordnerstruktur, `index-pool.json`, 32 kbit/s, ruhig, ruf, spott). Er wird später über GitHub auf die externe Platte des Servers geholt.
- Slug = Name klein, ASCII, Bindestriche (ä wird ae, & wird und).
- Priorität 2 wurde nach derselben Regel eingeordnet: 1.254 `original`, 1.291 `sprechtext` (maschinell nach den Umschreibregeln, nicht von Hand gehört; Th wird s, v wird w, z wird s, Ae wird ei).
