# Differenzbesteuerung in LEC: Konzept mit zwei Töpfen (Stand 08.12.2026)

Die Entscheidung und Antwort des Finanzamts stehen in `WECHSEL_REGELBESTEUERUNG_CHECKLISTE.md`, Abschnitt 00. Gebaut wird erst, wenn Chris das Konzept freigibt. **Keine Steuerberatung.** Wo „[offen]" steht, entscheidet der Steuerberater oder das Finanzamt.

## Ziel

Ab 01.01.2027 werden Einzelkarten aus Privatkäufen nach § 25a UStG mit der Gesamtdifferenz versteuert: 19/119 auf (Verkäufe − Einkäufe) im Jahr. Ware mit Vorsteuer (Displays) wird normal mit 19 % versteuert. Erwartete Ersparnis gegenüber „19 % auf alles": rund 770 € im Jahr (bei etwa 50 % Belegquote, `BUSINESS_HEBEL_05_12.md`, Hebel 3). LEC führt beide Töpfe sauber und liefert die Zahlen für die Voranmeldung. Diese wird in Mein ELSTER abgegeben, weil Lexware Office § 25a nicht kann.

## 1. Töpfe je Bestandsstück

Neues Modell **Bestandslos** (`StockLot`):

| Feld | Inhalt |
|---|---|
| `articleId` | Artikel |
| `topf` | `"19"` oder `"25a"` |
| `menge`, `rest` | Zugang und noch vorhandene Stück |
| `ekBrutto` | Einkaufspreis je Stück, brutto (bei 19 % netto plus Vorsteuer getrennt) |
| `herkunft` | `display`, `nachkauf`, `nachkauf_ust`, `stichtag` |
| `purchaseId` | Verweis auf den Einkauf, falls vorhanden |
| `am` | Datum des Zugangs |

