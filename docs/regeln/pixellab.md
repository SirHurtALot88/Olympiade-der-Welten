# PixelLab: Figuren, Animationen, Assets

Fachregeln aus der Wurzel-`CLAUDE.md`, wörtlich übernommen (Auslagerung 05.12.). Lesen: bei jeder Bestellung, jedem neuen Bildasset, jeder Figur- oder Animationsfrage.
Überholtes und Verlauf stehen in `docs/CLAUDE-ALT.md`.

## Freigabe und Rahmen Dezember (Chris, 07.12.) — gilt vor den älteren Rahmen unten

Chris am 07.12., wörtlich: „ich habe wieder pixellab generationen freigeschaltet, 5k stück haben wir für den Monat! … du bekommst
hiermit schon mal die freigabe die assets hintergründe etc zu bauen die du noch offen hattest, oder ggf. neue bilder für items,
die GMs und ALLE benötigten für die Sponsoren! Bitte GMs und Sponsoren reviewen dass die auch sauber und passend dann aussehen!“

- **Freigegeben:** offene Kulissen/Hintergründe, neue Item-Bilder, GM-Porträts, **alle** Sponsor-Wappen (alle 200 Dachmarken, nicht
  mehr nur die gerade genutzten wie am 22.11.). **Weiter gesperrt:** neue Spielfiguren und Animationen (Abschnitt unten).
- **Review ist Pflicht:** jedes GM-Porträt und jedes Wappen wird angesehen (rassengerecht, richtiges Geschlecht, Büste statt
  Ganzkörper, kein echtes Markenzeichen auf Kleidung; Wappen mit Schild und leerem Banner, ohne Schrift, kein kopiertes Logo).
  Missratene werden von Hand mit geändertem Prompt neu bestellt (`gm-neu` bzw. `ersetze` in den Skripten), nie automatisch.
- **Rahmen Dezember (Chris, 07.12., Antwort „1 ja“):** 5000 Generationen im Monat; **höchstens 1200 für GMs, Sponsoren und Items,
  höchstens 1500 für die Kulissen von Climbing und Takeshi, der Rest für I-Spy/Breaking-Kulissen, den neuen Kader und Reparaturen;
  keine feste Reserve** — ungenutzte Generationen werden laut Konto in den nächsten Monat übernommen. Damit sind der Rahmen vom
  17.11. (1000 für 10 Tage, Reserve 150) und „Reserve 0“ vom 24.11. überholt.
- **Bestellregeln unverändert:** Kosten vorher schätzen, `/balance` lesen, je Bild genau ein POST, nie automatisch wiederholen,
  `flock /tmp/pixellab-bestell.lock` (je Bild, damit andere Besteller dazwischenkommen), `usage.generations` protokollieren,
  Stilprobe zuerst, Herkunft in die `quellen.json`. `scripts/lib/pixellab_api.py` wiederholt POSTs bei 5xx/Zeitablauf und wird
  für Bestellungen nicht benutzt, solange das nicht behoben ist.
- Stand GMs, Sponsoren, Items: `docs/design/pixellab-gm-sponsor-items-07-12.md`.

## Haut, Ausschnitt, knappe Kleidung: ausdrücklich erlaubt, cool statt sexualisiert (Chris, 07.12.)

Wörtlich: „tiefer Ausschnitt, knappe Klamotten und so, das ist auch genauso gewünscht. Das wollen wir ja auch bei den
Pixelfiguren, weil wir ja teilweise Charaktere haben, die viel Haut zeigen und etwas sexier unterwegs sind. Und wir wollen halt
diese Power, diese Selbstbestimmtheit der Frau. Sie kann anziehen, was sie will und sich darin wohlfühlen etc. Wir wollen halt
nicht sexualisieren, sondern die sollen halt cool aussehen.“

- Zeigt das Originalbild viel Haut, Ausschnitt oder knappe Kleidung, übernimmt die Figur bzw. das Porträt das. Kein Grund für
  eine Neubestellung und kein QS-Mangel; nicht „entschärfen“.
- Haltung und Ausdruck: selbstbewusst, stark, cool (Pose, Blick, Auftreten), nicht anzüglich inszeniert.

## PixelLab-Tod-Animationen: zum Charakter passend wählen, nicht generisch kippen lassen

