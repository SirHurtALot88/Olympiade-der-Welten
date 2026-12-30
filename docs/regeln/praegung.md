# Prägung: Persönlichkeit verändert sich (Stempel `praegung`, 30.12.)

Chris 16.12.: höchstens **10 Punkte je Wert und Saison, 30 insgesamt**. Konzept `docs/design/persoenlichkeitswerte-16-12.md` Abschnitt 4 (P6). Persönlichkeit ist nie Leistung, nur Verhalten. Nur neue Spiele; Rückweg `OLY_PRAEGUNG=alt`, Notbremse `aus-sofort` (keine weitere Buchung; schon gebuchte Prägung bleibt).

**Alle Zahlen außer den beiden Grenzen sind ungemessene Vorschläge** und stehen in `PRAEGUNG` (`lib/persoenlichkeit/praegung.ts`).

## Ablauf

- `player.praegung` = Verschiebung je Wert (eine Nachkommastelle, gerechnet wird gerundet). `persoenlichkeit-kern` addiert sie nach Versatz und auch auf festgelegte Werte (1 bis 100); die Herleitung hat das Feld `praegung`.
- Gebucht einmal je Saison (`seasonState.praegungStand.saison`) im Saisonende-Schritt Spielerentwicklung, vor Karriereende, Vertrags-Tick und Verkäufen; wer den Assistenten überspringt, bekommt sie am Saisonstart.
- Wiedergeburt bzw. Nachfolger: startet ohne Prägung, die Merker werden vergessen.

## Formel je Anlass

Punkte × Alter × Bremsen. Alter: bis 21 1, bis 25 ¾, bis 29 ½, bis 33 ¼, ab 34 ⅒ (unbekannt ½). Bremsen: einer der zwei auffälligsten Züge ½; weg von der Veranlagung 1 / (1 + |Prägung| / 15) (zurück ungebremst); n-te Wiederholung desselben Weges (Ursache, Wert, Richtung) 1 / (1 + 0,25 n). Die Summe je Wert wird auf ±10, die Prägung auf ±30 begrenzt.

Ab 26 die zwei auffälligsten Züge je Saison +1 weg von 50, ab 30 Aggressivität −1, wenn sie nicht dazugehört (ohne Bremsen und Altersfaktor).

## Anlässe

Gespräche nach Karten (`schiri-strafen.md`; unter Kapitän mit Führung ab 70 ×1,5), Meister der Liga (Ehrgeiz; Loyalität +5 bei voller Saison), Auszeichnung (Ehrgeiz, Rampenlicht), Bank, lange verletzt, ganze Saison hart trainiert, Kapitän (Führung +5; Vorbild/Schlendrian bei Professionalität; ruhig und führungsstark senkt Aggressivität), Bund und Erzfeind im Kader (Teamgeist), neuer Erzfeind (Aggressivität), volle Saison im Team (Loyalität +2, zusammen höchstens +10, ohne Abnutzung), gebrochenes Versprechen aus dem Ereignisbuch (Loyalität −5), Saison ohne Karte und abgesessene Sperre (nur mit Schiri-Regel).

**Ohne saubere Datenquelle, deshalb nicht gebucht:** Nervenstärke (nur die Alterung bewegt sie), Doping, unentdeckte Dreck-Aktionen, gegen den Willen verkauft, Rekord, Fanliebling. Auslandsklubs haben nur die Alterung.
