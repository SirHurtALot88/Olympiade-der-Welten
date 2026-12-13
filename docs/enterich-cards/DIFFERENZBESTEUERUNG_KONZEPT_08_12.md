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

Einmal am 31.12. abends wird ein Schnappschuss des Bestands als Lose angelegt, Herkunft `stichtag`. Regel nach Chris (rund 90 % des Lagers stammt aus Privatkäufen), **neu gefasst am 12.12.2026**:

> „Es ist ALLES § 25a außer die, die noch NIE verkauft wurden von damals, und die, die NEU eingestellt werden, gültig ab heute … wenn wir nächste Woche was einstellen, was sich erst 2027 verkauft, ist das noch aus nem Display. Und alle Bestandskarten, die wir einkaufen, sind privat, außer ich sage was anderes.“

- Vorgemerkt „von privat gekauft“ (Schalter im Drawer, Abschnitt 2a) → Topf 25a.
- **Ab 12.12.2026 neu eingestellt** (Anlage in LEC) → Topf 19 (Display-Ware), auch wenn bis zum Stichtag schon etwas davon verkauft ist.
- Artikel mit **0 Verkäufen** → Topf 19 (Display-Herkunft).
- **Alle übrigen** → Topf 25a, unabhängig von der Edition. Die frühere Ausnahme „ältere Edition / Set unbekannt → 19“ (08.12.) gilt nicht mehr. Als EK gilt der letzte bekannte Einkaufspreis (`currentEk`).
- Einkäufe von Bestandskarten (Nachkauf) sind privat → § 25a, außer Chris gibt 19 % an.
- Vor dem Schnappschuss zeigt LEC die Liste der Topf-19-Artikel. Chris kann einzelne Artikel umstellen.
- Der Schnappschuss wird nicht überschrieben. Korrekturen laufen als eigene Buchung mit Datum.

[offen] Ist diese Schätzung für den Altbestand ausreichend belegt? Die Stichtagsliste wird als Nachweis aufbewahrt.

### 2a. Sonderfall: neue Artikel, aber privat gekauft (Chris 09.12.2026)

Chris hat Karten von privat gekauft, die in LEC **neue Artikel** werden (Anlage im Lauf der Woche ab 09.12.). Sie gehören in den Topf **§ 25a**, obwohl sie neu eingestellt werden:

- 3 × „Dreireich-Riss Darkness“ (GLVI, englisch „Trirealm Rift Darkness“)
- 3 × „Dreireich-Riss Savage Storms“ (GLVI, englisch „Trirealm Rift Savage Storms“)
- 3 × „Dreireich-Riss Hollows“ (GLVI, englisch „Trirealm Rift Hollows“)
- „Tiefäugiger weißer Drache, der blaue Abgrund“ (MAMS, englisch „Deep-Eyes White Dragon, the Blue Abyss“)

(Namen am 13.12.2026 nach Cardmarket berichtigt; diktiert waren sie als „Reichris …“. Chris bestätigt: Dreireich Darkness, Hollows, Storms.)

**Falle:** Am Stichtag haben diese Artikel 0 Verkäufe und kämen nach der Regel „0 Verkäufe = Display-Ware“ in Topf 19, und Stichtag-Lose sind bisher nicht umstellbar. Vor dem Stichtag muss es deshalb eine Vormerkung „privat gekauft“ je Artikel geben (oder ein umstellbares Stichtag-Los), die den Stichtag auf § 25a setzt. Erinnerungen: 28.12.2026 (vorbereiten und prüfen), 01.01.2027 (nach der Umstellung kontrollieren).

## 3. Verkauf: Reihenfolge und Steuerart je Bestellung

- **Abgang:** Zuerst Topf 19, innerhalb eines Topfes das älteste Los zuerst.
- **Steuerart je Bestellung (Billbee kennt nur eine je Bestellung):**
  - Enthält die Bestellung ein Stück aus Topf 19, wird die **ganze Bestellung mit 19 %** versteuert.
  - Sonst gilt § 25a.
  - Ausfuhr (Schweiz, USA, Israel und andere Drittländer) ist steuerfrei, wie bisher.
- **§-25a-Stück in einer 19-%-Bestellung:** Sein EK zählt nicht in die §-25a-Einkaufssumme, sondern wird behandelt wie ein 19-%-Verkauf ohne Vorsteuer. Das ist für den Fiskus günstig. [offen] ob das bei der Gesamtdifferenz so zulässig ist.
- Jede Bestellposition speichert ihren Topf und ihren EK. Der Steuer-Reiter rechnet nur aus diesen gespeicherten Werten und nie neu aus dem heutigen Bestand.

