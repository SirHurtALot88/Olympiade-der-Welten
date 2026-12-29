# Der Handelsklub (Stempel `handelsklub`, 29.12.)

Anlass: im Fünf-Saisons-Lauf zum Geld-Umbau verdienten die Cash Creators („Bank der Olympiade“) kein Geld: Verkäufe meist zum Marktwert oder darunter
(Ausland nimmt für Ergänzungsspieler jedes Angebot an), Käufe bis zum 2,3-Fachen des Marktwerts. Eine Verkaufsregel zur Philosophie gab es nie; das
Profil wirkte nur auf die Verkaufsvorschau.

Handelsklub ist, wer im **Grundprofil** des Klubs `sellForProfitAggression` und `cashPriority` beide ab 9 hat (heute nur C-C), solange die KI ihn führt.
Ein Managerwechsel ändert das nicht.

| Was | Regel |
|---|---|
| Verkaufen (Liga, Ausland, Vermittler) | mindestens Marktwert und Einstand × 1,1; höchstens die Forderungs-Obergrenze |
| Ausnahmen | letztes Vertragsjahr, Kasse im Minus, Fehlkauf-Zusage (`ki-fehlkauf.md`) |
| Kaufen | Ablöse höchstens 1,05 × Marktwert (bis zum Pflichtkader und im Startdraft frei) |
| Kasse | 0,2 × feste Einnahmen bleiben liegen, zusätzlich zum Verleih-Puffer (`geldverleiher.md`) |

Rechnung `lib/finance/handelsklub.ts`. Nur neue Spiele, Rückweg `OLY_HANDELSKLUB=alt`, Notbremse `alt-sofort`.

Offen: kein Saisonlauf gemessen. Ablösefreie Abgänge regelt ein eigener Teil.
