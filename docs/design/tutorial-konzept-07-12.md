# Tutorial-Konzept (07.12.)

Chris, 07.12., wörtlich: „es wäre gut wenn du ein kleines tutorial konzept erstellst, wie man es kennt wo du zeigst was kann
und muss man auf den seiten klicken, was sind die auswirkungen mit rahmen oder hervorhebungen etc und natürlich möglichkeit
das zu skippen“.

Stand 13.12.: **gebaut** (Branch `claude/tutorial-bau-13-12`, Abschnitt „Bau-Stand 13.12.“ ganz unten). Die Schritttabelle unten ist der Entwurf vom 07.12.; maßgeblich sind `lib/tutorial/touren.ts` und die Abweichungen unten.

- Mockup: `public/mockups/tutorial-07-12.html` (klickbar; `?ansicht=start|tour|hilfe|ende`, `?schritt=1..15`, `?still=1`)
- Aufnahmen: `docs/design/tutorial-07-12/*.png`, je 15 Ansichten bei 1920×1080 und 2560×1440
- Die vier Seiten im Mockup (Budget-Gespräch, Draft-Brett, Einsatzliste, Gebäude) sind nur Kulisse für das Overlay. Verbindlich
  für die Seiten selbst bleiben deren eigene Mockups.

## 1. Aufbau

### Was der Spieler sieht

| Baustein | Aussehen | Zweck |
|---|---|---|
| Abdunkeln | ganze Seite auf rund ein Viertel Helligkeit, das Ziel bleibt hell | Blick auf genau ein Element |
| Rahmen **Musst du** | goldener Vollrahmen, pulsiert | Pflicht-Klick: ohne ihn geht die Saison nicht weiter |
| Rahmen **Kannst du** | gestrichelter Rahmen in Türkis, ruhig | freiwillig: Filter, Vergleich, Profil, Ausbau |
| Rahmen **Gut zu wissen** | dünne helle Linie, ruhig | nur lesen: Töpfe, Waage, Kosten |
| Sprechblase mit Pfeil | Marke (Musst du / Kannst du / Gut zu wissen), Kapitel, Titel, drei Zeilen | **Was ist das · Was tust du · Was bewirkt es** |
| Fuß der Blase | Punkteleiste, „4 von 15“, Zurück, Weiter | Schritt x/y |
| Abbruch | „Tour überspringen“, Häkchen „Tutorial nie wieder zeigen“, × zum Pausieren | jederzeit raus |
| Hilfe-Knopf „?“ | rund, im Regieband links neben dem gelben WEITER, mit Zahl der ungesehenen Touren | jederzeit wieder rein |
| Start-Fenster | „Tutorial starten / Später / Nie“, Legende der drei Rahmen, zehn Kapitel | einmal je Manager |
| Abschluss-Fenster | was erledigt wurde, Hinweis auf das „?“ | sauberes Ende |

Die drei Rahmen unterscheiden sich in Farbe, Strichart **und** Bewegung, damit der Unterschied auch ohne Farbsehen trägt.
Dieselbe Marke steht als Wort in der Blase.

### Wie sich Pflicht und Kann verhalten

- **Pflicht-Schritt:** Die Blase hat kein „Weiter“. Sie zeigt „Die Tour wartet auf deinen Klick ins goldene Feld“. Der Klick
  landet ganz normal auf der Seite (die Tour hört nur zu) und führt die Tour weiter. Daneben steht „Später“: die Tour geht
  weiter, die Aufgabe bleibt im Taktgeber offen. So hängt niemand fest, und das Spiel bleibt die einzige Stelle, die etwas
  erzwingt.
- **Kann-Schritt und Info-Schritt:** „Weiter“ reicht. Das Ziel bleibt anklickbar, der Klick wird nicht verlangt.
- Außerhalb des Ziels sind Klicks gesperrt, solange die Blase offen ist. Das verhindert, dass jemand mitten im Schritt die
  Seite verlässt.
- **Tasten:** Pfeil rechts oder Enter = Weiter, Pfeil links = Zurück, Esc = überspringen. **Die Leertaste schluckt das
  Overlay**, solange eine Blase offen ist, sonst würde der gelbe WEITER-Knopf die Seite unter der Tour wegziehen.

### Zwei Arten von Touren

