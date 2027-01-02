# Spur Menschen (Fundament M1, 26.12.)

Chris, 26.12.: alle acht Lücken „Ja, so bauen“, Lücke 7 „Bewährung ohne Rauswurf“.

## Regeln für jedes Paket

- **Nur neue Spiele, ein Stempel:** `seasonState.menschenRegel` mit `teile`. Ein Paket trägt seinen Namen in `MENSCHEN_TEILE`
  (`lib/resolve/menschen-regel.ts`) ein, sobald es fertig ist. In laufende Spiele kommt er nur über das Nachrüsten.
- **Nachrüsten (28.12.):** Spiele, die ab jetzt angelegt werden, sind markiert (`nachruesten`). Sie bekommen beim nächsten
  Saisonwechsel die fertigen Teile aus `MENSCHEN_NACHRUESTBAR`, die ihnen fehlen, vermerkt in `nachgeruestet` und im
  Spielprotokoll. Nie mitten in der Saison, ältere Spiele nie. Ein abgeschalteter Teil bleibt draußen;
  `OLY_MENSCHEN_NACHRUESTEN=aus` stoppt alles. **Altstände ganz ohne Stempel** bekommen am Saisonwechsel nur die Teile aus `MENSCHEN_ALTSTAND` (heute `liste-aufstand`), sonst nichts. **Ein neues, nachrüstbares Paket trägt denselben Namen in beide Listen** und
  muss ohne Vorgeschichte starten können (fehlende Daten = leer).
- **Abfrage nur über `menschenTeilAktiv(gameState, "<teil>")`.** Rückweg `OLY_MENSCHEN=alt` (Notbremse `aus-sofort`),
  einzelne Teile `OLY_MENSCHEN_AUS=derby,kabine`. M10 (Stärke) bekommt einen eigenen Stempel.
- **Nach dem Spieltag** nur im eigenen Schritt unter `lib/season/menschen/` (Reihenfolge in
  `lib/season/menschen-nach-spieltag.ts`). Die Felder für M3 bis M13 stehen schon in `lib/data/olyDataTypes.ts`.
- **Prüffrage in jeder PR:** Auslöser, Entscheidung, Folge, Echo in einem anderen System, KI spielt mit.
- **Vor der Wahl** nur Tat, Versprechen und ein Charakterhinweis in Worten; Folgen erst nach der Wahl.
- **Nichts wird Pflicht:** wer nichts tut, bekommt den normalen Verlauf. Neue Anzeigen erst nach Skizze und Chris' Ja.
- Private Vorgänge nie in den Arenaboten, verdeckte Werte (Karriereende, Potenzial, fremde Moral) nie verraten.

## Vereinschronik (M13, Teil `chronik`, `lib/chronik/vereins-chronik.ts`)

- Kein Bildschirm (lesbare Chronik: Etappe 4). `seasonState.vereinsChronik[teamId]`, nur Kennungen, keine Texte.
- Je Klub und Saison bleiben die 12 schwersten Einträge (Speicherrahmen, keine Spielregel).
- Titel, Aufstieg und Karriereende werden am ersten Spieltag der Folgesaison nachgetragen.
- `freundschaft_bund` kommt aus den Brief-Einträgen T33 „Zusammengewachsen“ im Ereignisbuch (auch KI-Klubs), je Paar und Saison
  einmal; `matchdayId` ist der zuletzt gewertete Spieltag vor dem Brief.
- `bewaehrung` hat noch keine Quelle: M12 trägt sie über `chronikFortschreiben` ein.

## Ansprache (M7a, Teil `gespraech`)

Chris, 26.12.: Ja zu „Gespräch: Loben, Klartext oder Ruhe geben“ (löst sein Nein vom 09.12. ab). Ein Klick, kein Dialogfenster.

- Höchstens **eine je Spieltag und Klub**. Wirkung nach Wesenszügen, der falsche Ton schadet; derselbe Ton an denselben Spieler
  wirkt halb, dann ein Viertel (je Saison, nur die guten Anteile). Ohne Ansprache ändert sich nichts.
- **Moral** sofort (verblasst mit dem 55-%-Übertrag des Spieltags), **Formziel** am Ende des Spieltags (30 % davon, Posten `g` im
  Form-Verlauf). Zahlen in `lib/morale/ansprache.ts`, alle ungemessen.
- KI-Klubs sprechen gleich oft mit gleichen Folgen; delegierte Menschen (Bereich „Ereignis-Briefe“) nur, wenn sie selbst nichts
  gesagt haben. Schreibweg `POST /api/ansprache`.
- **Anzeige (M7b, 26.12.):** Zeile „Ansprache“ im Spielerprofil, Überblick. Vor der Wahl nur ein Charakterhinweis, Zahlen erst danach.
  Client-Code importiert `lib/morale/ansprache-kern.ts`, nie `ansprache.ts` (zieht Server-Code in den Build). Die Karte hat noch keinen Knopf.

**Abnutzung und Fehlschlag (02.01., Teil `ansprache-abnutzung`, nur neue Spiele).** Chris (01.01.): „wie oft kann man ansprachen machen? wenn das moral und form boostet ist das ja op“.
Je Spieler wirkt jede weitere Ansprache der Saison halb so stark (100, 50, 25, 12 %, egal welcher Ton; ersetzt die Gewöhnung je Ton), im
ganzen Klub jede 5 % schwächer als die davor; beides nur auf gute Anteile. Der passende Ton geht in 15 % daneben, ein neutraler in 35 %:
dann Moral −3 und kein Formziel (`daneben` am Eintrag, saatfest je Klub, Spieler, Spieltag). Gilt für Mensch, KI und delegiert gleich;
die KI rechnet mit der Erwartung. Zahlen in `ansprache-kern.ts`, ungemessen. Rückweg `OLY_MENSCHEN_AUS=ansprache-abnutzung`.

## Gebaute Pakete

- **M3 Zusammenwachsen** (`beziehungen`): `docs/design/zusammenwachsen-26-12.md`.
- **M5 Freundschaft und Moral** (`freundschaft-moral`): `docs/design/freundschaft-moral-26-12.md`.
- **M8 Versprechen, die zählen** (`versprechen`): Abschnitt unten.
- **M6 Teil a Kabinen-Briefe** (`kabine`): Abschnitt unten.
- **M6 Teil b Paar-Briefe** (`kabine-paare`): Abschnitt unten.

## Teil `kabine` (M6 a „Kabinen-Briefe“, 26.12.)

Zahlen sind Vorschläge und ungemessen (`KABINE` in `lib/ereignisse/katalog-kabine.ts`). Braucht die Ereignis-Briefe und die Spieler-Beziehungen.
Eigener Brief-Platz **Kabine** je Halbserie (höchstens einer, ohne Warte-Spieltag, geht vor); ohne Anlass kommt keiner.

- **S36 „Hol meinen Freund“:** eigener Spieler mit Moral ab 50 (nie Käufliche), Freund oder Bund ab +30 außerhalb des Kaders, immer der engste
  erreichbare. Wege: vertragslos (jederzeit), Transferliste, auslaufender Vertrag (ab Saisonmitte), Herauskauf aus dem Ausland; die letzten drei
  nur an den drei Spieltagen vor einem Fenster. Ohne Weg kein Brief. Je Saison einer, derselbe Freund nie zweimal. Nie Stärke oder Potenzial.
- **Antworten:** Merkliste (Moral +2, ohne Angebot im Fenster −2), Zusagen (Moral +4; kommt der Freund: beide +4, Beziehung +10; kein Angebot:
  Moral −8 bis −11, M8 „mindestens doppelt“), Ablehnen (Standard, Moral −2 bis −5 nach Charakter, Vorstand +0,05). Wer geboten hat und leer
  ausgeht, hat sein Wort nicht gebrochen (die Höhe des Angebots wird nicht geprüft). **Die Merkliste ist kein Wort** (28.12., `istMerkliste`): sie
  zählt nirgends als gehalten oder gebrochen (Zwei-Ja „Wort“, Vorstandsziel, Klub-Buch), nur die angekündigte Moral bleibt, für Mensch und KI.
