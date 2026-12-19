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
