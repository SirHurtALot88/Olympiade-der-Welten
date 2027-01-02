# Wirtschaft: Finanzen, KI-Kauf, Verträge, Sponsoren, Marketing, Arena-Einnahmen, Feier

Fachregeln aus der Wurzel-`CLAUDE.md`, wörtlich übernommen (Auslagerung 05.12.). Lesen: bei Änderungen an Geld, Käufen, Verträgen, Vorstand, Sponsoren, Marketing, Tickets, Medaillen, Saisonende-Feier.
Überholtes und Verlauf stehen in `docs/CLAUDE-ALT.md`.

**Stand 20.12.: Das neue Wirtschaftssystem der Welt (`docs/regeln/wirtschaftssystem-welt.md`, Entscheid Chris) ersetzt zwei Regeln dieser Datei: Vertragsende ist ablösefrei (nicht mehr „Verkaufswert“, Ausnahme erster Draft-Vertrag) und der Käufer übernimmt den Vertrag ab dem Wechsel (nicht mehr „Restgehalt zahlt der Verkäufer“). Beides ist seit W1 gebaut (Stempel `geldKreislauf`, Rückweg `OLY_GELD_KREISLAUF=alt`, `docs/regeln/wirtschaftssystem-welt.md`); ältere Spielstände rechnen bis zum nächsten Saisonwechsel noch alt. Im Zweifel gilt die neue Fachdatei.**

## Finanzen und KI-Kaufverhalten: feste Vorgaben (Chris, 18.11.)

- **Rücklage nach Finanzwert, nicht nach Geld.** „Reiche Teams behalten 15–25 %“ meint den **Finanzwert des Teams in der
  Team-Matrix (1–10)**: hoher Finanzwert behält auch in Saison 1 15–25 % des Budgets als Cash, niedriger 5–10 %.
- **Der alte Gehaltsdeckel (`OLY_SALARY_CEILING_V2`) bleibt aus** — „da haben die Teams dann nur Mist gekauft“. Kein
  neuer harter Gehaltsdeckel; die Orientierung am gepickten Sponsor läuft weich (Forecast mit Sponsor, Rücklage, Vorstand).
- **Der Vorstand verhängt keine Geldstrafen.** Bei ausbleibendem Erfolg gibt er weniger Budget frei: das Team darf bei
  Transfers nur auf X % seines verfügbaren Budgets zugreifen.
- **So wirkt die Freigabe (Chris, 18.11., „wie im Football Manager“):** Der Vorstand nimmt nichts weg — das Geld bleibt auf
  dem Konto, nur X % davon dürfen für Ablösen UND Gehälter (neue Verträge, Gehaltserhöhungen) ausgegeben werden. Die Sperre
  ist **hart**: ein Kauf oder Vertrag über dem freien Betrag ist nicht möglich (Mensch und KI gleich). **Verkaufserlöse sind im
  gemeinsamen Transferfenster voll frei** (Chris 18.11., Standard; `verkaufserloeseFreiAnteil` in
  `lib/market/transferfenster-gemeinsam.ts`, die Quote gilt nur für die Kasse zu Fensterbeginn). Nur mit
  `OLY_TRANSFERFENSTER_GEMEINSAM=0` gilt die alte Regel, dass auch die Erlöse unter die Quote fallen (bei 70 % von 20 C nur 14 C). Stufen nach Vertrauen (Chris, 18.11. abends): ab 7,5 → 100 %, Standard 90 % (ab 5), 80 % unter 5, 70 % unter 3, 50 % unter 1,5. Die Rücklage nach Finanzwert
  bleibt dagegen **weich** (Warnung, Vertrauensverlust).
- **Zwei Budgets wie im FM (Chris, 18.11.: „optisch und inhaltlich so bauen“):** Transfer-/Investitionstopf und
  Gehaltstopf, Konzept `docs/design/finanzkonzept-v2-budgets-18-11.md` (Abschnitt 12 = Entscheidungen). Festgelegt:
  - **Ab Saison 2 Rücklage nach Gehaltskosten (Chris, 18.11.):** `q(Finanzwert) x Jahresgehalt des Kaders auf Soll-Größe` statt Startbudget/Kasse + Kaderwert. Der Pflichtkader 8 ist nie gesperrt (Mensch und KI), Planer und Sperre rechnen mit derselben Zahl (`kaufRahmen`).
  - **Saison 1 (Stand 23.11., Stempel `toepfeS1`):** ab Saison 1 gelten beide Töpfe und die Vertrauensquote des Vorstands, Untergrenze
    **80 %** (`S1_QUOTE_UNTERGRENZE`, `lib/finance/vorstand-budgetfreigabe.ts`); die frühere Zeile „Quote für alle 100 %“ gilt nur noch für
    Spielstände ohne den Stempel. Die Draft-Rücklage nach Finanzwert ist **halb so hoch** wie üblich (mehr Spielraum beim Draft), voll erst ab
    Saison 2. Startbudgets und Sponsoren bleiben unverändert (Zusatzkasse der Kader-Regel: nächster Punkt).
  - **Kadergröße +2 (Chris, 29.11.: „ok dann mach +2 und +40 mio zum standard für alle teams das passt dann“):** Pflichtkader 8 → **10**, Team-Opt
    **+2**, Maximum 14 → **16**, Liga-Draft 18 Runden / 16 Picks / Mindestkader 10, dazu **+40 C Startkasse je Team** (nur die Kasse, nicht
    `team.budget`) und die Auffüll-Regel (der KI-Kaderplan füllt bis zum neuen Opt auf, nur aus Kasse über der Notrücklage; Planer und harte
    Sperre über dieselbe Zahl `kaufRahmen`). **Kein Ausgleich** des laufenden Fehlbetrags (ca. 12 C je Team und Saison), ausdrücklich nicht
    gewünscht. „Verkaufen ist immer erlaubt“ bleibt: keine Größenbremse auf Verkäufe. Regel im Spielstand (`seasonState.kaderRegel`,
    `lib/resolve/kader-regel.ts`, Abfrage nur `kaderRegelFuer`/`kaderPlusFuer`/`pflichtKaderFuer`): neues Spiel ab Saison 1, laufender
    Spielstand ab dem nächsten Saisonwechsel (dann einmalig +40 C je Team, Teams unter dem neuen Minimum kaufen im Fenster nach). Wo kein
    Spielstand zur Hand ist, steht die abgeleitete Kopie `kaderPlus` an Team und Identität (`withNormalizedTeamIdentityOverrides`).
    Rückweg `OLY_KADER_REGEL=alt` (neue Saisons), Notbremse `=aus-sofort`, nur Server; Messung: `OLY_MESS_KADER_PLUS=0|2|4` durch dieselbe
    Funktion. Doku `docs/design/kader-plus2-regel-29-11.md`.
  - **Gehaltstopf:** der Vorstand kürzt ihn höchstens auf **75 %** (nie 50 %); frei werdendes Gehalt eines verkauften
    Spielers fließt zu **100 %** in den Gehaltstopf zurück. Nur der Verkaufserlös unterliegt der Transfer-Quote.
  - **Gebäude** zahlen aus dem Transfer-/Investitionstopf, kein dritter Topf.
  - **„Alles auf eine Karte“** (gebaut, Finanzseite 18.11.): beantragt vom Menschen, gewollt von einem Top-Team oder vom
    Vorstand als Ziel gefordert — dann darf bis auf **5 % Puffer** alles ausgegeben werden. Dazu „Rücklage anzapfen“ (kostet
    Vertrauen). Regeln und Entscheidungen: `docs/design/finanzen-v2-seite-18-11.md`.
  - **Die Finanzseite** (`app/foundation/finances/FinanzenModern.tsx`, Mockup `public/mockups/finanzen-modern-18-11.html`) ist neu
    gebaut, die alte `FoundationFinancesNewLook` samt `.nl-fin-*` ist raus. **Gehälter stehen groß je Saison und klein je
    Spieltag** (Chris, 18.11.), Einheit C. Gebäude (Bau und Ausbau) zahlen aus dem Investitionstopf, Gehaltserhöhungen bei
    Verlängerungen aus dem Gehaltstopf, beides hart und für Mensch und KI gleich (`pruefeGebaeudeGegenVorstandFreigabe`,
    `pruefeVerlaengerungGegenVorstandFreigabe` in `lib/finance/vorstand-budgetfreigabe.ts`). Geschrieben wird nur über
    `POST /api/finance/vorstand` hinter `authorizeServerRoomWrite`.
