# Auftrag: Spielerbilder beschreiben

Du bekommst eine Liste von Spielern (id, Name, Bilddatei). Sieh dir **jedes Bild selbst mit dem Read-Werkzeug an** (Pfad `/home/user/Olympiade-der-Welten/public/portraits/<datei>`), eines nach dem anderen, und beschreibe nur, was du **wirklich siehst**. Nichts raten, nichts aus dem Namen erfinden. Ist ein Detail zu klein oder unklar, schreibe `"unklar"` bzw. senke `sicherheit`.

Die Bilder sind Fantasy-/Sci-Fi-Porträts (400x400, teils Pixel- oder Comicstil). Sprache: Deutsch, knapp (Halbsätze). Bei Feldern mit Auswahl **nur** die erlaubten Wörter nehmen.

## Ausgabe
Schreibe eine JSON-Datei (Array, ein Objekt je Spieler, Reihenfolge wie in der Liste) in den genannten Ausgabepfad. Nur gültiges JSON, keine Kommentare. Pro Spieler genau diese Felder:

```json
{
  "id": "player-0001-umbros",
  "wesen": "daemon",
  "wesenFrei": "gehörnter Dämon mit Flügelstummeln",
  "geschlecht": "maennlich",
  "koerperbau": "muskulaer",
  "groesse": "gross",
  "gesicht": "kantig, tiefe Augenhöhlen, rote Augen, Narbe über linkem Auge",
  "mimik": "grimmig",
  "haareKopf": "zwei große Hörner, kahl, Stirnplatte",
  "ruestung": {"art": "platte", "gewicht": "schwer", "details": "schwarzer Plattenharnisch mit Stacheln an den Schultern"},
  "waffen": [{"art": "Streitaxt", "reichweite": "nah"}],
  "kleidung": "zerfetzter roter Umhang unter der Rüstung",
  "farben": ["schwarz", "rot", "eisengrau"],
  "pose": "frontal, Waffe über der Schulter, Kinn gesenkt",
  "wirkung": ["bedrohlich", "brutal"],
  "hintergrund": "Lavalandschaft, Funkenflug",
  "besonderheiten": ["Narbe über linkem Auge", "glühende Augen"],
  "schlagworte": ["dämon", "hörner", "schwere rüstung", "axt", "grimmig", "rot-schwarz"],
  "sicherheit": "hoch",
  "alter": "jung",
  "bildstil": "oelgemaelde",
  "wiedererkennung": "zwei schwarze Raben und violetter Zauberrauch",
  "fanWirkung": "Düsterer Liebling, den man wegen ihrer ruhigen Kälte nicht vergisst.",
  "detail": {"gesamteindruck": "…", "stil": "…", "...": "alle 12 Schlüssel, siehe unten"}
}
```

## Kontrolliertes Vokabular
- **wesen** (eines): `mensch, elf, zwerg, ork, goblin, gnom, daemon, engel, untoter, geist, drache, echse, tier, vogel, fisch_wasser, insekt, pflanze, roboter_konstrukt, elementar, alien, monster, mutant, voidborn, sonstiges`. `wesenFrei` = genauer in 2–6 Wörtern (z. B. „Wolf in Rüstung“, „Eisgolem“).
- **geschlecht**: `maennlich, weiblich, neutral, unklar`
- **koerperbau**: `schmaechtig, schlank, normal, athletisch, muskulaer, massig, unklar` · **groesse**: `klein, mittel, gross, riesig, unklar` (nach Bildeindruck, bei reinem Kopfbild `unklar`)
- **mimik**: `grimmig, zornig, wuetend, ruhig, ernst, freundlich, laechelnd, grinsend, hoehnisch, arrogant, verschmitzt, traurig, veraengstigt, wahnsinnig, leer, konzentriert, gelangweilt, ueberrascht, neutral, unklar`
- **ruestung.art**: `keine, stoff, leder, kette, platte, fell, knochen, chitin_schuppen, holz_pflanze, stein_metall_koerper, magisch_energie, mischung`; **ruestung.gewicht**: `keine, leicht, mittel, schwer`
- **waffen[].reichweite**: `nah, fern, magie`; leere Liste `[]`, wenn keine Waffe sichtbar. `art` frei (Schwert, Bogen, Stab, Pistole, Fäuste/Krallen …). Natürliche Waffen (Klauen, Hörner) nur unter `besonderheiten`, nicht als Waffe.
- **wirkung** (1–3 aus): `bedrohlich, brutal, edel, majestaetisch, heilig, finster, wahnsinnig, unheimlich, niedlich, komisch, elegant, listig, weise, stark, schnell, kalt, edgy, fremdartig, heldenhaft, verspielt, erhaben, abgekaempft, harmlos`
- **sicherheit**: `hoch` (alles klar erkennbar), `mittel`, `niedrig` (Bild unklar/sehr klein/abgeschnitten)
- **farben**: 2–4 Hauptfarben, deutsch, klein geschrieben. **schlagworte**: 5–8, klein geschrieben, ohne Duplikate der Felder oben nur wo nützlich. **hintergrund**: Umgebung/Kulisse in 1–4 Wörtern (z. B. „Lavalandschaft“, „Raumschiffkorridor“, „Wald bei Nacht“, „einfarbig dunkel“), sonst `"keiner"`. **besonderheiten**: 0–4 auffällige Merkmale (Narben, Tattoos, Flügel, Brille, Masken, Hüte, Tiere dabei, Leuchten …), `[]` wenn keine.

