# Mini-DM: drei Varianten für mehr Spannung (15.12.)

Mockup: `public/mockups/mini-dm-varianten-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie das Showcase- und das Schach-Mockup. **Nichts ist gerechnet oder gemessen, nichts bestellt, am Arena-Code und an der Wertung ist nichts geändert.** Es sind gestellte Szenen mit Drehbuch.

## Worum es geht

Mini-DM ist Level 2 („schwach“ in der Spannungs-Prüfung): vier Kämpfer pro Runde, **einer je Team**, jeder gegen jeden, k Rollen-Runden zu etwa 31 s (k bis 6) und ein Finale der zwei Besten, zusammen etwa 4 Minuten. Rundenpunkte 4-3-2-1, Ligapunkte 2-1-0-0 (3 für Rang 1 bei 5 oder 6 Slots). Kontakt gibt es schon viel. Es fehlen **Objekte in der Grube** und sichtbar gute Entscheidungen: Chris will Fallen und benutzbare Hindernisse (Pappwand durchbrechen, Robot-Wars-Fallen), vier Teams zugleich.

Vorgabe: **Stufe 1 ohne neue Figuren-Animationen.** Alles läuft mit Gehen, Angriff, Treffer und Tod aus dem Bestand; neu sind nur Requisiten und Effekte (frei bestellbar).

## Gemeinsame Grundlage

- **Grube** 20 × 20 m, Kiesboden, vier Team-Ecken mit Banner und Tor, Ring, Brandflecken, niedrige Glasbrüstung, Zuschauer dahinter. Gemalt, kein Gitter-Look, Welt größer als der Schirm, Regie-Kamera.
- **Vier Kämpfer, vier Teams:** Enforcer (D-P, Hammer, schwer), Elyssa Nightclaw (S-C, Dolch), Camille (H-R, Bogen), Devlish (N-N, Stab und Feuer).
- **Anzeige** in allen Varianten gleich: links Regel und Warum, in der Mitte oben die Vier-Teams-Tafel (Platz, Kämpfer, Leben, Ausschaltungen, Rundenpunkte 4-3-2-1), rechts die Momente zum Anklicken, unten der Vier-Minuten-Streifen mit Spannungskurve (goldene Punkte = Führung wechselt) und die Zeile „Preisschild“.
- **KI dynamisch:** Persönlichkeit gibt nur Neigungen. Jede Figur entscheidet in jeder Lage neu nach `Nutzen = Lage × Neigung + Beziehung (±0,3) + Dranbleiben (0,15) − Risiko`, eine Entscheidung hält mindestens 2 Beats (Modell aus `kampfsystem-leicht-15-12.md`, Abschnitt 7.1). **Keine festen Quoten, keine fest verteilten Rollen.** Freunde und Rivalen verschieben nur leicht, wen man schützt oder jagt.
- **Matrix bleibt gesperrt.** Torment 24 und Health 20 tragen den Kampf wie heute, Power 16, Stamina 16, Will 14; Dexterity 10 wirkt über das Lesen und Umgehen der Fallen. Die Fallen schlagen mit festem Schaden zu, ohne Würfel.
- **Falle heißt immer:** Auslösekreis am Boden, sichtbare Vorwarnung von etwa 0,5 bis 1 s (Glühen, Zischen, Leuchtband), fester Schaden. Wer reinläuft, obwohl es glüht, hat es selbst gewählt; wer geschubst wird, schreibt dem Schubser die Falle gut.
- **Platzhalter, alles gezeichnet:** Stachelfeld, Flammendüse mit Pfosten, Säge, Hammersäule, Pappwand, Sprengfass, Hebelpult mit Kabel, Gitter-Podest, Krone, Abdeckplatten, Banner. Echt vorhanden und genutzt: die vier Figuren mit Laufen, Angriff, Treffer, Tod.

## Die drei Varianten im Überblick

| | A · Die Grube greift an | B · Bastelgrube | C · Kopfgeld und Rache |
|---|---|---|---|
| Idee in einem Satz | Vier Fallen am Rand, je Runde nur zwei scharf; wer geschickt schubst und lockt, gewinnt | Pappwände als Deckung zum Durchbrechen, ein Hebelpult und Sprengfässer: Gegenstände, die man benutzt | Der Führende trägt die Krone (Treffer ×1,5), Ausgeschiedene steigen aufs Podest und dürfen einmal eine Falle gegen ihren Täter zünden |
| Warum man zuschaut | Man sieht die Falle glühen und wartet, wer hineinläuft oder hineingeschubst wird | Man sieht einen Plan reifen: der Tüftler am Hebel, der Schütze am Fass | Führen heißt gejagt werden; der Verlierer redet noch mit |
| Moment 1 | Schubser ins Stachelfeld (−18 %) | Durch die Pappwand (−16 %) | Das Kopfgeld |
| Moment 2 | Der lachende Dritte (stiehlt den letzten Treffer) | Der Hebel (zwei im Feld, −20 %) | Rache vom Gitter (−12 %) |
| Moment 3 | Wer blind jagt, brennt (Flamme −18 %) | Wenn zwei am Fass stehen (−20 %) | Die Krone wandert (dreimal) |
| Entscheidung des Managers | Wen schubse ich wohin, wann lasse ich andere in die Falle laufen | Wo stelle ich mich hin, wann ziehe ich, wann breche ich die Wand | Wann jage ich die Krone, wann lasse ich den Dritten den Sieg stehlen |
| Neu im Kern | Vier Fallen mit Vorwarnung, je Runde zwei scharf (wechselt), Schubsen mit Gutschrift | Pappwand (Deckung, einmal durchbrechbar mit Anlauf), Hebelpult (Tüftler ungeschützt), Sprengfass (Radius 2,4 m) | Kopfgeld-Krone ×1,5, Rache-Falle nur gegen den eigenen Täter, einmal je Runde |
| Neu im Bild | Stachelfeld, Düse, Säge, Hammer, Abdeckplatten | Pappwände, Hebelpult mit Kabel, Fass | Krone, Podest, Auslösekreis in Täterfarbe |
| Aufwand im Bau | mittel | mittel bis hoch | niedrig bis mittel, Wertungsregel braucht Stempel |

## Spannungs-Check (Chris' Prämissen, 15.12.)

Quelle: Maßstab der Spannungs-Doku (4 bis 6 Minuten ohne Spulen) und der Kontakt-Check der Bibel (Zeile 32 in `docs/design/spiel-bibel.md`: knappe Momente und Comebacks, Lesbarkeit, Bild gleich Wertung).

| Kriterium | A | B | C |
|---|---|---|---|
| **Lesbar, wer führt** | Vier-Teams-Tafel mit Platz, Leben, Ausschaltungen, Rundenpunkten; Rangwechsel springen auf | gleiche Tafel, dazu Zeile „wer hält den Hebel“ | gleiche Tafel, Führender trägt sichtbar die Krone |
| **Knappe Momente** | vier Kämpfer um 10 bis 50 % Leben, jede Falle kann einen kippen | Fass und Hebel treffen zwei zugleich | Krone ×1,5 macht jeden Treffer auf den Führenden gefährlich |
| **Wendungen und Comeback** | Führung wechselt viermal (Kurve), Schlusslage Devlish vorn nach Runde 3 | Start Elyssa vorn, Ende Camille: der wartende Schütze gewinnt | Führung wechselt fünfmal, Krone wandert, der Schwächste gewinnt |
| **Höhepunkt am Ende** | Finale: zwei Kämpfer, eine Falle, enge Grube | ein Fass, eine Wand, jeder Gegenstand wirkt einmal | Finale mit Pult am Rand, der Verlierer entscheidet mit; Doppel-K.o. möglich |
| **Vier Minuten ohne Spulen** | je Doppelrunde andere Fallen scharf, der Weg muss neu geplant werden | Wände, dann Hebel, dann Fässer: jede Minute ein neuer Gegenstand | Krone, Podest, Rache: jede Minute eine neue Regel im Bild |
| **Sichtbar gute Entscheidung** | Blick zur Falle, Schubser mit Anlauf, Umweg um das Glühen | der Tüftler schaut vor dem Ziehen zwei Sekunden auf das Feld | wer zum Podest schaut, zielt auf den Täter |
| **Nicht gerusht** | Schubser wird angelaufen und vorbereitet, Vorwarnung 1 s | Fass: 20 s Schleichen hinter Wänden; Hebel: Tüfteln | Rache wartet, bis der Täter im Kreis steht |
| **Nähe-Regel** | Nahkampf ≤ 1,7 m, gemessen 1,0 bis 1,65 m | Nahkampf ≤ 1,7 m, gemessen 0,7 bis 1,6 m | Nahkampf ≤ 1,7 m, gemessen 0,6 bis 1,7 m |
| **Rollen nur als Tendenz** | wer schubst, wer lauert, ergibt sich aus der Lage | wer tüftelt, wer rammt, ergibt sich aus der Lage | wer Krone jagt, ergibt sich aus Lage und Beziehung |
| **Bleibt der Ausgang rangtreu?** (Einschätzung, nicht gemessen) | gut, wenn Fallen fester Schaden und gering bleiben (um 12 bis 20 %) | gut, solange Fass und Hebel mit Vorwarnung wirken | offen: Krone ×1,5 und Rache verschieben Punkte, braucht Messung |

### Nähe-Regel: gemessene Abstände im Mockup

Kontakt nur bei echter Nähe, im Bild geprüft mit `window.__pruefe()` (Abstände je Treffer, Höchstgeschwindigkeit). Ergebnis: **A 12, B 11, C 14 Kontakte, keiner über seinem Höchstwert, keine Figur über 5,6 m/s.** Nahkampf höchstens 1,7 m, Fernschüsse nur mit sichtbarem Geschoss bis 7,2 m, Fallen nur im Auslösekreis.

| Szene | Wer mit wem | Abstand |
|---|---|---|
| A1 Schubser | Elyssa an Camille | 1,65 m |
| A1 Enforcer trifft Camille im Feld | Enforcer, Camille | 1,56 m |
| A2 lachender Dritter | Devlish schießt, Enforcer holt aus | 1,98 m Schuss, 1,48 m Hammer |
| A3 Flamme | Enforcer an der Düse | 0,1 bis 0,18 m am Objekt |
| A3 Elyssa sticht | Elyssa an Enforcer | 1,01 m |
| B1 Wand durchbrechen | Enforcer an Camille | 1,31 m |
| B2 Hebel | Devlish am Pult | 0,7 m |
| B2 Elyssa sticht den Tüftler | Elyssa an Devlish | 1,62 m |
| B3 Fass | Feuerpfeil von Camille, Explosion bei Enforcer und Elyssa | 5,73 m Schuss, Explosion 1,4 und 1,6 m vom Fass |
| C1 Kopfgeld | Camille schießt (6,84 m), Enforcer trifft | 1,61 m |
| C2 Rache | Devlish am Pult, Düse trifft die Täterin | Pult 0,7 m, Flamme 0,1 m |
| C3 Krone | Enforcer an Elyssa, drei Pfeile von Camille | 1,66 m, Pfeile 2,5 bis 3,9 m |

## Variante A · Die Grube greift an

Vier Fallen am Rand: Stachelfeld, Flammendüse, Säge, Hammer. **Je Runde sind nur zwei scharf**, die anderen ruhen unter Platten und wechseln (Runde 1 und 2 Stachelfeld und Düse, 3 und 4 Säge und Hammer, 5 und 6 alle vier). Jede Falle hat ihren Auslösekreis und glüht vor. Wer jemanden hineinschubst, bekommt die Ausschaltung und den Schaden gutgeschrieben (Elyssa schubst Camille ins Feld, −18 %). Der „lachende Dritte“ (Devlish) wartet, bis ein Opfer fast erledigt ist, und nimmt den letzten Treffer. Der blinde Jäger (Enforcer) jagt so fixiert, dass er die Flamme nicht sieht.

Das ist die Linie, die Chris am 12.12. gut fand („Mini-DM mit der Falle, in die man die anderen schubst“).

## Variante B · Bastelgrube

Gegenstände, die man benutzt. **Pappwände** geben Deckung und stoppen Pfeile; man bricht sie mit drei Metern Anlauf durch (Papierfetzen, Treffer, Taumeln) und verliert dabei Tempo und Deckung. Ein **Hebelpult** schaltet das Stachelfeld, der Tüftler steht dabei ungeschützt und wartet, bis zwei im Feld stehen. Ein **Sprengfass** (Radius 2,4 m, −20 %) wird mit einem Feuerpfeil gezündet. Der Fernkämpfer, der 20 Sekunden hinter Wänden nach vorn schleicht, gewinnt die Runde.

Das ist die Robot-Wars- und Pappwand-Idee aus Chris' Wunsch, mit dem Preis, dass jede Nutzung etwas riskiert.

## Variante C · Kopfgeld und Rache

Wer führt (nach Ausschaltungen, dann Leben), trägt die **Krone**: jeder Treffer auf ihn zählt anderthalbfach, er selbst trifft normal. Ausgeschiedene sind nicht raus aus dem Bild, sondern steigen aufs **Gitter-Podest** am Rand und dürfen **einmal je Runde** eine Falle zünden, **nur wenn ihr Täter im Auslösekreis steht** (Vorwarnung 0,9 s, fester Schaden 12 %). Das hält die Falle fair und gibt dem Ausgeschiedenen etwas zu tun, auch wenn er nicht mehr kämpft. Die Krone wandert dreimal; am Ende gewinnt der Schwächste.

## Was sich gut mischen lässt (Empfehlung)

- **A als Grundlage.** Sie trifft Chris' Wunsch am genauesten (Fallen, Schubsen, vier Teams zugleich) und ändert die Rundenlogik `83-01` am wenigsten: zwei Fallen scharf je Runde, fester Schaden, Gutschrift an den Schubser.
- **Aus B die Pappwand** als Würze (Deckung und Durchbrechen mit Anlauf), später Hebelpult und Fass, wenn Chris sie mag. Das gibt „Interaktion mit Objekten“, ohne dass jede Runde alles auf einmal kann.
- **Aus C die Krone** als Comeback-Mechanik (nur sie, ohne Rache) und, falls Chris will, die Rache vom Gitter als eigener späterer Schritt.
- **Slots 2 bis 6:** Bei zwei Slots fehlt der Dritte und die Grube bleibt kleiner mit einer Falle; ab vier Slots gibt es alle vier Teams in einer Runde.

## Risiken (Einschätzung, nicht gemessen)

Alle drei Varianten ändern, wer Punkte bekommt (Falle gutgeschrieben, Krone ×1,5, Rache). Jede braucht daher einen **Stempel** im Spielstand, einen **Rückweg-Schalter** (`OLY_…=alt`), den **Fingerabdruck** der Wertung neu geschrieben mit genannten Zeilen, und die Abnahme: rho in einem Spiel mindestens 0,75, Pp-Abweichung höchstens 25 (heute Mini-DM je Runde rho 0,81 bis 0,84, Pp 6,6 bis 8,4). **Gemessen wird erst nach Chris' Ja** (Mess-Regel). Fallen müssen deterministisch sein: Nähe, sichtbare Vorwarnung, fester Schaden. Die Eignungsmatrix bleibt gesperrt.

## Was es bräuchte (Preisschild, gemeinsam)

- **Keine neue Pose in Stufe 1.** Schubsen läuft mit dem Angriffsbild, Taumeln mit dem Treffer-Bild, Tod mit dem Tod-Bild. Elyssa hat für Nordost und Südost keine Angriffs-, Treffer- und Tod-Bilder; das Mockup weicht auf Ost aus. Im Spiel müssten diese Richtungen für alle vier genannten Figuren geprüft werden (Reparatur nach Regel sofort nachbestellen).
- **Requisiten (frei bestellbar, in Iso und freigestellt):** Stachelfeld, Flammendüse mit Pfosten, Säge, Hammersäule, Abdeckplatten, Pappwand, Sprengfass, Hebelpult mit Kabel, Gitter-Podest, Krone, Team-Banner, Brüstung. Je Stück eine Probe, erst bei „sehr gut“ die Masse (Probe-vor-Masse-Regel).
- **Effekte:** Flammenstoß, Funken, Papierfetzen, Explosion, Zischen und Glühen als Vorwarnung, Konfetti für den Rundensieg.
- **Bau:** A mittel (vier Fallen, Auslösekreise, Schubs-Gutschrift), B mittel bis hoch (Wand-Zustand, Hebel-Kopplung, Fass-Radius), C niedrig bis mittel (Krone) plus Podest-Logik für die Rache.

## Entscheidung von Chris (15.12., 12:27)

- **A und C gefallen, damit wird weitergemacht**; alle Momente aus A und C sind gewollt. Der Bau wird zentral geplant, dieses Mockup bleibt unverändert als Vorlage.
- **Fallen sind neutral und dürfen alle treffen**, auch den, der sie nutzt oder jagt (blinder Jäger in der Flamme, Tüftler am Hebel). Frage 2 ist damit mit Ja beantwortet.
- **Wer besiegt ist, ist tot und kann nicht mehr handeln.** Die Besiegten bleiben in der Arena liegen, im Blut. Frage 3 ist damit entschieden: **die „Rache vom Gitter“ (Moment C2) entfällt**, ebenso das Gitter-Podest. Aus C bleibt die Krone (Kopfgeld, Treffer ×1,5 auf den Führenden, die Krone wandert).
- **Folge fürs Mockup (noch nicht umgesetzt):** Im Mockup verblassen Besiegte nach etwa 2,8 s und Devlish steht in C auf dem Podest. Das gilt nicht mehr: die Tod-Animation endet im liegenden Körper, der bleibt sichtbar bis zum Ende der Runde. Im Spiel kommen die Liegenden bei der nächsten Runde mit der Grube neu.
- Frage 1 (Häkchen) ist mit „A und C, alle Momente“ beantwortet.

## Offene Fragen an Chris (beantwortet, siehe oben)

1. Welche Momente nimmst du mit (Häkchen im Mockup, die Zeile oben rechts lässt sich kopieren)?
2. Dürfen Fallen auch den treffen, der sie nutzt oder jagt (blinder Jäger in der Flamme, Tüftler am Hebel ungeschützt)? Das macht es spannender, kostet aber manchmal den Falschen.
3. Soll ein Ausgeschiedener noch etwas tun dürfen (Rache vom Gitter), oder verlässt er die Grube still?

## Zum Mockup selbst

- Gestellte Szenen von 28 Sekunden in Schleife, **nichts ist gerechnet**. Jede Figur folgt einem Drehbuch aus Zeitmarken (Sekunde, Ort, Aktion). Leben, Ausschaltungen, Rundenpunkte und Rangwechsel in der Tafel sind frei gesetzt. Die Szenen sind Ausschnitte (A aus Runde 3 von 6, B aus Runde 5 von 6, C aus dem Finale).
- Schräge Iso-Ansicht, Regie-Kamera mit Nahaufnahmen auf die Momente, Figuren schauen in Laufrichtung, goldener Ring um das Objekt, um das es gerade geht.
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt der Browser (Schlüssel `oly-mini-dm-varianten-15-12`); die Zeile „Mini-DM-Mischung“ lässt sich kopieren.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Grube), `&pruefe=1` (Abstandsprüfung, auch als `window.__pruefe()`).

Sichtprüfung: Standbilder je Variante bei 1920×1080 und 2560×1440 (liegen in `/mnt/project-files/mini-dm-varianten/`), Prüfung auf Überlauf (linke Spalte, Tafel, Momente, Streifen, Seite) und JS-Fehler bei 1920×1080, 2560×1440 und 1710×1112 für A, B, C: keine Meldung. Bekannte kleine Schönheitsfehler: Namensschilder überlappen manchmal, das Podest ist noch roh gezeichnet, Camilles Todesbild ist bei der weiten Kamera klein.

## Verbrauch

Grobe Selbstschätzung: etwa 100 % Sonnet 5.5, keine Subagenten. Die echten Zahlen stehen in der App.