- **Verkaufen ist immer erlaubt — keine Kadergrößen-Bremse (Chris, 24.11., „für immer“).** Ob ein Spieler geht (Verkauf,
  Vertragsende, Auflösung), entscheidet allein der Wert, nie Opt, Soll, Minimum oder Pflichtkader als Grenze; die Kadergröße
  steuert nur, wie viel danach nachgekauft wird. **Vertragsende (ÜBERHOLT durch Entscheid 20.12.: ablösefrei, siehe oben; Chris, 07.12., wörtlich: „vertragsende ist immer MIT verkaufswert dem
  aktuellen also dem MW*FAktor = VK“):** Läuft ein Vertrag aus bzw. wird ein Spieler freigegeben, bucht das Team den aktuellen
  Verkaufswert (Marktwert × Verkaufsfaktor) als Erlös, so wie der Code es heute tut; „ablösefrei“ gilt nicht mehr. Wer unter das Minimum verkauft, kauft im selben Fenster nach. Kein Agent baut
  wieder eine Größenbremse auf Verkäufe ein. **Ob verkauft wird, ist eine Kosten-Nutzen-Abwägung** (Angebot, Leistung, Ersatz,
  Gehalt, Kadertiefe als Belastung, Finanzierung), **kein fester Preisfaktor; Verkäufe unter Marktwert sind erlaubt** (Chris,
  24.11.; `verkaufsAbwaegung` in `lib/ai/organic-squad/utility.ts`, Stempel `wirtschaftsRegeln.verkaufSchwellen`, Doku
  `docs/design/verkauf-restgehalt-24-11.md` Abschnitte 8 bis 10). **Team-Blick (Chris, 25.11.): Verkauf und Nachkauf sind ein Plan**
  (Bilanz der Runde, Umbau „teuer verkaufen, mit dem Kaufplaner nachkaufen“ gegen Halten, Cash-Verkauf wenn knapp bei Kasse); **Kredit
  nach Risikobereitschaft** — wer das Geld hat, leiht nicht; fehlt es und verbessert der Kauf das Team, leihen mutige Teams eher,
  auch fuer einen Qualitaetstausch auf dem Ziel (Staerke-Gewinn in C groesser als die Zinsen, Doku Abschnitt 10.5).
- **Vertragswert und Laufzeit (Chris, 25.11.):** Kaufen, Verlängern, Halten, Verkaufen und Vertragsauflösung fragen eine Zahl, den
  Vertragswert W (`lib/contracts/vertragswert.ts`, Spielstand `vertragswert-spielstand.ts`): Nutzen minus Gehalt **nach echtem Jahresplan**
  (nicht linear) plus Fortsetzung, gewichtet nach der Erwartung besser/gleich/schlechter; er ersetzt die 0,9-Sperre. **Laufzeit 1–5 für
  jeden Spieler**, keine Sperre nach Rolle oder Rang; die **Formkarte zählt** (fehlende Klassenfarbe im Kader = Nutzen). **Restgehalt
  zahlt der Verkäufer** (ÜBERHOLT 20.12.: der Käufer übernimmt ab dem Wechsel), außer der Spieler bietet die Vertragsauflösung an. **Kein vorzeitiges Verlängern** (ÜBERHOLT 23.12.: `frueh-verlaengern.md`). **Keine Rollen-Etiketten**
  („Stammspieler/Nachwuchs“ ist raus, kein Ersatz). Rabatt nach Wunschlaufzeit unverändert. Stempel `wirtschaftsRegeln.vertragsPlan`,
  Rückweg `OLY_KI_VERTRAGSPLAN=aus` / `aus-sofort`. Doku `docs/design/vertragswert-bau-25-11.md`.
- **Kaderstärke** wird überall über die **besten 6** gerechnet, nicht über die Einsatzplätze — sonst zu genau, sie würde das
  Ergebnis spoilern (Chris, 18.11.).

- **Test- und Messläufe ohne menschliches Team:** 32 KI-Teams von Anfang an, nicht ein Preset mit menschlichem Team, das
  nachträglich auf KI umgestellt wird (sonst fehlt diesem Team z. B. der Sponsor, Messung 18.11.).
- **Gehaltsanzeige (Chris, 18.11.):** Wo ein Gehalt in Saison- und Spieltagswert gezeigt wird, steht **groß das Gehalt je
  Saison, klein darunter das je Spieltag.** Nie umgekehrt, nie gleich groß nebeneinander.
- **Freies Gehaltsgeld (22.12.):** jede Anzeige (Markt, Kopfzeile, Finanzen, Team) liest `lib/finance/gehaltsgeld.ts`; „frei“ ist die
  Zahl der Kaufsperre, das Budget steht ohne den Zuschlag für Kaderplätze, der wird daneben erklärt. Nie selbst `gesamt − ausgegeben` rechnen.
- Gesamtkonzept: `docs/design/finanzkonzept-v2-18-11.md` (Chris: „gefällt mir sehr gut … genau so einbauen, nicht integrieren“).

## Startdraft: Gehalt als Wunsch des Vorstands (Chris, 24.12.)

„für H-T und co verstehe ich das aber zeigen würde ich es aktiv nicht sondern erstmal den 45,6 als wunsch vom vorstand mit hiwneis dass es in S1 kein harter lock ist oder so?“

- Im Startdraft mit gemeinsamer Kasse zeigen alle Seiten nur den Wunsch (`gehaltsWunschFuer`, `lib/finance/liga-geld.ts`), nie „höchstens möglich“ und nie den Startgeld-Faktor. Darüber wird gewarnt, nicht gesperrt. Gerechnet wird wie bisher.

## Budgetgespräch mit vier Hebeln (Chris, 07.12. und 13.12.)

Wortlaut 07.12.: „grundidee und umsetzung geil, wünsche mir nur ggf. noch mehr optionen zum balancieren wenn möglich? Mockup? 3-4 spalten / einstellungen wären gut und dann sonderantrag als kleines extra feld kompakter“; „du kannst auch noch mehr optionen je spalte freigeben also zb 110% und 70% etc.“ 13.12.: „Das Budgetgespräch soll auch verbessert werden.“
Vier Hebel (Ambition 50–110 %, Rücklage, Gehaltsrahmen, Investitionen), Stempel `seasonState.budgetHebel`, Rückweg `OLY_BUDGET_HEBEL=alt`/`alt-sofort`. Kein Deckel, keine Geldstrafe, Sperre hart für Mensch und KI; Rücklage und Gehaltsrahmen weich. Details `docs/design/budget-gespraech-hebel-bau-13-12.md`.

## Vorstand: Transfer-Bilanz (Chris, 07.12.)

Anlass, Chris am 07.12., wörtlich: „kennst du das spiel football executive 27? Das hat ein paar coole features wie zb dass nach der Saisonhälfte wenn ein neuer transfer im team is dieser quasi bewertet wird und gezeigt wird er hatte x einsätze hat y tore gemacht etc, das könnten wir doch mit nem neuen Spieler und den PPs etc auch machen, ne bewertung vom vorstand vom Transfer quasi“.
**Freigabe, wörtlich (07.12.):** „bau das, 1 ja 2 ja schon buchen 3 ja 4 ja 5 ja. Du kannst das mockup umsetzen + review und ggf verbesserungen direkt umsetzen“. Die fünf Punkte (Doku `docs/design/transfer-bilanz-bau-07-12.md`):
1. **Die Bilanz wirkt aufs Vorstands-Vertrauen, klein: höchstens ±0,30 je Saison.** Nie Geldstrafe, nie Verkaufssperre, keine Kadergrößen-Bremse (Verkaufen bleibt immer erlaubt, ein Verkauf löscht das Urteil nicht).
2. **Die Halbzeit wird schon gebucht** (nach Spieltag 10, höchstens ±0,15); das Saisonende (nach Spieltag 20) ersetzt das Halbzeit-Urteil und bucht die Differenz bis zur Saison-Summe ±0,30.
3. **Gewichte je Vorstandscharakter** (Leistung / Preis-Leistung / Wertentwicklung / Einsatz): Antreiber 55/15/10/20, Kaufmann 40/25/20/15, Kassenwart 30/30/30/10.
4. **Saison 1: der Draft zählt als Transferphase, anzeigen ja, Vertrauen nein.**
5. **Andere Teams sehen den Rang der Transferphase, keine Einzelurteile.**
Technik: Stempel `seasonState.transferBilanzRegel` (`lib/resolve/transfer-bilanz-regel.ts`, nie die Variable abfragen), Rückweg `OLY_TRANSFER_BILANZ=aus` (ab dem nächsten gewerteten Spieltag keine Wirkung, die Bilanz bleibt Anzeige), Notbremse `=aus-sofort` (nichts mehr rechnen, buchen, zeigen), neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Rechnung `lib/board/transfer-bilanz.ts`, Datensatz `seasonState.transferBilanzen` (gezeigt = gebucht), Wirkung als Vorstandsziel `vorstand-transfer-bilanz` (nur Vertrauens-Delta, `lib/board/transfer-bilanz-ziel.ts`).

## Arena-Einnahmen und Medaillen (Chris, 22.11.)

Platzarten Steh/Sitz/Loge (Grundarena 4.000), Tageskasse je Heimspiel, Dauerkarten (Rabatt 25 %), Ausbau von Hand (Steh +1.000, Sitz +1.000, Loge +100;
Obergrenzen 15.000 / 10.000 / 1.200) aus dem Investitionstopf, harte Vorstands-Freigabe, KI nach denselben Regeln. Disziplin-Medaillen und Farb-Meister am Saisonende,
bezahlt aus dem Rangprämien-Topf. Regeln im Spielstand (`seasonState.arenaRegel`, `medaillenRegel`; Abfrage nur `arenaAktiv` / `medaillenAktiv`), Rückweg `OLY_ARENA=aus` /
`OLY_MEDAILLEN=aus` (`aus-sofort` = Notbremse), nur Server. Bau, Messung, Abbildung des alten Gebäudes: `docs/design/arena-tickets-medaillen-22-11.md`.