Wichtig: Beschreibe das Bild, nicht den Namen. Tiere haben oft Rüstung und Waffen, Roboter oft keine Kleidung: trotzdem jedes Feld füllen (`"keine"`/`[]`, wo nichts da ist). Du bekommst eine Stapel-Datei (JSON-Liste mit id, name, datei) und einen Ausgabepfad. Prüfe am Ende, dass die Datei gültiges JSON ist und genau so viele Einträge hat wie die Liste (z. B. `python3 -c "import json;print(len(json.load(open('PFAD')))"`).

## Weitere Pflichtfelder (kurz)
- **alter**: `kind, jung, erwachsen, mittleres_alter, alt, uralt, zeitlos, unklar` (nach Bildeindruck; Maschinen/Elementare/Götter oft `zeitlos`).
- **bildstil**: `oelgemaelde, digitale_malerei, comic, anime, pixel, 3d_render, foto_realistisch, zeichnung, sonstiges`.
- **wiedererkennung**: genau EIN Merkmal (3–8 Wörter), an dem man die Figur sofort erkennt.
- **fanWirkung**: ein Satz, wie die Figur beim Publikum ankäme (Liebling, Schurke, Kuriosität, Draufgänger …), nur aus dem Aussehen abgeleitet.
- `geschlecht` bleibt wie oben.

## Pflichtfeld `detail` (sehr ausführliche Charakterbeschreibung, ersetzt `beschreibung`)
Zusätzlich zu den strukturierten Feldern schreibst du je Spieler ein Objekt `detail` mit **12 Textabschnitten, je 2 bis 5 ganze Sätze** (insgesamt etwa 400–600 Wörter). Das ist der dauerhafte Charaktertext in einer Datenbank; ein Leser, der das Bild nie sieht, muss die Figur bis ins Kleinste vor sich haben (Chris: „Größe, Mimik, Gestik, Stil, was für Klamotten“). Schlüssel genau so, Werte Fließtext ohne Aufzählung und Markdown:
- `gesamteindruck`: Wer/was ist das, Alter und Geschlecht soweit erkennbar, erster Eindruck, Bildstil (Ölgemälde, Comic, Pixel, 3D-Render …).
- `stil`: Stilrichtung der Figur (Fantasy, Steampunk, Sci-Fi, Horror, Ritter, Wildnis …), Epoche/Kultur, was an Design und Details typisch ist.
- `groesseStatur`: Körpergröße im Verhältnis (zum Bild, zu Begleitern), Statur, Muskeln, Proportionen, Haltung des Körpers.
- `gesicht`: Gesichtsform, Augen (Farbe, Form, Blick), Brauen, Nase, Mund, Haut/Fell/Schuppen/Material, Narben, Bemalung, Bart, Zähne, Ohren, Hörner.
- `haareKopfschmuck`: Frisur, Haarfarbe/-länge, Helm, Krone, Hut, Hörner, Kopfschmuck.
- `mimik`: genauer Gesichtsausdruck und was er ausdrückt (Emotion, Absicht, Stimmung).
- `gestikPose`: Haltung, Handbewegung/Gestik, Blickrichtung, Standbein/Gewicht, Bewegung, Spannung, was die Figur gerade tut.
- `ruestung`: jedes Teil einzeln (Helm, Schultern, Brust, Arme, Hände, Gürtel, Beine, Stiefel), Material, Zustand (neu, zerschlissen, blutig, verziert, Rost), Gewicht; „keine Rüstung“ ausdrücklich sagen, wenn keine.
- `kleidung`: Kleidung und Schmuck (Stoffe, Schnitt, Umhang, Gürtel, Amulette, Ringe, Tattoos), Zustand und Eindruck (edel, ärmlich, wild).
- `waffenGegenstaende`: jede Waffe und jeder Gegenstand einzeln, Art, Größe, wie gehalten, Zustand, Zauber-/Leuchteffekte, Begleiter (Tiere, Geister) – oder ausdrücklich „keine“.
- `farbenLichtHintergrund`: Hauptfarben und Materialien, Lichtstimmung, Leuchteffekte, Hintergrund/Umgebung und Wetter.
- `ausstrahlungCharakter`: Wie wirkt die Figur auf einen Betrachter (bedrohlich, edel, wahnsinnig, gutmütig …) und was die Optik über Charakter und Herkunft **vermuten** lässt (als Vermutung formulieren). **Keine Spielrolle, keine Kampfweise, keine Stärke/Schwäche** (nicht „Fernkämpfer“, „taktisch“, „Tank“): die echten Spielwerte sind anderswo festgelegt und dürfen nicht widersprochen werden.
Nur Beobachtetes als Tatsache schreiben, Deutungen klar als Deutung. **Keine Leerfloskeln:** Was nicht zu sehen oder nicht vorhanden ist (kein Standbein sichtbar, keine Narben, keine Rüstung), wird weggelassen; nur wenn das Fehlen für die Figur wichtig ist (z. B. „völlig unbewaffnet“, „trägt keine Rüstung, nur Stoff“), ein kurzer Satz. Ein Abschnitt darf dann auch nur 1 Satz haben; ein Abschnitt ohne Inhalt bekommt `""`. Länge insgesamt eher 300–500 Wörter. Anführungszeichen im Text vermeiden oder als \\" maskieren.
