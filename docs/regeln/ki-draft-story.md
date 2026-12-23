# KI-Draft nach Team-Geschichte (Stempel `kiDraftStory`)

Anlass (Chris, 18.12.): Der Vergleich Lauf A (heutiger Code) fand Fehlgriffe wie Sarah (ängstlich) bei den Vikings, Chyros (schüchtern) bei den Kreuzrittern, Lord Zedd bei den Lehrern, Tentacle (Größe 1) bei den Riesen, dazu neun Füller ohne einsetzbare Disziplin. Chris fand die fünf Vorschläge „legitim“ und wollte die Bildbeschreibungen dabei haben.

## Was die Regel tut

Der Draft der KI-Teams bekommt zu `themeFit` einen weichen Zusatz (`storyDelta`, Einheiten wie `themeFit`: 1 Punkt = 12 Nutzenpunkte, die Top 10 eines Picks liegen meist nur etwa 6 auseinander; Deckel −2,5 bis +1,2). Er verschiebt die Reihenfolge, er verbietet nie etwas. Modul `lib/ai/organic-squad/draft-story.ts`, Einhängen in `buildOrganicDraftFrame` (`draft-adapter.ts`).

1. **Eigenschaften und Größe** (Tabelle `TEAM_STORY`, von Hand aus der Team-Geschichte, plus die Listen des Strategieprofils, die Draft und Blocklauf vorher gar nicht gelesen haben). Meiden wiegt mehr als Gern (Eigenschaft −0,5 je Treffer bis −1,0, Rasse −0,8; Gern +0,25 bis +0,5).
2. **Bildbeschreibung** (`data/generated/spieler-optik.json`, optional): Stichwörter je Team (`optikGern`/`optikMeiden`). Fehlt die Datei oder der Spieler, ist das Signal 0. Format tolerant: Objekt `playerId → Text` oder Liste mit `playerId`/`id`.
3. **Teams ohne Rassenliste** (Project Suicide, Terrible Teachers, Undercover Agents, Cash Creators, Vigilante Wranglers, Black Panthers, Zero Heroes) haben Merkmals-Regeln aus Eigenschaften und Unterklassen. Black Panthers, Zero Heroes und Mayhem Mavericks meiden zusätzlich eine flache Spitze (`spitzeMin` 55).
4. **Prüfung mit Warnsignal**: `storyVerstoss` nennt die Einzelabweichungen (Info), maßgeblich ist das gewichtete **Gesamtfit** je Team (Ø `storyDelta` über den Kader). Einzelne Ausreißer sind erlaubt (Chris 18.12.). Das Skript `scripts/pruefe-ki-draft-story.ts` wertet einen fertigen Lauf aus und warnt, wenn das Gesamtfit eines Teams unter −0,1 oder das der Liga unter 0 liegt. Die Kennzahl im Vergleichsbericht (`vergleiche-ki-draft.ts`) bleibt unverändert.
5. **Füller**: wer in keiner Disziplin einsetzbar ist (beste Disziplin unter `EINSETZBAR_MIN` = 42, voll ab 30), bekommt bei ALLEN Teams −2,5 (anteilig dazwischen).

## Stempel und Rückweg

`seasonState.kiDraftStory` (`lib/resolve/ki-draft-story.ts`, Abfrage nur `kiDraftStoryFuer`). Neues Spiel: ab Saison 1. Rückweg `OLY_KI_DRAFT_STORY=alt` (nur Server, compose + `deploy/hetzner/.env`). Wirkt nur im Draft: `buildOrganicDraftFrame` ohne Draft-Saat (Merkliste, Chefscout) bekommt den Zusatz nie. Aus = bit-gleich zu vorher.

## Grenzen

- Die Regeltabelle ist Handarbeit nach der Geschichte; wer eine Team-Geschichte ändert, ändert `TEAM_STORY` mit.
- Liga mit 20 Teams je Liga: keine Zahl hängt an 16 oder 32, die Regeln gelten je Team; Draft-Pool und Kaderplan rechnen weiter wie bisher.
- Keine Messläufe über einen Lauf A hinaus; ob die Teams dadurch stärker oder schwächer werden, ist nicht gemessen.

