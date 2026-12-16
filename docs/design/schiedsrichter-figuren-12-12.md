# Schiedsrichter: zehn Charakter-Schiris (Porträts 12.12., Figuren später)

**Stand 12.12.:** zehn Porträts bestellt und gesichtet (Freigabe Chris 12.12., Rahmen 300 Generationen für Schiris und Diagonalen). **Figuren und Animationen: später** (siehe unten, nichts bestellt).
Bezug: `docs/design/spiel-bibel.md` (Dreck-System: „Schiedsrichter sind Charaktere: streng, blind, bestechlich; wer pfeift, steht vorher in der Einsatzliste; nicht jeder ist bestechlich“), `docs/design/kern-konzept-12-12.md` (Iso-Sicht, Diagonalen).

Chris, 12.12., sinngemäß: viel Variation, auch Frauen; Frauen und Männer dürfen sexy Outfits als Schiri tragen, müssen aber erkennbar sein (Armbinde, Pfeife, gestreiftes Element, Karten); die sollen unique sein. Beispiel von Chris: muskulöser Mann, oberkörperfrei, kantiges Gesicht, nur Armbinde und Pfeife (= Brando Bizeps).

## Die zehn (fünf Frauen, fünf Männer)

| Nr. | Name | Rasse | Geschl. | Zug (Folge auf dem Platz) | Beschreibung |
|---|---|---|---|---|---|
| 1 | **Ghoralda Eisenpfiff** | Orkin | w | streng | Ehemalige Ausbilderin einer Strafkompanie; pfeift schon, wenn ein Spieler nur wegsieht, und hat nie einen Platzverweis zurueckgenommen. |
| 2 | **Okto Binde** | Halbriese | m | blind | Blind und stolz darauf: die Binde über beiden Augen trägt er offen; er pfeift nach Gehoer und Bauchgefuehl und zeigt selbstsicher in die falsche Richtung. |
| 3 | **Grabsch Goldzahn** | Goblin | m | bestechlich | Flinker Pfeifenmann, dessen Innentaschen groesser sind als er selbst; nennt Umschlaege 'Aufwandsentschaedigung'. |
| 4 | **Vexia Samtpfiff** | Daemonin | w | sadistisch | Teilt Karten aus, weil sie es liebt: gelb fuer das Vergnuegen, rot fuer den Applaus. Freizuegig im Auftritt, gnadenlos im Urteil. |
| 5 | **Brando Bizeps** | Mensch | m | showman | Oberkoerperfreier Muskelberg, der nach jedem Pfiff posiert; das Publikum liebt ihn, die Spielregeln kennt er nur ungefaehr. |
| 6 | **Silvaris Blattwind** | Elfe | w | regelfuchs | Kennt Absatz 4, Unterabsatz 17 auswendig und pfeift auch, wenn niemand etwas getan hat, nur weil ein Zusatz es erlaubt. |
| 7 | **Morgrim Steinbart** | Zwerg | m | faul | Pfeift im Sitzen und meistens im Halbschlaf; was weiter als zehn Schritte entfernt passiert, gilt als nicht passiert. |
| 8 | **Sszarra Schuppenstreif** | Echse | w | launisch | Ihre Laune wechselt mit der Sonne: warm ein Freispruch, kalt ein Platzverweis. Schuppen und Streifen sind ihr Erkennungszeichen. |
| 9 | **Bullo Hornfeld** | Minotaurus | m | heimschiedsrichter | Schreit mit der Heimkurve mit und pfeift fuer die Mannschaft, deren Schal er unter dem Hemd traegt. |
| 10 | **Mortia Gnadenreich** | Untote | w | pazifistisch | Verteilt keine Karten, nur Blumen und freundliche Ermahnungen; im Tod hat sie gelernt, dass man alles besprechen kann. |

Neutraler Standard-Schiri (Mensch, kein Zug, nicht bestechlich) bleibt der Bestand `public/sprites/figuren/__schiri/` (Figur, 80×80, `walk` und `pfiff`).
Mögliche Folgen im Dreck-System je Zug (Konzept bleibt getrennt): streng = mehr Karten und kaum Vorteil; blind = Fehlentscheidungen zufällig; bestechlich = Umschlag verschiebt Entscheidungen; sadistisch = Karten bei Fouls früher und härter; showman = längere Pausen, Publikumseffekt; regelfuchs = pfeift Formfehler, die sonst keiner pfeift; faul = übersieht Fouls weit weg vom Ball; launisch = Strenge wechselt je Spieltag; heimschiedsrichter = Vorteil für das Heimteam; pazifistisch = fast keine Karten, Fouls bleiben ungeahndet.

## Porträts

