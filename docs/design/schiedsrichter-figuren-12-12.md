# Schiedsrichter-Figuren: streng, blind, bestechlich (Entwurf und Kostenschätzung, 12.12.)

**Stand:** nur Entwurf und Schätzung, **nichts bestellt** (0 Generationen verbraucht). Chris hat am 12.12. die drei Figuren freigegeben; bestellt wird erst nach der Rückmeldung zum Entwurf (Namen, Aussehen, Umfang).
Bezug: `docs/design/spiel-bibel.md` (Dreck-System: „Schiedsrichter sind Charaktere: streng, blind, bestechlich; wer pfeift, steht vorher in der Einsatzliste; nicht jeder ist bestechlich“), `docs/design/kern-konzept-12-12.md` (Iso-Sicht, Diagonalen).

## Was es schon gibt

Eine Schiedsrichter-Figur (`public/sprites/figuren/__schiri/`, Chris-Freigabe 17.11. für genau diese eine Figur): Mensch, gestreiftes Hemd, Pfeife, 80×80, über `/create-character-pro` mit Stilanker `hartmut` erzeugt (10 Generationen). Alle **acht Rotationen liegen bei PixelLab** (`directions: 8`, geprüft per GET), lokal nur vier. Animationen: `walk` und `pfiff` je Süd/Ost/Nord, keine Diagonalen. Sie bleibt der **neutrale Standard-Schiri** (kein Charakterzug, keine Bestechlichkeit); die drei neuen sind Charakter-Schiris, die in der Einsatzliste stehen.

## Gemeinsame Bauregeln

- **Methode wie der bestehende Schiri:** `/v2/create-character-pro`, `create_with_style`, Vorlage `custom`, Ansicht `low top-down`, 80×80, Stilanker `hartmut` (`style_character_id 9ae5bd35-1d40-4c22-a9b0-81cf9e8decdb`), je Figur **10 Generationen**, liefert alle acht Richtungen. Standfigur zuerst, Vergleich gegen den Prompt (Silhouette, Merkmale in allen Richtungen), **Animationen erst, wenn die Standfigur stimmt** (Regel 07.12.).
- **Animationen:** `/v2/characters/animations`, Modus `pixminimax`, **ein POST je Richtung**, 16 Bilder (Gehen) bzw. 8 Bilder (Gesten). Gebaut werden **fünf Richtungen: Süd, Ost, Nord, Südost, Nordost**; West, Südwest und Nordwest spiegelt die Engine (Kern-Konzept 3.3). 80er Figuren bleiben im Animations-Canvas unter 92 px, also **1 Generation je Richtung** (Messgrenze im Dokument `pixellab-stilprobe-figuren-07-12.md`); Gesten mit 8 Bildern kosten immer 1. Damit kostet **jede Animation 5 Generationen**.
- Ohne Blut und ohne Verneinungen im Prompt („no blood“ holt Blut herein, Regel 07.12.); Körperlichkeit des Dreck-Systems (Pfiff, Karte, Umschlag) wird über Haltung erzählt. Kein Waffenwurf, kein Treffer-/Tod-Satz: Schiris werden im Spiel nicht getroffen.
- **Porträt:** `/v2/create-image-pixflux`, 192×224, Büste (Kopf und Schultern), Stil wie die GM-Porträts (`GM_STIL` in `scripts/pixellab-gm-portraets.py`), 1 Generation je Versuch; Ablage `public/portraits/schiri/<id>.png`, Herkunft in `quellen.json`. Review wie bei GMs (Rasse, Geschlecht, Büste statt Ganzkörper), Neubestellung nur von Hand.
- **Slugs:** `__schiri-streng`, `__schiri-blind`, `__schiri-bestechlich` (Index-Schlüssel ohne Spielerbezug, wie `__schiri`).
- **Animationsumfang je Figur (Mindestumfang laut Auftrag):** Stehen = die acht Rotationen (kostet nichts), **Gehen**, **Pfeifen**, dazu die Geste des Charakters. Optional (nicht in der Kernsumme): **Karte zeigen** für alle drei, damit Verwarnung/Zeitstrafe/Platzverweis sichtbar werden.

## 1. Streng: Ghoralda Eisenpfiff

**Rasse:** Orkin. **Charakter:** Ehemalige Ausbilderin der Legionsstrafkompanie, pfeift schon beim Wegsehen eines Spielers und hat noch nie einen Platzverweis zurückgenommen; ihr Lebensmotto steht als Narbe quer über der Wange: „Nein.“

