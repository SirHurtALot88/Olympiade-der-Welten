# Team-Seite im neuen Stil (Mockup 28.11.)

Mockup: `public/mockups/team-seite-modern-28-11.html` · Aufnahmen: `docs/design/mockups-28-11/team-*.jpg`
(1920×1080 und 2560×1440, dazu eine MacBook-Probe 1710×1112).

Anlass, Chris am 27.11.:

- „Squad depth chart muss auch noch ins neue design gehoben werden, bzw die ganze team seite und sie sollte ‚Team‘ heißen nicht Teams“
- „aber wenn es geht lass das mit den portraits und dem holo effekt so und die stats die man dort sieht finde ich auch gut und wichtig
  beim kader“
- „nur der MW soll quasi als MW und VK gezeigt werden mit grün oder roter diff von akt VK − MW. die änderung durch training im MW
  muss nicht mit rein!“

Das Mockup ist ein Entwurf zum Anschauen und Durchklicken. Gebaut wird erst nach Chris' „bau das“. Es baut auf dem Rahmen der Mockups
vom 24.11. auf (`public/mockups/modern-24-11/`) und löst den Kader-Reiter von `app/foundation/teams-v2/FoundationTeamsDetailPanel.tsx`
sowie die Depth-Chart aus `app/foundation/team-profile/TeamProfileNewLook.tsx` ab.

## 1. Was neu ist

### Die Seite heißt „Team“

In der Schiene und im Kopf steht „Team“. Die Seite öffnet auf dem eigenen Team (`activeManagerTeamId`). Reiter: **Kader · Depth Chart ·
Verträge · Transfers · Profil**. Die letzten drei bleiben so, wie sie im Mockup vom 24.11. stehen (`teams-modern-24-11.html`), die
Übersicht aller 32 Teams ist aus der Brotkrume erreichbar.

### Reiter Kader: Holo-Porträtkarten statt Tabelle

Die Karten füllen die ganze Fläche in zwei Reihen (sechs je Reihe, bei größeren Kadern sieben oder acht). Freie Plätze bis zum
Soll-Kader stehen als gestrichelte Felder da.

| Auf der Karte | Herkunft |
|---|---|
| Porträt als Vollbild, Klassenfarbe als Linie | wie heute (`FoundationPlayerPortraitCard`, `player-card-class-frame`) |
| Glanzrahmen Bronze / Silber / Gold / Diamant für Liga-Top 50 / 25 / 10 / 3 nach OVR | wie heute (`getPlayerStarTier`) |
| Holo-Schimmer für Gold und Diamant | wie heute (`is-star-holo`), dieselben Verläufe und Zeiten |
| Kader-Rang, Klasse mit Icon in Klassenfarbe, Rasse, Name | wie heute |
| OVR · PP · MVS in einer Zeile, je mit Liga-Rang und eigenem Stufenrahmen | wie heute |
| POW · SPE · MEN · SOC, darunter die Saison-PP der Achse | wie heute (zwei Zeilen zu einer Kachel je Achse zusammengezogen) |
| CA- und PO-Sterne | wie heute |
| Gehalt groß je Saison, klein je Spieltag · Restlaufzeit und Vertragsform | wie heute, Gehaltsregel vom 18.11. |
| **MW \| VK mit Differenz (VK − MW), grün über, rot unter Marktwert** | **neu**; die Trainingsänderung am MW ist raus |
| Form (Pfeil und Zahl), Moral (Gesicht in Farbe und Zahl), verletzt / müde | **neu auf der Karte** |
| **Verkaufen · Verlängern** | **neu als feste Knöpfe**; beide öffnen das Verhandlungsfenster |

Sortierbar über Knöpfe: OVR, PP Saison, MVS, Marktwert, VK − MW, Gehalt, Laufzeit. Der Umschalter „Karten | Liste“ führt zur
Tabellenansicht vom 24.11. Ein Klick auf die Karte öffnet das Spielerprofil. Im Kopf steht der Kaderwert als MW mit VK und Differenz.

### Reiter Depth Chart: vier Achsen, sechs Plätze, Einsatzplätze abgesetzt

- **Vier Tafeln** (Power, Speed, Mental, Social) mit je fünf Disziplinen; im Kopf jeder Tafel der Schnitt der besten 6 und der
  Liga-Rang der Achse (Rang 1 ist der beste).
- **Je Disziplin eine Reihe** mit den sechs besten einsetzbaren Spielern: Porträt, Eignung als Zahl, Name. Eine goldene Linie trennt
  die **Einsatzplätze** (so viele, wie die Disziplin Spieler braucht) von der **Bank**; Bankplätze sind gestrichelt.
