/**
 * TUTORIAL T6: SEITEN-TOUREN FUER MARKETING, SAISONENDE UND FREMDE TEAMPROFILE (Chris, 20.12.), dazu zwei Ergaenzungen an bestehenden Touren:
 * die Bilanz-Spalte 3P-2P-U-N und die Welt-Auswahl im Saisonstand sowie die PP in „Nach dem Spieltag“.
 *
 * Eigene Datei wie `touren-team.ts`, `touren-markt.ts` und `touren-liga.ts`: `touren.ts` haengt die Listen nur hinten an `EIGENE_SCHRITTE` und
 * `SEITEN_TOUREN` an und nimmt die Zusatz-Schritte in die Touren „Saisonstand“ und „Nach dem Spieltag“ auf. Form: Was ist das, Was tust du, Was
 * bewirkt es. Du-Form, einfache Woerter, keine harten Zahlen, die sich per Regel aendern koennen. Namen wie im Glossar
 * (`docs/regeln/glossar-namen.md`).
 *
 * Reihenfolge in `SEITEN_TOUREN` zaehlt: „Saisonende“ steht nach „Saisonstand“, beide laufen in der Ansicht `seasonV2`. Der engere Anker
 * (`season-finale`, nur nach dem letzten Spieltag da) gewinnt, vorher bleibt der Saisonstand die Tour der Seite.
 */
import type { SeitenTour, TourSchritt } from "@/lib/tutorial/touren";

const t = (id: string) => `[data-testid="${id}"]`;

