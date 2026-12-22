# Ein Kredit bis Saisonende (Stempel `saisonKredit`, 22.12.)

## Chris' Vorgabe (22.12.)

> „alle dürfen ohne rücklage verlängern und kredite sind immer eine option!“

> „eine negative kasse darf nicht ignoriert werden, das Team muss zahlungsfähig bleiben und sollte schauen wie es das am besten bis zum saisonende gewährleisten
> kann -> ich will nicht dass jeden spieltag geschaut wird oh wieder -0,3 ich nehme einen neuen kredit
> Kredite immer nur in 1m schritten! sondern ich will team schuat forecast sagt -15 dann würde ich mich auch lieber über die -15 abdecken statt jeden ST nen neuen
> kredit zu nehmen“

## Regel

- **Prognose:** die der Finanzseite (`buildFinanzSeiteModell`), keine zweite Rechnung. Gelesen wird der tiefste Stand ab heute bis nach der Saisonabrechnung
  (`lib/finance/saison-kredit-tief.ts`). Offene Ablöse-Raten der Saison stehen unter der Regel in der Vorschau (`offeneRatenBisSaisonende`); offene
  Einsatz-Boni kommen mit #2975 über dieselbe Vorschau dazu.
- **KI:** zeigt die Prognose ins Minus, nimmt das Team einen Bankkredit über den Fehlbetrag plus Luft (10 %, mindestens 1 C), aufgerundet auf ganze C
  (15 → 17). Die Raten des neuen Kredits sind eingerechnet. Geprüft am Ende des Transferfensters und nach jedem gebuchten Spieltag.
- **Zweiter Kredit** nur, wenn die Prognose später um mehr als 2 C danebenliegt, die Kasse jetzt oder nach dem nächsten Spieltag im Minus stünde oder kein
  Spieltag mehr offen ist.
- **Laufzeit:** die kürzeste aus 4, 6, 8, 10 Saisons, deren Jahresrate höchstens 10 % der Planeinnahmen belegt, sonst 10.
- **Grenzen:** Kreditrahmen, 20 % Schuldendienst, Sparauflage und ein geplatzter Kredit sperren diesen Kredit nicht. Über dem Rahmen oder nach einem Ausfall
  kostet er 3 Prozentpunkte mehr. Für Käufe mit Ablöse und für Gebäude bleiben alle Grenzen, und das Geld eines Saison-Kredits zählt nicht zum Transfergeld.
- **Ganze C:** unter der Regel wird jeder neue Kredit auf ganze C gerundet (auch von Hand, Team-Kredite, Kreditanfragen, Auffüll-Kredit). Die Oberfläche nennt
  die Einheit „C“ (1 C = 1 Mio.).
- **Mensch:** nie automatisch. Er sieht die Lage auf der Finanzseite, den Vorschlag im Reiter Kredite und eine Postfach-Meldung.
- **Ausland:** ein Kredit je Saison in ganzen C, ein zweiter nur bei deutlicher Abweichung (`lib/schatten/schatten-kader-sicherung.ts`).

## Stempel und Rückweg

Nur neue Spiele (`stempleSaisonKreditNeuesSpiel`, `ursprung: "neu"`). `OLY_SAISON_KREDIT=alt` ab dem nächsten gewerteten Spieltag, `alt-sofort` sofort.

## Offen

- Kommt das TV-Geld je Spieltag mit Schlusskorrektur (#2962) auf `main`, sollte die Vorschau die Korrektur am letzten Spieltag mitführen, sonst kann sie dort
  eine kleine Delle übersehen.
- Der Ausgleich am Ende des Kauffensters (`applyInsolvencyBackstop`) gilt unverändert auch für Menschen.
- Ein Verkauf eines entbehrlichen Spielers vor dem Kredit ist nicht gebaut.