Chris am 07.11., im Kontext der 360-Charaktere-Animationsreparatur, wörtlich: „Generell darfst du
passend zum Charakter auch den Tod wählen. Also auch blutiger und brutal möglich. Das einfach nach
hinten oder vorne kippen sieht manchmal aus wie hinfallen." Gilt für alle PixelLab-Figuren, nicht
nur für den Anlass-Fall (genta, Batch 11 der Animationsreparatur): die Tod-Animation darf — wenn
es zum Charakter passt — explizit blutig/brutal ausfallen (Belege dafür: Kanonen-Panzertiere
kippen auf den Rücken statt kurz zu blinken, Batch 1; ein gewöhnlicher Büro-Typ bekommt einen
Herzinfarkt-Tod statt Kampf-K.o., Batch 10). Ein reines Vorne-/Hinten-Kippen ist nur dann in
Ordnung, wenn es wirklich wie ein K.o. wirkt — wirkt es nur wie ein Hinfallen, zählt das als
Mangel und braucht eine charakterspezifischere Pose, kein 0815-Umkippen.

## Blut: nicht in Angriff/Treffer einbacken, im Tod passend zur Kreatur (Chris, 07.12.)

Wörtlich: „dann nimm das mit auf was deine beschreibungen die animationen etc angeht - heißt aber auch du musst noch mal ne
QS machen und ggf diverse spieler mit ihren angriffen noch mal anpassen! Bei todesanimationen darf blut spritzen, da kann
aber auch grünes kommen je nach kreatur - oder sowas wie das verwelken was du bei dem walddrachen hast das ist sehr schön!
so kreatives gefällt mir sehr gut und gibt denen richtig charakter!“

- **`angriff` und `treffer`: keine Blutspritzer, Fontänen oder Lachen in der Animation.** Blut im Prompt **nicht erwähnen,
  auch nicht verneint**: „no blood effects, no blood splatter“ holt bei pixminimax das Blut erst herein (Blut-QS 07.12., Stilprobe
  kam blutrot zurück). Stattdessen positiv beschreiben, z. B. „Only a small white impact flash, nothing else flies off“. Blut bei Treffern kommt später als eigener Effekt im Spiel (eingefärbt
  je Kreatur, je nach Treffer stark/schwach/gar nicht) – Konzept und Mockup zuerst.
- **Ausnahme Aussehen:** Was zum Charakter gehört (blutverschmierter Körper, blutiges Beil), bleibt an der Figur.
- **`tod`: Blut erlaubt, aber in der Farbe der Kreatur** (rot für Menschen/Elfen, grün für Aliens/Echsen, blau für Aqua,
  schwarz-rot für Untote/Dämonen, Öl/Funken für Konstrukte, Steinsplitter für Golems, Gold für Göttliche – im Zweifel
  das Originalbild). **Kreative Tode statt Blut sind ausdrücklich erwünscht** (Vorbild Bluschel: welkt, wird braun,
  zerfällt; Morphobrick zerfällt in Bausteine; Mortadellos Roller kippt, die Knochen fallen auseinander).
- **QS-Pflicht für den Bestand:** Figuren mit eingebackenem Blut in `angriff`/`treffer` oder falscher Blutfarbe im `tod`
  werden nachbestellt (Protokoll in `docs/design/blut-qs-07-12.md`).

## PixelLab-Charaktere und -Animationen: keine neuen ohne Freigabe — Requisiten bleiben frei

