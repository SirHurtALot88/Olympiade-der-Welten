# Spieler-Werkstatt (`/werkstatt`)

Neue Figuren liegen „zur Prüfung“ und **wirken in keinem Spielstand**. Freischalten ist noch nicht gebaut; „Passt“ setzt nur den Status „geprüft“.

## Chris-Regeln (26.12., sinngemäß festgehalten im Projektauftrag)

- **Nichts Neues erfinden.** Klassen, Unterklassen, Rassen, Gesinnung, Eigenschaften nur aus unseren Listen; Erfundenes wird abgelehnt. Ramonas Text bleibt wörtlich beim Vorschlag und geht vor unseren Texten.
- „bitte bei den charakteren auch daarauf achten dass wir keinen namen doppelt haben sonst ggf. eigenständig etwas verändern“ (Chris, 26.12.). Auch ähnliche Schreibweisen zählen; die Änderung steht sichtbar als „hieß bei Ramona …“.
- „rückfragen möchte ramona nicht uach noch machen die kannst du weg lassen unklarheiten klären iwr so“ (Chris, 26.12.). Keine Rückfragen an Ramona; Annahmen stehen als Aussage in `unsicher` (höchstens drei), Chris entscheidet in der Prüfung.
- „du vergibst ja keine Klasse, sondern die bleibt ja offen und ergibt sich dann aus den Stats … Du machst nur die Unterklassen … wenn die 2 oder 3 Unterklassen dann auch wirklich haben und nicht nur bei einer bleiben“ (Chris, 26.12.). Die Klasse ist nur Anzeige (`lib/werkstatt/klasse.ts`, Spielregel `calculateDynamicClassName`); je Figur möglichst 2 bis 3 Unterklassen.
- Nur Chris darf ändern, andere dürfen ansehen.

## Ablage

| Was | Wo |
|---|---|
| Vorschläge (kommen mit dem Deploy) | `data/werkstatt/vorschlaege/<id>.json` |
| Ramonas Text, wörtlich | `data/werkstatt/originale/<id>.md` |
| Porträt und Gesichtsausschnitt (klein), falls vorhanden | `public/werkstatt-bilder/<id>.jpg`, `<id>-klein.jpg` |
| Chris' Änderungen und Status (nur Server) | `<Ordner der SQLite>/werkstatt/pruefung.json` |

Änderbar sind auch die Geschichte (`kurztext`, 250 bis 450 Zeichen) und die Zeitungszeile (`kurzzeile`, höchstens 90); eine Textänderung setzt „geprüft“ zurück. Gespeichert werden nur Abweichungen vom Vorschlag. Wird ein Vorschlag neu eingespielt, steht er wieder auf „zur Prüfung“, Chris' geänderte Werte bleiben.

## Neue Figuren einspielen

```
npx tsx scripts/werkstatt-einspielen.ts
```

Liest `/mnt/project-files/creator/werkstatt/` (anderer Ordner als erstes Argument), prüft Listen, Namen und Zitate, kopiert nach `data/werkstatt/`. Danach committen und über PR nach `main`. Abgelehnte Vorschläge werden genannt, Ausgang 1.

## Neue Figur selbst anlegen

„+ Neue Figur“ in der Warteschlange legt eine leere Figur an (Chris, 26.12.: „einfach lkeute bauen“). Alles liegt nur auf dem Server neben der Datenbank und wird mit dem Volume gesichert:

| Was | Wo |
|---|---|
| Name, Werte samt Geschichte und Zeitungszeile, Status | `<Ordner der SQLite>/werkstatt/eigene.json` |
| Original (unverändert), Quadrat bis 1200, 400, Gesicht 160 | `<Ordner der SQLite>/werkstatt/bilder/eigen-<8 hex>…` |

- Ein Entwurf darf unvollständig sein. **Fertig** geht erst mit Rasse, Geschlecht, Unterklasse, Eigenschaft und einem freien Namen (Spiel, Ramonas Vorschläge, andere eigene). Keine Textbelege.
- Löschen blendet nur aus, die Daten bleiben liegen.
- `werkstatt-einspielen.ts` sieht diese Figuren nicht. Das spätere Freischalten muss die Namen deshalb noch einmal prüfen.

## Marktwert und Gehalt

`lib/werkstatt/rechnung.ts` stellt die Figur zum Spieler-Bestand und ruft die Spielformeln auf (`POST /api/werkstatt/rechne`). Keine eigene Formel.