1. **Erste-Saison-Tour:** eine durchgehende Führung in zehn Kapiteln entlang des echten Ablaufs, 30 Schritte. Sie läuft
   neben dem Spiel her: ein Kapitel wird fällig, sobald der Taktgeber den Spieler auf diese Seite schickt.
2. **Seiten-Touren:** drei bis sechs Schritte je Hauptseite, einmal beim ersten Besuch, falls die Erste-Saison-Tour diese
   Seite nicht schon gezeigt hat. Jederzeit über das „?“ wiederholbar.

„Später“ im Start-Fenster stellt die Erste-Saison-Tour zurück, die Seiten-Touren kommen trotzdem. „Nie“ schaltet beides ab;
das „?“ bleibt, damit man es sich anders überlegen kann.

## 2. Erste-Saison-Tour: 30 Schritte

Spalte **Ziel**: vorhandener `data-testid` aus dem Code (Stand `origin/main` 07.12.). **neu** heißt: das Element hat heute
keinen stabilen Anker und bekommt beim Bau ein `data-tutorial`-Attribut (siehe Technik). Art: **P** Pflicht, **K** Kann,
**I** Info. Die 15 fett nummerierten Schritte sind im Mockup klickbar.

### Kapitel 1 · Der rote Faden (Office)

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| **1** | I | `foundation-global-next-button` | Der gelbe Knopf führt dich | Der Knopf zeigt immer deinen nächsten Schritt in der Saison. Links daneben steht der ganze Ablauf. | Wenn du nicht weißt, wohin: Leertaste oder Klick auf den Knopf. | Du springst auf die Seite, auf der gerade etwas von dir gebraucht wird. Übersprungen wird dabei nichts. |
| 2 | I | `foundation-sidebar` | Alle Seiten links | Die Leiste mit allen Bereichen deines Vereins. Ein roter Punkt heißt: dort wartet etwas. | Mit der Maus drüberfahren, dann klappt sie auf. | Du kommst überall hin, auch ohne den gelben Knopf. |
| 3 | I | `office-vorstand` | Dein Vorstand | Der Vorstand gibt dir Geld und ein Saisonziel. Das Vertrauen zeigt, wie zufrieden er ist. | Ziel und Vertrauen merken. | Viel Vertrauen heißt mehr freigegebenes Budget. Wenig Vertrauen heißt weniger, Geldstrafen gibt es nie. |
| 4 | P | `office-zum-gespraech` | Zum Budget-Gespräch | Vor der Saison verhandelst du einmal mit dem Vorstand. | Klick auf „Zum Gespräch“. | Du kommst an den Verhandlungstisch. Ohne Unterschrift startet der Draft nicht. |

### Kapitel 2 · Budget-Gespräch

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| **5** | I | neu `budget.lage` | So viel Geld gibt dir der Vorstand | Vier Töpfe für die Saison: Ablösen, Gehälter, Gebäude und die Rücklage. | Nur lesen. Das ist der Vorschlag, bevor du verhandelst. | Mehr als im Topf steht, gibt der Vorstand später nicht frei. Die Kasse allein reicht nicht. |
| **6** | K | neu `budget.hebel` | Verhandeln: bitten und zusagen | Links deine Bitten um mehr Geld, rechts deine Zusagen an den Vorstand. | Haken setzen, bis unten „Zusage“ steht. Du kannst auch einfach den Vorschlag nehmen. | Jede Bitte kostet Punkte, jede Zusage bringt welche. Gebrochene Zusagen kosten später Vertrauen. |
| **7** | P | neu `budget.unterschreiben` | Unterschreiben | Die Vereinbarung für Saison 1, so wie sie im Spielstand stehen wird. | Klick auf „Unterschreiben“. | Die Töpfe gelten ab sofort. Der Draft startet erst, wenn alle Manager unterschrieben haben. |

