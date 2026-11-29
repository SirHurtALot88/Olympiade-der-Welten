# Team-Seite fertig bauen: Verträge, Transfers, Profil, Liga-Übersicht (29.11.)

Vorlage: `public/mockups/teams-modern-24-11.html`, Erklärung `docs/design/spieler-teams-modern-24-11.md` (Abschnitt 6a, Chris' Entscheidungen
vom 24.11., gehen allem vor), Bilder `docs/design/spieler-teams-modern-24-11/` 10 bis 19. Aufbau der Seite aus #1775 (`docs/design/team-seite-bau-28-11.md`).
Stand vorher: Kader und Depth Chart neu, Verträge und Transfers noch die alte Detailtafel, Profil ein Sprung ins alte Team-Profil, die Übersicht aller Teams
nur über die Ranks.

## 1. Was gebaut ist

| Teil | Datei |
|---|---|
| **Kopfzeile ohne zweiten Titel** (`.tsm-kopf`): Dachzeile, Reiter, Kennzahlen in EINER schmalen Zeile; Vorbild Spieler-Seite `.spm-kopf` und Spielplan `.spl-kopf` | `app/foundation/team-modern/TeamKopf.tsx`, `team-ansichten.css` |
| Reiter **Verträge** | `TeamVertraege.tsx` |
| Reiter **Transfers** (nur laufende Saison) | `TeamTransfers.tsx` |
| Reiter **Profil** (sechs Tafeln) | `TeamProfil.tsx` |
| Reservierter Platz für Medaillen, Medaillenspiegel, lange Historie (anderer Auftrag) | `TeamProfilAwardsPlatz.tsx` |
| **Alle Teams** (Liga-Übersicht, beide Ligen, sortierbar) | `TeamLiga.tsx` |
| Eigenständiges Profil (Sprung aus Saisonstand, Spielerliste, Ranks) mit demselben Kopf | `app/foundation/team-profile/TeamProfileClient.tsx` |
| Rechenstellen (rein, getestet) | `lib/foundation/team-seiten-ansichten.ts` |
| Verdrahtung | `FoundationTeamsViewHost.tsx`, `use-foundation-page-state.ts`, `use-foundation-shell-router-body-scope.tsx`, `FoundationShellRouterBody.tsx` |
| Tests | `tests/team-seiten-ansichten.test.ts` (Rechenstellen), `tests/team-seite-ansichten-struktur.test.ts` (Wächter), angepasst: `team-seite-struktur.test.ts`, `foundation-page-surfaces-contract.test.ts` |
| Aufnahmen | `scripts/screenshot-teams-seite-bau-29-11.ts` (`--paare` setzt Mockup und App zusammen) |

Reiter im Kopf: **Kader · Depth Chart · Verträge · Transfers · Profil · Alle Teams**. Der Teamname steht in der Dachzeile (`TEAM › LIGA 1 › NAME`, mit Stern der
Merkliste), das Wappen trägt die Shell. Kein zweites Wappen, kein zweiter Titel. Die Kopfzeile hat ein eigenes Klassenpräfix (`tsm-kopf`, `tsm-dach`).

### Verträge

Gehalt **groß je Saison, klein je Spieltag**, Restlaufzeit als Balken, Anteil am Gehalt, Vertragsform (ausgeschrieben), Marktwert, Verkaufspreis, **Netto bei Verkauf**
(Brutto minus offene Ablöse, klein die Differenz zum Marktwert). **Verlängern** öffnet das vorhandene Verhandlungsfenster (`openContractRenewalNegotiation` →
Verhandlungstisch), **Verkaufen** das vorhandene Verkaufsfenster (`openMarketSellModal`); beide Knöpfe nehmen Rechte und Phase aus `verlaengernStatus` / `verkaufenStatus`
(Verlängern nur im letzten Vertragsjahr, grau mit Hinweis; Verkaufen kennt keine Kadergrößen-Bremse). **Keine Rollen-Etiketten** (Entscheidung 7). Rechts „Wer läuft wann
aus“ (Zahl der Verträge je Ende, gebundene Gehälter je Saison aus dem Zahlplan) und „Zwei Budgets“ (`berechneVorstandBudgetStand`: Transfer- und Investitionstopf,
Gehaltstopf, Vertrauen und Freigabe, Vertragsmix). Ein Vertragsende ist ein ablösefreier Verkauf (Hinweis in der Kopfzeile der Tafel).
**Fremde Teams:** Laufzeiten und Marktwerte öffentlich; Gehalt je Spieler nur gescoutet exakt, sonst in Stufen zu 4 C je Saison (Nebel-Tabelle); statt der Budgets die
„Geld-Lage“: Kasse als **Spanne mit wechselnder Breite**, Gehälter je Saison in **10er-Schritten**, Vorstand nur hoch/mittel/niedrig, Marktwert des Kaders.