Chris am 09.11., nachdem ein Agent für ein neues Spurt-Format ungefragt drei neue PixelLab-
Animationen für eine einzelne Figur bestellt hatte, wörtlich: „moment du darfst nicht einfach
irgendwelche animationen anlegen!!! die sind sau teuer wenn wir das für [den ganzen
Figuren-Bestand] machen deswegen haben wir nur die basis animationen bisher! du musst erstmal
auskommen damit bis ich es dir erlaube!" **Keine neue PixelLab-Animation für eine bestehende
Figur und keine neue Figur — auch nicht „nur für eine Testfigur" oder „nur probeweise" — ohne
Chris' ausdrückliche Freigabe für genau diesen Fall.** Grund, von ihm selbst am 10.11. präzisiert:
eine Animation oder ein neuer Charakter ist teuer in der Summe, weil sie potenziell für den
gesamten, großen Figuren-Bestand anfällt, nicht nur für eine Figur. Das gilt unabhängig davon,
wie viel besser eine Mechanik oder eine neue Kamera-Ansicht damit aussähe: der bestehende
Animationsbestand (Grundposen plus die bereits abgeschlossene „Nord"-Ergänzung) ist das, womit
jede neue Disziplin, jedes neue Format und jede neue Kameraperspektive auskommen muss, bis er
selbst grünes Licht für mehr gibt. Ein Agent, der eine fehlende Pose bemerkt, schlägt sie vor
(mit Umfang-/Kostenschätzung wie seinerzeit bei der Nord-Animation-Kampagne) statt sie selbst zu
bestellen.

**Ausdrücklich NICHT von dieser Sperre betroffen, Chris am 10.11. wörtlich: „du darfst PixelLab
Assets generieren, aber keine Charaktere oder Animationen [...] die normalen Assets, die wir
brauchen, wie eine Schatztruhe oder eine Kiste oder solche Dinge, die darfst du auch so weiterhin
generieren":** gewöhnliche Requisiten/Objekte (Kisten, Schatztruhen, Gerätschaften, Kulissen-
Versatzstücke und Ähnliches) bleiben frei bestellbar, wie bisher — der Kostentreiber ist die
Vervielfachung über den ganzen Figuren-Bestand, die bei einem einzelnen Requisiten-Sprite nicht
anfällt. Im Zweifel (eine neue Art von Objekt, die einem Charakter sehr nahekommt, z.B. ein
Maskottchen oder eine Kreatur) lieber einmal nachfragen statt anzunehmen.

**Arenen und Effekte dürfen ohne Rückfrage bestellt werden (seit 24.12. durch Opus; Chris, 17.11.): „fable darf für optik und
verbesserungen der arenen und effekte von sich aus bestellen! freigabe erteilt".** Gilt für
Kulissen, Requisiten und VFX (auch kleine UI-Rahmen/Icons als Requisiten) — **nicht** für neue
Charaktere und Animationen, die bleiben gesperrt. Rahmen, gesetzt am selben Tag: etwa **1000
Generationen für 10 Tage** (Guthaben 1041,7 am 17.11.), **kein Nachkauf** (Chris: „nachkaufen
nein"), **Reserve 150 unantastbar** — **seit 24.11. Reserve 0** (Chris: „das Pixel Lab Guthaben kannst du jetzt als Minimum auf 0
setzen, weil in 3 Tagen läuft das Ding aus und wir wollen es ja eh maximal gut nutzen“; Ablauf etwa 27.11.); vor jeder Bestellung Kosten schätzen und `/balance` lesen,
danach `usage.generations` aus der Job-Antwort protokollieren (die Kontodifferenz taugt nicht,
solange mehrere bestellen); **Bestellungen werden nie automatisch wiederholt** (ein POST nur
einmal) und laufen unter `flock /tmp/pixellab-bestell.lock` (nur ein Besteller zugleich); erst
Stilprobe, nur Treffer einbauen; Herkunft in die `quellen.json`. Stand und Töpfe:
`docs/design/offene-punkte-entscheidungen-17-11.md`.

**REMAKE statt Übertragung — GANZ WICHTIG (Chris, 17.11.):** „wichtig ist dass wir die designs
wirklich von pixel lab verwenden und nicht einfach die alten hässlichen 1:1 übertragen und
kopieren sondern REDESIGN als REMAKE/2D HD … sonst sieht so was wie time trial moderner aus und
spurt bleibt hässlich, das geht nicht". Jede Arena/Kulisse, die auf PixelLab umgestellt wird, wird
**neu gestaltet** (eigenes Areal, Tiefenstaffelung, Licht, Requisiten im 2D-HD-Look wie I-Spy,
HYROX-Arena, TDM), nicht der alte Entwurf mit neuem Bildmaterial nachgebaut. **Kein Gefälle**
zwischen den Disziplinen: vor einer neuen Arena prüfen, ob eine verwandte Disziplin (Zeitfahren
↔ Spurt ↔ Staffel ↔ Takeshi) sichtbar moderner aussähe, und diese gleich mitziehen. Dazu: mehrere
verschiedene Arenen/Varianten je Disziplin mit eigenen Assets (z. B. Takeshi), nicht eine Karte mit
Umfärbung.

