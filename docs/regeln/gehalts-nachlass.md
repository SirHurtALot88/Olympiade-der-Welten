# Gehaltsnachlass bei Spielern, die zu uns wollen (Stempel `gehaltsNachlass`, `OLY_GEHALTS_NACHLASS`)

## Chris, 24.12. (wörtlich)

> „und die abschläge für passende gehälter sind zu gering, in der realität ist da mehr drin da hole ich beim FM mehr raus wenn n spieler bock hat zu mir zu kommen“

Rahmen (Koordinator, 24.12.): Passt alles (Fit, Ruf des Klubs, Stammplatz), sind bis zu 25 % weniger Gehalt drin, bei gutem Fit eher 10 bis 15 %. Gierige Spieler geben weniger nach. Für KI-Teams gilt dasselbe.

## Regel

Rechnung in `lib/contracts/gehalts-nachlass.ts` (eine Stelle), Anbindung `gehalts-nachlass-spielstand.ts`:

| Zutat | zählt ab | voll ab | höchstens |
|---|---|---|---|
| Fit zum Kader | 6 | 24 | 13 % |
| Stammplatz (Anteil der Mitspieler, die schwächer sind; unter 8 Mitspielern anteilig) | 45 % | 85 % | 7 % |
| Sponsor-Ruf des Klubs | 50 | 75 | 5 % |

- Zusammen höchstens **25 %**. Bei negativem Fit oder nach einem geplatzten Gespräch gibt es nichts.
- Gier dämpft (kleinster Faktor zählt): Söldner ×0,35, Egomane ×0,6, Diva ×0,7. Loyale ×1,2 (nur ohne Gier).
- **Boden:** nie unter 75 % der Forderung; Schmerzgrenze und „vorzeitig verlängern nie unter heute“ gelten weiter.

## Wo er wirkt

- **Mensch (Draft, Kauf, Verlängern, Spielergespräch, Vorvertrag):** die Forderung bleibt stehen, der Spieler **sagt früher zu** (Zusage spätestens bei Forderung × (1 − Nachlass); schlechte Konditionen kosten weiter extra; Abbruch 8 Punkte darunter). War er schon vorher billiger zu haben, bleibt es so.
- **KI-Klubs und an die KI delegierte Verträge:** ohne Verhandlung sinkt die Forderung selbst (Kauf, Verlängern), der KI-Schnellkauf und der Draft zu Festkonditionen rechnen den Nachlass ins Gehalt.
- Das Verhandlungsfenster zeigt „Will unbedingt zu uns“ / „Kommt gern zu uns“ / „Gibt beim Gehalt etwas nach“ mit den Gründen, **ohne Zahl**.
- Nicht: Ausland-Klubs (Schatten-Welt), schon gebuchte Verträge.

## Stempel und Rückweg

- **Nur neue Spiele** (`stempleGehaltsNachlassNeuesSpiel`, Marke `ursprung: "neu"`, in `mitNeuStempeln`). Laufende Spiele vor Spieltag 1: `scripts/regel-einschalten.ts` kommt mit dem dritten Sammelpaket; dort fehlt noch die Zeile `"gehalts-nachlass": { feld: "gehaltsNachlass", stemple: stempleGehaltsNachlassNeuesSpiel }` in `NACHTRAG_REGELN`.
- Rückweg `OLY_GEHALTS_NACHLASS=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

## Messung

Keine Saison-Messläufe (Mess-Regel, nur nach Chris' Ja). Tabelle mit zehn echten Spielern und KI-Gehaltssumme: `npx tsx scripts/gehalts-nachlass-tabelle.ts --abbild /tmp/abbild.sqlite`. Am Stand vom 24.12. (Oly 0.5 S-C, 39 KI-Klubs) läge die KI-Gehaltssumme nach dem Kaderaufbau rund 12,6 % tiefer. Alle Zahlen sind Vorschläge. Der Wirtschafts-Benchmark kennt die Regel noch nicht.
