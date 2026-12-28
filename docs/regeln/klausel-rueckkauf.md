# Rückkaufrecht und Klauseln der KI (27.12., Stempel `klauselRueckkauf`)

Paket KM7 aus dem Konzept Transfermarkt und Klubbeziehungen (27.12., freigegeben). **Nur neue Spiele**, baut auf `verhandlungKlauseln` und dem
Verhandlungstisch (`angebots-tisch.md`) auf. Rückweg `OLY_KLAUSEL_RUECKKAUF=alt`, Notbremse `alt-sofort`. Alle Zahlen sind Startwerte, ungemessen.

## Das Recht (`lib/market/rueckkauf.ts`, `rueckkauf-vertrag.ts`)

- Am Tisch: beim Verkauf verlange ich es, beim Kauf gebe ich es. Ein oder zwei Sommer, fester Preis 125 bis 175 % des Verkaufspreises samt aller vereinbarten Boni (`rueckkaufBasis`, sonst wäre billig verkaufen plus Bonus ein billiger Rückkauf).
- Dafür gibt es heute weniger Bargeld: 5 bis 12 % je nach Potenzial (ein Sommer drei Viertel davon, höherer Rückkaufpreis weniger).
- Gebucht als Klausel-Vertrag (`klauselVertraege`, Art `rueckkauf`, Zahler = neuer Klub). Er hängt nicht am Kadereintrag und übersteht Verlängerungen, wie der Weiterverkaufsanteil.
- Verlässt der Spieler den neuen Klub auf anderem Weg, verfällt das Recht.
- **Ziehen** in Postseason Woche 2, nur wenn er heute mehr wert ist als der Preis (sonst keine Karte). Die KI-Klubs ziehen beim Ende von Woche 1.
- Der neue Klub kann nicht ablehnen, der Spieler schon (Wechselwille wie beim Kauf, Menschen führen das Spielergespräch). Kasse und Vorstandsfreigabe gelten wie immer.
- Die Rückkaufsperre macht genau hier eine Ausnahme. Frisch verlängert bleibt gesperrt; das Recht gilt dann einen Sommer länger.
- Spricht ein Mensch bis zum Saisonwechsel nicht mit dem Spieler, nimmt dieser die Standardbedingungen: das gezogene Recht verfällt nicht.
- Beim Rückkauf selbst gibt es keinen Weiterverkaufsanteil.

## Was die KI selbst tut (nur am Tisch bzw. beim KI-Angebot)

- **Verkäufer eines Talents** (bis 23, Potenzial): verlangt in der Gegenforderung ein Rückkaufrecht (150 %, zwei Sommer) und nimmt dafür entsprechend weniger Bargeld.
- **Knapper Käufer:** bietet 10 % des Gebots erst als Einsatz-Bonus nach 10 Einsätzen.

## Nicht gebaut

- Gebote zwischen zwei Menschen im Postfach haben keinen Regler für das Recht (nur der Tisch, dort sitzt die KI).
- KI-Klubs vereinbaren untereinander kein Rückkaufrecht. Kein Auslandsklub ist Partner eines Rechts.
- Die Kaufbox am Spielerprofil zeigt keinen Regler.
