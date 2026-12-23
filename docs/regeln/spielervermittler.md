# Spielervermittler (Chris, 19.12.)

Stempel `seasonState.spielervermittler` (`lib/resolve/spielervermittler.ts`, `spielervermittlerFuer(gameState)`), Rückweg `OLY_SPIELERVERMITTLER=alt` (nur Server, compose + `deploy/hetzner/.env`). Wirkt nur zusammen mit dem Stempel `transferMitte` „neu“ (baut auf der Verkaufs-Vormerkung auf), gilt in jedem Spielmodus. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Spieltag. Ein schon gebuchter Auftrag läuft nach dem Rückweg im Fenster noch zu Ende.

**Chris, 19.12. (Vorbild Football Manager):** ein Verkaufsknopf „Spielervermittler“. Man sieht eine Preisspanne am unteren Ende des Marktwerts, ausgeführt wird im nächsten Transferfenster. Kein Sofortverkauf (Regel 18.12.). Die KI darf den Knopf auch nutzen, wenn ihr Kader zu voll ist.
**Chris, 19.12. 17:35, wörtlich:** „spielervermittler bieten keinen garantierten verkauf sondern müssen auch ein team finden der REAL den spieler abnimmt, keine geister transfers!“

## Erst die Zusage, dann der Verkauf (Chris, 22.12.)
Stempel `seasonState.vermittlerAngebot` (`lib/resolve/vermittler-angebot.ts`), Rückweg `OLY_VERMITTLER_ANGEBOT=alt`. Wirkt nur zusammen mit dem Angebots-Vorgang (`angebote.md`), nur für Aufträge von Menschen; KI-Aufträge laufen wie unten. Modul `lib/market/vermittler-angebot.ts`.

- Gefragt wird **sofort** beim Beauftragen und danach **bei jedem Spieltagsabschluss** (also zu Beginn des nächsten Zuges).
- Findet er einen Klub, liegt ein Angebot im **Postfach**: Klub, Betrag, Gewinn oder Verlust gegen den Kaufpreis und wann der Wechsel läuft. Annehmen oder ablehnen, keine Gegenforderung.
- **Ohne Zusage verkauft der Vermittler nichts.** Die Zusage gilt zum genannten Betrag und läuft wie jedes angenommene Angebot im Fenster.
- Je Auftrag liegt höchstens ein Angebot offen. Ein abgelehnter Klub kommt in dieser Saison nicht wieder; ein unbeantwortetes Angebot verfällt wie jedes andere nach zwei Abschlüssen.
- Auftrag zurücknehmen beendet das offene Angebot, eine Zusage bleibt.
- Findet er niemanden, sagt der Verkaufs-Kasten, wie viele Klubs er gefragt hat, wie viele keinen Bedarf und wie viele nicht genug Geld haben.
- Auslandsklubs erscheinen als offenes Auslandsangebot (nur Spielstände mit Schatten-Welt).

## Regel
- **Auftrag, keine Zusage:** `seasonState.verkaufVormerkungen[].vermittler` (Feld am normalen Vormerk-Eintrag, `lib/market/spielervermittler.ts`). Das Feld hält nur die Spanne vom Tag des Beauftragens (Anzeige). Zurücknehmen geht bis zum Fenster jederzeit.
- **Preisspanne:** Faktor `0,55 + 0,04 × (Restsaisons − 1)` (Restlaufzeit auf 1 bis 5 aufgerundet) bis +0,04, also 55 % bis höchstens 75 % des Marktwerts. Im Fenster gilt die Spanne auf dem Marktwert DIESES Zeitpunkts. `altersZuschlag` ist der Haken für das Alter und heute 0, weil das Spiel noch kein Alter führt (Thread „Alter einführen“).
- **Mit `normalPreis` (neue Spiele):** 78 bis 82 % des Verkaufswerts statt Anteil am Marktwert, siehe `normal-preis.md`.
- **Angebote sofort, nicht erst im Fenster (Chris 19.12. 23:17, wörtlich: „wenn man den vermittler beauftragt soll der angebote innerhalb 1 spieltags ran holen egal wann“):** `sucheVermittlerAngebote` (`spielervermittler-markt.ts`) läuft direkt beim Beauftragen (Route) und danach bei jedem Spieltagsabschluss (`fuehreVermittlerSucheAus`). Jeder Auftrag trägt `angebote` (bis zu 3 echte KI-Teams mit Bedarf und Geld, beste zuerst, Preis in der Spanne von heute) und `geprueftAm`; die Anzeige nennt Teams und Preise, oder dass zurzeit kein Team Bedarf und Geld hat. **Ausgeführt wird weiter erst im Fenster** (Chris 18.12.: kein Sofortverkauf, sonst Meta-Gaming mit Verletzten): bei KI-Aufträgen (und mit `OLY_VERMITTLER_ANGEBOT=alt`) wird dort mit dem dann besten Käufer neu geprüft. Ohne Auftrag kostet der Hook nichts.
- **Im Fenster sucht der Vermittler ein echtes Team** (`lib/market/spielervermittler-markt.ts`, gerufen am Ende von `fuehreVerkaufsVormerkungenAus`, nach den normalen Verkäufen):
  1. `vermittlerKaeufer` (in `lib/ai/kaeufer-gebot.ts`, dieselbe Rechnung wie die Käufer-Bewertung KB1a, aber ohne deren Stempel): jedes KI-Team (nie ein Menschen-Team, nie das Verkäuferteam) prüft BEDARF (`buyUtility` gegen `stopUtility`, mit Nebel) und GELD (freies Kaufbudget aus Kasse, Rücklage, Vorstands-Topf, Gehaltsgrenze). `zb` = höchster Preis, den es zahlen würde. Sortiert nach `zb`.
  2. Preis P = `zb` des Käufers, mindestens das untere, höchstens das obere Ende der Spanne.
  3. Der Wechsel sind zwei echte Buchungen: Verkauf zum Preis P (Vertragsrest wie bei jedem Verkauf, Quelle `verkauf_vormerkung`, `vermittlerPreis` in `TransfermarktSellParams`) und Kauf durch das Team zu P (`purchasePriceOverride`, Quelle `spielervermittler`; Kasse, Vorstand, Kaderplatz, Gehalt wie bei jedem Kauf, neuer Vertrag nach Marktregeln).
  4. Geht der Kauf nicht durch, wird der Verkauf zurückgenommen (Stand von vorher wiederhergestellt) und das nächste Team versucht, höchstens 4.
  5. Findet sich keins, bleibt der Spieler, der Auftrag fällt weg und der Verlauf sagt es („Kein Team nimmt X zu a bis b C … Er bleibt bei Y“). **Kein Pool, kein Systemkäufer, keine Garantie.**
