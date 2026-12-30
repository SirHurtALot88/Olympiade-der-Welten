# Vertragsende bringt kein Geld (Stempel `vertragsendeOhneGeld`, 22.12.)

**Befund** (Rundgang 4): Am Ende von Saison 1 bekam ein Team für nicht verlängerte Draft-Verträge den Marktwert gutgeschrieben (+114,8 C). Das war die einzige Ausnahme von „Vertragsende ist ablösefrei“ (`geldKreislauf`).

**Regel:** Ein nicht verlängerter Vertrag bringt dem alten Klub **0**, auch der erste Draft-Vertrag. Mensch und KI gleich. Die **Vertragsauflösung** bleibt wie bisher (`aufloesung-ohne-marktwert.md`), der Verkauf mit Ablöse auch.

`seasonState.vertragsendeOhneGeld` (`lib/resolve/vertragsende-ohne-geld.ts`, Abfrage `vertragsendeOhneGeldAktivFuer`): **nur neue Spiele** (Marke `ursprung: "neu"`), Laden und Saisonwechsel führen fort, schalten nie von `alt` auf `neu`. Rückweg `OLY_VERTRAGSENDE_OHNE_GELD=alt`, Notbremse `alt-sofort`, nur Server. Wirkt nicht auf die Wertung.

Eine Stelle: `vertragsendeBringtAbloese` (`lib/contracts/vertragsende-abloese.ts`); Buchung (`buildContractExitValue`), Auslauf-Tabelle und Freigeben lesen sie.

Der Vertragswert W der KI rechnet am Vertragsende noch einen Erlös ein. Die Korrektur ist gebaut, aber aus (Menschen-Teil `vertragsende-wert`, `menschen.md`): sie braucht eine Marktmessung (nur nach Chris' Ja).

**KI-Verlängerung (22.12.):** Mit diesem Stempel zählt der Kaufpreis nicht mehr als „Verlust beim Gehenlassen“; die Rechnung hebelt die Kassen-Sperre nicht mehr aus (`previewSeasonEndContracts`).
