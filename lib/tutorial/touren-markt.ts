/**
 * TUTORIAL T4: SEITEN-TOUREN DER MARKT-GRUPPE (Chris, 20.12.): Scouting (Uebersicht, Auftraege, Scouting Report) und Merkliste.
 *
 * Eigene Datei wie `touren-team.ts` (T3): `touren.ts` haengt nur die beiden Listen hinten an. Der Transfermarkt hat seine Tour schon
 * (`markt`, Texte seit T0 auf Transferfenster und Handgeld nachgezogen) und bleibt hier unberuehrt.
 *
 * Scouting und Merkliste sind Reiter DERSELBEN Ansicht (`scoutingCenterV2`). Darum hat jeder Reiter seine eigene Tour mit eigenem Anker,
 * der nur auf diesem Reiter steht (`findeSeitenTour` nimmt die Tour, deren Anker auf der Seite steht).
 *
 * Form wie ueberall: Was ist das, Was tust du, Was bewirkt es. Du-Form, einfache Woerter, keine harten Zahlen, die sich per Regel aendern
 * koennen (Zahlen stehen in den Seiten selbst). Namen wie im Glossar (`docs/regeln/glossar-namen.md`): „Scouting-Büro“ mit „Büro-Stufe“,
 * „Wesenszug“. Scouting hat keinen eigenen Delegations-Bereich, darum tragen die Schritte kein `bereich`.
 */
import type { SeitenTour, TourSchritt } from "@/lib/tutorial/touren";

const t = (id: string) => `[data-testid="${id}"]`;
const ANSICHT = ["scoutingCenterV2"] as const;