- **Farben der Zahl:** ab 80 Hellblau (Chris' Entscheidung zur Elite-Stufe bleibt), ab 60 Grün (fähig), 45–59 Creme, darunter Rot.
  Daneben steht keine Notenstufe.
- **Engstellen:** hat eine Disziplin weniger fähige Spieler als Einsatzplätze, ist die Reihe rot markiert („2 / 4 fähig“); rechts
  steht die Liste aller Engstellen.
- **Verletzte** stehen nicht in der Reihe; die Zeile sagt „ohne Zynara (verl.)“. Müde Spieler tragen einen gelben Punkt.
- **Tragende Spieler:** je Spieler, auf wie vielen Einsatzplätzen er steht, in wie vielen Disziplinen er unter den besten 6 ist und
  wie hoch seine Belastung ist. Ein Klick auf einen Spieler (rechts oder in einer Reihe) hebt alle seine Plätze hervor und dimmt den
  Rest. So sieht man, was ein Ausfall oder ein Verkauf reißt.
- **Reihenfolge** der Reihen umschaltbar: Spielplan, Liga-Rang, Engstellen zuerst.

### Verkaufen und Verlängern: dasselbe Verhandlungsfenster

Beide Knöpfe öffnen das eine Fenster aus #1760 (`VerhandlungsTisch`), kein eigener Dialog. Das Mockup zeigt es in der vorhandenen
Vier-Spalten-Form: Spieler und Vertrag · Leistung · Angebot · Bedeutung.

- **Verlängern:** Forderung, Laufzeit 1–5 mit seinem Wunsch, Aufschlag bei kürzerer Laufzeit und Absage unter der Mindestlaufzeit
  (Laufzeit-Forderung vom 28.11.), Vertragsform, Gehalt je Saison der Laufzeit, Wirkung auf den Gehaltstopf.
- **Verkaufen:** VK und Abstand zum Marktwert, Angebote, Restgehalt zahlt der Verkäufer, ausgebbarer Anteil nach Vorstands-Quote,
  frei werdendes Gehalt, Kader danach und die Zahl der Einsatzplätze, die er hinterlässt (Sprung in den Depth Chart). Kein Riegel:
  Verkaufen ist immer erlaubt, das Fenster zeigt nur die Folgen.

## 2. Welche Daten es heute schon gibt

| Daten | Quelle |
|---|---|
| OVR, PP, MVS mit Rängen, Achsenwerte, Achsen-PP, CA/PO | `lib/foundation/player-portrait-stat-presets.ts`, `buildAxisPpsFromRating` |
| Star-Stufe und Holo | `lib/foundation/player-star-tier.ts` |
| Marktwert, Gehalt, Laufzeit, Vertragsform | Kader-Einträge (`getRosterEntryDisplayMarketValue`, `…Salary`, `contractShape`) |
| Form, Moral, Verletzung, Belastung | `playerFormState`, Moral, `Player.fatigue` |
| Depth Chart: beste sechs je Disziplin, Plätze, Schwelle 60, Elite ab 80 | `buildTeamDepthChart`, `groupDepthRowsByAxis`, `Discipline.playerCount` |
| Kaderstärke über die besten 6, Liga-Rang | vorhanden |
| Verhandlungsfenster mit Leistungsspalte und Laufzeit-Forderung | `app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx`, `lib/contracts/verhandlungs-info.ts` |

Im Mockup echt (Live-Abbild 24.11.): Kader, Werte, Eignung, PP, Form, Moral, Verletzung, Belastung, Marktwert, Gehalt, Laufzeit,
Plätze je Disziplin. Beispielwerte: VK, MVS, PP je Achse, Angebote, Laufzeit-Wunsch.

## 3. Was neu gerechnet oder gebaut werden müsste

1. **VK je Spieler als eine Zahl für die Karte.** Die Rechnung gibt es (Verkaufs-Einschätzung, `verkaufsAbwaegung`,
   Vertragswert); die Karte braucht sie für den ganzen Kader auf einmal, ohne dass jedes Mal ein Angebot gerechnet wird.
2. **„Tragende Spieler“:** Zahl der Einsatzplätze und Top-6-Plätze je Spieler, aus derselben Rangfolge wie der Depth Chart.
3. **Liga-Rang je Achse** (Schnitt der besten 6 über fünf Disziplinen).
4. **Fremde Teams:** Die Seite ist für das eigene Team entworfen. Für fremde Teams gilt der Scouting-Nebel (feste Stufen, Marktwert
   exakt, keine Knöpfe); das zeigt das Mockup vom 24.11. und ist hier nicht noch einmal gezeichnet.
5. **Mehrspieler:** aktives Team aus `activeManagerTeamId`, Verkaufen und Verlängern über die bestehenden Schreibwege hinter
   `authorizeServerRoomWrite`; sind Käufe/Verkäufe an die KI delegiert, zeigen die Knöpfe das an.

## 4. Offene Fragen an Chris

1. **Wohin mit der Übersicht aller 32 Teams?** Vorschlag: als „Liga“ aus der Brotkrume und über Ranks erreichbar, nicht mehr als
   erster Reiter. Oder soll sie ein eigener Eintrag in der Schiene werden?
2. **Karten oder Liste als Standard?** Das Mockup öffnet auf den Karten; die Tabelle vom 24.11. bleibt als „Liste“.
3. **Verlängern-Knopf außerhalb des letzten Vertragsjahres:** ausblenden oder grau mit Hinweis „erst im letzten Vertragsjahr“?
4. **Engstelle ab Eignung 60:** bei einem schwachen Kader sind fast alle Reihen rot (im Beispiel 17 von 20). Schwelle lassen oder
   gegen den Liga-Schnitt der Disziplin messen?
5. **Form und Moral auf der Karte:** willkommen, oder soll die Karte genau bei den heutigen Werten bleiben?
