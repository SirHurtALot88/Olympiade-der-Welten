# PixelLab-Rest vor dem 7.1. (31.12.)

Probe: 4 Generationen (163 → 159). Bilder in `/mnt/project-files/pixellab-31-12/`, Skript `scripts/pixellab-probe-31-12.py`.
Nichts im Spiel eingebaut, Lage auf dem gemalten Boden noch nicht geprüft.

| Stück | Urteil |
|---|---|
| Glutbecken (Breaking) | gut |
| Fahne (Battlefield) | gut |
| Stichflamme (Fechten) | brauchbar, dünn in der Mitte der Folge |
| Schachuhr (Speed-Schach) | verworfen: Knöpfe schweben, altes Standbild ist von vorn statt iso |

## Rangliste für die nächste Runde (Gen. geschätzt: vorhandenes Bild beleben 1, neues Stück 2)

| Rang | Arena | Stück | Gen. |
|---:|---|---|---:|
| 1 | Breaking | schaukelnder Käfig, pendelnde Ketten (Bilder vorhanden) | 2 |
| 2 | Hockey | Torlicht, das beim Tor aufflammt | 2 |
| 3 | Eiskunstlauf | Blumen und Geschenke, die aufs Eis fliegen | 2 |
| 4 | Showcase | Konfettiregen, Bühnenvorhang | 4 |
| 5 | Speed-Schach | Schachuhr neu in iso | 2 |
| 6 | Basketball | Netz, das beim Treffer ausschlägt | 2 |
| 7 | Gewichtheben | Gong beim gültigen Versuch | 2 |
| 8 | Spurt, Staffel | Siegesfeuerwerk am Ziel | 2 |
| 9 | Battlefield | Lagerfeuer | 2 |

Zusammen rund 20 Gen. Takeshi, TDM, Mini-DM, I Spy, Wettessen: erst die fertigen, ungenutzten Stücke einbauen
(`arena-assets-30-12.md`), das kostet nichts und verfällt nicht.

## Zweite Runde (8 Gen., Rest 151)

| Stück | Urteil |
|---|---|
| Käfig, Ketten (Breaking) | gut, ruhiges Pendeln |
| Blumenstrauß (Eiskunstlauf) | gut |
| Torlicht (Hockey) | Animation hatte harte rote Balken; brauchbar ist nur an/aus (`torlicht-00.png`, `torlicht-an.png`) |

Stichflamme (erste Runde): beim Einbau den roten Strichring am Boden weglassen. Schachuhr nicht neu bestellen.

## Figuren (Stand live-save 31.12. 14:40, vor dem Draft)

- Fehlende Richtungen bei Kader-Figuren: keine.
- Sichtbare Fehler an Kader-Figuren (Sichtung 30.12.): glockenfresser, valara, ashanti, wingless, italo-delta; dazu Lauf north-east bei gralakar und byrd. Reparatur zusammen rund 12 Gen.
- Vigilante Wranglers: 7 von 12 ohne eigene Figur (Runenhuhn, Hitomi, Zaltheris, Grimbolt Ironscar, Don Promillo, Lyra, Tenchu). Eine neue Figur rund 40 Gen. (Cherubino 45).

## Eingebaut (31.12., nur Anzeige, Fingerabdruck unverändert)

Glutbecken, Käfig, Ketten (Breaking), Fahne (Battlefield), Torlicht (Hockey und Penaltyschießen), Blumen (Eiskunstlauf, nach sturzfreier Kür). Streifen in `public/sprites/arena/anim/`, Helfer `arenaAnimMalen` in `arena-engine/61-01-kern-boden-kulisse-ton.js`. In der echten App angesehen.
