# Verhandlungsfenster: Bild UND Sprite, neues Verkaufsfenster (29.11.)

Chris, 29.11.: „Bitte bei den Verhandlungen der Spieler immer das BILD UND den Sprite zeigen, also auch auf dem TM: Kauf, Verkauf, Verlängerung.“

## Bild und Figur

Ein Baustein, überall derselbe: `app/foundation/shared/SpielerBildUndFigur.tsx` (Porträt + `PlayerPixelSprite`, Standbild Süd, Größe über `hoehe`).
Fehlt das Bild, stehen Initialen; fehlt die Figur, ein gestrichelter Rahmen „Keine Figur“. Beides sind keine verdeckten Werte, der Scouting-Nebel bleibt unberührt. Es werden keine Figuren oder Animationen bestellt.

| Fenster | Einstieg | Status |
|---|---|---|
| Verhandlungstisch Kauf | Transfermarkt, Markt-Liste | drin (vorher Figur ODER Bild) |
| Verhandlungstisch Verlängerung | Transfermarkt-Verträge, Team-Seite, Teams-Seite, Spielerprofil (alle über `VerlaengerungsTischHost`) | drin |
| Verkaufsfenster (neu) | Team-Seite „Verkaufen“, Spielerprofil, Peek-„Verkaufen“ | drin |
| Verkaufs-Einschätzung (Peek-Drawer) | Kader | drin |
| Verkauf im Transfermarkt-Reiter „Mein Kader“ | Transfermarkt | drin (Bildkopf) |

Der Prop `figurUrl` des Tischs ist entfallen; die Figur kommt über `playerId`.

## Verkaufsfenster nach Mockup (Zusatzauftrag)

`VerkaufsTisch.tsx` + `VerkaufsTischHost.tsx`: Fenster über der Seite (`.schleier`/`.dlg` wie der Verhandlungstisch), vier Spalten (Spieler und Vertrag heute, Leistung und Zustand, Verkauf jetzt, Was der Verkauf bedeutet), Einheit C. Schreibweg unverändert (`confirmTransfermarktSell`, `/api/transfermarkt/sell`). Die Shell mountet es statt der alten Drilldown-Seite.

- drin: Ablöse, Restgehalt zahlt der Verkäufer, Netto, „Davon ausgebbar (Vorstand X %)“ (echte Quote `resolveVorstandFreigabe` × `verkaufserloeseFreiAnteil`; im gemeinsamen Fenster steht ehrlich „Verkaufserlös zu 100 % frei“), Gehalt zurück in den Gehaltstopf, Kader danach (Pflicht 8), Kasse danach, Leistung/Zustand/Kader aus `baueVerhandlungsInfo`, Board-Warnung mit Bestätigung, keine Kadergrößen-Bremse.
- angepasst: statt dreier Abnehmer-Angebote steht EIN Angebot „Markt · Sofortverkauf“. Die Engine kennt keine Kaufangebote einzelner Teams; sie zu erfinden wäre ein Mockup-Fehler. „Offene Einsatzplätze“ entfällt (keine Datenquelle im Fenster), dafür der Satz zur Nachkauf-Regel.
- offen: die alte Datei `transfermarkt-v2/FoundationMarketSellShellHost.tsx` ist nicht mehr gemountet, bleibt aber, weil acht bestehende Tests ihren Quelltext lesen. Entfernen samt Testumbau ist ein eigener Folgeauftrag.

## Verhandlungstisch: Punkte 2 bis 5

2. Chancen-Balken: Überschrift „Verhandlungschancen“, Legende Zusage / Nachforderung / Absage mit Prozent, nichts mehr im Balken abgeschnitten.
3. Team-Fit erscheint nur, wo es eine Quelle gibt (Kauf-Liste oder Aufschlüsselung), sonst entfällt der „–“-Platzhalter; „Warum er so reagiert“ entfällt ohne Inhalt; die Vorstands-Meldung nennt den freien Betrag („Frei: 4,2 C“).
4. Wunschlaufzeit = `laufzeit.wunsch` des Laufzeit-Fensters, nach dem auch „braucht mindestens“ entscheidet (vorher rohe Vorliebe, die unter der Mindestlaufzeit liegen konnte). Etikett „Moral“ heißt jetzt „zu lang“, der Tooltip erklärt „wegen seiner Moral höchstens X Saisons“.
5. Leerflächen: siehe Bericht.

## Tests

`tests/verhandlung-bild-sprite.test.tsx`: Baustein mit/ohne Figur und Bild, Tisch Kauf und Verlängerung, Verkaufsfenster mit/ohne Figur (Einheit C, Restgehalt, Ausgebbar, Gehaltstopf), Chancen-Beschriftung, Quelltext-Wächter.

## Sichtprüfung

Bilder unter `docs/design/verhandlung-bild-sprite-29-11/`. Aufnahmen stammen aus einem Render der echten Komponenten mit dem echten CSS (statisches Markup in Chrome), nicht aus der laufenden App: Login (Franky) und Dev-Server standen nicht zur Verfügung.
