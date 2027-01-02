# Zurufe / Eingriffe des Managers (Stempel `eingriffeRegel`)

Konzept: `docs/design/eingriffe-im-spiel-16-12.md`. Gebaut am 30.12., angeschlossen ist zuerst nur das Zeitfahren (Rundfahrt).

## Chris

- 30.12.: "1 ok" auf "Darf ich Zurufe wie ,Angriff!' oder ,Bleib im Feld!' bauen?"
- 30.12.: Die Eingriffe (wie Sounds, Folgen, Verletzungen, Best-of) sollen später in **jede** Disziplin: "das sind ja eigentlich allgemeine Sachen".

## Regeln (für jede Disziplin gleich, Kern `arena-engine/20-10-kern-zurufe.js`)

- 3 Zurufe je Spiel und Team, danach 20 s Sperre; ein Haltungswechsel kostet auch einen (vor dem Start und in der Etappenpause frei).
- Hör-Wurf aus der Saat: 70 % + (Professionalität − 50) × 0,5 Punkte, Naturell ±12, Kapitän mit Führung +5, begrenzt 30 bis 95 %.
- Wer zuschaut, coacht selbst; der Co-Trainer ruft für KI, abwesende Menschen und beim Vorspulen. Umschaltbar.
- Ein angenommener Ruf wirkt 1 s später. Gebucht wird Saat plus Rufliste; Anzeige, Vorlauf, Buchung und Eingabe-Hash lesen dieselbe Liste.
- Nur neue Spiele. Rückweg `OLY_EINGRIFFE=alt` (ab dem nächsten Spieltag), Notbremse `=alt-sofort`. Ein laufender Spielstand bekommt die Regel nicht.
- Kein Zurückdrehen: ein Ruf darf nicht vor dem letzten liegen, und nach dem Ende des Spiels gilt für dieses Team keiner mehr.
- **Der Endstand bleibt stehen, bis der Spieler weitergeht** (02.01.). Ein gespeicherter Ruf (auch nur „ich coache selbst“) lässt den Server den Spieltag neu rechnen. Ein angesehenes Spiel behält die Bühne so lange (`arena-endstand-halten.ts`, alle Disziplinen). Gebucht wird das Spiel mit den Rufen, nie die Vorschau von vor dem Start (`submitted_preview_arena_outdated` in `resolve-preview-submission.ts`).
- Im Arena-Reiter ist es eine Probe: die Rufe werden nicht gespeichert.

## Zeitfahren (`arena-engine/61-12b-zeitfahren-zurufe.js`)

Straßen-Etappen: **Angriff!**, **Bleib im Feld!**, **Opfere dich!**, Haltung Für den Kapitän / Tempo machen / Freie Fahrt. Zeitfahr-Etappe: **Volles Risiko!** (schneller in Kurven, Abfahrten, auf Belag; Sturzgefahr bei schwachen Nerven).

## Spürbare Folgen (Stempel `zurufWirkung`, 30.12.)

Chris 30.12.: "hat das spürbar mal positive und mal negative auswirkungen?" Vorher änderten 16 von 165 gehörten Rufen die Zeit um mehr als 1 s.

- Jeder Ruf hat eine passende Lage aus Kraft (im Vergleich zum Feld) und Rennstand. Passend: rund 8 s Gewinn bis ins Ziel, unpassend: rund 8 s Verlust (Tempofaktor auf den Rest, daher bei späten Rufen weniger).
- Angriff: nicht unter Feld-Schnitt und nach 15 % der Strecke zahlt sich aus, müde oder zu früh: kurzer Antritt, dann Einbruch. Feld: Müde in der Gruppe tanken, Frische verbummeln. Opfern: Gewinn beim Kapitän, wenn Helfer Kraft hat und höchstens 10 m entfernt ist, sonst zahlt der Kapitän. Risiko: Nerven und Kraft, sonst Rutscher und Zeitverlust.
- Je Fahrer und Etappe zählt nur ein Gewinn. Der Co-Trainer liegt in 40 % seiner Rufe daneben.
- Am Knopf steht die Lage (Kraft, Feld-Schnitt, Abschnitt, Gruppe), nie das Urteil.
- Nur neue Spiele (nur zusammen mit `eingriffeRegel`), Rückweg `OLY_ZURUF_WIRKUNG=alt`. Ohne Zuruf ändert sich nichts.
- Messen: `window.__arena.zurufWirkungProbe(saat)` und `zurufWirkungQa(true|false|null)`.

## Die nächste Disziplin anschließen

1. Neues Engine-Modul `arena-engine/…-<disziplin>-zurufe.js`, das `ZR_ANSCHLUSS["<id>"]={…}` setzt (Vorbild 61-12b: `aktiv, saat, abschnitt, uhr, figuren, befehle, haltungen, naturell, grund, wirke, ki, zeige` …), in `reihenfolge.json` eintragen.
2. In der Disziplin je Rechenschritt `zrSchritt()`, bei Spielbeginn `zrNeu()`, in Sichern/Zurück `zrSichern()`/`zrZurueck()`, die Wirkung an ihren Entscheidungen; ohne Regel muss jeder Faktor exakt 1 sein.
3. Die Disziplin in `EINGRIFFE_DISZIPLINEN` (`lib/resolve/eingriffe-regel.ts`) aufnehmen. Knöpfe, Schreibweg, Mehrspieler und Buchung kommen dann von selbst.
4. Prüfen: Fingerabdruck unverändert, Sicht-Wächter, gleiche Liste gibt gleiches Ergebnis.

## Noch nicht gebaut

Delegation (Halbautomatik mit Vorschlag), Moral-Folge beim Überhören, Auszeit, Vorab-Anweisung an den Co-Trainer.

## Bekannt

Beim Zeitfahren weichen Live-Bild und nachgerechnetes Rennen um Zehntel ab. Das ist auch ohne Zurufe so (am 30.12. auf `main` gleich gemessen).