**Figur-Prompt (PixelLab, Standfigur):**
> Referee, a sports official of race Orc. A tall, broad, muscular orc woman with grey-green skin, a heavy square jaw with two small tusks, a deep scar across one cheek, cold narrow yellow eyes and a tight black military bun. She wears a black-and-white striped referee shirt buttoned to the collar with a black armband, black trousers, heavy black boots, a wide black leather belt. A big brass whistle on a chain around her neck, a red card sticking out of her breast pocket. Stern, unyielding expression, chin raised. Upright standing pose, arms crossed over her chest, feet shoulder-width apart. No hat, no weapon. Full body pixel art character.

**Porträt-Prompt (pixflux, 192×224):**
> close-up bust portrait cropped at the chest of a stern fantasy orc woman referee, grey-green skin, two small tusks, long scar across the cheek, cold yellow eyes, black military bun, striped referee collar, brass whistle in her clenched teeth, unyielding glare, bust portrait, head and shoulders, facing the viewer, dark manager office background with warm lamp light, detailed pixel art character portrait, 2D HD RPG style, rich shading, clean dark outline

**Animationen** (je 5 Richtungen):

| Animation | Bilder | Text | Gen. |
|---|---|---|---|
| Gehen | 16 | marches forward with heavy, stiff steps, fists clenched at her sides, chin raised, then returns to the starting pose | 5 |
| Pfeifen | 8 | snaps the whistle to her mouth, blows a hard blast with a furious glare, and thrusts one arm out sharply to point at the offender | 5 |
| Karte zeigen (optional) | 8 | pulls a red card from her breast pocket and holds it high above her head with a straight arm, glaring | 5 |

## 2. Blind: Okto Binde

**Rasse:** Zyklop. **Charakter:** Das einzige Auge ist seit der Jahrhundertdämmerung hinter einer Binde verschwunden, an der er nie etwas ändern ließ („Da war nichts zu sehen.“). Er pfeift nach Gehör, Geruch und Bauchgefühl und zeigt mit großer Überzeugung in die falsche Richtung, oft auf einen Pfosten.

**Figur-Prompt:**
> Referee, a sports official of race Cyclops. A huge, heavyset cyclops man with pale blue-grey skin, a bald lumpy head, one large central eye completely covered by a thick grubby white cloth bandage tied around the head, big ears, a stubbly jaw and a calm, confident smile. He wears a black-and-white striped referee shirt that is buttoned wrongly (one button off), black trousers, scuffed black boots. A tin whistle on a cord around his neck and a long white cane with a red tip held in one hand, tapping at the ground. Upright standing pose, head tilted slightly to the side as if listening, feet shoulder-width apart. No hat, no armour. Full body pixel art character.

**Porträt-Prompt:**
> close-up bust portrait cropped at the chest of a fantasy cyclops man referee, pale blue-grey skin, bald lumpy head, one single big eye hidden behind a thick white cloth bandage, big ears, stubbly jaw, serene confident smile, head tilted as if listening, tin whistle on a cord, wrongly buttoned striped referee shirt, bust portrait, head and shoulders, facing the viewer, dark manager office background with warm lamp light, detailed pixel art character portrait, 2D HD RPG style, rich shading, clean dark outline

**Animationen:**

| Animation | Bilder | Text | Gen. |
|---|---|---|---|
| Gehen | 16 | walks forward slowly, sweeping a white cane left and right in front of him, head tilted as if listening, then returns to the starting pose | 5 |
| Pfeifen | 8 | blows the whistle with puffed cheeks and points one arm confidently out to the side, completely in the wrong direction | 5 |
| Karte zeigen (optional) | 8 | holds up a card with a proud smile without looking at it, the card turned upside down, then nods | 5 |

## 3. Bestechlich: Grabsch Goldzahn

**Rasse:** Goblin. **Charakter:** Kleiner, flinker Pfeifenmann mit Goldzahn und einem Sakko, dessen Innentaschen größer sind als er selbst. „Nicht jeder ist bestechlich“ stimmt: er schon, und er nennt es „Aufwandsentschädigung“. Pfeift laut, wenn der Preis stimmt, und gar nicht, wenn er höher war.

**Figur-Prompt:**
> Referee, a sports official of race Goblin. A small, wiry goblin man with olive-green skin, a long pointed nose, big pointed ears, greedy narrow orange eyes, a crooked grin showing one shiny gold tooth, thin slicked-back black hair. He wears a black-and-white striped referee shirt under a too-big dark brown jacket with visibly bulging inside pockets, a gold chain, black trousers, pointy black shoes. A small silver whistle on a cord around his neck. Upright standing pose, one hand resting on a bulging jacket pocket, feet apart, sly sideways look. No hat, no weapon. Full body pixel art character.