- **S37 Beschwerde:** Rivale (ab −30) kam neu dazu oder stand zweimal hintereinander mit in der Disziplin; oder Reibung (ab −10 bzw. Passung
  „reibt sich“) und zweimal zusammen, zuletzt ohne Sieg. Schüchterne und Feige beschweren sich nie, Diven, Selbstverliebte und Rauflustige schon
  nach einem Spiel. Je Paar einmal je Saison.
- **Antworten:** Getrennt aufstellen (3 Spieltage, Moral +3; gehalten Beziehung +3, gebrochen Moral und Beziehung −5), Aussprache mit dem Kapitän
  (+12 bis −3 nach „verzeiht leicht“ / „trägt nach“, alle drei Moral −1), Ansage (Moral nach Rüge, Vorstand +0,1), „auf die Transferliste“ (nur
  Erzfeind und Star), Laufen lassen (Standard: Moral −3, Beziehung −5 und Narbe −10, damit aus Reibung Rivalen werden).
- **KI** nach Harmonie des Sportchefs (S36 Merkliste oder Absage, nie ein Kaufversprechen; S37 getrennt, Aussprache, Ansage oder laufen lassen).
  Delegierte Manager geben nie ein Versprechen und lassen nicht laufen.
- **Abrechnung** `lib/ereignisse/takt-kabine.ts` (auch über den Saisonwechsel), Ausgang als eigener Bericht im Postfach. Die Zusage „getrennt“
  steht in der Einsatzliste an beiden Spielern; automatische Aufstellungen weichen aus.
- **Prüffrage:** Auslöser Freundschaft mit Kaufweg bzw. Streit nach gemeinsamen Spielen; Entscheidung Antwort auf den Brief; Folge Moral,
  Beziehung, Merkliste, Zusage; Echo Einsatzliste, automatische Aufstellung, Klub-Verhältnis, Vorstand; KI antwortet nach Charakter.

## Teil `tipp` (Spieler-Tipp S38 „Ich kenne da jemanden“, 02.01.)

Chris 02.01.: Spieler sollen von allein Bekannte vorschlagen, die eine Lücke füllen und ins Budget passen. Nur neue Spiele (nicht in der Nachrüst-Liste), Rückweg `OLY_MENSCHEN_AUS=tipp`; braucht die Beziehungen. Ersetzt dann S36. Zahlen sind ungemessene Vorschläge (`TIPP` in `lib/ereignisse/tipp-regel.ts`).

- **Wann:** nur rund um ein Transferfenster, je Klub höchstens zwei je Saison (einer je Fenster). **Lücke:** Platz 11 oder schlechter in der eigenen Liga (Kaderstärke der besten sechs ohne Verletzte).
- **Wer:** eigener Spieler mit Moral ab 50 nennt einen Bekannten (ab +10), der in der Lücke mindestens 8 Punkte über dem Sechstbesten liegt, einen Weg hat und dessen Preis-Spanne ins „Transfer frei“ passt. Derselbe Freund nie zweimal.
- **Typen** (`tippTyp`): Ehrlich; Schwärmer (lobt jedes zweite Mal eine Stufe zu hoch); Eigennützig (nennt irgendeinen Freund); Still (nur den besten Freund).
- **Antworten:** Scout hinschicken (Moral +2, Merkliste, Wissen 50 %, ohne Angebot im Fenster −2), „Ich hole ihn“ (+4, Wort wie bei S36), Nein danke (Standard, −2 bis −5). Der Brief selbst hebt das Wissen auf 25 % (nur mit Scouting-Kraft).
- **Anzeige** (`TippBrief.tsx`): Liga-Platz und Kaderstärke vorher und nachher als Spanne, PP je Disziplin, Preis als Spanne. Nie Stärke oder Potenzial des Fremden.
- **Abrechnung** (`takt-tipp.ts`): nach 5 Einsätzen im Klub, PP je Einsatz gegen den Mitspieler-Schnitt: gut (ab Schnitt) oder enttäuschend (unter 70 %) gibt Moral ±3 und Beziehung ±5 mit Bericht; der Tippgeber führt eine Bilanz.
- **KI-Klubs** bekommen keine Briefe; Bekannte zufriedener Spieler stehen auf ihrer Merkliste ×1,1.
- **Ausland:** PP je Disziplin werden in der Schnellwertung nur für solche Bekannte mitgeschrieben, ab dem ersten Spieltag eines neuen Spiels.
- **Wort für die Beziehung:** nur `beziehungsWort`; Verwandte heißen wie in `familie.ts` („meine Tochter“) und zählen mit Teil `familie` auch ohne Beziehungseintrag. Vorgeschichte aus der Lore wird als Zeile gezeigt; Namensvetter bekommen einen eigenen Satz.

## Teil `kabine-paare` (M6 b „Aneinandergeraten“ und „Zusammengewachsen“, 26.12.)

Eigener Teil, damit kein schon angelegtes Spiel mitten im Lauf umschaltet. Zahlen aus dem Konzept „Freundschaft und Streit“, ungemessen
(`KABINE_PAAR` in `lib/ereignisse/katalog-kabine-paare.ts`). T32 und T33 teilen sich den Brief-Platz **Kabine** mit S36/S37 (einer je Halbserie,
Vorrang T32, T33, dann S36/S37).

- **T32 „Aneinandergeraten“:** nach gemeinsamer Niederlage oder verlorenem Platz an den Gleichklassigen, wenn die Passung „reibt sich“ sagt oder
  die Beziehung schon ab −10 liegt. Chance 10 % + 10 je Passungsminus, +10 Hitzkopf, +10 Reibung; ein starker unbeteiligter Kapitän halbiert.
  Höchstens ein Krach je Halbserie (der Platz-Streit T02 zählt mit). **Schon passiert:** beide Moral −2, Beziehung −6 (vor der Wahl gebucht und
  gezeigt).
- **Antworten T32:** Kapitän schlichtet (nur wenn unbeteiligt; Beziehung +5, stark +8, Moral −1), Ring (Fans +2 %, Vorstand −0,1, Beziehung ±6:
  beide fair → Ruhe, sonst Krieg; kein echter Kampf in der Arena), Ansage (Moral nach Rüge, Vorstand +0,1), Laufen lassen (Standard: Beziehung
  −5, Kabine Moral −1).
- **T33 „Zusammengewachsen“:** nur Paare mit gemeinsamen Einsätzen. Freund (ab +30) und Rivalen (ab −30) sind Berichte ohne Wahl (nur für
  menschliche Klubs, kein Brief-Platz), der Bund (ab +60) ist ein Brief. Jede Stufe je Paar einmal (`SpielerBeziehungEintrag.gemeldet`);
  Freundschaften, die schon vor dem gemeinsamen Spielen bestanden, werden nicht gemeldet.
- **Antworten T33:** Gemeinsam auflaufen (Moral +3; 2× dieselbe Disziplin in 3 Spieltagen: gehalten Beziehung +5, gebrochen Moral beider −6),
  Feiern (Fans +1 %, Moral +2, wer Reibung mit einem hat −1), Zur Kenntnis (Standard, ohne Folge).
- **KI:** T32 Publikumsliebling → Ring, Harmonie ab 5 → Kapitän, sonst Ansage; T33 Harmonie ab 7 → Versprechen, Publikumsliebling → Feiern,
  sonst Kenntnis. Delegierte Manager nie Ring, nie Versprechen.
