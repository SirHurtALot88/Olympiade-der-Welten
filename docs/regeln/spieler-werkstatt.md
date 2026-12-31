# Spieler-Werkstatt (`/werkstatt`)

Neue Figuren liegen „zur Prüfung“ und **wirken in keinem Spielstand**. Ins Spiel kommt eine Figur erst mit **„Freischalten“**, und nur in neu angelegte Spiele. Chris, 29.12.: „und statt "fertig" direkt freischalten in dder werkstatt“ – ein Knopf setzt „geprüft“ und schaltet in einem Klick frei.

**Keine Obergrenze für Figuren.** Chris, 29.12.: „die soll kein limit haben!“ (Zugriffsschutz, Anfragen je 10 Minuten und Größe je Aufruf bleiben.)

## Chris-Regeln (26.12., sinngemäß festgehalten im Projektauftrag)

- **Nichts Neues erfinden.** Klassen, Unterklassen, Rassen, Gesinnung, Eigenschaften nur aus unseren Listen; Erfundenes wird abgelehnt. Ramonas Text bleibt wörtlich beim Vorschlag und geht vor unseren Texten.
- „bitte bei den charakteren auch daarauf achten dass wir keinen namen doppelt haben sonst ggf. eigenständig etwas verändern“ (Chris, 26.12.). Auch ähnliche Schreibweisen zählen; die Änderung steht sichtbar als „hieß bei Ramona …“.
- „rückfragen möchte ramona nicht uach noch machen die kannst du weg lassen unklarheiten klären iwr so“ (Chris, 26.12.). Keine Rückfragen an Ramona; Annahmen stehen als Aussage in `unsicher` (höchstens drei), Chris entscheidet in der Prüfung.
- „du vergibst ja keine Klasse, sondern die bleibt ja offen und ergibt sich dann aus den Stats … Du machst nur die Unterklassen … wenn die 2 oder 3 Unterklassen dann auch wirklich haben und nicht nur bei einer bleiben“ (Chris, 26.12.). Die Klasse ist nur Anzeige (`lib/werkstatt/klasse.ts`, Spielregel `calculateDynamicClassName`); je Figur möglichst 2 bis 3 Unterklassen.
- „Die [12 Attributsregler] sollen auf jeden Fall bleiben. Und das Netz sollst du ja trotzdem zusätzlich dahin machen. Da kannst du ja auch die Zahlen editierbar machen, dass ich dann zur Not den Wert auch nochmal mit Plus und Minus anpassen kann … Daher Persönlichkeit bin ich eigentlich vollkommen offen. Da sollst du dich wirklich mehr nach dem richten, was Ramona sagt, weil es da nicht darum geht, wie stark ein Spieler standardmäßig ist.“ (Chris, 26.12.)
- Nur Chris darf ändern, andere dürfen ansehen.

## Ungeprüft

Chris, 29.12.: „es steht auch nicht dort welche noch geprüft werdne müssen“. „Ungeprüft“ (`istUngeprueft`) ist eine Figur, die neu angelegt, neu eingespielt, wieder geöffnet oder seit dem Freischalten geändert ist; eine geprüfte, noch nicht freigeschaltete wird durch eine Änderung wieder ungeprüft. „Freischalten“ gilt als geprüft, kein Zusatzschritt. Die Warteschlange markiert sie, zählt sie und filtert danach; die offenen Angaben (`unsicher`) stehen in der Figur oben.

## Tastatur

Chris, 29.12.: „und ich will in der werkstatt mit tastatur auch scrollen können!“ Pfeil hoch/runter wechselt die Figur in der sichtbaren Liste, Pos1/Ende springt an Anfang/Ende, Bild auf/ab rollt die Mitte. In Feldern, Auswahllisten, Reglern und im angeklickten Textkasten wirken die Tasten wie gewohnt.

## Persönlichkeits-Netz

Dasselbe Netz wie im Spielerprofil, neun Werte 1 bis 100. Im Vorschlag stehen unter `persoenlichkeit` **nur die festgelegten Achsen** (Gold), jede mit wörtlichem Zitat in `persoenlichkeitGrund`. Alle anderen rechnet `persoenlichkeit-kern.ts` live aus Eigenschaften, Unterklassen, Gesinnung und Reglern; Begriff und Beiwort kommen immer aus den neun gezeigten Zahlen. Plus und Minus legen eine Achse fest, Antippen der goldenen Zahl gibt sie frei.

