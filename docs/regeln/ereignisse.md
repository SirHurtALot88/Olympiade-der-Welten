# Ereignis-Briefe (Stempel `ereignisse`)

Katalog und Mockup: `docs/design/ereignis-katalog-21-12.md`, `public/mockups/ereignis-katalog-21-12.html`.

## Chris, wörtlich

- 21.12.: Welt-Ereignisse sind rot im Postfach, „Weiter“ ist gesperrt, bis sie abgehandelt sind, die Leertaste springt zuerst hin.
- 22.12.: „Bei den Ereignissen würde ich trotzdem weiterhin dabei bleiben. Dass man die abhandelt. Also weiter sperrt weiterhin alle.“
- 22.12.: „ist freigegeben bitte ereignisse so bauen“
- 22.12.: „Moral -2 wirkt so lapidar gegen den Boost an Fans? Finde es sollte auch davon abhängen was für einen charkater der spieler hat und seiner wichtigkeit. Hohe wichtigkeit kann mehr bringen aber kostet den spieler mehr moral wenner keinen bock auf so events hat“

## Regeln

- **Nur neue Spiele**, Rückweg `OLY_EREIGNISSE=alt`. Abfrage nur `ereignisseAktivFuer(gameState)`.
- **Wertung und Spielerwerte bleiben unberührt.** Erlaubte Hebel: Kasse, Moral, Vorstandsvertrauen, Fans, Vormerken, Zusage.
- **Gezeigt = gebucht:** Was an einer Antwort steht, passiert genau so. Texte versprechen nichts, was keine Mechanik einlöst; Zahlen kommen aus dem Spielstand.
- **Geld wird genau einmal gebucht** und steht im Ereignisbuch; Kontoauszug und GuV lesen es von dort.
- **Takt:** je Team und Halbserie ein Spieler-, ein Team- und ein Liga-Brief, höchstens ein neuer je Spieltag und zwei offene. Frist zwei Spieltage, dann gilt die Standardantwort.
- **Börsen-Briefe** (W01, W02) kommen nur zum Saisonstart mit dem echten Weltfaktor. Ein Einbruch mitten in der Saison (W05) bleibt gesperrt.
- **Welt-Briefe** sind Pflicht: keine Frist, „Weiter“ ist gesperrt, „Alle gelesen“ lässt sie aus. KI-Teams und delegierte Bereiche (`ereignisse`) antworten sofort und halten niemanden auf.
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

## Spieler-Ereignisse (S-Teil, 22.12.)

Vorlagen in `lib/ereignisse/katalog-spieler.ts` mit eigenen Charakter-Tabellen (Moral je Haltung und Wichtigkeit, wie oben), Takt, KI und Zusagen in `takt-spieler.ts`, Lesehelfer für alle Kataloge in `helfer.ts`.

- **Gleiche Zahl Briefe:** Der Spieler-Platz je Halbserie bleibt. Seltene Anlässe (Abschied, Strafe, alter Klub) gehen vor, der Rest mischt je Team.
- **KI** wählt bei den neuen Spieler-Briefen nach Harmonie, Popularität und Finanzen ihres Sportchefs, gibt nur ab 15 C Kassenpolster Geld aus und verspricht nie etwas. Delegierte Manager nie mit Geld.
- **Zusage mit Disziplin** (Wunschdisziplin) zählt nur Einsätze darin; kommt sie in der Frist nicht dran, entfällt die Zusage. **Zusage gegen den alten Klub** gilt genau für diesen Spieltag, der Brief hat dafür nur einen Spieltag Frist.
- **Versprechen „bleibt“** (Treueschwur): abgerechnet am ersten Spieltag der neuen Saison, als eigener Bericht im Postfach.
- **Transferliste statt „zum Verkauf merken“** (22.12.): die Antwort setzt wirklich auf die Liste (nur wenn sie im Spielstand gilt). Die Stimmung steht im Brief, die Liste bucht keine zweite Reaktion. Die KI listet nur nach ihrer eigenen Regel.
- **Einsatz-Zusagen:** wer im Fenster verletzt oder gesperrt ist, hat das Wort nicht gebrochen (Zusage entfällt).
- **Kapitänswechsel:** Der Preis steht als rote Folge im Brief (`art: "regel"`, nur Anzeige); gebucht wird er von der Kapitänsregel.
- **Nichts tun ist nie die beste Antwort** (22.12.): auch die passive Antwort kostet etwas.
- **Zweiter Teil** (`katalog-spieler-b.ts`): S04, S08, S10, S12, S15, S18 bis S21, S27 bis S31, S33. „Klar über Erwartung“ heißt: die letzten drei Einsätze liegen mindestens 15 % über dem Grundwert. Berichte (S08, S10, S30, S33) teilen sich den Spieler-Platz mit den Briefen.
- **Zusage „Schonen“** (S20) ist gehalten, wenn der Spieler NICHT aufgestellt war; **„Ins kalte Wasser“** bucht die Moral nach dem Ausgang der Disziplin. **Vorschuss** (S15) fließt in fünf Raten je Spieltag zurück, der Rest zum Saisonwechsel.
- Nicht gebaut: S13 (ein Beiname hat keinen Ort im Spiel), S24 (Leiden-System fehlt).
- Katalogpunkte ohne Mechanik entfallen: keine Liga-Akte, kein Gehaltsabzug beim Spieler, keine Forderung „+5 % später“.

## Wo was liegt

`lib/ereignisse/` (Katalog, Takt, Anwenden, Ereignisbuch), `lib/resolve/ereignisse.ts` (Stempel), `app/foundation/inbox-v2/EreignisBrief.tsx`, `app/api/ereignisse/antwort/route.ts`, Tests `tests/ereignisse*.test.ts`.

Neues Ereignis: eine Vorlage in `lib/ereignisse/katalog.ts`, dann in `takt.ts` in den Platz eintragen.