**Porträt-Prompt:**
> close-up bust portrait cropped at the chest of a sly fantasy goblin man referee, olive-green skin, long pointed nose, big pointed ears, orange eyes looking sideways, crooked grin with one shiny gold tooth, slicked-back black hair, striped referee shirt under an oversized brown jacket, silver whistle in the corner of his mouth, bust portrait, head and shoulders, facing the viewer, dark manager office background with warm lamp light, detailed pixel art character portrait, 2D HD RPG style, rich shading, clean dark outline

**Animationen:**

| Animation | Bilder | Text | Gen. |
|---|---|---|---|
| Gehen | 16 | strolls forward with a smug loose swagger, one hand patting his bulging jacket pocket, then returns to the starting pose | 5 |
| Pfeifen | 8 | blows the whistle half-heartedly while glancing sideways with a sly grin, then shrugs | 5 |
| Geld einstecken | 8 | glances quickly left and right, takes a thick envelope from the side with one hand and slides it into his inner jacket pocket, pats the pocket and grins | 5 |
| Karte zeigen (optional) | 8 | slowly pulls a yellow card from his pocket, looks at it, puts it back and winks | 5 |

Die Geld-Animation braucht in der Arena noch einen Spielergegenstück: das Anreichen des Umschlags kommt aus dem Spielerteam (Konzept zur Bestechung offen). Der Umschlag selbst ist ein **Requisit** (frei bestellbar, 1 Generation, 32×32 Icon), kein Teil der Figur; Bargeld-VFX (Münz-Funken) ebenfalls Requisit.

## Kostenschätzung (Generationen)

| Posten | je Figur | streng | blind | bestechlich |
|---|---|---|---|---|
| Standfigur, 8 Richtungen (`create-character-pro`) | 10 | 10 | 10 | 10 |
| Porträt (pixflux, 1 Versuch) | 1 | 1 | 1 | 1 |
| Gehen (5 Richtungen) | 5 | 5 | 5 | 5 |
| Pfeifen (5 Richtungen) | 5 | 5 | 5 | 5 |
| Charakter-Geste (Geld einstecken) | 5 | 0 | 0 | 5 |
| **Kern (Auftrag: Stehen, Gehen, Pfeifen, bei Bestechlich Geld)** | | **21** | **21** | **26** |
| Optional Karte zeigen | 5 | 5 | 5 | 5 |
| Reserve Neubestellung: Standfigur ein Mal, Porträt zwei Mal | 12 | 12 | 12 | 12 |
| **Obergrenze je Figur** | | **38** | **38** | **43** |

- **Kern gesamt: 68 Generationen** (21 + 21 + 26).
- **Mit Karte für alle: 83.**
- **Obergrenze mit je einer Neubestellung der Standfigur und zwei Zusatzporträts: 119.**
- Guthaben am 12.12.: 2.894 Generationen (`/balance`); der Auftrag liegt bei rund 2 bis 4 Prozent davon. Er gehört nicht in die Töpfe „GMs/Sponsoren/Items“ oder „Kulissen“, sondern in den Topf „neuer Kader und Reparaturen“ des Dezember-Rahmens.
- Annahme „1 je Richtung“ gilt, weil Figuren dieser Größe unter der 92-px-Grenze bleiben. Streng ist breiter gebaut (Orkin): wächst ihr Animations-Canvas auf 96 px oder mehr, kostet jede 16-Bilder-Richtung 2 (Gehen dann 10 statt 5). Das ist im ersten Ergebnis an der Streifenhöhe ablesbar, bevor die weiteren Richtungen bestellt werden: **erst eine Richtung Gehen bestellen, Streifenhöhe prüfen, dann die übrigen vier.**
- Nicht enthalten: Diagonalen für den bestehenden neutralen Schiri (die vier Stehbilder sind kostenlos abrufbar; Gehen und Pfiff in Südost/Nordost je Animation 2 Generationen, zusammen 4).

## Vorgehen bei Freigabe

1. Stilprobe: nur die drei Standfiguren (30 Generationen), Vergleichsbogen mit den Prompts, Chris-Review (Name, Rasse, Aussehen).
2. Porträts (3), Review wie GM-Porträts.
3. Animationen je Figur, je Richtung ein POST unter `flock /tmp/pixellab-bestell.lock`, `usage.generations` mitschreiben, Herkunft in `quellen.json`.
4. Export mit `scripts/figuren-sprites-export.py --nur __schiri-streng …` und `scripts/figuren-export-diagonalen.py` für die Diagonalen.
5. Fachkonzept (Einsatzliste, Strafen, Bestechungsrisiko) bleibt getrennt; dieses Dokument legt nur die Figuren fest.