## Die acht neuen Teams (18.12., 40-Teams-Format)

`TEAM_STORY` kennt jetzt auch L-D, C-K, C-D, L-B, H-T, P-I, W-D, S-E: Typ-Regeln (Unterklassen) aus den Profilen von Chris (`/mnt/project-files/creator/team-profile-vorschlag.json`, Skala ab +4 gern, ab -4 meiden). Rassen, Klassen und Eigenschaften lesen die Teams schon aus ihrem Strategieprofil. Gleicher Stempel `kiDraftStory`, kein neuer Schalter, Wertung unberührt. Probe (ein Lauf A, 40 Teams, gleiche Saat): Typ-Passung der acht Teams Ø 0,14 → 0,99, Kaderstärke 45,0 → 45,1. Bekannt offen: Pitch Invaders nimmt als allerersten Pick (Gesamtpick 2) mit nur 3 zulässigen Kandidaten den schwächsten Spieler des Pools (Byrnja, OVR 1), in beiden Saaten; das liegt im Kaderplan, nicht in der Story.

## Death Peaches und Project Suicide geschärft (Chris 19.12.)

- **Anlass:** Claude pickte für die Peaches zu brave Spielerinnen (Heilerinnen, Fürsorgliche), für Suicide Queen Loriana und Mentorax. Peaches sind „Bad Bitches“ (verführerisch, manipulativ, gefährlich), Suicide verbissene Außenseiter ohne Strahlemänner.
- **Gewichte direkt in den Daten, kein Faktor:** `TEAM_STORY["D-P"|"P-S"].gewichte` überschreibt einzelne Standardwerte `W` (Meiden deutlich schwerer: Unterklasse -0,9, Eigenschaft -0,9, Gesinnung -1,0, Rasse -1,2; Gern etwas höher), `deckelMax` 1,8, `deckelMin` -4. Alle anderen Teams behalten `W` und die Grenzen -2,5/+1,2.
- **Harter Ausschluss:** `ausschluss` (Unterklassen, Eigenschaften, Rassen, Klassen, Gesinnung) setzt die Summe auf `AUSSCHLUSS_WERT` (-9). Im Draft landet der Spieler am `themeFit`-Boden (-4), er kommt nur noch zum Zug, wenn sonst niemand übrig ist. Peaches: Healer, Cleric, Angel, Monk, Caring, Altruistic. Suicide: Royalty, Lord, Angel, Knight, Cleric, Healer, FanFavorite, Gesinnung R-G.
- **Gesinnung** ist ein neues Merkmal (`gernGesinnung`/`meidenGesinnung`/`ausschluss.gesinnung`, Codes wie `c-b`, Muster `*-b`, `r-*`).
- **Claude:** `claude-draft-rollen.ts` hat Rollentexte für D-P und P-S. Der Auftrag zeigt für Teams mit `gewichte` die Listen (Unterklassen, Eigenschaften, Gesinnung, AUSGESCHLOSSEN); Ausgeschlossene fehlen in der Favoritenliste und unter den gültigen Antworten (`kandidatenOhneAusschluss`, nie unter drei). Eigenschaften zählen im Auftrag nur bei bekannten Traits (Nebel). Die Story-Tabelle gewinnt gegen Vorlieben des Strategieprofils.
- **Messung:** keine Messläufe, nur Abgleich am Live-Abbild (`CF new`): Peaches schließen 557 von 2.913 Spielern aus (276 Frauen), Suicide 808. Tests `tests/ki-draft-story.test.ts`, `tests/claude-auftrag-peaches-suicide.test.ts`.

## Lore: der Draft lernt von Claude (Stempel `kiDraftLore`, Chris 20.12.)

