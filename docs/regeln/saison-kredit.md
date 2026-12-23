# Ein Kredit bis Saisonende (Stempel `saisonKredit`, 22.12.)

## Chris' Vorgabe (22.12.)

> „alle dürfen ohne rücklage verlängern und kredite sind immer eine option!“

> „eine negative kasse darf nicht ignoriert werden, das Team muss zahlungsfähig bleiben und sollte schauen wie es das am besten bis zum saisonende gewährleisten
> kann -> ich will nicht dass jeden spieltag geschaut wird oh wieder -0,3 ich nehme einen neuen kredit
> Kredite immer nur in 1m schritten! sondern ich will team schuat forecast sagt -15 dann würde ich mich auch lieber über die -15 abdecken statt jeden ST nen neuen
> kredit zu nehmen“

> 22.12.: „KI baut nicht mehr auf Kredit und nimmt höchstens einen Kredit je Saison -> bitte nicht hart limitieren damit bei fehlkalkulation zum ende der
> saison noch ein weiter kredit aufgenommen werden kann -> also max 1 während der saison und einer zum übergangsfenster der saisons beim
> verkaufen/kaufen von spielern“

## Regel

- **Prognose:** die der Finanzseite (`buildFinanzSeiteModell`), keine zweite Rechnung. Gelesen wird der tiefste Stand ab heute bis nach der Saisonabrechnung
  (`lib/finance/saison-kredit-tief.ts`). Offene Ablöse-Raten der Saison stehen unter der Regel in der Vorschau (`offeneRatenBisSaisonende`); offene
  Einsatz-Boni kommen mit #2975 über dieselbe Vorschau dazu.
- **KI:** zeigt die Prognose ins Minus, nimmt das Team einen Bankkredit (unter dem Stempel `geldverleiher` das günstigste Angebot aus Bank und Klubs, `geldverleiher.md`) über den Fehlbetrag plus Luft (10 %, mindestens 1 C), aufgerundet auf ganze C
  (15 → 17). Die Raten des neuen Kredits sind eingerechnet. Gerechnet wird **nach dem Kauffenster** (nach dem Auffüllen auf den Mindestkader) und nach jedem
  gebuchten Spieltag.
- **Höchstens zwei je Saison (nur KI):** ein Saison-Kredit während der Saison und ein Kredit im Übergangsfenster.
  - *Während der Saison:* der Saison-Kredit. Stünde die Kasse jetzt oder nach dem nächsten Spieltag im Minus (oder ist kein Spieltag mehr offen), wird er
    **aufgestockt** (`stockeSaisonKreditAuf`), auch beim Auffüllen auf den Mindestkader. Einen Kauf- oder Liquiditätskredit gibt es daneben nicht.
  - *Übergangsfenster* (Stationen nach den Verträgen bzw. neue Saison ohne gewerteten Spieltag, `saison-kredit-fenster.ts`): EIN Kredit für Käufe oder
    die Fehlkalkulation vom Saisonende (`uebergangsFensterSaison`). Der Ausgleich am Fensterende stockt ihn auf, statt einen weiteren zu nehmen.
- **Obergrenze:** die Jahresraten ALLER Kredite höchstens 40 % der festen Planeinnahmen (`SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE`), für den ersten
  Saison-Kredit wie für jede Aufstockung: erst längere Laufzeit, dann weniger Betrag. Darüber bleibt die Kasse bis zum nächsten Fenster im Minus
  (Kaufsperre, Verkaufsdruck), am Fensterende greift der bisherige Ausgleich. Das Auffüllen auf den Mindestkader ist ausgenommen. Menschliche Teams,
  auch delegierte, behalten ihre Kreditwege unverändert.
- **Kein Bau mit Kreditgeld** (`lib/ai/ki-kredit-sperre.ts`, gilt für jeden Bauweg der KI): mit offenem Saison-Kredit baut ein KI-Team gar nicht. Ohne
  offenen Kredit höchstens so viel, wie die Vorschau bis Saisonende übrig lässt, abzüglich frisch geliehenem Geld.
- **Teure Verträge nur ohne weiteren Kredit** (ab Saison 2, nur KI): ein Kauf, dessen Ablöse plus Rest-Gehalt die Vorschau ins Minus drücken würde, findet
  nicht statt. **Ausgenommen:** Vertragslose und Käufe unter dem Pflichtkader. Keine Prozentgrenze beim Gehalt.
- **Laufzeit:** die kürzeste aus 4, 6, 8, 10 Saisons, deren Jahresrate höchstens 10 % der Planeinnahmen belegt, sonst 10.
- **Grenzen:** Kreditrahmen, 20 % Schuldendienst, Sparauflage und ein geplatzter Kredit sperren diesen Kredit nicht. Über dem Rahmen oder nach einem Ausfall
  kostet er 3 Prozentpunkte mehr. Das Geld eines Saison-Kredits zählt nicht zum Transfergeld.
- **Ganze C:** unter der Regel wird jeder neue Kredit auf ganze C gerundet (auch von Hand, Team-Kredite, Kreditanfragen, Auffüll-Kredit). Die Oberfläche nennt
  die Einheit „C“ (1 C = 1 Mio.).
- **TV-Schlusskorrektur:** die Vorschau führt die offene Korrektur (Stand heute) am letzten Spieltag mit, damit eine Delle dort nicht übersehen wird.
- **Mensch:** nie automatisch. Er sieht die Lage auf der Finanzseite, den Vorschlag im Reiter Kredite und eine Postfach-Meldung.
- **Ausland:** ein Kredit je gedeckter Saison in ganzen C, bei Kasse im Minus aufgestockt, mit derselben Obergrenze (`lib/schatten/schatten-kader-sicherung.ts`). Die Cash Creators können dort Geldgeber sein (`geldverleiher.md`). Mit offenem Kredit
  baut ein Auslandsklub nicht; was die kommende Saison über den Einnahmen kostet, bleibt liegen (`auslands-ausbau.ts`).

## Stempel und Rückweg

Nur neue Spiele (`stempleSaisonKreditNeuesSpiel`, `ursprung: "neu"`). `OLY_SAISON_KREDIT=alt` ab dem nächsten gewerteten Spieltag, `alt-sofort` sofort.

## Offen

- Der Ausgleich am Ende des Kauffensters (`applyInsolvencyBackstop`) gilt unverändert auch für Menschen.
- Ein Verkauf eines entbehrlichen Spielers vor dem Kredit ist nicht gebaut.