### Transfers

Nur die **laufende Saison** (Entscheidung 4), Quelle `gameState.transferHistory`: Zeitpunkt (Spieltag, Fenster oder Draft), Art, Spieler, Von/An, Ablöse, Gehalt, Laufzeit,
Marktwert heute, Wertänderung (Marktwert heute minus Marktwert beim Wechsel), PP der Saison, Weg. Rechts Bilanz (Summe genau dieser Zeilen), Top-Kauf, Top-Verkauf und
Transferbedarf (schwächste Disziplinen nach Liga-Rang aus der Rangmaschine der Kaderstärke). Ablösen und Wechsel sind öffentlich, deshalb gilt die Ansicht auch für fremde
Teams. Ältere Saisons stehen in der Transfer-Historie des Transfermarkts (Link unten).

### Profil

Sechs Tafeln: **Identität** (fünf Werte der Team-Matrix mit Balken, Wunsch-Anteil der vier Achsen gegen die Spieler im Kader), **Führung** (GM, Steuerung und Delegationsstufe,
Einfluss, Kaderziel, Kauf- und Aufstellungsstil, Kapitän mit „Wechseln“), **Vorstand** (eigenes Team: Vertrauen, Freigabe-Stufen, Ziele der Saison aus dem Office-Modell;
fremd nur grob), **Historie** (Platz, Punkte, PP gesamt mit Rang, Saisontabelle), **Rivalen & Verbündete** (aus den Teambeziehungen), **Fans, Arena & Sponsor**
(Fanbasis und Stimmung, Plätze, Auslastung, Sponsor-Name; eigenes Team zusätzlich Vertragsart, Hochrechnung, Laufzeit, Teammarke, Aushängeschild und die Knöpfe Sponsor,
Marketing, Finanzen). **Fremd:** Arena, Fans und Sponsor-Name öffentlich, Beträge nicht (Entscheidung 6). **Der Finanzwert steht nirgends** (Entscheidung 5).
**Platz für den anderen Auftrag** (Medaillen, Medaillenspiegel, lange Team-Historie, Branch `claude/awards-historie-bau-29-11`): `TeamProfilAwardsPlatz` unter der
Saisontabelle in der Tafel Historie; der andere Bau ersetzt nur den Inhalt dieser Datei und fasst `TeamProfil.tsx` nicht an.

### Alle Teams

Beide Ligen nebeneinander, je 16 Zeilen: Platz (grün 1 bis 4, rot die letzten vier), Wappen, Team mit Manager (Mensch oder GM-Typ der KI), Punkte, **Kaderstärke als Rang gegen
die eigene Liga und klein daneben gegen alle 32** (Rang 1 ist der beste), Kasse, Gehälter, Fans mit Stimmung, Arena mit Auslastung, Sponsor. Klick auf eine Spalte sortiert beide
Ligen (Rang 1 zuerst, Gleichstand nach Name, fehlende Werte immer hinten), Klick auf ein Team öffnet es (setzt es als gewähltes Team, Reiter Kader). Umschalter Beide Ligen, Liga 1,
Liga 2. Das eigene Team trägt „du“, menschliche Teams „Mensch“. **Nebel:** Kasse fremder Teams als Spanne mit wechselnder Breite (10 bis 30, je Team und Saison fest, Lage um
den wahren Wert wechselnd; `kasseSpanne`), Gehälter in 10er-Schritten, Arena, Fans und Sponsor-Name öffentlich, keine Beträge, kein Finanzwert.

