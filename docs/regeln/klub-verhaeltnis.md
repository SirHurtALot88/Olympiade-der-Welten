# Verhältnis zwischen Spielern und Klubs (Stempel `klubVerhaeltnis`)

Chris, 23.12.: „ja finde ich gut mit dem system bau das auf jeden fall ein“.
Konzept: Claude Doc https://claude.ai/artifact/F9ogNjZiVJxzg7iyqS9QLE.

Jeder Spieler hat je Klub einen Wert von −100 bis +100. Er merkt sich, wie es ihm dort ergangen ist und wie man sich getrennt hat. Gilt für Mensch und KI gleich.

## Stand

| Scheibe | Inhalt | Stand |
|---|---|---|
| K1 | Wert, Tagebuch, Buchung am Saisonende | gebaut |
| K2 | Anzeige im Reiter Charakter (Kachel und Tafel „Klubs“) | gebaut |
| K3 | Abschiede buchen | gebaut |
| K4 | Wirkung in der Verhandlung (Nachlass, Aufschlag, Wechselwille) | **nicht gebaut**, erst nach Wirtschafts-Benchmark und Chris' Ja |
| K5 bis K8 | KI, Lore-Text, Zeitung, Extras | nicht gebaut |

Bis K4 ändert der Wert **kein Geld, keine Moral und keine Wertung**. Die Tafel sagt das auch: „Wirkt noch nicht in der Verhandlung.“

## Zahlen

Alle Zahlen stehen an einer Stelle: `lib/klub/klub-regeln.ts`.

- Stufen: Herzensklub ab +70, Verbunden ab +35, Wohlgesonnen ab +12, neutral −11 bis +11, Kühl ab −12, Groll ab −35, Verbrannte Erde ab −70.
- Buchung am Saisonende aus Vorhandenem (Moral-Schnitt, Rollenzusage, Wünsche, Titel, Auf- und Abstieg, Kapitän, Verlängerung).
- Abschied einmalig (Verkauf, Auflösung, Vertragsende, Transferliste, Karriereende).
- Nach dem Abschied bleibt die Hälfte fest, die andere Hälfte wird je Saison auf 85 % kleiner.
- „Erster Klub“ (+10) zählt nur bis 21 Jahre.
- Startwerte aus der Lore nur für Shadowhunter (Black Panthers) und Nula (Project Suicide), je +50. Alle anderen starten bei 0.

## Code

- `lib/resolve/klub-verhaeltnis.ts`: Stempel, einzige Abfrage `klubVerhaeltnisAktivFuer`.
- `lib/klub/klub-buch.ts`: Buchung (`bucheKlubMoral` je Spieltag, `bucheKlubSaisonende` im Vertrags-Tick, `bucheKlubAbschiede` idempotent).
- `lib/klub/klub-sicht.ts`: Anzeige und Rückblick.
- `app/foundation/spielerprofil/charakter/KlubsTafel.tsx`: Kachel und Tafel.

## Sichtbarkeit (Mehrspieler)

- Eigener Spieler: Zahl, Stufe, Tagebuch.
- Ehemaliger eigener Spieler: Zahl und Tagebuch zum eigenen Klub.
- Fremder, gescoutet: nur das Stufenwort.
- Fremder, ungescoutet: nur, wo er gespielt hat.

## Neue und laufende Spiele

Nur neue Spiele buchen. Ein laufender Spielstand bucht nichts; die Tafel zeigt dort einen Rückblick aus Saisonständen, Transfers und Verlängerungen mit dem Hinweis „aus der Vorgeschichte nachgetragen“. Vor dem ersten Saisonende ist dieser Rückblick fast leer.

Rückweg: `OLY_KLUB_VERHAELTNIS=alt` in `deploy/hetzner/.env`. Dann wird nichts gebucht und die Anzeige verschwindet.

Kein Tutorial-Satz betroffen.