## Start-Stadion und Start-Fanbasis je Team (Chris, 18.12., Einnahmen-Konzept Teil A)

Stadion (Steh/Sitz/Loge) und Start-Fanbasis sind zwei getrennte Zahlen je Team und stehen in `data/source/team-arena-start.json` (40 Teams, Lesen und Rückfall in `lib/arena/arena-start-tabelle.ts`, Einbau in `neuerArenaStand`); die Würfel-Formel (`startStadionFuer`, `fanbasisStart`) bleibt als Rückfall für ein Team ohne Eintrag. Chris (18.12.): Traditionsteams größer (Mavericks, Golden Gladiators +2.000, übrige Dynastie +1.000), Hostile Takeover großes Stadion bei kaum Fans, Black Panthers Elite (Fanbasis +15 %), Royal Court 5 % Adelslogen. Stempel `seasonState.arenaStart` „neu“ (`lib/resolve/arena-start.ts`, Abfrage nur `arenaStartFuer`/`arenaStartTabelleFuer`), **nur neue Spiele**: ein laufender Spielstand bleibt in der laufenden Saison „alt“, und wo ein Arena-Stand schon gespeichert ist, ändert die Regel nichts. Rückweg `OLY_ARENA_START=alt` (Notbremse `aus-sofort`, wirkt gleich), nur Server. Wächter `tests/arena-start-tabelle.test.ts` (Liga 1 mindestens 7.000, Liga 2 nie größer, H-T = 7.000 als Grenze). Doku `docs/design/arena-start-18-12.md`. Teil B (Sponsor-Schlüssel nach Bedarf, Marketing nach Fan-Index, Fan Shop) ist noch nicht gebaut.

**Spreizung (Chris, 24.12.):** neue Spiele starten mit rund 5.500 bis 42.000 Plätzen, Rangfolge aus der Team-Geschichte, Ticketgeld je Liga unverändert (Spalte `weit` derselben Datei, Maßstab 2,5, Stempel `arenaSpreizung`, Rückweg `OLY_ARENA_SPREIZUNG=alt`): `arena-start-spreizung.md`.

## Bauzeit für Gebäude (Chris, 07.12.)

Chris (07.12., wörtlich): „bitte bei den gebäuden noch eine bauzeit mit einbauen je höher die stufe desto länger dauert es“. Entscheidungen des PM (Doku `docs/design/bauzeit-07-12.md`):
- **Bauzeit in gebuchten Spieltagen je Zielstufe: Stufe 1 = 1, Stufe 2 = 2, Stufe 3 = 3, Stufe 4 = 5, Stufe 5 = 7** (`BAUZEIT_SPIELTAGE`, eine Stelle: `lib/facilities/bauzeit-tabelle.ts`).
- **Bezahlt wird beim Baubeginn** (Investitionstopf, harte Vorstands-Freigabe unverändert). **Wirkung, Unterhalt, Einnahmen und Zustand der neuen Stufe gelten erst ab Fertigstellung**; bis dahin wirkt die alte Stufe (der Bestand `teamFacilities` bleibt unverändert, nur `seasonState.gebaeudeBauten` hält den Bau).
- **Je Gebäude höchstens ein Ausbau gleichzeitig** (auch kein Rückbau währenddessen), verschiedene Gebäude bauen parallel. Fertig wird beim Buchen des Spieltags, an dem die Zeit abläuft (`schliesseBauzeitAb` im Spieltags-Buchen); der Bau läuft über den Saisonwechsel weiter. Kein Abbrechen, kein Geld zurück. Rückbau gilt nur für fertige Stufen.
- **Arena-Ausbauten (Steh, Sitz, Loge) haben keine Bauzeit** (offene Frage an Chris).
- **KI wie Mensch:** ein Bau je Gebäude; mitten in der Saison baut die KI nur, was vor dem letzten Spieltag fertig wird (`bauzeitPasstInSaison`); Preseason immer.
- **Regel-Stempel** `seasonState.bauzeitRegel` (`lib/resolve/bauzeit-regel.ts`, Abfrage nur `bauzeitWirktFuer`/`bauzeitRegelFuer`). Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten gewerteten Spieltag; Bauten vor dem Stempel waren sofort fertig. Rückweg `OLY_BAUZEIT=aus` (ab nächstem gewerteten Spieltag sofort fertig; laufende Bauten werden beim nächsten Buchen fertig), Notbremse `aus-sofort`; nur Server (compose + `.env.example`).
- **Gezeigt = gebucht:** Seite „Gebäude“, Vorschau und Buchung lesen `facility-bauzeit.ts`. Postfach: bei Fertigstellung ein Ereignis `facility_build_completed` (Meldung „… fertiggestellt“ über die vorhandene Gebäude-Ereignisliste).

## Vorstand: Kassensturz und Baufreigabe (Chris, 13.12.)

Chris (13.12., wörtlich): „wenn ein team gut wirtschaftet über die season und der forecast auch gut aussieht kann der vorstand auch cash freigeben für gebäude etc.“ Konzept `docs/design/vorstand-baufreigabe-konzept-13-12.md`, Bau `docs/design/vorstand-baufreigabe-bau-13-12.md`. Antworten (13.12. 21:56): Menschen dürfen auch zwischen den Spieltagen bauen; Höhe = Vorstands-Quote vom Erwirtschafteten (erstmal, Messung gegen halben Anteil); jedes Team im Plus bekommt anteilig etwas, keine Hürde; gilt im laufenden Spielstand schon ab dem nächsten Termin; KI-Bitten dürfen, müssen nicht.
- **Kassensturz nach Spieltag 5, 10, 15** (je volles Viertel, nicht nach dem letzten): Freigabe = Quote × min(Erwirtschaftet, Spielraum) − schon Freigegebenes, nur für **Gebäude und Arena**, nie für Ablösen oder Gehälter. Bedingungen: Plus seit Saisonbeginn, Kasse über Sicherheitsboden, kein Kredit dieser Saison, Prognose-Endkasse über dem Sicherheitsboden der nächsten Saison, keine Sparauflage. **Der Vorstand nimmt nie etwas weg und straft nie mit Geld; kein Gummiband** (Maß ist allein das eigene Ergebnis). Einmal freigegeben bleibt freigegeben, Nicht-Verbautes verfällt als Freigabe mit der Saison (Geld bleibt in der Kasse).
- **Zahlweg:** Gebäude und Arena zahlen zuerst aus der Baufreigabe (nur Bauten NACH der ersten Freigabe, nie rückwirkend), dann aus dem Investitionstopf; bezahlt wird beim Baubeginn; ein Bau aus der Baufreigabe drückt die Kasse nie unter den Sicherheitsboden. Eine Rechnung für Buchung, Vorschau und KI: `lib/finance/vorstand-baufreigabe-kassensturz.ts` (`rechneKassensturz`), Zustand `seasonState.vorstandBudget[team].baufreigabe`.
- **Bauen in der Saison:** `facility_build` (Bau und Ausbau) ist mit der Regel auch zwischen den Spieltagen offen, nicht in der Saisonabrechnung; Wartung und Rückbau bleiben im Management-Fenster (`facility_apply`).
- **KI:** direkt nach dem Kassensturz baut jedes KI-Team (und jedes Menschen-Team mit delegiertem Bereich Gebäude) höchstens eine Stufe aus der Baufreigabe (`lib/ai/ai-baufreigabe-bau-service.ts`), nur was vor dem letzten Spieltag fertig wird, mit Merklisten-Zielen höchstens die Hälfte der Saison-Freigabe.
- **Stempel** `seasonState.vorstandBaufreigabe` (`lib/resolve/vorstand-baufreigabe.ts`, Abfrage nur `baufreigabeWirktFuer`). **Abweichung vom üblichen Muster (Chris, Antwort 4):** ein laufender Spielstand bekommt die Regel ab dem nächsten gewerteten Spieltag, nicht erst ab dem Saisonwechsel; ein schon vergangener Termin wird nie nachgeholt. Rückweg `OLY_VORSTAND_BAUFREIGABE=alt`/`aus`, Notbremse `aus-sofort`; nur Server.
- **Noch offen (PR 2):** die Bitten „Baubudget“ und „Transferbudget vormerken“ im Vorstandsgespräch (Preis je Vorstands-Typ, Konzept Abschnitt 4).

## Sponsoren: Liga-Topf und Saisonfaktor (Chris, 22./23.11., gebaut 24.11.)

