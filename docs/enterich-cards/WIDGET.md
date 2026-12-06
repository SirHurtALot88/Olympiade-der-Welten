# LEC Widget als eigene App (empfohlen, seit 06.12.2026)

KWGT zeigt nur Text oder ein Bild mit einem einzigen Link. Die eigene App „LEC Widget“ hat ein echtes Android-Widget:
frei ziehbar (z. B. eine ganze Seite), jeder Kasten öffnet LEC an der passenden Stelle, Aktualisierung alle 15 Minuten.

1. Auf dem Handy in LEC: Einstellungen > Handy-Widget > „LEC Widget herunterladen“, Datei öffnen, installieren
   (Android fragt einmal, ob der Browser Apps installieren darf).
2. Ebenda „Neuen Schlüssel erzeugen“ und „An die App übergeben“ tippen. Die App testet die Verbindung sofort.
3. In der App „Widget auf den Startbildschirm legen“, dann lange drücken und an den Ecken groß ziehen.

Technik und Bauanleitung: `apps/LEC/android/README.md`. Die KWGT-Wege unten bleiben als Ausweichlösung.

# Handy-Widget (ab 06.12.2026)

LEC liefert die Widget-Zahlen über `GET /api/widget?k=<schlüssel>` (nur lesend, nur Summen). Den Schlüssel erzeugt Chris in LEC unter Einstellungen → Handy-Widget; dort kann er ihn auch widerrufen. Gespeichert wird nur der Hash. Keine kostenpflichtige App: zuerst KWGT kostenlos testen, sonst HTTP Shortcuts.

## Als Bild (empfohlen)

LEC zeichnet das ganze Widget selbst als PNG, genau wie das freigegebene Mockup: `GET /api/widget/bild?k=<schlüssel>` (gleicher Schlüssel wie oben, auch `Authorization: Bearer`; ohne Schlüssel 401). In KWGT genügt ein einziges Bild-Element (Bitmap/Bild aus URL) mit dieser Adresse, kein Text-Element nötig. Standardgröße 1080 × 1700 Pixel (S25 Ultra, 4×5 hochkant); mit `&w=` und `&h=` (300 bis 2000) lässt sich ein anderes Maß anfordern, z. B. `/api/widget/bild?k=<schlüssel>&w=720&h=1130`. Der Hintergrund ist ein abgerundetes dunkles Rechteck, außen transparent. Die Schriften liegen lokal unter `apps/LEC/public/widget-fonts/` (DejaVu, freie Lizenz). Tippen öffnet LEC über „Touch“ → „Open link“ wie oben.

## Einrichten mit KWGT (Kustom Widget Maker)

1. LEC → Einstellungen → Handy-Widget → „Neuen Schlüssel erzeugen“, Adresse kopieren (wird nur einmal gezeigt).
2. KWGT aus dem Play Store installieren (kostenlose Version; nichts kaufen).
3. Startbildschirm lange drücken → Widgets → KWGT → Größe 4×2 ablegen → antippen → „Leeres Widget“ → „+“ → Text.
4. In das Textfeld eine Formel aus der Tabelle eintragen, `ADRESSE` durch die kopierte Adresse ersetzen (in Anführungszeichen lassen).
5. Speichern (Diskettensymbol). KWGT aktualisiert von selbst; der Abruf wird zwischengespeichert, also nicht sekundengenau.

| Anzeige | Formel |
|---|---|
| Monat gegen Plan | `$wg("ADRESSE", json, .monatGegenPlan.abweichungText)$` |
| Monat Umsatz / Plan | `$wg("ADRESSE", json, .monatGegenPlan.umsatzIstText)$ von $wg("ADRESSE", json, .monatGegenPlan.planMonatText)$` |
| Heute Umsatz · DB II · Quote | `$wg("ADRESSE", json, .heute.umsatzText)$ · $wg("ADRESSE", json, .heute.db2Text)$ · $wg("ADRESSE", json, .heute.quoteText)$` |
| Woche (gleiches Muster) | `.woche.umsatzText`, `.woche.db2Text`, `.woche.quoteText` |
| Monat (gleiches Muster) | `.monat.umsatzText`, `.monat.db2Text`, `.monat.quoteText` |
| Renner leer | `$wg("ADRESSE", json, .renner.leer)$ leer, entgeht $wg("ADRESSE", json, .renner.entgehtWocheText)$/Woche` |
| Renner 1 bis 3 (bis 5 möglich) | `$wg("ADRESSE", json, .renner.top[0].name)$` (dann `[1]`, `[2]`) |
| Stand | `$wg("ADRESSE", json, .standText)$` |

