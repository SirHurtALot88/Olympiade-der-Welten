# Manager-Karussell der KI-Klubs (Chris, 27.12.)

Chris, wörtlich: „Das Manager-Karussell hatte ich eigentlich auch erwartet, dass es das schon länger gibt. Weil wir ja, weiß ich nicht, 100 GMs haben und 40 Teams. Und die sollen ja entlassen werden. Und es sollen ja auch andere kommen, die sich dann spürbar auswirken“ und „War der Einfluss nicht 30 bis 50% von dem neuen Manager?“

Stempel `seasonState.managerKarussell`, nur neue Spiele. Rückweg `OLY_MANAGER_KARUSSELL=alt`, Notbremse `=aus-sofort`.

## Was mit Stempel gilt

- **Einfluss** 30 bis 50 % nach Vorstandsvertrauen (vorher 20 bis 50 %), ein Nachfolger +3 bis höchstens 50.
- **Entlassung mitten in der Saison** (`lib/season/manager-karussell.ts`, im Spieltagsabschluss): nur KI-Klubs, ab Spieltag 5, nie am letzten. Anlass: Saisonziel mindestens 5 Plätze verfehlt, Negativserie (letzte 3 der Liga über 5 Spieltage) oder Kasse im Minus; schwaches Vertrauen erhöht den Druck, harmonische Klubs warten länger, ehrgeizige weniger.
- **Bremsen:** höchstens 1 Wechsel je Spieltag, 1 je Klub und Saison, 5 je Saisonmitte; zusammen mit dem folgenden Saisonstart höchstens 8 (bei 40 Klubs). Wer nach Spieltag 10 kam, übersteht den nächsten Saisonstart.
- **Nachfolger** aus dem freien Pool mit anderem Archetyp, nie ein früher vom selben Klub Entlassener; wer in dieser Saison irgendwo gehen musste, pausiert bis zum Sommer; danach sind entlassene Manager bei etwa der Hälfte der Klubs gefragt.
- **Wirkung:** Identität (Kaderziel, Finanzen, Ehrgeiz) und gespeichertes Strategieprofil werden ohne den alten Manager neu aufgebaut.
- **Einkauf** (`lib/ai/manager-geschmack.ts`): jede Rangfolge (Klub-Plan-Wünsche, Merkliste, Gebote) wird nach dem GM umsortiert: Preisklasse, Alter, Risiko, Breite, schwierige Charaktere, Lieblings-Eigenschaften, Stärke nach Einfluss. Er ändert nur die Reihenfolge; Lücken, Geld und Zahlungsbereitschaft bleiben, und wer weniger als 30 % des Besten seiner Lücke bringt, bekommt keinen Bonus. Dazu im Plan: Kaderziel ± nach GM, Höchstpreise ±15 %.
- **Gemerkt** in `seasonState.managerWechsel` (alle Stationen), Meldung K10 im Arenaboten.