Festgelegte Achsen stehen nach dem Freischalten am Spieler (`Player.persoenlichkeit`) und gehen in `herleitungsWerte()` vor. Freie Achsen rechnet das Spiel selbst, sie können um ein paar Punkte von der Werkstatt-Anzeige abweichen.

## Bildbeschreibung

Chris, 29.12.: „wenn auch die neuen Charaktere sowas haben“. Optionales Feld `optik` (Eintrag wie in `data/generated/spieler-optik.json`, ohne Kennung) beim Ablegen über die Schnittstelle oder „Aus Text einfügen“. Nachreichen: nur `name` (oder `id`) und `optik`, auch bei geprüften und freigeschalteten Figuren. Sie liegt an der Figur in `eigene.json` und steht ab dem Freischalten unter der Spieler-Kennung in `player_optik` (`lib/werkstatt/optik.ts`, beim Serverstart mitgeladen).

Für Vorschläge aus dem Repo liegt sie in `data/werkstatt/optik/<id>.json`.

## Ähnliche Spieler

`vergleich` (3 bis 5 vorhandene Spieler) wird angezeigt; ihr Schnitt je Wert ist der blaue Strich am Regler.

## Felder neben Ramonas Vorschlägen

- `von`: wer den Text schrieb (ohne Angabe Ramona); die Ansicht sagt dann „Text von Chris“.
- `beziehungen` mit `zu: "neu:<datei>"` zeigt auf eine Figur, die selbst noch in der Werkstatt ist. Beim Aufbau eines neuen Spiels wird daraus auf beiden Seiten die Spieler-Kennung; ist nur eine Figur freigeschaltet, wartet die Beziehung.
- `wunsch` (Alter, Potenzial, Entwicklung): belegt die freiwilligen Felder „Start im neuen Spiel“ (`werte.start`) vor. Leer heißt: das Spiel würfelt wie bei allen.
- `status: "geprueft"` mit `geprueftVon`, `geprueftAm`, `vorschlagWerte`: Stand aus Chris' Prüfung. Er startet in der App als geprüft, von ihm verstellte Werte (`belege[].vonChris`) brauchen kein Zitat. Verstellte Werte beim nächsten Einspielen nicht überschreiben.

## Ablage

| Was | Wo |
|---|---|
| Vorschläge (kommen mit dem Deploy) | `data/werkstatt/vorschlaege/<id>.json` |
| Ramonas Text, wörtlich | `data/werkstatt/originale/<id>.md` |
| Porträt und Gesichtsausschnitt (klein), falls vorhanden | `public/werkstatt-bilder/<id>.jpg`, `<id>-klein.jpg` |
| Chris' Änderungen und Status (nur Server) | `<Ordner der SQLite>/werkstatt/pruefung.json` |

Änderbar sind auch die Geschichte (`kurztext`, 250 bis 450 Zeichen) und die Zeitungszeile (`kurzzeile`, höchstens 90); eine Textänderung setzt „geprüft“ zurück. Gespeichert werden die Abweichungen und daneben die Ausgangswerte (`vorschlag`), damit sich aus Chris' Änderungen lernen lässt. Wird ein Vorschlag neu eingespielt, steht er wieder auf „zur Prüfung“, Chris' geänderte Werte bleiben. Beim Kaufen und Verhandeln steht die Zeile als Spruch mit der Geschichte beim Spieler (`app/foundation/shared/SpielerHintergrund.tsx`), so wie sie gespeichert ist: ein **gesprochener** Spruch trägt seine „…“ im Feld selbst, ein beschreibender nicht.

## Neue Figuren einspielen

```
npx tsx scripts/werkstatt-einspielen.ts
```

Liest `/mnt/project-files/creator/werkstatt/` (anderer Ordner als erstes Argument), prüft Listen, Namen und Zitate, kopiert nach `data/werkstatt/`. Danach committen und über PR nach `main`. Abgelehnte Vorschläge werden genannt, Ausgang 1.

