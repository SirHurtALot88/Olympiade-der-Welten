# Übergabe: Miniaturen, 3D-Druck und Age of Fantasy (13.12.)

Übergabe an den neuen PM für Chris' Tabletop- und Miniaturenprojekt. Stand der Recherche aus der
Sitzung vom 27.09. bis 23.11.2026 (Branch `claude/nice-franklin-3zibxx`). Das ist ein Hobby-Thema neben
der Olympiade, kein Code-Auftrag. Einzige Brücke zur Olympiade: deren Spielerfiguren sollen als
Miniaturen gedruckt werden (Abschnitt 6).

Alle Preise sind Recherche-Stände aus Websuche, keine geprüften Kaufpreise. Vor jeder Kaufempfehlung
neu prüfen.

## 1. Worum es geht

- Chris bemalt seit ca. Mai/Juni 2026 Miniaturen (rund 40 Stück bemalt, gut 1.000 € für den Einstieg
  inklusive Farben ausgegeben).
- Geschmack: Fantasy und Sci-Fi, von Warhammer (40K, Age of Sigmar) bis Dungeons & Lasers (Archon
  Studio). Interesse an Trench Crusade (Ashen Armies, Abschnitt 5).
- Ziele:
  1. Eigener Resin-Drucker im Keller, Figuren bis 15 cm (Regalfiguren) und 32-mm-Spielfiguren.
  2. Eigene Olympiade-Charaktere per KI von Bild zu 3D-Modell, drucken, bemalen.
  3. Günstig an gute Figuren kommen (Dateien selbst drucken, Etsy, Temu, Patreon).
  4. Kampagnen mit eigenen Figuren als Helden und Gegner. Kein 1:1-Nachbau der Olympiade als Tabletop.
- Age of Fantasy / One Page Rules (OPR): kostenlose Regeln, gute Warhammer-Alternative. Passende
  Figuren-Designer: **Ghamak** (macht Fantasy und Sci-Fi gezielt für Age of Fantasy und Grimdark Future).

## 2. Chris' Vorgaben und Arbeitsweise

- Antworten auf Deutsch, kurz, mit Tabellen, Quellen als Links am Ende.
- **Nicht selbst bewerten, sondern Tests und Reviews im Netz suchen**, wenn er nach „was ist besser“ fragt
  (ausdrücklich so gesagt beim Vergleich Meshy gegen Tripo).
- Preis-Leistung zählt. Er kauft gern zum Black Friday und nutzt Idealo und die Amazon-Wunschliste.
- Ratenzahlung gewünscht (ca. 5 Monate). Klarna bei Elegoo über 12 Monate war ihm mit über 50 € Zinsen zu
  teuer.
- Befehle für ihn ohne nachgestellte `#`-Kommentare (zsh, siehe `CLAUDE.md`).
- Er schickt Screenshots von Shops und Modellen und erwartet eine Einschätzung dazu.

## 3. Arbeitsablauf Bild zu Druck (Stand der Entscheidung)

1. **Bildvorlage**: Gemini (Nano Banana 2) oder ChatGPT (GPT Image 2.5). Charakter als Miniatur auf
   Sockel, ganzer Körper, neutraler Hintergrund, Dreiviertelansicht. Musterprompt:
   ```
   Turn this creature into a painted tabletop miniature figure standing on a round
   40mm scenic base with rocks and moss. Full creature visible, all legs touching the base,
   stable standing pose, neutral grey background, studio lighting, three-quarter view.
   Keep the creature's design exactly the same.
   ```
   Kreaturen, die sich im Konzept irgendwo festklammern: „clinging to a tall rock on the base“.
   Das Gemini-Bild „Lord of the Blood Pool“ (Vampir im Blutbecken auf Sockel) war ein Musterbeispiel.
2. **Bild zu 3D**: Laut Reviews ist **Meshy** für den Druck vorn (geschlossene Netze, Druckbarkeitsprüfung,
   ca. 97 % Slicer-Durchlauf). **Tripo** ist schneller und für Spiele-Assets besser, hat aber keinen
   Druck-Ablauf. **Hitem3D** wird für Resin-Minis mit vielen Details am besten bewertet. Hunyuan3D nur über
   offizielle Wege (`huggingface.co/spaces/tencent/...`, `tencent.com`), **nicht** „supavoxel“ (Drittseite).
   Vorsicht: Viele Vergleichsseiten stammen von den Herstellern selbst.
3. **Meshy Pro**: ca. 20 $/Monat, 1.000 Credits, ein Modell aus Bild ohne Textur 20 Credits, also ca.
   50 Modelle oder 15–25 fertige Figuren (2–3 Versuche je Figur). Plan: **einen Monat testen, alle STL
   herunterladen und sichern**, dann kündigen. Im Gratis-Modus sind Modelle öffentlich (CC BY 4.0).