## 4. Steuer in Billbee und bei eBay (Stand 08.12.2026 abends, nach B1 und Recherche)

**Befunde:**
- Billbee nimmt die Steuer einer Bestellposition **vom Billbee-Artikel**, wenn der Artikel bekannt ist; sonst vom Standard der Shopverbindung (hilfe.billbee.io/article/344, /1483; Schalter „Steuerindex immer aus Billbee Artikeldaten übernehmen“). Dass Billbee den Satz aus dem eBay-Angebot übernimmt, ist nirgends belegt.
- Den USt-Index am Artikel und „deaktiviert“ lässt die Billbee-API **nicht** ändern (B1 08.12.: änderbar nur SKU, ShortText, ShortDescription, EAN, Description, Manufacturer, Weight, WeightNet).
- Differenzbesteuerung ist in Billbee ein **Steuermodus der ganzen Bestellung** (`VatMode` 4); Rechnung dann nur brutto, ohne Steuerausweis. Gemischte Bestellungen (§ 25a und 19 %) auf einer Rechnung gehen nicht (Artikel 344).
- Billbee-Regeln haben die Aktion **„Steuermodus setzen“** und Bedingungen wie „Tags einschränken“, „Artikel enthält einen bestimmten Text“, „Artikelkategorie einschränken“ (Artikel 559, 560).
- Der Pflichthinweis („Gebrauchtgegenstände/Sonderregelung“, § 14a Abs. 6 UStG) wird in Billbee unter Einstellungen → Auftragsdokumente → Reiter „USt. Hinweise“ für den Fall Differenzbesteuerung hinterlegt.
- Die Steuer am eBay-Angebot kann LEC per Trading-API `ReviseItem` (`VATDetails.VATPercent`) setzen; Prüflauf S2 klärt das am echten Angebot.

**Chris' Entscheidungen (08.12.2026):**
- Alles, was ab 01.01.2027 neu eingestellt wird, wird mit 19 % eingestellt. Die bisherige Ware bleibt ohne Steuerausweis (§ 25a); nur Artikel mit 0 Verkäufen kommen eventuell aus Displays.
- Kein Probelauf vor dem 01.01.: vorher darf nichts umgestellt werden (Kleinunternehmer, § 14c).

**Topf-Regeln von Chris (08.12.2026, abends):**
- Artikel, die neu in LEC eingelesen werden: **immer zuerst Topf 19** (neue Artikel aus Displays).
- Neue Einkäufe landen in Topf 19.
- Erneut gekaufte Artikel über Cardmarket: **§ 25a**, außer Chris gibt beim Einkauf ausdrücklich 19 % an.
- **Entscheidung (08.12.2026, abends): kein Steuerberater.** Saubere, begründbare Logik: „19 % beim Einstellen und danach 0 % (§ 25a), weil Nachkäufe immer von privat; wenn anders, gebe ich das manuell an.“ Stichtag deshalb: 0 Verkäufe → 19; Karten aus älteren Editionen (Set vor 01.01.2024 erschienen, YGOPRODeck `tcg_date`, frühestes Datum je Set-Präfix) = Sammlung → 19; Set nicht erkennbar → 19; alle übrigen → § 25a. Ersparnis § 25a = 19/119 des Einkaufs von privat (Beispiel 5.600 € privat im Jahr → rund 900 €).
- Frühere Fassung (überholt): Altbestand aus älteren Editionen als § 25a. Begründung der Änderung: Nach UStAE 25a.1 Abs. 4 (BFH V R 73/07) setzt § 25a eine entgeltliche Lieferung an den Wiederverkäufer voraus; aus dem Privatvermögen eingelegte Gegenstände fallen nicht darunter. Karten aus der eigenen Sammlung wären dann voll mit 19 % zu versteuern. Steuerberater-Frage 8. LEC kennt das Erscheinungsdatum der Sets bisher nicht; die Liste nach Set-Alter wird erst nach der Klärung gebaut.
- Billbee ab 01.01.: Umsatzsteuerart Regelbesteuerung, Satz 1 19 %, Satz 2 bleibt 7 % (wird nicht gebraucht; Differenzbesteuerung läuft über den Steuermodus der Bestellung, nicht über einen 0-%-Satz). Globale Billbee-Einstellungen kann LEC per API nicht ändern; Chris stellt sie am 01.01. selbst um.

