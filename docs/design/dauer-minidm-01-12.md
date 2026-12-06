# Dauer: Mini-DM mit langen Rollenrunden und Finale (Stufe neu2, 01.12. / 06.12.)

Chris, 30.11./01.12.: Ein Spiel dauert beim vollen Kader (k=6) **3 bis 5 Minuten, Ziel etwa 4**, natürliches Tempo, keine Zeitlupe, und Pausen halten das Spiel wirklich an.
Ausgangslage und Messbefund: `docs/design/dauer-tdm-minidm-01-12.md` Abschnitt 8 (Mini-DM war bei k=6 71 s, bei k=2 24 s). Muster: TDM-Serie, Breaking/I-Spy (`docs/design/dauer-breaking-ispy-01-12.md`).

**Stand: gebaut und abgenommen (bestanden).** Dauer k=6 **234 s Wanduhr in der echten App** (Band 180 bis 300), rho je Runde 0,81 bis 0,84, Pp 6,6 bis 8,4, Fingerabdruck: GESAMT unverändert, die alte Regel bleibt geschützt.

## 1. Was gebaut ist

| | |
|---|---|
| Rollenrunden | **k Runden** (je Kadergröße eine, wie bisher), jede ein **Live-Gefecht von rund 18 Takten** (Median 19, p90 23, Deckel 30; vorher bis 12 Takte) im natürlichen Tempo der Bühne (`mdffaBuehne`, Parameter `ffaLang`, Motor `ARENA_ART["mini-dm"].ffaLang`: `takte:30, stand:200, muedigkeit:0.02`, Ring ab Takt 16, Wertung finish 35 / schaden 22). Rundenpunkte 4-3-2-1 bleiben. |
| Finale | Die **besten zwei Teams nach den Rollenrunden** schicken je einen Kämpfer (höchste Mini-DM-Eignung unter den Teilnehmern) in ein Duell von rund 17 Takten (`ffaLang.finale`: `takte:28, stand:330`). Das Finale entscheidet **nur Platz 1 und 2**; Platz 3 und 4 bleiben nach den Rundenpunkten, Liga-Punkte 2-1-0-0 bleiben (Chris). Besserer Kämpfer gewinnt das Finale in 91 bis 92 % (bei Abstand ab 15 Eignungspunkten 100 %). |
| Buchung | `MiniDmFfaPodRohdaten.finale` (`lib/resolve/mini-dm-pod-resolve.ts`): `sortierePodTeamsFfa` übernimmt das Finale nur, wenn beide Finalisten genau die zwei Besten der Rollenrunden sind, sonst verworfen mit Warnung `mini_dm_ffa_finale_verworfen`. `mini-dm-ffa-matchday.ts` reicht das Finale aus dem Motor-Ergebnis durch. |
| Anzeige | Titelkarte je Runde, Rundenbanner mit Rundensieger, Finale-Titelkarte („Finale · A gegen B“), Karten der Nicht-Finalisten abgeblendet („nicht im Finale“), Endstandskopf „… · Finale gewonnen“. Gezeigt = gebucht: Anzeige und Buchung lesen dasselbe Motor-Ergebnis. |
| Pause | Leertaste hält die Rundenshow an (`mdffaPauseUmschalten`, seit 30.11.), Restzeit des Schritts bleibt erhalten, Buehnenuhr eingefroren; Knopf zeigt „Weiter“. In der App geprüft (Abschnitt 5). |

## 2. Stempel und Rückweg

Stufe `neu2` von `seasonState.dauerRegel` (`lib/resolve/dauer-nach-kadergroesse.ts`): `DAUER_NEU2_DISZIPLINEN = ["tdm", "mini-dm"]`. Wirksam nur in `neu2` **und** mit der neuen Kampf-Regel (`kampfRegel` `neu`, die alte Zielwahl rechnet kurze Runden); `dauerWirksam`/`dauerAnkerVariante` fragen dieselbe Bedingung wie der Motor (`mdffaDauerNeu2`). Saisons mit Stempel `neu` oder `alt` rechnen bit-gleich wie vorher. Schalter `OLY_DAUER_REGEL` (`neu` = Rückweg ohne TDM-Serie und ohne Mini-DM-Finale, `alt`, `aus-sofort`). Messhebel: `window.__arena.dauerBloecke("alt"|"neu"|"neu2")`, `window.__arena.miniDmFfaLang({...})`. Der Eingabe-Hash und der Kader-Umschlag (`formatByDisciplineId.dauer`, Option `dauer` an den Mini-DM-Pods des Node-Motors und des Headless-Runners) tragen die Regel nur in `neu2`.

## 3. Anker (PP, C2, E1)

