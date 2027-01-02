/**
 * TUTORIAL T3: SEITEN-TOUREN DER TEAM-GRUPPE (Chris, 20.12.): Team (Kader), Spieler, Spielerprofil, Ausruestung.
 *
 * Eigene Datei, damit sich parallele Tutorial-Scheiben nicht in `touren.ts` stolpern. `touren.ts` haengt die Listen hinten an
 * `EIGENE_SCHRITTE` und `SEITEN_TOUREN` an; der Waechter `tests/tutorial-touren.test.ts` prueft sie dort mit.
 *
 * Form wie ueberall: Was ist das, Was tust du, Was bewirkt es. Du-Form, einfache Woerter, keine harten Zahlen, die sich per Regel aendern
 * koennen (Zahlen stehen im Lexikon und in den Seiten selbst). Schritte mit Anker auf einem Reiter erscheinen erst, wenn der Reiter offen ist.
 * Namen wie im Glossar (`docs/regeln/glossar-namen.md`): „Wesenszug“, nicht „Trait“.
 */
import type { SeitenTour, TourSchritt } from "@/lib/tutorial/touren";

const t = (id: string) => `[data-testid="${id}"]`;

export const TEAM_SCHRITTE: readonly TourSchritt[] = [
  // ---- Team (Kader) ----
  {
    id: "team.reiter", art: "I", ziel: t("team-kacheln"), ansichten: ["teams"],
    titel: "Dein Kader in Reitern",
    was: "Kader, Plätze, Einsätze, Verträge und Kabine sind je ein Reiter mit Kurzzahl. Rechts daneben klein: Transfers, Profil und Alle Teams.",
    tust: "Reiter anklicken. Bei fremden Teams kannst du nur ansehen.",
    wirkt: "Nichts wird gebucht, du schaust nur.",
  },
  {
    id: "team.staerke", art: "I", ziel: t("kopf-kachel-staerke"), ansichten: ["teams"],
    titel: "Kaderstärke",
    was: "Dein Rang nach Kaderstärke. Sie zählt in jeder Disziplin nur die besten 6 deiner Spieler. Rang 1 ist immer der Beste.",
    tust: "Auf eine Kachel klicken öffnet die Ränge dazu.",
    wirkt: "Eine Lücke bei den besten 6 kostet Punkte, ein Star allein reicht nicht.",
  },
  {
    id: "team.kader", art: "I", ziel: t("team-kartenraster"), ansichten: ["teams"],
    titel: "Deine Spieler",
    tust: "Klick auf einen Namen für das Profil, ein Klick daneben wählt nur die Karte.",
    wirkt: "Du brauchst 10 bis 16 Spieler, dazu passen zwei junge Spieler bis 23 auf Entwicklungsplätze.",
  },
  {
    id: "team.tiefe", art: "I", ziel: t("team-depth"), ansichten: ["teams"],
    titel: "Wie tief ist dein Kader?",
    was: "Je Disziplin siehst du, wer wie gut ist. Die Farbe zeigt, wo der Wert in der Liga steht.",
    tust: "Nach dünnen Disziplinen suchen: dort fehlt dir ein guter Ersatz.",
    wirkt: "Zeigt dir, wen du kaufen oder trainieren solltest.",
  },

  // ---- Spieler ----
  {
    id: "spieler.suche", art: "I", ziel: t("spieler-suche"), ansichten: ["players"],
    titel: "Alle Spieler finden",
    tust: "Such, filtere und sortiere; ein Klick auf den Namen öffnet das Profil, ein Klick daneben wählt nur die Zeile.",
    wirkt: "So findest du auch Spieler, die noch zu keinem Team gehören.",
  },
  {
    id: "spieler.nebel", art: "I", ziel: t("spieler-nebelhinweis"), ansichten: ["players"],
    titel: "Nebel: was du weißt",
    was: "Was du nicht gescoutet hast, siehst du nur grob, den Marktwert Fremder nur als Spanne. PP, Form, Verletzung und Vertragsende sieht jeder genau.",
    tust: "Spieler scouten, wenn du es genau wissen willst.",
    wirkt: "Sortieren und Filtern nutzen nur das, was du wirklich weißt.",
  },
  {
    id: "spieler.vergleich", art: "K", ziel: t("spieler-vergleichen"), ansichten: ["players"],
    titel: "Spieler vergleichen",
    was: "Du kannst 2 bis 4 Spieler nebeneinander legen.",
    tust: "Links in der Zeile das Häkchen setzen, dann „Vergleichen“ klicken.",
    wirkt: "Nichts wird gebucht, es hilft dir nur beim Entscheiden.",
  },

  // ---- Spielerprofil ----
  {
    id: "profil.alter", art: "I", ziel: t("spielerprofil-alter"), ansichten: ["playerProfile"],
    titel: "Das Alter",
    was: "Junge Spieler wachsen, in der Mitte stehen sie im Hoch, ab etwa 30 bauen sie ab. Einzelne Spieler weichen davon ab.",
    tust: "Beim Kaufen und Verlängern aufs Alter schauen.",
    wirkt: "Das Alter bestimmt, wie sich die Werte in den nächsten Saisons entwickeln.",
  },
  {
    id: "profil.zustand", art: "I", ziel: t("spielerprofil-zustand"), ansichten: ["playerProfile"],
    titel: "Form, Moral und Zustand",
    was: "Ob der Spieler fit oder verletzt ist, dazu seine Form, seine Moral und die Belastung.",
    tust: "Mit der Maus über ein Zeichen fahren zeigt die Erklärung.",
    wirkt: "Verletzte sind nicht einsetzbar. Form und Moral gehen in die Leistung ein.",
  },
  {
    id: "profil.reiter", art: "I", ziel: t("spielerprofil-reiter"), ansichten: ["playerProfile"],
    titel: "Die Reiter des Profils",
    was: "Überblick, Leistung, Entwicklung, Vertrag, Disziplinen, Vergleich, Charakter, Awards und Karriere. Im Charakter stehen seine Wesenszüge und wer mit wem gut oder schlecht kann.",
    tust: "Reiter anklicken. Was du nicht gescoutet hast, bleibt verschleiert.",
    wirkt: "Nichts wird gebucht, nur der Reiter Vertrag hat Knöpfe.",
  },
  {
    id: "profil.vertrag", art: "I", ziel: t("spielerprofil-gehalt-saison"), ansichten: ["playerProfile"],
    titel: "Vertrag und Gehalt",
    was: "Gehalt groß je Saison, klein je Spieltag, dazu die Laufzeit und was der Spieler fordert.",
    tust: "„Verlängern“ verhandelt neu, „Verkaufen“ prüft den Verkauf.",
    wirkt: "Verträge enden ablösefrei. Verkauft wird in den Transferfenstern, dazwischen merkst du nur vor.",
  },

  {
    id: "profil.angebot", art: "K", ziel: t("spielerprofil-verhandlung-start"), ansichten: ["playerProfile"],
    titel: "Angebot machen",
    tust: "Gehört der Spieler einem anderen Team, klick im Reiter „Vertrag“ auf „Verhandeln“ und mach ein Angebot.",
    wirkt: "Nimmt das Team an, kommt er im nächsten Transferfenster zu dir.",
  },

  // ---- Ausruestung ----
  {
    id: "ausruestung.ruhm", art: "I", ziel: t("ruhm-stand"), ansichten: ["ausruestung"],
    titel: "Ruhm und Truhen",
    was: "Ruhm bekommst du fürs Antreten und für Punkte. Dafür gibt es Truhen mit Gegenständen.",
    tust: "Truhe öffnen und einen Fund wählen.",
    wirkt: "Truhen gibt es nur für Ruhm oder als Belohnung, nie für Geld.",
  },
  {
    id: "ausruestung.spieler", art: "I", ziel: t("spieler-mitte"), ansichten: ["ausruestung"],
    titel: "Ausrüsten",
    was: "Links der Kader, in der Mitte der Spieler mit seinen Plätzen, rechts das Lager. Gegenstände tragen Affixe, also Boni und Mali.",
    tust: "Ein Teil im Lager anklicken, dann einen freien Platz beim Spieler wählen.",
    wirkt: "Jeder Spieler hat zwei Plätze. Die Zahlen daneben gelten für den nächsten Spieltag.",
  },
  {
    id: "ausruestung.teile", art: "K", ziel: t("teile-zaehler"), ansichten: ["ausruestung"],
    titel: "Teile",
    was: "Zerlegst du einen Gegenstand, bekommst du Teile. Je seltener er ist, desto mehr.",
    tust: "Ausrangiertes zerlegen und Teile sammeln.",
    wirkt: "Mit Teilen wertest du Truhen auf.",
  },
];

export const TEAM_TOUREN: readonly SeitenTour[] = [
  { id: "team", titel: "Team", ansichten: ["teams"], anker: t("team-modern"), schritte: ["team.reiter", "team.staerke", "team.kader", "team.tiefe"] },
  { id: "spieler", titel: "Spieler", ansichten: ["players"], anker: t("spieler-modern"), schritte: ["spieler.suche", "spieler.nebel", "spieler.vergleich"] },
  { id: "spielerprofil", titel: "Spielerprofil", ansichten: ["playerProfile"], anker: t("spielerprofil-seite"), schritte: ["profil.alter", "profil.zustand", "profil.reiter", "profil.vertrag", "profil.angebot"] },
  { id: "ausruestung", titel: "Ausrüstung", ansichten: ["ausruestung"], anker: t("ausruestung-modern"), schritte: ["ausruestung.ruhm", "ausruestung.spieler", "ausruestung.teile"] },
];
