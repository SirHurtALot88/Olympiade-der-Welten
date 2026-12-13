# Scouting-Aufträge: Konzept (Fable, 13.12.)

Auftrag Chris (13.12.), wörtlich:

> ich möchte dass man scouting aufträge geben kann wo spieler in einem bestimmten bereich gesucht werden oder mit gewissen
> stärken mit filter von MW oder Gehalt, damit in einem bereich immer spieler aufgedeckt werden wo es ggf. bedarf gibt
> zusätzlich soll KI das nutzen können und es soll automatisiert werden und dass dann die scoutet players aber trotzdem
> auftauchen

> vorbild FM27

**Nur Konzept und Mockup, kein Spielcode.** Gebaut wird erst nach Chris' „bau das“.

- Mockup: `public/mockups/scouting-auftraege-13-12.html` (`?ansicht=auftraege|neu|auto`, `?still=1`)
- Aufnahmen 1920×1080: `docs/design/scouting-auftraege-13-12/`
- Beispiel im Mockup ist Chris' echtes Team aus dem Abbild vom 13.12. (Death Peaches, Liga 2 Rang 1, Spieltag 7 von 20,
  Kasse 52,6 C). Was echt und was angenommen ist, steht im Kopfkommentar des Mockups.

## 1. Die Idee in fünf Sätzen

1. Ein **Auftrag** sagt dem Scout, wo er suchen soll: ein Bereich (z. B. POW, eine Disziplin, eine Rolle), dazu bis zu zwei
   Stärken und Filter für Marktwert und Gehalt.
2. Der Auftrag **läuft von selbst weiter**. Jeden Spieltag sichtet der Scout neue Spieler aus diesem Suchfeld und deckt sie
   ein Stück auf.
3. Wer passt, landet als **Fund** in der Fundliste des Auftrags, außerdem wie gewohnt im Transfermarkt (mit Marke), in der
   Inbox und auf Wunsch automatisch auf der Wunschliste.
4. Wie viele Aufträge gleichzeitig laufen und wie schnell sie sind, bestimmt die **Stufe des Scouting Office**.
5. **KI-Teams nutzen genau dasselbe**, mit denselben Plätzen, demselben Tempo und demselben Nebel. Ein Mensch kann die
   Aufträge auch dem **Chefscout** überlassen, der dort sucht, wo der Kader am schwächsten ist.

Vorbild ist der „Recruitment Focus“ aus Football Manager: Suchprofil festlegen, Scouts liefern laufend Empfehlungen und
„knapp daneben“, und wer will, gibt das Ganze an den Chefscout ab. Zu FM27 selbst war nur zu finden, dass dieser Bildschirm
neu gestaltet wurde; die Mechanik unten folgt deshalb dem bekannten Stand aus FM23 bis FM26.

## 2. Was es heute gibt und was sich ändert

| Heute (Code) | Mit Aufträgen |
|---|---|
| **Wunschliste**: unbegrenzt lang, die obersten 6 + 4 je Office-Stufe werden aktiv gescoutet (`scouting-wishlist-slots.ts`). | Bleibt unverändert. Sie ist die **tiefe Prüfung** einzelner Spieler. |
| **Passive Scouts**: 0/0/1/2/3/4 Plätze je Stufe. Sie schauen stur auf die teuersten Spieler, die man noch nicht kennt (`buildPassiveCandidates`), nicht auf Bedarf. | **Entfallen.** An ihre Stelle treten die Aufträge: die **breite Suche** nach Bedarf. |
| Wissen je Spieler: Wissensstufe = Office-Stufe + Sicherheit / 25, höchstens 5 (`scouting-reveal-state.ts`). | Unverändert. Ein Auftrag erhöht nur die Sicherheit, er erfindet kein zweites Maß. |
| KI: bewertet Spieler nur nach dem, was ihr Team weiß (`ki-nebel.ts`), führt eine Merkliste (`ki-merkliste.ts`). | Unverändert. Dazu kommen Aufträge der KI, die ihr Wissen dort schärfen, wo sie Bedarf hat. |

Im Abbild vom 13.12. hat **kein Team ein Scouting Office gebaut**. Aufträge geben dem Gebäude zum ersten Mal einen Nutzen,
den man sofort versteht.