## Eigener Kader: immer alle Figuren — Animationsfehler sofort beheben, alles lokal speichern (Chris, 21.11.)

Wörtlich: „mein Kader sollte auf jeden Fall immer alle Figuren generiert haben + die Basis-Animationen“. **Freigabe ohne
Rückfrage:** Hat ein Spieler im Kader des menschlichen Teams keine PixelLab-Figur (Index `data/generated/figuren-sprites.json`),
wird sie mit den Basis-Animationen (walk/angriff/treffer/tod, Süd/Ost/Nord, Kanon in `scripts/figuren-bestelle-animationen.py`)
erzeugt — auch bei neu verpflichteten Spielern. Für andere Teams gilt weiter die Sperre oben. Erste Runde 21.11.: sechs Figuren
für Death Peaches, 147 Generationen (`docs/design/figuren-kader-dp-21-11.md`).

Wörtlich: „wenn die Figuren von hinten sich nach vorne drehen, ist das IMMER ein Grund es zu fixen! … solche Bugs musst du nicht
beschreiben, sondern wenn du sie findest fixen … für Fixes hast du immer ne Freigabe, weil ich erwarte, dass die Animationen, die
wir haben, wenigstens sauber sind und runtergeladen werden und bei uns auf dem Server auch gespeichert werden“. **Reparaturen an
bestehenden Animationen** (falsche Richtung, Drehung zur Kamera in Nord-Animationen, doppelte Waffen, Effekt in falsche Richtung,
fehlende/kaputte Frames) **brauchen keine Rückfrage** — gefunden heißt nachbestellen (nur die fehlerhafte Richtung, an dieselbe
Gruppe, gleiche Framezahl), nicht beschreiben. Es gelten die Bestellregeln (flock, ein POST, Reserve laut Abschnitt oben, `usage.generations`
protokollieren). **Jede Animation liegt vollständig lokal** unter `public/sprites/figuren/<slug>/` im Repo (und damit auf dem
Server); nichts darf zur Laufzeit von PixelLab nachgeladen werden.

## Nur noch PixelLab-Assets — für alle zwanzig Disziplinen

Chris am 17.11., wörtlich, nachdem die I-Spy-Hallen mit PixelLab neu gebaut worden waren: „Das mit
Pixel lab gilt auch für alle anderen diszis! Wir nutzen keine alten Assets mehr sondern nur noch eie
aus Pixel lab". **Jedes neue sichtbare Bildasset (Kulisse, Boden, Requisit, Falle, Möbel, Objekt) wird
mit PixelLab erzeugt — nicht mehr aus OpenGameArt, Kenney oder anderen Paketen, nicht mehr als
Canvas-Primitive aus Code und nicht mehr aus den alten Szenen-HTMLs unter `public/szenen/`.** Das
gilt für alle zwanzig Disziplinen, nicht nur für I-Spy. Bestehende Nicht-PixelLab-Assets werden nach
dem Audit `docs/design/pixellab-nur-neue-assets-audit-17-11.md` in Wellen ersetzt (Reihenfolge und
Kosten dort; bestellt wird, was Chris freigibt). Herkunft jedes neuen Assets steht in
`public/sprites/kulissen/quellen.json` bzw. `public/sprites/arena/quellen.json`. **Unverändert
gesperrt bleiben neue Charaktere und neue Animationen** (siehe Abschnitt oben) — diese Regel betrifft
nur Requisiten und Kulissen.

**Zielbild (Chris, 17.11.): ein einheitlicher PixelLab-Stil für ALLE zwanzig Disziplinen.** Wörtlich:
„Alle Diszis sollen am Ende den gleichen Pixel lab Stil haben und die Assets davon! Das ist das
Target." Das ist der Zielzustand des Gesamtprojekts, nicht nur eine Regel für Neues: am Ende kommen
Kulisse, Boden, Requisiten, Effekte und (soweit sichtbar) HUD-Elemente jeder Disziplin aus
PixelLab und wirken wie aus einer Hand. Wo eine Disziplin optisch noch „alt" aussieht (zuletzt
Chris am 17.11. über die lange HYROX-Bahn im Vergleich zu den neuen Arenen), ist das ein
Arbeitsauftrag, kein Geschmacksthema. Die Ersatz-Reihenfolge steht im Audit
`docs/design/pixellab-nur-neue-assets-audit-17-11.md` (Wellen A/B/C) und im HYROX-Optikkonzept
`docs/design/hyrox-optik-konzept-17-11.md`. Chris hat am 17.11. zusätzlich HUD, Effekte und den
Schiedsrichter (als einzige freigegebene neue Figur) ausdrücklich in den PixelLab-Stil einbezogen.

