# KI-Texte im Spiel: Mockup (18.12.)

Mockup: `public/mockups/ki-texte-18-12.html` (`#1` bis `#5`, `#6` = Betrieb; `?b=1|2|3` Beispiel; `?still=1` ohne Leiste). Kein App-Code.
Bilder: `/mnt/project-files/ki-texte-mockup/`.

**Grundsatz:** Der Code rechnet und entscheidet, Claude formuliert nur 1 bis 2 Sätze aus fertigen Fakten. Jede Zahl im Text muss in den Fakten stehen, sonst gilt der Rückfall.

| Nr. | Stelle | Heutige Seite (Rückfall) |
|---|---|---|
| 1 | Vorstandsgespräch, Antwort in eigenen Worten | `app/foundation/office/VorstandGespraech.tsx` (Gegenvorschlag/Ablehnung) |
| 2 | Inbox, Schlagzeilen und Spielerzitate je Spieltag | `app/foundation/inbox-v2/PostfachModern.tsx`, Bahn „Berichte & Momente“ |
| 3 | Saisonrückblick je Team im Rekordbuch | `lib/foundation/season-recap-service.ts` (Karten Zeugnis, Kletterer, Kräfteverschiebung) |
| 4 | Vertragsgespräch mit Charakter | `app/foundation/contract-offer/ContractOfferClient.tsx`, Persönlichkeit aus `lib/persoenlichkeit` |
| 5 | „Warum gewonnen oder verloren“ in zwei Sätzen | `lib/foundation/battle-arena/arena-spielende-gruende.ts` (Chips) |

**Betrieb (Chris 18.12.):** Sonnet über die API, Zähler und Monatsdeckel 100 $, Rückfall auf die heutigen Texte und die normale Code-KI bei Fehler, Zeitüberschreitung, leerem Guthaben oder Deckel; Inbox-Meldung beim Umschalten. Schätzung (nicht gemessen): 3 bis 9 ct je Spieltag, 3 bis 6 $ je Saison. Schlüssel nie ins Repo, nur auf dem Server (`deploy/hetzner/.env`).

**Nur für den Admin (Chris 18.12.):** Zähler, Kosten und die Inbox-Meldungen beim Umschalten sehen nur Admins. Andere Spieler bekommen entweder den Claude-Text oder den festen Text, ohne Hinweis.

**Nur für Teams von Menschen (Chris 18.12.):** KI-Teams lesen die Texte nicht, sie behalten die festen Texte. Das senkt die Kosten. Das Vorstand-Zitat bekommt zusätzlich den Ton des Team-GM (Profil in `lib/foundation/team-general-managers.ts`: Name, Archetyp, Manieren, Ambition, Harmonie); der Vorstand-Typ bestimmt, was er will, der GM, wie es klingt.

**Hinweis:** Die Beispielsätze sind Muster. Teams, Spieler und Zahlen sind echt oder aus früheren Mockups; Zahlen mit „(Beispiel)“ und die Rückfalltexte bei Vorstand-Zusage, Inbox, Rückblick und Vertrag sind Näherungen an die heutigen Texte, nicht wörtlich aus dem Code.