## 3. Der Auftrag

### 3.1 Suchbereich (genau einer)

| Suchbereich | Beispiel | Für jeden sichtbar? |
|---|---|---|
| **Bedarf** | der Chefscout wählt selbst (Abschnitt 6) | ergibt einen der Bereiche unten |
| **Achse** | POW ab 60 | ja, Achsen-Summen sind exakt sichtbar |
| **Disziplin** | Wettessen stark | nein, Disziplinwerte liegen im Nebel |
| **Rolle** | Heiler | ja, sobald die Rollen-Felder aus der TDM-Benchmark für alle Spieler gepflegt sind |
| **Klasse oder Rasse** | Dämonen, Tanks | ja |

### 3.2 Stärken (bis zu zwei, freiwillig)

Achse, Disziplin, eines der zwölf Attribute, **Talent** (viel Luft zwischen Können und Potenzial), **Passt zum Team**
(dieselbe Fit-Zahl wie im Transfermarkt), **Günstig für sein Können**. Verdeckte Stärken haben nur drei Stufen statt einer
Zahl: **solide (ab 55), stark (ab 65), Spitze (ab 75)**. Achsen stellt man in 5er-Schritten ein, weil sie ohnehin exakt
sichtbar sind.

### 3.3 Filter

Marktwert von bis, Gehalt je Saison bis (klein darunter je Spieltag), freie Spieler oder auch Spieler anderer Teams.
Marktwert und Gehalt sind immer genau bekannt, deshalb sind diese Filter immer scharf.

### 3.4 Automatik je Auftrag

- Beste Funde von selbst auf die Wunschliste (ab Scout-Note 2, ans Ende der Liste). Dort werden sie voll aufgedeckt.
- Eine Inbox-Meldung je Spieltag mit allen neuen Funden (nie eine Meldung je Spieler).
- Der Auftrag läuft, bis man ihn beendet oder pausiert. Er übersteht auch den Saisonwechsel.

## 4. Ablauf und Regeln

1. **Suchfeld.** Alle Spieler außerhalb des eigenen Kaders, die die öffentlichen Kriterien erfüllen (Achse, Rolle, Klasse,
   Rasse, Marktwert, Gehalt, frei oder nicht). Nur diese Zahl zeigt die Vorschau („36 Spieler im Suchfeld“).
2. **Reihenfolge.** Der Scout ordnet das Suchfeld nach **seiner eigenen, vernebelten Sicht** auf das Suchziel, die nach
   seiner Einschätzung Besten zuerst, bei Gleichstand der mit dem niedrigeren Marktwert. Das ist dieselbe Sicht, die heute
   die KI benutzt (`kiSichtAufSpieler`). Kein Zufall: gleicher Spielstand, gleiche Reihenfolge.
3. **Sichtung.** Je Spieltag sichtet jeder Auftrag so viele neue Spieler, wie das Office hergibt (Abschnitt 5). Eine
   Sichtung gibt dem Spieler sofort **+25 Sicherheit**, also eine Wissensstufe mehr: der **Kurzbericht**.
4. **Fund oder nicht.** Nach der Sichtung prüft der Scout mit dem schärferen Blick: Kann der Spieler das Suchziel noch
   erreichen (die obere Grenze seines Bereichs liegt auf oder über der Schwelle), ist er ein **Fund**. Liegt er höchstens
   10 Punkte darunter, steht er unter **Knapp daneben** (höchstens 5 je Auftrag sichtbar). Sonst wird er still verworfen.
5. **Reifen.** Solange ein Fund in der Fundliste steht, wächst seine Sicherheit je Spieltag mit dem passiven Tempo von
   heute (Stufe 1 bis 5: 6 / 8 / 10 / 13 / 16), aber **höchstens bis 50**. Wird das Bild klarer, kann ein Fund noch zu
   „knapp daneben“ werden. Für den vollen Bericht setzt man ihn auf die Wunschliste.
6. **Fundliste.** Höchstens 10 Funde je Auftrag, beste Scout-Note oben. Kommt ein elfter, rutscht der schwächste ins Archiv
   (sein Wissen bleibt wie bei geparkten Wunschlisten-Einträgen erhalten). „Passt nicht“ entfernt einen Fund, der Scout
   zeigt ihn in diesem Auftrag nicht wieder.
