# Rundfahrt: längere Etappen und deutlichere Streckentypen (20.12.)

Auslöser (Chris, 19.12., Auszug): „Hattest du nicht mal gesagt beim Zeitfahren, dass die Etappen groß genug sind, dass die locker 2 Minuten dauern? [...] Ich habe jetzt noch nicht so das Gefühl, dass sich der Boden richtig auswirkt [...] oder dass es mal wirklich eine Bergetappe gibt, wo es richtig dolle Berge aufgeht und dann Bergfahrer auch mal einen Vorteil haben oder wo man oben auf dem Berg startet und es mehr oder weniger sehr viel bergab geht. [...] Und die Disziplin soll ja nicht 15 Sekunden dauern. Die kurze, wenn es jetzt Zeitfahren ist, 1 Minute bis 1,5, aber die anderen eher 1,5 bis 2 Minuten.“

## Stempel

`seasonState.zeitfahrenEtappenLaenge` (`alt` | `neu`), Modul `lib/resolve/zeitfahren-etappen-laenge.ts`. Im Code Standard `alt`, Server-compose setzt `neu` für neue Saisons; laufender Spielstand ab dem nächsten Saisonwechsel. Rückweg `OLY_ZEITFAHREN_ETAPPEN_LAENGE=alt`, Notbremse `aus-sofort`. Wirkt nur in der Rundfahrt MIT `streckenAbschnitte`; der Umschlag trägt das Feld nur dann (`streckenAbschnitteUmschlag`), sonst bleibt er byte-gleich. Gestempelt wird über `stempleRundfahrtUndAbschnitte`, die drei Stempelketten (neues Spiel, Lade-Migration, Saisonwechsel) mussten nicht angefasst werden.

## Was sie tut (Motor `arena-engine/61-12`, Messhebel `__arena.zeitfahrenEtappenLaenge(true|false|null)` vor dem Bau)

| Punkt | Vorher | Mit Regel |
|---|---|---|
| Siegerzeit Zeitfahren (HUD-Zeit) | 21 s | etwa 63 s (Faktor ×3,0) |
| Siegerzeit Feld-Etappe | 69 s | etwa 102 bis 106 s (Faktor ×1,52) |
| Zuschauzeit Feld-Etappe | etwa 165 s (Letzter im Ziel) | etwa 115 s (Nachlauf, s. u.) |
| Zuschauzeit Zeitfahren | etwa 60 s | etwa 135 s (zwölf Einzelstarts à 2 s, Sieger steht erst am Ende fest) |
| Rundfahrt gesamt | ca. 6:50 | ca. 6:20 bis 6:30 (Ausnahme bis 6:30 gilt) |

- **Streckentypen schärfer** (nur mit Regel, `ZF_EL_TYP`): Bergetappe Berg-Kosten 0,36 → 0,80, Berg-Zehrung 1,35 → 1,8, Abfahrtsbonus 0,08 → 0,28; Kopfstein 0,24 → 0,34; Dirt 0,20 → 0,30, Zehrung 1,9 → 2,3; tiefer Belag (Schnee, Sand, Matsch, Asche) Tempo −14 % → −22 %, Kraft ×1,2 → ×1,35.
- **Profil „gipfel“ (Start oben)**: neue Berg-Etappe, Start auf 8,3 m (`startH`, von `zfHoehe` gelesen), erste lange Abfahrt (5,6 m), Gegenanstieg, zweite Abfahrt. Bergetappen ziehen mit der Regel zwischen „zwei“ (Bergankunft), „abfahrt“ und „gipfel“.
- **Nachlauf**: Ist die Spitze einer Feld-Etappe 8 Anzeige-Sekunden im Ziel (Zeitfahren: sind alle bis auf die letzten vier im Ziel, 3 s danach), rechnet der Motor den Rest mit denselben Schritten (`stepSpurt(dt)`) im Hintergrund zu Ende, mit Ton aus wie beim Quick-Sim. Gemessen: Etappenzeiten Live gegen Quick-Sim je Läufer **Abweichung 0**. Der Letzte braucht 2,3-mal so lang wie der Sieger; ohne Nachlauf wären es 250 s je Feld-Etappe.

## Messwerte (Node-Motor, ein Spiel, kein großer Messlauf)

Median-Verhältnis der Etappenzeit gegen Flach, bester Zeitgewinn eines Fahrers gegen das Feld:

| Typ | Median | bester Fahrer |
|---|---|---|
| Berg „zwei“ | ×1,22 | −14 % |
| Berg „abfahrt“ | ×1,15 | −14 % (Wendige) |
| Berg „gipfel“ | ×1,00 | −6 % |
| Kopfstein | ×1,11 | −10 % |
| Dirt | ×1,23 | −10 % |

Vorher (ohne Regel): Berg 1,05 bis 1,07 und bester Fahrer −9 bis −13 %, Kopfstein 1,09, Dirt 1,12; Siegerzeiten der Typen lagen alle bei 68 bis 74 s.

**Nicht gemessen** (nur nach Chris' Ja): rho und Pp-Abweichung mit der Regel, Saisonläufe. Der Fingerabdruck der Wertung ist gleich (`e66607abe917`), weil die Regel nur in der Rundfahrt mit Abschnitten wirkt.

## Abnahme

`node scripts/abnahme-zeitfahren.mjs --rundfahrt --lang --gebiet=<g> --typ=bergig --profil=zwei|abfahrt|gipfel --saat=<n> --gross` (neue Schalter `--abschnitte`, `--lang`, `--art=zeitfahren`). Bilder in der PR-Beschreibung verlinkt.