## 2. Mehrspieler, Nebel, Rechte

- Das Betrachter-Team kommt aus `activeManagerTeamId` (`viewerTeamId`), Rechte aus `selectedTeamCanManage` (Team-Seite) bzw. `canManageTeamId` des gezeigten Teams
  (eigenständiges Profil, neu: `teamProfileCanManage`, `teamProfileControl`). Nirgends ein fester Name, `user_local` oder `teams[0]` (Wächter-Test).
- Knöpfe nur beim steuerbaren eigenen Team; Franky oder Ramona sehen ein Team von Chris wie ein fremdes (Spannen, Stufen, kein Budget).
- Schreibwege gibt es nur über die vorhandenen, autorisierten Fenster (Verhandlungstisch, Verkaufsfenster, Kapitänswahl) und den Merklisten-Stern wie bisher.
- Die Spannen für Kasse und Gehälter sind reine Anzeige im Browser; die wahren Werte liegen schon heute im Client-Spielstand. Wer den Nebel hart will (Server-seitig vergröbert),
  braucht einen Slice wie bei der Sponsor-Seite; das ist wie dort ein eigener Schritt.

## 3. Entscheidungen beim Bau

- **Der alte Pfad ist raus:** der Host rendert `FoundationTeamsDetailPanel` nicht mehr, `TeamProfileClient` rendert `TeamProfileNewLook` nicht mehr. Die Dateien selbst liegen noch
  im Repo, weil viele Quelltext-Tests (elf zur alten Teams-Seite, acht zum alten Profil, zwei exportierte Rechenfunktionen `groupDepthRowsByAxis`, `buildTeamAxisSummaries`) sie lesen;
  Entfernen samt Tests ist ein eigener Schritt wie schon in der Doku vom 28.11.
- **„Alle Teams“** ist ein Reiter der Team-Seite (nicht mehr die Brotkrume in die Ranks). Ein Klick auf ein Team wählt es wie der Picker „Aktives Team“.
- **Sponsor-Name aus dem Vertrag** (`seasonState.sponsorContractsByTeamId[team].name`), nicht aus der Sponsor-Übersicht: er gilt in beiden Sponsorsystemen und ist für alle 32 Teams billig.
- **Arena und Fans nur mit der Arena-Regel** (`arenaAktiv`): in einem Spielstand, dessen Saison noch mit dem alten Gebäude läuft, steht dort ehrlich „ab nächster Saison“ statt
  errechneter Zahlen, die nie gebucht werden.
- **Vorstand eigenes Team** über `buildOfficeModell` (dieselbe Rechenstelle wie das Office), nicht aus der Rohdatenbank.
- **Keine Rolle** („Stammspieler“, „Prospect“) irgendwo auf der Seite (Entscheidung 7).

## 4. Abgleich Mockup | App (drin / angepasst / fehlt)

Bildpaare: `docs/design/teams-seite-bau-29-11/paar-*.png` (oben Mockup, unten App), Einzelbilder `app-*-1920.png`, `app-*-2560.png`, `app-*-1710.png`.
Ansichten: vertraege, transfers, profil, liga, profil-solo (eigenständiges Profil), fremd-vertraege, fremd-transfers, fremd-profil, kader (Kopfzeile).
Messung je Bild: kein Seitenscroll, 0 JS-Fehler (Werte unten bei „Befund“).

