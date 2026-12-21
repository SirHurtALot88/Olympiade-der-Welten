/**
 * TUTORIAL T5: SEITEN-TOUREN FUER POSTFACH, SPIELPLAN UND LIGA (Chris, 20.12.): Inbox, Spielplan, Raenge, Bestenliste und die drei
 * Historie-Reiter Saison-Archiv, Transfers und Team-Historie.
 *
 * Eigene Datei wie `touren-team.ts` und `touren-markt.ts`: `touren.ts` haengt die Listen nur hinten an `EIGENE_SCHRITTE` und
 * `SEITEN_TOUREN` an. Form: Was ist das, Was tust du, Was bewirkt es. Du-Form, einfache Woerter, keine harten Zahlen, die sich per Regel
 * aendern koennen. Schritte mit Anker auf einem Reiter erscheinen erst, wenn der Reiter offen ist (Spielplan: Saison/Disziplinen,
 * Raenge: Teams/Spieler, Bestenliste: Spieler/Medaillen). Namen wie im Glossar (`docs/regeln/glossar-namen.md`).
 */
import type { SeitenTour, TourSchritt } from "@/lib/tutorial/touren";

const t = (id: string) => `[data-testid="${id}"]`;

export const LIGA_SCHRITTE: readonly TourSchritt[] = [
  // ---- Inbox (Postfach) ----
  {
    id: "inbox.band", art: "I", ziel: t("postfach-band"), ansichten: ["inboxV2"],
    titel: "Was liegt an?",
    was: "Vier Zahlen: ungelesen, handeln, hält auf, Info. „Hält auf“ heißt: Ohne dich kann der Spieltag nicht starten.",
    tust: "Zuerst auf „Hält auf“ schauen. Steht dort eine 0, bist du durch.",
    wirkt: "Nichts wird gebucht, du siehst nur, was auf dich wartet.",
  },
  {
    id: "inbox.handeln", art: "I", ziel: t("postfach-bahn-handeln"), ansichten: ["inboxV2"],
    titel: "Handeln",
    was: "Hier liegt, was dich etwas kostet, wenn du es liegen lässt. Rot hält den Spieltag auf, zum Beispiel eine Verletzung oder eine Sperre in der Aufstellung.",
    tust: "Eine Meldung anklicken. Rechts im Brief wählst du eine Option, die Folgen stehen darunter.",
    wirkt: "Eine erledigte Meldung wandert in den Ordner „Erledigt“.",
  },
  {
    id: "inbox.info", art: "I", ziel: t("postfach-bahn-info"), ansichten: ["inboxV2"],
    titel: "Info",
    was: "Was bald wichtig wird und was passiert ist: Berichte und Momente der letzten Spieltage.",
    tust: "Durchlesen. „Alle gelesen“ räumt die Liste auf.",
    wirkt: "Hier gibt es nichts zu entscheiden, es hält nie den Spieltag auf.",
  },
  {
    id: "inbox.brief", art: "I", ziel: t("postfach-brief"), ansichten: ["inboxV2"],
    titel: "Der Brief",
    was: "Die gewählte Meldung mit Text, Zahlen und deinen Optionen. Unten wechselst du mit den Pfeiltasten zur nächsten Meldung.",
    tust: "Option wählen oder „Nächste“ klicken. Die Leertaste bringt dich zum nächsten Schritt in der Saison.",
    wirkt: "Die Folgen jeder Option stehen vorher dabei, du weißt also, was du wählst.",
  },

  // ---- Spielplan ----
  {
    id: "spielplan.reiter", art: "I", ziel: t("spielplan-kopf-kennzahlen"), ansichten: ["diszis"],
    titel: "Drei Ansichten",
    was: "Saison zeigt deinen Weg Spieltag für Spieltag. Kalender zeigt alle Termine, Disziplinen listet die Disziplinen der Saison. Rechts wählst du die Liga und das Team, auf das du blickst.",
    tust: "Reiter anklicken. Mit „Blick auf“ siehst du auch den Weg eines anderen Teams.",
    wirkt: "Nichts wird gebucht, du schaust nur.",
  },
  {
    id: "spielplan.weg", art: "I", ziel: t("spielplan-weg"), ansichten: ["diszis"],
    titel: "Dein Weg durch die Saison",
    was: "Jede Zeile ist ein Spieltag mit Gegner. H heißt Heimspiel, A Auswärts. Heimspiele bringen Ticket-Einnahmen.",
    tust: "Einen Spieltag anklicken, dann steht er rechts im Detail.",
    wirkt: "Die Zahl am Gegner ist sein Tabellenplatz von heute, so siehst du, wo es schwer wird.",
  },
  {
    id: "spielplan.spieltag", art: "I", ziel: t("spielplan-spiel"), ansichten: ["diszis"],
    titel: "Ein Spieltag im Detail",
    was: "Das Duell mit seinen Disziplinen. Die Farbe zeigt die Achse: POW (Kraft), SPE (Tempo), MEN (Kopf) oder SOC (Ausstrahlung).",
    tust: "Mit den Pfeilen blätterst du durch die Spieltage. „Gegner ansehen“ öffnet sein Teamprofil.",
    wirkt: "Wer seine Stärken kennt, stellt für die richtigen Disziplinen auf.",
  },
  {
    id: "spielplan.disziplinen", art: "I", ziel: t("spielplan-disziplinen"), ansichten: ["diszis"],
    titel: "Alle Disziplinen der Saison",
    was: "Jede Disziplin kommt zweimal je Saison vor, mit eigener Platzzahl. Dazu Format, Wertung und dein Rang. Ein Sieg gibt 3 Punkte bei 5 oder 6 Plätzen, sonst 2.",
    tust: "Auf eine Spalte klicken sortiert. Oben filterst du nach der Achse. Ein Termin öffnet den Spieltag.",
    wirkt: "So planst du Training und Kader auf das, was in dieser Saison wirklich gespielt wird.",
  },

  // ---- Ränge ----
  {
    id: "raenge.staerke", art: "I", ziel: t("ranks-kaderstaerke"), ansichten: ["ranks"],
    titel: "Wo du stehst",
    was: "Dein Rang nach Kaderstärke. Sie zählt in jeder Disziplin nur die besten 6 deiner Spieler. Darunter steht dein Platz in der Tabelle. Rang 1 ist immer der Beste.",
    tust: "Nur lesen. Ein großer Abstand zwischen beiden Rängen zeigt, ob dein Kader mehr kann, als die Tabelle sagt.",
    wirkt: "Nichts wird gebucht.",
  },
  {
    id: "raenge.liga", art: "I", ziel: t("ranks-liga-wahl"), ansichten: ["ranks"],
    titel: "Welche Liga?",
    was: "Du kannst deine Liga, die andere oder beide zusammen ansehen. Der Rang gilt dann in dieser Auswahl.",
    tust: "Eine Liga wählen.",
    wirkt: "Die Auswahl gilt für Teams und Spieler gleichzeitig.",
  },
  {
    id: "raenge.teams", art: "I", ziel: t("ranks-teams"), ansichten: ["ranks"],
    titel: "Team-Ränge",
    was: "Je Disziplin ein Rang. „Stärke“ ist die Papierform deines Kaders, „Punkte“ ist, was du wirklich geholt hast.",
    tust: "Auf eine Spalte klicken sortiert. „Werte zeigen“ tauscht den Rang gegen die Zahl. Eine Zeile öffnet das Teamprofil rechts.",
    wirkt: "Ist die Stärke viel besser als die Punkte, fehlt es an Aufstellung, Form oder Glück.",
  },
  {
    id: "raenge.spieler", art: "I", ziel: t("ranks-spieler"), ansichten: ["ranks"],
    titel: "Spieler-Ränge",
    was: "Alle Spieler nach ihrer Eignung je Disziplin. Von Fremden siehst du feste Stufen, nicht den genauen Wert. PP (Leistungspunkte) sind öffentlich.",
    tust: "Mit den Chips POW, SPE, MEN, SOC nach Achse filtern, nach Klassenfarbe filtern oder auf „Mein Kader“ schalten. Eine Zeile öffnet das Profil rechts.",
    wirkt: "Hilft dir, Lücken im eigenen Kader und gute Käufe zu finden.",
  },

  // ---- Bestenliste ----
  {
    id: "bestenliste.pp", art: "I", ziel: t("leaders-spieler"), ansichten: ["leagueLeaders"],
    titel: "Die PP-Bestenliste",
    was: "PP sind das Leistungsmaß der Spieler. Oben stehen die Besten der Liga, darunter die ganze Liste.",
    tust: "Oben nach Bereich filtern (Power, Speed, Mental, Social). Auf eine Spalte klicken sortiert.",
    wirkt: "Nichts wird gebucht, du schaust nur.",
  },
  {
    id: "bestenliste.zeit", art: "I", ziel: t("leaders-zeit-spieltag"), ansichten: ["leagueLeaders"],
    titel: "Saison oder Spieltag",
    was: "Standard ist die ganze Saison. Du kannst auch einen einzelnen Spieltag ansehen.",
    tust: "Mit den Pfeilen durch die Spieltage blättern. Ein Klick auf die Mitte springt zurück.",
    wirkt: "So siehst du, wer an einem Tag glänzte und wer über die Saison stark ist.",
  },
  {
    id: "bestenliste.medaillen", art: "I", ziel: t("leaders-medaillen"), ansichten: ["leagueLeaders"],
    titel: "Medaillenspiegel",
    was: "Je Disziplin gibt es Gold, Silber und Bronze für die Teams. Vergeben wird am Saisonende, bis dahin zeigt die Tabelle den Stand von heute.",
    tust: "Auf eine Spalte klicken sortiert.",
    wirkt: "Medaillen bringen eine kleine Prämie, die Rangfolge zählt zuerst Gold, dann Silber, dann Bronze.",
  },
  {
    id: "bestenliste.historie", art: "K", ziel: t("leaders-zu-historie"), ansichten: ["leagueLeaders"],
    titel: "Rekorde und Legenden",
    was: "Über mehrere Saisons: Rekorde, Legenden und die ewige Bestenliste.",
    tust: "Klick auf den Knopf öffnet die Historie.",
    wirkt: "Nichts wird gebucht.",
  },

  // ---- Historie: Saison-Archiv ----
  {
    id: "historie.kennzahlen", art: "I", ziel: t("historie-bandkpis"), ansichten: ["seasonArchive"],
    titel: "Das Archiv der Liga",
    was: "Hier steht jede abgeschlossene Saison: Endtabellen, Meister und wer auf- oder abgestiegen ist. Oben die Kennzahlen: Rekordmeister und dein bester Platz.",
    tust: "Nur lesen. In der ersten Saison ist das Archiv noch leer.",
    wirkt: "Das Archiv füllt sich mit jedem Saisonende.",
  },
  {
    id: "historie.zeitleiste", art: "I", ziel: t("historie-zeitleiste"), ansichten: ["seasonArchive"],
    titel: "Eine Saison wählen",
    was: "Die Leiste zeigt alle Saisons. Die gewählte steht darunter mit Tabellen, Kletterern und deinem Zeugnis.",
    tust: "Eine Saison anklicken. Ein Team in der Tabelle öffnet seinen ganzen Verlauf.",
    wirkt: "Nichts wird gebucht.",
  },

  // ---- Historie: Transfers ----
  {
    id: "historie.transfers", art: "I", ziel: t("historie-bandkpis"), ansichten: ["historyV2", "history"],
    titel: "Alle Wechsel der Liga",
    was: "Jeder Kauf und Verkauf mit Preis, Gehalt und Marktwert. Oben die Summen. Der Kaderaufbau vor der ersten Saison zählt nicht als Transfer.",
    tust: "Nur lesen.",
    wirkt: "Du siehst, was andere Teams zahlen, bevor du selbst bietest.",
  },
  {
    id: "historie.fenster", art: "I", ziel: t("historie-zeitleiste"), ansichten: ["historyV2", "history"],
    titel: "Saison und Fenster",
    was: "Die Leiste filtert die Wechsel nach Saison und Transferfenster. „Alle“ zeigt alles.",
    tust: "Eine Saison oder ein Fenster anklicken.",
    wirkt: "Gewechselt wird nur in den Fenstern, dazwischen werden Wechsel vorgemerkt.",
  },
  {
    id: "historie.deals", art: "I", ziel: t("historie-deals"), ansichten: ["historyV2", "history"],
    titel: "Die Liste der Wechsel",
    was: "Eine Zeile je Wechsel: Spieler, wer abgibt, wer kauft, Preis, Gehalt und Marktwert.",
    tust: "Auf eine Spalte klicken sortiert. Eine Zeile öffnet die Einzelheiten.",
    wirkt: "Zeigt, wie fair die Preise in der Liga sind.",
  },

  // ---- Historie: Team-Historie ----
  {
    id: "historie.ewig-leer", art: "I", ziel: t("historie-leer"), ansichten: ["allTimeTable"],
    titel: "Noch leer, das ist richtig",
    was: "Die Team-Historie zählt ab dem Ende von Saison 1, getrennt nach Liga. Bis dahin steht alles im Saisonstand.",
    tust: "Nichts. Nach dem ersten Saisonende füllt sich die Seite von selbst.",
    wirkt: "Dann siehst du hier die ewige Tabelle, das Vermögen und den Weg jedes Teams.",
  },
  {
    id: "historie.ewig-tabelle", art: "I", ziel: t("team-historie-tabelle"), ansichten: ["allTimeTable"],
    titel: "Die ewige Tabelle",
    was: "Alle Teams über alle Saisons, nach Durchschnittspunkten je abgeschlossener Saison.",
    tust: "Liga wählen, „Letzte 5“ oder „Alle“ wählen. Ein Team öffnet seinen Verlauf.",
    wirkt: "Nichts wird gebucht.",
  },
  {
    id: "historie.vermoegen", art: "I", ziel: t("historie-vermoegen"), ansichten: ["allTimeTable"],
    titel: "Vermögen im Lauf der Zeit",
    was: "Kaderwert und Kasse des gewählten Teams am Ende jeder Saison.",
    tust: "Ein anderes Team in der Tabelle wählen.",
    wirkt: "Zeigt, wer Geld in den Kader steckt und wer es spart.",
  },
  {
    id: "historie.weg", art: "I", ziel: t("historie-weg"), ansichten: ["allTimeTable"],
    titel: "Der Weg durch die Ligen",
    was: "Der Tabellenplatz des Teams in jeder Saison und in welcher Liga es spielte.",
    tust: "Nur lesen.",
    wirkt: "Nichts wird gebucht.",
  },
];

