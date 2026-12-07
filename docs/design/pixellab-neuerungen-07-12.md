# PixelLab-Neuerungen: Prüfung vom 07.12.2026

Anlass (Chris, 07.12., wörtlich): „bitte prüfe changes bei pixellab ob es dinge gibt die unsere vorgaben verändern könnten, das muss immer gemacht werden wenn ich neues budget freigebe bzw iwr einen neuen monat buchen, kann ja sein dass es verbesserungen gab etc“.

Diese Datei ist die **Vorlage** für jede Folgeprüfung (Dauerregel in `docs/regeln/pixellab.md`). Nur gelesen: kein POST, keine Generation verbraucht; einziger Konto-Aufruf `GET /v2/balance`, dazu die öffentlichen, kostenlosen `GET /v2/pro-flash/capabilities` und `GET /v2/pro-flash/cost`.

## Quellen (alle abgerufen am 07.12.2026)

| Quelle | Ergebnis |
|---|---|
| https://api.pixellab.ai/v2/openapi.json (668 KB, Version „dev“, 149 Pfade) | erreichbar, Hauptquelle |
| https://api.pixellab.ai/v2/llms.txt (identisch mit https://www.pixellab.ai/llms.txt) | erreichbar; Endpunktliste „bei jedem Deploy neu erzeugt“, **kein Changelog** |
| https://api.pixellab.ai/mcp/docs (MCP-Werkzeugführer, 250 KB) | erreichbar, mit Kostenangaben |
| https://api.pixellab.ai/v2/pro-flash/capabilities, `/pro-flash/cost` | erreichbar, ohne Schlüssel |
| https://www.pixellab.ai/pixellab-api (Preisliste je Endpunkt in USD) | erreichbar |
| https://www.pixellab.ai/termsofservice (Stand 2026-10-30), https://www.pixellab.ai/refundpolicy (2026-01-14) | erreichbar |
| https://www.pixellab.ai/docs | erreichbar, **kein Changelog/News/Blog** |
| https://www.pixellab.ai/pricing, /changelog, /blog, /whats-new, /subscription, /plans | **404** (Abo-Stufen und Preise je Stufe daher nicht lesbar) |
| Discord (https://discord.gg/pBeyTBF8T7), Konto-Seite | nicht erreichbar bzw. Login nötig, **nicht geprüft** |
| `GET /v2/balance` | `Tier 2: Pixel Artisan`, aktiv, **5001,41 Generationen** (Stand 07.12.) |

**Ehrliche Grenze:** PixelLab veröffentlicht kein Änderungsprotokoll. Was „neu seit 27.11.“ ist, lässt sich nicht datiert belegen, nur aus dem Ist-Stand ableiten (Stempel in der API, z. B. Pro-Flash-Revision `2026-09-29`, AGB 30.10.). Deshalb vergleicht diese Datei den **Ist-Stand der API mit dem, was unsere Skripte nutzen**.

## Zusammenfassung

1. **Unsere Skripte passen noch zur API.** Alle genutzten Endpunkte (`/create-character-pro`, `/create-character-with-8-directions`, `/characters/animations` mit `mode=pixminimax`, `/create-image-pixflux`, `/generate-image-v2`, `/create-tiles-pro`, `/vfx`, `/characters/{id}`, `/background-jobs/{id}`, `/balance`, Tags, Richtungs-Löschen) existieren mit unseren Feldern. `usage.generations` steht weiter an Job-Antworten (`BackgroundJobResponse.usage`, Typ `generations`), `subscription.generations` weiter in `/balance`. Kein Endpunkt ist abgekündigt; „Legacy“ heißt laut Dokumentation „ersetzt, aber nicht zur Entfernung vorgesehen“.
2. **Kosten unverändert zu unseren Annahmen** (1 Generation ≈ 0,008 USD; Pro-Charakter 10, Template/pixminimax 1 je Richtung, VFX lite 1).
3. **Neu und potenziell relevant:** Pro Flash (billigere Pro-Erzeugung), `pixen` als schneller Standard für Einzelbilder, kostenloses Spiegeln von Animationsrichtungen, Raum-/Kachel-Werkzeuge, Ausrüstungssystem, Canvas-Änderung. Nichts davon ändert die Vorgaben von selbst; die Figuren- und Animationssperre (Chris, 09.11.) bleibt maßgeblich.
4. **Rechtlich:** kommerzielle Nutzung ausdrücklich erlaubt, AGB Stand 30.10.2026.

## Änderungen im Einzelnen

### A. Kosten (Stand 07.12.)

Umrechnung laut Preisliste und Doku: 10 Generationen = 0,08 USD, also **1 Generation ≈ 0,008 USD**.

| Leistung | Kosten laut Doku/Preisliste | Unser Ansatz | betrifft uns? / Empfehlung |
|---|---|---|---|
| `/create-character-pro` bis 85×85 (unser Weg: 80×80, `create_from_concept`) | 0,08 USD = 10 Gen., bis 113: 115 ct = ~14, bis 168: ~19 | 10 Gen. je Figur angenommen | ja, **bestätigt**, keine Änderung |
| `/characters/animations` `pixminimax`, 4 oder 8 Frames | 1 Gen. je Richtung, **auf jeder Größe** | Walk 16 / Angriff 16 / Treffer 8 / Tod 16 | ja, bestätigt |
| pixminimax, längere Clips | Preis folgt dem hochskalierten Canvas (längste Seite ×4 bis 64 px, ×2 bis 128 px, ×1 darüber); bei 64/128/256 px kosten 16 Frames 2, 40 Frames 6; bei 32 und 132 px bleibt es bis 28 Frames bei 1 | wir rechnen ~2 je 16-Frame-Richtung | ja, bestätigt; **für 80×80 ist der Satz nicht ausdrücklich genannt** (2 ist die Annahme, deckt sich mit 147 Gen. für 6 Figuren am 21.11.) |
| Template-Animation | 1 Gen./Richtung; Canvas über ~100 px in Stapeln (3 bei 128, 5 bei 180, 1 je Frame bei 256) | nicht genutzt (Figuren sind `template_id=custom`) | nein |
| `/generate-image-v2` (Pro) bis 256×256 | 10 Gen.; bis 341: ~14; bis 512: ~19 | Kulissen 792×300 | **prüfen:** 792×300 liegt über 512 Kantenlänge; Doku nennt max. 688×384 für 16:9. Unsere Läufe haben das früher geliefert, Stand-Doku sagt „Maximum depends on aspect ratio“. Vor der nächsten Kulissenbestellung die Größe gegen `image_size`-Grenze prüfen (nur lesen), nicht einfach annehmen. |
| `/create-image-pixflux` | ~1 Gen. (0,008–0,013 USD), max. Fläche 400×400 | Requisiten, Awards | ja, unverändert |
| `/create-image-pixen` (neu als empfohlener Standard) | ~1 Gen., 16 bis max. Fläche 512×512, Seiten durch 4 teilbar; Umriss/Detail/Ansicht | nicht genutzt | **Empfehlung:** bei der nächsten Requisiten-Stilprobe parallel testen; offiziell jetzt der „schnelle Standard“ |
| `/vfx` lite / pro | lite 1 Gen. (bis 128 px), pro 6 (8 mit Sprite); Änderungen lite 1 / pro 4; Abrechnung = Angebot (`quoted_generations`), bei Überschreitung bis max. 2× | `scripts/pixellab-vfx.py` liest `quoted_generations` | ja, unverändert; Obergrenze „2× Angebot“ in der Kostenschätzung berücksichtigen |
| `/create-room` | 20 Gen. (25 bei `tile_size` 48/64, +10 für Einzelteile); Tier 1+; fester 7×6-Raster, 256×256 | nicht genutzt | **Neu**, siehe C |
| `/create-tiles-pro` | ~1 Gen. bei 32 px | Bodenkacheln | unverändert |
| `/map-objects` | ~1,2 Gen./Objekt | nicht genutzt | Alternative für Requisiten, nur testen |
| **Pro Flash** (`/create-image-pro-flash`, `/create-character-pro-flash`, `/create-object-pro-flash`, `/edit-image-pro-flash`, `/inpaint-image-pro-flash`, `/image-to-pixelart-pro-flash`) | `GET /pro-flash/cost`: Bild 128×128 = **6 Gen.**; Charakter 80×80, 8 Richtungen = **6 Gen.** (5 Bild + 1 Drehung), vorläufig (`provisional`); Pro-Flash-Revision `pro-flash-presets-48-128-2026-09-29`, Größen 16…128 fest, 16…256 in Schritten von 4 als Beta | wir zahlen 10 Gen. je Pro-Charakter und 10 je `generate-image-v2` | **Neu, mögliche Ersparnis 40 %.** Qualität gegen unseren Stil unbekannt. Empfehlung: Stilprobe (1 Bild, 6 Gen.) erst nach Chris' Freigabe; neue Figuren bleiben ohnehin gesperrt. |

### B. Charaktere und Animation

| Neuerung | Betrifft uns? | Empfehlung |
|---|---|---|
| `/create-character-v3` (8 Richtungen aus einer Süd-Referenz, 64–168 px ≈ 0,041–0,045 USD ≈ 5 Gen.; ab 256 px) | später, falls neue Figuren freigegeben werden | halb so teuer wie `create-character-pro` (10 Gen.). **Als Stilprobe gegen den 80×80-Kanon testen**, bevor die nächste Figurenrunde (Eigener Kader, neu verpflichtete Spieler) bestellt wird. Aufruf bleibt Kanon, bis Chris nach Vergleich anders entscheidet. |
| `/create-character-pro` Parameter | nein, passt | Felder `description`, `image_size`, `method`, `view`, `template_id`, `concept_image`, `style_character_id` existieren unverändert; `image_size` 32–168, gespeicherter Canvas kann bis 256 wachsen (steht in unseren Skriptkommentaren schon) |
| `mode="pixminimax"` mit `template_action` (idle breathing, punch, high kick, uppercut …), `direction_prompts` (ein Text je Richtung), `end_frame`, `custom_start_frame` | teilweise | `direction_prompts` ist die offizielle Antwort auf unser Nord-Problem („Figur dreht sich von hinten nach vorn“): je Richtung ein eigener Text. **Empfehlung:** in `figuren-repariere-richtung.py` bei Reparaturen testen (Reparaturen sind freigegeben). |
| `POST /characters/{id}/animations/{gruppe}/mirror` | nein (Spiegeln macht der Spiel-Motor aus Ost), aber gut zu wissen | **kostenlos**; falls ein Export West-Dateien brauchte, kostet das nichts |
| `POST /characters/{id}/canvas` (Canvasgröße ändern) | ja, bei Fußabdruck-Problemen | nur lesen/testen, wenn eine Figur nicht 80×80 liefert |
| Ausrüstungssystem (`/characters/{id}/equipment/...`, Tier 1+): Gegenstände anlegen, anziehen, auf Animation übertragen | vielleicht (Ausrüstung im Spiel, Waffen, doppelte Waffen) | keine Vorgabe ändert sich; als Option für „doppelte Waffe“-Reparaturen vermerken |
| `/animate-with-text-v3`, `/interpolation-v2` (10–25 Gen.), `/edit-animation-v2`, `/transfer-outfit-v2`, `/animate-with-skeleton-v3` (Beta, 3–15 Frames, Preis nach Frameanzahl) | nein | nicht Teil unseres Kanons |
| `/animate-character` Doku: „Frame count 2–12“ widerspricht `/characters/animations` (v3 4–16, pixminimax 4–40) | nein | wir nutzen `/characters/animations` (Veraltetes im Text von `animate-character` nicht beachten) |
| Pro-Animation (`mode=pro`) ist **Legacy**, 10–25 Gen. je Richtung | nein | weiter nicht nutzen |
| Mehrfachbestellung Richtungen: ein Aufruf, ein Job je Richtung (so bestellen wir schon) | bestätigt | keine Änderung |

### C. Kulissen, Boden, Requisiten, UI

| Neuerung | Betrifft uns? | Empfehlung |
|---|---|---|
| `/create-room` (20 Gen., top-down/isometrisch/schräg, 256×256, Türen verbindbar, Bausatz als ZIP, Möbel ausschneidbar) | möglich für Trainingshof/Kabine/Hallen-Innenräume | **testen als Stilprobe** (20 Gen.), nicht als Ersatz der 792×300-Kulissen; Feldraster fix 7×6 passt nicht zu unseren Breitformat-Kulissen |
| `/create-tiles-pro` mit `tile_feature` `roads`/`tileset`/`building` (Wang-Sets, 16/18 Kacheln, Gelände-Übergänge, `keep_terrain_from`) | ja, Bodenkacheln | verbundene Übergangssets (z. B. Gras↔Wasser) statt einzelner Variationen; `keep_terrain_from` hält zwei Sets zusammen. Für nächste Boden-Runde `scripts/pixellab-boden-kacheln.py` um `tile_feature` ergänzen (Empfehlung, nicht gebaut) |
| `/create-tileset`, `/create-tileset-sidescroller`, `/create-isometric-tile` | nein | Spiel nutzt weder Platformer- noch Isometrie-Kacheln |
| `/generate-ui-v2` und `/create-ui-asset` (UI-Panels, Slots, Buttons; ab ~10 Gen.) | ja (HUD im PixelLab-Stil, Chris 17.11.) | **bestellbar als Requisit** (nicht Figur/Animation), Stilprobe zuerst; passt zum Zielbild einheitlicher PixelLab-Stil |
| `/generate-font-pro` (Pixel-Schrift) | nein | unsere Schriftvorgabe ist RaniraSeason/Barlow |
| `/portrait-character-pro`, `/vocal-animation`, `/talking-gif` | später | Vorstands-/GM-Porträts wurden bereits erzeugt; keine Änderung |
| `target_palette` bei `generate-image-v2`/Pro Flash/Animation (feste Farbpalette, bis 256 Farben, Beta) | **ja, nützlich** | für **Stil-Einheitlichkeit über alle 20 Disziplinen** eine feste Palette setzen (Stilanker neben `style_image`) |
| `/unzoom`, `/correct-pixelart`, `/reduce-colors`, `/remove-background`, `/resize`, `/normal-map` | teilweise | `/unzoom` vor jedem Referenzbild nutzen (PixelLab: häufigste Ursache für schlechte Ergebnisse); Kosten ~0,5 Gen. |
| Musik und Soundeffekte (`/music`, `/sound-effects`, Tier 2) | nein (vorerst) | Tier 2 ist gebucht; falls Chris Sound wünscht, ginge das über dieselbe API. `public/sound/basketball/quellen.json` hat eigene Herkunft. |

### D. Betrieb: Grenzen, Rate-Limits, Fehlerverhalten

- **Rate-/Parallelgrenzen:** keine Zahl dokumentiert. Die API antwortet auf zu viele Jobs mit **HTTP 429 „Too many background jobs running“** (je Endpunkt dokumentiert), bei fehlendem Guthaben **402**, bei zu niedriger Stufe **403**. Unsere Wiederholungslogik in `scripts/lib/pixellab_api.py` (429 bis 30 Minuten, 5xx und Netzfehler bis zu 4 Versuche) ist damit richtig motiviert, **aber:** sie wiederholt auch **POSTs** bei 5xx und Zeitüberschreitung. Das widerspricht der Regel „ein POST nie wiederholen“ (Doppelabrechnung möglich, wenn der Server den Auftrag schon angenommen hat). 429 ist unkritisch (nichts gestartet), 5xx und Timeout nicht. Empfehlung: für POST nur 429 wiederholen; Skripte `figuren-*.py` nutzen ohnehin eigene Aufrufe, `pixellab_api.py` betrifft `pixellab-requisiten.py`.
- **Job-Abfrage:** `GET /background-jobs/{job_id}`, `DELETE` bricht ab und gibt den Parallel-Platz sofort frei. Empfohlenes Polling: 5–10 s (Animation 2–5 s); wir pollen 4 s, unkritisch.
- **Statuswerte:** `completed`; unsere `warte_job` akzeptiert zusätzlich „succeeded/done“, passt.
- **Download-Links** (Pro Flash, vfx) ohne Schlüssel, UUID als Zugang; wir speichern ohnehin lokal.
- **Zugriff:** PixelLab bietet jetzt einen gehosteten MCP-Server (`https://api.pixellab.ai/mcp`) und offizielle SDKs (Python `pixellab`, JavaScript). Unsere Eigenbau-Clients (Standardbibliothek) funktionieren weiter; **keine Migration nötig**.
- **Programmatische Nutzung** laut AGB 2.2 nur über die offizielle API (tun wir).

### E. Abo, Guthaben, Nutzungsbedingungen

| Punkt | Stand | betrifft uns? |
|---|---|---|
| Konto 07.12. | Tier 2 „Pixel Artisan“, aktiv, **5001,41 Generationen** (`total` gleich) | ja, **neues Budget ist angekommen**: Rahmen und Reserve aus `docs/regeln/pixellab.md` (1000 Gen./10 Tage, Reserve 0 seit 24.11., „kein Nachkauf“) sind für den neuen Monat von Chris neu festzulegen; die Zahl 1041,7 von 17.11. ist überholt |
| Tier-Anforderungen | Pro-Charakter, Räume, Ausrüstung: Tier 1+; Musik, Sound, bestimmte Dinge: Tier 2 | gedeckt durch Tier 2 |
| Kommerzielle Nutzung | AGB 1.3: „commercial and non-commercial“ ausdrücklich erlaubt; Eigentum an Inhalten bleibt beim Nutzer (3.3); Nutzung der Ausgaben zum Training eigener Modelle verboten (1.2/3.3) | ja, **keine Einschränkung für ein Spiel**; nicht für Modelltraining verwenden |
| Lizenz | AGB 4.1: Open RAIL-M | nur Hinweis |
| Rückerstattung | nur bei weniger als 50 verbrauchten Generationen, 30 Tage | nein (Guthaben bereits genutzt) |
| Verfall der Generationen | in `/balance` heißt es „remaining generations this billing period“: Abo-Generationen gelten je Abrechnungszeitraum | ja, **am Ende des Monats verfällt Ungenutztes vermutlich**; Chris am 24.11.: „weil in 3 Tagen läuft das Ding aus und wir wollen es ja eh maximal gut nutzen“ deckt sich damit. Genaue Verfallsregel steht nicht in der API-Doku, Preisseite war nicht lesbar: bei Chris nachfragen/Konto prüfen |

## Abgleich: Betrifft es unsere Vorgaben?

| Vorgabe in `docs/regeln/pixellab.md` / CLAUDE.md | Änderung nötig? |
|---|---|
| Figuren 80×80, 8 Richtungen, Kanon walk/angriff/treffer/tod 16/16/8/16, Süd/Ost/Nord | **nein** (Endpunkt und Felder unverändert, Preise bestätigt) |
| Keine neuen Figuren/Animationen ohne Freigabe | **nein**; Pro Flash und `create-character-v3` sind nur Preis-/Qualitätsoptionen für den Fall einer Freigabe |
| Bestellregeln (Kosten schätzen, `/balance`, `usage.generations`, flock, ein POST) | **nein**; nur die POST-Wiederholung in `pixellab_api.py` (D) angleichen |
| Reserve 0, Rahmen 1000 Gen./10 Tage, kein Nachkauf | **neu festzulegen durch Chris** (neues Budget 5001 Gen. am 07.12.) |
| Einheitlicher PixelLab-Stil für 20 Disziplinen | **Hebel:** `target_palette`, `generate-with-style-v2`, Pro Flash `style_image`, UI-Generator (C) |
| Requisiten/Kulissen/VFX frei bestellbar | unverändert |

## Empfehlungen (nichts davon gebaut)

1. **Chris:** neuen Rahmen für die 5001 Generationen setzen (Zeitraum, Reserve, Nachkauf). Bei Gelegenheit Verfallsregel der Abo-Generationen im Konto nachsehen.
2. **Vor der nächsten Figurenrunde (Eigener Kader):** eine Stilprobe `create-character-v3` (~5 Gen.) und eine `create-character-pro-flash` (6 Gen.) gegen den Kanon (`create-character-pro`, 10 Gen.); Kosten-Qualitäts-Entscheidung bei Chris. Neue Figuren bleiben ohne Freigabe gesperrt, die Eigener-Kader-Freigabe vom 21.11. gilt aber weiter.
3. **`scripts/lib/pixellab_api.py`:** POST bei 5xx/Timeout nicht wiederholen (nur 429), damit „ein POST nie wiederholen“ auch im Client gilt.
4. **Nord-Reparaturen:** `direction_prompts` je Richtung testen (offizielle Lösung für „Drehung zur Kamera“).
5. **Kulissen:** vor der nächsten 792×300-Bestellung gegen die dokumentierte Größengrenze von `generate-image-v2` prüfen; Stil über `target_palette` festigen; für Bodenkacheln `tile_feature="tileset"` (verbundene Übergänge).
6. **HUD:** `generate-ui-v2` als Requisiten-Bestellung in die UI-Umbau-Welle aufnehmen (Stilprobe zuerst).
7. **Bei jeder Prüfung:** Abschnitt „Quellen“ neu abarbeiten, `GET /balance`, `GET /pro-flash/cost`, `openapi.json` gegen die Liste der von uns genutzten Endpunkte diffen (`grep -ho 'api("[A-Z]*", f\?"[^"]*"' scripts/*.py`).
