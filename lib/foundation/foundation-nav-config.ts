import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";

// Kredite tab visibility gate. The credit game-system (interest math,
// eligibility, cash mutations, borrow UX) is wired to the real bank credit
// service (lib/finance/loan-service.ts, see docs/design/kredit-system.md).
//
// 21.12. (Chris): die eigene Seite „Kredite“ fällt aus der Seitenleiste. Ihr Inhalt steht im Reiter „Kredite“ der Finanzen-Seite
// (`FinanzenModern`, Reiter im Kopf); die Ansicht „credits“ bleibt als Sprungziel (Inbox, Tour, alte Links) und öffnet genau diesen Reiter.
export const CREDITS_TAB_ENABLED = false;

export type FoundationNavItem = {
  id: FoundationViewId;
  label: string;
  tooltip: string;
  /** Eine kurze Zeile im aufgeklappten Bereich, wenn es keine aktuelle Zahl gibt. */
  kurz: string;
  /**
   * Kleine Kennzeichnung hinter dem Label (z. B. "Test"). Nur Anzeige in der Sidebar — das Label
   * selbst bleibt unverändert, weil Breadcrumb und Inbox-Zielnamen es als Ansichtsnamen lesen.
   */
  badge?: string;
};

export type FoundationNavGroup = {
  id: "today" | "matchday" | "squad" | "market" | "club" | "league" | "system";
  label: string;
  /** Die Frage, die der Bereich beantwortet; Überschrift im aufgeklappten Feld. */
  frage: string;
  items: FoundationNavItem[];
};

/**
 * Werkzeuge fuer Entwickler (Seiten-Check 22.12.): fuer Spieler nicht im Menue und nicht in der Suche. Die Seiten selbst bleiben
 * und sind weiter ueber ihre Adresse erreichbar (z. B. `?view=battleArena` fuer die Bau-Threads).
 */
export const NUR_ENTWICKLER_ANSICHTEN: ReadonlySet<string> = new Set(["generator", "battleArena", "seasonPreview"]);

/**
 * „Vorstand“ ist der Office-Reiter der Startseite und keine eigene Ansicht; die Adresse `?view=hq` führt ohnehin dorthin.
 * Die Leiste öffnet für diesen Punkt das Office (`onOpenOffice`).
 */
export const VORSTAND_PUNKT: FoundationViewId = "hq";