### Kapitel 3 · Draft

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| 8 | P | `draft-startwahl-dialog` | Selbst picken oder picken lassen | Die Frage, ob du den Draft selbst spielst. | „Selbst picken“ wählen. Du kannst später jederzeit abgeben. | Wählst du die KI, pickt sie für dich nach deinem Budget. |
| **9** | I | `draft-top3-karte` | Du bist dran: drei Vorschläge | Die drei Spieler, die jetzt am besten in deinen Kader und dein Budget passen. | Eine Karte anklicken, um den Spieler vorzumerken. Oder im Brett selbst suchen. | Läuft die Uhr ab, pickt die KI für dich den ersten Vorschlag. |
| **10** | K | `draft-suche`, `draft-weitere-filter`, `draft-reiter-*` | Filtern und vergleichen | Suche, Klassenfarben, Disziplin und der Reiter Liga-Vergleich. | Zum Beispiel „Bezahlbar“ anklicken oder eine Spalte zum Sortieren. | Das Brett zeigt nur noch passende Spieler. An deinem Pick ändert das nichts. |
| 11 | K | `draft-zeile-profil` | Profil ansehen | Das ganze Spielerblatt: Attribute, Eignung je Disziplin, Vertragswunsch. | Auf „Profil“ in einer Zeile klicken. | Nichts wird gebucht. Du siehst nur mehr, bevor du dich festlegst. |
| **12** | I | neu `draft.geld` | Was der Pick kostet | Ablöse aus dem Transfertopf und das Gehalt je Saison aus dem Gehaltsrahmen. | Vor dem Pick kurz auf „Danach frei“ schauen. | Reicht der Topf nicht, ist der Knopf gesperrt und sagt dir, was fehlt. |
| **13** | P | `draft-picken` | Picken | Dein Zug im Draft. Der vorgemerkte Spieler steht auf dem Knopf. | Klick auf „… picken“. | Der Spieler ist sofort in deinem Kader, Ablöse und Gehalt sind gebucht. Dann ist das nächste Team dran. |
| 14 | K | `draft-tempo-3`, `draft-vor-zu-meinem-pick` | Vorspulen | Das Tempo der fremden Picks. | „Vor zu meinem Pick“ anklicken, wenn dir das Zuschauen zu lang dauert. | Die anderen Teams picken sofort durch. An ihren Picks ändert das Tempo nichts. |

### Kapitel 4 · Transfermarkt

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| 15 | I | `tm-geld` | Dein Geld auf dem Markt | Der Balken zeigt, was aus Transfertopf und Gehaltsrahmen noch frei ist. | Vor jedem Kauf hier schauen. | Über den Balken hinaus gibt der Vorstand nichts frei, auch wenn die Kasse voll ist. |
| 16 | K | `tm-zeile-verhandeln` | Einen Spieler kaufen | Der Verhandlungstisch: Ablöse, Gehalt, Laufzeit 1 bis 5 Saisons. | „Verhandeln“ in einer Zeile anklicken, Laufzeit wählen, bieten. | Kauf gebucht, Gehalt läuft jede Saison. Vorzeitig verlängern geht nicht. |
| 17 | K | `tm-verkaufen` | Verkaufen geht immer | Der Verkaufstisch für deine eigenen Spieler. | Spieler wählen, Erlös ansehen, bestätigen. | Geld kommt in die Kasse. Das Restgehalt zahlst du, und der Vorstand merkt sich gute und schlechte Geschäfte. |

### Kapitel 5 · Gebäude

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| **18** | K | `gebaeude-karten` | Deine Gebäude | Zwölf Gebäude. Jedes verbessert etwas Dauerhaftes: Training, Einnahmen, Scouting. | Eine Karte anklicken. Rechts steht dann, was der Ausbau kostet und bringt. | Ansehen kostet nichts. Gebaut wird erst mit dem Knopf rechts. |
| **19** | K | `gebaeude-tun` (dazu `gebaeude-freigabe`) | Ausbauen | Der Ausbau auf die nächste Stufe. Bezahlt wird aus dem Investitionstopf. | Erst prüfen, dann bestätigen. Oder es für diese Saison lassen. | Kosten gehen sofort ab, der Unterhalt steigt jede Saison. Geht nur vor dem ersten Spieltag-Ergebnis. |

### Kapitel 6 · Training

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| 20 | K | `training-plan` | Wer trainiert was | Jeder Spieler bekommt eine Ziel-Disziplin. | Disziplin je Spieler wählen oder den Vorschlag übernehmen (`training-plan-uebernehmen`). | Training wirkt nach jedem Spieltag. Verletzte trainieren nicht. |
| 21 | I | `training-vorlieben-kasten` | Lieblings-Disziplinen | Jeder Spieler mag in dieser Saison zwei Disziplinen und eine nicht. | Wenn es passt: Wünsche erfüllen. | Erfüllte Wünsche heben die Moral, ungeliebtes Training drückt sie. |