Der Sponsor-Topf wird aus den Kosten der Liga gerechnet, nicht fest vorgegeben: `Topf = Saisonfaktor × (Betriebsteil + Kader-Ersatz)`
mit Bremse ±15 %, Übertrag und Liga-Wert-Korrektur. **Abnahme (Chris): bei Faktor 1,00 und allen Teams auf Erwartungsrang bleibt
der Liga-Wert (Σ Kasse + Σ Kaderwert) je Saison innerhalb ±3 %.** Tickets, Marketing und Medaillen verdrängen den Topf. Verteilt wird
nach dem eingefrorenen Erwartungsrang (derselbe Anker wie beim Vorstand) plus Passung 0,95–1,05 (Beliebtheit, Treue in Saisons; keine
Seltenheitsstufen mehr), dazu ein Leistungsteil mit Liga-Summe 0, drei Vertragsarten (Fest/Leistung/Prämie), zwei Farb-Partner (ersetzen
den Farb-Meister) und höchstens zwei Sponsorentermine je Saison (unbeantwortet entscheidet die KI). Konstanten in
`lib/sponsors/sponsor-topf-modell.ts` (`SPONSOR_TOPF`), Regel im Spielstand `seasonState.sponsorRegel` (Abfrage nur über
`sponsorRegelFuer`/`sponsorTopfAktiv`, `lib/resolve/sponsor-regel.ts`): neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten
Saisonwechsel. Rückweg `OLY_SPONSOR_REGEL=aus` / `aus-sofort` (Chris 24.11.: bewusst nicht in compose eingetragen). Vorstands-Freigabe und
Kreditprüfung lesen die reine Sponsor-Erwartung, nur die KI-Kaufplanung rechnet die verdrängten Einnahmen mit. Anzeige
`app/foundation/sponsors-v2/` über `baueSponsorUebersicht` (gezeigt = gebucht; fremde Erwartungsränge und Kosten im Scouting-Nebel,
schon auf dem Server vergröbert). Doku: `docs/design/sponsoren-rework-22-11.md`, `docs/design/sponsoren-rework-bau-24-11.md`,
`docs/design/sponsoren-seite-24-11.md`.

### Sponsoren mit Sternen (Chris, 07.12., gebaut 07.12.)

Freigabe Chris, 07.12., wörtlich: „sponsorkonzept bitte bauen“. Die 15 offenen Fragen des Konzepts hat Chris nicht einzeln beantwortet: **es gelten die
Empfehlungen des Konzepts** (`docs/design/sponsoren-sterne-konzept-07-12.md`, Abschnitt 9). Damit gilt ab der Sterne-Regel:

- **Sterne statt „keine Seltenheitsstufen“:** jede der 200 Dachmarken hat fest (nicht gewürfelt) 1 bis 5 Sterne, eine Hausfarbe und einen Blick
  (`lib/sponsors/sponsor-marken-sterne.ts`, erzeugt von `scripts/erzeuge-sponsor-sterne-tabellen.ts`). Sterne verteilen den Liga-Topf nur um
  (Sternfaktor −6 / −3 / 0 / +3 / +6 % an Stelle der Passung, normiert je Liga), der Marktgrößen-Term entfällt. Nicht jede Marke bietet jede
  Vertragsart (1 Stern nur Fest, 4 und 5 Sterne kein Fest).
- **Sponsor-Ruf** entscheidet, welche Sterne anklopfen: Saison 1 Philosophie (Beliebtheit 70 %, Ambition 30 %, nach GM), ab Saison 2 Erfolg 30,
  Werbewert 25, Beliebtheit 20, Ruhm 15, Verlässlichkeit 10; Stufe nach dem Platz in der eigenen Liga (2 / 3 / 6 / 3 / 2 je 16). Drei Angebote:
  sicher, eigene Stufe, Griff nach oben.
- **Angebote nach Ruf ausgelost (Chris, 23.12., Stempel `sponsorLos`).** Wörtlich: „Ich würde sagen, das hängt ja wirklich am Ruf ab. Ich würde nicht sagen,
  du bekommst 1 drunter, 1 auf deinem Level und 1 drüber, sondern die 3 sind random in einem gewissen Bereich. Und selbst als kleines Team hast du quasi eine
  Chance, einen 5-Sterne-Sponsor zu bekommen, die ist aber sehr gering. Die Chance hängt dann ab von deinem Ruf.“ Die drei festen Stufen oben entfallen damit:
  jedes Angebot wird einzeln nach der Ruf-Stufe gezogen. Tabelle an EINER Stelle (`SPONSOR_LOS_CHANCEN`, `lib/sponsors/sponsor-sterne-modell.ts`), in Prozent
  je Angebot für 1 bis 5 Sterne: Stufe 1 = 55/30/10/4/1, Stufe 2 = 25/40/25/7/3, Stufe 3 = 9/23/40/20/8, Stufe 4 = 3/8/25/44/20, Stufe 5 = 1/4/17/43/35.
  Fest je Spiel, Saison und Team (Neuladen ändert nichts, jedes neue Spiel zieht anders), drei verschiedene Marken, Mensch und KI gleich. Der bisherige
  Sponsor kommt nur zurück, wenn seine Sternzahl gezogen wird. Vor dem Stichtag plant der Topf die Ziel-Reserve mit dem erwarteten Ziel-Höchstbetrag.
  Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel; Rückweg `OLY_SPONSOR_LOS=alt` (wirkt ab der nächsten Saison).
- **Fest / Leistung / Prämie:** Fest 0,98 × G ohne Rangwirkung; Leistung 3 % von G je Platz gegen den Zielrang, höchstens 4 Plätze; Prämie
  Garantie 0,85 × G plus drei Prämien-Marken. Wagniszuschlag 0,98 / 1,00 / 1,02 ist topfneutral. Je Spieltag wird **nur die Garantie** gebucht,
  Prämien, Platzgeld, Ziel und Farben am Saisonende. **Vorstand, Kreditprüfung und KI-Kaufplanung planen nur mit der Garantie.**
- **Ziel = reiner Bonus** (bis 4 / 6 / 8 / 10 C), kein Abzug; Plan 50 % Erfüllung vorab aus dem Topf, Rest in den Übertrag (Deckel 4 % statt 3 %).
  Jedes Ziel ist eine Aufgabe mit Messgröße, Start, Zielwert, Einfluss und Fortschritt; Seite und Postfach lesen dieselbe Rechnung.
- **Farbe:** die Hausfarbe der Marke ist der erste Farb-Partner, die zweite Farbe ist frei. Farb-Stärke = Philosophie (ohne Kader 100 %) bzw.
  40 % Philosophie + 60 % Kader, beides als Platz in der eigenen Liga.
- **Marketing wirkt nie auf Wertung und Marktwert; auf den Sponsor nur offen über den Ruf (Werbewert 25 %) und als Sponsorziel** (neu ab der
  Sterne-Regel; die Marketing-Kasse selbst bleibt unberührt).
- Regel im Spielstand: Version `"sterne"` in `seasonState.sponsorRegel` (Abfrage `sponsorRegelFuer` / `sponsorSterneAktiv`; jede Topf-Rechnung gilt
  weiter, `sponsorTopfAktiv` ist auch unter „sterne“ wahr). Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel; Verträge
  aus einer Topf-Saison rechnen bis zu ihrem Ende nach „topf“. Rückweg `OLY_SPONSOR_STERNE=alt` (oder `topf`): neue Saisons wieder „topf“;
  Notbremse `aus-sofort`: nur noch die Garantie zahlt. Nur Server (compose + `.env.example`). Bau und Messung: `docs/design/sponsoren-sterne-bau-07-12.md`.

### Liga-Faktor für alle Einnahmen, kein Kader-Ersatz (Chris, 07.12., nur neue Spiele)

Chris, 07.12., wörtlich: „Kader Ersatz aufheben! ich verstehe nicht was das soll, als beispiel wenn wir eine Season haben mit 0,8 Sponsor Faktor ist
ja der sinn das im Grunde wenn man keine Gegenmaßnahmen trifft die Liga um 20% weniger Wert ist als davor bzw man 20% weniger einnahmen erzielt -
das trifft sponsoren aber auch Arena, marketing etc wird dadurch zurückahltender!“
Präzisiert, 07.12., wörtlich: „du kannst marketing/arena ein wenig anders schwanken lassen als sponsoren aber bei 0,8 soll amn zurückhaltung spüren
aber trifft die bereiche unterschiedlcih“ und „Medaillen geben immer den gleichen wert und sind konstant!“

- **Kein Kader-Ersatz** (weder der Grundanteil 6 % noch der Saison-1-Zuschlag), **keine Bremse** des Betriebsteils, **keine Liga-Wert-Korrektur**:
  der Topf ist `F × Σ (Kosten − übrige Plan-Einnahmen)`. Bei Faktor 1,0 und ohne Transfers liegt die Liga-GuV bei etwa 0. Die alte Abnahme
  „Liga-Wert ±3 %“ (24.11.) ist damit ersetzt: der Liga-Wert darf in der Kaufphase fallen, wenn Teams Wert vernichten.
- **Der Faktor der Saison wirkt auf alle Einnahmen, je Bereich verschieden stark** (Elastizität e, Bereichsfaktor `1 + e × (F − 1)`, im Stempel
  festgeschrieben): Sponsoren e = 1 (verhandeln jede Saison neu über das Budget der Wirtschaft), Marketing e = 0,8 (Werbebudgets folgen der
  Konjunktur fast so stark, die Teammarke federt ab), Arena/Tickets e = 0,6 (Stammpublikum und Dauerkarten halten die Kasse stabiler). Bei 0,8:
  Sponsoren −20 %, Marketing −16 %, Arena −12 %. **Medaillen konstant** (kein Faktor). Vorstandsziele und Sponsorentermine tragen den Faktor nicht.
