# Vertragsende bringt kein Geld (Stempel `vertragsendeOhneGeld`, 22.12.)

**Befund** (Rundgang 4): Am Ende von Saison 1 bekam ein Team für nicht verlängerte Draft-Verträge den Marktwert gutgeschrieben (+114,8 C). Das war die einzige Ausnahme von „Vertragsende ist ablösefrei“ (`geldKreislauf`).

**Regel:** Ein nicht verlängerter Vertrag bringt dem alten Klub **0**, auch der erste Draft-Vertrag. Mensch und KI gleich. Die **Vertragsauflösung** bleibt wie bisher (`aufloesung-ohne-marktwert.md`), der Verkauf mit Ablöse auch.

`seasonState.vertragsendeOhneGeld` (`lib/resolve/vertragsende-ohne-geld.ts`, Abfrage `vertragsendeOhneGeldAktivFuer`): **nur neue Spiele** (Marke `ursprung: "neu"`), Laden und Saisonwechsel führen fort, schalten nie von `alt` auf `neu`. Rückweg `OLY_VERTRAGSENDE_OHNE_GELD=alt`, Notbremse `alt-sofort`, nur Server. Wirkt nicht auf die Wertung.

Eine Stelle: `vertragsendeBringtAbloese` (`lib/contracts/vertragsende-abloese.ts`); Buchung (`buildContractExitValue`), Auslauf-Tabelle und Freigeben lesen sie.

Nicht geändert: Der Vertragswert W der KI (`ABGANGS_FAKTOR` 0,89) rechnet weiter mit einem Abgangswert am Vertragsende. Das ist ein eigener Umbau mit Messung (nur nach Chris' Ja).