- **Prüffrage:** Auslöser Niederlage/Platz bzw. gewachsene Stufe; Entscheidung Antwort auf den Brief; Folge Moral, Beziehung, Fans, Vorstand,
  Zusage; Echo Einsatzliste, automatische Aufstellung, Arenabote (Ring, Feiern); KI antwortet nach Charakter.

## Teil `versprechen` (M8 „Versprechen, die zählen“, 26.12.)

Zahlen sind Vorschläge und ungemessen. Braucht die Ereignis-Briefe (`ereignisse`): ein Versprechen ist eine Zusage im Ereignisbuch, kein zweites Buch.

- **Aus der Ansprache** (höchstens eins je Ansprache, `POST /api/ansprache` mit `versprechen`): mehr Einsätze (einer mehr als zuletzt, 4 Spieltage),
  die nächsthöhere Kaderrolle (Rest der Saison) oder ein Vertragsgespräch (3 Spieltage, nur bei auslaufendem Vertrag).
  Auch nachreichbar: derselbe Weg ohne Ton, nur an den Spieler der Ansprache dieses Spieltags (`reicheVersprechenNach`).
- **Anzeige (26.12.):** in der Zeile „Ansprache“ höchstens ein Knopf „Etwas versprechen“ mit nur erfüllbaren Angeboten
  (`moeglicheVersprechen`): vor dem Klick Zusage und Frist, die Wirkung erst danach. Mit offenem Versprechen zeigt die Zeile
  dessen Stand statt des Knopfs.
- **Moral** sofort +5 / +6 / +4, **Bruch doppelt** (−10 / −12 / −8), Halten ändert nichts mehr. Dasselbe Versprechen an denselben Spieler bringt
  halb, dann ein Viertel; der Bruch bleibt gleich teuer. Zusagen aus **Briefen** kosten beim Bruch mindestens doppelt so viel, wie die Antwort brachte.
- **Nur Erfüllbares:** nicht bei Verletzung, nicht ohne genug Spieltage und Plätze, keine zweite offene Zusage derselben Art; Rolle nur, wo es
  Kaderrollen gibt; Vertragsgespräch nur, wenn gerade verlängert werden darf. Verletzung oder Sperre ist kein Bruch.
- **Gehalten** ist das Vertragsgespräch erst, wenn dem Spieler ein echtes Angebot vorliegt („Verhandeln“ am Tisch bzw. das Angebot der KI-
  Verlängerung), egal wie es ausgeht, oder wenn verlängert ist. Die KI prüft zugesagte Spieler sofort; bietet sie nicht, ist das Wort gebrochen.
- **Rolle:** in der Saison des Versprechens rechnet nur die Zusage ab (keine zusätzliche Einsatz-Forderung); Rolle und Gehaltsforderung
  bleiben, ab der nächsten Saison gilt sie wie jede Rolle. Wer für die Saison schon eine Rollenzusage hat, bekommt keine zweite.
- **Einsatzliste** zeigt das offene Versprechen mit der vorhandenen Marke; die automatische Aufstellung (KI und delegiert) zieht den Spieler vor.
- **KI:** verspricht mit ihrer Ansprache, wenn die Moral unter 55 liegt (je Klub eins zur Zeit), und darf in Briefen zusagen. Ob sie Wort hält,
  entscheidet die Harmonie des Sportchefs (40 bis 90 %). Ein Vertragsgespräch sagt ein worttreuer Klub nur zu, wenn er wirklich ein Angebot
  vorlegen würde (`kiWuerdeAngebotVorlegen`), sonst verspricht er Einsätze oder Rolle; wer es nicht hält, stellt ohne Rücksicht auf. Nie im Namen eines Menschen.
- Module `lib/morale/versprechen.ts`, `versprechen-kern.ts`; Abrechnung in `lib/ereignisse/takt.ts`.
- **Prüffrage:** Auslöser Ansprache oder Brief; Entscheidung versprechen oder nicht; Folge Moral sofort, Bruch doppelt; Echo Einsatzliste,
  automatische Aufstellung, Klub-Verhältnis, Gehaltsforderung (Rolle); KI hält oder bricht.

## Teil „form“ (M9a, 26.12.)

Zahlen sind Vorschläge und ungemessen (Rechnung über zehn Spieltage: `tests/form-lenken.test.ts`). Form-Punkte 0..100, eine Stufe = 15.

- **Lieblingsdisziplin gespielt:** Formziel +8 (kommt je Spieltag mit 2,4 an). **Frisch** (Erschöpfung nach dem Einsatz ≤ 20): Formziel +6 (1,8).
- **Pause:** gesund, nicht eingesetzt, Form unter 50: Rückkehr zur Mitte 35 % statt 15 % je Spieltag.
- **Formwoche:** höchstens zwei Spieler je Team und Spieltag, gesetzt vor der Wertung; +12 Form (über 50 weich weniger, bei 75 noch 6), dafür an
  diesem Spieltag nur der halbe Trainingszuwachs. Schreibweg `POST /api/training/formwoche`; Kasten „Formwoche“ auf der Trainingsseite (Reiter Planung), gilt mit „Plan übernehmen“.
- **Gewöhnung:** dieselbe Formwoche beim selben Spieler wirkt halb, ab der dritten ein Viertel (Training kostet weiter halb). Nach drei
  Spieltagen ohne Formwoche wirkt sie wieder voll. Gilt für Mensch und KI; die KI setzt nur Spieler, bei denen sie voll wirkt.
- **KI** (auch passive Klubs und delegiertes Training): Lieblingsdisziplin, Frische und Pause gelten von selbst; Formwoche für die zwei tiefsten
  gesunden Spieler mit Form ≤ 30, nach dem Spieltag für den nächsten. Der Mensch überschreibt.
- Module `lib/morale/form-lenken.ts`, `lib/morale/formwoche.ts`, Schritt `lib/season/menschen/form.ts`. Jeder Anteil steht im Form-Verlauf (`s`).

## Teil `karriere` (M11 Teil b, 26.12.)

Code: `lib/alter/karriere-vorzeichen.ts` (Brief, Meldung), `karriere-vorzeichen-lesen.ts` (Abfragen), Schritt `lib/season/menschen/karriere-vorzeichen.ts`.
Briefe laufen als Katalognummer `KV1` im Postfach.

- **Das Zeichen hängt nur am sichtbaren Alter** (ab 33) und liest nie `karriereEnde` oder die Chance. Es kommt also auch bei Spielern,
  die noch lange weitermachen; wer jünger ist, bekommt keins. Kein Text und kein Bericht verrät vorab, wer geht.
- **Höchstens zwei einzelne Briefe je Team und Saison** (die wichtigsten nach Rolle und Stärke), alle weiteren in einer Sammelmeldung
  ohne Wahl. Auch diese Auswahl kennt das Karriereende nicht.
- **Wahl** (Frist 2 Spieltage, ohne Antwort „Abwarten“): große Saison versprechen (Einsatz-Zusage bis zur Mitte, gehalten +0,10 Chance
  auf ein Zusatzjahr, Moral), Ersatz suchen (neues Suchprofil: gleiche Klasse, unter 28; Moral sinkt je nach Wichtigkeit) oder abwarten.
- **Saisonmitte:** je menschlichem Team eine Meldung mit allen Karriereenden im Kader; Gemeldete ohne Karriereende „machen weiter“.
  Mit Porträt und Satz des wichtigsten Betroffenen; bei Karriereenden ein Knopf „Nachfolger suchen“ (Scouting).
- **KI:** dieselbe Wahl nach denselben Fristen; Klubs mit Ersatzwunsch planen Käufe ohne den Spieler (`nachfolgerGesuchtFuer`).
- Zahlen (`VORZEICHEN_ZAHLEN`, `KARRIERE_ZAHLEN.grosseSaison`) sind Vorschläge und ungemessen.