Zuordnung beim Zugang:
- **Anfangsbestand eines Display-Artikels** (Bestand steigt ohne gebuchten Einkauf, Display-Beleg in `TaxVoucher` vorhanden): Topf 19.
- **Nachkauf** (`Purchase`, Cardmarket-Import oder von Hand): Topf 25a.
- **Nachkauf mit ausgewiesener USt** (Chris setzt am Einkauf den Haken „Rechnung mit USt"): Topf 19, Vorsteuer wird gezogen.
- Im Zweifel bekommt ein Zugang ohne Herkunft Topf 19. Damit wird höchstens zu viel gezahlt, nie zu wenig.

## 2. Stichtag 31.12.2026 (muss vor dem Jahreswechsel stehen)

Einmal am 31.12. abends wird ein Schnappschuss des Bestands als Lose angelegt, Herkunft `stichtag`. Regel nach Chris (rund 90 % des Lagers stammt aus Privatkäufen):
- Artikel mit **0 Verkäufen und ohne gebuchten Nachkauf** kommen in Topf 19 (Display-Herkunft).
- **Alle übrigen** kommen in Topf 25a. Als EK gilt der letzte bekannte Einkaufspreis (`currentEk`).
- Vor dem Schnappschuss zeigt LEC die Liste der Topf-19-Artikel. Chris kann einzelne Artikel umstellen.
- Der Schnappschuss wird nicht überschrieben. Korrekturen laufen als eigene Buchung mit Datum.

[offen] Ist diese Schätzung für den Altbestand ausreichend belegt? Die Stichtagsliste wird als Nachweis aufbewahrt.

## 3. Verkauf: Reihenfolge und Steuerart je Bestellung

- **Abgang:** Zuerst Topf 19, innerhalb eines Topfes das älteste Los zuerst.
- **Steuerart je Bestellung (Billbee kennt nur eine je Bestellung):**
  - Enthält die Bestellung ein Stück aus Topf 19, wird die **ganze Bestellung mit 19 %** versteuert.
  - Sonst gilt § 25a.
  - Ausfuhr (Schweiz, USA, Israel und andere Drittländer) ist steuerfrei, wie bisher.
- **§-25a-Stück in einer 19-%-Bestellung:** Sein EK zählt nicht in die §-25a-Einkaufssumme, sondern wird behandelt wie ein 19-%-Verkauf ohne Vorsteuer. Das ist für den Fiskus günstig. [offen] ob das bei der Gesamtdifferenz so zulässig ist.
- Jede Bestellposition speichert ihren Topf und ihren EK. Der Steuer-Reiter rechnet nur aus diesen gespeicherten Werten und nie neu aus dem heutigen Bestand.

## 4. Umschaltliste für Billbee

- Täglich im Morgenbericht und auf der Steuerseite: „**Diese Artikel jetzt auf § 25a umschalten**". Gemeint sind Artikel, deren Topf-19-Rest gerade auf 0 gefallen ist. Umgekehrt: „**auf 19 % zurückstellen**", wenn ein Topf-19-Zugang dazukommt.
- Chris schaltet das in Billbee um (Steuerart des Artikels). Später kann das über die eBay-API laufen, falls Billbee das zulässt (Rückfrage 1.6 in `PLAN_2027_STEUER_UND_EBAY_API_05_12.md`).
- **Prüflauf:** LEC vergleicht die Steuerart jeder eingegangenen Bestellung (Billbee `VatMode`) mit dem erwarteten Topf und meldet Abweichungen. Erlaubt ist nur die Abweichung, bei der zu viel versteuert wurde.

## 5. Steuer-Reiter: echte Rechnung statt Schattenrechnung

Je Quartal, für die Voranmeldung:
- **Topf 19:** Umsatz brutto, darin 19/119 Umsatzsteuer. Vorsteuer aus Display-Belegen und Nachkäufen mit USt.
- **Topf 25a:** Summe der Verkaufspreise minus Summe der EK, darauf 19/119. Ein negativer Quartalswert wird mit dem nächsten Quartal verrechnet. Ein negativer Rest am Jahresende verfällt.
- **Übrige Vorsteuer** (eBay, Billbee, Lexware, Verpackung) wie bisher.
- **Ausgabe:** Die Werte in der Form, wie sie in Mein ELSTER eingetragen werden. Welche Kennzahl die Bemessungsgrundlage der Marge bekommt, prüfen wir an der Anleitung zur Voranmeldung 2027 [offen].
- `lib/tax/differenz.ts` (Schätzung über die Belegquote) wird durch die echte Rechnung aus Losen ersetzt. Die alte Spalte „Vergleich" fällt weg. Die Texte „Entscheidung 05.12." und „Antwort des Finanzamts steht aus" verschwinden.

## 6. Kalkulation, Preise und Urteil je Topf

- **Topf 19:** Steuer = 19/119 vom Verkaufspreis, wie bisher.
- **Topf 25a:** Steuer = 19/119 × (Verkaufspreis − EK). Damit bleibt bei Einzelkarten aus Privatkäufen mehr Marge.
- Mindestpreis, Ladenhüter-Urteil und Bestellbewertung (`lib/orders/rating.ts`) rechnen mit dem Topf des nächsten Abgangs. Preise bleiben in 1-€-Schritten (x,99).

## 7. Rechnungen, EÜR, Lexware

- **Privatkäufer** brauchen keine Rechnung. Wird doch eine ausgestellt, enthält sie für § 25a **keine ausgewiesene Umsatzsteuer** und trägt den Hinweis „Gebrauchtgegenstände/Sonderregelung". Billbee-Vorlage prüfen [offen].
- **Lexware Office** kann § 25a nicht. EÜR-Buchung: Die Einnahmen kommen brutto aus Billbee, die Zahllast aus LEC. Wie Lexware die USt-Aufteilung bekommt, ist mit dem Steuerberater oder per Probebuchung zu klären [offen].
- **Belege:** Jeder Nachkauf braucht einen Beleg (Cardmarket-Kaufbestätigung oder Eigenbeleg). LEC zeigt Nachkäufe ohne Beleg-Häkchen in einer Liste.

## 8. Reihenfolge des Baus

| Stufe | Inhalt | bis |
|---|---|---|
| 1 | Modell `StockLot`, Haken „Rechnung mit USt" am Einkauf, Stichtagsliste mit Vorschau und Schnappschuss | **vor 31.12.2026** |
| 2 | Abgang Topf 19 zuerst, Topf je Bestellposition, Umschaltliste und Prüflauf gegen Billbee | **vor 01.01.2027** |
| 3 | Steuer-Reiter mit echten Töpfen, ELSTER-Werte je Quartal, alte Schattenrechnung raus | vor der 1. Voranmeldung (10.04.2027) |
| 4 | Kalkulation, Preise und Urteil je Topf | Q1 2027 |

## Fragen an den Steuerberater oder das Finanzamt

1. Darf ein einzelnes §-25a-Stück bei der Gesamtdifferenz in einer gemischten Bestellung mit 19 % verkauft werden (EK fällt aus der Summe)?
2. Reicht die Stichtagsregel für den Altbestand (0 Verkäufe gleich Display, Rest privat) als Nachweis?
3. In welche Kennzahlen der Voranmeldung gehört die Gesamtdifferenz?
4. Gehört der Versandanteil des Käufers zum Verkaufspreis nach § 25a?
5. Wie werden Ausfuhren von §-25a-Ware in der Gesamtdifferenz behandelt (EK in der Summe oder nicht)?
