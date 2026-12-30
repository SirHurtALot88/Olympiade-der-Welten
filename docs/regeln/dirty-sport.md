# Dirty Sport: Stoßen, Rangeln, Duell, Beschützen (ein Baustein für alle Disziplinen)

Chris, 27.12.: „wir haben hier ja einen Dirty Sport und dementsprechend muss es immer die Möglichkeit geben, zu tackeln, zu rangeln“ und
„mir geht es darum dass spieler aktiv konfrontation suchen, manche mehr manche weniger manche wollen ihr aus dem weg gehen“.

- Rechnung: `arena-engine/20-07-kern-dirty-sport.js`. Bild: `20-08-kern-dirty-sport-szene.js`. Zahlen und Wörter stehen nur dort (`DS`), alle noch **unerprobte Startwerte**.
- Stempel `seasonState.dirtySport`, nur neue Spiele, **scharf seit 27.12.** (Rückweg `OLY_DIRTY_SPORT=alt`, `alt-sofort` = Notbremse). Modul `lib/resolve/dirty-sport.ts`.
- **Angeschlossen: I-Spy** (nur Rechnung und Ticker, noch ohne Bild) und **Showcase**, **Hockey**, **Wettessen**, **Football**, **Eiskunstlauf**, **Basketball**, **Takeshi's Castle**, **Speed-Schach** und **Climbing** (Rechnung und Bild; s. unten). Übungsszene: `scripts/dirty-sport-uebung/` (Film: `node scripts/dirty-sport-uebung/film.mjs <ordner> [saat] [sekunden]`). Tests: `tests/dirty-sport-kern.test.ts`, `tests/dirty-sport-stempel.test.ts`.

## Regeln des Kerns

- Ein Stoß passiert nur, wenn beide in Rechnung **und** Bild nebeneinander stehen. Der Kern bewegt nie eine Figur. Kommen sie während einer Szene auseinander (weiter als `nahM` × 1,5) oder muss einer vom Platz, bricht sie ab: kein Sieger, keine Karte aus dem Ausgang.
- **Wollen:** Streitlust (Aggressivität, Kontaktbereitschaft, Ausweichneigung, Nervenstärke; ab 60 sucht er, bis 40 meidet er), Skrupel (Fairness), Beherrschung (Disziplin, Professionalität), Beistand (Loyalität, Teamgeist, Freundschaft). Alles fließend.
- **Können:** vier Dreck-Eignungen aus den Attributen. Zuschlagen (Power, Torment, Dexterity) gegen Einstecken (Health, Will, Stamina); Tricksen (Dexterity, Intelligence, Awareness) gegen Beschützen (Awareness, Health, Determination). Die Eignungsmatrix bleibt unberührt.
- **Keine festen Rollen:** jede Lage wird neu entschieden. Wer gut beschützt, greift auch selbst an, wenn sein Charakter es will. `dsTyp` ist nur eine Beschreibung für die Anzeige, keine Regel.
- Gelegenheitstäter gehen nur auf Angeschlagene oder Abgelenkte los, nie auf Stärkere. Jeder erfolglose Versuch nimmt Lust.
- **Schiri:** hart wird nie gepfiffen. Dreckig (Stoß von hinten): Ermahnung, dann Gelb. Heimlich (Trick): Gelb, hat es gewirkt Zeitstrafe. Krass (Nachtreten): Rot mit `sperre:true`. Er sieht gut die Hälfte; übersehen hebt trotzdem die Spannung und den Frust des Opfers. Zweite Verwarnung = Zeitstrafe, zweite Zeitstrafe = Rot.
- **Duell:** eine große Szene zur Zeit. Gelb für den, der anfängt, der andere wird ermahnt (`duellKarten`: `"beide"` für Hockey, `"keine"` für TDM).
- **Duell im Bild:** die Schläge gehen abwechselnd (Anfänger zuerst, jeder gleich oft): ausholen, zustoßen, zurückweichen, Pause. Nur ein Treffer kostet Kraft („DANEBEN“ sonst).
- **Disziplinen mit Runden** (`c.duellRestS`, Showcase): ein Duell beginnt nur, wenn es samt Sieger vor den Rundenwechsel passt, und wird dafür kürzer. Vorher verschwand es im Bild ohne Sieger.
- **Hockey-Bild:** fällt während Duell oder Streit ein Tor, schneidet die Kamera gut eine Sekunde hin (Band „TOR während des Duells“). Die Rechnung läuft unverändert weiter.
- **Treppe:** Stoß, ab `rangeleiAb` zerren beide (wenn sich der Gestoßene wehrt). Erst am Ende der Rangelei kann daraus ein Duell werden, wenn die Spannung `duellAb` erreicht und beide weiterwollen (`duellLust`). Die Rangelei heizt selbst noch einmal auf. Ausnahme: ein Beschützer, der bei schon hoher Spannung beim Angreifer ankommt, kann direkt ein Duell mit ihm haben.
- **Beschützer laufen beim Anlauf los** (`schutzFrueh`). Vor dem Stoß ist es eine **Rettung** (Ereignis „rettung“, verhindert „schutz“), danach nur **Hilfe** („hilfe“, nichts verhindert). Droht nichts mehr, bricht er ab.
- **Platz ums Duell** (4 m, je Disziplin `buehneM`): dort beginnt nichts Neues, was nebenan läuft, endet sofort, wer da steht, geht zur Seite (Wunsch `abstand`) und schaut zu. Wer an seiner Sache arbeitet (`bleibt(u)` → `true`, z. B. der Rätsler in I-Spy), muss nicht weichen und verliert keinen Zug; Neues anfangen darf er dort trotzdem nicht.
- Prügeln gibt nie Punkte.
- **Eigener Mann als Ziel:** Standard zu. Nur mit `erlaubt("eigener",a,b) === true` und ab 70 Frust; nie Duell, Stoß von hinten oder Trick, höchstens eine Ermahnung, die anderen gehen nur dazwischen.
- **Frust je Spieler** (getrennt von der Spannung je Paar): wächst durch `dsFrustMelde(d,u,menge,grund,wegen)`, schneller bei Reizbaren (Ehrgeiz, Disziplin, Nerven, Aggressivität), kühlt ab. Reaktion nach Charakter: Vulkan, Antreiber, Stiller, dazwischen. Stufen 1 Abwinken, 2 Ausbruch, 3 Alleingang, 4 Aufgeben (nur im letzten Fünftel, `spielAnteil`); ab Stufe 2 höchstens einmal je Team und nie während eines Duells. Ohne den Stempel `frust` wird er nur mitgeschrieben; mit ihm s. Abschnitt „Frust und Streit im eigenen Team“.