## Derbys mit Wirkung (M4, Teil `derby`, Chris 26.12.)

- Derby = dieselbe Erkennung wie beim Zuschauerfaktor (`lib/rivalries/derby.ts`, Intensität ab 2). Ausgang = Tagespunkte beider Klubs.
- Fan-Stimmung: der Ergebnis-Anteil zählt ×1,5 (nicht beim Remis, und nie gegen die Richtung des Derbys).
- Moral des Kaders: Sieg +2, Niederlage −2, verblasst über 4 Spieltage (Grund „Derby“). Keine Extrapunkte, alle Klubs gleich.
- `seasonState.derbyBuch` hält die Derbys der laufenden Saison (auch Remis).
- Ankündigung: Teamprofil zeigt jeden Derby-Gegner mit Schild „Derby“, die Taktik zeigt das Schild beim nächsten Gegner.

## Lebendige Derbys und Wanderpokal (Teil `derby-lebendig`, Chris 28.12.)

Chris, 28.12.: Heimat und Derbys „passt“. Code: `lib/rivalries/derby.ts` (eine Rechenstelle für die Stärke), `derby-lage.ts`
(Fortschreibung je Spieltag im Schritt „derby“), `derby-texte.ts`. Neu und nachrüstbar, alle Zahlen sind ungemessene Startwerte
(`DERBY_LEBENDIG`).

- **Stärke** = feste Tabelle (Startwert), bei Nachbarn (höchstens 200 Kartenpunkte) mindestens 1,2, plus Zündstoff. Ab 2 Derby.
- **Zündstoff:** enges Spiel 0,8 (höchstens 1 Tagespunkt und 3 % Wertung Abstand), weggeschnappter Spieler (Gebot verloren) 1,2,
  gebrochene Zusage 2,5; unter Nachbarn ×1,5; weiche Bremse statt Deckel. Je gewertetem Spieltag bleiben 95 %.
- **Freunde** (Klub-Beziehung beidseitig ab +1) bekommen keinen Zündstoff; befreundete Nachbarn füllen die Arena ×1,2.
- **Abnutzung:** das n-te weitere Derby eines Klubs in der Saison wirkt 1 / (1 + 0,2 × n) (Zuschauer, Moral, Stimmung).
- **Wanderpokal:** wird durch einen Vorfall aus der Paarung ein Derby, bekommt sie einen Pokal. Er steht beim Sieger bis zum nächsten
  direkten Duell, beim Remis bleibt er. Im Derby um den Pokal: Moral ±1 zusätzlich, Fan-Stimmung +0,25. Kein Geld.
- **Bezeichnung** (28.12., nur Name und Reihenfolge, Wirkung gleich): „Derby“ heißt nur das Duell unter Nachbarn, sonst
  „Erzrivale“ (ab Stärke 4) oder „Rivale“ (`derbyBezeichnung`), auch in Taktik-Kopfzeile, Kalender und Arenabote.
- **Pokalnamen:** `lib/rivalries/pokal-namen.ts`, fest für alle Nachbarpaare und die alten Feindschaften, sonst Vorrat je
  Gebiet; kein Name doppelt. Vergeben erst nach dem ersten Sieg.
- **Anzeige:** Teamprofil „Rivalen & Verbündete“ (drei oben mit Grund und Pokal, erst Pokale, dann Stärke; Rest klein),
  Arenabote `K16`. Sätze wie ein Sportreporter, mindestens drei Fassungen je Anlass (`derby-texte.ts`).
- Gewertete Spieltage liest man über `derbyGewesen` (Buch), nicht über die Stärke von heute.

## Teil `moral-verhalten` (M9b, 26.12.)

Code: `lib/morale/moral-verhalten.ts` (Zahlen, Trainingsfaktor), `lib/season/menschen/moral-verhalten.ts` (Wechselwunsch).
Rückweg `OLY_MENSCHEN_AUS=moral-verhalten`. Alle Zahlen sind Vorschläge und ungemessen (Regler `MORAL_VERHALTEN_ZAHLEN`).

- **Trainingsertrag:** die eigene Moral hebt oder senkt den Zuwachs des Trainingstags, weich bis etwa ±8 %, Nullpunkt 60.
- **Hilfe für Junge:** zufriedene Erfahrene (ab 28) helfen den Jungen (bis 22), unzufriedene bremsen sie, weich bis etwa ±6 %.
  Mehr Zufriedene helfen mehr.
- **Liga-Schnitt bleibt:** beides wird gegen den Liga-Schnitt gerechnet (Moral je Altersgruppe, Hilfe über alle Jungen). Es
  verteilt um und schafft keine Entwicklung. Gelesen wird nur der gespeicherte Moralwert (gezeigt = gebucht).
- **Wechselwunsch:** drei Spieltage in Folge unter der Schwelle (40; Treue 30; Ehrgeizige, Söldner, Diven 46), dann steht der
  Spieler mindestens auf „denkt an Wechsel“, bis er 8 Punkte über der Schwelle liegt (mit Teil `wechsel-pflege` 4). Das wirkt über die vorhandenen Wege auf
  Vertrag und Ablöse; die KI gibt ihn eher ab. Eigene Klubs bekommen eine Postfach-Meldung (`WW1`, ohne Zahlen).
- **Anzeige:** Zeile „Moral im Training“ im Reiter Spieler der Trainingsseite, Zerlegung im Hover (`moralTrainingsErklaerung`).

Rechnung `scripts/rechne-moral-verhalten.ts`, ein Trainingstag am Spielstand vom 26.12. (40 Kader, 572 Spieler):

| Moral aller | Liga | bis 22 | ab 28 | je Spieler (5 % bis 95 %) | je Kader |
|---|---|---|---|---|---|
| wie heute | −0,12 % | −0,35 % | +0,24 % | −6,4 % bis +5,9 % | −10,8 % bis +5,2 % |
| 10 tiefer | −0,16 % | −0,40 % | +0,23 % | −5,6 % bis +7,1 % | −6,8 % bis +7,7 % |
| 10 höher | −0,09 % | −0,27 % | +0,16 % | −5,4 % bis +4,1 % | −10,3 % bis +3,2 % |

31 von 591 Spielern liegen heute unter ihrer Wunsch-Schwelle. Eine ganze Saison ist nicht gemessen.

## Teil `sponsortermin` (M11 Teil a, 26.12.)

Code: `lib/foundation/inbox-sponsor-termin.ts` (Meldungen), `lib/sponsors/sponsor-topf-termine.ts` (`terminLetzteGelegenheit`, `ohneAntwort`).

- Ein offener Termin steht im Postfach bei „Vor dem Spieltag“ (hält den Spieltag nie auf) und ist ein Kandidat der drei Karten (Verein/Welt).
- Vor dem Abschluss, der die KI entscheiden lässt, kommt er neu und ungelesen als „letzte Gelegenheit“; die Karte geht dann vor.
- Ohne Antwort entscheidet wie bisher die KI nach derselben Regel wie bei KI-Teams, und das Postfach sagt, was sie getan hat.
- Fristen, Beträge und KI-Regel sind unverändert. KI-Teams und delegierte Menschen beantworten sofort und bekommen keinen Hinweis.

## Teil `staerke` (M10 „Moral und Form zählen mehr“, 26.12.)

Chris, 26.12.: stärker NUR, wenn man beides selbst beeinflussen kann (Ansprache, Versprechen, Formwoche). Deshalb erst zusammen mit
deren Knöpfen ausliefern. Nur neue Spiele; Rückweg `OLY_MENSCHEN_AUS=staerke`. Zahlen sind Vorschläge und ungemessen
(`FORM_MORAL_STAERKE_ZAHLEN` in `lib/morale/form-moral-modifikator.ts`).