- **PP/C2:** `data/generated/dauer-wert-faktor.json` hat jetzt `faktoren["mini-dm"]` (je k die Quantile p1 bis p99,5 des Rundenbeitrags bei kurzen Runden `qAlt` und langen `qNeu`; Skript `scripts/miss-dauer-minidm-anker.mjs --schreibe`, Kader-Familie, 210 Vierergruppen, zwei Saatströme). Der Beitrag der langen Runde wächst auf das **1,80 bis 1,84fache (p50)** bzw. 1,78 bis 1,79fache (p99,5); die Quantil-Abbildung führt ihn auf die Skala der Referenz zurück (`mini-dm-ffa-referenz.json`, C2-Anker), `dauerWertAufAlt` in `berechnePlayerPpsAusMotorErgebnis`.
- **E1:** neuer Anker `disziplinen["mini-dm"].podSerie` in `data/generated/ergebnis-skala-kalibrierung.json` (`--schreibe-e1`: Knoten des Pod-Ankers mit dem je Lage gemessenen Verhältnis neu2 zu neu der Rundenpunkte-Lücken skaliert; die Lückenspanne ändert sich kaum, Mittel 12,45 zu 12,53 bei k=6). Gewählt über `PodAnkerVariante "serie"` (`ergebnisSkalaAnker`, `dauerAnkerVariante`). Wie bei TDM auf der Kader-Familie gezogen, nicht gegen einen Ligalauf.

## 4. Messung

Dauer = Schätzung aus dem Protokoll (`scripts/schaetze-dauer-minidm.mjs 6 40`, Formel der Bühne nachgerechnet, ein Wächter-Test hält die Konstanten gegen den Motor) und die echte App (Abschnitt 5). k=6: Runde 30,8 s, Finale 27,2 s, Show gesamt Mittel **257 s** (p10 244, p90 268, ohne Anpfiff und Nachlauf); in der App **234 s** bis zum Endstand (anderes Paar, kürzere Gefechte). Weniger Spieler spielen weniger Runden und sind kürzer (nicht gestreckt: k=2 rund zwei Runden à 18 Takte plus Finale).

`OLY_FORM_MODUS=echt node scripts/miss-mini-dm-ffa-abnahme.mjs 6 --k=2..6 --nur-k --node --kampf=neu --dauer=neu2` (210 Vierergruppen, 6 Events je Gruppe, zwei Saatströme 0 und 10 Mio.), rho je Runde (Mittel):

| k | vorher (Dauer neu) Strom 0 / 10 Mio. | **nachher (neu2)** |
|---|---|---|
| 2 | 0,810 / 0,817 | **0,815 / 0,812** |
| 3 | 0,826 / 0,834 | **0,833 / 0,834** |
| 4 | 0,832 / 0,830 | **0,841 / 0,836** |
| 5 | 0,832 / 0,833 | **0,844 / 0,838** |
| 6 | 0,828 / 0,826 | **0,841 / 0,837** |

Alle über der Mindestschranke 0,75 und über dem Ziel 0,80, k=3 bis 6 leicht besser als vorher. Spieler-Ebene bei k=6: Star auf Rang 1 81,9 / 81,1 %, erste zwei 95,3 / 95,4 %, Paare ab 15 Punkten Abstand 98,7 / 98,9 % richtig (die Spieler-Ebene `rhoJeEvent` 0,68 bis 0,69 steht weiter unter der Ausnahme, die Chris am 24.10. für Mini-DM freigegeben hat; Star-/Paartreue sind die ehrlichere Abnahme).

Pp-Abweichung (Budget-Methode, `--nur-pp --pp=24 --k=2,4,6 --nur-k --node --kampf=neu --dauer=neu2`, zwei Saatströme): k=2 **8,4 / 7,5**, k=4 **7,2 / 6,6** (vorher 7,7 / 7,6), k=6 **7,4 / 7,1** (vorher 8,4 / 8,2). Alles unter dem Optimum 15 (Pflichtschranke 25). Eintrag: `data/generated/disziplin-abnahme.json`, `disziplinen["mini-dm"].dauerNeu2`.

## 5. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`:

| | Wert |
|---|---|
| **GESAMT** | **`d5b9466877ec` (93 Einträge), unverändert** (Mini-DM-Zeilen liegen außerhalb von GESAMT) |
| `MINI-DM-FFA` (Zeilen `miniDmFfaEvent k4/k6`, laufen jetzt in `neu2`) | `a05faa31770d` → **`56b4ba614d29`** |
| **`MINI-DM-FFA-EINZEL`** (neu, 6 Zeilen, außerhalb von GESAMT) | **`ebf0ddb110b0`**: dieselben Zeilen mit `dauerBloecke("neu")`; jede Zeile trifft ihren früheren Wert bit-genau (`74652026c7c4`, `1238badb2f45`, `daa49835c467`, `39f662e4371d`, `19e7d5eb0701`, `b055225fe14e`) |
| `MINI-DM-FFA-ALT` | `52822fb92c43` unverändert |

Es bewegen sich nur die sechs `miniDmFfaEvent`-Zeilen und die Summe `MINI-DM-FFA`; alle anderen Schutzsummen (`TDM-GEFECHT`, `DAUER-NEU`, `DAUER-ALT`, Breaking, …) blieben gleich. Soll neu geschrieben (`--soll-schreiben`).

