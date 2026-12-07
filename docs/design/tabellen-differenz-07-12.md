# Tabellen-Differenz je Disziplin (07.12.)

## 1. Anlass

Chris am 07.12. zur Spieltagswertung (Football Goal-Line plus Basketball Dreier-Shootout), wörtlich:

> „Vikings mit +4 ganz unten bei den siegern, das passt nicht! punkte -> diff-> mehr offensive“

> „das shooutout skaliert noch nicht zb für die tabelle - das ergebnis ist korrekt aber hier soll ja dann stehen wie sehr das in die
> tabelle einfließt +56 wie bei M-S kann man ja sonst gar nicht ins verhältnis setzen! -> gilt natürlich auch für alle disziplinen
> darfst nur nicht aus nem sieg mit >50 Punkten was ultra krass ist dann ein 5:3 machen sondern das ist wirklcih ne sehr hohe klatsche!
> und die +22 von den peaches sind dann sicher kein 9:8 sondern auch schon ein relativ eindeutiges ergebnis! da braucht man etwas
> feingefühl und ich habe nicht genug messwerte übver die seasons um zu wissen welche differenz ist super hoch und ein 10:0 und was
> ist ein 3:2 etc.“

## 2. Befund vor dem Bau

- Die Saisontabelle sortiert nach Punkten, dann nach dem **Punkteverhältnis**: der Summe der gebuchten Spalte `verhaeltnis` aller
  Begegnungen (`lib/standings/standings-verhaeltnis.ts`, `sortForProjectedPoints` in `lib/standings/standings-tiebreaker-policy.ts`).
  Diese Spalte war schon skaliert: der ganzzahlige Abstand D der Ergebnisskala E1 (`lib/resolve/ergebnis-skala.ts`).
- Die Spieltagswertung zeigte dagegen die rohe Seitendifferenz (+56) und sortierte (Vorgänger-Commit) nach roher Differenz.
- E1 buchte am Live-Spieltag 1 verdreht: Basketball-Dreier 152:96 (+56) bekam **+3**, 125:103 (+22) **+1**; Football-Goal-Line 5:1
  (+4) bekam **+7**. Ursachen: (a) die Dreier-Anker vom 29.11. passen nicht mehr zum Motor (Median-Sieg der Anker bei k=3 67 Punkte,
  live um 20), (b) die E1-Kurve ist für Disziplinen mit wenigen ganzzahligen Margen sehr steil (Median 3, oberste 2,5 % = 10, linear).
- Die Rang-Prognose der Spieltagswertung (`resolveProjectedRanksFromMatchday`) gab punktgleichen Teams denselben Rang ohne Tiebreak.

Entscheidung (PM, 07.12.): **keine zweite Skala**. Die Tabellen-Differenz IST das gebuchte `verhaeltnis`; eine neue Regel rechnet es
mit frisch gemessenen Knoten und Chris' Gefühl neu. Die Saisontabelle nutzt sie ohne Codeänderung (gezeigt = gebucht).

## 3. Was die Regel ändert und was nicht

| Größe | unter `neu` | Abnehmer |
|---|---|---|
| `verhaeltnis` (Duell, Pod) | Tabellen-Differenz, eine Nachkommastelle | Saisontabelle (Punkteverhältnis, Tiebreak), Spieltagswertung, Startseite/Teamseite „Verh.“, Arena-Stand-Sortierung, Vorstandsprämie (nur Vorzeichen) |
| `ergebnisNormiert`, `miniDmPod.wert`, `margeM90` | unverändert E1 | Ergebnisanzeige 0–10, Bestenliste, PP-Tagesanker-Prüfung, Vorstandsprämie |
| Punkte, Ränge, PP, Geld, Moral, Medaillen | unverändert | – |
| `tabellenSkala` (neu an jeder E1-Zeile) | Variante, Marge, Feldgröße, `regel: "neu"` | Nachmessung an echten Saisons |

Geprüft: kein Abnehmer von PP, Tagesanker, Geld, Medaillen oder Moral liest den Betrag von `verhaeltnis`; die Vorstandsprämie liest nur
das Vorzeichen (`lib/finance/vorstand-praemien.ts`), das bleibt (Sieg > 0, Remis 0, Niederlage < 0).