## Eine Disziplin anschließen: die sechs Fragen

| Frage | Antwort im Stecker `c` von `dsNeu(c)` |
|---|---|
| 1. Wer steht wo, wer ist frei? | `ort(u)` in Metern (Rechnung), `bild(u)` (gezeigt), `frei(u)`; ggf. `nahM` (enger als 2 m), `rufM`, `sichtM` |
| 2. Was bringt Stören jetzt, was verpasst er? | `nutzen(a,b)` -1..1, `gegenwehr(b,a)`, `angeschlagen(u)`, `abgelenkt(u)` |
| 3. Welche Werte entscheiden den Kampf? | die Dreck-Eignungen (fest); nur Lage-Vorteile über `bonus(u,art)` |
| 4. Was kostet es? | `kosten(u,{art,sek,verloren})`: Züge, Sekunden, Platz oder Kraft abziehen |
| 5. Was ist erlaubt und wo nie? | `erlaubt(art,a,b)` mit `tackling`, `rangelei`, `duell`, `schutz`, `hilfe`, `dreckig`, `trick`; z. B. nie an der Wand |
| 6. Wie oft soll es sich anfühlen? | `haeufigkeit`: `"normal"`, `"selten"`, `"sehr-selten"` |

Fürs Bild: `schiriOrt {x,y}` stellt den Schiri als Figur dazu, `blutig(u)` nennt Figuren, deren Liege-Bilder eingebackenes Blut haben (`data/generated/figuren-eingebackenes-blut.json`; schon ein `tod`-Eintrag in einer Richtung reicht). Sie sacken benommen zusammen statt zu liegen.

Dazu je nach Sport:

- `foul(art,a,b,{dreckig})` → `null`, `"dreckig"`, `"heimlich"` oder `"krass"`: Was ist hier ein Foul? In Showcase, Eiskunstlauf, Tennis oder Schach schon der offene Stoß. Ohne `foul`: hart nie, dreckig schon.
- **Nur ein Schiri:** Hat die Disziplin schon einen (Showcase, TDM, Zeitfahren), ersetzt `urteil({u,gegen,sorte,grund,gewirkt,abstandM})` → `"gelb"`, `"zeit"`, `"rot"`, `"ermahnung"` oder `null` den eigenen samt Hochzählen. Ohne `urteil`: `sehChance(u,sorte)`, Kartenliste `d.karten` (Form wie `kartenAusProtokoll`, ohne Ermahnungen).
- `schiri(vorfall)` führt Strafen aus (der Kern sperrt selbst nur bei Rot). Gibt es `false` zurück (z. B. zu wenige Spieler), wird nur ermahnt. `strafeS(karte)` = Sekunden, die die Strafe das Team kostet.
- `buehneM`, `bleibt(u)`, `duellKarten`, `dauer {tackling,rangelei,duell,abschirmen,hilfe}` (Sekunden, Zahl oder [von,bis]; ein Duell von 8 bis 15 s passt nicht überall), `vomPlatz(u)`, `spielAnteil()`, `melde(ereignis)`, `ausbruch(e)`, `muede(u)`.

**Uhr und Kosten:** `dt` in `dsTakt` sind Zuschauersekunden. `kosten` ist für Disziplinen mit Zügen oder Durchgängen. Läuft die Disziplin in Echtzeit (Hockey), ist die gebundene Zeit schon der Verlust: dann `kosten.sek` **nicht** zusätzlich abziehen, sonst zahlt der Spieler doppelt.

## Ablauf je Spiel

1. `const d = dsNeu(stecker)`, für jeden `dsFigur(d,u,{name,seite,p})`. `p` ist der Kader-Eintrag (`a`, `tp`, `tn`, `cw`, `bz`). Anweisungen vorher mit `chaSetzen` setzen.
2. Jeden Takt `dsTakt(d,dt)`.
3. Je freier Figur: liegt eine Szene (`dsSzeneVon`) an, zusammenrücken; ist er benommen (`dsBenommen`), stehen bleiben; hat er einen Wunsch (`dsWunsch`: `hin`, `weg`, `hinter`, `schutz`, `abstand` mit Punkt), dorthin **laufen**; sonst sein Eigenes. Laufen muss Zeit kosten, sonst gewinnt reines Streitsuchen.
4. Stehen Gegner ohnehin nebeneinander: `dsGelegenheit(d,a,b)`. Steht einer an der Sache des Gegners: `dsTrick(d,a,b,{amZiel:true})`, die Wirkung setzt die Disziplin bei `gelungen`.
5. Anlässe melden: `dsReiz(d,"klau"|"spott"|"knapp"|"foul",a,b)`.
6. Zeichnen: Figuren mit `dsPose(d,u)` (vorhandene Bewegungen; `prog` = Stand der Bewegung 0..1, `vor` = nur gezeigter Versatz zum Gegner in Metern, Blick auf `zu`), den Schiri mit `dsSchiri(d)` (`__schiri`: `walk`, `pfiff` für Pfeife und Karte, `north` beim Wegschauen), Kamera mit `dsKamera(d)` einmischen, danach `dsZeichne(ctx,d,{w,h,schirm,farbe,oben,karten})` (`karten` = `public/sprites/dirty-sport/karte-{gelb,rot}.png`). Im Duell stehen die beiden enger (rund 0,8 m), sonst treffen die Schläge sichtbar ins Leere.
7. Am Ende: `dsBilanz(d)` (Zähler je Spieler) und `d.ereignisse` (oder laufend `c.ereignis(e)`).

## Ereignisse für Beziehungen

Jede Szene meldet `{t, art, wer, gegen, retter, gerettet, sieger, ausgang, fair, dreckig, nachgetreten, abstandM, eigenes, grund, stufe}` mit Namen. `art`: `tackling`, `rangelei`, `duell`, `rettung`, `hilfe`, `aufhelfen`, `trick`, `ausbruch`.
Der Kern **bucht nichts**. Chris, 27.12.: Wer jemanden rettet oder aufpasst, wächst mit ihm zusammen, wer sich duelliert, wird eher zum Rivalen, aber nicht sofort. Die Buchung und ihre Zahlen kommen später aus dem Konzept.

## Verhinderte Leistung (Impact-Rating)