## 6. App-Abnahme (echte Foundation-App, 1920×1080, Tempo 1x)

`scripts/dauer-minidm-app-aufnahmen.mjs`: Dev-Server auf einer Kopie der Spielstand-Datei (Spielstand `new-game-1795092009146-liasqn`, neues Spiel Saison 1, 32 Teams), Spieltag 1 mit Mini-DM per `arena-alle-disziplinen-vorbereiten.ts` vorbereitet; Nunchuck Ninjas gegen Hell Raisers, Last Ride, Natures Wrath. Bilder und Messdatei in `docs/design/dauer-minidm-01-12/` (`app-minidm-*-1920.png`, `app-messung.jsonl`). Selbst angesehen.

| Prüfung | Ergebnis |
|---|---|
| Ablauf | 6 Runden, jede Titelkarte („Runde n von 6 · Rolle“) etwa 3 s, Runde 30 bis 35 s, Rundenbanner mit Rundensieger; Finale-Titelkarte bei 197 s („Bonethrone (Last Ride) gegen Diablo (Hell Raisers)“), Finalsieg-Banner bei 231 s, **Endstand bei 234 s Wanduhr** (Band 180 bis 300) |
| Tempo | natürlich (Figuren laufen, keine Zeitlupe; Takt rund 1,6 s) |
| Pause | Leertaste mitten in Runde 2 bei 40 s: Knopf „Weiter“, Klasse `mdffa-pausiert`, Takt 4, „angeschlagen −41 Schwachstelle“ und alle Positionen auf Bild A (0,7 s nach dem Druck) und Bild B (3 s später) **gleich**; Weiterspielen mit Leertaste setzt bei 65 s mit Runde 2 fort (Banner Runde 2 bei 66 s). Die beiden PNG-Dateien sind nicht byte-gleich (Leerlauf-Animation der Figuren und Leuchtränder), im Bild sind Takt, Stand und Position identisch |
| Finale | Nicht-Finalisten abgeblendet („nicht im Finale“), nur die zwei Finalisten im Ring (BO und DI), Karte „Runde 6 Punkte“ bleibt stehen |
| Endstand | „HELL RAISERS GEWINNT · Endstand · Ligapunkte 2-1-0-0“, Banner „HELL RAISERS SIEGER — 2 LIGA-PKT. · 20 RUNDENPUNKTE · FINALE GEWONNEN“, Platz 2 Last Ride (21 Rundenpunkte, höher als Hell Raisers 20: das Finale hat Platz 1/2 getauscht, wie vorgesehen), Buchung folgt dem Finale |
| Fehler | `pageerror` keine; kein Überlauf des HUD (`ausserhalb: 0`), kein Seitenscroll (1920×1080) |

Nicht gemacht: 2560×1440 und 1710×1112 (nur 1920×1080 verlangt). Auf der Endstand-Ansicht reichen die Platzkarten unten (Zeile „#2 Last Ride …“) bis an den unteren Fensterrand; das ist der bestehende Endstand-Aufbau und wurde in diesem Auftrag nicht verändert.

## 7. Tests

`tests/dauer-minidm-01-12.test.ts` (12 Tests, grün): Regel und Umschlag, Motor (k Runden plus Finale, Finale entscheidet nur Platz 1/2), Rückwege neu/alt/alte Kampf-Regel bit-gleich, Buchung folgt dem Finale nur bei den zwei Besten, Anker (Quantil-Abbildung je k, E1-`podSerie`), Konstanten der Dauer-Schätzung gegen den Motor. Angepasst: `tests/dauer-tdm-01-12.test.ts`, `tests/kampf-tdm-minidm-28-11.test.ts` (Umschlag `toMatchObject`). Grün zusammen mit `tests/dauer-nach-kadergroesse-30-11.test.ts`, `tests/disziplin-abnahme-guard.test.ts`, `tests/arena-hud-erlebnis.test.ts`, `tests/climbing-format.test.ts`, `tests/breaking-format.test.ts`. Hinweis: die zwei Tests, die einen echten Chromium starten (`mini-dm-ffa-e2e-real-chromium`, `mini-dm-ffa-render-formkarten-isolation`), scheitern in dieser Umgebung am fehlenden Browser-Paket (`chromium_headless_shell-1223`), nicht an dieser Änderung.

## 8. Offen

- E1-`podSerie` und die Quantil-Abbildung sind auf der Kader-Familie gezogen; nach der ersten Saison mit `neu2` gegen einen Ligalauf prüfen (`miss-dauer-minidm-anker.mjs`).
- Wanduhr-Streuung über die Liga wurde nur mit der Protokoll-Schätzung (Mittel 257 s, p10 244, p90 268) und einem App-Lauf (234 s) gemessen, nicht über viele App-Läufe.
- k=2 und k=3 bleiben unter drei Minuten (nicht gestreckt, wie von Chris verlangt).
- 2560×1440 und 1710×1112 der Mini-DM-Bildfolge stehen aus.
