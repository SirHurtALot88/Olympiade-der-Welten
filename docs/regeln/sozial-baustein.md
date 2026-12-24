# Sozial-Baustein: Freund und Rivale in der Disziplin

Chris, 23.12. (Sprachnachricht): „Funktioniert das, dass die Freunde schützen und Feinde vielleicht eher angreifen?“

## Regeln

- **Freunde helfen und schützen sich eher, Rivalen gehen einander eher an.** Die beiden Richtungen einer Beziehung können verschieden sein (A mag B, B hasst A): gelesen wird immer die Sicht dessen, der handelt.
- **Die Wirkung bleibt klein.** Sie soll Szenen erzeugen und keine Spiele entscheiden.
- **Nur bei echter Nähe** (Rechnung und Bild, höchstens 2,0 m, Zeitfahren 1,4 m). Der Abstand gilt in alle Richtungen, nicht nur entlang der Strecke: Anschieben im Zeitfahren nur, wenn die Füße höchstens 1,2 m auseinander sind und niemand dazwischen fährt (`ZF_SCHUB`, `zfKoSchubOk`). Fehlt das, passiert nichts; die Häufigkeit wird nie über größere Abstände ausgeglichen (Koordinator-Sichtung 23.12.: rund halb so viele Anschieber). Der Baustein erzeugt nie Nähe und nie ein Ereignis, er verschiebt nur, wer eines der vorhandenen Ereignisse eher tut.
- **Jede Wirkung ist zu sehen:** Akteur und Ziel zusammen im Bild, kurzer Einblender mit Grund. Texte geschlechtsneutral: „A hilft B (Freunde)“, „A geht auf B los (Erzfeinde)“. Ein Rempler unter Rivalen bekommt seinen eigenen Moment; die Hilfe danach steht dann nur im Ticker und überdeckt ihn nicht.
- **Beziehungen entstehen nur aus gerechneten, sichtbaren Momenten** (Begegnungen, gebucht in `lib/beziehungen/ereignis-buchung.ts`, Regel `spielerBeziehungenRegel`).
- Stempel `seasonState.sozialBaustein` (`lib/resolve/sozial-baustein.ts`), **nur neue Spiele**; Rückweg `OLY_SOZIAL_BAUSTEIN=alt`, Notbremse `alt-sofort`.

## Stand

| Disziplin | wirkt | entsteht | sichtbar |
|---|---|---|---|
| TDM | Zielwahl, Schutz, Heilung (wie vorher, an `spielerBeziehungenRegel`) | ja (vorher schon) | Einblender mit Grund (neu aus dem Baustein) |
| Zeitfahren / Rundfahrt | Rempeln, Anschieben, Hochziehen, enge Stelle (neu, Stempel); Mitgehen (wie vorher) | ja (vorher schon) | Faden und Einblender mit Grund |
| Takeshi's Castle (Pool) | Räuberleiter, Zuflüstern, Bluff, Schubsen, Leiter umstoßen, Seil kappen (neu, Stempel, halbes Gewicht) | neu | Einblender mit Grund |

| Mini-DM | Zielwahl im Nahkampf | neu | kurzer Ruf an der Figur |
| Breaking (beide Formate) | Zuruf an der Kerkerbank, Werkzeugwahl im Zweikampf | neu | Schild unter den Füßen |
| Gewichtheben | nur Sandsack-Schicht: Zuruf bei der direkten Übergabe zweier Heber derselben Station | neu | Ruf am Heber |
| Staffel (nur Große Staffel) | Ruf bei der Stabübergabe | neu | Ruf an den beiden Läufern, nur wenn sie im Bild sind |

**Grenzen (24.12.):** Die Sandsack-Schicht hat direkte Übergaben erst ab vier Hebern (mit drei Hebern in allen 16 geprüften Paarungen keine), das Hantel-Duell hat keinen sozialen Moment (Gegner stehen rund 3,5 m auseinander). Schach hat keinen Moment mit Nähe und bleibt offen. Offen: die übrigen 13 Disziplinen, je eine eigene Scheibe.

## Der Baustein (`arena-engine/20-05-kern-sozial-baustein.js`)

| Aufruf | Zweck |
|---|---|
| `sozAn()` | Gilt die neue Regel in diesem Spiel? (liest `formatByDisciplineId.sozialBaustein`) |
| `sozWertVon(spieler,name)` | Wert −100..+100 aus der Sicht von `spieler` (`spieler.bz`) |
| `sozNeigung(wert,"helfen"\|"angreifen")` | Zuschlag ±0,1 bis ±0,3 für eine Entscheidung, 0 unter der Schwelle |
| `sozStufe(wert)`, `SOZ.farbe` | Freund / Bund / Rivale / Erzfeind und die zwei Farben |
| `sozGrund(absicht,a,b,wert)` | Zeile für den Einblender |
| `sozNachlese(liste)` | Protokoll `{art,a,b,abstandM}` auf echte Nähe und einmal je Paar und Art kürzen |

## So wird eine Disziplin angeschlossen

1. **Entscheidung suchen**, in der die Disziplin schon wählt, ob jemand hilft, schützt oder angreift. Keine neue Aktion erfinden.
2. **Neigung dazurechnen:** `+ (sozAn()?sozNeigung(sozWertVon(a,b.name),"helfen"):0)`. Ohne Stempel muss der Ausdruck exakt 0 sein (Fingerabdruck bleibt gleich). Bei engen Schwellen ein kleineres Gewicht (Takeshi: 0,5). Kein neuer Zufallswurf.
3. **Zeigen:** Ereignis merkt sich den Wert (`soz`), der Einblender der Disziplin nimmt `sozGrund(...)` (oder `sozGruppe`/`sozZusatz`) und `SOZ.farbe`. Die Kamera geht nah heran (TDM: `TDM_REGIE_FREUND_WICHTIG`).
4. **Entstehen lassen:** das Ergebnis der Disziplin liefert `begegnungen` mit Namen und `abstandM` (`sozNachlese`); neue Protokoll-Arten in `PROTOKOLL_ART` (`lib/beziehungen/begegnungen.ts`).
5. **Umschlag:** Disziplin-ID in `SOZIAL_BAUSTEIN_DISZIPLINEN` (`lib/resolve/sozial-baustein.ts`); Eingabe-Hash (`lib/battle/arena-eingabe-hash.ts`) und, bei Pod-Läufen, der Format-Umschlag in `lib/battle/arena-headless-runner.ts`.
6. **Prüfen:** Ein Spiel über „Neues Spiel“ bekommt die Wirkung (`tests/sozial-baustein-neues-spiel.test.ts`), Fingerabdruck gleich Soll, kleiner Zählvergleich alt gegen neu (gleiche Saaten), je ein Bild Freund und Rivale mit Abstand selbst ansehen.