## Neue Figur selbst anlegen

„Freischalten“ speichert, schaltet frei und wählt sofort die nächste offene Figur (Chris, 29.12.).

„+ Neue Figur“ in der Warteschlange legt eine leere Figur an (Chris, 26.12.: „einfach lkeute bauen“). Alles liegt nur auf dem Server neben der Datenbank und wird mit dem Volume gesichert:

| Was | Wo |
|---|---|
| Name, Werte samt Geschichte und Zeitungszeile, Status | `<Ordner der SQLite>/werkstatt/eigene.json` |
| Original (unverändert), Quadrat bis 1200, 400, Gesicht 160 | `<Ordner der SQLite>/werkstatt/bilder/eigen-<8 hex>…` |

- Ein Entwurf darf unvollständig sein. **Freischalten** geht erst mit Rasse, Geschlecht, Unterklasse, Eigenschaft und einem freien Namen (Spiel, Ramonas Vorschläge, andere eigene). Keine Textbelege. Fehlt etwas, sagt der Knopf was. Ein fehlendes Bild hält nicht auf, wird aber genannt.
- Löschen blendet nur aus, die Daten bleiben liegen.
- Am PC (`OLY_PC_ABGLEICH=pc`) leitet `/werkstatt` auf die Website um, sonst lägen Figuren nur auf dem PC.
- `werkstatt-einspielen.ts` sieht diese Figuren nicht. Das Freischalten prüft die Namen deshalb noch einmal (Bestand, andere Freischaltungen, andere Werkstatt-Figuren).

## Vorlage für neue Figuren

Was eine neue Figur braucht, steht in `figur-vorlage.md` (Chris, 30.12.). Jedes neue Figurenfeld gehört dorthin.

## Direkt ablegen (Charakter-Thread)

Chris, 29.12.: „dass er mir dann das in der Werkstatt ablegt, mir ein Bildprompt macht … Also ohne Checks, weil das ist ja da gar nicht nötig.“ Für neue Figuren braucht es keinen PR, keine CI und keinen Neustart.

- `POST /api/werkstatt/direkt`, Kopfzeile `X-Werkstatt-Schluessel`, Inhalt eine Figur im Format des Werkstatt-Rezepts (höchstens 32 KB, 60 Anfragen je 10 Minuten). Den Schlüssel erzeugt Chris in der Werkstatt („Schlüssel“); gespeichert ist nur der Hash (`<Ordner der SQLite>/werkstatt/schluessel.json`). Ohne Schlüssel ist die Schnittstelle aus (404).
- Kann nur: eigene Figur „zur Prüfung“ anlegen (Ablage `eigene.json`), oder mit `id` eine solche ergänzen. Von Chris verstellte Felder bleiben (Antwort `behalten`). Geprüfte, zurückgestellte, freigeschaltete, gelöschte Figuren, vorhandene Spieler und Spielstände erreicht sie nicht.
- Der Server prüft selbst: Pflichtfelder (Name, Rasse, Geschlecht, Unterklasse, Eigenschaft, 12 Werte, Bild-Prompt), Werte 1 bis 99, nur unsere Listen, Name nicht doppelt (`lib/werkstatt/direkt.ts`). Keine Textbelege.
- Reserve für Chris: „Aus Text einfügen“ in der Warteschlange, dieselbe Prüfung.
- Bild im selben Aufruf: `bildBase64` (JPG, PNG, WebP bis 20 MB) und `bildAusschnitt`. Gleicher Name wie eine eigene Figur ergänzt sie. Selbst hochgeladene Bilder und neu gewählte Gesichter bleiben.

## Freischalten