## Figuren: Maßstab ist das Originalbild, QS der Standfigur vor jeder Animation (Chris, 07.12.)

Wörtlich: „kannst du als referenz nicht das ursprüngliche BILD nehmen anstatt die ursprüngliche figur? so wollen wir das ja
generell machen und daran müssen wir messen. Und sinnvoll wäre eh immer eine QS zu machen beim generieren BEVOR man dann in die
animationen geht, also immer nur den stillstehenden charakter zeigen und animationen nur wenn der wirklich aussieht wie die vorlage.“

- **Vorlage jeder Figur ist das Originalbild** (Porträt/Konzeptbild des Spielers), nicht eine schon vorhandene Pixel-Figur.
  Treue wird immer gegen dieses Bild gemessen.
- **Zwei Stufen:** erst nur die Standfigur (alle Richtungen) erzeugen, im Vergleichsbogen neben dem Originalbild zeigen und
  prüfen (Silhouette, Farben, Merkmale, Körperform – z. B. keine Beine bei Schlangen-/Fischwesen). **Animationen werden erst
  bestellt, wenn die Standfigur die Vorlage trifft.** Trifft sie nicht: Standfigur neu, keine Animationen auf einen Fehlgriff.
- Animationskosten bleiben das Maß: eine Animation darf je Richtung nur 1 Generation kosten (Chris, 07.12.: „wichtig ist nur
  dass die animationen pro richtung immer 1 kosten! das ist das teure am ende!“). Messgrundlage und Grenzen je Größe:
  `docs/design/pixellab-stilprobe-figuren-07-12.md`.
- **Größe: 80×80 Chibi bleibt Standard** (Chris, 07.12., nach der 168er-Probe: „ok bleib beim alten chibi look mit 80px“).
  168 über `create-character-pro` ist erprobt (Basis 25, Animation 1 je Richtung bei 12 Bildern), aber nur für Ausnahmen wie
  echte Nahaufnahmen; v3 nicht für Figuren (nimmt kein Bild als Vorlage).
- **Ausdruck wie im Bild:** Ist das Originalbild brutal, blutig oder böse, wird die Figur genauso gebaut (Chris, 07.12.:
  „bitte auch so brutal bauen wie auf dem bild“) – ausdrücklich in den Prompt schreiben, in der QS prüfen, nicht „brav“.

## Figuren: Eigenheiten des Charakters in Figur und Bewegung (Chris, 07.12.)

Wörtlich: „die charaktere haben ihre eigenheiten und diese soll man auch in der fertigen figur oder ihren angriffen
bewegungen etc wiederfinden“.

Bestätigt am 24.12., nach einer Probe mit den Spielertexten als Figuren-Auftrag, wörtlich: „wir bleiben beim bisherigen weg wo
du noch paar beschreibungen dazu lieferst die beschreiben was der charakter tut oder ihn ausmacht damit die animationen cool
werden“. Also: **Porträt bleibt die Vorlage der Figur**, der Agent ergänzt ein paar Sätze, was die Figur tut und was sie
ausmacht. Die Vorgeschichte (`data/source/spieler-lore.json`) kann dafür Stoff liefern, taugt aber nicht allein als
Bildbeschreibung.

Arbeitsregel aus der zweiten Probe am 24.12. (Porträt als Vorlage, Auftragstexte per Skript aus Beschreibung und Geschichte):

- **Fürs Aussehen zählt das Porträt.**
- **Je Animation ein kurzer englischer Satz, was sich bewegt**, abgeleitet aus `data/generated/spieler-optik.json` und der
  Vorgeschichte, z. B. „whips her long dark tentacles forward and lashes them hard at an enemy in front of her, then returns to
  the starting pose“. **Keine ganzen Geschichten in den Animationsauftrag:** damit stand die Figur still oder griff nicht an,
  auch „attack“ allein brachte fast nichts.