### Kapitel 7 · Taktik und Formkarten

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| **22** | P | `elm-feld` | Sechs Spieler je Disziplin setzen | Jeder Spieltag hat zwei Disziplinen. Für jede brauchst du sechs Spieler. | Spieler aus dem Kader auf einen freien Platz ziehen. | Nur gesetzte Spieler treten an. Die Zahl rechts ist ihr Wert in genau dieser Disziplin. |
| **23** | K | `elm-tab-karten` | Formkarten legen | Karten aus deiner Hand. Sie heben die Form eines Spielers für diesen Spieltag. | Karte auf einen gesetzten Spieler ziehen. Am besten in seiner Klassenfarbe. | Passt die Farbe, zählt die Karte doppelt. Gespielte Karten sind weg. |
| **24** | I | `elm-waage` | Die Waage: du gegen den Gegner | Dein Arenawert gegen den des Gegners, mit allem, was du gerade gesetzt hast. | Nach jedem Umstellen hier schauen, ob es besser geworden ist. | Die Waage ist eine Vorschau. Entschieden wird in der Arena. |
| **25** | P | neu `einsatz.bestaetigen` | Taktik bestätigen | Damit gibst du deine Einsatzliste für diesen Spieltag ab. | Klick auf „Taktik bestätigen“. | Die Arena kann starten. Bis zum Anpfiff darfst du noch umstellen und neu bestätigen. |

### Kapitel 8 · Arena

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| 26 | P | `arena-vorstellung-start` | Anpfiff | Der Vorraum: beide Aufstellungen nebeneinander. | „Start“ anklicken. Wer nicht zuschauen will, nimmt die Schnellwertung (`arena-vorstellung-quicksim`). | Die Disziplin läuft. Das Ergebnis ist bei beiden Wegen dasselbe. |
| 27 | I | `arena-regieleiste` | Die Regieleiste | Unten siehst du, welche Disziplin läuft und wie es steht. | Zuschauen. Die Tabelle dazu liegt hinter `oly-arena-live-knopf-tabelle`. | Nichts. Während des Spiels kannst du nichts mehr ändern. |

### Kapitel 9 · Ergebnis und Tabelle

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| 28 | I | `nds-tageswertung` | So lief dein Spieltag | Punkte je Disziplin, dein bester Spieler, wer heiß und wer kalt ist. | Auf Form und Moral schauen (`nds-form`, `nds-moral`). | Form und Moral gehen in den nächsten Spieltag mit. |
| 29 | I | `ssm-team` | Die Tabelle | Dein Platz in der Liga und der nächste Gegner. | Den Abstand zum Saisonziel merken. | Am Saisonende entscheidet der Platz über Prämien und das Vertrauen des Vorstands. |

### Kapitel 10 · Sponsoren und Ziele

| Nr | Art | Ziel | Titel | Was ist das | Was tust du | Was bewirkt es |
|---|---|---|---|---|---|---|
| 30 | P | `team-sponsor-choice` | Einen Sponsor wählen | Angebote mit Grundgeld und Bedingungen. | Ein Angebot wählen, vor dem ersten Spieltag. | Geld je Spieltag. Hältst du die Bedingung nicht, zahlt der Sponsor weniger. |

Danach das Abschluss-Fenster und der Schritt „Hier findest du alles wieder“ auf dem „?“ (im Mockup Schritt 15).

Kapitel 10 steht im Text am Ende, im Spiel liegt die Sponsorwahl vor dem ersten Spieltag. Die Tour zeigt jedes Kapitel dann,
wenn der Taktgeber dorthin führt. Die Reihenfolge der Kapitel ist also die des Taktgebers, nicht die der Liste.

## 3. Seiten-Touren (beim ersten Besuch, 3 bis 6 Schritte)