// Menü in sechs Bereichen (Chris, 2.1.): Heute, Spieltag, Mannschaft, Markt, Verein, Liga, dazu das Zahnrad „Hilfe“.
export const FOUNDATION_NAV_GROUPS: FoundationNavGroup[] = [
  {
    id: "today",
    label: "Heute",
    frage: "Was ist los, was muss ich tun?",
    items: [
      { id: "homeV2", label: "Start", kurz: "Dein Überblick", tooltip: "Manager-Dashboard mit KPIs, Top-Spielern und Flow." },
      { id: "inboxV2", label: "Postfach", kurz: "Briefe und Aufgaben", tooltip: "Offene Aufgaben & Warnungen für dein Team." },
      // Der Arenabote (22.12.): die Liga-Zeitung zum gerade gewerteten Spieltag.
      { id: "zeitung", label: "Arenabote", kurz: "Die Zeitung der Liga", tooltip: "Der Arenabote: die Liga-Zeitung nach jedem Spieltag." },
    ],
  },
  {
    id: "matchday",
    label: "Spieltag",
    frage: "Wie gewinne ich das nächste Spiel?",
    items: [
      { id: "lineup", label: "Taktik", kurz: "Aufstellung und Formkarten", tooltip: "Spieler setzen, Formkarten, Form-Bilanz und Team-Taktik — Focus Mode." },
      { id: "matchdayArena", label: "Arena", kurz: "Die Spiele ansehen", tooltip: "Spieltag live: Disziplinen mit echten Save-Werten (Wert/Fatigue/Form) durchspielen." },
      { id: "nachDemSpieltag", label: "Ergebnis", kurz: "Wertung und die Besten", tooltip: "Nach dem Spieltag: die Besten, Form und Moral, Tageswertung." },
      {
        id: "diszis",
        label: "Spielplan",
        kurz: "Wann läuft was",
        tooltip: "Saison-Spielplan: welche Disziplinen an welchem Spieltag laufen — farbcodiert nach Achse.",
      },
    ],
  },
  {
    id: "squad",
    label: "Mannschaft",
    frage: "Wie mache ich meine Leute besser?",
    items: [
      { id: "teams", label: "Kader", kurz: "Auch Plätze und Verträge", tooltip: "Kader, Plätze, Einsätze, Verträge, Kabine und Teamdetails." },
      { id: "trainingCompact", label: "Training", kurz: "Plan und Belastung", tooltip: "Trainingssteuerung pro Spieler." },
      // Ausrüstung (22.11., Phase 1a): Lager, Truhen, Ruhm.
      { id: "ausruestung", label: "Ausrüstung", kurz: "Lager, Truhen und Ruhm", tooltip: "Lager, Truhen und Ruhm: Beute aus Punkten, Gegenstände mit Affixen." },
    ],
  },
  {
    id: "market",
    label: "Markt",
    frage: "Wen hole ich, wen gebe ich ab?",
    items: [
      { id: "marketV2", label: "Transfermarkt", kurz: "Kaufen und verkaufen", tooltip: "Kaufen, verkaufen und verhandeln." },
      { id: "scoutingCenterV2", label: "Scouting", kurz: "Aufträge und Merkliste", tooltip: "Reports, Watchlist und Empfehlungen." },
      // Klub-Akte (27.12., KM1): wie die Manager zu uns stehen und was bei ihnen hängen geblieben ist.
      { id: "klubAkte", label: "Klubs", kurz: "Wie die anderen zu euch stehen", tooltip: "Wie die anderen Klubs zu euch stehen und woran sich ihre Manager erinnern." },
    ],
  },
  {
    id: "club",
    label: "Verein",
    frage: "Wie steht es um Geld und Vorstand?",
    items: [
      { id: VORSTAND_PUNKT, label: "Vorstand", kurz: "Gespräch, Budget, Kabine", tooltip: "Office: Vorstand, Gespräch, Budget, Prämien, Bilanz und Kabine." },
      { id: "finances", label: "Finanzen", kurz: "Kasse, Konto und Kredite", tooltip: "Einnahmen, Ausgaben und GuV deines Teams." },
      { id: "prize", label: "Sponsoren", kurz: "Vertrag und Ziele", tooltip: "Sponsor-Vertrag wählen und Saisonfinanzen prüfen." },
      { id: "marketing", label: "Fans und Marketing", kurz: "Wer wirbt und was es bringt", tooltip: "Wer wirbt, warum, und wie viel davon bleibt beim Team: dein Kader und deine Fans." },
      { id: "trainingV2", label: "Gebäude", kurz: "Ausbauen und Wirkung", tooltip: "Facilities, Upgrade und Wirkung." },
      ...(CREDITS_TAB_ENABLED
        ? [{ id: "credits", label: "Kredite", kurz: "Kreditrahmen", tooltip: "Kreditrahmen, laufende Kredite und Angebote." } as FoundationNavItem]
        : []),
    ],
  },
  {
    id: "league",
    label: "Liga",
    frage: "Wo stehen wir, wer ist gut?",
    items: [
      { id: "seasonV2", label: "Tabelle", kurz: "Saisonstand und Teamstärken", tooltip: "Tabelle, Cards und Teamstärken." },
      { id: "players", label: "Spieler", kurz: "Suchen und vergleichen", tooltip: "Spieler suchen und Profil öffnen." },
      // Ränge bleiben ein eigener Punkt, bis sie in Tabelle und Spieler aufgehen (Menü-Konzept, Scheibe 3b).
      { id: "ranks", label: "Ränge", kurz: "Kaderstärke je Disziplin", tooltip: "Team- und Disziplinränge." },
      { id: "leagueLeaders", label: "Bestenliste", kurz: "Die Besten, Awards, Rekorde", tooltip: "Die Besten der Liga je Kategorie plus Rekorde, Trophäenschrank und legendäre Spieler." },
      { id: "seasonArchive", label: "Historie", kurz: "Alte Saisons und Fotos", tooltip: "Gedächtnis der Liga: Saison-Archiv, Transfers und Ewige Tabelle." },
      // Weltkarte (23.12., Chris).
      { id: "weltkarte", label: "Weltkarte", kurz: "Orte, Reiche, Völker", tooltip: "Die Welt der Olympiade: Orte, Reiche, Gilden und wo die Völker zu Hause sind." },
    ],
  },
  // Das Zahnrad: Auskunft und Werkzeuge. Die Battle Arena ist ein Testwerkzeug und steht nur über ihre Adresse.
  {
    id: "system",
    label: "Hilfe",
    frage: "Nachschlagen und einstellen",
    items: [
      { id: "encyclopedia", label: "Lexikon", kurz: "Begriffe und Regeln", tooltip: "Spielbegriffe und Regeln." },
      { id: "teamSettings", label: "Einstellungen", kurz: "Mitspieler, Regeln, Spielstände", tooltip: "Team-Konfiguration und Speicherstände." },
      {
        id: "changelog",
        label: "Neuigkeiten",
        kurz: "Was sich geändert hat",
        tooltip: "Was zuletzt gefixt oder geändert wurde — mit PR-Nummer als Beleg.",
      },
      { id: "generator", label: "Generator", kurz: "Spieler generieren", tooltip: "Spieler generieren." },
      // Entwurf des Battle Mode (Fable-UI/UX 14.11., Vorschlag 13): ein Testwerkzeug, kenntlich gemacht. Liest und schreibt keinen Spielstand.
      {
        id: "battleArena",
        label: "Battle Arena",
        kurz: "Testwerkzeug",
        badge: "Test",
        tooltip:
          "Testwerkzeug, kein Spieltag: Entwurf für den Battle Mode — Aufstellung mit Reihen und Befehlen, dazu ein laufender 6-gegen-6-Kampf. Liest und schreibt keinen Spielstand. Den echten Spieltag spielst du unter „Arena“.",
      },
    ],
  },
];

