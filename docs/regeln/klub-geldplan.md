# Schulden: Deckel, höchstens zwei Kredite, verkaufen statt nachleihen (Stempel `schuldenVerkauf`, 29.12.)

## Chris' Wortlaut (29.12.)

- „Wieso bekommt tg noch Kredite? 104% der Einnahmen? […] Die hätten auf jeden Fall verkaufen müssen.“
- „Die Schuld dürfen maximal 100 % […] sein […]. Und dann darf man nicht mehr aufnehmen.“
- „Wir hatten doch gesagt, maximal 2-mal Kredit pro Season nehmen. Und wenn die Minus sind, dann müssen die den Dispo zahlen und können das erst am Ende wieder ausgleichen.“
- „Maximal sind 5 Seasons […] so einen kleinen Kredit, den zahlst du mir in einer Season zurück.“

## Was vorher passierte

Der Rahmen nach Kasse und Kaderwert (15 % + 30 %) galt nicht für Saison-Kredite, die 40-%-Grenze nur für die Jahresrate beim Neuaufnehmen, der Auffüll-Kredit hatte gar keine Grenze. Laufzeiten gingen bis 10 Saisons. Klubs mit 12 Spielern konnten niemanden abgeben und billiger ersetzen.

## Regeln (nur gestempelte Battle-Spielstände)

| Was | Regel |
|---|---|
| Schuldentopf | alle offenen Kredite ≤ 100 % der festen Jahreseinnahmen, Mensch und KI |
| Rahmen nach Vermögen | gilt jetzt auch für Saison-Kredite |
| Raten | ≤ 40 % der festen Einnahmen, geplatzte Kredite zählen voll |
| Anzahl (KI) | höchstens 2 neue Kredite je Saison; keine Aufstockung |
| Höhe (KI) | Bedarf laut Vorschau bis Saisonende + 10 % |
| Laufzeit | höchstens 5 Saisons; KI: bis 5 C eine, bis 15 C zwei, bis 30 C drei |
| Geplatzter Kredit (KI) | kein neuer Kredit |
| Dauerlast (KI) | (Gehälter + Raten) / feste Einnahmen: über 120 % sofort, über 100 % ab der dritten Saison in Folge: verkaufen, kein Kredit, kein Gehaltsplus |
| Gesperrt und im Minus | Dispo (Stempel `zinsen`), kein ungefragter Notkredit |
| Mindestkader | wird immer voll: ohne Kredit nur bis zum Pflichtkader, geliehen wird nur der Kaufpreis der billigsten Vereinslosen |
| Verkauf | im Fenster über den Spielervermittler (echter Käufer), zuerst teuer, mit Marktwertgewinn, wenig eingesetzt, nicht zur Klublinie passend; nie unter 9, danach Auffüllen |
| Auslöser Verkauf | Deckel, Verzug, Dauerlast; im Minus zum Saisonwechsel, in der Saison ab −20 C bzw. 25 % der Einnahmen; Auf-/Absteiger mit Schulden und Gehältern über den Einnahmen |

Menschen-Teams: nur Schuldentopf, Rahmen und 5 Saisons. Nichts wird für sie verkauft. Laufende Kredite bleiben, wie sie sind.

Code: `lib/ai/schulden-lage.ts` (`darfNochLeihen`, `kreditSperrGrund`, `istInSchuldenNot`, `laufzeitDeckel`), `lib/ai/ki-schulden-verkauf.ts`. Zahlen: `SCHULDEN_VERKAUF`.

## Stempel und Rückweg

`seasonState.schuldenVerkauf`. Neues Spiel: sofort. Laufender Stand: ab dem nächsten gewerteten Spieltag (Lade-Migration). Ohne Stempel gilt „alt“. Rückweg `OLY_SCHULDEN_VERKAUF=alt`.

## Offen

- Kein Saisonlauf gemessen: ob die verschuldeten Klubs über mehrere Saisons herauskommen, ist nicht belegt.
- Verlängerungen während der Saison kennen Auf- und Abstieg noch nicht.
- „Erst verlängern, dann verkaufen“, Verkauf unter dem Vermittler-Mindestpreis, Abstiegsklausel und Grenzen für Geldgeber sind eigene Aufträge.
