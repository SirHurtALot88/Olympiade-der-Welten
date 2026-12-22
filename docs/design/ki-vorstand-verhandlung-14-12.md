# KI-Teams verhandeln beim Vorstand (Bau, 14.12.)

Anlass, Chris 14.12.: „Sollen die KI-Teams die neue Vorstandsverhandlung auch nutzen?“ – „ja“. Davor buchten KI-Teams „Alles auf eine Karte“ und „Rücklage anzapfen“ direkt, ohne Preis (`entscheideKiVorstandMassnahmen`); Sonderbudget Gehalt und „Freigabe anheben“ nutzten sie nie.

## Regel
Stempel `seasonState.kiVorstandVerhandlung` (Modul `lib/resolve/ki-vorstand-verhandlung.ts`, Abfrage `kiVorstandVerhandlungNeuFuer`, Bündelfrage `kiVerhandeltFuer` in `lib/finance/ki-vorstand-bitten.ts`). Gilt nur, wenn zugleich `vorstandGespraechRegel` und `vorstandVerhandlung` auf „neu“ stehen. Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem nächsten Saisonwechsel. Rückweg `OLY_KI_VORSTAND_VERHANDLUNG=alt` (ab nächstem gewerteten Spieltag), Notbremse `=alt-sofort`. Bei „alt“ läuft die direkte Buchung bit-gleich wie vorher (Aufruf ohne Haken).

## Wie die KI bittet
- Dieselbe Prüfung (`beurteileGespraech`) und dieselbe Buchung (`stelleGespraechAntrag`, Quelle „ki“) wie der Mensch: gleiche Preise je Vorstands-Typ, Vertrauen ×1,25, Gespräch verbraucht (zwei je Saison). Keine Sonderboni.
- Höchstens EINE gebuchte Bitte je Saison und Team. Gespräche, die nicht zustande kommen, kosten nichts und stehen nicht im Protokoll.
- Sie stellt den Antrag nur, wenn die Prüfung vorab ein Ja ergibt. Reicht das Gewicht nicht, bietet sie von sich aus an, was sie halten kann: „Vertrauen einsetzen“ (alle), „Höheres Saisonziel“ (nur aggressive Teams); der Vorstand bindet nur, was er braucht. Nie angeboten: Lieblingsspieler verlängern, Zweites Gespräch, Gehaltsbudget einfrieren, Freigabe tiefer, Rücklage voll. Danach der „kleiner“-Betrag bei Sonderbudget und Anzapfen, sonst lässt sie es.
- Fordert der Vorstand „Alles auf eine Karte“ selbst, bleibt das gratis (keine Bitte).

## Welche Bitte wann
1. Alles auf eine Karte: Bedingungen wie bisher (aggressiv, Ambition ≥ 7, Vertrauen ≥ 5, Erwartungsrang ≤ 4, Kader ≤ Soll).
2. Rücklage anzapfen: aggressiv, Kader unter Soll, Transfertopf unter dem Rücklageziel, wie bisher.
3. Sonderbudget Gehalt (neu für die KI): nicht vorsichtig, Gehaltstopf bindet zuerst (frei < 35 % des freien Transfertopfs), Vorbehalt ≥ 0,5 C; normal bittet um die Hälfte, aggressiv um alles.
4. Freigabe anheben (neu): aggressiv, Ambition ≥ 8, Kader unter Soll, Gehalt und Transfertopf beide knapp.
Umschichten bleibt wie bisher (kein Antrag, auch beim Menschen frei).

## Nicht gebaut
Ziel tauschen und Lieblingsspieler freigeben für die KI; die Baubitten (Baubudget/Transferbudget vormerken) gibt es noch nicht im Code. Keine Messung gelaufen (Chris-Regel); Folge-Messung: wie viele KI-Teams bitten je Saison, Wirkung auf die Kassen. Erwartung aus den Preisen: „Alles auf eine Karte“ wird deutlich seltener (Kassenwart nie, Kaufmann ab Vertrauen ≈ 8, Antreiber ab ≈ 6,3 mit Zusage).

Tests: `tests/ki-vorstand-verhandlung-14-12.test.ts`, `tests/ki-vorstand-verhandlung-stempel.test.ts`.
