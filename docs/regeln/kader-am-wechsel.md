# Mindest- und Höchstkader gelten am Wechseltag (Chris, 22.12.)

„Jedes Team, egal welche Liga und egal in welchem Land, [darf] 16 Spieler haben plus 2 junge Nachwuchsspieler, also insgesamt 18. […] wenn 12 das Minimum ist, du kannst einen Spieler verkaufen, musst dann aber natürlich auch wieder auffüllen. […] Aber es muss nicht sofort passieren. Also Beispiel, du kannst an Spieltag 3 schon mal einen Spieler verkaufen, weil der wechselt ja eh erst nach dem 10. Spieltag. Kannst dann am 8. Spieltag einen kaufen, was dann wieder bedeutet, sobald der 10. Spieltag ist, der eine geht, der andere kommt, hättest du auch wieder 12.“

Die Zahlen „16 hier, 14 dort“ aus früheren Nachrichten sind grobe Richtwerte, keine Grenzen.

## Wie
- Stempel `seasonState.kaderAmWechsel` (`lib/resolve/kader-am-wechsel.ts`), neue Spiele ab Saison 1, laufende ab dem nächsten Spieltag. Rückweg `OLY_KADER_AM_WECHSEL=alt`.
- Eine Rechenstelle: `lib/market/erwarteter-kader.ts`. Erwarteter Kader = heutiger Kader − zugesagte Abgänge (Verkauf vorgemerkt, angenommenes Angebot, Auslandsangebot, Vorvertrag) + zugesagte bzw. vorgemerkte Zugänge. Vermittler-Aufträge sind unsicher und zählen beim Minimum als Abgang.
- **Minimum bei der Zusage:** Eine KI (auch Ausland und delegierte Transfers) darf bis zum Wechsel **einen** Platz offen haben (`KI_OFFENE_LUECKEN`), also aus 12 einen abgeben und später nachkaufen, aber keinen zweiten. Wer als Mensch selbst entscheidet, wird nie gesperrt, sondern gewarnt.
- **Höchstkader** (16, darüber nur Spieler bis 23 bis 18) rechnet ebenfalls auf den Kader am Wechseltag: KI-Gebote, Vorvertrag, Vollzug.
- **Vollzugstag:** Die Buchungsreihenfolge kippt keinen Wechsel. Wer im selben Fenster abgibt und dessen Kauf am vollen Kader oder am Geld (Kasse, Vorstandstopf, Gehalt) hängt, kommt nach seinem Verkauf noch einmal dran; reicht es auch dann nicht, scheitert der Kauf mit diesem Grund. Kauf-Vormerkungen und Auslandsverkäufe laufen über einen Nachlauf, danach füllt sich das Ausland auf den Mindestkader auf.
- **Sofortige Abgänge** (Vertrag auflösen) bleiben unverändert.

## Wenn nach dem Fenster zu wenige da sind
Hinweis mit Frist im Verkaufstisch, in der Kaderansicht, in „Vorgemerkt“ und als Postfach-Meldung. Es gilt, was schon galt: Für den Menschen wird nichts gekauft, er spielt mit weniger (Käufe bis zum Pflichtkader sind nie gesperrt, Vertragslose gehen immer). Die KI füllt vor dem Spieltag mit Vertragslosen auf (`kader-sicherung.md`).