export const REST_SCHRITTE: readonly TourSchritt[] = [
  // ---- Marketing ----
  {
    id: "marketing.aktion", art: "I", ziel: t("mk-reiter-aktion"), ansichten: ["marketing"],
    titel: "Deine Marketing-Aktion",
    was: "Alle vier Spieltage wählst du eine Aktion. Jede bringt etwas und kostet woanders. Manche gibt es nur nach einem Anlass.",
    tust: "Im Reiter „Aktion“ vergleichen und eine wählen, oder keine. Die Wahl ist danach fest.",
    wirkt: "Geld, Fans und Moral ändern sich sofort. Was Klubs zusätzlich holen, wird am Ende des Abschnitts aus dem Werbetopf der Liga ausgeglichen.",
  },
  {
    id: "marketing.fans", art: "I", ziel: t("mk-reiter-fans"), ansichten: ["marketing"],
    titel: "Deine Fans",
    was: "Wer deine Fans sind, was sie mögen und was sie meiden. Der Ton sagt, ob sie eher den Bösewicht oder den Liebling feiern, die Farbe, welche Klassenfarben sie mögen.",
    tust: "Den Reiter „Fans“ anklicken. Dort siehst du, wie sich die Fans entwickeln.",
    wirkt: "Spieler, die zu deinen Fans passen, bringen mehr Werbegeld. Die Farbe wandert beim Saisonwechsel nur langsam mit Kader und Erfolg.",
  },
  {
    id: "marketing.kader", art: "I", ziel: t("mk-reiter-marketing"), ansichten: ["marketing"],
    titel: "Wer wirbt für dich",
    was: "Im Reiter „Marketing“ steht jeder Spieler deines Kaders mit seiner Reichweite, seiner Passung zu deinen Fans und seinem Werbegeld. Ein Teil davon bleibt beim Team, der Rest geht an den Spieler.",
    tust: "Den Reiter anklicken. Eine Zeile zeigt rechts, woraus der Wert besteht.",
    wirkt: "Das Werbegeld kommt je Spieltag als Posten „Marketing“ in die Kasse. Marktwert und Sponsor bleiben unverändert.",
  },
  {
    id: "marketing.gesicht", art: "I", ziel: t("mk-gesicht-kopf"), ansichten: ["marketing"],
    titel: "Der Markenbotschafter der Saison",
    was: "Ein Spieler unter deinen besten sechs wirbt als Markenbotschafter stärker für das Team. Er bringt mehr Werbegeld und hebt die Moral.",
    tust: "Im Reiter „Markenbotschafter“ eine Zeile anklicken und rechts bestätigen. Wer nicht wählt, bekommt die Wahl der KI.",
    wirkt: "Die Wahl gilt bis zum Saisonende. Steht am Reiter „ab Saisonwechsel“, zählt sie erst ab dann.",
  },

  // ---- Saisonende: die Liste nach dem letzten Spieltag ----
  {
    id: "saisonende.auszeichnungen", art: "I", ziel: t("season-finale-awards"), ansichten: ["seasonV2"],
    titel: "Die Auszeichnungen",
    was: "Wer die Saison geprägt hat: der Meister, der beste Spieler, wer die meisten PP geholt hat, der beste Transfer und mehr.",
    tust: "Nur lesen.",
    wirkt: "Nichts wird gebucht, es ist die Bilanz der Saison.",
  },
  {
    id: "saisonende.ziele", art: "I", ziel: t("season-finale-board"), ansichten: ["seasonV2"],
    titel: "Deine Saisonziele",
    was: "Der Vorstand rechnet ab: wie viele Ziele du erfüllt und wie viele du verfehlt hast. Ein verfehltes Ziel ist eine Bilanz, kein Hindernis für den Saisonwechsel.",
    tust: "Durchlesen.",
    wirkt: "Erreichte Ziele heben das Vertrauen des Vorstands, verfehlte senken es.",
  },
  {
    id: "saisonende.liste", art: "I", ziel: t("season-finale-steps"), ansichten: ["seasonV2"],
    titel: "Das steht jetzt an",
    was: "Der Weg zur neuen Saison, von oben nach unten: die Saisonabrechnung buchen, die Verträge öffnen, über auslaufende Verträge entscheiden, dann die neue Saison starten.",
    tust: "Die Knöpfe der Reihe nach drücken. Was noch offen ist, hält den Saisonwechsel auf, der Grund steht dann darüber.",
    wirkt: "Die Abrechnung bucht Sponsorgeld abzüglich Gehälter, dazu Apron, Gebäude, Kreditraten und Vorstandsziele. „Neue Saison starten“ schreibt Entwicklung, neuen Spielplan und Formkarten.",
  },
  {
    id: "saisonende.vertraege", art: "K", ziel: t("season-finale-vertragsentscheidungen"), ansichten: ["seasonV2"],
    titel: "Verlängern oder freigeben",
    was: "Jeder Spieler, dessen Vertrag ausläuft, steht hier mit Marktwert und Gehalt. Ohne deine Entscheidung startet keine neue Saison.",
    tust: "„Verlängern“ öffnet die Gehaltsverhandlung, „Freigeben“ lässt den Spieler ziehen. Die Knöpfe gehen erst nach „Verträge öffnen“.",
    wirkt: "Wer nicht verlängert wird, verlässt dein Team. Der Kader wird kleiner, danach kaufst du im Fenster nach.",
  },

  // ---- Saisonende-Feier ----
  {
    id: "feier.reiter", art: "I", ziel: t("feier-reiter"), ansichten: ["saisonFeier"],
    titel: "Drei Ansichten",
    was: "Feier zeigt die Siegerehrung und das Mannschaftsfoto. Rückblick zeigt die Abschlusstabellen und Auszeichnungen. Erinnerungsfotos ist das Album aller Saisons.",
    tust: "Einen Reiter anklicken.",
    wirkt: "Nichts wird gebucht, das Saisonende wird nur gefeiert.",
  },
  {
    id: "feier.szene", art: "I", ziel: t("feier-szene"), ansichten: ["saisonFeier"],
    titel: "Das Foto der Saison",
    was: "Die Siegerehrung beider Ligen und das Mannschaftsfoto deines Teams, gezeichnet mit deinen echten Spielern.",
    tust: "Unten ein Foto wählen. „Feier abspielen“ lässt die Szene laufen, mit der Maus über einer Figur steht ihr Name.",
    wirkt: "Die Fotos landen im Album und bleiben für alle kommenden Saisons erhalten.",
  },
  {
    id: "feier.rueckblick", art: "K", ziel: t("feier-zum-rueckblick"), ansichten: ["saisonFeier"],
    titel: "Weiter zum Rückblick",
    was: "Der Rückblick zeigt beide Abschlusstabellen, die Auszeichnungen, Auf- und Absteiger und den Medaillenspiegel.",
    tust: "Auf den Knopf klicken.",
    wirkt: "Nichts wird gebucht.",
  },
  {
    id: "rueckblick.auf-ab", art: "I", ziel: t("rueckblick-auf-ab"), ansichten: ["saisonFeier"],
    titel: "Auf- und Absteiger",
    was: "Wer aus Liga 2 in Liga 1 aufsteigt und wer aus Liga 1 absteigt. Die Plätze am Ende der Abschlusstabelle entscheiden.",
    tust: "Nur lesen. Dein eigenes Team steht rechts unter „Dein Team“.",
    wirkt: "Die neue Liga gilt ab der nächsten Saison.",
  },
  {
    id: "rueckblick.medaillen", art: "I", ziel: t("rueckblick-medaillen"), ansichten: ["saisonFeier"],
    titel: "Medaillenspiegel",
    was: "Die Disziplin-Medaillen der Saison: Platz 1, 2 und 3 je Disziplin. Oben stehen die Teams mit den meisten.",
    tust: "Liga 1 oder Liga 2 wählen. Ein Klick auf den Kopf sortiert.",
    wirkt: "Zeigt, welches Team in welchen Disziplinen geglänzt hat.",
  },

  // ---- Erinnerungsfotos ----
  {
    id: "album.wand", art: "I", ziel: t("album-wand"), ansichten: ["erinnerungsfotos"],
    titel: "Das Album",
    was: "Je Saison die Siegerehrung beider Ligen und die Mannschaftsfotos der menschlichen Teams.",
    tust: "Ein Foto anklicken zeigt rechts, was gespeichert ist. Ein Doppelklick vergrößert es.",
    wirkt: "Gespeichert sind nur Figuren und Plätze, kein Bild. Alte Fotos wachsen mit, wenn ein Spieler später eine Figur bekommt.",
  },
  {
    id: "album.gross", art: "K", ziel: t("album-gross"), ansichten: ["erinnerungsfotos"],
    titel: "Groß ansehen",
    was: "Das gewählte Foto in voller Größe, mit der Reihenfolge der Figuren darunter.",
    tust: "Auf den Knopf klicken. Mit Esc kommst du zurück.",
    wirkt: "Nichts wird gebucht.",
  },

  // ---- Teamprofil eines anderen Teams ----
  {
    id: "teamprofil.kopf", art: "I", ziel: t("team-ueberblick-kopf"), ansichten: ["teamProfile"],
    titel: "Ein Team von außen",
    was: "Platz, Punkte, Bilanz und Kaderwert des Teams. Du liest nur, was öffentlich ist: das ist der Lesemodus.",
    tust: "Mit der Maus über eine Kachel stehen Erklärung und Rechenweg im Hover.",
    wirkt: "Marktwerte sind für alle Teams exakt. Kasse und Gehälter fremder Teams siehst du nur als Bereich, der Rest liegt im Scouting-Nebel.",
  },
  {
    id: "teamprofil.reiter", art: "I", ziel: t("team-ueberblick-reiter"), ansichten: ["teamProfile"],
    titel: "Drei Reiter",
    was: "Überblick mit Verlauf und Tabelle, Kader und Disziplinen mit Verträgen und Gehaltslast, Finanzen und Transfers mit der Chronik.",
    tust: "Einen Reiter anklicken.",
    wirkt: "Transfers sind öffentlich. Fremde Kassen bleiben auch dort im Nebel.",
  },
  {
    id: "teamprofil.kader", art: "I", ziel: t("team-ueberblick-kader"), ansichten: ["teamProfile"],
    titel: "Der Kader",
    was: "Die Spieler des Teams mit den Werten, die du sehen darfst. Was du nicht gescoutet hast, bleibt verdeckt.",
    tust: "Eine Karte anklicken öffnet das Spielerprofil. Mit Bilder und Tabelle schaltest du um; in der Tabelle sortiert ein Klick auf die Spalte.",
    wirkt: "Mit Scouting wird mehr sichtbar, Marktwert und PP sind immer offen.",
  },
  {
    id: "teamprofil.staerken", art: "I", ziel: t("team-ueberblick-staerken"), ansichten: ["teamProfile"],
    titel: "Stärken nach Disziplin",
    was: "Je Disziplin der Rang des Kaders in der Liga und der beste Spieler. Rang 1 ist der beste.",
    tust: "Mit der Maus über eine Disziplin steht der Name des besten Spielers im Hover.",
    wirkt: "So siehst du, wo ein Gegner stark ist, bevor du aufstellst.",
  },

  // ---- Zusaetze an bestehenden Touren ----
  {
    id: "saison.bilanz", art: "I", ziel: t("ssm-bilanz-kopf"), ansichten: ["seasonV2"],
    titel: "Die Bilanz 3P-2P-U-N",
    was: "Je Team vier Zahlen: Siege mit 3 Punkten (Disziplinen mit 5 oder 6 Plätzen), Siege mit 2 Punkten, Unentschieden und Niederlagen.",
    tust: "Auf den Kopf klicken sortiert nach den meisten 3P-Siegen. Die Punkte stehen direkt davor.",
    wirkt: "Zeigt, ob ein Team seine Punkte mit großen Disziplinen oder in der Breite holt.",
  },
  {
    id: "saison.welt", art: "I", ziel: t("welt-wahl"), ansichten: ["seasonV2"],
    titel: "Andere Ligen ansehen",
    was: "Neben unserer Olympiade spielen Klubs auf anderen Kontinenten mit, in zwei Ligen je Kontinent. Sie laufen nur als Zahlen mit und stehen nie in deiner Tabelle.",
    tust: "Olympiade, einen Kontinent und dort Liga 1 oder 2 wählen. Die Wahl gilt auch in Spielplan und Bestenliste.",
    wirkt: "Die PP stehen auf derselben Skala wie bei uns, du kannst die Besten direkt vergleichen.",
  },
  {
    id: "nds.pp", art: "I", ziel: t("nds-pp"), ansichten: ["nachDemSpieltag"],
    titel: "PP und Rang",
    was: "PP sind die Leistungspunkte eines Spielers an diesem Spieltag. Sie hängen an seiner Leistung, nicht am Sieg. Daneben stehen sein Rang am Tag und in der Saison.",
    tust: "Mit der Maus über die Zahl stehen im Hover Rang und Spielerzahl. „Kein Einsatz“ heißt: keine PP.",
    wirkt: "PP sind nicht die Tabellenpunkte des Teams. Sie zeigen, wer trägt: für Aufstellung, Training und Verkauf.",
  },
];