`d.verhindert`: je Vorgang `{t, art, taeter, opfer, sek, abgewehrtVon, folge}`. `art`: `stoerung` (Opfer verlor Zeit), `schutz` (abgewehrt), `strafe` (eigenes Team verlor Zeit). Der Kern rechnet keine Punkte: Die Disziplin bewertet `sek` mit dem erwartbaren Ertrag des Opfers und zählt es in ihren `wert` (keine eigenen PP, Gesamtkonzept Teil 4, Abschnitt 11).

## Anschalten

ID in `DIRTY_SPORT_DISZIPLINEN` eintragen (Umschlag `formatByDisciplineId.dirtySport="neu"`, Abfrage im Motor: `dsAn()`), Module in `arena-engine/reihenfolge.json` für die Disziplin prüfen, dann Abnahme wie immer (rho, Pp, Fingerabdruck ohne Stempel unverändert, Bild ansehen). Die Häufigkeit je Disziplin einstellen: im engen Übungshof passiert viel mehr, als in einem Spiel passieren soll.

## I-Spy (angeschlossen 27.12., `arena-engine/42-03`)

Läuft nur mit `dirtySport` **und** den gemeinsamen Rätseln (`ispyGemeinsam`); ohne beide ist die Rechnung bitgleich. Beides ist für neue Spiele an. **Zwei gegen zwei bleibt beim bisherigen Ablauf** (`ISPY_GEMEINSAM.abJeSeite` 3): mit den neuen Regeln fiel rho dort von 0,76 auf 0,69 (16 echte Paarungen, n=64, vier Saatströme).

- **Andocken:** `ispyEingriffWaehle` (wer raus ist, eine Zeitstrafe absitzt, in Duell oder Rangelei steckt oder zum Streit/Beschützen unterwegs ist, rätselt den Zug nicht) und `ispyEingriffAnwenden` (die Uhr läuft einen Zug = 5 s in 8 Schritten mit Laufwegen, Halle 20 × 8 m, dann wird die verlorene Zeit abgezogen).
- **Kosten in Zügen, nur einmal:** Szenenzeit ÷ 5 s; ein sitzender Schubser kostet das Opfer genau einen Zug, wer abprallt, verliert einen Zug. Trifft es jemanden beim Öffnen, sinkt stattdessen die Chance (wie „wird gestört“). Wer rätselt, bleibt stehen (`bleibt`).
- **Zeichen als Signal** (Chris 27.12., `ISPY_DS_ZEICHEN`): Fragezeichen lockt (`nutzen` +0,3), Ausrufezeichen schreckt ab (−0,3), Lauerer (Ausweichneigung über 60) kommen dafür bei Balken über drei Viertel (+0,4). Reagiert wird ab dem Zug nach dem Zeichen.
- **Klauen** (Chris 27.12.): Das Fragezeichen ist selbst ein Anlass loszulaufen (`anlass` 40 auf die Chance je Wahl, der Charakter zählt weiter), und wer allein daran hängt und in Sicht ist, wird zuerst gewählt (`vorrang`). Dafür ist die Grundhäufigkeit klein. Gegen ihn gibt es nur den Stoß, keine Rangelei. Wer deswegen kam, darf auch klauen, wenn das Zeichen unterwegs verschwindet, solange der andere allein geblieben ist. Sitzt der Stoß, ist der Platz weg (`verdraengt`), das Erarbeitete behält der Verdrängte. Der Dieb rätselt dort weiter, wenn er deswegen kam, lauert oder wenig Skrupel hat. **Zu zweit wird keiner verdrängt.**
- **Fürs Bild** (Bilanz `ispyDirtySportStand()`): `signale` = wer wegen welches Fragezeichens losläuft (`wer`, `ziel`, `fundort`, `geklaut`); Ereignis `tackling` = der Stoß (mit `zeichen` des Gestoßenen); Ereignis `klau` = wer den Platz verliert, an welchem `fundort`, und ob der Dieb übernimmt (`uebernimmt`). Die Ticker-Zeile des Diebs sagt dasselbe.
- **Aus:** `trick` und eigener Mann. **Stellschrauben** (`ISPY_DS`): `haeufigkeit` 0.15 (1 = normal), `rangeleiAb` 22, `duellAb` 30, `duellLust` 3, `schutzFrueh` 0.08. Zeitstrafe = 2 Züge, Rot = Rest des Spiels.
- **Nur mitgeschrieben:** verhinderte Leistung, Ereignisse (Beziehungen), Karten (keine Sperre nach dem Spiel). Sonden `__arena.ispyDirtySport(an, werte)` und `ispyDirtySportStand()`.

