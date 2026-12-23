# Einsatz-Boni beim Transfer (Stempel `einsatzBoni`, 22.12.)

Lesen: bei Änderungen an den Bonus-Reglern im Angebot, an ihrer Bewertung, Buchung oder an „offene Boni“ in den Finanzen. Baut auf `verhandlung-klauseln.md` auf.

**Chris, 22.12.:** „hier müsste man einstellen ab wie vielen einsätzen? 5 10 15 20 25 30?“ und „Bonus pro Spieltag fehlt über 5 10 15 bis 30 auch mit X pro spieltag“. Vorbild Football Manager.

## Zwei Bonusarten (zusätzlich zur Ablöse, der Käufer zahlt an den abgebenden Klub)

- **Einmalbonus:** Betrag, fällig einmal ab 5/10/15/20/25/30 Einsätzen beim neuen Klub. Höchstens 30 % des Marktwerts (mindestens 2 C), 0,5er-Schritte.
- **Bonus je Spieltag:** Betrag je Spieltag mit Einsatz, höchstens 5 bis 30 Spieltage lang. Zwei Disziplinen am selben Spieltag zählen einmal. Höchstens 3 % des Marktwerts je Spieltag (mindestens 0,5 C), 0,1er-Schritte (feiner als die Ablöse, weil 0,5 C je Spieltag sehr viel wäre).

## Regeln

- Gilt für Klub-zu-Klub-Angebote, auch mit Auslandsklubs als Verkäufer. Auslandsklubs als **Käufer** bieten keine Boni.
- Gebucht wird im Spieltagsabschluss auf beiden Seiten (`lib/finance/klauseln-buchung.ts`), nie doppelt (Spieltag steht am Vertrag). Das Geld bleibt im Kreislauf.
- Verlässt der Spieler den zahlenden Klub (Verkauf, Auflösung, Vertragsende), ist Schluss: nur bereits Fälliges wurde gezahlt. Ein Rückkauf belebt nichts.
- Laufzeit: aktuelle Saison plus zwei.
- Einsätze der Vorsaison zählen nicht (der Saisonanfangs-Schnappschuss wird als 0 gelesen).
- **Bewertung** (`lib/market/klauseln-wert.ts`): Boni zählen für den Verkäufer weniger als Bargeld, nach Spielchance und Zeitpunkt (Zeitwert 0,95, je weitere Fünferstufe 0,02 weniger). Zusammen mit den anderen Klauseln höchstens 25 % Nachlass auf den Richtpreis.
- **KI als Käufer** (`kiSpieltagBonus`): ist ihr das Angebot zu teuer, kann sie einen Bonus je Spieltag anbieten (mögliche Summe höchstens 15 % ihrer Zahlungsbereitschaft).
- **Finanzen:** Liste „Kommende Zahlungen: offene Boni“. Die Vorschau bis Saisonende zieht beim Zahler den **Höchstbetrag** ab, beim Empfänger rechnet sie mit nichts (`boniZahlungBisSaisonende` in `lib/finance/einsatz-boni-offen.ts`).

## Stempel

`seasonState.einsatzBoni`, **nur neue Spiele** (`lib/resolve/einsatz-boni.ts`), wirkt nur zusammen mit `verhandlungKlauseln`. Rückweg `OLY_EINSATZ_BONI=alt` (keine neuen Boni je Spieltag, laufende Verträge werden weiter gezahlt), Notbremse `alt-sofort`. Abfrage nur `einsatzBoniAktivFuer` bzw. `einsatzBoniAktiv` (`angebot-vorgang.ts`).

## Offen

Alle Zahlen sind Vorschläge und **ungemessen** (Mess-Regel: nur nach Chris' Ja). Tests: `tests/einsatz-boni.test.ts`, `tests/einsatz-boni-stempel.test.ts`.
