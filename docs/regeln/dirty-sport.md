# Dirty Sport: Stoßen, Rangeln, Duell, Beschützen (ein Baustein für alle Disziplinen)

Chris, 27.12.: „wir haben hier ja einen Dirty Sport und dementsprechend muss es immer die Möglichkeit geben, zu tackeln, zu rangeln“ und
„mir geht es darum dass spieler aktiv konfrontation suchen, manche mehr manche weniger manche wollen ihr aus dem weg gehen“.

- Rechnung: `arena-engine/20-07-kern-dirty-sport.js`. Bild: `20-08-kern-dirty-sport-szene.js`. Zahlen und Wörter stehen nur dort (`DS`), alle noch **unerprobte Startwerte**.
- Stempel `seasonState.dirtySport`, nur neue Spiele, **vorerst aus** (`OLY_DIRTY_SPORT=neu` schaltet ein, `alt-sofort` = Notbremse). Modul `lib/resolve/dirty-sport.ts`.
- **Noch ist keine Disziplin angeschlossen** (`DIRTY_SPORT_DISZIPLINEN` ist leer). Übungsszene: `scripts/dirty-sport-uebung/` (Film: `node scripts/dirty-sport-uebung/film.mjs <ordner> [saat] [sekunden]`). Tests: `tests/dirty-sport-kern.test.ts`, `tests/dirty-sport-stempel.test.ts`.

## Regeln des Kerns

- Ein Stoß passiert nur, wenn beide in Rechnung **und** Bild nebeneinander stehen. Der Kern bewegt nie eine Figur.
- **Wollen:** Streitlust (Aggressivität, Kontaktbereitschaft, Ausweichneigung, Nervenstärke; ab 60 sucht er, bis 40 meidet er), Skrupel (Fairness), Beherrschung (Disziplin, Professionalität), Beistand (Loyalität, Teamgeist, Freundschaft). Alles fließend.
- **Können:** vier Dreck-Eignungen aus den Attributen. Zuschlagen (Power, Torment, Dexterity) gegen Einstecken (Health, Will, Stamina); Tricksen (Dexterity, Intelligence, Awareness) gegen Beschützen (Awareness, Health, Determination). Die Eignungsmatrix bleibt unberührt.
- **Keine festen Rollen:** jede Lage wird neu entschieden. Wer gut beschützt, greift auch selbst an, wenn sein Charakter es will. `dsTyp` ist nur eine Beschreibung für die Anzeige, keine Regel.
- Gelegenheitstäter gehen nur auf Angeschlagene oder Abgelenkte los, nie auf Stärkere. Jeder erfolglose Versuch nimmt Lust.
- **Schiri:** hart wird nie gepfiffen. Dreckig (Stoß von hinten): Ermahnung, dann Gelb. Heimlich (Trick): Gelb, hat es gewirkt Zeitstrafe. Krass (Nachtreten): Rot mit `sperre:true`. Er sieht gut die Hälfte; übersehen hebt trotzdem die Spannung.
- **Duell:** eine große Szene zur Zeit. Gelb für den, der anfängt, der andere wird ermahnt (`duellKarten`: `"beide"` für Hockey, `"keine"` für TDM).
- **Duell im Bild:** die Schläge gehen abwechselnd (Anfänger zuerst, jeder gleich oft): ausholen, zustoßen, zurückweichen, Pause. Nur ein Treffer kostet Kraft („DANEBEN“ sonst).
- **Platz ums Duell** (`DS.buehneM`, 4 m): dort beginnt nichts Neues, was nebenan läuft, endet sofort, wer da steht, geht zur Seite (Wunsch `abstand`) und schaut zu.
- Prügeln gibt nie Punkte. Kosten der Szenen meldet der Kern, die Disziplin zieht sie ab.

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

Dazu je nach Sport: `duellKarten`, `sehChance(u,sorte)` (Schiri-Persönlichkeit), `schiri(vorfall)` (Zeitstrafe und Platzverweis **ausführen**: der Kern sperrt selbst nur bei Rot), `melde(ereignis)` (Kommentar), `muede(u)`.