- Regel im Spielstand: `seasonState.sponsorRegel.einnahmenFaktor = "alle"` mit `einnahmenElastizitaet` (Abfrage `einnahmenFaktorAktiv` /
  `einnahmenFaktorFuer(gameState, bereich)`, `lib/resolve/sponsor-regel.ts`), Kader-Ersatz `kaderErsatz: 0`. **Nur neue Spiele ab Saison 1**; ein
  Spielstand trägt die Regel über den Saisonwechsel weiter, ein laufender alter Spielstand bekommt sie nie. Rückweg `OLY_LIGA_FAKTOR=alt` (neue
  Spiele und neue Saisons ohne die Regel), nur Server. Die Sterne bleiben summengleich mit diesem Topf. Messung: `docs/design/sponsoren-sterne-bau-07-12.md`.

## Ruhm und Truhen, Regel 2 (Chris, 02./05.12.)

Chris, 05.12.: „bau das Ruhm-Mockup, Gold-Sperre streichen“. Ruhm ist eine eigene Währung (Ausrüstung, `lib/ausruestung/`); **Truhen nur für Ruhm, nie für Geld** (22.11. bleibt). Regel im Spielstand
(`seasonState.ruhmRegel`, Abfrage nur `ruhmRegelFuer` / `ruhmRegel2Aktiv`, `lib/resolve/ruhm-regel.ts`): neues Spiel ab Saison 1, laufender Spielstand **ab dem nächsten gewerteten Spieltag**, gebuchte
Spieltage bleiben. Rückweg `OLY_RUHM_REGEL=aus` (ab dem nächsten Spieltag), Notbremse `aus-sofort`; nur Server. Ruhm berührt die Wertung nicht.

- **Quellen:** Antritt +3 je gewertetem Spieltag (auch bei null Punkten), 1 Ruhm je Duellpunkt (Sieg 2, Remis 1), +1 für einen Sieg gegen einen Favoriten (Erwartungsrang mindestens 4 Plätze besser, derselbe
  eingefrorene Anker wie Vorstand und Sponsor; Duell: Sieg, Pod: bessere Platzierung; höchstens einmal je Disziplin).
- **Preise:** Holz 10, Eisen 20, Gold 45 Ruhm. **Keine Gold-Sperre.** Mensch und KI kaufen nach denselben Regeln. Epische Funde fallen ab sofort (Holz 2 %, Eisen 12 %, Gold 28 % je Fund).
- **Gutscheine je Liga** zur Halbzeit und zum Saisonende: Platz 1 Gold, Platz 2 und 3 Eisen, dazu die 3 Überflieger (größtes Plus gegenüber dem Erwartungsrang, ohne Platz 1 bis 3) mit Eisen. Ein Award bringt dem Team des
  Gewinners eine Eisentruhe, höchstens eine je Team und Saison. Der Sponsortermin bietet „Eisentruhe statt 1,5 C“ (Sachleistung, gleiche Form-Kosten). Der Holz-Gutschein heißt ehrlich **Tagesbester** (Rang 1 der Liga-Tageswertung einer Disziplin, höchstens einer je Team und Spieltag).
- **Teile werten auf:** 8 Teile machen aus Holz Eisen, 16 aus Eisen Gold; bezahlt wird die Ausgangstruhe.
- **KI** spart statt die erstbeste Truhe zu öffnen: Gutscheine zuerst (mit Teilen aufgewertet), ab 45 Gold, ab 20 Eisen (Mutige, Risikobereitschaft ab 7, sparen auf Gold, wenn es vor Saisonende erreichbar ist), Holz nur mit weniger als vier Ausrüstungsteilen im Lager.
- **Gezeigt = gebucht:** Seite (`baueRuhmSicht`) und Buchung lesen dieselbe Zerlegung (`zerlegeRuhmSeite`, `truhenStatus`); die Ruhm-Tafel liest die beim Buchen gespeicherten `ruhmTage`.
Bau, Messung, Beispielrechnung: `docs/design/ruhm-regel-2-bau-05-12.md`; Konzept `docs/design/ruhm-truhen-rework-konzept-02-12.md`.

## Marketing (Chris, 22.11.)

Werbegeld je Spieler, dynamischer Team-Anteil und Teammarke in der Kasse (Posten "Marketing"), Spieler-Anteil hebt die Moral; wirkt nie auf Wertung
und Marktwert; auf den Sponsor nur offen über Ruf und Sponsorziel (Sterne-Regel, Chris 07.12., Konzept-Empfehlung 2). Regel im Spielstand (`seasonState.marketingRegel`, Abfrage nur `marketingAktiv(gameState)`), Rückweg `OLY_MARKETING=aus` / `aus-sofort`, nur
Server. Eine Rechenstelle: `lib/marketing/marketing-team.ts`. Bau, Messung, Folgeaufträge: `docs/design/marketing-bau-22-11.md`.
Seit 24.12. verteilt sich die Teammarke je Liga zur Hälfte nach Fanbasis × Beliebtheit (Stempel `marketingRegel.teammarke`, `gebaeude-werte.md`).

### Werbegeld-Star-Kurve (Chris, 22.12.; nur neue Spiele)

Chris am Kauf-Tisch des besten Spielers (0,5 bis 0,7 C ans Team bei 22,3 C Gehalt): „Impact für einen Spieler seines Ausmaßes ist deutlich zu gering“.
Stempel `marketingRegel.werbeKurve: "star"` (nur beim Anlegen, Abfrage `werbeKurveFuer`), Rückweg `OLY_WERBE_KURVE=alt`, Notbremse `alt-sofort`.

Chris, 22.12., zweite Runde: „bitte aufpassen dass es aber nicht SO viel ist dass es die Gehälter am ende krass zusammenschrumpft … an der Performance des Spielers hängen“ und „wir haben einen Satz der für das ganze Team gilt, du kannst es also in Verhandlungen anzeigen, aber den Satz vom Marketing legt man im Marketing selber fest und wirkt sich dann auf alle Spieler, deren Moral und das Team-Cash aus“.

- Werbegeld je Saison = 13,1 C (Liga 2: 9,8 C) × ((Stärke − 32) / 40)² × Vermarktbarkeit / 70 × Form; keine Obergrenze (`WERBE_STAR`).
- **Form** (`lib/marketing/werbe-form.ts`): 0,6 bis 1,25 aus den letzten 5 Spieltagen (Einsätze und Platzierung); ohne Daten 1.
- **Werbesatz des Teams** (`seasonState.marketingSatz[teamId]`, Abfrage `werbesatzFuer`, jederzeit im Marketing änderbar; KI und delegierte Teams wählen nach Finanzen): Spieler behalten mehr / Ausgewogen / Verein nimmt mehr = **30 / 40 / 50 % vom Werbegeld, bei jedem Spieler gleich** (Chris 22.12.: „ein Satz, der für das ganze Team gilt“). Nur die Grenze vom Gehalt senkt ihn („gedeckelt“): 15 / 20 / 24 % vom Gehalt mal Form, **hart höchstens 25 %, auch in Topform** (`WERBE_STAR.maxVomGehalt`). Laufzeit, Moral, Teamerfolg, Wesenszüge, Botschafter und Kapitän verschieben den Anteil nicht mehr.
- **Moral durch den Satz** (`satzMoralAus`): +3 / ±0 / −3 mal Reaktion. Reaktion = 1 − Persönlichkeit/20 (Tabelle `TRAIT_TEAM_ANTEIL`, Summe ±20; wer mehr für sich will, reagiert stärker, Selbstlose und Loyale kaum); nur beim Abzug dämpfen Markenbotschafter (halb) und Kapitän (1 − Strahlkraft/20).
- Verhandlungen zeigen den Satz nur an. Kasse und Moral werden zusammen beim Spieltag-Buchen eingefroren (Moral wirkt ab dem folgenden Spieltag), Hin-und-her-Wechseln bringt nichts. Die Werbeklausel je Vertrag und ihr Gehaltsauf-/abschlag entfallen in neuen Spielen.
- Team-Bremse: ab 10 % der Gehaltssumme zählt jeder weitere C Team-Anteil zur Hälfte (statt Deckel 12 C).
- Rechnung an einem Spielstand: `scripts/miss-werbegeld.ts`.

## Saisonende-Feier und Erinnerungsfotos (Chris, 29.11.)

Nach dem letzten Spieltag öffnet sich die Feier **einmal je menschlichem Manager von selbst** (überspringbar, danach im Album unter Historie ›
Erinnerungsfotos). Jeder **Meister** (beide Ligen) bekommt sein Foto (Siegerehrung mit Pokal bzw. Schale), jedes **menschliche Team** zusätzlich sein
Mannschaftsfoto. **Fehlende Figuren werden nicht nachbestellt**: wer keine PixelLab-Figur hat, steht als Porträt-Aufsteller im Bild. Gespeichert wird ein
**Datensatz, kein Bild** (`seasonSnapshots[].erinnerungsfotos`, Slugs, Plätze, Ränge, Punkte); beim Zeichnen gilt der aktuelle Figuren-Index, ein altes Foto zeigt
eine Figur also, sobald es sie gibt. Regel im Spielstand (`seasonState.feierRegel`, Abfrage nur `feierAktiv`; `lib/feier/`): neues Spiel ab Saison 1, laufender
Spielstand ab dem nächsten Saisonwechsel, Rückweg `OLY_FEIER=aus` / `aus-sofort`, nur Server. „Gesehen“ je Manager in `seasonState.feierGesehen[ownerId]`, geschrieben
über `POST /api/season/feier-gesehen` hinter `authorizeServerRoomWrite`. Bau und Abgleich: `docs/design/saisonende-feier-bau-29-11.md`.

