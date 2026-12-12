# Steckbrief: Zwischen den Spieltagen

## Ziel
Drei bis fünf Minuten sinnvoll zu tun, mehr als heute, aber ohne Zwang: Inbox-Ereignisse mit Entscheidung und Gedächtnis, Spielerakte, Liga-News, Zeitung, Gebäude, Saisonende mit Transfers als Höhepunkt.

## Bibel-Leitplanken
- „Zwischen den Spieltagen“ komplett; „Spieler und Stars“ (Spielerakte, Legenden, Bühne); „Teams, Welt, Rivalität“ (Derbys).
- „Manager, Eingriffe, KI“: Kein Mikromanagement.

## Chris-Entscheidungen
- 09.12.: Ja zu Inbox-Ereignissen mit Entscheidung, Trainingsereignissen, Liga-News (Gerüchte, Skandale, aufgeflogene Dopingfälle), kleinen Fan-Infos. **Nein** zu Pressekonferenzen und Spielergesprächen.
- 09.12.: Ereignisse lassen sich an den GM delegieren (nach dessen Charakter).
- 09.12.: Spielerakte je Spieler mit Verlauf der **größeren** Ereignisse (verweigerter Wunsch, Gehaltsforderung, Titel), keine Kleinigkeiten wie „+1 Moral“. Spieler erinnern sich. Private Ereignisse: Urlaub, „Chef, kann ich an Spieltag X fehlen?“. Legenden melden sich später in der Inbox.
- 09.12.: Derbys ja (mehr Gewicht); Saisonende-Feier ja; **kein** All-Star-Spiel, kein Pokal, kein Deadline Day vorerst. Gebäude: wenige, mit Ausbaustufen.
- 09.12.: Zeitung à la Blood Bowl nur, wenn sie sitzt: passend zu echtem Ereignis und Disziplin, keine Wiederholung, schwarzer Humor, „der darf nicht kacke sein“. Texte sauber auf Deutsch.
- 09.12.: Saisonlänge etwa 3 Stunden, knapp 10 Minuten je Spieltag; Saisonende mit Transfers und Statistik ist Chris' Highlight.
- 09.12.: Sabbatical: selten, klares Etikett („Sabbatical bis Saison X“) und Inbox-Nachricht, nie die halbe Liga auf einmal.

## Stand
Heute kann man durchklicken, nichts in der Inbox triggert. Ereignisse nach den Spieltagen fehlen. Saisonende-Feier hat einen Stempel (`feierRegel`), Gebäude Bauzeit (`bauzeitRegel`). Spielerakte, Legenden, Zeitung: **nicht gebaut**.

## Offene Aufgaben
1. Konzept (Fable): Ereignis-Katalog mit Entscheidung und Gedächtnis, Spielerakte, Liga-News-Aufbau.
2. Zeitungs-Texte erst nach Stilprobe und Sprachprüfung (siehe `kommentar-stimmen.md`).
3. Offene kleine Punkte: Spieler-Forderungen sichtbar markieren (Annehmen/Ablehnen), Lager-Vorschau mit Item-Icons, Spieltagswertung „Beide Ligen“ zeigt das Ergebnis (z. B. 3:0) immer.
4. Wie ein Sabbatical gekennzeichnet wird: **offen**.

## Wichtige Dateien und Regeln
- `docs/design/spiel-bibel.md`, `docs/design/zwischen-den-spieltagen-22-11.md`
- `docs/regeln/wirtschaft.md` (Gebäude, Feier), `docs/regeln/ui-stil.md`
- `app/foundation/CLAUDE.md`

## Was ein Agent hier NIE tun darf
- Pressekonferenzen oder Spielergespräche bauen.
- Zeitungs- oder Newsspäße ohne passendes echtes Ereignis oder mit Wiederholung einbauen.
- Ereignisse einführen, die einen abwesenden Menschen blockieren (ein Spieltag wartet nie).
- Kisten für Geld vergeben (nur Ruhm oder Belohnung).
- Hart „Chris“ oder `teams[0]` annehmen; Zustände sind je Team getrennt.
