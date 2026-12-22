# Ereignis-Briefe (Stempel `ereignisse`)

Katalog und Mockup: `docs/design/ereignis-katalog-21-12.md`, `public/mockups/ereignis-katalog-21-12.html`.

## Chris, wörtlich

- 21.12.: Welt-Ereignisse sind rot im Postfach, „Weiter“ ist gesperrt, bis sie abgehandelt sind, die Leertaste springt zuerst hin.
- 22.12.: „Bei den Ereignissen würde ich trotzdem weiterhin dabei bleiben. Dass man die abhandelt. Also weiter sperrt weiterhin alle.“
- 22.12.: „ist freigegeben bitte ereignisse so bauen“
- 22.12.: „Moral -2 wirkt so lapidar gegen den Boost an Fans? Finde es sollte auch davon abhängen was für einen charkater der spieler hat und seiner wichtigkeit. Hohe wichtigkeit kann mehr bringen aber kostet den spieler mehr moral wenner keinen bock auf so events hat“

## Regeln

- **Nur neue Spiele**, Rückweg `OLY_EREIGNISSE=alt`. Abfrage nur `ereignisseAktivFuer(gameState)`.
- **Wertung und Spielerwerte bleiben unberührt.** Erlaubte Hebel: Kasse, Moral, Vorstandsvertrauen, Fans, Vormerken, Zusage, Beziehung, Merkliste.
- **Gezeigt = gebucht:** Was an einer Antwort steht, passiert genau so. Texte versprechen nichts, was keine Mechanik einlöst; Zahlen kommen aus dem Spielstand.
- **Geld wird genau einmal gebucht** und steht im Ereignisbuch; Kontoauszug und GuV lesen es von dort.
- **Takt:** je Team und Halbserie ein Spieler-, ein Team- und ein Liga-Brief, höchstens ein neuer je Spieltag und zwei offene. Frist zwei Spieltage, dann gilt die Standardantwort.
- **Börsen-Briefe** (W01, W02) kommen nur zum Saisonstart mit dem echten Weltfaktor. Ein Einbruch mitten in der Saison (W05) bleibt gesperrt.
- **Grundsatz (22.12.):** Nichts tun ist nie die beste Antwort, und keine Antwort hat nur Vorteile.
- **Welt-Briefe** sind Pflicht (Chris, alle ohne Ausnahme; ohne Wahl genügt „Gelesen“): keine Frist, „Weiter“ ist gesperrt, „Alle gelesen“ lässt sie aus. KI-Teams und delegierte Bereiche (`ereignisse`) antworten sofort und halten niemanden auf.
- **Ein Welt-Brief je Spieltag** (`lib/ereignisse/takt-liga-welt.ts`): alle fälligen Meldungen stehen zusammen, mit höchstens einer Entscheidung. Höchstens drei je Saison (Start, nach der Mitte, ein Anlass), keine Meldung zweimal.
- **Liga-Lagen:** je Halbserie genau eine, für alle Klubs dieselbe, je Saison jede höchstens einmal.
- **Nachträge** (zweite Rate, Rückfluss aus dem Liga-Topf, Ausgang eines Duells) sind eigene Berichte und zählen nicht als Brief (`nachtrag`).
- **Gewöhnung statt Deckel:** dieselbe Geste wirkt beim zweiten Mal halb, ab dem dritten Mal ein Viertel.

## Charakter und Wichtigkeit

Trifft ein Brief einen bestimmten Spieler, hängen die Folgen an ihm (`lib/ereignisse/charakter.ts`).

- **Wichtigkeit:** das gegebene Rollen-Versprechen, sonst der Rang im Kader. Ergänzung (Ersatz, Reserve), Stammspieler (Stamm, Rotation), Star (Star, Schlüsselspieler).
- **Haltung:** je Anlass zählen bestimmte Wesenszüge als passend oder störend (`ANLAESSE`). Mehr passende als störende heißt „mag es“, umgekehrt „mag es nicht“, sonst neutral. Jede Vorlage nennt ihre Anlässe in `charakter` (leer, wenn sie keinen bestimmten Spieler trifft).
- **Fest im Brief:** die Zahlen und ein kurzer Grund werden beim Zustellen in den Brief geschrieben.
- **KI:** bei S16 und L18 wählt sie nach genau diesen Zahlen die beste Antwort (1 je Fan-Prozent, 0,5 je Moral-Punkt, 10 je Vertrauens-Punkt, −2 je C). Geld gibt sie nur ab 20 C Kasse aus, delegierte Manager nie.
- **Nula (Chris 22.12., wörtlich):** „P-S versucht auch immer Nula happy zu halten wenn es netscheidungen dafür gibt weil sie so wenig spielt soll sie wneigstens abseits vom platz happy sein“. Führt der Computer P-S (auch delegiert), nimmt er die Antwort mit der besten Wirkung auf Nulas Moral und verspricht keine Einsätze; delegierte Manager weiter nie mit Geld. Der Mensch entscheidet selbst. Unverkäuflichen Spielern wird bei S03 kein Wechsel angeboten (`lib/ereignisse/takt.ts`).
- Folgen für den ganzen Kader (T05 „Feiern lassen“, T06, T07, L12, W02) sind weiter für alle gleich.

### Moral und Nutzen je Spieler

Je Zelle: Ergänzung / Stammspieler / Star.