4. **STL prüfen**: Der Agent kann STL-Dateien analysieren (trimesh: geschlossen, Maße, Körper, Render
   ohne Textur). Eine von GPT „gebaute“ STL („Cornelius“) war technisch druckbar, aber nur aus
   Grundformen zusammengesetzt (Kegel, Kugeln), also keine echte Figur. GPT und Claude können keine
   organischen Figuren modellieren.
5. **Sockel**: Die Bildverbesserung bei Tripo setzt keinen Sockel. Entweder den Sockel schon ins Bild
   bringen oder Figur und Sockel getrennt drucken und kleben (Pinning).

## 4. Drucker und Ausstattung (Entscheidung, Kauf zum Black Friday geplant)

**Drucker: Elegoo Saturn 4 Ultra 16K.** Begründung: 16K (Chris' Wunsch), 220 mm Bauhöhe (15 cm sicher),
**Beckenheizung 30 °C** (Keller), laut Goonhammer und GamesRadar bester Hobbydrucker für Minis.
- Alternative: Phrozen Sonic Mighty Revo 16K (235 mm, Kammerheizung, Luftreiniger eingebaut), ca.
  700–950 €, nur unter ca. 700 € sinnvoll.
- Ausgeschlossen: Saturn 4 / Saturn 4 Ultra 12K (Heizung nicht gesichert), Mars 5 Ultra (zu niedrig),
  Creality Halot-X1 (200 mm, Heizung unklar), Revo 16K MAX (zu teuer).
- Bekannte Nachteile: kein Luftfilter eingebaut, Kipp-Mechanik bei manchen Geräten locker (Schrauben
  nachziehen), ACF/PFA-Folie teurer.

**Waschstation: Elegoo Mercury Plus V3** (Waschen und Härten, Behälter 7,5 Liter).

**Preise und Zielpreise:**
| | gesehen | Zielpreis |
|---|---|---|
| Saturn 4 Ultra 16K | 419–469 € (Elegoo EU/DE), Tiefstwerte 399–420 $ (Sept. 2026, Black Friday 2025) | ~400 € |
| Mercury Plus V3 | ~150 € | ~120–130 € |
| Paket Drucker + Mercury | **593 € am 13.10.** (Elegoo EU, Mercury effektiv 124 €), zwischenzeitlich 528 € gelistet | unter 520–560 € |

Mercury-XS-Pakete nicht nehmen (kleiner und teurer). Pro-Bundle (644 €) nur, wenn mindestens 2 kg Resin
dabei sind. Durch das Amazon-Angebot unten unattraktiv.

**Erstausstattung, die Chris auf die Liste genommen hat:**
- Elegoo ABS-Like 3.0+ Resin **grau, 2 kg für 28,89 €** (Amazon, befristet; reicht für 400–700
  Infanterie-Minis oder 40–60 Figuren mit 10 cm)
- Isopropanol 99,9 %, 2 × 5 Liter (Mercury braucht 7,5 Liter)
- Nitril-Handschuhe
- **Elegoo Mini Air Purifier** (2er-Pack, ca. 20–30 €, kommt in den Drucker). **Nicht** der Mars Mate:
  das ist das große Gerät für 140–170 €, da hatte ich mich zuerst vertan.
- Schutzbrille hat er schon. **Maske will er nicht**: entschieden, mit Tür zum Garten lüften. Nur beim
  Trockenschleifen eine FFP2-Maske oder nass schleifen.
- Später: Siraya Tech Blu (zähes Resin für dünne Teile, auf Amazon.de im Siraya-Shop).

**Gesamtrahmen:** ca. 625–665 € bei Zielpreisen (Paket plus Resin, Isopropanol, Handschuhe, Mini Purifier).

**Aufstellort:** Kellerraum, daneben ein ehemaliger Waschraum mit Tür in den Garten. Abluft und Zelt
nicht nötig. Tür auf beim Öffnen der Haube, Umfüllen und Waschen; im Winter danach wieder zu.
Resin-Flaschen warm lagern, wenn der Keller unter ca. 10–15 °C fällt.

**Bezahlen:** Amazon hatte 0 % über PayPal-Ratenzahlung (Aktion bis 28.09.2026, kommt öfter wieder).
Barclays-Finanzierung bei Amazon wurde im Januar 2026 eingestellt. Sonst Elegoo-Shop mit PayPal oder
Klarna über 5–6 Monate (ca. 15–20 € Zinsen statt 50 €).

**Offen:** Ob Chris zum Black Friday gekauft hat, ist nicht bekannt. Zuerst fragen.

## 5. Figuren kaufen (Recherche-Stand)

- **Rechnung zum Selbstdruck** (ohne Anschaffung): fertig bemalte Figur mit 8–10 cm ca. 3,50–4 €,
  Infanterie in 32 mm ca. 5–8 Cent Resin. Drucker rechnet sich bei seinem Tempo (ca. 130 € Figuren pro
  Monat geschätzt) nach etwa 7–8 Monaten, wenn er dafür weniger fertige Figuren kauft.
- **Patreon gegen Einzelkauf**: Eine Annahmequote hat niemand gemessen. Das Hauptproblem laut Berichten:
  mehr herunterladen, als man druckt. Break-even: ab 5 gewünschten Modellen pro Monat (bei ca. 15 $ für 30
  Modelle) lohnt das Abo. Vorschaubilder des Monats ansehen, einen Monat abonnieren, kündigen. Alte Pakete
  gibt es oft als festes Bundle (Gumroad, MyMiniFactory).
- **Designer**: StationForge (40K-Stil), Papsikels, Atlan Forge, Print Minis (Grimdark), **Ghamak (OPR /
  Age of Fantasy)**, Forest Dragon (Fantasy-Regimenter), Loot Studios (D&D). Orks: StationForge Orkaz,
  Titanforge Badland Orcs, Avatars of War Old School Orcs.
- **Etsy**: Dynamic Prints (UK, 4,9 ★ bei 6.500 Bewertungen, Einzelfiguren 10–17 €, Überraschungsbox
  5 Stück ca. 30 €), MOM Miniatures (Dwarf Slayers ca. 4 $), TweakableParts (Maintal), Gio3dprintshop
  (druckt eigene Dateien ab 5 $). Regeln: Lizenz und Designer genannt, Fotos vom echten Druck, Standort
  EU, viele Bewertungen, kein STL-Download.
- **Temu**: Chris hat gute Erfahrungen, größere Modelle kosten dort 9–12 €. Meist Recasts. Nicht
  ausreden, aber Lizenzlage erwähnen.
- **Ashen Armies**: Grimdark-Grabenkriegs-Minis als Proxies für **Trench Crusade** (Sanctified Legion,
  Hellbound Apostasy). Warband mit 18 Figuren ca. 46 $. Offizieller Designer-Shop nicht gefunden.
  Repost-Seiten (desirefx, gfx-hub) sind Raubkopien.
- **Dungeons & Lasers**: Waldkreaturen-Sets (Woodland Dwellers, Fantasy Miniatures Set) je 59 € bei
  Archon, keine STL-Version gefunden. Für großes Gelände ist Resin ungeeignet, dafür eher FDM
  (z. B. Bambu Lab A1) oder fertige Sets.
- **Black Friday 2026 (23.11.)**: Fantasywelt sperrt automatische Abrufe (HTTP 403). Nicht umgehen.
  Chris meinte, ein Agent sei die Seiten schon einmal durchgegangen; das war vermutlich eine Sitzung mit
  Claude in Chrome in seinem eigenen Browser. Bekannt: Black Week ab 23.11., 2025 Code BF10 (10 %
  zusätzlich). GW-Händlerpreise liegen normal ca. 20 % unter UVP, ein echtes Angebot erst ab 25–30 %.

## 6. Brücke zur Olympiade: eigene Figuren

- **2.984 Spielerporträts** liegen in `public/portraits/` (nur 400 × 400 Pixel). Die **Originale** liegen
  in Chris' Dropbox unter `Olympiade der Welten/Mark VI Cardgame/Spieler/`. Zuordnung:
  `data/generated/player-portrait-map.json`, Index `data/generated/portrait-files.json`.
- Für die Bild-zu-3D-KI immer die großen Originale nehmen.
- Werte für Kampagnenkarten: Attribute, Rasse, Klasse und Traits der Spieler. Vorhandene Bausteine:
  `lib/foundation/player-portrait-stat-presets.ts`,
  `components/foundation/player-portrait-card/FoundationPlayerPortraitCard.tsx`, Rassen- und
  Klassensymbole in `public/race-icons/` und `public/class-icons/`.
- Beispiel mit viel Figurenpotenzial: **Kargath** (Ork-Trommler auf gepanzertem Kampfnashorn).
- **Angebotene, noch offene Schritte** (Chris hat stattdessen nach dem Drucker gefragt): Kandidatenliste
  mit ca. 20 Spielern mit dem meisten Figurenpotenzial, Gemini-Prompts je Spieler, Tischwerte als
  Kampagnenkarten (z. B. im OPR-/Age-of-Fantasy-Stil).

## 7. Offene Punkte für den neuen PM

1. Fragen, ob Drucker, Mercury und Resin gekauft sind, und zu welchem Preis.
2. Wenn der Drucker da ist: erste Druckschritte (Ablauflöcher bei hohlen Figuren, Stützen vor dem Härten
   entfernen, 3–5 Minuten härten, nicht länger).
3. Meshy-Testmonat starten, wenn die ersten Drucke laufen.
4. Kandidatenliste Olympiade-Figuren und Kampagnenkarten (Abschnitt 6).
5. Age of Fantasy: OPR-Regeln, Ghamak als Figurenquelle; passende Armeeliste für seine Figuren.
6. Technik: In dieser Sitzung war `package-lock.json` durch das automatische `npm install` beim
   Sitzungsstart verändert (ca. 120 gelöschte `libc`-Zeilen, Version 0.5.84 auf 0.5.85). Nicht committen.
   Zurücksetzen hatte die Sicherheitsprüfung abgelehnt.

## 8. Genutzte Quellen (Auswahl)

**Drucker und Zubehör**
- Goonhammer – Saturn 4 Ultra 16K: https://www.tabletopbattles.com/goonhammer-reviews-the-elegoo-saturn-4-ultra-16k/
- GamesRadar – Saturn 4 Ultra 16K: https://www.gamesradar.com/hardware/elegoo-saturn-4-ultra-16k-review/
- Resin & Rolls – 16K für Tabletop: https://resinandrolls.com/articles/elegoo-saturn-4-ultra-review-miniatures/
- Mr Resin – Saturn 4 / Ultra / Ultra 16K (Heizung): https://mrresin.es/en/blogs/mr-resin-3d-blog/elegoo-saturn-4-vs-ultra-vs-ultra-16k-comparison
- Tom's Hardware – Saturn 4 Ultra 16K für 399 $: https://www.tomshardware.com/3d-printing/save-usd250-on-this-award-winning-elegoo-resin-3d-printer-with-an-integrated-heater-and-16k-resolution-39-percent-discount-on-the-saturn-4-ultra-16k-gets-you-a-hugely-accurate-printer-with-fast-speeds-and-a-tilt-release-vat
- Elegoo EU – Paket Saturn 4 Ultra 16K + Mercury Plus V3: https://eu.elegoo.com/products/saturn-4-ultra-16k-with-mercury-plus-v3-0-bundle
- Elegoo – Mini Air Purifier: https://us.elegoo.com/products/elegoo-mini-air-purifier
- 3DTechValley – Phrozen Revo 16K: https://www.3dtechvalley.com/phrozen-sonic-mighty-revo-16k-review/
- Studie VOC-Emissionen Resin-Drucker: https://pmc.ncbi.nlm.nih.gov/articles/PMC12848961/
- PayPal-Ratenzahlung Amazon 0 %: https://stadt-bremerhaven.de/amazon-de-jetzt-mit-0-finanzierung-ueber-paypal-ratenzahlung-bis-28-september-2026/

**Resin**
- Resin & Rolls – Best Resin for Miniatures: https://resinandrolls.com/articles/best-resin-for-miniatures/
- Elegoo ABS-like 3.0 Pro: https://us.elegoo.com/products/elegoo-abs-like-resin-v-3-0-pro
- Amazon.de – Siraya Tech Blu: https://www.amazon.de/stores/SirayaTechResin/page/676AA540-AF58-4BAA-9152-430554C6CB58

**KI Bild zu 3D**
- 3DAI Studio – Hitem3D vs Meshy vs Tripo: https://www.3daistudio.com/blog/hitem3d-vs-meshy-vs-tripo-comparison
- 3DAI Studio – AI-Tools für 3D-Druck: https://www.3daistudio.com/blog/best-ai-tools-for-3d-printing-2026
- Kishmake – Meshy vs Tripo für Druck: https://www.kishmake.com/blog/meshy-vs-tripo-which-is-the-best-ai-3d-model-generator-for-3d-printing-yofy
- Meshy Pricing: https://www.meshy.ai/pricing

**Figuren und Shops**
- Resin & Rolls – Warhammer-Style STL: https://resinandrolls.com/articles/best-warhammer-stl-files-3d-printing/
- 3D Print Bounty – Patreon-Bibliotheken: https://3dprintbounty.com/blog/patreon-miniatures-printing-guide
- Ghamak (Patreon): https://www.patreon.com/cw/ghamak
- Etsy – DynamicPrintsStudio: https://www.etsy.com/shop/DynamicPrintsStudio
- Ashen Armies (Etsy): https://www.etsy.com/market/ashen_armies
- The STL Trenches – Ashen Armies: http://stl-trench.com/?creator=Ashen+Armies
- Archon – Woodland Dwellers: https://archon-studio.com/shop/products/dungeons-lasers/woodland-dwellers
- Brettspiel-News – Fantasywelt Black Week (2025): https://www.brettspiel-news.de/index.php/nachrichten/64-angebot/14410-fantasywelt-de-startet-black-week-mit-mehr-als-8-000-angeboten