- **Genug Platz auf der Leinwand**, damit Tentakel, Schweif, Flügel oder Waffen nicht abgeschnitten werden; jede Animation vor
  der Abnahme Bild für Bild ansehen. Ab 96 px kostet eine Richtung 2 Generationen statt 1: dann 12 statt 16 Bilder nehmen
  (Grenze von Chris am 07.12., siehe oben).
- **Nicht getrennt geprüft:** Die Skripttexte waren deutsch und lang, die wirksamen Sätze englisch und kurz. Ob die Sprache
  oder die Länge den Ausschlag gab, ist offen; je Fall gab es nur einen Versuch.

- **Vor jeder Bestellung die Eigenheiten aus Bild und Namen sammeln** (Markenzeichen, Requisit, Gimmick, Wortspiel im Namen,
  Haltung). Beispiel: Jolia Noireclair („noir éclair“) trägt ein schwarzes Eclair und wirft es im Angriff; Korgo Velvetmane
  Gehstock und Zigarre; Kaelthra den blutigen Kadaver; Morphobrick besteht aus Bausteinen.
- **Standfigur:** die Markenzeichen müssen in allen Richtungen sichtbar sein (QS-Punkt).
- **Animationen:** Angriff, Treffer, Tod und, wo es passt, Walk greifen die Eigenheit auf (Eclair-Wurf, Stockhieb und
  Zigarrenrauch, Kadaver als Waffe, Zerfall in Bausteine beim Tod) statt generischer Bewegungen. Die Aktionsbeschreibung je
  Animation steht vor der Bestellung im Doku-Abschnitt der Figur.
- Was die Engine nicht als Sprite-Animation abbilden kann (z. B. ein fliegendes Wurfgeschoss), wird als Requisite/VFX
  vorgeschlagen; Requisiten und VFX sind frei bestellbar.

### Chibi ist Pflicht: süß, aber ernst (Chris, 24.12.)

Wörtlich: „Wir wollen weiter diesen cuten aber serious look, dass die figuren süß sind aber es auch brutal und blutig werden
kann“. Also: großer Kopf, kleiner kräftiger Körper, 80×80; süß, aber ernst, darf brutal und blutig werden.

**Prüfung vor jeder Abnahme**, Standfigur Süd neben Vision, Amber, Runo (`public/sprites/figuren/<slug>/south.png`):
Figurhöhe im 80er-Bild etwa **50 bis 65 Pixel** (alte Figuren meist um 54) und **Kopf mindestens rund ein Drittel** der
Figurhöhe (mit Haaren oder Kapuze, ohne Hörner und Waffen). Etwa 71 Pixel und ein Viertel Kopf heißt: kein Chibi, nicht
einbauen, keine Animationen darauf bestellen.

**Rezept vom 07.12.** (damit sind Vision, Amber, Runo u. a. entstanden): `POST /create-character-pro`, `image_size` 80×80,
`method` `create_from_concept`, `concept_image` = Porträt, `template_id` `custom`, `view` `low top-down`, kein Stil-Anker,
Text englisch nach diesem Muster, wörtlich Lithara:

> Lithara, a Bard of race Demon, archetype Succubus/Trickster/Ambassador. A confident, powerful, cool, elegant and sly
> demoness with a knowing smile. Pale skin, glowing red eyes, dark red lips, long pointed elf ears, long wavy black hair and
> two large curved black ram horns curling back from her head. She wears an ornate black gothic gown with fine embroidered
> patterns, a tall stiff collar with a white lace ruff at the neck, long sleeves and a long flowing skirt down to the floor,
> and one large dark bat wing with a red inner membrane folded behind her back. In her right hand she holds one single glossy
> red apple raised in front of her chest. No second prop. Compact pose with a small margin inside the frame. Chibi proportions
> like a cute game sprite. Full body pixel art character.

