# Mindestkader-Ausnahme (Chris/PM, 22.12.)

Stempel `seasonState.mindestkaderAusnahme` (`lib/resolve/mindestkader-ausnahme.ts`), nur neue Spiele, Rückweg `OLY_MINDESTKADER_AUSNAHME=alt` (nächster gewerteter Spieltag) oder `alt-sofort`.

**Problem (Messlauf 5, Saisonstart 2):** 9 von 40 Teams standen bei 11 Spielern, weil der Vorstand ihren Gehaltsrahmen auf 0 gesetzt hatte und die Kaufsperre auch den Kauf des billigsten Vereinslosen verbot. Dazu kam der Fehler im KI-Mindestkader (eigene Änderung, `ai-mindestkader-service.ts`): Auslandsspieler als Kandidat beendeten den Lauf.

**Regel:** Liegt der Kader unter dem Mindestkader (Spitzenbedarf + 2, höchstens Kadermaximum, also meist 13), ist der Kauf eines **Vereinslosen mit Marktwert bis 15** nicht am Gehaltsrahmen gesperrt, **wenn die Kasse nach Ablöse und dem vollen Jahresgehalt nicht ins Minus geht**. Gilt für Mensch und KI gleich, weil beide durch `pruefeKaufGegenVorstandFreigabe` laufen. Die Anzeige (`transfermarkt-geld-freigabe.ts`) fragt dieselbe Funktion `mindestkaderAusnahmeGilt` (gezeigt = gebucht).

**Auswahl der KI:** Bei engem Gehaltsrahmen (frei höchstens 2) nimmt die KI nicht den teuersten Kandidaten, sondern den mit der besten Stärke je Gehalt. Teams mit Luft behalten die Reihenfolge nach Marktwert.

**Messung:** Käufe über die Ausnahme zählen im Bericht; Gehalt/fest je Liga mit und ohne diese Käufe; keine Kasse im Minus.

**Verkaufssperre (PM-Entscheidung 22.12., Chris hat die Entscheidung delegiert; ändert die Regel vom 22.11.):** Unter 12 Spielern hebt dieselbe Ausnahme auch die globale Sperre nach Vertragsende auf, für Vereinslose bis Marktwert 15. Für den **letzten Verein** des Spielers gilt die Sperre weiter (kein Rückkauf). Befund Lauf 6: 5 Teams blieben bei 11, weil alle 45 passenden Vereinslosen gesperrt waren (`mindestkaderSperreFrei`, beide Kaufwege `previewLocalTransfermarktBuy` und `executeLocalTransfermarktBuy`).

Seit Chris 22.12. sperrt ein ausgelaufener Vertrag niemanden mehr (`vereinslos-sofort.md`); und eine Vertragsauflösung nur noch den alten Klub; diese Ausnahme betrifft damit nur noch die Sperre nach einem Verkauf.