export function isFoundationNavViewActive(activeView: FoundationViewId, itemId: FoundationViewId) {
  if (itemId === activeView) return true;
  if (itemId === "homeV2" && activeView === "home") return true;
  if (itemId === "seasonV2" && activeView === "season") return true;
  if (itemId === "marketV2" && activeView === "market") return true;
  // Ein Schienenpunkt „Historie" mit drei Reitern (Chris 18.11.): Saison-Archiv, Transfers, Ewige Tabelle.
  // Die Saisonende-Feier gehoert zum Saisonstand, das Album der Erinnerungsfotos zur Historie (29.11.).
  if (itemId === "seasonV2" && activeView === "saisonFeier") return true;
  if (itemId === "seasonArchive" && (activeView === "erinnerungsfotos" || activeView === "historyV2" || activeView === "history" || activeView === "allTimeTable" || activeView === "recordsLegends")) {
    return true;
  }
  if (itemId === "inboxV2" && activeView === "inbox") return true;
  if (itemId === "trainingV2" && activeView === "facilitiesOverviewV2") return true;
  if (itemId === "finances" && activeView === "credits") return true;
  if (itemId === "trainingCompact" && activeView === "training") return true;
  if (itemId === "lineup" && (activeView === "lineup" || activeView === "lineupV2")) return true;
  if (itemId === "players" && (activeView === "players" || activeView === "playerProfile")) return true;
  if (itemId === "teams" && (activeView === "teams" || activeView === "teamProfile")) return true;
  return false;
}