## Scouting-Nebel: fremde Kasse (Chris, 07.12.)

Entscheidungen Chris, 07.12. (wörtlich): a) GuV fremder Teams nur als Spanne/Stufe; Transfersummen (Ablösen) bleiben exakt öffentlich. b) Abgeschlossene Saisons (Historie, Ewige Tabelle, Saison-Snapshots vergangener Saisons) bleiben exakt; die LAUFENDE Saison ist für fremde Teams genebelt. c) Startbudget in der Lobby bleibt sichtbar; das Cockpit mit allen exakten Werten nur für Admin.

**Klubsummen dürfen exakt sein (Koordinator, 31.12.; Chris kann ändern):** Summen über einen ganzen Klub (Bestenliste „Höchster Kaderwert“,
Apron-Hinweis) dürfen auch bei fremden Teams exakt stehen. Werte einzelner fremder Spieler nur als Spanne.

Umsetzung (`lib/finance/nebel-kasse-filter.ts`, Doku `docs/design/nebel-kasse-schritt2-07-12.md`): Der Server liefert fremde Kassen der laufenden Saison nur als feste Stufenzahl (`kasseStufenwert`, dieselbe Funktion wie der Slice `finanz-vergleich.ts`) und lässt Kassen-Verlaufsprotokolle fremder Teams weg; `PUT /api/singleplayer-state` übernimmt Finanzfelder nicht verwalteter Teams IMMER vom Server. Nie wieder einen Blob-Pfad bauen, der fremde Kassen exakt an den Browser gibt; neue Kassenfelder gehören in den Filter und in `uebernehmeServerKassen`. Einen Admin-Begriff gibt es nicht (nicht erfunden).

## Scouting-Aufträge (Chris, 13.12.)

Wörtlich: „Scouting kostet ein bisschen aber wird günstiger je höher Scouting Gebäude ist. Doch auch ohne gibt es gratis nen Auftrag, je höher desto mehr Aufträge kann man aufgeben.“ Andere Teams durchsuchbar per Schalter (Standard nur freie Spieler); Chefscout bzw. KI ist Standard, ein vom Spieler angelegter Auftrag überschreibt die KI, danach übernimmt sie wieder.

Kern (PR 1 von 4): `lib/scouting/scout-auftraege.ts`, Zahlen nur in `lib/scouting/scout-auftrag-tabelle.ts` (Plätze 1/2/2/3/3/4, erster Auftrag gratis, Gebühr je Spieltag und bezahltem Auftrag 0,20/0,16/0,12/0,08/0,05 C je Office-Stufe 1 bis 5, direkt von `team.cash`, im Kontoauszug); Stempel `seasonState.scoutAuftragRegel`, Rückweg `OLY_SCOUT_AUFTRAEGE=aus`; Zustand je Team in `seasonState.scoutAuftraegeByTeamId`; Nebel: Bereich statt „~Zahl“, Vorschau zählt nur öffentliche Kriterien. Doku `docs/design/scouting-auftraege-kern-13-12.md`, Konzept `scouting-auftraege-konzept-13-12.md`.

Chefscout, KI und Gerüchte (PR 3 und 4, 13.12.): `lib/scouting/scout-chefscout.ts`. Chefscout (Menschen, Standard an, bei delegierten Käufen immer an) und KI-Teams füllen freie Plätze mit Bedarfs-Aufträgen; der Bedarf kommt aus derselben Rechnung wie der KI-Kauf (`buildOrganicDraftFrame`, `disciplineNeeds`), nie aus einer zweiten Heuristik. Auto-Wunschliste (nur Menschen, höchstens 8 Einträge), Fund-Meldung im Postfach, Gerüchte (höchstens 2 je Spieltag, nur der Bereich) in den Liga-News. Gleicher Stempel und Rückweg wie der Kern (`OLY_SCOUT_AUFTRAEGE=aus`). Doku und Messung `docs/design/scouting-auftraege-chefscout-13-12.md`.

## Kredite in der Saison (Chris, 16.12.)

- Kredit **aufnehmen** (`credit_take`) und **vorzeitig zurückzahlen** (`credit_early_payoff`) gehen auch zwischen den Spieltagen (Phase `season_active`), nicht in der Saisonabrechnung. `credit_borrow` bleibt das reine Management-Fenster: Vorstandsgespräch, Budget-Bitten und Ziel-Tausch fragen es und bleiben im Fenster. Kein Stempel, reine Erlaubnis; die Raten je Spieltag laufen wie beim Notkredit. Code `lib/foundation/game-phase-action-policy.ts`.

## KI-Mindestkader (Chris-Befund 18.12., PR #2478)

KI-Teams mit nur 11 Spielern hatten an 6+5-Spieltagen keinen Ersatz. In der Vorsaison kauft die KI nach (Modul `lib/ai/ai-mindestkader-service.ts`, nach dem Verletzungs-Topup): Ziel = Spitzenbedarf (höchste Summe der Spieltagsplätze, `resolveSpitzenbedarf`) + 2, höchstens das Kadermaximum, höchstens 4 Zukäufe je Team und Lauf. Nur über den normalen Kaufweg (Marktpreis, Vorstands-Freigabe, Kassenprüfung), nur Free Agents bis 15 C, höchstens die Hälfte der Kasse je Kauf; arme Teams bleiben dünn. Kein Verkauf, keine Kadergrößen-Bremse. Stempel `kiMindestkader` (`kiMindestkaderFuer`), laufender Spielstand ab nächstem Saisonwechsel, Rückweg `OLY_KI_MINDESTKADER=alt`. Keine Wertungsänderung, Fingerabdruck unberührt.
## KI-Teams fragen beim Spieler Kredite an (Chris, 17.12.)

- „Andere Teams können auch beim Spieler Kredite anfordern, wenn er ablehnt nehmen sie ihn woanders auf, natürlich nur wenn es sich für das Team lohnt und der Spieler das Cash dafür hat.“ Kern `lib/ai/ki-kredit-anfrage.ts`, Lesen/Texte `lib/finance/ki-kredit-anfrage-lesen.ts`, Stempel `seasonState.kiKreditAnfrage` (`kiKreditAnfrageWirktFuer`), Rückweg `OLY_KI_KREDIT_ANFRAGE=alt`; neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Doku `docs/design/ki-kredit-anfrage-18-12.md`.
- **Lohnt sich** = der Zins beim Menschen liegt mindestens 0,5 Prozentpunkte und die Gesamtzinsen mindestens 0,3 C unter dem besten anderen Angebot. **Hat das Cash** = Kasse minus Liquiditätspuffer minus schon offen zugesagter Anfragen reicht. Nie für den Notfall bei negativer Kasse, je KI-Team und Saison eine Anfrage, je Geber höchstens zwei offen, nie an delegierte Transfers.
- **Nie wartet ein Spieltag auf die Antwort:** Ablehnen oder Verfall (Abschluss des Spieltags, `verfalleKiKreditAnfragen` in `matchday-progress-service.ts`) schickt das KI-Team zum nächstbesten Angebot. Annehmen bucht zu den gezeigten Bedingungen (`originateLoan` mit `geberZugestimmt`). Erklärungen nur per Hover.

## Regler Transfer ↔ Gehalt im Draft (Chris, 19.12.)

- Der Draft zeigt unter „Mein Draft“ beide Töpfe (Transfer und Gehalt noch frei) und den Regler; dieselben Zahlen wie die Finanzseite (`mein.budget` aus `lib/draft/liga-draft-budget.ts`, Quelle `berechneVorstandBudgetStand`), geschrieben über `POST /api/finance/vorstand` (Aktion `umschichten`, `setzeUmschichtung`). 1 C Transfer = 1 C Jahresgehalt, die Summe bleibt, Grenzen bestimmt der Vorstand. Gebäude zahlen aus dem Transfertopf.
- Fehler behoben: die Kaufgrenze (`kaufRahmen().grenzeFuer`) nahm die Umschichtung nicht mit; Verschieben senkte die gebende Seite nie. Jetzt `kaderpflicht.umschichtWirkungAbloese/-Gehalt`. Ohne Umschichtung ändert sich nichts; Test `tests/draft-budget-regler.test.ts`.

## Vorstand: frischer Transfertopf zur Saisonmitte (20.12.)