| Brief, Antwort | Moral: mag es | Moral: neutral | Moral: mag es nicht | Nutzen |
|---|---|---|---|---|
| L18 Spieler schicken (je Spieler) | +2 / +2 / +2 | −2 / −3 / −4 | −6 / −9 / −12 | Fans +1 / +2 / +2,5 % |
| S16 Öffentlich entschuldigen | +1 / +1 / +1 | −3 / −4 / −5 | −6 / −8 / −11 | Fans +2 / +3 / +4 % |
| S16 Intern rügen | −2 / −2 / −3 | −4 / −5 / −6 | −7 / −9 / −11 | Vertrauen +0,05 / +0,1 / +0,15 |
| S16 Decken (ohne Charakter) | +4 / +5 / +6 | +4 / +5 / +6 | +4 / +5 / +6 | Fans −1 / −2 / −3 % |
| S03 Vertrösten | −1 / −2 / −3 | −3 / −5 / −7 | −6 / −9 / −12 | keiner |
| S03 Wechsel anbieten | +3 / +4 / +5 | +1 / 0 / −2 | −4 / −6 / −9 | vorgemerkt, Fans −0,5 / −1 / −3 % |
| T05 Fokus halten (wer spricht) | +4 / +5 / +6 | +3 / +3 / +3 | −2 / −3 / −4 | keiner |

S03 „Einsätze zusagen“: Moral +5 sofort, gehalten +3, gebrochen −8 / −10 / −14.

Zum Vergleich L18: „Stand bezahlen“ bringt Fans +3 % für 0,5 C, „Absagen“ Fans −2 %. Zwei Stars bringen also bis zu +5 %, kosten bei zwei Unwilligen aber zusammen 24 Moral.

## Liga-Lagen und Welt-Meldungen

Vorlagen in `lib/ereignisse/katalog-liga-welt.ts`.

| Nr. | Worum es geht | Antworten und Folgen |
|---|---|---|
| L08 | Ein Wunderkind (höchstens 19, ohne Vertrag bei uns) macht die Runde. In etwa jedem dritten Fall ist nichts dran, der Brief sieht gleich aus. | Merken (Merkliste) oder ignorieren |
| L11 | Bücherprüfung, höchstens jede zweite Saison | 1 C sofort, zweimal 0,55 C oder Einspruch (0,3 C Gebühr, 0,5 C, Vertrauen −0,1). Alles geht auf den Cent zu gleichen Teilen an alle zurück, sobald alle geantwortet haben. Zahlen ist Pflicht, auch bei leerer Kasse. |
| L13 | Hitzewelle, nur erste Halbserie und nur mit Fans | Freigetränke (0,3 C an die Stadt, Fans +2 %) oder nichts (Fans −2 %) |
| L19 | Kampfansage des nächsten Gegners, Frist ein Spieltag | Zurücksticheln (Moral +2, Fans +1 %; danach weniger Punkte: Moral −3, Fans −1 %), auf dem Platz antworten (mehr Punkte am Spieltag: Moral +4, Fans +2 %; weniger: Moral −2) oder schweigen (Moral −1) |
| W03 | Der Ausblick wechselt die Seite (Weltfaktor ab der übernächsten Saison), Saisonstart. Der Text nennt Prozent Einnahmen gegenüber heute, keinen Faktor. | nur Nachricht |
| W08 | Meister der Auslandsligen, Saisonstart | nur Nachricht |
| W09 | Ein Auslandsklub braucht Geld. Auswahl und Anzeige der drei Spieler nur mit dem, was der Klub sieht (Marktwert, fremd als Spanne). | „Gelesen“ genügt, „Alle drei merken“ ist freiwillig |
| W12 | Eine Größe im Ausland hört nach der Saison auf, nach der Mitte | nur Nachricht |

Weitere Welt-Meldungen und die Besten der Halbserie in `lib/ereignisse/katalog-welt-zwei.ts`, alle ohne Wahl.

| Nr. | Worum es geht | Wann und Folgen |
|---|---|---|
| L03, L24 | Ein Bericht je Halbserie: die besten sechs nach PP, Spieler der Halbserie, wer am meisten geholfen hat | nach dem letzten Spieltag der Halbserie, Moral +3 für die eigenen Geehrten |
| W07 | Einer der 60 wertvollsten Spieler wechselt zwischen unserer Liga und dem Ausland | bei Anlass |
| W10 | Heimkehr aus dem Ausland, nur beim Klub mit Freunden des Heimkehrers | Moral +2 für die Freunde |
| W11 | Auffällig viele Talente unter den Wiedergeburten, nur Gebiet, nie Namen oder Zahlen | Saisonstart |
| W13 | Nach einem Boom (Faktor ab 1,05) hat ein Gebiet viel mehr Kasse als die anderen; ersetzt W04 | Start oder Mitte |
| W14 | Ein Auslandsstar fehlt drei Spieltage oder länger | bei Anlass |
| W15 | Ein früherer Spieler ist im Ausland Meister geworden | Saisonstart |
| W16 | Die reichsten Klubs der Welt (nur Ränge und Namen) | Saisonstart ab Saison 2 |

W17, W19 und W20 sind nicht gebaut (keine Daten). L12, L18, W01, W02 und W04 stehen in `katalog.ts`.

## Wo was liegt

`lib/ereignisse/` (Katalog, Takt, Anwenden, Ereignisbuch), `lib/resolve/ereignisse.ts` (Stempel), `app/foundation/inbox-v2/EreignisBrief.tsx`, `app/api/ereignisse/antwort/route.ts`, Tests `tests/ereignisse*.test.ts`.

Neues Ereignis: eine Vorlage in `lib/ereignisse/katalog.ts`, dann in `takt.ts` in den Platz eintragen.