**Messung 27.12.** (Tüftel-Fassung mit schärferem Hilferuf, #3438 Stand 01c0c158; Node-Motor, `dauerBloecke("neu2")`, Gast symmetrisch, n=48, vier Saatströme 1337/5000000/770001/5550001, Median über fünf Kaderpaarungen, Mittel der Ströme). Zwei Messkader: `kaderfamilie-live-save.json` (ohne Persönlichkeit und Beziehungen) und dieselben Spieler mit `cw` und `bz` aus dem Live-Stand.

| rho in einem Spiel, reine Eignung | ohne Stören | Stören mit Klau | Stören ohne Klau |
|---|---|---|---|
| 6 gegen 6, Messkader | 0,778 | 0,772 | 0,771 |
| 3 gegen 3, Messkader | 0,776 | 0,780 | 0,780 |
| 6 gegen 6, mit Charakter und Rivalen | 0,778 | 0,770 | nicht gemessen |
| 3 gegen 3, mit Charakter und Rivalen | 0,776 | 0,792 | nicht gemessen |

| Weitere Prüfungen (Messkader) | ohne | mit |
|---|---|---|
| Pp-Abweichung (n=24, zwei Ströme, Schranke 25) | 19,1 / 18,3 | 16,3 / 17,4 |
| klar besseres Team gewinnt (363 Spiele, Stärkeabstand ab 10 %) | 97,0 % | 96,4 % |

| Szenen je Spiel (mit Charakter und Rivalen, n=40 je Kaderpaarung) | Stöße | Rettungen | Rangeleien | Duelle | Spiele ohne Duell | Klaus | Karten |
|---|---|---|---|---|---|---|---|
| 6 gegen 6, Kader wie im Spielstand | 6,1 | 2,9 | 0,9 | 0,7 | 40 % | 1,0 | 0,9 |
| 6 gegen 6, lauter Hitzköpfe | 10,4 | 5,5 | 3,2 | 1,9 | 2 % | 1,8 | 2,7 |
| 6 gegen 6, lauter Ruhige | 2,2 | 0,8 | 0,2 | 0,1 | 91 % | 0,4 | 0,1 |
| 3 gegen 3, Kader wie im Spielstand | 5,9 | 0,6 | 0,6 | 0,6 | 47 % | 2,3 | 0,9 |

Züge je Spiel bleiben 32.

## Showcase (angeschlossen 27.12., `arena-engine/46-17`)

Läuft nur mit `dirtySport` **und** Doppelbühne; ohne beides ist die Rechnung bitgleich.

- **Wer:** alle, die gerade nicht auftreten, stürmen den Act des Gegners oder schützen den eigenen. Der Act fängt nie an, wehrt sich aber.
- **Uhr:** je Durchgang 2 Sekunden in 8 Schritten mit Laufwegen auf der Bühne. Jeder Schritt wird festgehalten (`ds.frames`); das Bild zeigt genau diese Orte und Posen.
- **Kosten:** nur der Act. In der Zeit, in der er benommen ist oder ringt, führt er mit halber Kraft auf (`actAnteil` 0,45); ab Charisma 65 holt er die Hälfte davon zurück. Ein Ensemble-Mitglied, das unterwegs ist, zählt so lange nicht für seinen Act.
- **Impact:** das erwartbar Verhinderte (nach der Eignung des Gestörten) kommt in `u.summe` des Störers bzw. Retters, nie in die Publikum-Gunst. Derselbe gegen denselben: 100, 70, 50 %.
- **Schiri:** derselbe wie bei der Sabotage, mit demselben Kartenstand; erst Ermahnung. Schon der offene Stoß ist auf der Bühne verboten. Zeitstrafe = 3 Durchgänge. Rot = bis zum Ende kein Eingreifen mehr, der eigene Auftritt findet noch statt.
- **Aus:** `trick` (die Sandsack-Sabotage aus 46-08 bleibt der einzige Trick) und eigener Mann.
- **Charakter und Werte** kommen aus dem Kader-Eintrag (`SQUAD`/`OPP`, per Name). `kontaktSpielerMap` ist auf der Bühne leer; wer sie dort liest, rechnet ohne `cw`, `tp`/`tn` und Attribute (Test `tests/showcase-dirty-sport-charakter.test.ts`).
- **Häufigkeit** (`SC_DS`): 0,05, bei kleinen Teams bis doppelt. Mit Charakterwerten aus dem Live-Stand, je Spiel (20 Spiele über alle Kader der Messfamilie): 6 gegen 6 rund 0,8 Stöße, 0,3 Rangeleien, 0,6 Duelle, 5,7 Rettungen, 1 Karte; 3 gegen 3 rund 0,9 / 0,15 / 0,1 / 1,6 / 0,2. Beschützer fangen viele Stöße ab. Ruhige Kader bleiben ruhig.
- **Messung 27.12.** (rho in einem Spiel, reine Eignung, Node-Motor, n=12, Saatströme 1337 und 5000000): 2 bis 6 je Seite mit Charakterwerten 0,80 bis 0,90 (ohne Dirty Sport 0,83 bis 0,91). Vier weitere Ströme bei 2, 3 und 6: 0,77 bis 0,90. Pp-Abweichung 8,8 / 12,8 (zwei Saatstämme, Messfamilie ohne Charakterwerte).
- Sonden `__arena.showcaseDirtySport(an, werte)` und `showcaseDirtySportStand()`.

## Hockey (angeschlossen 27.12., `arena-engine/34-04`)

Läuft mit `dirtySport`, nie im Shootout; ohne Umschlag bitgleich.

- **Der Bodycheck bleibt der Sport** und wird wie bisher gepfiffen. Er ist der Anlass: nach einem sitzenden Check oder Foul geht oft einer aus der Mannschaft des Gecheckten (oder er selbst) auf den Checker los, dessen Leute gehen dazwischen. Wer geht, entscheidet der Charakter.
- **Verlust:** keine eigenen Kosten. Wer in einer Szene steckt, unterwegs ist oder benommen steht, zählt wie nicht auf dem Eis (kein Pass, kein Stockcheck, kein Abpraller); führt er den Puck, bleibt der liegen. Torwarte machen nicht mit.
- **Schiri:** Gelb und Zeitstrafe = 2 Minuten auf der Strafbank (`verhaengeStrafe`), Rot = bis zum Ende. Duell: beide. Bei nur noch drei Feldspielern bleibt es bei der Ermahnung. Tore bleiben.
- **Impact:** das erwartbar Verhinderte (nach der Eignung des Gestörten) kommt in den Wert des Störers bzw. Retters (`feldspielWertHockey`), nie auf den Spielstand. Derselbe gegen denselben: 100, 70, 50 %.
- **Ruhe zwischen Szenen** 22 Zuschauersekunden, höchstens 1 Duell je Spiel. Drittelpause beendet offene Szenen.
- **Häufigkeit** (`HK_DS`, 24 Spiele, Spielstand-Kader, 6 gegen 6): je Spiel rund 6 Stöße, 0,8 Rangeleien, 0,5 Duelle, 1,5 Rettungen, 0,9 Karten.
- **Messung 27.12.** (rho in einem Spiel, reine Eignung, Node-Motor, n=8, vier Saatströme), Mittel mit / ohne Regel: 6 gegen 6 0,78 / 0,79, 5 0,78 / 0,78, 4 0,81 / 0,79, 3 0,81 / 0,83, 2 0,76 / 0,76. Kleinster Einzelstrom 0,70 (2 gegen 2, ohne Regel ebenso).
- **Bild** (`61-32`): Gegenüberstehen quer zum Bild, Unbeteiligte blass, Schläger weg bei Rangelei und Duell, Duell-Tafel mit Kamera nah, der Balken des Verlierers ist erst beim letzten Schlag leer, dann fällt er. Kamera nah an den Beteiligten, Texte in dunklen Kästen, Bestrafte laufen zügig zur Bank. Kurz vor der Pause beginnt keine neue Szene.
- Sonden `__arena.hockeyDirtySport(an, werte)` und `hockeyDirtySportStand()`.

## Football (angeschlossen 28.12., `arena-engine/33-04`, Bild in `61-31`)

Nur neue Spiele (Stempel `dirtySport`); Rückweg `OLY_DIRTY_SPORT`. Das Goal-Line-Format ist ausgenommen.

- **Nach dem Pfiff, die Uhr steht.** Am Ende eines Spielzugs läuft die Szene, die Spieluhr wartet. Zeitbudget je Spiel: im Schnitt rund 10, höchstens rund 15 Sekunden (`budgetS`, `duellBisS`). Erst sieht man den Tackle, dann die Szene.
- **Drei Szenen:** Gerangel nach dem harten Tackle, Blocker stellt sich vor den Quarterback (nach Sack), Frust nach Fumble, Interception oder unvollständigem Pass. Ein Duell höchstens eins je Spiel und nicht in jedem.
- **Tackle ist Sport, Streit ist etwas anderes:** nur der Stoß nach dem Pfiff kostet eine Flagge mit 15 Yards (Offense vom Ort, Defense mit neuem ersten Versuch); gleichen sich beide Seiten aus, verfällt es.
- **Impact:** Verhindertes geht in den Wert des Störers bzw. Retters (`feldspielWertFootball`), nie auf den Spielstand.
- **Bild:** Kamera nah ran, immer nur eine Szene, die anderen treten im Halbkreis zurück, kein großes Band. Der Schiri hält den Ball, beim Gelb eine Karte. Geschubst wird mit dem Körper (keine Angriffs-Bilder mit Schwert oder Bogen).
- **Zahlen** (`FB_DS`) sind Startwerte; Rangtreue-Probe 28.12.: 0,85 mit und ohne Regel.

## Eiskunstlauf (angeschlossen 28.12., `arena-engine/46-19`)

Läuft mit `dirtySport`; ohne Umschlag bitgleich. Die Kür wird vorab gerechnet, die Szenen auch; die Anzeige spielt sie nur ab.

- **Drei Szenen:** Stoß aufs Eis (vor dem Element eines Läufers, der Gestörte verliert Punkte dieses Elements), Dazwischengehen eines Teamkollegen, Krach in der Kiss-and-Cry-Ecke nach der Wertung (Frust, `20-09`). Daraus wachsen Rangelei und selten ein Duell. Nichts davon läuft über einen Rundenwechsel: die Regie hält die nächste Enthüllung an, bis die Szene gezeigt ist.
- **Nicht gebaut:** Sachen aufs Eis werfen, Anrempeln beim Einlaufen.
- **Punkte:** Verlust beim Gestörten, Verhindertes im Impact von Störer bzw. Retter (ganze Punkte), nie auf den Stand. Karten: Jury statt Schiri.
- **Häufigkeit** (`EIS_DS`, 30 Spiele): 3 gegen 3 je Spiel rund 0,7 Stöße, 0,7 Rangeleien, 0,6 Duelle; 6 gegen 6 rund 1,4 / 0,4 / 0,3. Die Szenen verlängern das Zuschauen um rund 15 bis 45 Sekunden.
- **Zuschauen höchstens 3 Minuten** (28.12., nur Anzeige, `eisKurzGruppe` in `46-14`, gilt für alle Spielstände): je Auftritt die letzten zwei Elemente je Läufer und jeder Sturz, die ruhigen davor werden im selben Schritt enthüllt. Ganzes Spiel 6 gegen 6: 2:20 bis 2:50 (vorher 5:30).
- **Krach im Kiss & Cry:** die zwei Streitenden treten im Bild vor die Bande (`eisDsAusDerReihe`).
- **Messung 28.12.** (rho in einem Spiel, Node-Motor, n=12, Ströme 1337 / 5000000), mit (ohne) Regel: 6 gegen 6 0,88 / 0,89 (0,89 / 0,89), 3 gegen 3 0,85 / 0,77 (0,85 / 0,79), 2 gegen 2 0,56 / 0,47 (0,58 / 0,54, auch ohne Regel unter 0,75). Pp 11,2 (ohne 11,2).
- Sonden `__arena.eiskunstlaufDirtySport(an, werte)` und `eiskunstlaufDirtySportStand()`.

## Basketball (angeschlossen 28.12., `arena-engine/34-05`, Bild in `61-32`)

Läuft mit `dirtySport`, nicht in Battle of the Disciplines; ohne Umschlag bitgleich.

- **Drei Anlässe:** hartes Foul am Korb (Antwort nach dem Pfiff, ein Mitspieler geht dazwischen), Ellbogen beim Rebound, Frust nach Ballverlusten, die Körbe kosten.
- **Freiwürfe** warten, solange nach dem Pfiff gerangelt wird (höchstens 18 s). Die Spieluhr steht ohnehin.
- **Schiri:** Gelb = technisches Foul (ein Freiwurf, Ball bleibt), Rot = unsportliches Foul (zwei Freiwürfe, Ball an den Gefoulten), beim nächsten ruhigen Ball. Körbe bleiben.
- **Impact:** das erwartbar Verhinderte kommt in den Wert des Störers bzw. Retters (`feldspielWertBasketball`), nie auf den Spielstand.
- **Bild:** Kamera nah an den beiden, im Bild auf Schlagweite (nur Anzeige, gerechnet bis 2 m), Treffer mit Funke, Verlierer geht zu Boden, Unbeteiligte blass. Fällt währenddessen ein Korb, kommt nur ein Band; kein Kameraschnitt.
- **Häufigkeit** (`BB_DS`, `haeufigkeit` 0,06, `ruheS` 18; 30.12., 40 Spiele mit den Kadern des Live-Stands, 6 gegen 6): je Spiel rund 2,7 Stöße, 0,8 Ellbogen, 2,6 Rettungen, 0,6 Rangeleien, 0,45 Duelle, 0,7 Ermahnungen, 0,4 Karten, 7,5 Frust-Ausbrüche. `frustFaktor` 2,2, weil Basketball weniger Frust-Anlässe hat als Hockey.
- **Spielerdaten** (30.12.): Charakter, Attribute, Beziehungen und Moral kommen über `kontaktSpielerMap` (`30-08`). Bis dahin zählte jeder als Durchschnittsspieler.
- Sonden `__arena.basketballDirtySport(an, werte)` und `basketballDirtySportStand()`.

## Takeshi's Castle (angeschlossen 28.12., `arena-engine/63-13`, Bild `61-24`)

Gilt nur mit `takeshiPool="pool"` und `dirtySport="neu"`. Auf dem Weg zwischen zwei Stationen kommen zwei etwa gleichzeitig an, halten an und tragen es aus: **Stören** (Rempler, Gerangel, Duell), **Beschützen** (ein Teamkollege stellt sich dazwischen oder geht selbst los, hilft auf) und **Wut nach dem Sturz** (Frust-Kern). Höchstens zwei Szenen je Rennen, eine je Welle, höchstens eine davon Wut, zusammen höchstens 12 Sekunden (mit Zeitstrafe etwas mehr, gemessen bis 14). Wer stört oder gestört wird, verliert die Zeit; wer dazwischengeht, bekommt sie gutgeschrieben. Gepfiffen wird nur der Stoß von hinten und das Nachtreten.

Zahlen aus 40 Spielen der Kaderfamilie (Häufigkeit 0,7, gesenkt 28.12., weil ein Kader sonst von 0,76 auf im Mittel 0,74 mit Ausreißer 0,70 fiel): rund 1,25 Szenen je Spiel, rund 4 Sekunden länger, höchstens 12. Der schwächste Kader liegt mit der Regel bei 0,74 bis 0,76 über vier Saatensätze (ohne Regel 0,76 bis 0,79). Die Attribut-Abweichung liegt bei Takeshi schon ohne die Regel weit über 25 (43,9, mit Regel 44,4; 24 Läufe); das ist nicht Teil dieses Anschlusses.

## Speed-Schach (angeschlossen 28.12., `arena-engine/46-20`)

- **Szenen:** Wartende lenken ein Brett ab, ein Spieler trickst an der Uhr des Gegners, ein Verlierer wirft das Brett um. Ein Kollege geht dazwischen oder stellt sich zum Duell. Am Brett sieht man Zögern, Fehlgriff und Zeitnot. Höchstens 3 Szenen je Spiel, höchstens 15 Sekunden zusammen.
- **Wirkung:** Kosten (Zugqualität, Uhr) gehen vor der Brettauswertung in die Züge, das Verhinderte nur bei gezeigter Szene in den Impact. Kern (20-07, 20-08, 61-30) unverändert.
- **Stempel:** `dirtySport` (nur neue Spiele); Umwerfen zusätzlich nur mit `frust`.
- **Spielzeit (höchstens 3 Minuten):** ruhige Züge laufen kürzer (`ruhigTakt`), rund 2:47 statt 3:42 samt Szenen. Nur Anzeigezeit, Rechnung unverändert.
- **Kamera:** nah an das spannendere Brett (das andere als kleine Tafel), bis zu 6 Nahaufnahmen bei Fehlgriff, Zeitnot oder Zögern. Ein umgeworfenes Brett bleibt bis zur nächsten Partie liegen.
- **Werte:** `SCH_DS` in `46-20`, unerprobte Startwerte.

## Climbing (angeschlossen 28.12., `arena-engine/64-10`, Bild in `65-05`)

Läuft nur mit `dirtySport` im Canyon-Format; ohne den Stempel bitgleich. Der Kern bleibt unverändert: benutzt werden seine Entscheidungen (`dsWille`, `dsChance`, `dsUrteil`, `dsFrustMelde`), die Szenen haben ihre eigene kleine Uhr (kein `dsTakt`).

- **Fingertritt:** nur auf demselben Kletter-Abschnitt, wenn der Gegner direkt darunter hängt. Sitzt er (Tricksen gegen Beschützen), rutscht der andere ab. Wer könnte, es aber nicht tut, „lässt es“ sichtbar. Wandrichter: Ermahnung, Gelb oder Zeitstrafe (hängt 3 Welt-Sekunden).
- **Seil halten:** rutscht oder stürzt einer, entscheidet der Seilschaftspartner in Reichweite, ob er ins Seil greift (kostet ihn Zeit, der Sturz wird halb so lang, kein Zurückfallen) oder weiterklettert.
- **Wut:** Faust gegen den Fels, stumm hängen, fluchen oder „jetzt erst recht“, je nach Charakter.
- **Pause an der Wand:** unter 24 % Kraft. Willpower entscheidet, ob er sich durchbeißt, Awareness, ob er sich nicht übernimmt.
- **Immer nur eine Szene**, höchstens 6 je Rennen, Ruhe dazwischen. Kamera nah, alle anderen hinter einem dunklen Schleier, Tafel über den Köpfen mit Ausgang.
- Keine Gutschrift für Helfer in der Zielzeit (die Rangfolge bleibt die Glockenzeit).

## Ausweichen und Davonlaufen (28.12., `arena-engine/20-07`, `dsAusweichArt`)

Chris, 28.12.: „wenn er es mitbekommt, dass jemand ankommt und chargt und ihn tackeln will, gibt es natürlich auch eine Chance auszuweichen. Also es ist nicht einfach so, dass er tanky sein muss […] er kann vielleicht auch dodgen oder ist generell schnell genug wegzurennen“.

- **Bemerken:** vor allem Awareness. Von hinten (dreckiger Stoß) viel schwerer, angeschlagen schwerer.
- **Antwort:** Davonlaufen (deutlich schneller und gerade ohne Streitlust: Speed) oder zur Seite ausweichen (Dexterity und Speed gegen die des Angreifers). Sonst wie bisher: Stoß sitzt oder er hält stand.
- **Folge:** der Angreifer läuft ins Leere und fängt sich erst wieder (`stolperS`), der andere verliert nichts. Keine Impact-Gutschrift. Karten für den Versuch wie bisher.
- **Stempel** `seasonState.ausweichen` (`lib/resolve/ausweichen.ts`, Rückweg `OLY_AUSWEICHEN=alt`): neue Spiele ab Saison 1, laufende mit Streit-Regel ab dem nächsten Saisonwechsel. Der Stempel merkt sich die Disziplinen; eine neu angeschlossene kommt dort mit der nächsten Saison.
- **Angeschlossen: Hockey** (`AUSWEICHEN_DISZIPLINEN`, Stecker `c.ausweichen`, Bewegung in `34-04`). Weitere Disziplinen brauchen beides: den Stecker und eine sichtbare Bewegung ins Leere. Zahlen (`DS.weich`) sind Startwerte.
- **Bild (nach Sichtung 28.12.):** erst fährt der Angreifer bis auf Berührung heran (in Rechnung und Bild), dann springt bzw. spurtet der andere weg, der Angreifer rutscht gekippt vorbei. Das Wort kommt erst danach, über dem Entwischten, gut eine Sekunde. In Szenen ohne Treffer keine Angriffs-Bilder (Bogenschützen rempeln), Kamera nah, die Torwarte dürfen dabei aus dem Bild.
- Messung 28.12. (rho in einem Spiel, n=8, vier Saatströme, mit/ohne): 6 gegen 6 0,79 / 0,78, 3 gegen 3 0,82 / 0,81; in 24 Spielen 136 Stöße, 28 ausgewichen, 4 entwischt. Pp nicht gemessen.
- **Puste (Chris, 28.12.: „dass der Angreifer dann auch ein bisschen Puste verliert“):** kurz nach dem Sprung ruft der Kern `c.puste(u,anteil)`: ins Leere 0,15 vom Vorrat, ausgewichen 0,05, davongelaufen 0,07 (`DS.weich`). Die Puste-Leiste im Hockey wirkt allein nicht aufs Spiel (`30-04`, `tempoMin` 1), deshalb ist man dort zusätzlich außer Atem: Tempo 0,7 für 27 s je Anteil 1 (rund 4 s bzw. 1,4 bis 1,9 s). Eine neue Disziplin braucht Stecker `puste` und eine spürbare Folge. Gleicher Stempel wie das Ausweichen.
- Messung mit Puste (n=8, vier Saatströme): 6 gegen 6 0,79, 3 gegen 3 0,81; in 24 Spielen 133 Stöße mit wie ohne Ausweichen.
- Sonde `__arena.hockeyAusweichen(an)`.

## Frust und Streit im eigenen Team (27.12., `arena-engine/20-09`)

Chris, 27.12.: „wenn jemand gut spielt, aber der Rest vom Team nicht und man denkt, boah, ich könnte das hier gewinnen, aber wegen euch …“.
Stempel `formatByDisciplineId.frust="neu"` (Menschen-Teil `frust`, nur neue Spiele, Rückweg `OLY_MENSCHEN_AUS=frust`). Ohne ihn ist alles bitgleich.
Zahlen stehen in `DSF` und sind **unerprobte Startwerte**. Angeschlossen: I-Spy, Showcase, Hockey, Football, Eiskunstlauf, Basketball, Takeshi's Castle.

- **Auslöser** (Frust wächst im Kern, Stufe und Reaktion wie oben):
  - **Allein gelassen:** einer liefert ≥125 % seiner Erwartung, Team und Rest liegen darunter, die Seite führt nicht. Gemessen **gegen die Erwartung** (Eignung), nicht gegen den Stand, sonst rasten schwache Teams ständig aus.
  - **Selbst schwach** (unter 40 % ab 60 % Spielzeit), **Patzer** eines Mitspielers in enger oder später Lage (je Team nur die ersten zwei), dazu die alten Gründe (Check, nicht gepfiffen, Klau, Spott, Foul).
  - **Charakter und Lage:** Moral (Faktor 0,8 bis 1,3), Rivale als Auslöser (×1,4), Freund (×0,6); Reizbarkeit wie im Kern. Der Kapitän und Freunde gehen beruhigend dazwischen.
- **Szenen:** Abwinken (höchstens 2 Blasen je Spiel), Anschreien mit Antwort, Eigener-Rempler (nur Ermahnung, nie Gelb), Aufbauen/Beruhigen, Solo-Wut ohne Mitspieler-Ziel, Alleingang (nur wo die Disziplin Pässe hat: Hockey spielt dann nicht mehr ab), Aufgeben. Während der großen Szene beginnt weder Duell noch zweiter Ausbruch. Beide müssen nah sein; wer hinläuft und nicht ankommt, winkt nur ab.
- **Bild:** wie beim Duell stehen die beiden frei und zugewandt, der Rest blass, Sprüche in dunklen Kästen (I-Spy `46-16`, Hockey `61-32`, Showcase über `20-08`).
- **Folge im Spiel:** Kosten wie jede Szene (Zeit, Zug), Verunsicherung bei schwachen Nerven. Geholte Punkte werden nie genommen. Im Showcase setzt sich keiner hin (sein Act kommt noch); in Hockey beginnt kurz vor der Sirene kein Streit, und wer auf die Strafbank muss, lässt es.
- **Folge danach:** Begegnungen `angebruellt`, `eigenrempler`, `aufgerichtet` → Beziehung (`lib/beziehungen/begegnungen.ts`); Moral verblassend über 4 Spieltage (`lib/morale/frust.ts`, `seasonState.frustBuch`); Kabinen-Brief T32 beim Ausraster des letzten Spieltags (außer es gab in der Halbserie schon einen Krach oder einer der beiden fällt aus); Zeitung bei einem Eigener-Rempler.
- **Häufigkeit** je Disziplin über `c.frustFaktor` und `c.ausbruchChance` (Chance, dass Stufe 2/3 wirklich losgeht). Gemessen 27.12. (96 Spiele, 8 Kader, 6 gegen 6): Ausraster (Anschreien, Rempler, Alleingang, Solo-Wut) Hockey rund 0,25, I-Spy 0,35, Showcase 0,3 je Spiel; Aufgeben bisher nicht.
- **Ohne die Regel:** 3 × 48 Spiele bitgleich, Fingerabdruck gleich Soll.

### Neue Disziplin anschließen (z. B. Wettessen)

1. `dsFigur(d,u,{…,eig})` mit der erwarteten Stärke je Spieler und `seite` 0/1; im Stecker `c`: `frustFaktor`, `ausbruchChance`, `alleingang:false` ohne Pässe.
2. Jeden Takt oder Durchgang `dsLage(d,dt,{anteil, stand:[s0,s1], leistung:(u)=>…|null})`; bei verbockter entscheidender Aktion `dsPatzer(d,u,{eng,spaet})`.
3. Ziel eines kommenden Streits hält an (`dsErwartet(d,u)`), aufgegebene Spieler gelten als raus (`dsAufgegeben`), der Alleingänger passt nicht mehr (`dsAlleingang`).
4. Im Bild die Szenen `DS_FRUST_SZENEN` mitzeichnen und die Kamera wie beim Duell auf das Paar (`dsImMittelpunkt(d)`).
5. Nach dem Spiel liefert `dsNachlese()` die `begegnungen` (Einbau `90-03`, `dsNachleseNeu()` vor dem Bau).

## Wettessen (angeschlossen 27.12., `arena-engine/46-18`)

Läuft nur mit `dirtySport`; ohne den Umschlag ist die Rechnung bitgleich.

- **Wer:** alle essen gleichzeitig. Wer Streit sucht oder einen Mitspieler schützt, isst in der Zeit nicht. Gegenüber liegt die Tafel dazwischen (2,4 m, zu weit für einen Stoß), also läuft der Angreifer um das Tafelende. Wer ausweicht, bleibt sitzen.
- **Klauen:** über die Tafel nach dem Teller gegenüber greifen (`dsTrick` am Ziel, je Minute höchstens eine Gelegenheit). Gelingt es, fehlen dem Opfer 0,75 Minuten; der Dieb gewinnt nichts.
- **Kosten:** geholte Würstchen bleiben. Verloren geht nur, was während Szene, Weg, Benommenheit oder Strafe nicht gegessen wird. Zeitstrafe = eine Minute, Rot = kein Essen mehr.
- **Impact:** das erwartbar Verhinderte (nach der Eignung des Gestörten) kommt in den Leistungswert des Störers bzw. Retters (`MOTOREN.wettessen.wert()`), nie in die Würstchen des Teams. Nichts für gepfiffene Fouls; derselbe gegen denselben 100, 70, 50 %.
- **Bild:** Szenen laufen auf dem freien Streifen vor der Tafel (hinten würden die Tellerstapel sie verdecken), Unbeteiligte davor werden blass, Kamera-Zoom (Duell vor Rangelei vor Abblocken vor Stoß, sonst Klau-Griff), Schiri am Tafelende mit Karte. Schlag, Fallen und Abblocken kommen aus `scDsRegie` (46-17). Beim Klauen stehen Dieb und Opfer, der Teller wandert. Im Duell kostet jeder Treffer sichtbar Kraft.
- **Messung 27.12.** (rho in einem Spiel, reine Eignung, Node-Motor, n=24, zwei Saatströme, erfundene Charakterwerte 20 bis 90): 6 gegen 6 0,89 / 0,91 (ohne 0,90 / 0,91), 5 gegen 5 0,89 / 0,90 (ohne 0,87 / 0,88), 4 gegen 4 0,87 / 0,82 (ohne 0,82 / 0,84), 3 gegen 3 0,84 / 0,85 (ohne 0,79 / 0,77), 2 gegen 2 0,83 / 0,85 (ohne 0,74 / 0,81). Pp-Abweichung (n=12, Stand vor der Film-Nachbesserung) 8,4 / 10,6.
- **Szenen je Spiel** (30 Spiele): 6 gegen 6 rund 1,7 Stöße, 0,8 Rangeleien, 0,8 Duelle, 0,3 Klaus, 3,7 Rettungen, 1,4 Karten; 3 gegen 3 rund 3,8 / 1,0 / 0,6 / 0,07 / 2,3 / 1,3.
- **Kader-Eintrag:** die Bühne legt keine Rohdaten in `kontaktSpielerMap` ab. Der Anschluss sucht den Spieler deshalb im Kader (`SQUAD`/`OPP`), sonst gelten Charakter und Attribute nicht.
- Sonden `__arena.wettessenDirtySport(an, werte)` und `wettessenDirtySportStand()`.

## Streit kostet Zeit (28.12., Stempel `streitZeit`)

Chris, 28.12.: „Wenn sich leute bei diszis prügeln verlieren sie auf jeden fall etwas zeit“, „Außer es ist grad pause“. Zu den Rennen: „Sprint mit Remplern oder von der Strecke stoßen, sowas ist ja in Ordnung … aber nicht diese Duellprügeleien, … weil die würden ja beide sehr viel Zeit kosten.“

- **Wettessen:** vorher machte verlorene Zeit den Teller oft nur später leer. Jetzt sammelt sie sich je Gang an, bis sie einen Teller kostet; in der Gang-Pause verfällt der Rest. Neue Spiele ab Saison 1, laufende ab dem nächsten Saisonwechsel; Rückweg `OLY_STREIT_ZEIT=alt`, Notbremse `alt-sofort`.
- **Pausen kosten nichts** (Football nach dem Pfiff, Basketball bei stehender Uhr, Wartende bei Showcase, Eiskunstlauf, Schach).
- **Rennen:** Rempler und Von-der-Strecke-Stoßen bleiben. Duellprügeleien (beide bleiben stehen) gibt es in Zeitfahren, Sprint und Staffel nicht und sollen dort nicht angeschlossen werden.

## Noch nicht gebaut

Buchung der Beziehungen aus den Dirty-Sport-Ereignissen (die Frust-Begegnungen werden gebucht), Hass-Prügelei statt Disziplin, Gangart, Bewertung der verhinderten Leistung im `wert` einer Disziplin, Bestechung, Sperre im Spielstand, Folgen bei Fans und Vorstand.

## Offene Punkte

- **Nebenfund Breaking (27.12., nicht Teil dieses Bausteins):** `arena-engine/43-01-breaking-motor.js` meldet Begegnungen mit `art:"rempler"`, aber `PROTOKOLL_ART` in `lib/beziehungen/begegnungen.ts` kennt diesen Schlüssel nicht (dort heißt er `raus`). Die Rempler aus Breaking kommen darum vermutlich nicht in den Beziehungen an. Nur gelesen, nicht nachgestellt.

## I-Spy: erst rätseln, dann Streit (Koordinator-Sichtung 27.12.)

Vor dem ersten geöffneten Rätsel gibt es keinen Stoß. Nach einer Szene ruht der Streit (nach Stoß oder Rangelei 2 Züge, nach einem Duell 3); nur der kurze Griff nach dem Platz am Fragezeichen bleibt erlaubt (`ISPY_DS.ruheZuege`, `ruheNachDuellZuege` in `arena-engine/42-03`). Damit die Zahl der Szenen je Spiel dabei ähnlich bleibt, ist `haeufigkeit` 0,15. Gemessen: rho 6 gegen 6 0,776, 3 gegen 3 0,767.

## Einsatz-PP (Stempel `einsatzPp`, `lib/resolve/einsatz-pp.ts`)

Chris am 29.12., wörtlich: „wenn ein Spieler sich Mühe gibt und für sein Team kämpft, sollte das auch sich in den Player Points niederschlagen. [...] auf der anderen Seite kriegt er am Ende eine Strafe, muss vom Platz [...]. Da sollte es auch die Möglichkeit geben, da ein bisschen mehr letztendlich zu bekommen.“

- Je gelungene harte Aktion 0,3 / 0,2 / je 0,1 PP, höchstens 0,8 je Spieler und Disziplin. Gelb und Rot nehmen nichts weg, die Strafe ist die Sperre.
- Nur PP (Platz, Medaillen und MVS folgen). Disziplinpunkte, Tabelle und rho bleiben unverändert.
- Gezählt in den zehn Dirty-Sport-Disziplinen (Stören, Beschützen; Speed-Schach: gelungener Trick und Rettung) und im Zeitfahren (Rausschub, Sturz am Gegner; Anschieben, Hochziehen für den eigenen Fahrer).
- Nur neue Spiele. Rückweg `OLY_EINSATZ_PP=alt`.
- Karten aus dem harten Spiel (Gelb, Zeitstrafe, Rot) gehen mit derselben Regel ins Kartenkonto: 5 Gelbe oder 1 Rot = 1 Spieltag Sperre (Koordinator 29.12.).
- Nicht gebaut: PP fürs Verletzen eines Gegners (die Einsatzverletzung ist ein Wurf ohne Verursacher).
