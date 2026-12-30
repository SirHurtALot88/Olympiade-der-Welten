# KI: Kapitän, Training und Talente pflegen (`kiKlubPflege`)

Stand 29.12. **Nur neue Spiele**, Rückweg `OLY_KI_KLUB_PFLEGE=alt`, Notbremse `alt-sofort`. Code: `lib/ai/ki-klub-pflege.ts`.

## Chris' Frage (29.12., wörtlich)

„was ist mit T-T? fokussieren die sich auf junge talente und holen wirklich nen starken captain und vize captain und kümmmern sich um training usw?“

## Befund im Fünf-Saisons-Lauf

- Kapitänsbinde: Ging der Vize, wurde nie nachernannt (Vize am Ende nur bei 14 von 39 KI-Klubs).
- Training: Die Grundstufe wird einmal beim Saisonstart gesetzt. Die Vorsaison-Belastung stellte 34 Klubs für die ganze Saison auf „leicht“. In 20 Spieltagen gilt zudem fast jeder als Stammkraft und trainierte frisch „leicht“.
- T-T: kein Schutz für Talente (Solan Helios, 18, verkauft) und Aufschlag für ältere Mitläufer (Vira, 29, 55 bei Marktwert 29).

## Was passiert (nur KI-Klubs)

- **Binde:** Kapitän und Vize immer besetzt; geht der Kapitän, rückt der Vize nach.
- **Training:** „leicht“ vom Saisonstart gilt während der Saison nur bei mindestens 2 Ausfällen oder mittlerer Erschöpfung ab 45, sonst „normal“. Frische Stammkräfte trainieren „mittel“. Auch delegiertes Training. Entwicklungsregeln unverändert.
- **Ausbildungsklubs** (Entwicklungs-Neigung ab 0,5 aus Profil, Identität, Sportchef; keine Klubliste):
  - bis 3 Talente (bis 23, verdecktes Potenzial ab 70) zählen zum Kern: halten, Leistungsträger-Preis, Aufpreis gegen das Ausland;
  - Talente und, solange keine im Kader ist, Führungsfiguren (Führung ab 70) rücken in der Kaufliste vor;
  - ab 28 ohne Führungsfigur höchstens 1,2 × Marktwert.

## Probe

`scripts/miss-ki-klub-pflege.ts` auf einer Kopie des Spielstands. Die Wirkung über eine Saison (Verletzungen, Entwicklung) ist **nicht gemessen**.
