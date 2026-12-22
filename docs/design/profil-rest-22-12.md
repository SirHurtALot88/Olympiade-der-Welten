# Spielerprofil: die drei letzten Reiter (Vertrag, Charakter, Vergleich), Mockup 22.12.

Nur Entwurf, kein Einbau. Auslöser: Chris, 22.12. (Seiten sichten, was leer oder veraltet aussieht). Alle anderen Reiter des Profils sind neu; diese drei fehlen noch.

- Mockups: `public/mockups/profil-rest-22-12/` (`vertrag.html`, später `charakter.html`, `vergleich.html`).
- Kopf der App: Kopie von `rahmen.js`/`rahmen.css` aus dem Office-Mockup (PR 3090, von Chris freigegeben). Gemeinsam für die drei Reiter: `profil.js`/`profil.css` (Spielerzeile mit Zustand, Blättern und den neun Reitern).
- Bilder: `/mnt/project-files/profil-rest/`.
- Beispielwerte: Well Done, Saison 1, nach Spieltag 4. Alle Zahlen sind Beispiele; beim Bau liefert das Spiel die echten.

## 1. Vertrag

**Die Frage der Seite:** Was mache ich mit diesem Vertrag, was kostet oder bringt es, und wann geht es?

Schalter: `?fall=s1` (eigene Spielerin, Draft-Vertrag über eine Saison), `?fall=lang` (eigene Spielerin, Saison 4, Vertrag über drei Saisons), `?fall=fremd` (Spielerin eines anderen Klubs).

### Aufbau

1. **Kachelreihe:** Laufzeit („bis einschl. S1“, nie eine nackte Zahl), Gehalt (groß je Saison, klein je Spieltag), Marktwert gegen Kaufpreis, was ein Verkauf bringt, was Auflösen kostet, Stimmung. Jede Kachel mit Auflistung im Hover.
2. **Fahrplan:** eine Zeile je Möglichkeit (Vertrag und Gehalt, Verlängern, Verkaufen gegen Ablöse, andere Klubs sprechen sie an, Freigeben, Auflösen), eine Spalte je Spieltag, dazu Winterfenster, Saisonwechsel und spätere Saisons. Strich „heute“. Grün geht, Gold ist ein Transferfenster, gestreift geht nicht. Die Zeile „Auflösen kostet“ zeigt die Kosten an jedem Spieltag (80 % des Restgehalts, sinkt mit jedem Spieltag). Die Zeile „Verkauf bringt“ zeigt den Verkaufswert an jedem Spieltag (bei Fremden „Ablöse etwa“ als Spanne): so sieht man, was Warten kostet.
3. **Gehalt im Vergleich:** drei Bahnen auf einer Achse (Kader, Liga 1 je Klub, marktüblich mit Untergrenze), Urteil als Schild. Darunter „Leistung fürs Geld“ (Player Points je 1 C, Anteile am Gehaltstopf und an den Team-Punkten) und Gehalt je Saison.
4. **Wert und Verkauf:** Säulen (Kaufpreis, Marktwert je Saison, heute, Verkaufswert), die Wege eines Verkaufs mit Abstand zum Kaufpreis (direkt, Transferliste, Spielervermittler, auslaufen lassen oder Ausstiegsklausel), Abrechnung (was sie gekostet und gebracht hat).
5. **Zusagen und Wünsche:** unsere Zusagen mit Stand (Rolle mit Einsätzen, Klauseln, Boni), ihre Wünsche mit Stand und Moral.
6. **Interessenten:** nur Beobachtetes (Angebote, Anfragen, Vorverträge mit Namen).
7. **Was tun?:** fünf Knöpfe (Verlängern, Verkaufen, Transferliste, Freigeben, Auflösen), je mit der einen Zahl, die zählt, „geht jetzt“ oder ab wann, und drei Folgen (Moral, Vorstand, Kader). Der sinnvollste Weg ist golden. Was nicht geht, ist blass mit Grund.

### Fremde Spieler

Laufzeit ist sichtbar. Marktwert, Ablöse und Forderung an uns sind Spannen (Breite nach Scout-Wissen). Gehalt, Kaufpreis, Vertragsform, Zusagen, Wünsche und Stimmung sind verdeckt. Die Seite dreht die Frage um: Wann kommen wir an sie heran (Angebot an den Klub, Vorvertrag ab Spieltag 11, ablösefrei), was würde sie bei uns kosten (zwei Wege im Vergleich, Folgen für unseren Gehaltstopf), wer bietet mit. Knöpfe: Angebot machen, Vorvertrag, Scout ansetzen, Merken, Vergleichen.

### Werte: was es gibt