## Ablauf je Spiel

1. `const d = dsNeu(stecker)`, für jeden `dsFigur(d,u,{name,seite,p})`. `p` ist der Kader-Eintrag (`a`, `tp`, `tn`, `cw`, `bz`). Anweisungen vorher mit `chaSetzen` setzen.
2. Jeden Takt `dsTakt(d,dt)`.
3. Je freier Figur: liegt eine Szene (`dsSzeneVon`) an, zusammenrücken; ist er benommen (`dsBenommen`), stehen bleiben; hat er einen Wunsch (`dsWunsch`: `hin`, `weg`, `hinter`, `schutz`, `abstand` mit Punkt), dorthin **laufen**; sonst sein Eigenes. Laufen muss Zeit kosten, sonst gewinnt reines Streitsuchen.
4. Stehen Gegner ohnehin nebeneinander: `dsGelegenheit(d,a,b)`. Steht einer an der Sache des Gegners: `dsTrick(d,a,b,{amZiel:true})`, die Wirkung setzt die Disziplin bei `gelungen`.
5. Anlässe melden: `dsReiz(d,"klau"|"spott"|"knapp"|"foul",a,b)`.
6. Zeichnen: Figuren mit `dsPose(d,u)` (vorhandene Bewegungen; `prog` = Stand der Bewegung 0..1, `vor` = nur gezeigter Versatz zum Gegner in Metern, Blick auf `zu`), den Schiri mit `dsSchiri(d)` (`__schiri`: `walk`, `pfiff` für Pfeife und Karte, `north` beim Wegschauen), Kamera mit `dsKamera(d)` einmischen, danach `dsZeichne(ctx,d,{w,h,schirm,farbe,oben,karten})` (`karten` = `public/sprites/dirty-sport/karte-{gelb,rot}.png`). Im Duell stehen die beiden enger (rund 0,8 m), sonst treffen die Schläge sichtbar ins Leere.
7. Am Ende: `dsBilanz(d)` (Zähler je Spieler) und `d.ereignisse` (oder laufend `c.ereignis(e)`).

## Ereignisse für Beziehungen

Jede Szene meldet `{t, art, wer, gegen, retter, gerettet, sieger, ausgang, fair, dreckig, nachgetreten}` mit Namen. `art`: `tackling`, `rangelei`, `duell`, `rettung`, `hilfe`, `aufhelfen`, `trick`.
Der Kern **bucht nichts**. Chris, 27.12.: Wer jemanden rettet oder aufpasst, wächst mit ihm zusammen, wer sich duelliert, wird eher zum Rivalen, aber nicht sofort. Die Buchung und ihre Zahlen kommen später aus dem Konzept.

## Anschalten

ID in `DIRTY_SPORT_DISZIPLINEN` eintragen (Umschlag `formatByDisciplineId.dirtySport="neu"`, Abfrage im Motor: `dsAn()`), Module in `arena-engine/reihenfolge.json` für die Disziplin prüfen, dann Abnahme wie immer (rho, Pp, Fingerabdruck ohne Stempel unverändert, Bild ansehen). Die Häufigkeit je Disziplin einstellen: im engen Übungshof passiert viel mehr, als in einem Spiel passieren soll.

## Noch nicht gebaut

Buchung der Beziehungen aus den Ereignissen, Hass-Prügelei statt Disziplin, Gangart, eigene PP für Aufpasser und Störer, Bestechung, Sperre im Spielstand, Folgen bei Fans und Vorstand.

## Offene Punkte

- **Nebenfund Breaking (27.12., nicht Teil dieses Bausteins):** `arena-engine/43-01-breaking-motor.js` meldet Begegnungen mit `art:"rempler"`, aber `PROTOKOLL_ART` in `lib/beziehungen/begegnungen.ts` kennt diesen Schlüssel nicht (dort heißt er `raus`). Die Rempler aus Breaking kommen darum vermutlich nicht in den Beziehungen an. Nur gelesen, nicht nachgestellt.