Tippen öffnet LEC: im Widget-Editor unter „Touch“ → „Open link“ die LEC-Adresse eintragen (z. B. `/einkauf`).

## Volle Seite (S25 Ultra, 4×5)

Zusätzliche Felder der gleichen Adresse (nur Pfade; Ausdruck wie in der Tabelle oben, z. B. `$wg("ADRESSE", json, .versand.offen)$`). Alle Texte nutzen ASCII-Minus „-“. Fehlt ein Teil, ist er `null` und steht in `.fehlerTeile`.

| Anzeige | JSON-Pfad |
|---|---|
| Zu verschicken, Anzahl | `.versand.offen` |
| Ältester offener, Text („heute“, „seit gestern“, „seit 3 Tagen“, „–“) | `.versand.aeltesteText` |
| Ältester offener, ganze Tage (Zahl, `null` ohne offene) | `.versand.aeltesteSeitTagen` |
| Balkenhöhe Tag 1 bis n in Prozent (0 bis 100, Bezug `.tage.max`) | `.tage.balken[0]` (dann `[1]` bis `[30]`) |
| Umsatz Tag n in Euro (Zahl) | `.tage.werte[0].umsatz` |
| Tag n liegt in der Zukunft | `.tage.werte[0].zukunft` (true/false) |
| Plan je Tag in Euro (`null` ohne Plan) | `.tage.planJeTag` |
| Planlinie in Prozent von max (`null` ohne Plan) | `.tage.planProzent` |
| Skalierung (größter Tageswert oder Plan je Tag) | `.tage.max` |
| Anzahl Tage im Monat | `.tage.werte.length` bzw. `.monatGegenPlan.tageImMonat` |
| Top-Seller der Woche (Name, Stück, „5 St.“) | `.topSeller[0].name`, `.topSeller[0].stueck`, `.topSeller[0].stueckText` (dann `[1]`, `[2]`) |
| Renner leer, Platz 1 bis 5 | `.renner.top[0].name` bis `.renner.top[4].name`, Betrag `.renner.top[0].entgehtWocheText` |
| Tipp-Ziele (nur Pfade, Host davor setzen) | `.links.lec`, `.links.bestellungen`, `.links.einkauf`, `.links.forecast` |

Hinweise:

- `.tage` ist der Umsatz je Berliner Kalendertag des laufenden Monats (inklusive vom Käufer gezahltem Versand, wie `.monat`). Tage nach heute haben `umsatz` 0 und `zukunft` true. Immer genau so viele Einträge wie der Monat Tage hat (28 bis 31); Balken über den letzten Tag hinaus gibt es nicht, also bei kürzeren Monaten die überzähligen Balken ausblenden.
- „Zu verschicken“ = Bestellungen der letzten 30 Tage in LEC ohne Billbee-Versanddatum (`ShippedAt`) und ohne Status 4 (versendet) oder 6 (archiviert); stornierte werden nicht gespeichert. Es erscheinen nie Namen, Adressen oder Bestellnummern.
- Top-Seller: meistverkaufte Karten der laufenden Kalenderwoche (ab Montag) nach Stück, Name gekürzt wie im Einkauf.
- Die Textfassung (`&f=text`) enthält zusätzlich die Zeilen „Zu verschicken: 4 (seit gestern)“ und „Top-Seller Woche:“.

## Ausweichweg: HTTP Shortcuts (kostenlos, quelloffen)

`ADRESSE&f=text` liefert alles als kurzen Text. In HTTP Shortcuts eine GET-Abkürzung auf diese Adresse anlegen, die Antwort in eine globale Variable schreiben und das Variablen-Widget auf den Startbildschirm legen.

## Sicherheit

Der Schlüssel steht in der Adresse. Wer die Adresse hat, sieht die Summen (keine Käuferdaten). Bei Verlust des Handys: in LEC widerrufen.