**Seit 24.12. nur mit Stil-Vorbild.** Ohne kamen an dem Tag alle fünf Standfiguren 71 bis 72 Pixel hoch und erwachsen heraus,
auch die eine (Lucky) mit genau dem Muster oben. Vermutlich zeichnet PixelLab seither anders; belegt ist das nicht. Derselbe
Lucky-Auftrag mit zwei Feldern zusätzlich traf den Look (63 Pixel, Kopf rund ein Drittel, keine Kleidung, Haare oder Waffen
vom Vorbild übernommen):

- `style_character_id`: `ba48d5d0-c5d6-4bc3-b586-5ff92f547058` (Amber: menschlich, ohne Flügel und Umhang)
- `style_description`: „Take only the chibi body proportions, outline and shading from the style character. Clothing, hair,
  face and items come from the concept image.“

`scripts/figuren-erzeuge-basis-charakter.py` reicht `style_character_id` aus der Auftragsdatei durch, `style_description` noch
nicht. Belegt ist das mit **einem** Versuch an einer menschlichen Figur; für Monster und Wesen ohne Menschenkörper ist es
offen. Erst die Prüfung oben bestehen, dann animieren.

### Eigener Bewegungssatz je Animation (Chris, 24.12.)

Wörtlich: „heißt für die zukunft was animationen angeht musst du wirklich dann custom sätze vorbereiten die zum char passen
von attack bis laufen etc“.

- **Vor der Bestellung** steht für jede bestellte Bewegung ein eigener, zur Figur passender englischer Satz in der
  Auftragsdatei (`subjekte.json`, Felder `walk`, `angriff`, `treffer`, `tod` bei `scripts/figuren-erzeuge-basis-charakter.py`;
  Stehen, Jubel u. a. genauso, falls bestellt), damit man ihn vorher prüfen kann.
- **Kein allgemeines „attack“ oder „walk“**, auch nicht die Vorgabetexte des Skripts.
- **Alle 8 Richtungen abzüglich der gespiegelten** (Chris, 24.12., wörtlich: „man sieht alle 8 richtungen abzüglich spiegeln
  wie immer dabei bleiben wir auch!“): jede Bewegung in Süd, Südost, Ost, Nordost und Nord; die Westseite wird gespiegelt.
  Das Basis-Skript bestellt nur Süd, Ost, Nord, die Schrägen kommen dazu.

## Bei jeder neuen Freigabe / jedem neuen Monat: PixelLab-Neuerungen prüfen

Chris am 07.12., wörtlich: „bitte prüfe changes bei pixellab ob es dinge gibt die unsere vorgaben verändern könnten, das muss immer gemacht werden wenn ich neues budget freigebe bzw iwr einen neuen monat buchen, kann ja sein dass es verbesserungen gab etc“. **Immer wenn Chris neues PixelLab-Budget freigibt oder einen neuen Monat bucht, prüft ein Agent vor der ersten Bestellung die Neuerungen** (nur lesen, nichts bestellen): OpenAPI und `llms.txt` auf `api.pixellab.ai`, MCP-Doku, Preis-/AGB-Seiten, `GET /v2/balance` und `GET /v2/pro-flash/cost`, dazu Abgleich der von unseren Skripten genutzten Endpunkte und Felder. Ergebnis: neues Prüfdokument `docs/design/pixellab-neuerungen-<TT-MM>.md` nach der Vorlage `docs/design/pixellab-neuerungen-07-12.md` (Quellen mit Abrufdatum, Änderungen, je „betrifft uns?“ und Empfehlung); Skriptänderungen nur als Empfehlung, bestellt wird erst danach.

## Sichtprüfung vor „fertig“ (Chris, 12.12.)

Wörtlich: „wenn du zb assets erstellst etc bitte erst sichtprüfung machen bevor du sie als fertig meldest damit wir wissen sie funktionieren und sind im game auch sauber“.

- **Assets und jede sichtbare Änderung gelten erst als fertig, wenn der Agent selbst eine Aufnahme bzw. die Darstellung im Spiel angesehen hat.** Bild bestellt, Datei da oder Test grün genügt nicht.
- Im Bericht steht, was angesehen wurde (Pfad der Aufnahme) und was dabei auffiel; Mängel werden vor der Fertigmeldung behoben oder offen genannt.
- Ergänzt die Kontaktbogen-Pflicht (`docs/regeln/ui-stil.md`) und die Sichtprüfung am echten Spielstand; ersetzt sie nicht.