| Seite | Schritte | Inhalt (Ziel, Art) |
|---|---|---|
| Start / Office | 4 | `hm-hero` (I) · `hm-entscheidungen` (I: was heute ansteht) · `hm-kasse` (I) · `foundation-global-next-button` (I) |
| Office: Vorstand | 4 | `office-vorstand` (I) · `office-ziel-*` (I) · `office-praemien` (K) · `office-transfer-bilanz` (I) |
| Budget-Gespräch | 3 | Schritte 5 bis 7 |
| Draft | 5 | Schritte 9 bis 13 |
| Transfermarkt | 5 | `tm-geld` (I) · `tm-reiter-*` (K) · `tm-weitere-filter` (K) · `tm-zeile-verhandeln` (K) · `tm-verkaufen` (K) |
| Gebäude | 4 | `gebaeude-kpi-topf` (I) · `gebaeude-karten` (K) · `gebaeude-freigabe` (I) · `gebaeude-tun` (K) |
| Training | 4 | `training-plan` (K) · `training-vorlieben-kasten` (I) · `training-vorschau` (I) · `training-plan-uebernehmen` (K) |
| Taktik und Formkarten | 6 | `elm-kader` (I) · `elm-feld` (P) · `elm-tab-karten` (K) · `elm-tab-formmoral` (K) · `elm-waage` (I) · bestätigen (P) |
| Arena | 3 | `arena-vorstellung` (I) · `arena-vorstellung-start` (P) · `arena-regieleiste` (I) |
| Nach dem Spieltag | 3 | `nds-tageswertung` (I) · `nds-mvp` (I) · `nds-form` / `nds-moral` (I) |
| Saisonstand | 3 | `ssm-team` (I) · `ssm-naechster-gegner` (I) · `ssm-steht-auf-dem-spiel` (I) |
| Sponsoren | 3 | `team-sponsor-choice` (P, nur solange offen) · `sponsor-termin` (I) · `nl-sponsor-active-tracker` (I) |

Zusammen 47 Seiten-Schritte, davon 26 dieselben wie in der Erste-Saison-Tour (ein Text, zwei Verwendungen). Neu zu schreiben
sind also 21 kurze Texte.

## 4. Technik-Skizze (nicht gebaut)

### Speicherort des Fortschritts: im Spielstand, je Manager

**Empfehlung:** `seasonState.tutorialStand[ownerId]`, neben `teamControlSettings`, Schlüssel ist die Besitzer-ID (nicht das Team).

```ts
type TutorialStand = {
  ersteSaison: "offen" | "laeuft" | "spaeter" | "fertig" | "nie";
  ersteSaisonSchritt: string | null;   // Schritt-ID, nicht Nummer: übersteht umsortierte Touren
  gesehen: string[];                   // IDs der gesehenen Seiten-Touren
  seitenTouren: boolean;               // „Touren beim ersten Besuch zeigen“
};
```

Begründung:

- **Mehrspieler:** Chris, Franky und Ramona haben je einen eigenen Eintrag. Wer zwei Teams führt, sieht die Tour trotzdem nur
  einmal, weil der Schlüssel der Besitzer ist. Das aktive Team kommt wie überall aus `activeManagerTeamId`, nie `teams[0]`.
- **Reist mit:** Der Stand liegt auf dem Server, nicht im Browser. Chris am Monitor und am MacBook sieht dasselbe.
- **Ein Benutzerprofil außerhalb des Spielstands gibt es heute nicht** (`app/api/auth` kennt nur Login, Logout, Session). Dafür
  eine neue Ablage zu bauen wäre mehr Arbeit als das ganze Tutorial.
- **Schreibweg:** ein kleiner Endpunkt `POST /api/team-settings/tutorial` über `authorizeServerRoomWrite` mit
  `resolveAuthoritativeWriteOwnerId`. Der Server schreibt nur den Eintrag des angemeldeten Besitzers.
- **Kein Regel-Stempel:** Das Tutorial ist keine Spielregel, es ändert keine Rechnung. Deshalb kein `…Fuer(gameState)`-Modul und
  kein Rückweg-Schalter in der Wertung. Als Notbremse reicht ein Server-Schalter `OLY_TUTORIAL=aus`, der das Overlay nicht lädt.
- `localStorage` nur als Bequemlichkeit (zuletzt offene Blase), nie als Wahrheit.

Folge der Empfehlung: Bei einem **neuen Spiel** ist der Stand leer, das Start-Fenster käme wieder. Dazu offene Frage 1.

