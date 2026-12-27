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
  icon?: string;
  /**
   * Kleine Kennzeichnung hinter dem Label (z. B. "Test"). Nur Anzeige in der Sidebar — das Label
   * selbst bleibt unverändert, weil Breadcrumb und Inbox-Zielnamen es als Ansichtsnamen lesen.
   */
  badge?: string;
};

export type FoundationNavGroup = {
  id: "matchday" | "team" | "club" | "market" | "league" | "system";
  label: string;
  items: FoundationNavItem[];
};

/**
 * Werkzeuge fuer Entwickler (Seiten-Check 22.12.): fuer Spieler nicht im Menue und nicht in der Suche. Die Seiten selbst bleiben
 * und sind weiter ueber ihre Adresse erreichbar (z. B. `?view=battleArena` fuer die Bau-Threads).
 */
export const NUR_ENTWICKLER_ANSICHTEN: ReadonlySet<string> = new Set(["generator", "battleArena", "seasonPreview"]);

export const FOUNDATION_NAV_GROUPS: FoundationNavGroup[] = [
  {
    id: "matchday",
    label: "Spieltag",
    items: [
      { id: "homeV2", label: "Start", tooltip: "Manager-Dashboard mit KPIs, Top-Spielern und Flow.", icon: "⌂" },
      { id: "inboxV2", label: "Inbox", tooltip: "Offene Aufgaben & Warnungen für dein Team.", icon: "✉" },
      // Spielplan zur Spieltagsfolge (21.11.): erst sehen, was wann läuft, dann aufstellen, spielen, auswerten.
      {
        id: "diszis",
        label: "Spielplan",
        tooltip: "Saison-Spielplan: welche Disziplinen an welchem Spieltag laufen — farbcodiert nach Achse.",
        icon: "≣",
      },
      // Saisonstand nach dem Spielplan (18.12.): erst was wann läuft, dann wo man steht.
      { id: "seasonV2", label: "Saisonstand", tooltip: "Tabelle, Cards und Teamstärken.", icon: "▤" },
      // Der Arenabote (22.12.): die Liga-Zeitung zum gerade gewerteten Spieltag, nach der Tabelle zu lesen.
      { id: "zeitung", label: "Zeitung", tooltip: "Der Arenabote: die Liga-Zeitung nach jedem Spieltag.", icon: "▧" },
      { id: "lineup", label: "Taktik", tooltip: "Spieler setzen, Formkarten, Form-Bilanz und Team-Taktik — Focus Mode.", icon: "▣" },
      { id: "matchdayArena", label: "Arena", tooltip: "Spieltag live: Disziplinen mit echten Save-Werten (Wert/Fatigue/Form) durchspielen.", icon: "◉" },
    ],
  },
  {
    id: "team",
    label: "Team",
    items: [
      { id: "teams", label: "Team", tooltip: "Kader, Depth Chart, Verträge und Teamdetails.", icon: "◈" },
      { id: "players", label: "Spieler", tooltip: "Spieler suchen und Profil öffnen.", icon: "◎" },
      { id: "trainingCompact", label: "Training", tooltip: "Trainingssteuerung pro Spieler.", icon: "↑" },
      // Ausrüstung (22.11., Phase 1a): Lager, Truhen, Ruhm. Eigene Seite im neuen Stil, Mockup zwischen-den-spieltagen-22-11.html.
      { id: "ausruestung", label: "Ausrüstung", tooltip: "Lager, Truhen und Ruhm: Beute aus Punkten, Gegenstände mit Affixen.", icon: "⚒" },
    ],
  },
  // Verein (18.12.): alles, womit man den Klub als Unternehmen führt. Der Punkt „Office“ ist kein
  // Nav-Eintrag mit eigener Ansicht (er öffnet den Office-Reiter im Home) und wird von der Sidebar
  // über `onOpenOffice` als erster Punkt dieser Gruppe gezeichnet.
  {
    id: "club",
    label: "Verein",
    items: [
      { id: "trainingV2", label: "Gebäude", tooltip: "Facilities, Upgrade und Wirkung.", icon: "▦" },
      { id: "marketing", label: "Marketing", tooltip: "Wer wirbt, warum, und wie viel davon bleibt beim Team: dein Kader und deine Fans.", icon: "☆" },
      { id: "prize", label: "Sponsoren", tooltip: "Sponsor-Vertrag wählen und Saisonfinanzen prüfen.", icon: "$" },
      { id: "finances", label: "Finanzen", tooltip: "Einnahmen, Ausgaben und GuV deines Teams.", icon: "€" },
      ...(CREDITS_TAB_ENABLED
        ? [{ id: "credits", label: "Kredite", tooltip: "Kreditrahmen, laufende Kredite und Angebote.", icon: "₤" } as FoundationNavItem]
        : []),
    ],
  },
  {
    id: "market",
    label: "Markt",
    items: [
      { id: "marketV2", label: "Transfermarkt", tooltip: "Kaufen, verkaufen und verhandeln.", icon: "⇄" },
      // Klub-Akte (27.12., KM1): wie die Manager zu uns stehen und was bei ihnen hängen geblieben ist.
      { id: "klubAkte", label: "Klub-Akte", tooltip: "Wie die anderen Klubs zu euch stehen und woran sich ihre Manager erinnern.", icon: "♟" },
      { id: "scoutingCenterV2", label: "Scouting", tooltip: "Reports, Watchlist und Empfehlungen.", icon: "◐" },
    ],
  },
  {
    id: "league",
    label: "Liga & Statistik",
    items: [
      // Weltkarte (23.12., Chris): die Welt der Olympiade zum Anklicken, Orte, Gebiete und wer von wo kommt.
      { id: "weltkarte", label: "Weltkarte", tooltip: "Die Welt der Olympiade: Orte, Reiche, Gilden und wo die Völker zu Hause sind.", icon: "◍" },
      { id: "ranks", label: "Ränge", tooltip: "Team- und Disziplinränge.", icon: "▥" },
      { id: "leagueLeaders", label: "Bestenliste", tooltip: "Die Besten der Liga je Kategorie plus Rekorde, Trophäenschrank und legendäre Spieler.", icon: "★" },
      {
        id: "seasonArchive",
        label: "Historie",
        tooltip: "Gedächtnis der Liga: Saison-Archiv, Transfers und Ewige Tabelle.",
        icon: "↺",
      },
    ],
  },
  // Ganz unten (18.12.): Auskunft und Werkzeuge. Das Konzept (docs/BUGFIXING_AGENT.md, "Der Changelog")
  // verlangt den Changelog als UNTERSTEN Reiter. Die Battle Arena ist ein Testwerkzeug und steht
  // deshalb hier, nicht mehr neben der echten Arena.
  {
    id: "system",
    label: "Hilfe & System",
    items: [
      { id: "encyclopedia", label: "Lexikon", tooltip: "Spielbegriffe und Regeln.", icon: "?" },
      {
        id: "changelog",
        label: "Changelog",
        tooltip: "Was zuletzt gefixt oder geändert wurde — mit PR-Nummer als Beleg.",
        icon: "✓",
      },
      { id: "generator", label: "Generator", tooltip: "Spieler generieren.", icon: "+" },
      { id: "teamSettings", label: "Einstellungen", tooltip: "Team-Konfiguration und Speicherstände.", icon: "⚙" },
      // Entwurf des Battle Mode (Fable-UI/UX 14.11., Vorschlag 13): ein Testwerkzeug (Formate/Varianten
      // ausprobieren), kenntlich gemacht. Er liest und schreibt keinen Spielstand.
      {
        id: "battleArena",
        label: "Battle Arena",
        badge: "Test",
        tooltip:
          "Testwerkzeug, kein Spieltag: Entwurf für den Battle Mode — Aufstellung mit Reihen und Befehlen, dazu ein laufender 6-gegen-6-Kampf. Liest und schreibt keinen Spielstand. Den echten Spieltag spielst du unter „Arena“.",
        icon: "⚔",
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
  if (itemId === "lineup" && (activeView === "lineup" || activeView === "lineupV2")) return true;
  if (itemId === "players" && (activeView === "players" || activeView === "playerProfile")) return true;
  if (itemId === "teams" && (activeView === "teams" || activeView === "teamProfile")) return true;
  return false;
}
