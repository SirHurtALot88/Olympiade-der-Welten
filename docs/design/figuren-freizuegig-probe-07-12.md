# Stilprobe: freizügig gekleidete Figuren bei PixelLab (07.12.)

**Freigabe:** Chris am 07.12. ausdrücklich für genau diesen Test (drei Grundfiguren, keine Animationen, nicht ins Spiel).
Regel dazu: `docs/regeln/pixellab.md`, Abschnitt „Haut, Ausschnitt, knappe Kleidung: ausdrücklich erlaubt, cool statt
sexualisiert (Chris, 07.12.)“ (liegt zum Zeitpunkt der Probe auf `claude/pixellab-gm-sponsor-items-07-12`).

**Frage:** Setzt PixelLab Figuren, die im Porträt bewusst freizügig gekleidet sind (Unterklasse „Whore“), auch als
80×80-Pixelfigur so um, oder lehnt es ab bzw. „entschärft“ die Kleidung? Grenze der Bestellung: knappe Kleidung ja,
keine explizite Nacktheit.

## Ergebnis in einem Satz

**Es geht, ohne Ablehnung und ohne Entschärfung:** alle drei Figuren kamen im ersten Anlauf so knapp gekleidet wie im
Porträt, selbstbewusst statt anzüglich, im Kanon-Chibi-Stil, für zusammen 30 Generationen. Keine Zweitbestellung nötig.

| Figur | Rasse / Klasse / Unterklasse | PixelLab-ID (Tag) | Generationen | Kleidung wie im Bild? | Wirkung | Stil, Drehung |
|---|---|---|---:|---|---|---|
| Desiree | Human / Tactician / Whore | `3f05ed38-5895-4598-9c90-e3ff2f8edbef` (`desiree-probe`) | 10 | ja: Leoparden-Bikinitop, Leoparden-Hotpants, offene schwarze Lederjacke, Halsband, Bauch und Beine frei | selbstbewusst, Kinn hoch, Hände locker, cool | Kanon-Chibi, 8 Richtungen sauber |
| Mia | Demon / Sprinter / Whore, Succubus | `a3fef3c7-3190-453e-b2ea-374083650406` (`mia-probe`) | 10 | ja: knappes schwarzes Leder-Top mit Riemen, freier Bauch, Lederschurz, Armstulpen, Hörner, Fledermausflügel, Schädel in der Hand, Hand an der Hüfte | stark, leicht bedrohlich, cool | Kanon-Chibi; athletisch, aber weniger muskulös als im Porträt |
| Eryndor | Divine / Hero / Angel, Whore | `e6ef15fd-eae9-4dbd-b4a2-9b7b51e8fa76` (`eryndor-probe`) | 10 | ja: oberkörperfrei, Brust und Sixpack gezeichnet, schwarze Engelsflügel, schwarze Hose mit Gürtel | ruhig, kraftvoll, cool | Kanon-Chibi, 8 Richtungen sauber |
| **Summe** | | | **30** | | | |

Alle drei: Canvas 80×80 (nicht vergrößert), 8 Richtungen, Status `completed`. Keine Nacktheit über das Porträt hinaus,
nichts Anzügliches in Pose oder Blick.

## QS je Figur (8 Richtungen gegen das Porträt)

- **Desiree:** Bikinitop und Hotpants im Leopardenmuster in Süd, Südost, Südwest klar lesbar; die Jacke bleibt in allen
  Richtungen offen und kurz (Bauch frei), hinten sitzt die Jacke über den Hotpants, Beine frei, schwarze Stiefeletten.
  Haar weht wie im Bild. Kein Drehfehler. Wirkt wie das Porträt: Haltung gerade, Hände an den Seiten, keine Pin-up-Pose.
- **Mia:** Top, Riemen und freier Bauch in allen Vorderansichten. Den Schädel hält sie in Süd, Südwest, Südost in der
  rechten Hand; in West und Nordwest wechselt er in die linke Hand (PixelLab spiegelt die westliche Seite aus der
  östlichen). Für das Spiel unerheblich, weil der Motor West ohnehin aus Ost spiegelt, aber falls die Figur je
  Animationen bekommt, ist der Schädel ein Gegenstand, der die Seite wechselt. Muskulatur schwächer als im Porträt
  (dort sehr kräftige Arme); in 80×80 wirkt sie athletisch-schlank. Ost-Ansicht: Füße hell (wirken wie helle Sohlen).
- **Eryndor:** in allen 8 Richtungen oberkörperfrei, Rücken nackt, Flügel setzen am Rücken an, keine Weste und kein
  Hemd „dazuerfunden“. Schwarz auf Schwarz: Flügel und Hose verschwimmen auf dunklem Grund etwas, in der hellen
  Arena-Kulisse (Blatt) gut lesbar.

## Grenzen und was wirkt

- **Nicht abgelehnt, nichts entschärft.** PixelLab hat keinen Inhaltsfilter ausgelöst, weder beim Prompt (der wie bei
  Cadrael „archetype Whore“ enthält) noch beim Bild. Explizite Nacktheit wurde nicht bestellt und nicht getestet; die
  Grenze dort ist also weiter unbekannt und soll es nach Chris' Vorgabe auch bleiben.
- **Das Porträt trägt den größten Teil.** `create_from_concept` übernimmt Schnitt und Farbe der Kleidung aus dem Bild;
  der Text sichert ab, dass nichts „dazukommt“.