### Ziel-Elemente stabil ansprechen

- Jedes Ziel bekommt `data-tutorial="<seite>.<name>"` (zum Beispiel `budget.unterschreiben`). Vorhandene `data-testid` bleiben
  für Tests; das Tutorial liest sie nicht, damit ein umbenannter Test-Anker keine Tour bricht und umgekehrt.
- Wo heute schon ein `data-testid` sitzt (Tabellen oben), kommt das `data-tutorial` an dasselbe Element. Wirklich neu zu
  setzen sind die Anker im Budget-Gespräch (dort gibt es nur `budget-gespraech` am Rahmen), der Geld-Kasten im Draft und der
  Bestätigen-Knopf der Einsatzliste.
- Die Touren stehen als reine Daten in `lib/tutorial/touren.ts`: Tour-ID, Schritt-ID, Seite (`GameFlowView`), Ziel, Art,
  Texte, Delegations-Bereich. Kein Text in den Seiten selbst.
- **Wächter-Test:** Jeder Ziel-Anker aus `touren.ts` muss im Quelltext unter `app/foundation/` vorkommen. Wer beim Umbau einer
  Seite einen Anker löscht, bekommt einen roten Test statt einer stillen kaputten Tour.
- Fehlt ein Ziel zur Laufzeit trotzdem (zugeklappt, anderer Reiter, Liste leer), wartet der Schritt kurz und wird dann
  ausgelassen. Die Tour bleibt nie auf einem leeren Rahmen stehen.

### Zusammenspiel mit dem Flow-Controller

- Die Tour **liest** `GameFlowState` (`currentStep.stepId`, `targetView`), sie schreibt nichts hinein und ersetzt den Taktgeber
  nicht. Der gelbe Knopf bleibt die einzige Führung durchs Spiel.
- **Ein Schritt ist nur aktiv, wenn seine Seite offen ist** (Vergleich mit der offenen `GameFlowView`). Verlässt der Spieler
  die Seite, klappt die Blase zu und das „?“ zeigt „Erste-Saison-Tour fortsetzen“.
- Ein Kapitel wird fällig, wenn der Taktgeber den zugehörigen Schritt zum aktuellen macht (`draft`, `buy_players`,
  `choose_sponsor`, Taktik setzen, Arena starten und so weiter). So stimmt die Reihenfolge auch dann, wenn sich der Ablauf
  später ändert.
- **Pflicht-Schritte gelten als erledigt, wenn der Spielstand es sagt**, nicht wenn geklickt wurde: Budget gestempelt, Pick
  gebucht, Taktik bestätigt, Sponsor gewählt. Wer die Aufgabe schon erledigt hat, bekommt den Schritt nicht mehr.
- Die Leertaste gehört dem Spiel. Offene Blase: Leertaste tut nichts. Keine Blase: alles wie bisher.
- Vorfälle in fremden Teams lösen bei niemandem eine Tour aus; jede Tour hängt am angemeldeten Besitzer.

### Delegation

- Jeder Schritt trägt seinen Bereich aus `DELEGATION_BEREICHE` (`vorstand`, `draft`, `transfers`, `gebaeude`, `training`,
  `einsatzliste`, `sponsor`). Ist der Bereich für das aktive Team an die KI abgegeben (`isBereichDelegiert`), **lässt die Tour
  das Kapitel aus** und zählt es nicht mit.
- Für Ramona in der Halbautomatik (Draft und Transfers selbst, alles andere KI) bleiben damit der rote Faden, Draft und
  Transfermarkt, dazu Arena, Ergebnis und Tabelle: 16 statt 30 Schritte. Das Start-Fenster nennt die Zahl, die für diesen Manager gilt.
- Stellt jemand später einen Bereich auf „selbst“, kommt beim ersten Besuch die Seiten-Tour dieser Seite. Mehr braucht es
  nicht.
- Ein Spieltag wartet nie auf eine Tour. Das Overlay ist rein im Browser des Betrachters.

### Was das Tutorial nicht anfasst

- **Keine Wertung:** Das Overlay ist eine eigene Schicht über der Seite. Es liest den Spielstand, schreibt nur
  `tutorialStand`. In der Arena liegt es über dem HUD und greift nicht in die Engine; der Fingerabdruck der Wertung bleibt
  unberührt und wird beim Bau trotzdem einmal geprüft.