- Ablage: `public/portraits/schiedsrichter/<id>.png` (192×224, Büste, Stil und Endpunkt wie die GM- und Kommentatoren-Porträts: `/v2/create-image-pixflux`), Herkunft und Prompts in `public/portraits/schiedsrichter/quellen.json`, Bestellskript `scripts/pixellab-schiri-portraets.py` (je Bild ein POST, `--neu <versatz>` für die von Hand bestellte Neufassung).
- Erkennungszeichen auf jedem Porträt: gestreiftes Element, Armbinde, Pfeife, Karte (nicht jedes Zeichen bei jedem sichtbar, mindestens Streifen plus eines der anderen). Keine echten Personen und keine bekannten Figuren im Prompt, nur Merkmale.
- Neu bestellt (je einmal): Ghoralda (Erstfassung ohne Hauer, wirkte nicht wie Orkin), Okto (Erstfassung hatte zwei Augen), Mortia (Erstfassung nicht erkennbar untot), Morgrim (Erstfassung wach statt dösend).
- **Okto Binde (Chris, 12.12.):** „Okto Binde ist blind und soll einfach die Binde über seinen Augen tragen, die braucht er ja eh nicht.“ Rasse jetzt Halbriese statt Zyklop; Drittfassung (Saat 4201, 1 Generation) zeigt die breite weiße Binde klar quer über beiden Augen, gelbe Armbinde mit drei schwarzen Punkten, Pfeife am Hals. Damit ist der frühere Mangel behoben.
- Vergleichsbild mit Beschriftung: nicht im Repo (Arbeitsstand), erzeugt im Scratchpad.

## Später: Figuren und Animationen (nichts bestellt)

Unverändert aus dem Entwurf vom 12.12.: Methode wie der Bestandsschiri (`/v2/create-character-pro`, `create_with_style`, `low top-down`, 80×80, Stilanker `hartmut` `9ae5bd35-1d40-4c22-a9b0-81cf9e8decdb`, 10 Generationen je Figur, alle acht Richtungen), Standfigur zuerst und gegen das Porträt prüfen, **Animationen erst danach** (Regel 07.12.). Je Figur Gehen und Pfeifen in fünf Richtungen (Süd, Ost, Nord, Südost, Nordost; West, Südwest, Nordwest gespiegelt) zu je 1 Generation je Richtung bei Canvas unter 92 px, also 10 Generationen plus 10 für die Standfigur. Charaktergesten (z. B. Grabsch: Geld einstecken; Okto: falsch zeigen; Mortia: weiße Fahne; Brando: Pose; Silvaris: Regelbuch blättern) je 5 Generationen. Grob 20 bis 30 Generationen je Schiri, 200 bis 300 für alle zehn; Freigabe von Chris nötig.

## Probe Figuren 15.12. (Chris: „1–2 Schiris generieren, nach der Vorlage“)

3 Generationen (Koordinator-Limit), je ein POST über `/create-image-pixflux` (80×80, freigestellt, Süd, `low top-down`): Brando Bizeps (`brando`, `brando2`) und Okto Binde (`okto`); Skript `scripts/pixellab-schiri-figuren-probe-15-12.py`, Protokoll `data/generated/schiri-figuren-probe-bestellung.json`, Bilder und Vergleich mit dem Bestands-Schiri in `/mnt/project-files/schiri-probe/`. Befund: ohne Chibi-Angabe im Prompt wird die Figur realistisch gestreckt (`brando`), mit „Kopf ein Drittel der Körperhöhe“ passt sie zum Bestands-Schiri (`brando2`, `okto`). **Nur Standbilder in Süd, nichts im Spiel verdrahtet.** Der kanonische Weg (`create-character-pro` mit Stil-Anker, 8 Richtungen) kostet 10 Generationen je Figur und braucht Chris’ Freigabe nach PM-Sichtung.

## Figuren 15.12. nach Kanon-Rezept (Chris: „genauso generieren wie alle bisherigen Figuren“)

Die Probe oben (pixflux) war nicht der Kanon-Weg und ist überholt. Gilt: `create-character-pro`, 80×80, `create_from_concept` mit dem Schiri-Porträt, `custom`, `low top-down` (10 Generationen), erst Standfigur-QS, dann `pixminimax`-Animationen (Süd+Ost, Nord an dieselbe Gruppe), 1 Generation je Richtung. Skripte und Protokolle `docs/design/figuren-schiri-15-12/`. **Okto Binde** fertig (Standfigur, Gehen, Pfiff; 12 Bilder + Startbild, Canvas 96, 6 Generationen; bei 16 Bildern wären es 2 je Richtung gewesen, Chris’ Grenze 12 bestätigt), Dateien `public/sprites/figuren/__schiri-okto-binde/`, **noch nicht im Index und nicht im Spiel**. **Brando Bizeps** neu ohne Karte in der Hand (Chris, 15.12.: ein Schiri hält die Karte nicht ständig gezückt); Porträt neu bestellt, Standfigur liegt zur Sichtung, Animationen danach. Die ersten Brando-Bilder sind verworfen.
