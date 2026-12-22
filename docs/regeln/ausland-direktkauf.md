# Direktkauf beim Auslandsklub (22.12.2026, Stempel `auslandDirektkauf`)

**Chris, wörtlich (22.12.):** „Man soll ja Spieler direkt bei Auslandclubs kaufen.“ und „Der Transfermarkt ist niemals dazwischen bei Verhandlungen. Der Spieler wechselt dann ja zur Saisonmitte oder zum Saisonende sofort zum anderen Club.“ Außerdem: „Im Ausland gelten natürlich immer dieselben Regeln, auch was Direktwechsel angeht.“

## Regel

- Der Auslandsklub ist im Angebots-Vorgang (`docs/regeln/angebote.md`) ein Verkäufer wie unsere Teams: Gebot, Antwort des Klubs, Gespräch mit dem Spieler, Vollzug im Fenster. Kein zweites Fenster.
- Ablöse an die Klubkasse (bei Raten und Klauseln auch später), der alte Vertrag endet, niemand zahlt den Restvertrag. Der Spieler ist dazwischen nie vereinslos und steht nie auf dem freien Markt.
- Derselbe Richtpreis wie bei unseren Teams; der Klub gibt niemanden ab, wenn er am Mindestkader ist. Fremde Werte bleiben verdeckt wie bei Spielern unserer KI-Teams.
- **Einigung bis zum Fenster geschützt:** Ist die Ablöse vereinbart (`angenommen`), darf die Auslandswelt den Spieler weder verlängern lassen noch verkaufen, entlassen oder ersetzen (`mitVorgemerktenGesichert`). Am Saisonende zahlt der Klub sein Gehalt weiter, ein auslaufender Vertrag läuft bis zum Fenster.
- Stempel nur für neue Spiele, Rückweg `OLY_AUSLAND_DIREKTKAUF=alt`, Notbremse `alt-sofort`.

## Stellen

- Kern `lib/market/ausland-direktkauf.ts`: `sichtFuerVerein`/`sichtFuerSpieler` zeigen den Klub als Team mit Kader, **nur zum Rechnen und Anzeigen, nie speichern**. Gebucht wird in `schattenWelt`.
- Buchung im Kaufweg: `executeLocalTransfermarktBuy` mit `auslandKlubId`; Kontobuch-Art `kauf_ausland` (Umlauf).
- Einstieg in der Oberfläche: Spielerlisten des Auslands (Saisonstand, Liga-Beste) öffnen das Spielerprofil, dort „Angebot machen“.
- Tests `tests/ausland-direktkauf.test.ts`, `tests/ausland-direktkauf-stempel.test.ts`.

## Noch nicht gebaut

- KI-Teams kaufen im Ausland auf demselben Weg (nächster Schritt).
- Einigung mit dem Spieler vor Vertragsende ohne Ablöse (eigener Bau).

**Offene Stelle (22.12.):** Spieler im letzten Vertragsjahr kann man im Ausland noch mit Ablöse kaufen, weil der Mensch sie dort nicht direkt ansprechen kann (der Vorvertrag kennt nur Spieler in unseren Kadern). Sobald das Ansprechen im Ausland gebaut ist, fällt das Gebot wie bei uns weg. Bis dahin darf `nurNochAbloesefrei` (#2952) Auslandsklubs nicht erfassen.