## 4. Abbildung

`lib/resolve/tabellen-differenz-skala.ts`, angewandt in `lib/resolve/ergebnis-skala-anwenden.ts` (gleiche Stelle wie E1).

1. **Marge:** genau die Größe, die E1 liest (`margeFuerAnker`: nativer Abstand, relativer Abstand oder Leistungsabstand je Disziplin,
   geteilt durch den Dauer-Faktor), damit nichts neu erfunden wird.
2. **Lage u:** in der gemessenen Verteilung der Siegmargen von (Disziplin, Variante, Kadergröße), gemessen an echten Spieltagen
   (`data/generated/tabellen-differenz-skala.json`). Variante = derselbe Anker-Schlüssel wie E1 (Format, Wertungsmodus, Regelstand).
   Kadergröße eigene Knoten ab 60 Siegen, sonst die Variante gepoolt. Ganzzahlige Margen: die Mitte ihrer Stufe.
3. **Kurve (für alle gleich):** siehe Abschnitt 6.
4. **Deckel 10**, Sieg mindestens 0,1, Remis 0, Verlierer mit Minus.
5. **Vierergruppen:** „drei virtuelle Duelle“: jedes Team-Paar hat als Marge die Summe der Lücken zwischen den beiden Plätzen; sie
   wird über die gemessene Verteilung der Paar-Abstände derselben Disziplin auf dieselbe Kurve gelegt (besser = plus). Je Team das
   Mittel über die drei Gegner. Summe je Pod 0 (bis auf Rundung), ein besserer Platz nie kleiner.
6. **Rückfall:** Variante ohne eigene Messung (Duell) → E1-Knoten derselben Variante mit derselben Kurve; Pod ohne Messung → E1-Wert.

## 5. Messung

Siehe Abschnitt 7 (Tabellen werden von `scripts/werte-tabellen-differenz-aus.ts --md` erzeugt).

## 6. Kurve und Chris' Beispiele

Siehe Abschnitt 7.

## 7. Ergebnisse

(folgt)

## 8. Wo sie wirkt

- **Saisontabelle:** unverändert `sortForProjectedPoints` → Punkte, Punkteverhältnis (Σ `verhaeltnis`), Score, Tagesrang, Vorrang, Name.
  Summen auf eine Nachkommastelle gerundet (`summiereSaisonVerhaeltnis`).
- **Spieltagswertung:** Sortierung und Rang `#`: Punkte → Σ Tabellen-Differenz → Offensive → Name. **Offensive** = eigenes Ergebnis
  auf der 0–10-Skala (E1, Duell `ergebnisNormiert[0]`, Pod `miniDmPod.wert`): schon über alle Disziplinen normiert, berücksichtigt
  das Leistungsniveau beider Teams, kein Basketball-Übergewicht. Anzeige: echtes Ergebnis (152:96), daneben Chip der Tabellen-Differenz
  mit einer Nachkommastelle, rohe Differenz im Tooltip, im Blatt „Tabellen-Differenz … roh +56“; Legende ein Satz.
- **Rang-Prognose** (Spalte „vor → nach“, abgeleiteter Weg): `resolveProjectedRanksFromMatchday` nutzt `resolveProjectedRankWithTiePolicy`
  mit vollständiger Ordnung: Punkte, Punkteverhältnis (Saison vor dem Spieltag + Tabellen-Differenz des Spieltags), Tagesrang,
  Vorrang, Name.

## 9. Regel und Rückweg

Stempel `seasonState.tabellenDifferenz` (`lib/resolve/tabellen-differenz.ts`, Kern `regel-stempel-kern.ts`), Abfrage nur
`tabellenDifferenzFuer(gameState, matchdayId)`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Spieltag (Lade-Migration),
gebuchte Spieltage behalten ihren gespeicherten Wert. Rückweg `OLY_TABELLEN_DIFFERENZ=alt` (ab dem nächsten Spieltag wieder E1-D),
Notbremse `=aus-sofort` (jede Buchung ab sofort E1-D). Der Arena-Motor ist unberührt (Fingerabdruck unverändert).