7. **Suchfeld leer.** Der Auftrag bleibt auf Wache. Wer neu ins Suchfeld kommt (entlassen, Vertrag ausgelaufen, Marktwert
   gefallen, durch Entwicklung in den Bereich gewachsen), wird zuerst gesichtet.
8. **Saisonwechsel.** Scouting-Wissen gilt wie heute je Saison. Die Aufträge bleiben stehen und fangen ihre Fundliste neu an.
   Bauhinweis: prüfen, dass Funde im Transferfenster am Saisonende noch gelten, sonst das Wissen der Fundliste über den
   Wechsel mitnehmen.

### Nebel-Regeln (dürfen nie brechen)

- Die Fundliste zeigt verdeckte Werte nur als **Bereich** („65–69“), nie als „~67“. Exakt erst mit Wissensstufe 5.
- Sortieren und Filtern verraten nichts Verdecktes: sortiert wird nach der Untergrenze des Bereichs, dann nach Name.
- Die Vorschau zählt nur nach öffentlichen Kriterien. Verdeckte Stärken (Disziplin, Attribut, Talent) verändern die Zahl
  nicht, sonst könnte man durch Probieren Werte ablesen.
- Ob ein Spieler Fund oder „knapp daneben“ ist, entscheidet der gezeigte Bereich, nie der wahre Wert dahinter.
- Marktwert bleibt immer exakt sichtbar.

## 5. Zahlen

| Office | Aufträge | neue Spieler je Auftrag und Spieltag | zusammen je Spieltag | je Saison (20 Spieltage) | ein Fund ist … |
|---|---:|---:|---:|---:|---|
| Stufe 0 | 0 | – | 0 | 0 | – |
| Stufe 1 | 1 | 1 | 1 | 20 | Kurzbericht (Bereiche), voll nur über die Wunschliste |
| Stufe 2 | 2 | 1 | 2 | 40 | Kurzbericht, voll nur über die Wunschliste |
| Stufe 3 | 2 | 2 | 4 | 80 | nach 3 Spieltagen in der Fundliste vollständig |
| Stufe 4 | 3 | 2 | 6 | 120 | sofort vollständig |
| Stufe 5 | 3 | 3 | 9 | 180 | sofort vollständig (Stufe 5 kennt ohnehin alle Werte) |

- **Kosten:** Ein Auftrag kostet nichts extra. Man zahlt das Office wie heute (Bau 6 / 12 / 20 / 32 / 50 C, Unterhalt
  0,6 / 1,1 / 1,8 / 2,8 / 4,2 C je Saison, Bauzeit 1 / 2 / 3 / 5 / 7 Spieltage). Die Entscheidung liegt in den wenigen
  Plätzen: Was lasse ich suchen, was nicht?
- **Einordnung:** Im Abbild gibt es 2.545 freie Spieler (Marktwert im Mittel 26 C, Gehalt im Mittel 7,6 C). Ein typischer
  Auftrag mit Filtern hat ein Suchfeld von 30 bis 150 Spielern. Auf Stufe 3 ist ein Suchfeld von 36 Spielern nach
  18 Spieltagen durch, also in einer Saison.
- **Warum die „vollständig“-Spalte so aussieht:** Die Schwelle für „voll aufgedeckt“ ist heute schon (5 − Office-Stufe) × 25.
  Ein Fund bekommt 25 sofort und reift bis 50. Das reicht ab Stufe 3 für den vollen Bericht, darunter nicht. So lohnt sich
  jede Stufe sichtbar, ohne eine neue Rechnung.
- Die Wunschliste (heute bis zu 26 aktive Plätze) bleibt der schnellere Weg, **einen bestimmten** Spieler ganz aufzudecken.

## 6. Automatik: der Chefscout

Ein Schalter je Team: **„Chefscout füllt freie Plätze nach Bedarf“** (Vorschlag: Standard an).

