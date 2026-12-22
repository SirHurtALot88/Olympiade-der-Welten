# Trainingshärte leicht / mittel / hart (Stempel `trainingsHaerte`, 22.12.)

**Chris, 22.12.:** „ja training muss gebalanced werden zwischen leicht mittel hart - sowohl was verbrauch von ausdauer angeht denke ide ist ok aber es muss sich auch spürbar auswirken (nicht zu krass)“.

## Ausgangslage

Die Menge je Modus (0,178 / 0,226 / 0,32 AP je Spieltag) kam unter der Wachstumskurve kaum an: junge Spieler deckelt das Tempo, Spieler nahe an der Zielhöhe die Zielhöhe. Alle drei Stufen lagen fast gleichauf, „hart“ kostete nur Ausdauer und Verletzungen.

## Regel

Unter `wachstumsBremse` = "neu" und `trainingsHaerte` = "neu" (Zahlen `WACHSTUMS_HAERTE` in `lib/training/wachstums-kurve.ts`); "mittel" bleibt genau wie vorher, die Kurve selbst ist unverändert:

| Modus | Zielhöhe (Schnitt) | Tempogrenze |
|---|---|---|
| leicht | −4, anteilig nach Einsatzquote (ab 10 %, voll ab 57 %) | bis × 0,75 |
| mittel | 0 | × 1,00 |
| hart | +3 (nie über 78) | × 1,18 |

- **Müde (Erschöpfung ab 50):** hart bringt nicht mehr als mittel (Menge und Kurve), leicht kostet auf der Kurve nichts. Maß ist die angezeigte Gesamterschöpfung.
- **Verbrauch bleibt** (Belastung 6 / 12 / 22 je Saison, Erholung × 1,2 / × 1,0 / × 0,75), von Chris so für gut befunden.
- **KI:** nie „hart“ bei Erschöpfung ab 50 oder ab 30 Jahren; junge (bis 27), frische Ersatzleute mit wenig Risiko bekommen „hart“.
- **Trainingsseite:** die Legende „Intensität“ erklärt den Unterschied in Worten.

## Zahlen (Rechenmodell mit den echten Funktionen, kein Saisonlauf)

`scripts/modell-trainings-haerte-22-12.ts`, Abbild „CF new“ wie ein neues Spiel. Wiedergeborene, Start mit 18, dauerhaft derselbe Modus.

| | vorher L / M / H | nachher L / M / H |
|---|---|---|
| Tyrael, Zuwachs je Saison (18 bis 20) | 58 / 58 / 58 | 41 / 58 / 69 |
| Tyrael, höchster Schnitt | 73,8 / 73,8 / 73,8 | 70,1 / 73,8 / 75,2 |
| Mittlerer Spieler (44,6), Zuwachs je Saison (18 bis 20) | 41 / 41 / 41 | 31 / 41 / 50 |
| Mittlerer Spieler, höchster Schnitt | 49,6 / 49,6 / 49,7 | 46,5 / 49,6 / 51,9 |

Stand mit der angehobenen Förderung aus #2950 (Endstand c99d7f75, Förderung 0,87 / 1,097 / 1,2). Spitzentalente nahe an der weichen Grenze gewinnen durch hart am Ende wenig dazu, sind aber früher oben.

Erschöpfung am Saisonende und erwartete Verletzungen (unverändert):

| Einsätze von 20 | leicht | mittel | hart |
|---|---|---|---|
| 10 | 17 / 0 | 24 / 0 | 35 / 0,03 |
| 14 | 40 / 0,04 | 48 / 0,1 | 99 / 1,4 |
| 18 | 100 / 4,0 | 100 / 4,3 | 100 / 4,5 |

## Stempel und Rückweg

Nur neue Spiele (`stempleTrainingsHaerteNeuesSpiel`), laufende Stände bleiben alt. Rückweg `OLY_TRAINING_HAERTE=alt` (ab dem nächsten gewerteten Spieltag). Abfrage nur `trainingsHaerteAktivFuer(gameState)`. Gebuchte Spieltage merken sich „müde“ (`k` im Verlauf des Trainingskontos), damit der Abschluss offener Zuwächse gleich rechnet.

## Offen

Messung über echte Saisons nur mit Chris' Ja. Der Wirtschafts-Benchmark kennt den Stempel nicht.