export const REST_TOUREN: readonly SeitenTour[] = [
  { id: "marketing", titel: "Marketing", ansichten: ["marketing"], anker: t("marketing-modern"), schritte: ["marketing.aktion", "marketing.fans", "marketing.kader", "marketing.gesicht"] },
  {
    id: "saisonende", titel: "Saisonende", ansichten: ["seasonV2"], anker: t("season-finale"),
    schritte: ["saisonende.auszeichnungen", "saisonende.ziele", "saisonende.liste", "saisonende.vertraege"],
  },
  {
    id: "saisonende-feier", titel: "Saisonende: Feier und Rückblick", ansichten: ["saisonFeier"], anker: t("saisonende-feier"),
    schritte: ["feier.reiter", "feier.szene", "feier.rueckblick", "rueckblick.auf-ab", "rueckblick.medaillen"],
  },
  { id: "erinnerungsfotos", titel: "Erinnerungsfotos", ansichten: ["erinnerungsfotos"], anker: t("saisonende-feier"), schritte: ["album.wand", "album.gross"] },
  {
    id: "teamprofil", titel: "Teamprofil", ansichten: ["teamProfile"], anker: t("team-ueberblick"),
    schritte: ["teamprofil.kopf", "teamprofil.reiter", "teamprofil.kader", "teamprofil.staerken"],
  },
];

/**
 * Reihenfolge der bestehenden Touren „Saisonstand“ und „Nach dem Spieltag“ mit den neuen Schritten (alle alten bleiben, nur eingereiht):
 * die Bilanz-Spalte gleich nach der Tabelle, die Welt-Auswahl (Kopf der Seite) am Schluss; die PP hinter den Form-Meldungen.
 */
export const SAISONSTAND_REIHE: readonly string[] = ["ergebnis.tabelle", "saison.bilanz", "saison.gegner", "saison.steht", "saison.welt"];
export const NDS_REIHE: readonly string[] = ["ergebnis.tageswertung", "nds.form", "nds.pp"];
