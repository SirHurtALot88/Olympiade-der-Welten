# KI-Klubs korrigieren Fehlkäufe früh (Chris, 22.12.)

„Auch wenn das Winterfenster erst kommt, darf ja auch vorher schon gehandelt werden, wenn die Teams Handlungsbedarf sehen.“

„Wenn ein Team Bedarf sieht oder denkt, boah, ich habe mich hier irgendwie verpickt […] und will den verkaufen und sagt, weißt du was, ich hole mir jetzt einen Spielervermittler und versuche den loszuwerden und versuche für das Geld jemand anderen zu kriegen, ist das ja ein legitimer Weg und man kann das vorher machen. Ich sage jetzt nicht, dass der sofort kommt.“

## Wie
- Stempel `seasonState.kiFehlkauf` (`lib/resolve/ki-fehlkauf.ts`), **nur neue Spiele**. Rückweg `OLY_KI_FEHLKAUF=alt`, Notbremse `alt-sofort`.
- Rechenstelle `lib/ai/ki-fehlkauf.ts`, läuft im Spieltagsabschluss. Gerechnet, nie gewürfelt. Menschen-Teams und Auslandsklubs bleiben unberührt.
- **Urteil erst nach 5 gewerteten Spieltagen.** Fehlkauf ist, wer
  - **draußen sitzt**: in höchstens 20 % der Spieltage eingesetzt und Gehalt mindestens 80 % des Kader-Medians, oder
  - **zu teuer** ist: Gehalt mindestens 130 % des Medians und Schnitt je Einsatz im schwächsten 30 % der Liga (ab 3 Einsätzen).
- **Ausgenommen:** die 6 wertvollsten Spieler, Entwicklungsplätze, Verletzte (auch früher in der Saison), Neuzugänge der letzten 5 Spieltage, wer schon ein Angebot hat, unverkäuflich oder nur noch ablösefrei ist.
- **Nicht hektisch:** je Klub eine Korrektur je Halbserie, höchstens zwei je Saison.
- **Abgabe:** Transferliste (Grund „Fehlkauf“) und feste Zusage an den KI-Klub mit Bedarf und Geld, zum Preis in der Vermittlerspanne. Je Käufer höchstens ein solcher Kauf je Durchgang. Ohne Abnehmer: Spielervermittler.
- **Ersatz:** Mit festem Verkauf rechnet der Klub seine Kaufziele, als wäre er gebucht (Erlös, Gehalt, Kaderplatz; `lib/market/feste-verkaeufe.ts`), und bietet zuerst für einen gelisteten Spieler den ausgeschriebenen Preis (ein KI-Verkäufer sagt dazu Ja). Gibt es keinen passenden, legt er dem besten Ziel ein normales Angebot hin; dieser Verkäufer kann ablehnen. Wer schon fest vergeben ist, wird nicht überboten. Sagt der Verkäufer ab, versucht es der Klub an einem späteren Spieltag beim nächsten Ziel (höchstens 4 Angebote).
- **Kader:** am Wechseltag mindestens 12 auch ohne Ersatz, höchstens 18 (`kader-am-wechsel.md`).
- **Der Wechsel selbst** passiert erst im Transferfenster. Keine Tausche, nur Verkauf und Kauf.
- Buch je Saison: `seasonState.kiFehlkaufBuch`.
