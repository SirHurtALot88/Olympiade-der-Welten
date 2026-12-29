# Der Geldplan je Klub (Stempel `klubGeldplan`, 29.12.)

## Chris' Wortlaut (29.12.)

- „Anstatt 7 Regeln hast du einen Geldplan, wo die alle reinfließen. So muss das halt sein, weil sonst kann das ja keiner abschätzen.“
- „Wieso bekommt tg noch Kredite? 104% der Einnahmen? […] Die hätten auf jeden Fall verkaufen müssen.“
- „Die Schuld dürfen maximal 100 % […] sein […]. Und dann darf man nicht mehr aufnehmen.“
- „Wir hatten doch gesagt, maximal 2-mal Kredit pro Season nehmen. Und wenn die Minus sind, dann müssen die den Dispo zahlen und können das erst am Ende wieder ausgleichen.“
- „Maximal sind 5 Seasons […] so einen kleinen Kredit, den zahlst du mir in einer Season zurück.“
- „… weil 20% ist ja unser Standardsatz. Dann machen wir unseren Standardsatz zu 10 und in Einzelfällen geht es dann hoch, auch auf 13 und in den besten Fällen können wir auch mal 7 oder 8 machen.“
- „Untenrum müsste es eigentlich deutlich besser laufen, wenn wir die Kredite entschärfen und so und die Teams schlauer ersetzen. […] die Schere darf meiner Meinung nach nicht so krass auseinanderlaufen.“

## Die Verteilung (`lib/finance/klub-geldplan.ts`, `klubGeldplan(stand, klub)`)

Kasse plus feste Einnahmen (am Saisonende die der nächsten Saison, in der Liga, in der man dann spielt) werden in dieser Reihenfolge verteilt:

1. Gehälter und Raten
2. Mindestkader (12)
3. erwartete Apron-Abgabe
4. Rücklage (höchstens 20 % der Einnahmen; bei Aufsteigern und in Abstiegsgefahr das 1,5-Fache)
5. Schulden schneller tilgen (vorsichtige Manager zuerst, mutige später; im Plan reserviert)
6. Verjüngen (Bedarf kommt aus dem Ersetzen-Teil, heute 0)
7. Wunschspieler (PR 2)
8. Verleihen (nur ohne eigene Schulden)

Heraus kommt: `kaufGeld`, Gehalts-Obergrenze, ob und wie viel geliehen werden darf, ob verkauft werden muss.

Wer den Plan fragt: KI-Kauf (`geldplanSperrtKauf`, ab Pflichtkader), Transfertopf im Klub-Plan, Verlängern (Jahresraten gehen vom Gehaltsraum ab). Gebäude fragen ihn noch nicht.

## Schulden und Zinsen (nur gestempelte Spiele)

| Was | Regel |
|---|---|
| Schuldentopf | alle offenen Kredite ≤ 100 % der festen Jahreseinnahmen, Mensch und KI, dazu der Rahmen nach Vermögen |
| Raten | ≤ 40 % der festen Einnahmen |
| Anzahl | höchstens 2 neue Kredite je Saison, Mensch und KI; danach Dispo |
| Laufzeit | höchstens 5 Saisons; KI: bis 5 C eine, bis 15 C zwei, bis 30 C drei |
| Dauerlast (KI) | (Gehälter + Raten) / Einnahmen über 120 % sofort, über 100 % ab der dritten Saison: kein neuer Kredit |
| Verkaufszwang (KI) | nur wenn Kasse plus Einnahmen Gehälter und Raten nicht decken oder die Schuldengrenze gerissen ist |
| Verleihen (KI) | mit eigenen Schulden nichts (außer Geldverleiher), die Reserve bleibt; Wunschspieler geht vor, je Schuldner ein Rahmen (siehe unten). Cash Creators bieten ihren ganzen Rahmen an, andere nur einen Anteil |
| Gehaltsgrenze beim Kauf (KI) | Grenze wie beim Verlängern: feste Einnahmen plus halbe Kasse über dem Sockel, minus Jahresraten. Darunter kauft der Klub wie bisher (Ablöse höchstens das Kaufgeld, Vertragslose ohne), solange er darunter bleibt (bei Ankunft zum Saisonwechsel zählen auslaufende Verträge nicht). Darüber nur Tausch: höchstens so viel Gehalt, wie er in der Saison vorher abgegeben hat; ebenso, wer verkaufen muss. Bis zum Pflichtkader immer frei, unter dem Kader-Minimum des Klubs auch ein billiger Spieler |
| Zinsen | Leitzins Start 10 % (8 bis 12), Bank 7 bis 13 %, Dispo höchstens 20 %; laufende Kredite behalten ihren Satz |

Menschen: Schuldentopf, Rahmen, 2 Kredite, 5 Saisons. Nichts wird für sie verkauft.

## Stempel und Rückweg

`seasonState.klubGeldplan`, **nur neue Spiele**. Rückweg `OLY_GELD_PLAN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

Nachträglich für laufende Spiele möglich wäre: Zinsen für neue Kredite, 2-Kredite-Grenze, Schuldentopf. Ein Verkaufszwang mitten im Spiel würde Kader verändern und ist deshalb nicht eingeschaltet.

## Offen

- Kein Saisonlauf gemessen: ob die Schere kleiner wird, ist nicht belegt.
- Wunschspieler; Verjüngen baut der Ersetzen-Teil.

**Verleihen** (KI-Geber außer Geldverleiher): erst der eigene Wunschspieler aus der Kasse, dann verleihen, und je Schuldner höchstens der Rahmen des Geldverleihers (`computeLenderOfferAmount`).
