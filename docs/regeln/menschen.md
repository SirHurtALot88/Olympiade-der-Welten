# Spur Menschen (Fundament M1, 26.12.)

Chris, 26.12.: alle acht Lücken „Ja, so bauen“, Lücke 7 „Bewährung ohne Rauswurf“.

## Regeln für jedes Paket

- **Nur neue Spiele, ein Stempel:** `seasonState.menschenRegel` mit `teile`. Ein Paket trägt seinen Namen in `MENSCHEN_TEILE`
  (`lib/resolve/menschen-regel.ts`) ein, sobald es fertig ist; laufende Spiele bekommen ihn nicht.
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
- `freundschaft_bund` und `bewaehrung` haben noch keine Quelle: M5 und M12 tragen sie über `chronikFortschreiben` ein.

## Ansprache (M7a, Teil `gespraech`)

Chris, 26.12.: Ja zu „Gespräch: Loben, Klartext oder Ruhe geben“ (löst sein Nein vom 09.12. ab). Ein Klick, kein Dialogfenster.

- Höchstens **eine je Spieltag und Klub**. Wirkung nach Wesenszügen, der falsche Ton schadet; derselbe Ton an denselben Spieler
  wirkt halb, dann ein Viertel (je Saison, nur die guten Anteile). Ohne Ansprache ändert sich nichts.
- **Moral** sofort (verblasst mit dem 55-%-Übertrag des Spieltags), **Formziel** am Ende des Spieltags (30 % davon, Posten `g` im
  Form-Verlauf). Zahlen in `lib/morale/ansprache.ts`, alle ungemessen.
- KI-Klubs sprechen gleich oft mit gleichen Folgen; delegierte Menschen (Bereich „Ereignis-Briefe“) nur, wenn sie selbst nichts
  gesagt haben. Schreibweg `POST /api/ansprache`. Noch keine Anzeige (M7b, erst nach Skizze).

## Gebaute Pakete

- **M3 Zusammenwachsen** (`beziehungen`): `docs/design/zusammenwachsen-26-12.md`.
- **M5 Freundschaft und Moral** (`freundschaft-moral`): `docs/design/freundschaft-moral-26-12.md`.
- **M8 Versprechen, die zählen** (`versprechen`): Abschnitt unten.
- **M6 Teil a Kabinen-Briefe** (`kabine`): Abschnitt unten. Teil b (Aneinandergeraten, Zusammengewachsen) fehlt noch.

## Teil `kabine` (M6 a „Kabinen-Briefe“, 26.12.)

Zahlen sind Vorschläge und ungemessen (`KABINE` in `lib/ereignisse/katalog-kabine.ts`). Braucht die Ereignis-Briefe und die Spieler-Beziehungen.
Eigener Brief-Platz **Kabine** je Halbserie (höchstens einer, ohne Warte-Spieltag, geht vor); ohne Anlass kommt keiner.

- **S36 „Hol meinen Freund“:** eigener Spieler mit Moral ab 50 (nie Käufliche), Freund oder Bund ab +30 außerhalb des Kaders, immer der engste
  erreichbare. Wege: vertragslos (jederzeit), Transferliste, auslaufender Vertrag (ab Saisonmitte), Herauskauf aus dem Ausland; die letzten drei
  nur an den drei Spieltagen vor einem Fenster. Ohne Weg kein Brief. Je Saison einer, derselbe Freund nie zweimal. Nie Stärke oder Potenzial.
- **Antworten:** Merkliste (Moral +2, ohne Angebot im Fenster −2), Zusagen (Moral +4; kommt der Freund: beide +4, Beziehung +10; kein Angebot:
  Moral −8 bis −11, M8 „mindestens doppelt“), Ablehnen (Standard, Moral −2 bis −5 nach Charakter, Vorstand +0,05). Wer geboten hat und leer
  ausgeht, hat sein Wort nicht gebrochen (die Höhe des Angebots wird nicht geprüft).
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

## Teil `versprechen` (M8 „Versprechen, die zählen“, 26.12.)

Zahlen sind Vorschläge und ungemessen. Braucht die Ereignis-Briefe (`ereignisse`): ein Versprechen ist eine Zusage im Ereignisbuch, kein zweites Buch.

- **Aus der Ansprache** (höchstens eins je Ansprache, `POST /api/ansprache` mit `versprechen`): mehr Einsätze (einer mehr als zuletzt, 4 Spieltage),
  die nächsthöhere Kaderrolle (Rest der Saison) oder ein Vertragsgespräch (3 Spieltage, nur bei auslaufendem Vertrag). Noch keine Anzeige zum Geben (Skizze zuerst, M7b).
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
  diesem Spieltag nur der halbe Trainingszuwachs. Schreibweg `POST /api/training/formwoche`, noch ohne Bildschirm.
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

## Teil `moral-verhalten` (M9b, 26.12.)

Code: `lib/morale/moral-verhalten.ts` (Zahlen, Trainingsfaktor), `lib/season/menschen/moral-verhalten.ts` (Wechselwunsch).
Rückweg `OLY_MENSCHEN_AUS=moral-verhalten`. Alle Zahlen sind Vorschläge und ungemessen (Regler `MORAL_VERHALTEN_ZAHLEN`).

- **Trainingsertrag:** die eigene Moral hebt oder senkt den Zuwachs des Trainingstags, weich bis etwa ±8 %, Nullpunkt 60.
- **Hilfe für Junge:** zufriedene Erfahrene (ab 28) helfen den Jungen (bis 22), unzufriedene bremsen sie, weich bis etwa ±6 %.
  Mehr Zufriedene helfen mehr.
- **Liga-Schnitt bleibt:** beides wird gegen den Liga-Schnitt gerechnet (Moral je Altersgruppe, Hilfe über alle Jungen). Es
  verteilt um und schafft keine Entwicklung. Gelesen wird nur der gespeicherte Moralwert (gezeigt = gebucht).
- **Wechselwunsch:** drei Spieltage in Folge unter der Schwelle (40; Treue 30; Ehrgeizige, Söldner, Diven 46), dann steht der
  Spieler mindestens auf „denkt an Wechsel“, bis er 8 Punkte über der Schwelle liegt. Das wirkt über die vorhandenen Wege auf
  Vertrag und Ablöse; die KI gibt ihn eher ab. Eigene Klubs bekommen eine Postfach-Meldung (`WW1`, ohne Zahlen).
- **Offen:** Die Trainingsseite nennt den Moral-Anteil noch nicht (erst nach Skizze).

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