- Nur Chris, nur Status „geprüft“, nur vollständige Werte und ein freier Name (auch nicht ähnlich).
- Die Freischaltung ist eine **Momentaufnahme**: `<Ordner der SQLite>/werkstatt/freigeschaltet.json` (bei eigenen Figuren das Bild dazu in `freigeschaltet/`). Spätere Änderungen wirken erst nach „Änderungen freischalten“. Die Spieler-Kennung bleibt dabei gleich.
- Neue Spiele: `mitFreigeschaltetenFiguren` und `vollendeWerkstattFiguren` (`lib/werkstatt/freigabe-spiel.ts`), einzige Aufrufstelle `buildNewGameStateFromBaseline`. Der Spielstand trägt die Figur vollständig.
- „Zurücknehmen“ (oder Löschen einer eigenen Figur): neue Spiele ohne sie; Spiele, die sie haben, behalten sie samt Bild.
- Am PC fehlen die Bilder eigener Figuren (der Abgleich holt das Volume nicht).
- Neue Figuren haben noch keine Pixel-Figur in der Arena (PixelLab braucht Chris' Freigabe).

## Alle Spieler (vorhandene ändern)

Chris, 26.12.: „das fehlt noch für bestehende spieler mit ner liste aus der man wählen kann wo dann das fenster aufgeht und man die auch editieren könnte wenn man denn willl“. Reiter „Alle Spieler“ (`app/werkstatt/BestandListe.tsx`, `lib/werkstatt/bestand.ts`, `/api/werkstatt/bestand[/id]`).

- Die Liste zählt alle Spieler eines neuen Spiels: freigeschaltete neue Figuren stehen mit Marke „neu“ darin („nur neue“ filtert sie) und öffnen denselben Eintrag wie unter „Neue Figuren“.
- Ansehen und Durchklicken speichert nichts. Eine abweichende Klasse springt nicht um: sie wird erst aus den Werten neu bestimmt, wenn ein Wert geändert ist.
- Gespeichert werden nur die Abweichungen (`<Ordner der SQLite>/werkstatt/bestand.json`). „Freischalten“ kopiert sie nach `freigeschaltet.json` (Feld `bestand`) und zählt `stand` hoch; „Original zurückholen“ entfernt beides.
- Gilt nur für neue Spiele, auch für ihre Grundwerte (`mitGeaendertenSpielern` schon beim Anlegen, weil spätere Schreibwege Grundwerte nicht ändern dürfen). Laufende Spiele bleiben unverändert.
- Disziplinwerte, Rating und Potenzial gehen als **Differenz** neu minus alt auf die gespeicherten Zahlen (`bestand-anwenden.ts`), weil diese bei den meisten Spielern von der Ligaformel abweichen. Marktwert und Gehalt nur für diesen Spieler und nur bei geänderten Werten oder Eigenschaften.
- Größe: Liste und Arena zeigen Chris' Größen-Blatt (`oly-player-groesse.json`, `spielerGroesse`); eine geänderte Größe gilt für Blatt und Attributblock zugleich.

## Ramonas Figuren im Bestand (27.12.)

404 Spieler, die schon im Spiel waren, stammen aus Ramonas Texten (`data/werkstatt/ramona-bestand.json`, `lib/werkstatt/ramona-bestand.ts`).

- **Kurztext** (`spieler-lore.json`, `quelle: "ramona"`): gilt sofort, auch in laufenden Spielen.
- **Persönlichkeit**: nur in neuen Spielen; Chris' Änderungen gehen vor.
- **Werte und Geschlecht**: nur Vorschläge (`pruefen`), sie ändern sich erst mit „Passt“.
- **Gute und schlechte Seiten**, die dem Text klar widersprechen (Moosbert: sanft, aber „Rauflustig“): Vorschlag zum Tauschen oder Weglassen in derselben Karte, wirkt erst mit „Passt“.
- **Begründungen** (`zitat`, `grund`): nur Sätze aus unserem Kurztext oder eigene Worte, nie Auszüge aus Ramonas Original.
- **Gekippte Charaktere** (`charakter`): Achsen, die sich durch den Text deutlich drehen, mit Wert vorher, nachher und Satz aus dem Kurztext. Sie gelten in neuen Spielen, bis Chris widerspricht.
- **Reiter „Vorhandene Spieler prüfen“** (bis 29.12. „Spieler zur Prüfung“; Chris, 27.12.: „die pack mir die bitte noch in die Spielerwerkstatt rein, wo ich was anpassen oder absegnen muss“): „Passt“ nimmt alles an und schaltet frei, „Ändern“ stellt die Regler auf den Vorschlag, „So lassen wie bisher“ stellt den alten Stand her und schaltet ihn frei. Ein Entwurf allein lässt den Spieler auf der Liste, „Original zurückholen“ setzt ihn wieder darauf.
- **Beziehungen**: 195 Gründe an die neuen Geschichten angepasst (Stufe unverändert, sofort sichtbar), sieben Verbindungen aus Ramonas Texten neu oder als Schwestern gestärkt (Quelle `netz`, nur neue Spiele).
- **Originaltexte sind privat: nie ins Repo.** Sie liegen nur auf dem Server (`<Ordner der SQLite>/werkstatt/ramona-originale.json`, `{"spieler":{"<id>":"<Text>"}}`); Chris lädt sie einmal unter „Alle Spieler“ hoch. Angemeldete können sie dort lesen, der Lese-Zugang der Agenten nicht.

## Was fehlt uns?

Zweiter Reiter in der Werkstatt (`lib/werkstatt/luecken.ts`, `GET /api/werkstatt/luecken`): seltene Rassen, Unterklassen und Rollen sowie die Ecke jeder Werkstatt-Figur. Nur Anregung, nie Werte verbiegen. Gezählt wird bei jedem Aufruf, was ein neues Spiel bekommt, samt freigeschalteter neuer Figuren und Änderungen (Chris, 29.12.: „die seite ist nicht live und nicht auf dem neuesten stand“); Zahlen in Texten nie fest hinschreiben.

## Marktwert und Gehalt

`lib/werkstatt/rechnung.ts` stellt die Figur zum Spieler-Bestand und ruft die Spielformeln auf (`POST /api/werkstatt/rechne`). Keine eigene Formel.

Die Kachel „Gehalt je Saison“ zeigt das übliche Vertragsgehalt eines neuen Spiels (`vertragsgehalt.ts`, `grundGehaltFuer`), die Forderung nur als Hover (Chris, 29.12.: „sind die gehälter im spiel wirklich so hoch?“).

## Kampfart (30.12.)

Chris, 30.12.: „Haben wir die neuen charaktere auch mit tags verarbeitet? ob die ranged oder melee sind etc? wennn nicht noch bitte nachholen“.

Kampfart (nahkampf, fernkampf, magie, heiler, assassine), Waffe, Rüstung und Element stehen je Name in `data/generated/kampfrollen.json`: „figuren“ (788, von Hand), „nachtrag“ (205 Werkstatt-Figuren, einzeln angesehen; 2.196 ältere, mit `leiteKampfartAb` abgeleitet, `sicher: false`). Korrigieren: Zeile ändern, `node scripts/generiere-kampfrollen.mjs --schreiben`, `node scripts/engine-zusammensetzen.mjs`.

- Die Tags geben die Heilung, das Bild die Kampfart (Chris, 13.12.).
- Die Kampfart geht in die Wertung ein (TDM, Mini-DM, Battlefield, I-Spy). Der Nachtrag wirkt in neuen Spielen ab Saison 1, in laufenden ab dem nächsten Saisonwechsel (Stempel `seasonState.kampfartNachtrag`, Rückweg `OLY_KAMPFART_NACHTRAG=alt`).
- **Neue Werkstatt-Figuren bekommen sie von selbst:** ohne Eintrag leitet `lib/kampf/kampfart-ableiten.ts` sie beim Anlegen eines neuen Spiels aus Bildbeschreibung und Unterklassen ab (`Player.kampfart`). Ohne Bildbeschreibung zählen nur die Unterklassen, also die Bildbeschreibung mitliefern.

## Waffen-Korrektur (31.12.)

Falsche Waffen stehen als `korrektur` (Name → [Rolle, Waffe]) in `data/generated/kampfrollen.json`; die alten Einträge bleiben. Regel: Waffe wie im Porträt. Zauberer (Unterklasse Mage, Warlock, Shaman) und Heiler behalten ihre Rolle, alle anderen folgen der Waffe (Fern, Nah, Assassine). Stempel `seasonState.waffenKorrektur` (laufende Stände ab nächster Saison), Rückweg `OLY_WAFFEN_KORREKTUR=alt`.
