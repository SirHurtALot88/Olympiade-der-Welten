# Handy-Widget (ab 06.12.2026)

LEC liefert die Widget-Zahlen über `GET /api/widget?k=<schlüssel>` (nur lesend, nur Summen). Den Schlüssel erzeugt Chris in LEC unter Einstellungen → Handy-Widget; dort kann er ihn auch widerrufen. Gespeichert wird nur der Hash. Keine kostenpflichtige App: zuerst KWGT kostenlos testen, sonst HTTP Shortcuts.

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
| Renner 1 bis 3 | `$wg("ADRESSE", json, .renner.top[0].name)$` (dann `[1]`, `[2]`) |
| Stand | `$wg("ADRESSE", json, .standText)$` |

Tippen öffnet LEC: im Widget-Editor unter „Touch“ → „Open link“ die LEC-Adresse eintragen (z. B. `/einkauf`).

## Ausweichweg: HTTP Shortcuts (kostenlos, quelloffen)

`ADRESSE&f=text` liefert alles als kurzen Text. In HTTP Shortcuts eine GET-Abkürzung auf diese Adresse anlegen, die Antwort in eine globale Variable schreiben und das Variablen-Widget auf den Startbildschirm legen.

## Sicherheit

Der Schlüssel steht in der Adresse. Wer die Adresse hat, sieht die Summen (keine Käuferdaten). Bei Verlust des Handys: in LEC widerrufen.