- **Befund** (Abbild „CF new“, Saison 1, vier Spieltage gewertet, `scripts/probe-vorstand-budget-null.ts`): 21 von 40 Teams hatten 0 C Transferbudget frei, 20 davon weil der Draft den Topf der Saison aufgebraucht hatte. Der Topf wird nur einmal je Saison aus der Kasse zu Saisonbeginn gerechnet (Quote × (Anfangskasse − Rücklage − Puffer)); Einnahmen der Saison kommen erst im nächsten Saisonwechsel hinein. Bericht: `/mnt/project-files/transferwelt/vorstand-budget-null-20-12.md`.
- **Regel (Stempel `seasonState.vorstandFensterTopf`, `lib/resolve/vorstand-fenster-topf.ts`, Rückweg `OLY_VORSTAND_FENSTER_TOPF=alt`):** solange das Fenster zur Saisonmitte offen ist, rechnet `berechneVorstandBudgetStand` den Topf neu: Anfangskasse = Kasse zu Fensterbeginn, gezählt werden nur Käufe und Verkäufe ab dem Mittelspieltag (`fensterTopfAktiv` in `lib/finance/vorstand-budgetfreigabe.ts`). Quote, Rücklage, Puffer, Umschichtung, Kaderpflicht und die Verkaufserlöse zu 100 % bleiben wie sie sind. Vor und nach dem Fenster gilt der Saisontopf unverändert; Gebäude-Ereignisse tragen keinen Spieltag und zählen im Fenster nicht in den Topf (sie haben die Kasse schon gesenkt).
- Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten gewerteten Spieltag (Stempel ab `matchday-N`). Probe am Abbild (Mitte simuliert, Kasse unverändert): 0 von 40 Teams ohne Budget, zusammen etwa 1.400 C frei bei etwa 2.300 C Kasse.

- **Gehaltsmarkt (Chris, 20.12.; Stempel `gehaltsMarkt`, Rückweg `OLY_GEHALTS_MARKT=alt`):** Forderung nach Wesen und Klub-Reiz, Zahlungsbereitschaft je Klub, Lernen am Markt für Vertragslose, Schwung; keine harten Kappen, Messung im Wirtschafts-Benchmark (`--gehalts-markt markt`). Regel und Zahlen: `docs/regeln/gehalts-markt.md`.
- **Lohnklassen (Chris, 20.12.; Stempel `lohnKlassen`, nur neue Spiele, Rückweg `OLY_LOHN_KLASSEN=alt`, Notbremse `alt-sofort`):** vier Leistungsklassen mit Lohnniveau (höchstens 4 % je Saison nach Angebot und Nachfrage, weiche Bremse 4 % zur Mitte, Start = heutige Gehaltskurve), gleich für alle 200 Klubs, Marktgehalt als Spanne, Verkaufsdruck 12 C an die Liga gebunden. Regel und Zahlen: `docs/regeln/lohn-klassen.md`.
- **Lohn unten (Chris, 21.12.; Stempel `lohnUnten`, nur neue Spiele, Rückweg `OLY_LOHN_UNTEN=alt`, Notbremse `alt-sofort`):** Gehalt schwacher Spieler (MW unter etwa 30) etwa ein Drittel billiger (Boden 0,65), ab MW 48 unverändert; Regel und Zahlen: `docs/regeln/lohn-unten.md`.
- **Marktwert-Modell (Chris, 20./21.12.; Stempel `marktwertModell`, nur neue Spiele, Rückweg `OLY_MARKTWERT=alt`, Notbremse `alt-sofort`):** zwei Zahlen, **Leistungswert** (`player.marketValue`, Gehalt, Lohnklasse, Kaderstärke) und **Marktwert** (Preise: Draft, Ablöse, Kauf, Verkauf; `marktwertFuer`), Blick 3 Saisons, fremde Spieler als Spanne, VK entfällt. Regel, Zahlen und Leser-Liste: `docs/regeln/marktwert.md`.
- **KI baut Gebäude aus Überschuss (Chris, 21.12.; Stempel `gebaeudeUeberschuss`, nur neue Spiele, Rückweg `OLY_GEBAEUDE_UEBERSCHUSS=alt`, Notbremse `alt-sofort`; `docs/regeln/gebaeude-ueberschuss.md`):** Überschuss = Kasse − 2,5 × Rücklage − 5 % der Einnahmen; je Saison bis 50 % davon in Fanshop, Marketing/Sponsoren und Stadion (je ein Drittel), bezahlt aus dem Überschuss, nicht aus Baufreigabe oder Topf; Einnahmegebäude nur bis Stufe 3. Natürliche Senke, keine Abgabe.
- **Gebäude-Arten (Chris, 21.12.; Stempel `gebaeudeArten`, nur neue Spiele, Rückweg `OLY_GEBAEUDE_ARTEN=alt`, Notbremse `alt-sofort`; `docs/regeln/gebaeude-arten.md`):** Fanshop wird Fanartikel-Gebäude (1,5 % der Baukosten, mal Fan-Faktor, bremst den Fan-Schwund bis −25 %), neue Marketing-Zentrale (4,5 %, mal Beliebtheit, Unterhalt frisst den Ertrag fast auf); die KI steckt ihr Marketing-Drittel aus dem Überschuss hinein.

## KI verhandelt beim Vorstand (Chris, 14.12.)
KI-Teams nutzen die Vorstandsverhandlung wie der Mensch (gleiche Prüfung, Preise, ein Gespräch verbraucht, höchstens eine gebuchte Bitte je Saison, nur haltbare Gegenleistungen, keine Sonderboni). Stempel `kiVorstandVerhandlung`, Rückweg `OLY_KI_VORSTAND_VERHANDLUNG=alt`/`alt-sofort`; Details `docs/design/ki-vorstand-verhandlung-14-12.md`.

## Eine Gehaltsrechnung (Chris, 22.12.)

Chris, 22.12.: „Es darf ja nur ein Gehalt geben. Da kann ja nicht sein, dass die denken, oh, der kostet 3 und dann kostet er in Wirklichkeit 1.“

- Grundgehalt mal Gehaltskurve ist EINE Funktion: `grundGehaltFuer` (`lib/contracts/grund-gehalt.ts`). Buchung, KI-Planung (Draft, Fenster, Notkader), Transfermarkt-Liste, Draft-Brett und Scouting lesen sie. `salaryDemand` nie als Preis eines Vertrags lesen.
- Spieler unter Vertrag zählen mit ihrem Vertragsgehalt (`RosterEntry.salary`), auch im Plan der KI.
- Wächter: `tests/eine-gehaltsrechnung.test.ts`.

## Kurzregeln aus der Wurzel (Wortlaut mit Stempeln und Rückwegen, Stand 22.12.)

Bis 22.12. standen diese Sätze in der Wurzel-`CLAUDE.md`; dort steht jetzt nur die Kurzform.