- **Form:** 2,5 % je Stufe (15 Punkte) um 50. **Moral:** 1,2 % je 10 Punkte um 60. Beides läuft weich aus (5,5 % bzw. 4,5 %), kein Deckel.
- **Eine Funktion** (`calculateFormMoralSignal`) für Arena, Einsatzliste, Aufschlüsselung, Profil und die Ersatzrechnung (dort nur die
  Form; die Moral wirkt in der Punkte-Rechnung weiter mit +8 / −10 %).

| Form / Moral je Spieler | bisher | neu |
|---|---|---|
| 75 / 85 | +2,3 % | +6,7 % |
| 65 / 75 (gute Laune) | +1,7 % | +4,3 % |
| 52 / 62 (normal) | +0,5 % | +0,6 % |
| 35 / 45 (schlechte Laune) | −1,2 % | −4,3 % |
| 25 / 30 | −2,3 % | −7,2 % |

Kader-Schnitte am Spielstand vom 26.12. (591 Spieler, Form um 4 angehoben wie in neuen Spielen): bester gegen schlechtesten Klub
5,1 Punkte Abstand (bisher 1,5). Rechnung `scripts/rechne-moral-form-staerke.ts`; keine Spiele und keine Saison gemessen.

- **Offen:** Eignung endet bei 100, bei den allerbesten Werten
  verpufft ein Plus (am Stand 72 von 11.820 Disziplin-Werten über 91).
- **Prüffrage:** Auslöser jeder Spieltag; Entscheidung wen ansprechen, wem etwas versprechen, Formwoche, wen aufstellen; Folge Stärke
  in der Arena; Echo Ergebnis; KI spielt mit (gleiche Kurve, spricht an und setzt Formwochen).

### KI stellt danach auf (Teil `staerke`, `lib/ai/ki-stimmung.ts`)

- Die KI rechnet keine eigene Formel: Sie sieht den Disziplinwert mit genau dem Faktor, den die Wertung bucht. Das gilt für KI-Klubs und für
  die delegierte Einsatzliste eines Menschen (nur die Plätze, die der Mensch offen lässt), auch bei der Kapitänswahl.
- Konsequenz je Sportchef: 0,8 (Mitte), mit Harmonie-Strenge höher, mit Star-Vorliebe niedriger, zwischen 0,5 und 1. Vorschlag, ungemessen.
- Zusagen: Form und Moral verschlechtern den Abstand eines Spielers mit offenem Versprechen zu keinem Mitbewerber.
- Schonen: Abzüge und Schwellen bleiben; beim Tausch eines müden Starters entscheidet unter den zulässigen Ersatzleuten der Wert mit Form und Moral.


## Moral und Verlängern (Stempel `moralAbsage`, Chris 31.12./01.01.)

Chris: Spieler sollen richtig sauer werden und dann nicht verlängern; Moral wird fortgeschrieben statt zurückgesetzt und darf sich über den
Saisonwechsel zur Mitte bewegen. Code `lib/morale/moral-absage-kern.ts`. Neue Spiele sofort, laufende **ab dem nächsten Saisonwechsel**.
Rückweg `OLY_MORAL_ABSAGE=alt`.

- Keine Verlängerung unter Moral 30; Ehrgeizige, Söldner, Diven, Selbstverliebte 36; Loyale 22.
- Keine Verlängerung mit offenem Wechselwunsch, solange die Moral unter der eigenen Wunsch-Schwelle (40/30/46) liegt.
- Söldner sagen nie hart nein: +30 % Gehaltsforderung, darunter unterschreiben sie nicht.
- Sommer: im selben Klub bleibt 80 % des Abstands zu 50, und der alte Stand zählt zu 75 % (vorher 70 % und 38 %).
- Warnung am eigenen Spieler (Vertragsliste, Profil „Vertrag“) auch schon vor dem Wechsel der Regel: „Wird unruhig“ ab 6 Punkten über der Schwelle.

## Teil `wechsel-pflege` (27.12., gegen die Häufung der Wechselwünsche)

Code `lib/morale/wechsel-pflege.ts`, baut auf `moral-verhalten` auf. Nur neue Spiele; Rückweg `OLY_MENSCHEN_AUS=wechsel-pflege`.
Zahlen sind Vorschläge.

- **Rückzug schon ab Schwelle + 4** statt + 8. Neu entsteht ein Wunsch weiter erst nach drei Spieltagen unter der Schwelle.
- **Sorgenfall** = KI-Klub und Wunsch offen oder Moral unter der eigenen Schwelle. **Halten** will der Klub die stärksten 60 % + 3 % je
  Harmonie-Punkt des Sportchefs (60 bis 90 %) und seinen Nachwuchs; die übrigen lässt er ziehen.
- **Halten:** Ansprache (und damit Versprechen) zuerst; +10 in der KI-Aufstellung (mehr Einsätze); trainiert nicht hart und bei Wunsch
  „leicht“ leicht (auch Nachwuchs).
- **Ziehen lassen:** Verkaufsneigung 25 statt 10 bei offenem Wunsch.
- Menschen-Klubs, auch delegierte, berührt nur der Rückzug ab + 4.
- **Prüffrage:** Auslöser tiefe Moral; Entscheidung halten oder abgeben (KI), Ansprache/Versprechen/Einsätze (Mensch); Folge Wunsch fällt
  oder Spieler geht; Echo Training, Aufstellung, Markt.
- Messen: `scripts/miss-wechselwuensche.ts` an einem Stand aus `messe-saisonlauf-echt.ts --spieltage-max 10`.

## Teil `ansage` (P8, 27.12.)

Ansage vor dem Spieltag, gebucht nach dem Spieltag (Schritt nach `derby`). Regeln und Zahlen: `saison-kalender.md`, Abschnitt „Ansage vor dem Spieltag“. Rückweg `OLY_MENSCHEN_AUS=ansage`.

## Teil `wechsel-am-tisch` (27.12., Mechanik-Runde W6)

Offener Wechselwunsch: beim Verlängern 12 % mehr Gehaltsforderung (`WECHSEL_AUFSCHLAG`, Startwert, ungemessen), mit Satz am Verhandlungstisch.
Der Aufschlag fällt weg, sobald die Moral wieder über der Rücknahme-Grenze steht. Ein Wunsch allein sperrt das vorzeitige Verlängern nicht.
Nur neue Spiele; Rückweg `OLY_MENSCHEN_AUS=wechsel-am-tisch`. Code `lib/morale/moral-verhalten.ts`.

## Teil `frust` (27.12., Ausraster und Streit im eigenen Team)

Chris: Wer stark spielt, während das Team schwach ist, soll platzen können, auch mit Beef unter den eigenen Leuten. Nur neue Spiele, Rückweg `OLY_MENSCHEN_AUS=frust`.
Braucht Dirty Sport (I-Spy, Showcase, Hockey). Regeln, Zahlen und Folgen: `dirty-sport.md`, Abschnitt „Frust und Streit im eigenen Team“.
Moral: angeschrien −2, gerempelt −3, „muss alles allein machen“ −2 beim Schreier, aufgerichtet +1, verblasst über 4 Spieltage (`lib/morale/frust.ts`).
**Prüffrage:** Auslöser Spielverlauf und Charakter; Entscheidung beim Kabinen-Brief T32 (Kapitän, Ring, Ansage, laufen lassen); Folge Beziehung und Moral; Echo Aufstellung, Kabine, Zeitung.
Nicht gebaut: „Er hat recht“-Antwort, Sündenbock-Verbindung, Wechselwunsch daraus, Verstärkung versprechen, „knapp verloren“ nach Abpfiff, Weckruf.

## Teil `zwei-ja` (28.12.)

Wechsel und Verlängerung brauchen Ja von Spieler und Klub. Regeltext in `docs/regeln/zwei-ja.md`.

## Teil `wiedersehen` (Schritt 10a, 28.12.)