- **Auch Auslandsklubs (Chris, 22.12., wörtlich: „mensch an KI ins ausland geht doch auch über spielervermittler? das gilt auch für auslandsclubs an die verkauft werden kann“):** bei Aufträgen von Menschen fragt der Vermittler zusätzlich die Auslandsklubs (`sucheAuslandsKaeufer` in `lib/schatten/auslands-angebote.ts`, dieselbe Schätzung wie bei den Angeboten auf die Transferliste). Preis in derselben Spanne; bei gleichem Preis gewinnt ein Team aus unseren Ligen. Im Fenster läuft der Wechsel wie ein angenommenes Auslandsangebot (`verkaufeUeberVermittlerInsAusland`), ohne die Deckel gegen das Ausbluten. Nur in Spielständen mit Auslandsangeboten (`auslandsAngebote` „neu“, Welt vorhanden). KI-Aufträge bleiben in unseren Ligen.
- Verletzte nimmt der Vermittler nicht (Meta-Gaming); wird ein Spieler bis zum Fenster verletzt, fällt der Auftrag weg. Höchstens 3 Aufträge je Team gleichzeitig. Im offenen Fenster (Menschen) verkauft der Vermittler sofort (Chris 22.12.).
- **KI** (`kiVermittlerAbschluss`, Hook `fuehreKiVermittlerAus` im Spieltagsabschluss): ein KI-Team über dem Wunschkader (`playerOpt`) beauftragt für seine Überzähligen (dieselbe Auswahl wie die Transferliste, Grund „überzählig“) den Vermittler; im Fenster läuft dieselbe Suche (KI an KI). Menschen-Teams fasst die KI nicht an.
- **Mehrspieler:** Route `app/api/transfermarkt/sell-vermittler` (Aktionen `lesen`, `buchen`) schreibt nur über `authorizeServerRoomWrite`, je Team getrennt.

**Preisprüfung (22.12.):** Die Klubs rechnen Bedarf und Geld mit dem Vermittlerpreis (untere Kante der Spanne), nicht mit dem vollen Richtpreis der Ablöse. Vorher fiel jeder Klub heraus, der die volle Ablöse nicht zahlen konnte; am Live-Abbild (CF new, Spieltag 4) stieg der Anteil der starken Spieler mit Käufer dadurch von 11 auf 45 %, der mittleren von 36 auf 97 %.

## Oberfläche
`VermittlerKasten.tsx`, eingehängt über `VerkaufsWege.tsx` in Verkaufsseite und Verkaufsfenster. Zeigt Spanne in C, Abstand zum Kaufpreis, Prozent und „Keine Garantie“; im offenen Fenster „Jetzt verkaufen lassen“ mit Rückfrage. Mit Zusage (Stempel `vermittlerAngebot`): „Vermittler beauftragen“ ohne Rückfrage, das Angebot steht mit „Annehmen“ und „Ablehnen“ im selben Kasten und im Postfach.

