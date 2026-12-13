# Kommentar-Abspieler (13.12.)

Modul `arena-engine/70-02-kommentar-abspieler.js` (Kern, nur Anzeige und Ton). Die Satz-Dateien von Gorrak und Vex (`public/audio/kommentar/`, PR #2193) werden jetzt in der Arena abgespielt; im Zeitfahren zuerst.

**Ablauf.** Eine Disziplin meldet ein Ereignis (`kommentarEreignis("zf_sturz",{name})`). Der Abspieler stellt es in eine Warteschlange, wählt einen noch nicht gesprochenen Satz der Art (Namensruf zuerst, wenn die Aufnahme des Namens da ist) und spielt ihn ab.

**Vorrang (Konzept 5.2).** Stufe 1 (Lava-Sturz, Ende) unterbricht einen laufenden Satz niedrigerer Stufe mit kurzem Ausblenden. Stufe 2 wartet höchstens wenige Sekunden, Stufe 3 verfällt schnell. Zwischen zwei Sätzen 0,55 s Pause. Ab Tempo über 2× nur noch Stufe 1.

**Keine Wiederholung.** Jeder Satz höchstens einmal je Spiel; zusätzlich merkt sich der Browser die letzten 60 Sätze (`localStorage kommentarRing`) und zieht sie seltener. Sprecherwechsel wird bevorzugt, Sätze mit Namen ebenfalls. Gibt es keinen freien Satz mehr, schweigt der Abspieler. Die Wahl nutzt einen eigenen Zufallsgenerator (Saat aus den Läufernamen), nie `rr()`: gleiche Saat, gleicher Text für alle.

**Ton.** Pegel über `bkPegel()` (Regler und Stumm-Knopf der Arena), Regleränderung wirkt sofort auf den laufenden Satz, Stumm bricht ab. Pause des Spiels hält die Stimme an. Die Publikums-Schleife wird über `tonLoopDuck` leiser, solange gesprochen wird. Eigener Schalter: `__arena.kommentarSchalten(false)` (merkt sich `kommentarAn`), Probe: `__arena.kommentarProbe()`.

**Zeitfahren, angeschlossene Ereignisse.** Etappenansage und Start des ersten Läufers (`zf_etappe_ansage`, `zf_start`), letzter Starter, Überholen des Läufers im Bild (`zf_einholen`), Lava-Sturz (`zf_sturz`, Stufe 1), Tackle (`allg_foul`), Zielgerade des Läufers im Bild (`zf_sprint_finale`), Bestzeit und knappes Ziel unter 0,6 s (`zf_bestzeit`, `zf_ziel_knapp`), Abschluss (`allg_ergebnis` mit vier neutralen Sätzen, `allg_verabschiedung`). Sätze mit `{team}` oder `{zeit}` werden nicht gespielt (keine Aufnahme dieser Werte); `{etappe}` wird ohne Namen gesprochen. Namen gibt es für die 439 Kaderspieler und die 32 Teams; für Pool-Spieler spricht der Abspieler Sätze ohne Namen.

**Weitere Disziplinen.** Ereignis in `KOM_EV` eintragen, in der Disziplin `kommentarEreignis()` rufen, Disziplin in `KOM_DISZIPLINEN` freigeben. Der Wächter `tests/kommentar-abspieler.test.ts` prüft Tabelle gegen Index und Dateien.

**Grenzen (noch nicht gebaut).** Kein Untertitel und keine Einblendung des Satzes; Sätze mit Zeit oder Team; Füller und Wechselrede in ruhigen Phasen; Lore-Fakten aus dem Spielstand.

**Aufnahme.** `scripts/aufnahme-kommentar-arena-13-12.mjs`: Der Cloud-Browser hat kein Audiogerät. Das Skript nimmt das echte Video auf und protokolliert jede wirkliche Wiedergabe (Datei, Einsatz, Ende, Pegel); die Tonspur wird aus diesem Protokoll mit ffmpeg gelegt.