1. **Größte Lücke zuerst.** Bedarf = schwächste Achse (Schnitt der besten sechs, Rang in der eigenen Liga) und schwächste
   Disziplin (beste drei), dazu auslaufende Verträge. Das ist dieselbe Bedarfsrechnung, mit der die KI heute kauft
   (`buildOrganicDraftFrame`), keine zweite Heuristik.
2. **Nur was bezahlbar ist.** Marktwert höchstens so hoch wie die Freigabe des Vorstands, Gehalt höchstens wie der teuerste
   eigene Spieler.
3. **Der Mensch geht vor.** Von Hand angelegte Aufträge fasst der Chefscout nie an. Er füllt nur freie Plätze und räumt
   seinen Auftrag, wenn der Mensch den Platz braucht (dessen Funde bleiben in der Liste).
4. **Er kauft nicht.** Er findet und merkt vor. Gekauft wird nur automatisch, wenn der Bereich „Käufe, Verkäufe und
   Verträge“ an die KI delegiert ist.

Beispiel aus dem Abbild: Die Death Peaches sind in Liga 2 bei POW Rang 16 von 16 (34,8 gegen 43,2 im Ligaschnitt), im TDM
und Wettessen ebenfalls Rang 16. Der Chefscout würde also POW und Wettessen suchen lassen.

## 7. KI

- **Jedes KI-Team vergibt Aufträge** nach denselben Regeln wie der Chefscout, beim Spieltagsabschluss, begrenzt durch sein
  eigenes Office. Ohne Office keine Aufträge. GMs mit Scouting-Vorliebe bauen das Office eher aus.
- **Kein Vorteil:** Die KI sieht weiter nur Bereiche. Ihre Aufträge erhöhen die Sicherheit genau wie beim Menschen, dadurch
  wird ihre vernebelte Sicht (`kiSichtAufSpieler`) bei den gefundenen Spielern schärfer. Sie kauft also dort besser, wo
  sie gesucht hat, und nirgends sonst.
- **Team-Identität:** KI-Aufträge tragen die Vorlieben des Teams als Stärke „Passt zum Team“ (Rassen, Klassen, Gesinnung).
- **Merkliste:** Funde, die den Kaufnutzen des Teams übertreffen, kommen wie bisher auf die KI-Merkliste. Keine zweite Liste.
- **Liga-News:** Der Suchbereich eines Teams kann als Gerücht erscheinen („Die Giants suchen Tempo, heißt es aus der
  Kabine“). Nie Filter, nie Funde. Vorschlag: gilt für alle Teams gleich, auch für Menschen.
- **Schwierigkeitsgrade** (Konzept 13.12.): Eine höhere Stufe wählt ihre Aufträge klüger (Lücke plus Vertragsende plus
  Preis), bekommt aber nie mehr Plätze, mehr Tempo oder weniger Nebel.
- **Messung vor dem Scharfschalten:** 32 KI-Teams über drei Saisons, mit und ohne Regel. Zu prüfen: Kaderstärke und ihre
  Streuung, Zahl und Qualität der Transfers, Ausbau des Office. Balancing gehört ans Ende, nicht in den Bau.

## 8. Mehrspieler

- Aufträge, Fundlisten, „passt nicht“ und der Chefscout-Schalter liegen **je Team** (`seasonState.scoutAuftraegeByTeamId`).
  Die Seite zeigt das aktive Team aus `activeManagerTeamId`, nie hart ein Team oder einen Benutzer.
- Schreibweg nur über `authorizeServerRoomWrite` mit `resolveAuthoritativeWriteOwnerId`. Der Server liefert Aufträge und
  Funde nur dem Besitzer. Andere Menschen sehen höchstens das Gerücht.
- **Kein Exklusivrecht:** Zwei Teams können denselben Spieler finden. Ein Fund reserviert nichts.
- **Der Spieltag wartet nie:** Aufträge laufen beim Spieltagsabschluss auf dem Server, auch wenn der Mensch nicht da ist.
- **Delegation:** Ist „Käufe, Verkäufe und Verträge“ delegiert, ist der Chefscout immer an. In der Halbautomatik bleibt er
  der Schalter des Menschen. Die KI füllt nur, was der Mensch nicht gesetzt hat.

## 9. Bauhinweise (für später)