- **Verkaufen ist immer erlaubt, keine Kadergrößen-Bremse** (Chris, 24.11.); **Zwei Fenster (Saisonmitte, Saisonwechsel), sonst Verkauf und Kauf nur vormerken, kein Sofort, kein Abschlag** (Chris, 18./19.12.; Ausnahme Vertragslose: immer, 22.12., `vereinslos-sofort.md`; Stempel `transferMitte`/`transferWechsel`, Rückweg `OLY_TRANSFER_MITTE|WECHSEL=alt`); Verkauf unter Marktwert erlaubt. **Vertragsende ist ablösefrei** (`vertragsendeOhneGeld`); Vorvertrag ab Mitte (`docs/regeln/vorvertrag.md`). Kauf ohne offenes Fenster ist eine verbindliche Einigung (`kauf-zusage.md`, `OLY_KAUF_ZUSAGE=alt`). **Mit der letzten Bestätigung fließt schon das Geld** (ganz bzw. erste Rate), der Spieler wechselt erst im Fenster (Chris, 22.12., `transfer-geld-sofort.md`; nur neue Spiele, `OLY_TRANSFER_GELD_SOFORT=alt`).
- **Sommergeld** (Chris, 27.12.): mit der Saisonabrechnung gibt der Vorstand Ergebnis × Satz sofort frei, ohne Rücklage, nie mehr als die Kasse; die Rücklage zählt erst wieder mit der neuen Saison (`sommer-geld.md`, Stempel `sommerGeld`, nur neue Spiele, `OLY_SOMMER_GELD=alt`).
- **Wer zu uns will, gibt beim Gehalt nach** (Chris, 24.12.; höchstens 25 %, Gierige weniger, Mensch und KI; `gehalts-nachlass.md`, Stempel `gehaltsNachlass`, nur neue Spiele, `OLY_GEHALTS_NACHLASS=alt`).
- **Zinsen** (Chris, 27.12.; nur neue Spiele, `zinsen.md`, `OLY_ZINSEN=alt`): Leitzins 10 bis 30 % (Start 20 %) folgt der Wirtschaft verzögert; Dispo aufs Minus = 2 × Leitzins, Guthaben 1 bis 6 % über 20 C; Klub-Nachlass höchstens 25 %, Verbündete 50 %, nie unter Guthabenzins + 3 Punkte.
- **Kein harter Gehaltsdeckel** (`OLY_SALARY_CEILING_V2` aus). **Der Vorstand verhängt keine Geldstrafen**, er gibt nur weniger Budget frei (Stufen nach Vertrauen); die Sperre ist hart, für Mensch und KI gleich; Rücklage nach Finanzwert ist weich.
- **Transfer-Bilanz (Chris, 07.12.):** nur kleines Vertrauen (±0,30/Saison), nie Strafe oder Sperre; Stempel `transferBilanzRegel`, Rückweg `OLY_TRANSFER_BILANZ=aus`.
- **Gebäude haben Bauzeit (Chris, 07.12.):** Stufe 1 bis 5 = 1/2/3/5/7 Spieltage, bezahlt beim Baubeginn; Stempel `bauzeitRegel`, Rückweg `OLY_BAUZEIT=aus`; Arena-Ausbauten ohne Bauzeit.
- **Kisten: nur für Ruhm oder als Belohnung, nie für Geld**.
- **Vertragswert W** (`lib/contracts/vertragswert.ts`), Laufzeit 1–5, **keine Rollen-Etiketten**. **Vorzeitig verlängern geht bei jeder Restlaufzeit** (Chris, 23.12., nur neue Spiele; `frueh-verlaengern.md`).
- **Gehaltsanzeige:** groß je Saison, klein je Spieltag. Einheit C. Kaderstärke: die besten 6. Messläufe: 32 KI-Teams von Anfang an.
- **Rangregel:** Rang 1 ist immer der beste (bei Kosten das günstigste Team).
- **Scouting-Nebel:** nie „~Zahl“ um den wahren Wert, Sortieren/Filtern verraten nichts; Marktwert Fremder = Spanne (`marktwertNebel`).
- **Scouting-Aufträge (Chris, 13.12.):** erster gratis, jeder weitere kostet je Spieltag, mit Office-Stufe günstiger; Stempel `scoutAuftragRegel`, Rückweg `OLY_SCOUT_AUFTRAEGE=aus`;
- **Scouting (Chris, 22.12.; `scouting-kraft.md`):** neue Spiele: Punkte statt Gebühren, Stempel `scoutKraft`, Rückweg `OLY_SCOUT_KRAFT=alt`; die Zeile darüber gilt für alte Stände.
- **Wirtschaftssystem der Welt (Chris, 20.12.; `docs/regeln/wirtschaftssystem-welt.md`):** geschlossenes Geld, Kader 12–16; **Käufer übernimmt den Vertrag ab dem Wechsel**; Handgeld gestaffelt, Ablöse in Raten; **Gehalt dynamisch**. **Messung vor jedem Scharfschalten:** `scripts/wirtschafts-benchmark/lauf.ts`; jede Wirtschafts-PR zieht nach.
- **Entwicklungsplätze (Chris, 20.12.):** 16 + 2 Plätze für Spieler bis 23 (abgeleitet); Stempel `entwicklungsplaetze`, Rückweg `OLY_ENTWICKLUNGSPLAETZE=alt`.
- **Weltfaktor wirkt aufs Cash, nicht auf Marktwerte** (Chris, 20.12.; Stempel `weltBoerse`, Rückweg `OLY_WELT_BOERSE=alt`).
- **Ligageld (Chris, 21.12.; `docs/regeln/ligageld.md`):** Bundesliga-Art: Sockel 50% + Rest nach Wertung 5:4:3:2:1 (laufende+4 Vorjahre) je Spieltag, kein Endgeld; Stempel `ligageld`, **nur neue Spiele**, Rückweg `OLY_LIGAGELD=wertung|neu|alt`.
- **VK und Preis-Brackets entfallen** (Chris 21.12.; Stempel `vkWeg`, Rückweg `OLY_VK_WEG=alt`): `docs/regeln/vk-weg.md`.
- **Kleine Notreserve statt Horten** (Chris, 20.12.): Rest frei, Abschlag 90 % nur auf Verkaufserlöse, KI investiert Überhang; Stempel `notReserve`, Rückweg `OLY_NOT_RESERVE=alt`; `not-reserve.md`. Rücklage sperrt nie Verlängern oder Vertragslose (`kader-sicherung.md`), Kader überall mindestens 12 (22.12., `kader-minimum.md`). KI-Kredit: je einer in Saison und Übergangsfenster, ganze C (`saison-kredit.md`). Der günstigste Kredit zählt, die Cash Creators verleihen auch ins Ausland (22.12., Stempel `geldverleiher`, Rückweg `OLY_GELDVERLEIHER=alt`; `geldverleiher.md`).
- **Liga-Faktor wirkt auf alle Einnahmen, kein Kader-Ersatz** (Chris 07.12., nur neue Spiele; Rückweg `OLY_LIGA_FAKTOR=alt`).
- **KI-Kredit-Anfragen (Chris, 17.12.):** Ablehnen oder Verfall → nächstbestes Angebot, nie wartet ein Spieltag; Stempel `kiKreditAnfrage`, Rückweg `OLY_KI_KREDIT_ANFRAGE=alt`.
- **Vorstandsgespräch (13.12.):** Stempel `vorstandGespraechRegel`/`vorstandVerhandlung`, Rückweg je `…=alt`.
- **Kaderpflicht-Geld ist nicht für Gebäude** (23.12., nur neue Spiele): Stempel `kadergeldOhneBau`, Rückweg `OLY_KADERGELD_OHNE_BAU=alt`; `kadergeld-ohne-bau.md`.
- Sponsor-Topf (Sterne, Rückweg `OLY_SPONSOR_STERNE=alt`), Marketing, Arena-Einnahmen, Medaillen, Feier: je ein Stempel (`sponsorRegel`, `marketingRegel`, `arenaRegel`/`medaillenRegel`, `feierRegel`), Rückweg je `OLY_SPONSOR_REGEL|MARKETING|ARENA|MEDAILLEN|FEIER=aus`.
- **Kleine Notreserve statt Horten** (`not-reserve.md`). Rücklage sperrt nie Verlängern oder Vertragslose (`kader-sicherung.md`), **Kader überall mindestens 12** (`kader-minimum.md`). KI-Kredit: je einer in Saison und Übergangsfenster (`saison-kredit.md`); C-C verleiht Geld (`geldverleiher.md`). KI-Klubs geben ihr Geld aus (`ki-geld-nutzen.md`, Startdraft `ki-draft-plan.md`). Kasse ins Gehalt: `gehalt-aus-kasse.md`.

## Startplatz nach Ligawechsel (23.12., Stempel `startplatzLiga`, nur neue Spiele)

Nach Auf- oder Abstieg zählt `startplatz` (und der Rang vor dem ersten Spieltag) in der **neuen** Liga: Aufsteiger hinten, Absteiger vorn, jeweils in alter Reihenfolge (Plätze wie beim Erwartungsrang, `lib/season/startplatz-ligawechsel.ts`); die Gebliebenen füllen die freien Plätze in alter Reihenfolge. Die Archiv-Spalte ± vergleicht dann Start- und Endplatz derselben Liga. Laufende Spiele bleiben beim alten Wert. Rückweg `OLY_STARTPLATZ_LIGA=alt`.

## Transfers nach dem Draft (Chris, 24.12.)

„beim draft hat man ja den button für ich bin fertig oder sobald er zu ende ist müsste das automatisch abgeschlossen sein“. Mit dem Ende des ganzen Liga-Drafts schließt der Server die Transfers jedes Menschen-Teams ab (Formkarten, Apron-Linien; `lib/draft/draft-transfer-abschluss.ts`). Kaufen und Verkaufen bleiben offen. Ein Team unter dem Mindestkader bleibt offen, der Ablauf nennt den Grund. Spielstände, die schon am offenen Schritt stehen, schließt das nächste „Weiter“ ab. Ab Saison 2 bleibt der Klick.

## Prognose und Handgeld am Saisonende (27.12.)

- **Vorstandsprognose wie die Abrechnung:** Nach dem letzten Spieltag rechnet die Prognose auf dem Stand nach Sponsor, Apron, Gebäuden und Kreditraten (`lib/board/saisonende-prognose-stand.ts`), in derselben Reihenfolge wie die Buchung. Vorher gilt der heutige Stand, weil Einnahmen der kommenden Spieltage noch fehlen. Für den Browser rechnet der Server (`nebelKasse.raenge[team].zielCashPrognose`).
- **KI-Handgeld nicht ins Minus** (Stempel `klubPlanRegel`, nur neue Spiele): Ein Vorvertragsangebot der KI braucht den tiefsten vorhergesagten Kassenstand bis nach der Abrechnung (`kassenPrognose(...).tief`) minus Reserviertes. Menschen wie bisher.

## Topstars bringen Fans (02.01., Stempel `topstarFans`, nur neue Spiele)

Chris, 02.01.2027: „1-5% ist auch okay.“ (zum Vorschlag „Ein Topstar soll bis etwa 5 % mehr Fans bringen, und beim Verkauf gehen sie wieder.“)

- Je Topstar 1 bis 5 % mehr Fans nach Stern-Gewicht (Marketability und Leistung), solange er im Kader steht. Für Mensch und KI gleich.
- Keine harte Grenze: der zweite Star zählt halb, der dritte ein Viertel (weiche Bremse, `topstarZuschlag` in `lib/arena/fan-modell.ts`).
- Der Zuschlag kommt auf die Stammfans obendrauf (`ohneTopstar`, `arena-stand.ts`): Saisonstart, Anker, Saison-Schranke und KI-Trend rechnen ohne ihn; er ist ein eigener Posten in den Fan-Gründen.
- Der einmalige Sprung beim Kauf bzw. Verkauf eines Stars (Fan-Modell, 23.11.) bleibt.
- Rückweg `OLY_TOPSTAR_FANS=alt` (ab dem nächsten Spieltag), Notbremse `alt-sofort`.
