# Climbing „standard“ als zufällige Variante? Messung vom 30.11.

Frage (Chris, 29.11.): Sollen abgelöste Formate als zufällige Variante zurückkommen — „wenn es gut ist ja“. Hier
für Climbing: das alte Format „standard“ (Wand mit Griffen, bis 18.11.) gegen den Canyon (live seit 18.11.).
Alles Node-Messung (`--node`), Kaderfamilie live-save (fünf Paarungen), Stand `origin/main` vom 30.11.

## Empfehlung

**Noch nicht freischalten.** „standard“ besteht die Abnahme formal (rho je Spiel in allen Feldgrößen über der
harten Schranke 0,75, Pp ≤ 25), ist aber ohne Form im Mittel schwächer ( 0,837 gegen 0,867, nur bei k=4 besser) und mit Form gleichauf mit dem Canyon (0,818 gegen 0,816), verfehlt das Ziel 0,80 mit
Form bei fünf je Seite (0,770), ist kürzer als alles im Zielband und sieht spürbar schlichter aus. Eine Variante
soll die Disziplin abwechslungsreicher machen, nicht den Schnitt senken. Was für ein Ja fehlt, steht unten.
Der bessere Kandidat für „zweite Fassung“ ist ohnehin die Eisfall-Variante des Canyons (Assets liegen schon
unter `public/sprites/arena/climbing/eisfall_*`), nicht die alte Wand.

## Messwerte

Messhebel (neu, additiv, ohne Wirkung ohne Schalter): `--climbing-format=standard|canyon` in
`scripts/miss-alle-disziplinen.mjs`, `scripts/messe-arena-einfluss.mjs`, `scripts/miss-spieldauer.mjs`
(setzt `window.__arena.bahnFlags({climbingFormat})`; im Spieldauer-Skript rechnet „standard“ mit Bremse 1, wie
`anzeigeBremse()` im Motor). Der Motor selbst ist unverändert.

### rho je Spiel, Median über die Kaderfamilie, 48 Spiele je Paarung

„Mit Form“ = `OLY_FORM_MODUS=echt` (gelegte Formkarten). „Ohne Form“ = ohne den Schalter (Ersatzkarte, also die
Mechanik ohne gelegte Karten; das ist die Näherung an die reine Eignung, die dieses Skript hergibt).
Feldgröße = Spieler je Seite (Teilnehmer = 2 x Feldgröße).

| Feldgröße | standard ohne Form | Canyon ohne Form | standard mit Form | Canyon mit Form |
|---:|---:|---:|---:|---:|
| 2 | 0,871 | 0,912 | 0,821 | 0,825 |
| 3 | 0,844 | 0,867 | 0,850 | 0,839 |
| 4 | 0,844 | 0,824 | 0,846 | 0,804 |
| 5 | 0,810 | 0,870 | **0,770** | 0,797 |
| 6 | 0,816 | 0,860 | 0,802 | 0,815 |
| Mittel 2–6 | 0,837 | 0,867 | 0,818 | 0,816 |

Hürde 0,80 (Ziel) / 0,75 (harte Schranke): standard reißt das Ziel einmal (k=5 mit Form 0,770, über 0,75),
k=6 mit Form liegt mit 0,802 an der Linie. Der Canyon reißt es ebenfalls einmal knapp (k=5 mit Form 0,797).
Spannweiten über die Paarungen 0,13–0,17 bei k=3..6 (k=2: 0,40–0,86, bei nur vier Teilnehmern bedeutungslos).
Rho Saison (Validität) bei k=6: standard 0,881 / 0,832 (ohne / mit Form), Canyon 0,888 / 0,916.
Ältere Zahlen aus `climbing-canyon-live-18-11.md` (k=6, ohne Form): standard 0,816, Canyon 0,860 — gleich geblieben.

### Pp-Abweichung zur Matrix (`messe-arena-einfluss.mjs climbing 96 --node`, `OLY_FORM_MODUS=echt`)

| Saatstamm | standard | Canyon |
|---|---:|---:|
| 0 | 12,3 | 16,3 |
| 10 000 000 | 15,3 | **23,8** |

Beide unter der Pflichtschranke 25; standard liegt am Optimum 15, der Canyon im zweiten Stamm knapp unter 25
(bei n=48 waren es 12,3 / 16,1, mit n=96 steigt es). Stamina trägt in standard 30,3 % bei Matrix 26.

### Spieldauer bei 1x (`node scripts/miss-spieldauer.mjs climbing`, fünf Saaten)

| | standard | Canyon |
|---|---:|---:|
| Sechzigstel x Bremse | 68 s (60–72) | 88 s (88–92) |
| Wandzeit (`--uhr`, inkl. Zeitraffer) | **48 s** (46–50) | **56 s** (56–58) |

Zielband (Chris 29.11.): mindestens 3, etwa 3–5, höchstens 6 Minuten. **Beide Formate liegen weit darunter**, standard
noch tiefer. Das ist kein Argument für oder gegen die Variante, aber ein Climbing-Thema für sich.

## Anker und Referenzen: was für „standard“ noch gilt, was fehlen würde