**Befund:** 27 Aufnahmen (9 Ansichten x 1920x1080, 2560x1440, 1710x1112): kein Seitenscroll, kein Überlauf, 0 JS-Fehler. Daten: Wegwerf-Kopie des Live-Abbilds vom 28.11. (Saison 2, Spieltag 2);
für die Arena-Zahlen trägt die Kopie den Stempel „Arena an“ (der Live-Stand rechnet noch mit dem alten Gebäude), der Scouting-Nebel ist an. Beim Blick auf ein fremdes Team (Zero Heroes) stehen
Gehälter je Spieler als 4er-Stufen, Kasse und Gehälter als Spannen. Gefunden und behoben in der Schleife: doppelte Saisonbezeichnung „Season“, rohe Beziehungs-Codes, Vertragsform als Kürzel,
Wappen nur beim eigenen Team (lazy), Seitenscroll des eigenständigen Profils (+24 px), Überschrift in der falschen Schrift, **Nebel am gewählten statt am eigenen Team** (s. u.).

### Verträge
**Drin:** Gehalt groß/klein; Laufzeit als Balken mit „läuft aus“; Anteil am Gehalt; Vertragsform; Marktwert; Verkaufspreis; Netto bei Verkauf mit Differenz zum Marktwert; Verlängern
und Verkaufen (Fenster wie in der Kader-Karte); „Wer läuft wann aus“ mit gebundenen Gehältern je Saison; „Zwei Budgets“ mit Vorstand und Vertragsmix; „Finanzen öffnen“; Fußzeile mit
Erklärung; Sortieren je Spalte; Hinweis „Ablösefreier Verkauf“.
**Angepasst:** Anteil am **Gehalt** statt „Anteil am Gehaltstopf“ (der Topf ist eine Obergrenze, der Anteil gegen die Kadersumme ist die gebuchte Zahl); „Verkaufspreis“ statt „Kaufpreis“
(für das eigene Team ist es der Preis, den ein Käufer heute zahlt); Zahlplan statt linearer Gehälter in den Säulen; fremde Teams: Stufen zu 4 C je Saison und Geld-Lage (Entscheidung 5, Nebel-Tabelle).
**Fehlt:** Spalte „Forderung neu“ (keine geprüfte Rechenstelle für die Forderung bei Verlängerung außerhalb der Verhandlung, sie steht im Verhandlungstisch); Knopf „Anfragen“ bei
fremden Spielern (kein Schreibweg, der Transfermarkt ist der Weg); Kaufpreis fremder Spieler (nur eigene Verkaufspreise liegen vor); „Netto bei Verkauf: Beispiel“-Marke (die Zahl ist echt).

### Transfers
**Drin:** Zugänge und Abgänge der laufenden Saison mit Ablöse, Gehalt groß/klein, Laufzeit, Marktwert heute, Wertänderung, PP, Weg; Bilanz; Top-Kauf und Top-Verkauf; Transferbedarf nach
Liga-Rang; Link in die Markt-Historie; Sortieren.
**Angepasst:** „PP Saison“ statt „PP seither“ (Saisonsumme, keine Zählung ab dem Wechsel); Transferbedarf zeigt die fünf schwächsten Disziplinen mit Rang, ohne den Kauf-, Verkaufs- und
Vertragsstil des Managers (der steht im Profil, Tafel Führung).
**Fehlt:** nichts Wesentliches; der Knopf „Passende Spieler suchen“ führt in den Transfermarkt ohne Vorfilter.

### Profil
**Drin:** Identität (Matrix-Werte mit Wirkung, Wunsch-Achsen gegen Kader), Führung (GM, Steuerung, Einfluss, Kaderziel, Stil, Kapitän mit Wechseln), Vorstand (Vertrauen, Stufen, Ziele),
Historie (Platz, Punkte, Tabelle), Rivalen & Verbündete, Fans/Arena/Sponsor mit Sponsor-, Marketing- und Finanzen-Knopf.
**Angepasst:** der **Finanzwert fehlt bewusst** (Entscheidung 5, das Mockup zeigte ihn); „Thema“ der Identität fehlt (die Quelle `playerType` ist nur ein Kürzel, keine Beschreibung); Rivalen
mit Grund in Worten statt der Skala-Balken ohne Quelle; Sponsor mit Name, Vertragsart, Hochrechnung und Laufzeit statt „Sockel bis Spitze“ (diese Spanne liefert nur die Sponsor-Seite);
Kapitän-Wirkung als Moral-Puffer und Rivalitäts-Druck; Historie ohne Verlaufsgrafik und Medaillen-Kurs (Platz für den anderen Auftrag, s. o.).
**Fehlt:** Medaillen, Medaillen-Kurs, Trophäenschrank, Medaillenspiegel, Plätze 1/2/3/Top 5/Top 10, Markt-, Kassen- und Vermögensverlauf (ein anderer Auftrag baut sie in
`TeamProfilAwardsPlatz`); S-U-N (keine geprüfte Quelle je Saison in der Historie).