export const MARKT_SCHRITTE: readonly TourSchritt[] = [
  // ---- Scouting: Uebersicht ----
  {
    id: "scouting.kopf", art: "I", ziel: t("scouting-kopf"), ansichten: ANSICHT,
    titel: "Dein Scouting auf einen Blick",
    was: "Slots sind die Plätze, die dein Büro gleichzeitig bearbeitet. Kaufbereit sind Spieler, die du ganz kennst. Der Fokus ist Platz 1 der Liste. Nebel zeigt, ob Verdecktes verdeckt bleibt.",
    tust: "Nur lesen. Mehr Slots gibt es mit einer höheren Büro-Stufe.",
    wirkt: "Was du nicht gescoutet hast, siehst du nur grob. Der Marktwert ist immer genau.",
  },
  {
    id: "scouting.buero", art: "I", ziel: t("scouting-office"), ansichten: ANSICHT,
    titel: "Das Scouting-Büro",
    was: "Stufe, Slots und Tempo deines Büros. Das Tempo sagt, wie viel Wissen jeden Spieltag dazukommt.",
    tust: "Ist noch keins gebaut, kannst du es hier bauen.",
    wirkt: "Ein höheres Büro scoutet mehr Spieler gleichzeitig und schneller.",
  },
  {
    id: "scouting.liste", art: "K", ziel: t("scouting-wunschliste"), ansichten: ANSICHT,
    titel: "Gemerkte Spieler zum Scouten",
    was: "Die Reihenfolge ist die Priorität. Intel und Stufe zeigen, wie viel du über jeden schon weißt. Merken kannst du Spieler im Transfermarkt.",
    tust: "Eine Zeile anklicken zeigt rechts das Kurzprofil. Mit den Pfeilen ordnest du um.",
    wirkt: "Wer oben steht, wird zuerst gescoutet. Platz 1 geht am schnellsten.",
  },
  {
    id: "scouting.profil", art: "I", ziel: t("scouting-kurzprofil"), ansichten: ANSICHT,
    titel: "Das Kurzprofil",
    was: "Fähigkeiten, CA (Können heute), PO (Potenzial), Marktwert und Wesenszüge des gewählten Spielers, dazu das Urteil deines Scouts.",
    tust: "„Scouting Report“ öffnet alle Einzelheiten, „Entfernen“ nimmt ihn aus der Liste.",
    wirkt: "Nichts wird gebucht. Gekauft wird erst im Transfermarkt.",
  },

  // ---- Scouting: Auftraege ----
  {
    id: "auftraege.kopf", art: "I", ziel: t("sau-kopf"), ansichten: ANSICHT,
    titel: "Aufträge und Kosten",
    was: "Ein Auftrag sucht für dich nach Spielern, zum Beispiel ab einem Wert in einer Achse. Oben stehen deine Aufträge, die neuen Funde und die Gebühr von heute.",
    tust: "Nur lesen. Der erste Auftrag ist gratis, jeder weitere kostet je Spieltag etwas.",
    wirkt: "Eine höhere Büro-Stufe bringt mehr Spielraum und macht weitere Aufträge günstiger.",
  },
  {
    id: "auftraege.karten", art: "K", ziel: t("sau-links"), ansichten: ANSICHT,
    titel: "Wer legt Aufträge an?",
    was: "Dein Chefscout und die KI legen Aufträge an. „Von Hand“ sind deine eigenen. Du kannst jederzeit selbst einen anlegen oder einen der KI übernehmen und ändern.",
    tust: "„Schnell starten“ oder „+ Neuer Auftrag“. Mit Pause hältst du einen an.",
    wirkt: "Jeden Spieltag deckt dein Scout neue Spieler auf. Sie erscheinen auch im Transfermarkt mit einer Marke.",
  },
  {
    id: "auftraege.funde", art: "I", ziel: t("sau-mitte"), ansichten: ANSICHT,
    titel: "Die Funde",
    was: "Spieler, die zu deinem Auftrag passen. „Knapp daneben“ sind Spieler, die nur wenig unter deinem Ziel liegen.",
    tust: "Eine Zeile anklicken zeigt rechts den Kurzbericht. Eine Spalte anklicken sortiert.",
    wirkt: "Mit mehr Wissen kann ein knapper Spieler noch auftauchen oder herausfallen.",
  },
  {
    id: "auftraege.bericht", art: "K", ziel: t("sau-rechts"), ansichten: ANSICHT,
    titel: "Kurzbericht und Wirkung",
    was: "Rechts steht, was der Scout über den Fund weiß, und was er deinem Kader in jeder Disziplin bringen würde.",
    tust: "„Auf die Wunschliste“ merkt ihn zum Scouten vor. „Passt nicht“ nimmt ihn aus den Funden.",
    wirkt: "Auf der Wunschliste wird er weiter gescoutet, bis du ihn ganz kennst.",
  },

  // ---- Scouting Report ----
  {
    id: "report.liste", art: "I", ziel: t("scouting-report-liste"), ansichten: ANSICHT,
    titel: "Deine Wunschliste",
    was: "Links die Spieler, die du scoutest, mit Stand des Wissens in Prozent und einem Ring für das Urteil des Scouts.",
    tust: "Einen Spieler anklicken, dann steht sein Bericht in der Mitte.",
    wirkt: "Nichts wird gebucht, du schaust nur.",
  },
  {
    id: "report.bericht", art: "I", ziel: t("scouting-report-panel"), ansichten: ANSICHT,
    titel: "Der Bericht",
    was: "Alles, was du über ihn weißt: Fähigkeiten, Disziplinen, Wesenszüge und Urteil. Was du noch nicht weißt, bleibt verdeckt.",
    tust: "Prüfen, ob er zu deinem Team passt.",
    wirkt: "Je länger du ihn scoutest, desto genauer werden die Werte. Der Marktwert ist immer genau.",
  },
  {
    id: "report.kader", art: "I", ziel: t("scouting-report-top6-impact"), ansichten: ANSICHT,
    titel: "Was er deinem Kader bringt",
    was: "Dein Kader zählt in jeder Disziplin nur die besten 6. Je Achse (POW, SPE, MEN, SOC) siehst du deinen Schnitt der besten 6 vorher und mit dem Spieler, darunter die Wirkung je Disziplin.",
    tust: "Auf die Achsen und Disziplinen mit dem größten Plus schauen.",
    wirkt: "Gehört er nicht zu den besten 6, ändert er nichts, auch wenn er gut ist. Weißt du noch wenig über ihn, ist die Zahl nur eine Schätzung.",
  },

  // ---- Merkliste ----
  {
    id: "merkliste.zweck", art: "I", ziel: t("merkliste-kopf"), ansichten: ANSICHT,
    titel: "Deine Merkliste",
    was: "Hier stehen Teams und Spieler, die du mit dem Stern gemerkt hast. Sie gehört dir allein, auch wenn mehrere zusammen spielen. Die Scout-Liste im Reiter Übersicht ist eine andere Liste.",
    tust: "Den Stern neben einem Namen anklicken legt einen Eintrag an oder nimmt ihn weg.",
    wirkt: "Nichts wird gebucht. Du findest alles an einem Ort wieder.",
  },
  {
    id: "merkliste.teams", art: "I", ziel: t("merkliste-teams"), ansichten: ANSICHT,
    titel: "Gemerkte Teams",
    was: "Rang und Punkte der Teams, die du im Auge behältst.",
    tust: "Eine Zeile öffnet das Team.",
    wirkt: "Gemerkte Teams stehen vor jedem Spieltag zusätzlich in der Arena.",
  },
  {
    id: "merkliste.spieler", art: "I", ziel: t("merkliste-spieler"), ansichten: ANSICHT,
    titel: "Gemerkte Spieler",
    was: "Klasse und Team der Spieler, die dich interessieren.",
    tust: "Eine Zeile öffnet das Profil. Zum Scouten nimmst du sie im Transfermarkt auf die Wunschliste.",
    wirkt: "Nichts wird gebucht, es ist nur deine Erinnerung.",
  },
];

export const MARKT_TOUREN: readonly SeitenTour[] = [
  { id: "scouting", titel: "Scouting", ansichten: ANSICHT, anker: t("scouting-wunschliste"), schritte: ["scouting.kopf", "scouting.buero", "scouting.liste", "scouting.profil"] },
  { id: "scouting-auftraege", titel: "Scouting: Aufträge", ansichten: ANSICHT, anker: t("scout-auftraege"), schritte: ["auftraege.kopf", "auftraege.karten", "auftraege.funde", "auftraege.bericht"] },
  { id: "scouting-report", titel: "Scouting Report", ansichten: ANSICHT, anker: t("scouting-report-panel"), schritte: ["report.liste", "report.bericht", "report.kader"] },
  { id: "merkliste", titel: "Merkliste", ansichten: ANSICHT, anker: t("merkliste-view"), schritte: ["merkliste.zweck", "merkliste.teams", "merkliste.spieler"] },
];