## Am Live-Abbild geprüft (19.12., Spieltag 9, Fenster nachgestellt)
Drei Spieler von Death Peaches (Restvertrag 1): Käufer fanden sich bei Cold Steel und Project Suicide, Preise 15,3 / 11,2 / 13,5 C (oberes Ende der Spanne), Kasse der Käufer sank genau um den Preis, die Spieler stehen im Kader der Käufer. Mit leerer Kasse aller KI-Teams: kein Käufer, alle drei bleiben, drei Meldungen im Verlauf. Die Käufersuche für drei Spieler dauert etwa 0,6 s; die sofortige Suche beim Beauftragen am Abbild: ein Angebot (Cold Steel, 16,5 C) in 0,6 s, Spieler blieb bei Death Peaches. Keine Messung der KI-Wirkung über Saisons (Messläufe nur nach Chris' Ja).

## Offen
- Der Käufer bekommt einen neuen Vertrag nach Marktregeln (kein Vertragsübernahme-Modell), der Verkäufer löst den Vertragsrest wie bei jedem Verkauf aus.
- Im Saisonwechsel-Fenster (PR #2562) muss der Vermittler dieselbe Fensterabfrage nutzen, sobald es auf main ist.

## Verkaufsfenster zeigt nur zwei Wege (Chris, 22.12.)

„ehrlich gesagt verstehe ich den ganzen rechenweg nicht [...] spieler haben doch nen marktwert und nen kaufpreis“ und „preis ist bullshit weil der schnelle verkauf wäre über den vermittler und der schätzt was anderes“.

- Fenster und Verkaufsseite zeigen Marktwert, Kaufpreis und genau zwei Wege: Spielervermittler und „Selbst verkaufen“ (mit „Verkaufswert heute“ und dem Knopf zur Transferliste). Eine Stelle: `VerkaufsWege.tsx`.
- Mit Spielervermittler gibt es keinen Sofortverkauf ohne Käufer mehr. Im offenen Fenster führt `/api/transfermarkt/sell-vermittler` den Auftrag sofort aus.
- Die KI nutzt in alten Spielständen den bisherigen Verkaufsweg weiter.

## Verkaufswege (Stempel `verkaufsWege`, 22.12., nur neue Spiele, Rückweg `OLY_VERKAUFS_WEGE=alt`)

**Chris, 22.12.:** „wenn ich jemanden wirklich loswerden will, ist es schön, wenn ich den Spielervermittler nehmen kann, weil der dann günstiger anbietet und ein paar Prozent selber noch nimmt, aber dann bin ich den wenigstens los. Und wenn ich noch unschlüssig bin … dann kann man es ja einfach probieren über die Transferliste. Es muss aber auch irgendwie einen Effekt haben mit der Transferliste.“ Dazu: nur 50 % vom Wert nach Gebühr will er nicht; der Betrag beim Beauftragen ist nur eine Schätzung; verhandeln muss möglich sein.

Gilt nur zusammen mit `normalPreis`, für Mensch und KI gleich.

**Letztes Vertragsjahr:** Der Verkaufswert fällt durch den auslaufenden Vertrag bis einschließlich Winterfenster nicht unter 65 % vom Marktwert (vorher 50 %). Nach Vermittler (94 %) und Gebühr bleiben so rund 56 %. Kaufpreis, Angebote und Verkauf lesen dieselbe Zahl, für Mensch, KI und Ausland, deshalb bringt Kaufen und Weiterverkaufen dadurch nichts. 
**Überzählige:** Wer selbst anbietet (Verkaufsfenster, Liste, Vermittler), bekommt keinen Abschlag, nur weil der Spieler im Kader überzählig ist (`angebotenOhneDruck`, `lib/market/abloese-modell.ts`). Ausnahme: echte Geldnot des Klubs (Kassenlage „geldnot“, wie bei den Raten). Das letzte Vertragsjahr drückt weiter, siehe oben.

| | Spielervermittler | Transferliste | Direkte Anfrage ohne Liste |
|---|---|---|---|
| Betrag | Schätzung 94 % vom Verkaufswert, Angebot 89 bis 99 % | 90 bis 100 %, gefragte Stars bis 110 % | wie bisher, meist über dem Marktwert |
| Gebühr | 8 % nur bei Erfolg (netto rund 86 %) | keine | keine |
| Chance | höher, das meiste beim ersten Fragen | etwa die Hälfte bis zwei Drittel davon, über die Spieltage verteilt | wie bisher |

- **Chance** (`lib/market/verkaufs-chance.ts`, gezählt in `verkaufsChancen`): aus den Klubs unserer Ligen und im Ausland mit Bedarf und Geld; Breitenkäufe zählen wenig, Alter über 30 und teures Gehalt drücken. Höchstens 95 %.
- **Gezeigt = gebucht:** je Spieler, Weg und Abschnitt (vor bzw. nach der Saisonmitte) ein fester Wurf; neu beauftragen oder neu laden würfelt nicht neu. Saat je Spiel im Stempel.
- **Vermittler-Angebote** bei Klubs unserer Ligen lassen sich nachverhandeln (Gegenforderung), manchmal mit 2 Raten. Auslandsklubs: nur annehmen oder ablehnen.
- **Liste:** mit der Regel die ganze Saison (vorher nur bis zur Mitte). Wessen Wurf nicht trifft, steht wie jeder andere am Markt; unaufgeforderte Angebote werden nicht weniger.
- **Gebühr** (`vermittlerGebuehr` im Transferverlauf) ist schon von `netCashImpact` abgezogen und verlässt die Welt.