Chris, 28.12.: Wiedersehen mit dem alten Klub ja, im Streit gegangen = besonders heiß. Zahlen sind Vorschläge und ungemessen
(`WIEDERSEHEN` in `lib/klub/wiedersehen.ts`). Nachrüstbar, Rückweg `OLY_MENSCHEN_AUS=wiedersehen`.

- **Begegnung:** ein Spieler trifft laut Spielplan auf einen Klub, den er verlassen hat (Verkauf, Auflösung, Vertragsende).
- **Im Streit:** Abgang wegen Wort, Spielzeit oder Stimmung (bis drei Saisons) oder `klubBuch` ab −12. Er bekommt für diesen
  Spieltag Form +10 und Moral +6, die Kabine des alten Klubs Form +2 und Moral +1 (einmal je Begegnung).
- **Im Guten** (`klubBuch` ab +12): nur eine Geste in der Zeitung. **Sonst:** nichts.
- Keine Extrapunkte, nichts wird gespeichert. Die Zugabe steckt nur in den Prozenten (`formMoralSignalMitWiedersehen`);
  gespeicherte Form und Moral ändern sich nicht. Arena, Quick-Sim, Einsatzliste und KI lesen dieselbe Funktion.
- **Zeitung:** K06, höchstens eine Geschichte je Ausgabe, der größte Streit gewinnt; vom Grund steht nichts da.

## Teil `nachfolger` (28.12.)

Statt „Leben 2“ kommt ein Nachfolger mit eigenem Profil. Regeltext in `docs/regeln/karriere-ende.md`.

## Das Herz spricht mit (Teil `herz`)

Heimkehr zum Herzensklub, Treue und Wanderlust. Regeltext in `docs/regeln/herz.md`.

## Teil `spieler-tisch` (28.12.)

Verlängern über mehrere Runden am Tisch, Regeltext in `docs/regeln/spieler-tisch.md`.

## Teil `gespraech-zwei` (Lebendige Welt Schritt 5 „Das Gespräch“, 28.12., Rechnung)

Code: `lib/morale/beschwerde-vergleich.ts` (wer), `lib/ereignisse/katalog-beschwerde.ts` (Brief S91), `lib/morale/beschwerde.ts` (Folgen). Aus per `OLY_MENSCHEN_AUS=gespraech-zwei`. Steht in der Nachrüst-Liste, startet ohne Vorgeschichte. Alle Zahlen sind ungemessene Vorschläge.

- **Vergleich** (ab 4 gewerteten Spieltagen): mindestens 3 Ränge und 10 % schwächer, dazu 4 Einsätze mehr (stark ab 6) oder Gehalt ×1,2 und 0,5 C mehr (stark ab ×1,4; dazu „Wann ein Gehalt zählt“). Kein Grund bei Sperre, Verletzung, eigener Schwäche; Zugänge mitten in der Saison zählen bei Einsätzen nicht.
- **Höchstens ein offenes Gespräch je Klub**, jeder Grund einmal je Halbserie und Klub.
- **Wann ein Gehalt zählt** (Chris, 31.12.: „nicht dass das zu krasser inflation führt oder negativer moral weil alle das ablehnen“; „sonst könnte das zu krassen probleemen führen falls mal ein spieler überbezahlt ist, dann wäre man nur doppelt gestraft“): der Mitspieler ist nur der Anlass. **Wunsch** = höchstens die eigene Forderung bei einer normalen Verlängerung, höchstens das Gehalt des Mitspielers. Keine Beschwerde, wenn der Wunsch nicht mindestens 15 % und 0,5 C über heute liegt. **Überbezahlte zählen als Anlass** (Chris: „ja neid und ggf. gehaltsforderungen! ist doch kacke wenn das n feature ist was wir haben aber es nie triggert, mir ging es darum dass die forderung zu hoch war nicht dass es nie triggern soll“): die Höhe bestimmt allein der eigene Wert. **Neid** (`lib/morale/neid.ts`): bekommt ein Schwächerer mehr als 125 % seiner eigenen Forderung, sind fair bezahlte Stärkere neidisch: −4 Moral für 4 Spieltage mit Grund, keine Forderung; höchstens 2 je Überbezahltem und Saison; geprüft reihum ab dem 4. Spieltag, nie zwei Dellen zugleich, nicht mehr im Saisonende-Fenster. Die Delle zählt wie jede Moral: wer knapp an der Grenze steht, kann dadurch wegwollen oder etwas mehr fordern. Teil `gehalt-wert` (neue Spiele, laufende ab dem Saisonwechsel; aus per `OLY_MENSCHEN_AUS=gehalt-wert`). Gilt für Mensch, KI und den heimlichen Weg (`lib/morale/beschwerde-gehalt.ts`, Rechnung nur auf dem Server, `GEHALTS_BESCHWERDE`, Vorschläge).
- **Stufen:** ruhige oder treue Spieler schlucken Kleinigkeiten; sonst Brief S91. LOY und FAI unter 37: kein Gespräch, sondern Zeichen (`abgangsZeichen`, etwa jeder zehnte Fall ohne) und nach 4 Spieltagen Wechselwunsch. Nein bei starkem Grund und LOY unter 50 oder ein gebrochenes Wort: Wechselwunsch; jedes geplatzte Gespräch zählt nur einmal. Jeden offenen Wunsch erfährt der Manager per Meldung, vom heimlichen nur Zeichen aus der Kabine. Presse: `presseAnstoesse`, siehe „Presse P1“.
- **Antworten:** Gehalt (Menschen mit Spieler-Tisch verhandeln, `spieler-tisch.md` „Gehalt aus dem Gespräch“, 31.12.; KI passt an; nur mit Geld und Vorstandsfreigabe, gilt für die ganze Saison, senkt nie; gesperrt, wenn sich sein Gehalt inzwischen geändert hat), Versprechen (Einsätze, Rolle, Vertrag, Trainingszentrum), Nein, Später klären (Vorgabe, auch für delegierte Menschen).
- **Versprechen `gebaeude`:** nur aus der Beschwerde; Termin aus der Bauzeit plus 2 Spieltage, auch über den Saisonwechsel. Die KI gibt es nur, wenn der Bau schon läuft. Ein KI-Klub, der nicht Wort hält, verspricht nichts.
- **Aufschub** einmal je Versprechen (`POST /api/ansprache` mit `aufschub: <eintragId>`); bei Ja −2 Moral, bei Nein −4, bei knapper Kasse „Kannst du überhaupt noch mein Gehalt zahlen?“.
- **Gemessen** (Kopie des Live-Stands, 12 Spieltage, 8 davon nachgerechnet): +14 KB Spielstand (0,03 %), Speicherspitze gleich, erster Spieltag mit dem Teil rund +1,4 s (23 Gespräche auf einmal), danach höchstens +0,2 s. Antworten, die ein KI-Klub nie wählt, werden für ihn nicht gerechnet. Keine Saisonläufe.

Auflösen mit Verzicht (Teil `verzicht`): `aufloesung-verzicht.md`.

- **Anzeige (Schritt 5b, 28.12.):** S91 öffnet im Postfach „Gespräch führen“ als eigene Seite (`app/foundation/gespraech/`). Folgen stehen vor der Wahl **in Worten** da (Ausnahme von „vor der Wahl nichts verraten“, nur dieses Gespräch); Gründe aus `spielerUrteil`, ohne Zahlen. „Später“ antwortet nicht. Aufschub-Knopf an jedem offenen Versprechen; Abgangs-Zeichen leise im Profil (Überblick), nur beim eigenen Spieler.

## Teil `reisen` (Auswärtsreisen, 28.12.)

Chris, 28.12.: „Reisen klein“. Schritt 3 von „Heimat, Reisen und die Pause“; Zahlen aus dem Konzept, ungemessen (`REISE` in
`lib/reisen/reisen-kern.ts`). Fanfahrt und Trainingslager gehören nicht dazu.