**Ergebnisse der Prüfläufe (08.12.2026, 17:29):**
- B1: Billbee lässt an der **Bestellung** per API ändern: CreatedAt, OrderNumber, InvoiceNumber, **VatMode**, ShippedAt, PayedAt, InvoiceNumberPrefix/-Postfix, InvoiceDate, ShippingCost, **TaxRate1, TaxRate2**, SellerComment, ShippingAddressId, InvoiceAddressId. Die Steuer je Position (`TaxIndex`) ist nicht dabei.
- B2: Bestand per API setzen und zurück klappt (Testartikel LEC-Test, Billbee-ID 200000038484616, USt-Index 1).
- B3: 143 Bestellungen der letzten 30 Tage, alle `VatMode` 1 (Kleinunternehmer), alle 188 Positionen Steuer-Index 0, Stichprobe 12 von 12 gleich dem Billbee-Artikel. Ob Billbee die Steuer aus eBay übernimmt, ist damit noch offen (bis 31.12. ist überall 0).
- S1/S2: eBay-Konto `VATTax`, gewerblich; Steuer am Angebot 227629770496 per `ReviseItem` auf 19 % und zurück auf 0 % gesetzt, Bestand unverändert.
- Billbee-Einstellung „Umgang mit widersprüchlichen Steuerinformationen“ betrifft das Bearbeiten von Bestellungen (Billbee vergleicht Eingaben mit den erwarteten Werten), nicht die Übernahme aus eBay (hilfe.billbee.io/article/344).

**Damit der Hauptweg:** LEC setzt den `VatMode` jeder neuen Bestellung direkt per API: 4 (Differenzbesteuerung), wenn alle Stücke aus Topf § 25a stammen, sonst 0 (Regelbesteuerung). Das geschieht beim Bestelleingang (Webhook bzw. Abgleich alle 10 Minuten) und muss vor dem Erstellen der Rechnung fertig sein. Alle Billbee-Artikel stehen ab 01.01. auf USt-Index 1, weil LEC die Steuer je Position nicht ändern kann; bei Differenzbesteuerung zeigt die Rechnung ohnehin nur brutto. Markierung am Artikel und Billbee-Regel (unten) bleiben Rückfallweg. Chris erstellt die Rechnungen in Billbee von Hand, meist einmal am Tag (08.12.2026); LEC hat also Stunden Vorlauf. Zusätzlich zeigt LEC vor dem Rechnungslauf eine Liste „Steuerart gesetzt / noch offen / abweichend“ (Morgenbericht und Bestellseite), damit keine Rechnung mit falscher Steuerart entsteht.

**Rückfallweg (falls der Hauptweg nicht reicht):**
1. Alle Billbee-Artikel einmal auf vollen Satz (USt-Index 1) stellen, per Billbee-Massenbearbeitung oder Artikelimport am 01.01.; die Shopverbindung von Kleinunternehmer auf Regelbesteuerung.
2. § 25a läuft über den **Steuermodus der Bestellung**: Eine Billbee-Regel setzt beim Bestelleingang „Differenzbesteuerung“, wenn jeder Artikel der Bestellung eine §-25a-Markierung trägt. Die Markierung setzt LEC über ein per API änderbares Feld (Kandidat: Hersteller), täglich nach dem Topfstand; Topf-19-Rest 0 heißt Markierung an.
3. Alternative, falls die Bedingung dieses Feld nicht kennt: LEC setzt das Bestell-Tag „25a“ und löst per `POST /orders/{id}/trigger-event` die Regel aus, oder setzt `VatMode` direkt, falls `GET /orders/PatchableFields` ihn enthält.
4. Gemischte Bestellung: ganz 19 % (wie Abschnitt 3).
5. Das eBay-Angebot bekommt 19 % genau dann, wenn Topf 19 Bestand hat; LEC stellt das per `ReviseItem` um.
6. **Prüflauf** täglich: LEC vergleicht `VatMode` und Steuer-Index jeder Bestellung mit dem erwarteten Topf und meldet Abweichungen.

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
6. Muss bei §-25a-Angeboten auf eBay ein Hinweis „differenzbesteuert, kein gesonderter Steuerausweis“ stehen, und reicht er auf der Rechnung?
7. Ab 01.01. alles Neue mit 19 %: gilt das auch für Nachkäufe ohne ausgewiesene Steuer (privat), oder bleiben die § 25a?
8. Karten aus der privaten Sammlung (eingelegt, nicht gekauft): § 25a nach UStAE 25a.1 Abs. 4 ausgeschlossen, also 19 % auf den vollen Preis? Oder lassen sie sich als Privatverkauf außerhalb des Unternehmens verkaufen, und wie wird das sauber getrennt? Wann gelten sie als eingelegt (vor 2027 als Kleinunternehmer)?
