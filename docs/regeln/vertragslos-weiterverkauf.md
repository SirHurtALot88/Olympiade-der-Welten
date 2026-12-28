# Vertragslose holen und sofort verkaufen (27.12.)

Beim Probespielen gefunden: ein vertragsloser Spieler kostet nur Handgeld, der Spielervermittler verkauft ihn sofort an einen Klub mit Bedarf, im Schnitt rund 8 C Gewinn je Fall.

**Stempel `seasonState.vertragslosWeiterverkauf`, nur neue Spiele.** Rückweg `OLY_VERTRAGSLOS_WEITERVERKAUF=alt`, Notbremse `=alt-sofort`.

## Regel

- Wer ablösefrei geholt wurde (vertragslos oder per Vorvertrag), bringt im selben oder nächsten Fenster von KI-Klubs höchstens das bezahlte **Handgeld plus den seitdem gestiegenen Marktwert** (mindestens 0,5 C).
- Eine KI, die für ein Menschen-Team antwortet (delegiert), verkauft ihn nicht. Eine Leihe mit Kaufoption an einen KI-Klub geht solange nicht.
- Gilt an allen Wegen, die schon den Deckel fürs frische Schnäppchen kennen (`schnaeppchen-weiterverkauf.ts`): Verkaufs-Grundlage, Vermittler, Transferliste, KI-Gebote, Gegenforderungen, Ausland. Dazu der Tauschspieler am Verhandlungstisch.
- Die Grenze fällt ab dem übernächsten Fenster. Bewusst kein 10-%-Sprung wie bei „Zu haben“, damit eine kleine Marktwert-Bewegung nicht den ganzen Deckel aufhebt.
- Nur Menschen-Teams. Alle anderen Verkäufe bleiben unverändert. Alte Spielstände behalten den bisherigen Deckel (Vermittler höchstens Marktwert).
- Auflösen bleibt wie immer möglich.
- Mit derselben Regel greift auch der „Zu haben“-Deckel bei Klubs unserer Ligen: dort steht der Verkäufer nur in der Gegenbuchung, der Deckel lief bisher ins Leere.
- Nicht abgedeckt: zwei Menschen in Folge (A holt ablösefrei, verkauft an B, B verkauft weiter).