### Alle Teams
**Drin:** beide Ligen mit je 16 Teams, Platz grün/rot, Wappen, Manager, Punkte, Kaderstärke (Liga groß, alle 32 klein), Kasse (Spanne fremd), Fans mit Stimmung, Arena mit Auslastung,
Sponsor, sortierbar, Klick öffnet das Team, Umschalter Beide Ligen/Liga 1/Liga 2, „du“ und „Mensch“.
**Angepasst:** Gehälter als eigene Spalte (eigenes Team exakt, fremd 10er-Schritte); Kaderstärke ohne die Stufe „50–60“ daneben (die Zahl hinter dem Rang ist die Summe der besten sechs je
Disziplin, ihre Skala ist für eine Spalte nicht lesbar; der Rang trägt die Aussage); **Finanzwert-Spalte entfällt** (Entscheidung 5).
**Fehlt:** Trend der letzten fünf Spieltage und Platz-gegen-Start (keine gepflegte Zeitreihe je Team im Client-Spielstand; sie liegt nur im Feld-Rennen-Ledger der Saisonstand-Seite),
Reiter-Ansicht „Liga breit“ mit S-U-N, Verhältnis, Kadergröße, Verletzten, Ø Moral, Gehältern und Marktwert (die Spalten sind fremd verdeckt oder stehen schon im Saisonstand),
Rivalen- und Verbündeten-Zähler im Kopf.

### Kopf
**Drin:** Reiter, Kennzahlen (Kaderstärke mit Rang, Kaderwert mit VK, Gehälter groß/klein), Stern der Merkliste, Dachzeile. **Angepasst:** eine schmale Zeile statt Regieband mit Titel und
Wappen (Auftrag 1); „Kader n“ als Kennzahl fehlt (steht in der Tafel Kader).

## 4a. Fund: Nebel am gewählten Team

`viewerTeamId` ist das gewählte Team (Picker „Aktives Team“). Beim Blick auf ein fremdes Team war dessen Kader deshalb für den Nebel „eigen“ (Stufe 2, alles exakt). Neu: `meinTeamId`
(Host: das Team, das der angemeldete Besitzer steuert, `canOwnerManageTeam`) steuert Nebel und das „du“ der Liga-Übersicht; es wirkt auch im Kader und Depth Chart. Franky oder Ramona sehen ein
Team von Chris damit wie ein fremdes. Nicht angefasst: Kopf-Kennzahlen und Kader-Tafel, die weiter am Steuerrecht des gewählten Teams hängen.

## 5. Messung und Prüfung

- `npx tsc --noEmit -p tsconfig.next.json`: sauber.
- Neue Tests: Rechenstellen (Spannen, Auslauf, Transfers, Liga-Sortierung, Nebel), Struktur-Wächter (Kopf, kein BcHero, alte Ansichten raus, kein Finanzwert, keine Rollen, Platz für Awards).
- Quelltext-Wächter: 179 von 181 Dateien grün; rot nur `arena-kulisse-motor` (Chromium-Umgebung). Dabei einen Wächter nachgezogen (`teams-liste-vertraege-velo-look`).
- Wertungs-Fingerabdruck `--node`: GESAMT `aaad43ff834a`, identisch zum aktuellen main (Docs 28.11.); die Arbeit berührt keine Engine.