- **Kosten je Auswärtsspiel** (Liga 2): 0,06 C + 0,012 C je 100 Meilen, Liga 1 ×1,75; Entfernung aus `lib/welt/klub-heimat.ts`.
  Spiele über Ligagrenzen (Playoff) fahren nicht mit.
- **Wahl nur über 600 Meilen** (rund 4 bis 5 von 10 Auswärtsspielen): günstig ×0,6 und +3 Erschöpfung, normal +1, komfortabel ×1,6 und 0.
  Ohne Wahl normal, nichts wird Pflicht; „immer so“ merkt die Wahl. Kurze Fahrten sind immer normal.
- **Müdigkeit erst nach dem Spiel** und nur für Eingesetzte. Das Ergebnis des Tages bleibt gleich.
- **Automatik** (KI und delegierte Einsatzliste, ohne eigene Wahl): Kasse unter 10 C günstig; ab 20 C und drei Eingesetzten mit
  Erschöpfung ab 40 komfortabel; sonst normal.
- **Reisetopf je Liga:** nach Spieltag 4, 8, 12, 16, 20 (und am letzten) fließt alles zurück, drei Viertel nach gefahrenem Weg, ein Viertel
  zu gleichen Teilen. Je Liga auf den Cent null. Ist der Teil abgeschaltet, wird Bezahltes trotzdem beim nächsten Spieltag zurückgegeben.
- **Anzeige:** eine Zeile in der Einsatzliste (nur auswärts), Zeilen „Auswärtsfahrten“ und „Reisetopf der Liga“ im Kontoauszug. Schreibweg
  `POST /api/reisen`, Buchung `lib/season/menschen/reisen.ts`, Speicher `seasonState.reisen` (laufende und vorige Saison).

## Presse P1 „Er packt aus“ (28.12., Teil `presse`)

Chris, wörtlich (28.12.): „ja ist erlaubt“. Code `lib/morale/presse-kern.ts` (Zustand, Zahlen), `lib/season/menschen/presse.ts` (Schritt), `lib/ereignisse/katalog-presse.ts` (Brief S92). Zustand `seasonState.presse` (nur laufende Saison). Alle Zahlen sind Vorschläge und ungemessen. In der Nachrüst-Liste, Rückweg `OLY_MENSCHEN_AUS=presse`; braucht `gespraech-zwei`.

- **Auslöser** nur `presseAnstoesse`: geplatztes Gespräch eines Spielers, der nicht still (ruhig oder treu) ist. Lautstärke (höherer Wert aus Rampenlicht und Aggressivität): nach gebrochenem Wort ab 50, bei starkem Grund ab 55, bei mittlerem ab 70. Höchstens eine Geschichte je Klub und Halbserie (Ziel: über beide Ligen grob eine alle zwei bis drei Spieltage). Ein Bericht löst nie den nächsten aus. Höchstens 3 neue oder heißer werdende Geschichten je Spieltag über alle Klubs.
- **Je Klub eine laufende Geschichte;** ein weiterer Anlass macht sie heißer (Hitze 1 bis 3). Start 1, nach gebrochenem Wort 2; +1, wenn der Klub in dieser Saison schon einmal öffentlich nachgegeben hat oder ein geklärtes Wort gebrochen wurde.
- **Kosten:** Fans einmalig −0,5/−1/−2 % (nur der Schritt nach oben), Ansehen −1/−2/−4 Plätze von 40 (nur beim Lesen in `zwei-ja-spielstand.ts`), bei Hitze 3 einmal Kabine −1.
- **Abkühlen:** 1 Stufe je Spieltag, nach Sieg 2; danach halbiert sich der Ansehen-Rest je Spieltag. Schweigen und verlieren im nächsten Spiel: Hitze 3.
- **Antworten** (Frist 1 Spieltag, Standard Schweigen): klären (mit Versprechen beendet, halbe Fans zurück; ohne −1 Hitze), den Rücken stärken (beendet, Fans +0,5 %), dagegenhalten (trägt nur nach Sieg, ohne Wortbruch und ohne Publikumsliebling, sonst +1 Hitze und −0,5 % Fans), schweigen. KI nach Harmonie/Manieren des Managers sofort, delegierte Menschen schweigen.
- **Lob:** jedes dritte gehaltene schwere Versprechen eines lauten Spielers, Fans +0,5 %.

## Presse P2 „Gerüchte“ (31.12., Teil `presse-geruechte`)

Code `lib/morale/presse-geruechte.ts` (Zustand, Zahlen), `lib/season/menschen/presse-geruechte.ts` (Schritt), `lib/zeitung/bausteine-geruechte.ts` (K17, K17k). Zustand `seasonState.presseGeruechte` (nur laufende Saison). Alle Zahlen sind Vorschläge und ungemessen. In der Nachrüst-Liste, Rückweg `OLY_MENSCHEN_AUS=presse-geruechte`.

- **Quelle:** abgegebenes Angebot (auch von Menschen, nie Summe), sonst Gebot oder Wunsch eines KI-Klubs. Merkliste, Scouting und Plan von Menschen nie.
- Höchstens ein neues Gerücht je Spieltag, je Spieler eines je Saison, derselbe Interessent erst nach drei Spieltagen wieder.
- **Wortwahl fest:** „sagt“ = Angebot liegt vor, „heißt es“ = Klub will ihn (aufgebauscht), „gemunkelt wird“ = loser Blick oder Ente.
- **Jedes dritte ist eine Ente** (nur KI-Klub als Interessent, nur mit wahrer Tatsache zum Spieler); zwei Spieltage später einmal Richtigstellung, außer der Klub ist inzwischen wirklich dran.
- **Folge:** KI-Klubs mit Bedarf sehen drei Spieltage lang eher hin (Reihenfolge ×1,15), kein anderer Preis, keine neue Marktrunde.
- In der Zeitung höchstens zwei Presse-Meldungen je Ausgabe, „Ausgepackt“ und Gerüchte zusammen.

## Gehälter mit Maß (Teil `gehaltsmass`, 29.12.)

Anlass Fünf-Saisons-Lauf: Gehaltssumme unserer 40 Klubs +47 %, Marktwerte +4 %. Rund 40 Punkte davon sind Aufholen nach dem billigen Startdraft (Gehalt zur Forderung 0,64 auf 0,89). Dauerhaft trieben der Lohnregler (Soll-Kader 14 bei wirklich 16 bis 17, also jede Saison +3 %, Gleichgewicht bei +75 %) und Verlängerungen ohne Konjunktur.

- Lohnregler unserer Ligen (`lohnGebiet`, Olympiade): ruht bei 14 bis 18 Spielern je Klub im Ligamittel (18 = 16 + 2 Entwicklungsplätze, also hebt Kadergröße die Löhne bei uns praktisch nicht mehr) und greift erst außerhalb (`kaderBandAbstand`); der Kassen-Wächter senkt weiter. Kontinente unverändert. Kein Deckel; das eingeplante Wachstum `lohnWachstum` (+1,5 % je Saison) bleibt.
- Verlängern: in mageren Zeiten folgt die Forderung der Konjunktur wie ein Kauf (`verlaengerungsKonjunkturFuer`, Faktor höchstens 1), Mensch und KI gleich. Wer besser wurde, fordert über seinen Marktwert trotzdem mehr.
- Code `lib/contracts/gehaltsmass.ts`, Rückweg `OLY_MENSCHEN_AUS=gehaltsmass`, nachrüstbar am Saisonwechsel.

## Auflösung ohne leere Anfragen (Teil `aufloesung-ruhe`, 29.12.)