- **Anlass:** Chris wollte, dass der Code-Draft besser nach Lore pickt (Cold Steel Schwertkämpfer, Death Peaches Succubi statt braver Heilerinnen, Silver Soldiers Bot-Armee, Hostile Takeover Voidborn/Aliens). Claude pickt dafür als Vorbild; die Schleife läuft mit `scripts/vergleiche-ki-draft.ts` (Lauf A Code, Lauf B Claude), `scripts/auswerte-draft-lauf-ab.mjs` (je Team: Wesen, Waffe, Geschlecht, Rüstung, „nur Claude“/„nur Code“ mit Begründung) und `scripts/lernmass-draft-claude.ts`.
- **Lernmaß** (ohne neuen Draft, ohne API): rechnet die gespeicherten Top 10 jedes Claude-Picks mit der aktuellen Story-Regel neu und zählt, wie oft Claudes Wahl vorne liegt. Vorher `--basis-schreiben` mit der alten Regel, dann ohne Schalter. Näherung: nur die gespeicherten Top 10, themeFit-Grenzen nicht nachgebildet.
- **Was Claude anders macht (Runde 1, 470 Picks, 4,88 $):** nur 37 % Platz 1 der Code-Liste; bei Abweichung zählen vor allem Eigenschaften, Unterklassen, Rasse und Bild („Thema-Treffer“) mehr als 6 Nutzenpunkte Vorsprung. Angepasste Gewichte (Softmax-Fit): Gern-Treffer etwa doppelt so stark wie im Code, Meiden ungefähr wie bisher.
- **Regel mit Stempel `neu`:** `W_LORE_UEBER` (Gern Rasse/Unterklasse/Eigenschaft/Bild ×2, Meiden mitgezogen), Deckel +2,4 / −3,5, dazu Look-Merkmale aus der Bildbeschreibung (`TEAM_LORE`, Wesen, Waffenart, Geschlecht; `waffenArten`, `ladeSpielerLook`). Der Code sah `waffen`, `wesen` und `geschlecht` der Bildbeschreibung vorher gar nicht. Rückweg `OLY_KI_DRAFT_LORE=alt`. Wirkt nur im Draft.
- **Messung 20.12.** (40 Teams, gleiche Saat): Lernmaß Platz 1 37,4 → 42,3 %, Top 3 66,6 → 73,4 %; Kaderstärke 45,17 → 44,96 (Claude 44,54); Verstöße je Team 0,40 → 0,25 (Claude 0,07); Gern/Thema-Anteil 87,3 → 88,4 % (Claude 94,7). Kein Versuch hat die Übereinstimmung der Kader über etwa 41 % gehoben: ein Pfad-Effekt (jeder Pick ändert den Pool), darum ist das Lernmaß je Pick die bessere Zahl.
- **Grenzen:** `TEAM_LORE` ist Handarbeit nach der Team-Geschichte (15 Teams); Teams mit schwacher Lore-Wirkung (Peaches, Crusaders) brauchen mehr Daten statt mehr Faktor.
- **Gegenprobe Runde 2** (zweiter Claude-Draft auf dem neuen Code, 4,86 $): Claude wählt Platz 1 der neuen Code-Liste in 42,3 % der Picks, genau wie das Lernmaß vorhergesagt hat (vorher 37,4 %). Claude gegen sich selbst (Runde 1 gegen 2) stimmt im Kader nur zu 54 % überein; der Code liegt bei etwa 41 %. Das ist die Obergrenze, die man von einer Übereinstimmung erwarten darf.
- **Wiederholung** (4 Drafts, `scripts/messe-draft-wiederholung.mjs`): 50 % aller Picks sind Spieler, die in allen vier Drafts gezogen werden; 9,2 % der Picks sind derselbe Spieler im selben Team in allen vier; Teams im Schnitt 19,6 % gleicher Kader (Riptide Rivers 44 %, Blazing Beasts 39 %).
- **Käufe/Verkäufe** (`scripts/auswerte-kaeufe-lore.ts`, Mittelfenster nach Spieltag 10): Zugänge passen im Schnitt 1,35 (Story-Wert), Abgänge 1,62, der Kader fällt von 1,61 auf 1,55. Verkäufe achten also nicht auf die Geschichte (Silver Soldiers verkaufen Bots und kaufen einen Fisch). Offen: Story-Wert auch in die Verkaufsentscheidung.

## Markt: Käufe und Verkäufe nach Lore (Stempel `kiLoreMarkt`, Chris 20.12.)

