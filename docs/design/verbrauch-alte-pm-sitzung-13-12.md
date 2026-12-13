# Verbrauch der alten PM-Sitzung (24.11. bis 13.12.2026)

Ausgezählt am 13.12. gegen 01:05 aus dem Sitzungsprotokoll der alten PM-Sitzung (Hauptverlauf plus alle Agenten-Protokolle dieser Sitzung). Jede Antwort ist einmal gezählt. „Gelesen“ = Cache-Lesen (der Verlauf, der bei jedem Schritt neu gelesen wird), „neu geschrieben“ = Cache-Schreiben, „ausgegeben“ = Ausgabe-Tokens. Spalte „je Schritt“ = mittlere Verlaufsgröße pro Antwort.

| Zeitraum | Wer | Modell | Schritte | gelesen (Mio.) | neu geschrieben (Mio.) | ausgegeben (Mio.) | je Schritt |
|---|---|---|---|---|---|---|---|
|12.-13.12.|PM-Sitzung|opus 5.5|560|280.2|1.5|0.45|503 k|
|24.11.-09.12.|PM-Sitzung|opus 5.5|4862|2131.6|21.9|2.91|443 k|
|12.-13.12.|Agenten|fable 5.2|212|55.0|4.2|0.76|279 k|
|12.-13.12.|Agenten|sonnet 5.5|1967|419.4|8.8|1.51|218 k|
|24.11.-09.12.|Agenten|fable 5.2|1396|282.0|20.4|2.24|217 k|
|24.11.-09.12.|Agenten|opus 5.5|13060|4319.5|174.2|9.51|344 k|
|24.11.-09.12.|Agenten|sonnet 5.5|13316|3662.8|144.4|9.59|286 k|

## Was daraus folgt

1. **Die PM-Sitzung war am 12./13.12. der teuerste Einzelposten:** 560 Schritte mit im Mittel rund 500 k Verlauf je Schritt (280 Mio. gelesen). Die neue Sitzung liegt bei rund 195 k je Schritt, also bei weniger als der Hälfte pro Schritt. Das ist der Hauptgewinn des Neustarts.
2. **Vor dem 09.12. liefen Agenten als Opus:** 13.060 Schritte, 4,3 Mrd. Tokens gelesen. Das war der größte Kostentreiber überhaupt und der Anlass für die Regel „Umsetzung immer Sonnet“ (Regel-Wächter, 08.12.). Seitdem keine Opus-Agenten mehr.
3. **Sonnet-Agenten am 12./13.12.:** 1.967 Schritte, 419 Mio. gelesen, im Mittel 218 k je Schritt. Fable: 212 Schritte, 55 Mio.
4. **Preislich** ist ein gelesenes Opus-Token teurer als ein Sonnet-Token. Deshalb lag der PM-Anteil am 12.12. nach Schätzung bei etwa der Hälfte der Kosten, obwohl Sonnet mehr Tokens gelesen hat. Die genauen Anteile zeigt nur Chris' Verbrauchsanzeige.

## Spartipps für die PM-Sitzung (aus diesen Zahlen)

- Die Kosten sind ungefähr „Zahl der Schritte mal Verlaufsgröße“. Beides klein halten: mehrere Prüfungen in einem Befehl bündeln, keine großen Dateien oder Logs in den Verlauf holen (nur Enden mit `tail`, Zählungen statt Listen), Bilder nur ansehen, wenn nötig.
- Ab etwa 300 k Verlauf lohnt eine neue Sitzung mit Übergabe, statt weiterzuarbeiten.
- PR-Abos sofort beenden, keine Wecker im Minutentakt, Agenten mit Monitor-Weckern stoppen.
