# Vorstandsgespräch ausbalancieren (Bau, 13.12.)

Anlass, Chris 13.12.: Vertrauen ×2 ließ fast jede Bitte ohne Gegenleistung durch; der Preis soll je Forderung und je Vorstands-Typ verschieden sein; der Vorstand soll nachverhandeln. Freigabe: „Ja, so bauen“ (13.12.).

## Regel
Stempel `seasonState.vorstandVerhandlung` (Modul `lib/resolve/vorstand-verhandlung.ts`, Abfrage `vorstandVerhandlungNeuFuer`; die Rechnung fragt `verhandlungNeuFuer` in `lib/finance/vorstand-gespraech.ts`). Gilt nur zusammen mit dem neuen Gespräch (`vorstandGespraechRegel` „neu“). Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem nächsten Saisonwechsel. Rückweg `OLY_VORSTAND_VERHANDLUNG=alt`, Notbremse `=alt-sofort` (sofort, bitgleich die Rechnung davor).

## Zahlen (Startwerte, zum Messen)
- Gewicht = Vertrauen × 1,25 (vorher × 2) plus Gegenleistungen. Gegenangebot, wenn höchstens 12 (vorher 10) fehlen.
- Grundpreise: Ziel tauschen 8, Lieblingsspieler 9, Sonderbudget 6 bis 16 (je Anteil am Vorbehalt), Rücklage anzapfen 6 je Viertel, Freigabe anheben 15, Alles auf eine Karte 22.
- Faktor je Vorstands-Typ (Antreiber / Kaufmann / Kassenwart): Ziel tauschen 1,25 / 1 / 0,75; Lieblingsspieler 1,3 / 1 / 0,7; Sonderbudget 0,7 / 1 / 1,5; Freigabe anheben 0,85 / 1 / 1,3; Alles auf eine Karte 0,9 / 1 / 1,25. Anzapfen behält `ANZAPF_FAKTOR` (0,8 / 1 / 1,6); das Aufschlag-Verfahren des Ziel-Tauschs bleibt.
- Gegenleistungen (Zusagen) unverändert bewertet.

## Nachverhandeln
- Gegenvorschlag „ja, wenn du X zusagst“: von den einzeln passenden Gegenleistungen nennt der Vorstand die, die sein Typ am höchsten bewertet (vorher die kleinste). Passt keine allein, die größten der Reihe nach.
- „Kleiner“: bei Sonderbudget und Rücklage der größte Betrag (Schritte von 0,5 C), den er mit dem jetzigen Gewicht mitträgt (`kleinererBetragFuer`, Feld `kleiner`); er erscheint auch, wenn die Lücke für ein Gegenangebot zu groß ist. Die Oberfläche setzt den Betrag mit einem Knopf; es gibt dafür keinen eigenen Zustand.
- Ein Gegenvorschlag kostet wie bisher kein Gespräch.
- Das geführte Budget-Gespräch (`vorstand-budget-gespraech.ts`) nutzt Gewicht, Spanne und die Preise von „Freigabe anheben“ und „Alles auf eine Karte“ aus derselben Quelle; seine übrigen Punktwerte (Rücklage, Gehaltsrahmen, Investition) bleiben.

## Messung am Live-Abbild (32 Teams, `scripts/messe-vorstand-gespraech-vertrauen.ts`)
Vertrauen 2 bis 9,4, Mitte 6,5; 17 Antreiber, 8 Kaufleute, 7 Kassenwarte. Ohne Gegenleistung durchgekommen (vorher → neu): Ziel tauschen 20 → 11 (von 22 mit Ziel), Lieblingsspieler 26 → 10 (von 32), Sonderbudget 16 → 5 (von 22 mit Vorbehalt), Freigabe anheben 4 → 0 (von 22). Alles auf eine Karte und Anzapfen waren im Abbild gesperrt (Saison 1, kein Transferfenster).

## Nicht gebaut
KI-Teams, die selbst beim Vorstand verhandeln: seit 14.12. gebaut, siehe `docs/design/ki-vorstand-verhandlung-14-12.md` (Stempel `kiVorstandVerhandlung`). Preise im geführten Budget-Gespräch für Rücklage, Gehaltsrahmen, Investition.
