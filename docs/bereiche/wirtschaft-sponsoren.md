# Steckbrief: Wirtschaft und Sponsoren

## Ziel
Eine Wirtschaft, in der Kosten-Nutzen-Entscheidungen zählen: Gehälter, Verträge, Transfers, Vorstand, Sponsoren, Arena-Einnahmen, Gebäude. Mit Sparen bleibt man auch in tieferen Ligen im Plus.

## Bibel-Leitplanken
- „Spieler und Stars“: Wohl der Spieler (Gehalt im Vergleich zu Mitspielern und Liga; böse Teams zahlen im Verhältnis mehr); Alter gibt es seit 18.12.
- „Manager, Eingriffe, KI“: kein Gummiband; Sponsoren sichern die unteren Plätze.
- „Dreck-System“: Liga-Strafen (Geld, Sperren) sind etwas anderes als Vorstands-Strafen.

## Chris-Entscheidungen
- 24.11.: **Verkaufen ist immer erlaubt**, keine Kadergrößen-Bremse („für immer“). Vertragsende ist ablösefrei (Ausnahme erster Draft-Vertrag) und der Käufer übernimmt den Vertrag ab dem Wechsel (Wirtschaftssystem der Welt, Chris 20.12., noch nicht gebaut; `docs/regeln/wirtschaftssystem-welt.md`; ersetzt VK-Regel 07.12. und „Restgehalt zahlt der Verkäufer“).
- **Kein harter Gehaltsdeckel.** Der Vorstand verhängt keine Geldstrafen, nur weniger Budget (Stufen nach Vertrauen); Transfer-Bilanz wirkt klein aufs Vertrauen (höchstens ±0,30 je Saison), nie Geldstrafe oder Sperre (07.12.).
- 07.12.: Gebäude haben Bauzeit (Stufe 1 bis 5 = 1/2/3/5/7 Spieltage); Arena-Ausbauten ohne Bauzeit.
- Kisten nur für Ruhm oder als Belohnung, nie für Geld. Vertragswert W, Laufzeit 1 bis 5, kein vorzeitiges Verlängern, keine Rollen-Etiketten.
- Gehaltsanzeige groß je Saison, klein je Spieltag; Einheit C; Kaderstärke über die besten 6.
- 09.12.: Sabbatical: Spieler kann Verlängerung ablehnen (selten, Etikett, bei Vertragsende gilt der Marktwert). Liga-Strafen kommen mit dem Dreck-System.
- 12.12.: Sponsor-Sterne und Liga-Faktor nur für neue Spiele (PR #2111).

## Stand
Stempel mit Rückweg: `sponsorRegel`, `marketingRegel`, `arenaRegel`/`medaillenRegel`, `feierRegel`, `transferBilanzRegel`, `bauzeitRegel`. PR #2111 (Sponsoren-Sterne): GuV −0,3 C bei Faktor 1,0, −13 C bei 0,8; Overlap „Ziel Platz 2“ bei 2560 wird vom Aufnahmen-Agenten behoben (Stand 12.12.). Liga-Strafen, Doping-Kosten: nicht gebaut. Gummiband-Check in 2. und 3. Liga: **offen**.

## Offene Aufgaben
1. PR #2111 abschließen und mergen.
2. Aushängeschild-Ziel ab Saison 2 war zu schwer (Branch `claude/sponsoren-sterne-bau-07-12`): prüfen.
3. Vorstandsgespräch nach Mockup umbauen, zwei Fehler aus dem WIP-Branch `claude/vorstand-ziel-tausch-konzept-07-12` beheben.
4. Liga-Strafen als eigener Mechanismus (mit `dreck-schiri-strafen-doping.md`).
5. Ob die Bänder 10/20/40/20/10 mit Abbau in % vom MW nachjustiert werden: Entscheidung Chris, **offen**.

## Wichtige Dateien und Regeln
- `docs/regeln/wirtschaft.md`, `docs/regeln/regel-stempel-vorlage.md`
- `lib/finance/CLAUDE.md`, `lib/contracts/CLAUDE.md`, `lib/sponsors/CLAUDE.md`
- Neue Regel: `node scripts/neue-regel.mjs <name> --env OLY_…`

## Was ein Agent hier NIE tun darf
- Einen harten Gehaltsdeckel (`OLY_SALARY_CEILING_V2` bleibt aus), Geldstrafen durch den Vorstand oder eine Kadergrößen-Bremse auf Verkäufe einführen.
- Kisten für Geld vergeben; Scouting-Nebel mit „~Zahl“ um den wahren Wert zeigen.
- Eine Regel als Prozessvariable statt als Stempel im Spielstand abfragen.
- Spielstände von Hand zurückspielen (nur `pull-repaired-save.sh`).
