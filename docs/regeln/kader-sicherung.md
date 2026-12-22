# Kader-Sicherung: kein KI-Team unter dem Mindestkader (Chris, 22.12.; seit 10:38 sind es 12, `kader-minimum.md`)

**Wortlaut:** „Du musst dafür sorgen dass kein team unter 11 fällt, wieso ist das passiert? Krise hin oder her man hat doch andere Möglichkeiten wie Kredite usw?“
**Nachtrag 06:23:** „Die KI durfte nur verlängern, wenn danach noch Rücklage übrig ist. Das ist ja auch ein Trugschluss. Neue Spieler kaufen, ja, aber Vertragslose holen oder eigene verlängern darf davon niemals geblockt sein … genau für solche Situationen sind ja eben auch die Kredite da.“

## Ursache (Messlauf 7)

1. Die KI verlängerte nur mit Rücklage in der Kasse (`buildAiRenewalCashGate`, rund 17 bis 20 C bei 60 C Gehalt).
2. Der freiwillige Kredit ist an Kaderwert und Altschulden gebunden und war bei N-N 0; der Notkredit kommt erst bei negativer Kasse.
3. Der Notkader (`kiNotkader`) nimmt keinen Kredit.

Die Notreserve ist kein eigener Topf, sie bremst nur Käufe (N-N etwa 4,5 C).

## Regel

Stempel `seasonState.kaderSicherung` (`lib/resolve/kader-sicherung.ts`), **nur neue Spiele** (`ursprung: "neu"`), Rückweg `OLY_KADER_SICHERUNG=alt`, Notbremse `alt-sofort`.

| Baustein | Was | Stelle |
|---|---|---|
| Vertragslose | scheitern nie an Rücklage oder Budget, nur an Kasse und Kadergrenze; nicht im Startdraft (Mensch und KI) | `pruefeKaufGegenVorstandFreigabe`, Markt-Anzeige, KI-Kassenpuffer im Kaufweg |
| Verlängern | das Vorstands-Gehaltsbudget sperrt nicht (Mensch und KI), die Haltbarkeits-Sperre aus `kaufHaltbar` entfällt | `pruefeVerlaengerungGegenVorstandFreigabe`, `bestimmeNichtHaltbareVerlaengerungen` |
| KI wählt am Vertragsende | wollte sie ihn und fehlte nur die Kasse: behalten, solange die **Jahresrechnung** aufgeht (Gehalt dieses Jahres höchstens feste Einnahmen + Kasse + normaler Kreditrahmen, keine Prozentgrenze); unter 12: günstige (bis zum Median-Gehalt der Liga) immer dazu | `lib/contracts/kader-sicherung-verlaengerung.ts` |
| Auffüllen | vor dem Kauffenster-Ende und vor jedem Spieltag auf 12 mit den billigsten Vertragslosen; erst die ganze Kasse, für den Rest ein Kredit (normales Angebot, sonst Notkredit der Bank, mit Zinsen) | `lib/ai/ai-notkader-service.ts` |

**Jahresrechnung** (`jahresRahmenFuer`): Chris will keine Prozentgrenze („100 bis 110 % ohne Probleme … Ich will das dann nicht künstlich limitieren“; „Das Budget gilt immer fürs aktuelle Jahr“). Der Kreditrahmen zählt nur, wenn das Team ihn ohne Notkredit bekäme. Unter 11 wird immer aufgefüllt, notfalls über den Notkredit.

Käufe mit Ablöse bleiben wie bisher begrenzt. Für menschliche Teams wird nichts automatisch gekauft.

## Offen

- **Ausland** (`lib/schatten/schatten-kern.ts`) rechnet mit eigenen Regeln (Kader mindestens 12, eigene Gehaltsgrenze, keine Kredite) und ist von dieser Regel nicht berührt.
- **Vorausschauende Saisonplanung** (Kasse während der Saison beobachten, früh reagieren) ist nicht gebaut.