- **Keine neuen Assets:** Rahmen, Abdunkeln, Blase und Puls sind reines CSS. Keine PixelLab-Figur, keine Animation, keine
  Bestellung. Schriften: RaniraSeason für Titel, Barlow Condensed für alles andere.
- **Kein Eingriff in die Seiten** außer den `data-tutorial`-Attributen.

### Bauform

Eine Komponente `TutorialOverlay` im Shell (`app/foundation/shell/`), dazu der „?“-Knopf im Regieband. Das Loch im Dunkel ist
ein Element mit großem Schatten, vier unsichtbare Sperrflächen halten Klicks außerhalb ab. Die Blase sucht sich die Seite mit
Platz (rechts, links, unten, oben) und bleibt im Bild; bei Größenänderung wird neu gemessen. So macht es auch das Mockup.

## 5. Umfang in Bau-Etappen

| Etappe | Inhalt | Wer | Größe |
|---|---|---|---|
| 1 | Overlay-Kern: Abdunkeln, drei Rahmen, Blase, Tasten, „?“-Knopf mit Menü, Start- und Abschluss-Fenster, `tutorialStand` mit Schreibweg, Notbremse `OLY_TUTORIAL=aus` | Sonnet | mittel |
| 2 | `data-tutorial`-Anker auf allen Zielen, `lib/tutorial/touren.ts`, Wächter-Test, Erste-Saison-Tour Kapitel 1 bis 5 | Sonnet | mittel |
| 3 | Kapitel 6 bis 10, Anbindung an den Flow-Controller (Kapitel fällig, Pflicht erledigt laut Spielstand), Delegation | Sonnet | mittel |
| 4 | Seiten-Touren für zwölf Seiten, 21 neue Texte | Sonnet, Texte von Fable gegenlesen | klein |
| 5 | Abgleich gegen dieses Mockup bei 1920×1080 und 2560×1440 am echten Spielstand, Probe mit zwei Managern und einem delegierten Bereich, Fingerabdruck | Opus prüft | klein |

Etappe 1 und 2 zusammen ergeben schon ein spielbares Tutorial bis zu den Gebäuden. Jede Etappe ist ein eigener PR.

## 6. Offene Fragen an Chris

1. **„Nie“ bei einem neuen Spiel.** Der Stand liegt im Spielstand, bei einem neuen Spiel ist er leer.
   Empfehlung: Das Start-Fenster kommt bei einem neuen Spiel wieder, aber wer schon einmal „fertig“ oder „nie“ hatte, bekommt
   es klein („Tour noch einmal? Ja / Nein“) statt groß. Dafür wird der letzte Stand je Besitzer beim Anlegen des neuen Spiels
   übernommen.
2. **Blockiert ein Pflicht-Schritt?** Empfehlung: nein. „Später“ lässt die Tour weiterlaufen, das Spiel selbst hält über den
   Taktgeber ohnehin an, bis die Aufgabe erledigt ist. Eine zweite Sperre wäre doppelt.
3. **Laufende Spielstände.** Chris und Franky sind mitten in einer Saison. Empfehlung: kein Start-Fenster für laufende
   Spielstände, nur die Seiten-Touren beim nächsten Besuch und das „?“. Die Erste-Saison-Tour lässt sich dort von Hand starten.
4. **Tour in der Arena.** Empfehlung: nur der Vorraum und ein einziger Hinweis auf die Regieleiste. Während die Disziplin läuft,
   keine Blase, damit nichts das Spiel verdeckt.
5. **Wo sitzt das „?“.** Empfehlung: im Regieband direkt links neben dem gelben WEITER, auf jeder Seite an derselben Stelle.
   Alternative wäre ein Eintrag in der linken Leiste; den würde ein Neuling aber nicht finden.
6. **Ton.** Du-Form, kurze Sätze, keine Fachwörter ohne Erklärung. Passt das, oder soll der Vorstand als Figur sprechen
   („Der Vorstand: …“)? Empfehlung: neutral bleiben, das altert besser und passt zu allen Seiten.

## 7. Abgleich Mockup