| Posten | Stand | Für standard als Variante |
|---|---|---|
| `climbing-pps-referenz.json` (iMittel/iKrass je Feldgröße, Rangpunkte N..1) | gezogen 26.09., also **vor** dem Canyon, auf Rangpunkten, die in beiden Formaten gleich gebildet werden (`climbing-canyon-live-18-11.md` Abschn. 2) | gilt unverändert, nichts nachzuziehen (bei Bedarf Neuziehung mit `ziehe-buehne-pps-referenz.ts` je Format) |
| C2-Anker `pp-skala-kalibrierung.json` → `disziplinen.climbing` (rTop 5,5 / rMed ~1,15) | auf dem Canyon-Betrieb gemessen (23.11.) | **fehlt als eigene Variante**: kein `PpSkalaAnkerVariante` für Climbing (Muster `kursAlt`/`streckeAlt`, `lib/resolve/pp-skala.ts` Z. 93, Auswahl in `arena-pp-referenz.ts`); ein Standard-Spieltag würde mit Canyon-Ankern skaliert |
| E1-Anker `ergebnis-skala-kalibrierung.json` → `disziplinen.climbing.duell` | ebenso | **fehlt**: neue Variante `standardAlt` in `PodAnkerVariante` (`lib/resolve/ergebnis-skala.ts` Z. 82/142) mit `duellStandardAlt` |
| Fingerabdruck | `CLIMBING-STANDARD 164b3d846334` (Z. 403 in `scripts/pruefe-wertung-fingerabdruck.mjs`) schützt den Motorweg, nicht die Skalen | bleibt gültig; die Anker-Parität (PP/E1 je Format) ist nicht abgedeckt |
| Format je Spieltag | Stempel `seasonState.climbingFormat` kennt schon eine Wechselliste je Spieltag (`lib/resolve/climbing-format.ts`), Umschlag trägt es zu Host/Runner/Node | die **Zufallsregel** fehlt (heute nur Schalter und Lade-Stempel): z. B. aus Saison-Id und Spieltag abgeleitet, Anteil, Rückweg-Schalter; Tests `tests/climbing-format.test.ts` erweitern |
| `disziplin-abnahme.json`, `rangtreue-basislinie.json` | nur Canyon-Zahl | zweite Basislinie je Format, sonst prüft der Wächter nur eines |
| Spieldauer | Zielband in beiden verfehlt | vorher klären, sonst wird die Variante nur noch kürzer |

## Anzeige: nur aus dem Code beurteilt

* **Standard** (`bodenWand()` / `zeichneSpurt()`, `battle-mode.engine.js`): Kulissen `climbing/wand|fels|eis.jpg` sind
  seit 17.11. PixelLab (`quellen.json`, Welle A), ebenso Griffsatz und Volumen. Es ist also **kein Altasset-Fall**,
  den die Regel „nur noch PixelLab“ verbietet. Aber: eine senkrecht kachelnde Wandfläche, Himmel, Boden, Dachbinder,
  Zonen und Griffe im Wesentlichen aus Code (Verlauf, Primitive), altes HUD (das Canyon-HUD-Profil gilt per
  `nurWenn: disc==="climbing"&&bahnCanyonAktiv`), keine Kamera Regie/Totale, keine Wegwahl, kein Rangeln, keine Seilschaften.
* **Canyon** (`zeichneCanyon()`): Panorama, Wand 792x600, Reihe E3, Vordergrund, Seilbrücke, Strickleiter, Rastpodest,
  Startbogen, Glocke, Kiefer, Griffblätter je Weg, VFX (Kreide, Steinschlag, Glocke), Kamera Regie/Totale/Folgen, eigenes HUD.
* **Urteil:** standard ist spürbar älter und schlichter als der Canyon — nach der Regel „kein Gefälle, ein Stil für alle
  zwanzig“ ein sichtbares Gefälle innerhalb derselben Disziplin. Als Variante nur vertretbar, wenn sie bewusst als
  „Einsteigerwand/Halle“ auftritt und HUD-Profil und Kamera mitbekommt. Eine Sichtprüfung gab es hier nicht
  (kein Browser, Auftrag: nur Messung); sie wäre vor jeder Freigabe Pflicht (CLAUDE.md, Bau-Abgleich).

## Was für ein Ja fehlt

1. C2-/E1-Anker `standardAlt` (Skripte `werte-pp-skala-aus.mjs`, `werte-ergebnisskala-aus.ts`, je `--schreibe-kalibrierung`) und Auswahl im Code.
2. Zufallsregel und Stempel-Test, Rückweg-Schalter, Eintrag im Fingerabdruck-Abschnitt.
3. rho-Nachmessung k=5/k=6 mit n=96 (0,770 / 0,802 liegen im Kaderrauschen; ohne Klarheit kein 0,80-Nachweis).
4. HUD-Profil und Kamera für standard klären, Sichtprüfung 2560x1440 / 1920x1080 / 1710x1112.
5. Spieldauer beider Formate ins Zielband (eigene Runde).

Befehle: `OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs 48 climbing --node --je-seite=<k> --climbing-format=<f>`,
`OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs climbing 96 --node --climbing-format=<f> --saat-versatz=<0|10000000>`,
`node scripts/miss-spieldauer.mjs climbing [--uhr] --climbing-format=<f>` (letzteres ohne Aufnahme-Sperre gelaufen, die
war von einer anderen Sitzung belegt; ein Browser zugleich).