- **Anlass:** Nach dem Lore-Draft passte die Geschichte im Fenster nicht mehr (Mittelfenster nach Spieltag 10: Silver Soldiers verkauften Bots und kauften einen Fisch, Peaches verkauften einen Voidborn; Passung Käufe 1,35, Verkäufe 1,62, Kader 1,61 → 1,55). Befund: `/mnt/project-files/ki-draft-story/lore-kaufen-verkaufen-befund.md`.
- **Dieselbe Passung wie im Draft** (`storyDelta`, Regeln `TEAM_STORY`/`TEAM_LORE`), nur weich und mit Deckel (±3, `LORE_MARKT` in `draft-story.ts`). Stärke zählt weiter; Preis- und Erlösrechnung und `lib/market/angebot-vorgang.ts` sind nicht berührt.
  1. **Verkauf** (`planOrganicSellsForTeam`, Kosten-Nutzen-Runde): der Vorteil verschiebt sich um Passung × 3 % × Marktwert (höchstens ±9 % MW). Wer passt, bleibt eher; wer nicht passt, geht eher. Abgangsgrund `lore`, wenn nur die Verschiebung den Ausschlag gab. Kernschutz, frisch Verlängerte und Restgehalt-Regeln bleiben davor. Die alte Nutzen-Runde (`verkaufSchwellen` alt) ist nicht angefasst.
  2. **Merkliste und Käufer-Gebot** (`buildOrganicDraftFrame` mit `marktModus`): der Story-Zusatz gilt auch ohne Draft-Saat, ohne Jitter, reine Funktion des Spielstands. Im Fenster-Kauf wirkte er schon über die Draft-Saat.
  3. **Chefscout und KI-Sichtung** (`scout-auftraege.ts`): beim automatischen Auftrag (Quelle `chefscout`/`ki`) sichtet der Scout Passende zuerst (1,5 Punkte je Passungspunkt auf die Reihenfolge des Suchfelds). Filter, Suchziel und Fund-Urteil bleiben; eigene Aufträge des Menschen bleiben unberührt.
