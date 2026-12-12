# Aussprache der Namen für die Kommentatoren-Stimmen

Stand 12.12. (Chris' Entscheidungen vom 12.12.). Lexikon: `data/kommentar/aussprache-lexikon.json` (Priorität 1: 439 Spielernamen der 32 Kader und 32 Teamnamen). Fertige Rufe: `public/audio/kommentar/namen/` mit `index.json`.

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

- Fish Audio, Modell `s3-pro-free`. Pro Name und Stimme zwei Fassungen: `ruhig` (Text `{name}.`) und `ruf` (Text `(excited) {name}!`, prosody speed 1.15).
- **Vex Nightshade:** Modell `d056e4cabd094165b66a1acd65e00cc0`, ohne Filter.
- **Gorrak Schädelspalter:** Modell `3b0b5d834e134b5ab7460ebb7676c72e` („Stoic Orc Warrior“), **immer mit Ork-Filter** (ffmpeg):

```
rubberband=pitch=0.8706,volume=2.0,asoftclip=type=tanh,volume=0.6,equalizer=f=140:t=q:w=1:g=3,alimiter=limit=0.9
```

- Ablage klein: mono, Opus in .ogg (`-c:a libopus -b:a 32k -ac 1`), Stille am Anfang und Ende gekürzt (`silenceremove`).
- Pfad `public/audio/kommentar/namen/<gorrak|vex>/<slug>-<ruhig|ruf>.ogg`; Slug = Name klein, ASCII, Bindestriche (ä wird ae, & wird und).