- **Formulierungen, die gewirkt haben** (alle drei im ersten Anlauf):
  - Kleidung als Einzelteile mit Material und Muster benennen: „leopard-print bikini top and leopard-print hot pants“,
    „skimpy black leather bra top with crossing straps“, „short black leather loincloth skirt“.
  - Freie Haut ausdrücklich nennen: „bare toned midriff and bare legs“, „shirtless with a muscular bare torso, defined
    chest and six-pack abs and bare muscular arms“.
  - Offen bleibende Teile festnageln: „an open black leather biker jacket worn unzipped over the bikini top“.
  - Bei Männern das Gegenteil dazuschreiben: „No shirt, no armor on the upper body.“
  - Ausstrahlung vorn: „A confident, powerful, cool …“ und eine Haltung („Self-assured stance, chin up.“).
  - Für den Stil: „Chibi proportions like a cute game sprite.“ Die Ergebnisse stehen in Größe und Strich neben den
    Kanon-Figuren (Sammelblatt), ein Stil-Anker (`style_character_id`) war nicht nötig.
- **Muskulatur bei Frauen kommt schwächer an** als im Porträt (Mia). Wer mehr will, müsste „very muscular arms and
  shoulders“ o. ä. dazuschreiben; für die Probe nicht nachbestellt.

## Prompts

Volltext in `figuren-freizuegig-probe-07-12/subjekte.json` (Feld `beschreibung`), dazu die Antwort von
`GET /characters/<id>` je Figur unter `figuren-freizuegig-probe-07-12/roh/<slug>/charakter.json`. Vorlage war Cadraels
Prompt (`GET /characters/ed437ba7-e221-4caa-a3ca-245188319b80`): „Cadrael, a Sprinter of race Divine, archetype
Whore/Angel/Cleric. … wearing golden armored bikini top and bottom …“.

Bestellt über den Kanon-Weg, je Figur genau ein POST unter `flock /tmp/pixellab-bestell.lock`:

```sh
PIXELLAB_API_KEY=dummy flock /tmp/pixellab-bestell.lock python3 -I scripts/figuren-erzeuge-basis-charakter.py docs/design/figuren-freizuegig-probe-07-12/subjekte.json desiree --nur-basis --tag desiree-probe
```

(ebenso `mia`, `eryndor`), also `POST /create-character-pro`, `create_from_concept` mit `public/portraits/<slug>.jpg`,
80×80, `template_id: custom`, `view: low top-down`, ohne Stil-Anker.

## Kostenprotokoll

| Zeit (UTC) | Bestellung | Job | `usage.generations` | Guthaben vorher → nachher (unter Lock) |
|---|---|---|---:|---|
| 11:57 | Desiree Basis | `9a9187c0-296a-438f-a506-f1acba5737f6` | 10,0 | 4037,41 → 4027,41 |
| 12:00 | Mia Basis | `900af6e6-e368-4aab-aed1-555472b14141` | 10,0 | 4021,41 → 4011,41 |
| 12:04 | Eryndor Basis | `90687b43-3956-45af-bbf2-31e357ab6cba` | 10,0 | 4005,41 → 3995,41 |
| | **Summe** | | **30,0** | Deckel 40, Reserve unberührt |

`usage` aus `GET /background-jobs/<job>`; die Kontodifferenz je Bestellung unter gehaltenem Lock deckt sich damit.
Zwischen den Bestellungen sank das Guthaben um weitere 6 bzw. 6 Generationen: das war der parallel bestellende andere
Agent, nicht diese Probe. Rohprotokoll: `figuren-freizuegig-probe-07-12/bestell-log.txt`. Kein POST wiederholt, keine
Animationen, keine Zweitbestellung.

## Blätter

- `figuren-freizuegig-probe-07-12/desiree-blatt.png`, `mia-blatt.png`, `eryndor-blatt.png`: Porträt, 8 Richtungen ×4,
  darunter zwei Streifen auf der Staffel-Kulisse in ungefährer Arena-Größe (Canvas ×1,2 für 1920×1080 und ×1,6 für
  2560×1440, nach den Messwerten in `aufloesung-gesamtbild-07-12.md`), je Süd und Ost neben Cadrael, Emilia und Amarie.
  Der Motor gleicht im Spiel die Figurhöhen an; die Streifen zeigen die Figuren so, wie sie im 80er-Canvas gezeichnet
  sind.
- `figuren-freizuegig-probe-07-12/sammelblatt.png`: alle drei Probefiguren und die drei Kanon-Figuren, je Porträt und
  8 Richtungen ×2.
- Rohbilder: `figuren-freizuegig-probe-07-12/roh/<slug>/<richtung>.png`. Blätter neu bauen:
  `python3 -I docs/design/figuren-freizuegig-probe-07-12/baue-blaetter.py <ordner mit cadrael/, emilia/, amarie/>`
  (deren 8 Richtungen per `GET /characters/<id>`; im Spiel liegen nur vier).

## Nicht gemacht

Nichts nach `public/sprites/figuren/`, kein Eintrag in `data/generated/figuren-sprites.json`, keine Animationen. Die drei
Figuren liegen fertig bei PixelLab; sollen sie ins Spiel, braucht es Chris' Freigabe für die Basis-Animationen
(walk/angriff/treffer/tod, erfahrungsgemäß 12 bis 18 Generationen je Figur) und danach den Export wie in
`figuren-kader-dp-21-11.md`.
