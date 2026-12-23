# KI-Notkader (22.12., Stempel `kiNotkader`)

**Regel (PM-Entscheidung 22.12., Chris' Delegation):** Hat ein KI-Team vor einem Spieltag weniger als den Pflichtkader (11) Spieler, füllt es **sofort**, auch außerhalb des Fensters, auf 11 auf. Nur Vereinslose (nie Auslandsspieler), günstigstes Gehalt zuerst, nie ins Minus. Im Notstand muss die Kasse nicht das ganze Jahresgehalt tragen, nur die **ersten 5 Spieltagsraten** (Gehalt ÷ 20 × 5) plus Ablöse. Die Grenze von 4 Käufen je Lauf des Fenster-Auffüllens gilt nicht.

**Anlass:** Messlauf 7, Saison 4: N-N (Gehalt 193 % der festen Einnahmen, Kasse 0,3 C) stand nach dem Saisonwechsel bei 4 Spielern. Im Startfenster reichte die Kasse nicht, danach lief das Auffüllen erst wieder im Mittelfenster; das Team spielte ohne Aufstellung.

**Wo:** `lib/ai/ai-notkader-service.ts` (`fuelleKiNotkader`), aufgerufen nach jedem Spieltagswechsel in `executeMatchdayAdvance` (`lib/season/matchday-progress-service.ts`). Kauf über den normalen Kaufweg (Quelle `ai_mindestkader_ersatz`); unter dem Pflichtkader ist der Vorstandsrahmen ohnehin offen. Nur Teams mit `controlMode === "ai"`.

**Stempel:** `seasonState.kiNotkader` (`lib/resolve/ki-notkader.ts`), nur neue Spiele, Rückweg `OLY_KI_NOTKADER=alt`, Notbremse `alt-sofort`. Abfrage nur `kiNotkaderAktivFuer(gameState)`.

Nicht Teil der Regel: Warum ein Team in die Lage kommt (Draft-Gehälter weit über den Einnahmen, Verträge laufen ohne Ersatz aus). Das ist die eigentliche Korrektur; der Notkader ist nur das Netz.