| Wert | Quelle im Spiel |
|---|---|
| Laufzeit „bis einschl.“, Vertragsform, Staffel | `lib/contracts/vertragsende.ts` (`bisEinschlText`), `contractShape`, `yearlySalarySchedule` |
| Gehalt je Saison und Spieltag, Rang und Schnitt im Kader | `TabVertrag.tsx`, `gehaltJeSpieltag` |
| Marktüblich, Untergrenze 70 % | `normalSalary`, `lib/contracts/gehalts-schmerzgrenze.ts` |
| Marktwert heute und je Saison, Kaufpreis | `marketValue`, `historyRows`, `purchasePrice` |
| Verkaufswert heute, Spielervermittler, Transferliste | `buildExpectedSellValueForRosterEntry`, `vermittlerAngebotFuer`, `seasonState.transferliste` |
| Auflösen (80 % Restgehalt, Raten) | `aufloesungsKostenFuer`, `lib/finance/abfindungs-raten.ts` |
| Zusagen: Rolle mit Einsätzen, Klauseln, Boni, Handgeld | `rollenVersprechen`, `einsatzVersprechenFuer`, `ausstiegsKlausel`, `einsatzBonus`, `spieltagBonus`, `weiterverkaufProzent`, `handgeld` |
| Wünsche mit Stand | `PlayerDemandRecord` (Start in Disziplin, Binde, Einsätze, Gebäude, Rolle, Training) |
| Stimmung zum Vertrag, Moral | `contractIntent`, `playerMoraleState` |
| Angebote, Vorverträge | `seasonState.angebote`, `seasonState.vorvertraege`, `lib/market/konkurrenz.ts` |
| Regeln der Zeitpunkte | `pruefeInSaisonVerlaengerung`, `getTransferWindowStatus`, `lib/market/vorvertrag.ts`, `darfFreigegebenWerden` |
| Vorstand bei Verkauf | `computeSellBoardReaction` |
| Fremde: Marktwert-Spanne, Scout-Wissen | `marktwertSpanne`, `scoutWissenProzentFuer` |

### Was fehlt oder zu prüfen ist

1. **Fahrplan als eine Stelle.** Die Regeln gibt es einzeln; eine Funktion „dieser Weg geht jetzt, ab Spieltag X oder nicht, mit Grund“ fehlt. Sie muss dieselben Prüfungen lesen wie die Knöpfe (gezeigt = gebucht).
2. **Marktwert je Spieltag** wird nicht gespeichert, nur je Saison. In Saison 1 zeigt der Verlauf darum nur Kaufpreis, Saisonstart und heute.
3. **Gehalt in der Liga:** einzelne Gehälter Fremder sind verdeckt. Gezeigt wird je Klub Gehaltssumme geteilt durch Kadergröße (öffentlich). Diese Rechnung fehlt als Funktion.
4. **Leistung fürs Geld** (Player Points je 1 C, Anteile) wird heute an drei Stellen einzeln gerechnet; eine gemeinsame Funktion fehlt.
5. **Abrechnung:** gezahltes Gehalt je Spieler über alle Saisons beim Klub: zu prüfen, ob es aus dem Kontobuch kommt oder mitgeschrieben werden muss.
6. **Verkaufswert an einem künftigen Spieltag:** die Kurve im Fahrplan braucht die Preisfunktion für einen beliebigen Spieltag. `vertragsLageFaktor` rechnet aus der Restlaufzeit, das geht also; es fehlt nur der Aufruf „für Spieltag X“.
7. **Interessenten:** eine Sammelliste für den Besitzer (Angebote, Absagen, Vorverträge, Vermittler) fehlt. Wer nur beobachtet oder vormerkt, bleibt bewusst unsichtbar.
8. **Lecks bei Fremden, beim Bau schließen:** Staffel und Vertragsform, marktübliches Gehalt als genaue Zahl, Stimmung und Wünsche werden heute für jeden Kaderspieler geliefert und nicht ausgeblendet.
9. **Fremde:** Spanne für Ablöse und für die Forderung an uns (aus der Marktwert-Spanne abgeleitet) fehlt als Funktion.

### Verkaufswert: so ist gerechnet (Koordinator, 22.12.)

Verkaufswert heute = Marktwert mal Vertragslage (`lib/resolve/normal-preis.ts`, Stützen `NORMAL_VERTRAG_STUETZEN` in `lib/market/abloese-modell.ts`): zwei Saisons Rest oder mehr 100 %, eine Saison Rest 75 %, eine halbe 50 %, am Ende 0, dazwischen gerade Linie. Rest = volle Restsaisons plus der noch nicht gespielte Teil der laufenden.

- Amber, Vertrag bis einschl. S1, Marktwert 23,9 C, nach Spieltag 4: Rest 0,8 Saisons, 65 %, **15,5 C**. Zu Saisonbeginn wären es 17,9 C, im Winterfenster 12,0 C.
- **Nach dem Winterfenster gibt es im letzten Vertragsjahr keine Ablöse mehr** (`nurNochAbloesefrei` in `lib/market/vorvertrag-lesen.ts`): andere Klubs dürfen ab Spieltag 11 direkt mit ihr sprechen (Vorvertrag), sie wechselt dann ablösefrei zum Saisonwechsel. Der Fahrplan zeigt ab Spieltag 11 darum 0.
- Spielervermittler: 78 bis 82 % des Verkaufswerts (Stand main). Transferliste: meist etwas unter Verkaufswert.
- Fremde: dieselbe Rechnung auf die Marktwert-Spanne (Johanna 24 bis 33 C, also 16 bis 21 C heute, 12 bis 17 C im Winter).

### Annahmen im Mockup

- Bei langen Verträgen steht Verlängern als „erst im letzten Vertragsjahr“. Vom Koordinator bestätigt (Regel seit 28.11., `lib/foundation/team-seite-karten.ts`).
- Die Transferliste zeigt keine Moral-Wirkung, weil ich im Spiel keine gefunden habe.
- Der Vorvertrag steht bei eigenen Spielern als Gefahr im Fahrplan („andere Klubs sprechen sie an“), bei fremden als unsere Chance.