- **Stempel:** `seasonState.kiLoreMarkt`, Abfrage nur `kiLoreMarktFuer`; wirkt nur zusammen mit `kiDraftStory` neu. Neues Spiel ab Saison 1, laufender Spielstand ab nächstem gewerteten Spieltag. Rückweg `OLY_KI_LORE_MARKT=alt`.
- **Probe** (`scripts/probe-lore-markt.ts` am Abbild, 39 KI-Teams, Spielstart-Zustand): Merkliste Passung der besten fünf Ø −0,37 → 0,11 (Silver Soldiers −0,97 → 1,25, Peaches Suicide −1,28 → 1,59); Verkauf: 36 → 30 Abgänge, die passenden Spieler bleiben (Golden Guardians 4 → 0, alle mit Passung 1,2 bis 2,4). Nicht gemessen: ein ganzer Saisonlauf (nur nach Chris' Ja).
- **Offen:** Vier Teams kaufen nicht, weil das Vorstandsbudget nicht freigegeben ist (keine Lore-Frage); Kaderstruktur-Lore (Black Panthers, Terrible Teachers) bleibt Handarbeit.

## Tabellen-Nachschärfung der schweren Teams (Stempel `kiDraftTabelle`, Chris 20.12.)

- **Anlass:** Auswertung `lore-fehlgriffe-20-12.md` (Projektordner `ki-draft-story/`). Chris: „die Tabelle ist der Hebel“, besserer Fit statt mehr Einschränkung, Peaches nicht komplett beschränken. Echte „mag nicht“-Treffer waren selten; das Problem waren Picks ohne jeden Gern-Treffer (Peaches: Pflanze, Mondelfe, brave Magierin), die im Bericht trotzdem als „Thema-Treffer“ zählten.
- **Wo:** `lib/ai/organic-squad/draft-story-tabelle.ts` (`TEAM_STORY_TABELLE`, `TEAM_LORE_TABELLE`, `mischeRegel`). Die Werte liegen NUR dort und werden mit Stempel `neu` über `TEAM_STORY`/`TEAM_LORE` gelegt (Listen vereinigt, Gewichte und Faktoren überschrieben). Stempel `lib/resolve/ki-draft-tabelle.ts`, Rückweg `OLY_KI_DRAFT_TABELLE=alt` (nur Server, compose + `.env`); `alt` = bit-gleich zu vorher.
- **Neues Werkzeug `faktor`:** `StoryRegel.faktor` stuft einen Eintrag ab oder auf (Name klein geschrieben, gilt für Rasse, Klasse, Unterklasse, Eigenschaft und Wesen, Standard 1; ein Name hat EINEN Faktor je Team). Umrechnung der Skala +5 bis −20: Gern = Wert / 5, Meiden = Wert / 4.
- **Werte je Team:**
  - **Death Peaches:** Dämon +5, Elf −2, Tier −3, Pflanze nur −2 (Chris 20.12., Ramona mag Pflanzen; erst −8 geplant); Succubus +5, Whore/Vampire/Fallen Angel +4, Assassin/Warlock/Trickster/Ninja +3, Drainer +2; Jungle/Druid −4; Sexy +5, Manipulative +4, Devious/Cruel/Vindictive/Diva +3; Fair/Relaxed −3; **Timid/FaintHearted nur −2** (sonst fliegen drei von vier Dämoninnen raus). Gern-Gewichte höher (Rasse 0,6, Unterklasse 0,6/1,2, Eigenschaft 0,5/1,0). Ausschluss bleibt (Healer, Cleric, Angel, Monk, Caring, Altruistic).
  - **Cold Steel:** Swashbuckler +5, Warrior +4, Ninja +3, Knight (jetzt nur +2 statt Spitzenreiter), Guardian +2; Cleric ungern; Timid/FaintHearted/Altruistic −3. Unterklassen-Gewicht 0,9, Deckel 3,2 (bei 2,4 stießen fast alle Klingenträger an die Grenze).
  - **Silver Soldiers:** Bot +5, Augmented +4, Engineer +3, Wesen „Roboter“ +4, Rasse Konstrukt nur +3; Wesen Insekt/Mutant/Elementar leicht ungern (−1, kein Ausschluss); Timid/FaintHearted −2.
  - **Project Suicide:** FiredUp +4, Renegade +3, Feisty +2, Unterklasse Beast +2 ergänzt; Undead, Wraith, Isolated usw. bleiben wie sie waren.
  - **Hostile Takeover:** harter Ausschluss für Druid, Cleric, Guardian, Vigilante, God, Angel und Rasse Animal (Nekira, Pherrix). **Die volle Fit-Tabelle von Chris (17.12., `creator/team-profile-vorschlag.json`) ist bewusst NICHT eingetragen:** im Lernmaß sank die Übereinstimmung mit Claude von 50 auf 21 bis 36 %; wer sie trotzdem will, trägt die Werte als `faktor` in `TEAM_STORY_TABELLE["H-T"]` ein.
- **Kleiner Code-Fix (Tyriana):** das Bild-Wesen „Engel“ zählt bei Rasse Dämon oder Unterklasse Succubus/Fallen Angel nicht als Meiden-Treffer (nur mit Stempel `neu`); ein echter Engel bleibt Meiden.
- **Kennzahl ehrlicher** (`scripts/vergleiche-ki-draft.ts`): „Thema-Treffer“ zählt nur noch mit mindestens einem Gern-Treffer (Gern-Listen oder ein Gern-Posten der Story-Regel). Neu daneben „Thema-Tag ohne Gern-Treffer (nur neutral)“ und die alte Zählung zum Vergleich.
- **Grenzen:** `claude-auftrag.ts` zeigt Claude die Listen nur für Teams mit `gewichte` in `TEAM_STORY` (unverändert); die Gewichte der Teams gelten sonst nur im Code-Draft. Verkäufe lesen die Tabelle weiter nicht (Hebel für später).
- **Prüfen ohne API:** `scripts/pruefe-draft-tabelle-pool.ts <sqlite>` (genug gute kaufbare Spieler je Kaderplatz, alt gegen neu) und `scripts/lernmass-draft-claude.ts` (Rezept oben; Basis immer mit `OLY_KI_DRAFT_LORE=alt OLY_KI_DRAFT_TABELLE=alt` schreiben, dann `OLY_KI_DRAFT_TABELLE=alt|neu` vergleichen).

## Claude nur noch als Lehrer (Chris, 20.12.)

- **Regel:** Claude nimmt nicht mehr am Live-Draft teil. Der Code-Draft (Stempel `kiDraftLore`/`kiDraftTabelle`) pickt allein. Claude dient nur als Lehrer: die Lehrer-Skripte (`scripts/lernmass-draft-claude.ts`, `lernmass-markt-claude.ts` u. a.) bleiben unverändert nutzbar.
- **Umsetzung:** Compose-Standard `OLY_KI_DRAFT_CLAUDE` von `an` auf `alt` (`deploy/hetzner/docker-compose.yml`). Die Vorgabe im Code (`lib/resolve/ki-draft-claude.ts`) war schon `alt`. Wiedereinschalten: `OLY_KI_DRAFT_CLAUDE=an` in `deploy/hetzner/.env`. Neue Spiele stempeln sofort; laufende Spielstände wechseln erst beim nächsten Saisonwechsel (Stempel-Regel).
- **Wertung unverändert:** nur die Auswahl der KI-Picks ändert sich, nicht Formel oder Fingerabdruck.

## Kern-Typ je Team und Signature-Spieler (Stempel `teamKern`, Chris 23.12.)

- **Chris wörtlich (23.12.):** „mir geht es darum, ich will ja die Identität der Teams im Endeffekt dann sehen … gerade so die Signature-Players, die sollten einen richtig guten Fit haben. … Dann könnte man vielleicht sogar noch ein bisschen das verstärken und auch sagen, die Spieler, die am allerbesten oder die Positionen, die am allerbesten passen, den gibt man auch als Positives eine 10 … dass man bei den Pirates eben auch die Subklasse Pirate hervorhebt, bei den Vikings die Wikinger und bei … Vicious and Delicious die Amazonen.“
- **Ursache:** Der Draft rechnet mit Themen-Tags und Geschichte, nicht mit der Fit-Matrix. Bei harten Klubs stand jede Nebenart wie der Kern am Anschlag (P-C: Wayfarer = Pirate = 6).
- **Kern je Team** (`lib/foundation/team-kern.ts`, 1 bis 2 Merkmale): Unterklasse, bei Rassen-Identität die Rasse, W-L die Eigenschaft Mercenary; P-C zählt zusätzlich das Bild (Pirat, Schiff, Dreispitz, Entermesser), Swashbuckler ist Nebenart, Wayfarer nur Füller.
- **Draft** (`lib/ai/organic-squad/team-kern-draft.ts`, Staffel in `utility.ts`): Kern-Zusatz bis Passung 8 (sonst 6), voll auf den drei teuersten Plätzen, halb auf Platz 4 bis 8, danach keiner. Die drei teuersten Verpflichtungen bekommen zusätzlich Zuschlag (Kern) bzw. Abschlag (nicht passend, falsche Rasse doppelt). Weich, kein Verbot. Der Chefscout sucht den Kern mit. C-K hat neben Royalty/Lord auch Prime Evil und Vampire, weil R-C denselben Adel zieht.
- **Zweiter Kern** (halber Zusatz, kein Abschlag, kein Superfit), Chris 23.12. wörtlich: „Z-H auf jeden fall lizard A-A isolated passt gut human ggf. auch“, „W-L yes!“, „Well done passt“. Z-H: Lizard Kern, Trickster zweit. A-A: Isolated/Hunter Kern, Human zweit.
- **Fit-Anzeige:** Kern-Rasse und Kern-Unterklasse zählen 10 („Superfit“). **Gehalt, Vertragsbereitschaft, Moral und Preise rechnen weiter mit der Matrix (höchstens 5).**
- **Stempel** `seasonState.teamKern` (`lib/resolve/team-kern.ts`), nur neue Spiele; Rückweg `OLY_TEAM_KERN=alt` bzw. `alt-sofort`.