- **Regel-Stempel:** `seasonState.scoutAuftragRegel`, Abfrage nur über `scoutAuftraegeAktivFuer(gameState)` in
  `lib/resolve/`, Rückweg `OLY_SCOUT_AUFTRAEGE=aus` / `aus-sofort` (dann gelten wieder die passiven Scouts von heute).
  Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Anlegen mit `scripts/neue-regel.mjs`.
- **Daten:** Auftrag = `{ id, quelle: "mensch" | "chefscout" | "ki", bereich, staerken[], filter, automatik, gestartetAm,
  gesichtet[], abgelehnt[] }`. Das Wissen bleibt in `scoutIntelByTeamId` (neue Quelle `auftrag` mit Auftrags-Id statt
  `passive_need`), keine Parallelstruktur.
- **Reihenfolge der PRs** (je ein frischer Sonnet-Thread): 1. Kern mit Stempel, Daten, Spieltags-Tick und Tests.
  2. Seite „Aufträge“ mit Fundliste, Kurzbericht und Anlegen. 3. Chefscout, Auto-Wunschliste, Inbox-Meldung,
  Transfermarkt-Marke. 4. KI-Aufträge, Gerüchte, Messung.
- **Stil:** eigene Komponente und eigenes CSS im Mockup-Stil, dritter Reiter der Scouting-Seite. Abgleich gegen das Mockup
  bei 1920×1080 und 2560×1440 am aktuellen Spielstand. Klassen in Klassenfarbe, alle Tabellen sortierbar, Gehalt groß je
  Saison und klein je Spieltag.
- **Nicht angefasst:** Eignungsmatrix, Wertung, Kaufentscheidung der KI (sie bekommt nur schärferes Wissen), Vorstand.

## 10. Selbst entschieden (kleine Fragen, dokumentiert)

- Die passiven Scouts entfallen zugunsten der Aufträge, statt beides nebeneinander zu pflegen.
- Fundliste höchstens 10 je Auftrag, „knapp daneben“ höchstens 5.
- Die Suche nach Rolle kommt erst, wenn die Rollen-Felder für alle Spieler gepflegt sind. Bis dahin ist die Kachel gesperrt.
- Vorlagen im Anlegen-Dialog: „Bedarf“, „Talente“, „Schnäppchen“ (füllen die vier Schritte vor).

## 11. Offene Fragen an Chris

1. **Kosten.** Aufträge kosten nichts extra, man zahlt nur das Office. Oder soll jeder laufende Auftrag eine kleine Gebühr
   je Spieltag kosten? **Empfehlung: nichts extra.** Die knappen Plätze sind die Entscheidung, eine Gebühr wäre nur
   Buchhaltung.
2. **Office Stufe 0.** Ohne Office gibt es keinen Auftrag. Oder soll jedes Team einen langsamen Gratis-Auftrag haben?
   **Empfehlung: keiner.** Stufe 1 kostet 6 C und einen Spieltag Bauzeit, das Gebäude braucht einen Grund.
3. **Spieler anderer Teams.** Darf ein Auftrag auch Spieler suchen, die bei anderen Teams unter Vertrag stehen?
   **Empfehlung: ja, als Schalter, Standard „nur freie Spieler“.** Die KI-Merkliste macht das heute schon.
4. **Gerüchte.** Darf der Suchbereich eines Teams als Gerücht in den Liga-News stehen, auch der eines Menschen?
   **Empfehlung: ja, für alle gleich, nur der Bereich.** Das gibt der Liga Leben und verrät nichts Entscheidendes.
5. **Automatik als Standard.** Chefscout und „beste Funde von selbst auf die Wunschliste“ von Anfang an eingeschaltet?
   **Empfehlung: beides an.** Wer nichts einstellt, bekommt trotzdem sinnvolle Funde, wer selbst sucht, überschreibt.

## Quellen zum Vorbild

- [How to use the new Recruitment Focus in FM23](https://footballmanager.com/node/700)
- [FM 26 Recruitment Hub: All New Features Explained](https://realsport101.com/article/fm-26-recruitment-hub-all-new-features-explained)
- [Football Manager 26: How to set up scouting](https://www.operationsports.com/football-manager-26-how-to-set-up-scouting)
