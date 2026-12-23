# Abgangsregeln (Stempel `seasonState.abgangsRegeln`)

Herkunft: Gegenprüfung Transfers/Verhandlungen 22.12. Chris: „Gut entscheide du die erstmal und fasse soöter zusamwmn weil das könnte blocken
lösen in der sim“. Entschieden hat der PM.

Gilt **nur für neue Spiele** (`ursprung: "neu"`). Rückweg `OLY_ABGANGS_REGELN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

1. **Auslandsverkauf:** Ein Mensch, der seine Verkäufe selbst führt, darf immer verkaufen. Bleiben danach weniger als 11 Spieler, warnt das
   Postfach. KI-Teams und delegierte Teams behalten die Untergrenze (nach dem Verkauf mindestens 12).
2. **Notkredit:** nur noch für KI-Teams und delegierte Teams. Der Mensch bekommt im Postfach „Deine Kasse ist im Minus“ mit dem Weg zu den
   Krediten, solange die Kasse im Minus ist.
3. **Abfindung zur Saisonmitte** (Abgabe ohne Käufer, Stempel `abgabeAufloesung`): vom laufenden Jahr zählt nur das noch nicht gezahlte Gehalt,
   Folgejahre zählen voll. Die frühere Untergrenze (mindestens ein halbes Jahresgehalt) entfällt.
4. **Ausgelaufener Vertrag:** Freigeben und Abgeben ohne Käufer kosten nichts.

## Ohne Stempel, aus derselben Prüfung

- **Richtpreis im Marktwert-Nebel** (`lib/market/richtpreis-nebel.ts`, hängt am Stempel `marktwertNebel`): Der Wunsch des Verkäufers ist bei
  einem nicht ausgescouteten Spieler eine Spanne. Die genaue Zahl steht erst in der Gegenforderung nach einem Gebot.
- **Lesen nur für den Besitzer:** Angebote, Wunsch, Spielergespräch und Vormerkungen prüfen beim Lesen denselben Besitz wie beim Schreiben.
