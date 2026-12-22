# Abgabe ohne Käufer = Vertragsauflösung (Stempel `abgabeAufloesung`, 21.12.)

> **22.12.:** Neue Spiele mit Stempel `vertragAufloesen` rechnen 80 % von Restsaison und Folgejahren, ohne Mindestbetrag, und sperren nie an der Kasse (Raten): `vertrag-aufloesen.md`. Das Folgende gilt für Spielstände ohne diesen Stempel.

**Chris, wörtlich (21.12.):** „… dass es nicht so läuft von wegen, ich gebe meinen Spieler ab über den freien Markt, weil sie laufen dann ja nicht aus. Zur Mitte der Saison müsste man die noch rauskaufen und denen das halbe Gehalt geben, wenn sie nicht von einem anderen Club gekauft werden. Ansonsten ist die Alternative, sie natürlich auf dem Platz zu behalten, weil du musst ja den Vertrag auflösen. Sonst bleiben die in dem Slot und sind noch weiter verfügbar. Sonst musst du die Hälfte vom Gehalt zahlen, dann kannst du sie selber rauskicken und freie Leute auf dem Transfermarkt holen. Aber ich verstehe, das heißt, theoretisch, wenn du sehr günstige Leute hast, könntest du tatsächlich immer noch upgraden, weil 20, 25 Millionen Marktwertspieler frei auf dem Markt verfügbar sind nach dem Draft …“

**Anlass (Messlauf):** Im Mittelfenster Saison 1 gaben KI-Teams 133 Spieler an den freien Markt ab, Preis ÷ Marktwert 0,99. Das Geld kam aus dem Nichts (Stempel `marktPreisGleich` deckelt nur auf den Marktwert).

## Regel
- **Abgabe an den freien Markt ohne Käufer** (Handverkauf, Verkaufs-Vormerkung, KI-Verkaufsrunden): kein Erlös. Der Vertrag wird aufgelöst, der Verkäufer zahlt **die Hälfte des Restgehalts** als Abfindung (`ABFINDUNG_FAKTOR` 0,5, Restgehalt = alle offenen Vertragsjahre laut Jahresplan, mindestens ein halbes Jahresgehalt; dieselbe Zahl wie bei den Auslandsklubs), ab Kasse an niemanden (Senke). Der Spieler geht in den freien Pool.
- **Reicht die Kasse nicht** für die Abfindung, geht die Auflösung nicht (`aufloesung_kasse_reicht_nicht`): der Spieler bleibt im Kader.
- **Verkauf an einen anderen Klub bleibt normal:** Angebot (`angebot-vorgang`), Spielervermittler, Auslandsangebot buchen mit einem Preis aus dem Gebot (`vermittlerPreis`); dort gibt es weder Abfindung noch Abschlag.
- **Eine Rechenstelle:** `lib/market/abgabe-aufloesung.ts` (`marktAbgabeFuer`, `abfindungFuer`, `istMarktAbgabe`). Vorschau und Buchung (`previewLocalTransfermarktSell`, `executeLocalTransfermarktSell`) und beide KI-Planer lesen sie: gezeigt = gebucht = geplant. Verlauf: Eintrag `sell` mit `fee` 0, `buyoutCost` = Abfindung, `netCashImpact` negativ, `aufloesung: true`.
- **KI-Abwägung:** Preis 0 und Restgehalt = Abfindung in `verkaufsAbwaegung` (organic squad, `draft-adapter.ts`) und im Marktplan (`ai-transfermarkt-sell-preview-service.ts`, erwarteter Wert = −Abfindung). Der harte Riegel „Restgehalt-Verkauf nur über Marktwert“ entfällt in diesem Stand (Preis 0 läge immer darunter), die Abwägung entscheidet: ein Upgrade lohnt sich nur, wenn der Gewinn die Abfindung trägt. Umbau-Verkäufe („nur ein gutes Angebot über Marktwert“) und der Upgrade-Tausch (nie mit Restgehalt) fallen von selbst weg, Kernspieler sind ohne Finanznot geschützt. **Entfällt:** der Notverkauf im Kassensturz und die proaktive Kassenrettung vor der Saison (beide brachten Geld vom Markt; es gibt den Notkredit).
- **Anzeige:** Verkaufs-Ansicht zeigt „Kein Käufer: Vertrag auflösen“, die Abfindung und „Kosten der Auflösung“; die Freigabe-Zeile erscheint nur bei positivem Erlös.

## Stempel und Rückweg
`seasonState.abgabeAufloesung` (`lib/resolve/abgabe-aufloesung.ts`, `abgabeAufloesungAktivFuer`): **nur neue Spiele** (Muster `ursprung: "neu"` wie `lohnGebiet`), Laden/Saisonwechsel führen fort, schalten nie von `alt` auf `neu`. Rückweg `OLY_ABGABE_AUFLOESUNG=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort` (sofort für jeden Spielstand), nur Server (compose + `deploy/hetzner/.env`). Wirkt nicht auf die Wertung (Fingerabdruck unverändert).

## Schätzung (Unit-Test, kein Messlauf)
`verkaufsAbwaegung` mit MW 20, Gehalt 6, Restgehalt 9 (Abfindung), Vorteil der Abgabe (positiv = KI gibt ab), Vertragswert W = Nutzen des Vertrags beim Halten:

| W | alt (Preis 19,8, kein Restgehalt) | neu (Preis 0, Abfindung 9) |
|---|---|---|
| +10 | +8,0 | −29,1 |
| 0 | +18,0 | −19,1 |
| −10 | +28,0 | −9,1 |
| −20 | +38,0 | +0,9 |
| −40 | +58,0 | +20,9 |

Vorher gab die KI praktisch jeden Spieler mit W unter etwa +20 ab, jetzt nur noch Verträge, die deutlich mehr kosten als sie bringen (W unter etwa −20 bei MW 20). Die Zahl der KI-Abgaben im Mittelfenster (133 in Saison 1) sinkt damit stark; eine Messung am laufenden Spiel steht aus (nur nach Chris' Ja). Die Verlustscheu der Abwägung („unter Marktwert abgeben“) wirkt bei Preis 0 zusätzlich und macht die KI vorsichtiger als nötig; ob das zu viel ist, zeigt erst die Messung.

## Offen
- Auslandsklubs zahlen die Abfindung schon (`poolAbgabe`, `docs/regeln/wirtschaftssystem-welt.md`); beide lesen weiter getrennt `ABFINDUNG_FAKTOR`.
- Die Verhandlung der Abfindung je Spieler (Faktor 0,25 bis 1,0, W3) ist nicht gebaut; hier gilt fest 0,5.
- Die Tutorial-Texte zum Verkauf nennen die Auflösung noch nicht.