export const LIGA_TOUREN: readonly SeitenTour[] = [
  { id: "inbox", titel: "Inbox", ansichten: ["inboxV2"], anker: t("postfach"), schritte: ["inbox.band", "inbox.handeln", "inbox.info", "inbox.brief"] },
  { id: "spielplan", titel: "Spielplan", ansichten: ["diszis"], anker: t("foundation-diszis"), schritte: ["spielplan.reiter", "spielplan.weg", "spielplan.spieltag", "spielplan.disziplinen"] },
  { id: "raenge", titel: "Ränge", ansichten: ["ranks"], anker: t("ranks-modern"), schritte: ["raenge.staerke", "raenge.liga", "raenge.teams", "raenge.spieler"] },
  { id: "bestenliste", titel: "Bestenliste", ansichten: ["leagueLeaders"], anker: t("leaders-modern"), schritte: ["bestenliste.pp", "bestenliste.zeit", "bestenliste.medaillen", "bestenliste.historie"] },
  { id: "historie-archiv", titel: "Historie: Saison-Archiv", ansichten: ["seasonArchive"], anker: t("historie-archiv"), schritte: ["historie.kennzahlen", "historie.zeitleiste"] },
  { id: "historie-transfers", titel: "Historie: Transfers", ansichten: ["historyV2", "history"], anker: t("historie-transfers"), schritte: ["historie.transfers", "historie.fenster", "historie.deals"] },
  { id: "historie-ewig", titel: "Historie: Team-Historie", ansichten: ["allTimeTable"], anker: t("historie-ewig"), schritte: ["historie.ewig-leer", "historie.ewig-tabelle", "historie.vermoegen", "historie.weg"] },
];