Im Lauf lehnten die KI-Klubs jede Anfrage ab, und das ist richtig gerechnet: eine Auflösung bringt keinen Erlös und kostet den Rest, Behalten ist mehr wert. Jedes Nein nahm dem Spieler aber Moral. Mit dem Teil fragt ein Spieler einen KI-Klub nur, wenn der zustimmt; sonst kein Log und kein Abzug (ein Mensch, der das Angebot liegen lässt, kostet auch nichts). Damit er nicht still zufrieden gilt, steht stattdessen sein Wechselwunsch (Teil `moral-verhalten`), den die KI beim Verkaufen liest. Rückweg `OLY_MENSCHEN_AUS=aufloesung-ruhe`, nachrüstbar.

## Vertragswert ohne Geld am Vertragsende (Teil `vertragsende-wert`, 29.12.)

Der Wert, den ein KI-Klub einem Spieler beimisst, rechnete beim Auslaufenlassen noch 0,89 × Marktwert Erlös ein, obwohl das Vertragsende ablösefrei ist. Mit dem Teil (nur zusammen mit `vertragsendeOhneGeld`) bleibt nur der Verkauf VOR dem letzten Vertragsjahr; im letzten Jahr bringt Auslaufen nichts. Verlängern wird unverändert gerechnet, die Ersatzkosten beim Gehenlassen auch.

**Noch aus:** der Teil steht weder in `MENSCHEN_TEILE` noch in `MENSCHEN_NACHRUESTBAR`. An den Ständen S2 bis S6 lohnt sich damit der Verkauf für 11 bis 30 % der Kaderspieler statt 0 bis 3 % (am stärksten ab 34). Vor dem Einschalten eine Marktmessung (nur nach Chris' Ja), dann in beide Listen eintragen.

## Teil `karriere-verletzung` (29.12.)

Eine schwere Verletzung kann die Karriere beenden. Regel: `docs/regeln/karriere-ende.md`, Abschnitt „Karriereende durch schwere Verletzung“.

## Aufstand gegen die Transferliste (31.12., Teil `liste-aufstand`)

Wer gekränkt auf der Transferliste steht, kann sich wehren (Brief S93, Freunde, Presse, wählerischer). Regel: `transferliste.md`, „Aufstand gegen die Liste“.

## Teil `familie` (Familie und Ehe, 2.1.)

Chris, 2.1.: „direkte Verwandtschaft soll nicht einfach nur wie Freunde behandelt werden. Wir haben ja sowas wie Partnerschaften und Ehen. Und Ehe Mutter, Vater, Tochter, wie auch immer, solche Beziehungen zählen natürlich noch mehr“

**Eine Quelle:** `data/source/spieler-familie.json` (219 Paare, von Hand gelesen), Abfrage nur über `lib/beziehungen/familie.ts` (`bandZwischen`, `familienWort` „Tochter“, `meinFamilienWort` „meine Tochter“). **Jeder Brief, jede Geschichte und die Zeitung fragt dort**, bevor ein Paar „Freunde“ oder „Liebespaar“ heißt. Neue Verwandtschaft wird in die Datei eingetragen, nie per Wortsuche geraten.

| Band | im selben Kader | Verkauf des anderen | Wechsel dorthin (zählt wie so viele Freunde) |
|---|---|---|---|
| Ehe, Partner, Eltern und Kind (auch Ziehkind) | +4 | −10 | 3 |
| Geschwister, Zwillinge | +3 | −8 | 2 |
| Onkel, Tante, Cousins, Großeltern, übrige | +2 | −6 | 1,5 |
| zum Vergleich: Bund / Freund | +2 / +1 | −6 / −3 | 1 |
| zerstritten (Reibung oder schlechter) | −3 | 0 | wie ein Rivale |

- Das Band zählt vor der Stufe und verblasst nie; Vertrags- und Karriereende wirken halb. Familie belegt keinen der acht Beziehungsplätze, und der positive Teil der Beziehung schwindet nicht.
- **Weiche Bremse statt Deckel:** Familie und Freunde stehen in einer Staffel (voll, halb, Viertel); bringt die Familie im Kader mehr als +6, zählt der Rest halb. Leona mit Ehemann und drei Töchtern: +7.
- Zahlen sind Vorschläge und nicht gemessen. Nur neue Spiele (Teil `familie` im Stempel `menschenRegel`, nicht nachrüstbar). Rückweg `OLY_MENSCHEN_AUS=familie`.
- Die Wörter (Profil, Briefe) sind reine Anzeige und gelten in jedem Spiel. „Zusammengewachsen“, „jetzt Rivalen“ und „Freund beim Gegner“ gibt es zwischen Verwandten nicht.

**Nicht als Familie gewertet (bleiben Freunde, Chris kann nachtragen):** Gabriel als Vater von Adriana, Miranda und Trish (steht nirgends); Brunhild Faelar (keine Figur im Spiel); Verbände mit „Schwestern/Brüder“ im Namen (Walküren, Orden, Waffen, Clan, Flügel der Burg, Steinbrüder, Spinnen-, Echsen-, Sternen-, Sukkubus-, Hexenhut-, Mond-, Wind- und Blütenschwestern, Schwestern in Stacheln, Killian und Bonehead ausgenommen); Paare, die nur „als Paar jagen“ (Nira/Cheetahr, Shadowmask/Joshi, Rakash/Isla, Stalker/Harbinger, Nightfang/Madonna); einseitige oder bestrittene Verwandtschaft (Dracula/Dr Acula, Malrik/Brother Malrik, Bollum/Fungor, Pan/Asera, Kerrigan/Xal'thrix); Astarra/Devastator (mehrfach entlobt); Splinter/Leonardo, Merrin/Limm, Blaze Hornax/Doc Orion (Ziehkind nur angedeutet); Burnhammer/Lava Golem (Patenkind); Schwesterschiffe und Schwestermodelle.

## Teil `bekannte` (Mitgebrachte Bekannte, 2.1.)

Konzept „Die Welt lebt von allein“, Schritt 2 (Chris, 2.1.: „Ja, beides bauen“). Code `lib/beziehungen/bekannte.ts`, Schritt `lib/season/menschen/bekannte.ts`, Stand `seasonState.bekannte`. Alle Zahlen sind Vorschläge und ungemessen. Nur neue Spiele, nicht nachrüstbar, Rückweg `OLY_MENSCHEN_AUS=bekannte`.

- **Wissen, wer wo war:** nach jedem Spieltag merkt sich das Spiel je Spieler Klub, erste und letzte gesehene Saison (unsere Ligen und Ausland). Leihspieler zählen zum Verleiher. Der erste Blick (Startdraft) ist nie ein Wechsel.
- **Wechsel zu einem unserer Klubs** (Mensch und KI, aus jedem Klub): bis zu zwei alte Mannschaftskameraden werden beiderseits „Bekannter“ (Start 20 − 6/gemeinsame Saisons, nach Passung gewählt; wer sich reibt, bleibt draußen). Bestehende gute Beziehungen zählen nicht zu den zwei, bekommen aber denselben Vermerk. Die Grenze von acht Beziehungen gilt, die schwächste fällt heraus. Familie bleibt Familie.
- **Woher:** am Eintrag steht `zusammen` (Klub, Saisons). Die Akte zeigt „Zwei Saisons zusammen bei …“ mit anklickbarem Klub; gezählt werden nur Saisons, in denen beide dort gesehen wurden.
- **Tipp beim Neuzugang** (nur mit Teil `tipp`): drei Spieltage lang darf der Neue einmal über die Mitgebrachten reden, auch außerhalb der Transferfenster, mit denselben Bedingungen wie jeder Tipp. Er zählt nicht zu den zwei Fenster-Tipps; zusammen höchstens drei Tipps je Klub und Saison.
- **Zeitpunkt:** ein Wechsel wird beim nächsten Spieltagsabschluss erkannt, der Tipp kommt einen Spieltag später.