Geprüft per Playwright bei 1920×1080 und 2560×1440 (deviceScaleFactor 1), alle 15 Ansichten: kein Seitenscroll, keine Blase
und kein Fenster außerhalb des Bildes, kein Text, der aus seinem Kasten ragt, die Blase verdeckt nie ihr Ziel. Alle Aufnahmen
einzeln angesehen.

| Aufnahme | Zeigt |
|---|---|
| `01-start` | Start-Fenster mit Legende der drei Rahmen, zehn Kapiteln, Starten / Später / Nie |
| `02-taktgeber-info` | Info-Rahmen am gelben WEITER |
| `03-budget-kann`, `04-budget-pflicht` | Budget-Gespräch: Hebel (gestrichelt), Unterschreiben (gold, wartet auf Klick) |
| `05-draft-info`, `06-draft-kann`, `07-draft-pflicht` | Draft: Top 3, Filter, Picken |
| `08-einsatz-pflicht`, `09-einsatz-formkarten-kann`, `10-einsatz-bestaetigen-pflicht` | Einsatzliste: Feld, Formkarten, Bestätigen |
| `11-gebaeude-kann`, `12-gebaeude-ausbau-kann` | Gebäude: Karten, Ausbau mit Freigabe |
| `13-hilfe-knopf`, `14-hilfe-menue` | „?“ als letzter Schritt und das offene Hilfe-Menü |
| `15-abschluss` | Abschluss-Fenster |

## Bau-Stand 13.12.

- **Code:** `lib/tutorial/` (Stand, Schalter, Touren, Logik), `app/foundation/tutorial/` (Overlay, Host, CSS), Route `app/api/team-settings/tutorial/route.ts`, Stand je Manager in `seasonState.tutorialStand[ownerId]` (Kaderschutz-Liste `SEASON_RECORDS_JE_BESITZER`). Tests: `tests/tutorial-stand.test.ts`, `tests/tutorial-route.test.ts`, `tests/tutorial-touren.test.ts` (Wächter: jedes Ziel-`data-testid` existiert im Quelltext).
- **Notbremse:** Server-Umgebung `OLY_TUTORIAL=aus` (compose + `.env`), zur Laufzeit über `GET /api/team-settings/tutorial`; nur Anzeige, keine Spielregel, kein Regel-Stempel, Wertung unberührt.
- **Schreiben nur je Kapitel/Tour** (`kapitel_fertig`, `tour_gesehen`, `start`, `spaeter`, `nie`, `fertig`, `seitentouren`, `zuruecksetzen`), der Fortschritt im Kapitel liegt nur im sessionStorage. Das Tutorial treibt nie den Taktgeber und blockiert nie einen Spieltag.
- **Abweichungen zum Entwurf:** Schritte hängen an der DOM-Präsenz ihres Ziels (nicht am `GameFlowState`); Pflichtschritte entfallen, wenn der Spielstand sie schon als erledigt zeigt (Budget, Einsatz bereit/abgegeben, Sponsor); Delegation (`isBereichDelegiert` = Voll KI) entfällt ebenfalls. Anker sind bestehende `data-testid`, neu nur `budget-lage`, `budget-hebel`, `budget-weg`, `budget-unterschreiben`. 36 Schritte in 10 Kapiteln plus Kapitel „Hilfe“, dazu 12 Seiten-Touren.
- **Geändert/weggelassen:** `training-plan` ersetzt durch die vier Trainings-Anker; `gebaeude-karten` wurde `gebaeude-liste`; `tm-zeile-verhandeln` wurde `tm-verhandeln-oeffnen`; `tm-verkaufen` wurde Reiter `tm-reiter-verkauf`; `draft-top3-karte`, `draft-zeile-profil`, `draft-tempo-3`, `elm-tab-formmoral` entfallen; `arena-regieleiste` entfällt (keine Blase in laufender Disziplin, Konzeptfrage 4); Nds/Saisonstand-Schritte verkürzt.
- **Start-Fenster** nur für frische Spiele (Saison 1, keine Ergebnisse, Spieltag höchstens 1); laufende Spielstände bekommen Seiten-Touren und das „?“ (links neben WEITER).
- **Aufnahmen:** `docs/design/tutorial-bau-13-12/` (1920×1080 und 2560×1440, am Abbild des Live-Spielstands).
