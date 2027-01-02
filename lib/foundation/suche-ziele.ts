/**
 * SEITEN UND REITER DER SUCHE (Spielfluss-Konzept 2.1., Schritt 2c). Die Seiten kommen aus derselben Liste wie das Menü
 * (`FOUNDATION_NAV_GROUPS`); hier steht nur, welche Reiter eine Seite hat und wie man sie öffnet. Bereichs-, Historien-,
 * Scouting- und Taktik-Reiter liest auch der App-Rahmen von hier, damit Reiterzeile und Suche nicht auseinanderlaufen.
 * Neue Seite oder neuer Reiter: hier eintragen; `tests/suche-ziele.test.ts` wacht über die Schlüssel.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { FOUNDATION_NAV_GROUPS, NUR_ENTWICKLER_ANSICHTEN } from "@/lib/foundation/foundation-nav-config";
import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { sponsorSterneAktiv } from "@/lib/resolve/sponsor-regel";
import { toepfeAbSaison1 } from "@/lib/resolve/wirtschafts-regeln";
import { scoutAuftraegeAktivFuer } from "@/lib/scouting/scout-auftraege";

/** Reiterzeile der Historie: jeder Reiter ist eine eigene Ansicht. */
export const HISTORIE_REITER: ReadonlyArray<{ id: string; label: string; view: FoundationViewId }> = [
  { id: "archiv", label: "Saison-Archiv", view: "seasonArchive" },
  { id: "transfers", label: "Transfers", view: "historyV2" },
  { id: "ewig", label: "Team-Historie", view: "allTimeTable" },
  { id: "rekorde", label: "Rekorde & Legenden", view: "recordsLegends" },
  { id: "fotos", label: "Erinnerungsfotos", view: "erinnerungsfotos" },
];

export const TAKTIK_REITER = [
  { id: "lineup", label: "Taktik" },
  { id: "formBilanz", label: "Form-Bilanz" },
];

export function scoutingReiterFuer(gameState: GameState): Array<{ id: string; label: string }> {
  // Neue Spiele mit Scout-Kraft (22.12.): der Scout-Plan ersetzt Übersicht, Aufträge und Report.
  if (scoutKraftAktivFuer(gameState)) {
    return [
      { id: "overview", label: "Scout-Plan" },
      { id: "merkliste", label: "Merkliste" },
    ];
  }
  return [
    { id: "overview", label: "Übersicht" },
    ...(scoutAuftraegeAktivFuer(gameState) ? [{ id: "auftraege", label: "Aufträge" }] : []),
    { id: "reports", label: "Scouting Report" },
    { id: "merkliste", label: "Merkliste" },
  ];
}

export type SucheOeffnen =
  /** Seite (oder andere Ansicht) öffnen, dann die gewünschten Reiter an `useSeitenStand` melden. */
  | { art: "seite"; view: FoundationViewId; wuensche?: Array<[schluessel: string, wert: string]> }
  | { art: "taktik"; reiter: string }
  | { art: "scouting"; reiter: string; wuensche?: Array<[schluessel: string, wert: string]> }
  | { art: "team"; reiter: string };

export type SucheZiel = {
  id: string;
  /** Name des Treffers: die Seite oder der Reiter. */
  label: string;
  /** Wo der Treffer liegt: Bereich, bei Reitern „Seite · Bereich“. */
  ort: string;
  art: "Seite" | "Reiter";
  /** Zusätzliche Suchwörter (alte Namen, Seite, Bereich). */
  stichworte: string;
  oeffnen: SucheOeffnen;
};

type Reiter = { id: string; label: string; oeffnen: SucheOeffnen; stichworte?: string };

/** Alte und umgangssprachliche Namen, damit gewohnte Wörter weiter treffen. */
const SEITEN_STICHWORTE: Partial<Record<FoundationViewId, string>> = {
  homeV2: "home startseite dashboard manager zentrale",
  inboxV2: "inbox post nachrichten aufgaben entscheidungen",
  zeitung: "zeitung presse arenabote",
  lineup: "einsatzliste aufstellung taktik lineup formkarten",
  matchdayArena: "matchday reveal spiele",
  nachDemSpieltag: "spieltagsergebnis tageswertung resultat",
  diszis: "diszis disziplinen kalender schedule",
  teams: "team roster kader",
  trainingCompact: "training trainingsplan",
  ausruestung: "lager truhen ruhm shop items",
  marketV2: "markt kaufen verkaufen transfers wishlist",
  scoutingCenterV2: "scout merkliste watchlist",
  klubAkte: "klub-akte manager beziehungen",
  hq: "office hq vorstand kabine",
  finances: "finanzen geld kasse konto guv",
  prize: "sponsor sponsoren preisgeld tv-gelder",
  marketing: "marketing fans werbung markenbotschafter",
  trainingV2: "gebäude facilities ausbau arena",
  seasonV2: "saisonstand tabelle standings",
  players: "spielerliste datenbank",
  ranks: "ränge ranking kaderstärke",
  leagueLeaders: "leaders bestenliste awards rekorde",
  seasonArchive: "historie archiv geschichte",
  weltkarte: "welt karte orte",
  encyclopedia: "lexikon hilfe regeln begriffe",
  teamSettings: "einstellungen settings optionen mitspieler passwort",
  changelog: "neuigkeiten changelog änderungen",
};

const seite = (view: FoundationViewId, schluessel: string, liste: Array<[id: string, label: string, stichworte?: string]>): Reiter[] =>
  liste.map(([id, label, stichworte]) => ({ id, label, stichworte, oeffnen: { art: "seite", view, wuensche: [[schluessel, id]] } }));

function reiterDerSeite(view: FoundationViewId, gameState: GameState): Reiter[] {
  switch (view) {
    case "inboxV2":
      return seite(view, "postfach:ordner", [
        ["post", "Posteingang"],
        ["erledigt", "Erledigt"],
      ]);
    case "lineup":
      return TAKTIK_REITER.filter((r) => r.id !== "lineup").map((r) => ({ ...r, oeffnen: { art: "taktik", reiter: r.id } }));
    case "nachDemSpieltag":
      return seite(view, "nachSpieltag:reiter", [
        ["besten", "Die Besten"],
        ["form", "Form und Moral"],
        ["tag", "Tageswertung"],
      ]);
    case "diszis":
      return seite(view, "spielplan:ansicht", [
        ["saison", "Saison"],
        ["kalender", "Kalender"],
        ["disziplinen", "Disziplinen"],
      ]);
    case "teams":
      return (
        [
          ["roster", "Kader"],
          ["depth", "Plätze", "depth chart"],
          ["einsaetze", "Einsätze"],
          ["contracts", "Verträge"],
          ["transfer", "Transfers", "transferchronik"],
          ["profile", "Profil", "teamprofil"],
          ["kapitaen", "Kabine", "kapitän moral"],
          ["liga", "Alle Teams"],
        ] as Array<[string, string, string?]>
      ).map(([id, label, stichworte]) => ({ id, label, stichworte, oeffnen: { art: "team", reiter: id } }));
    case "trainingCompact":
      return seite(view, "training:ansicht", [
        ["kader", "Übersicht"],
        ["plan", "Planung"],
        ["spieler", "Spieler"],
        ...(gameState.season.id !== "season-1" ? [["rueckblick", "Rückblick"] as [string, string]] : []),
      ]);
    case "ausruestung":
      return seite(view, "ausruestung:ansicht", [
        ["ruhm", "Ruhm & Truhen"],
        ["ausruesten", "Ausrüsten", "lager"],
        ["familien", "Familien"],
      ]);
    case "marketV2":
      return seite(view, "tm:ansicht", [
        ["markt", "Markt", "kaufen"],
        ["verkauf", "Verkauf", "verkaufen"],
        ["vertraege", "Verträge", "ablösefrei"],
        ["vorgemerkt", "Zugesagt", "vorgemerkt wechsel"],
      ]);
    case "scoutingCenterV2": {
      const kraft = scoutKraftAktivFuer(gameState);
      const liste: Reiter[] = scoutingReiterFuer(gameState).map((r) => ({ ...r, oeffnen: { art: "scouting", reiter: r.id } }));
      if (kraft) {
        liste.splice(
          1,
          0,
          { id: "suchprofile", label: "Suchprofile", oeffnen: { art: "scouting", reiter: "overview", wuensche: [["scoutPlan:reiter", "profil"]] } },
          { id: "mappe", label: "Scout-Mappe", oeffnen: { art: "scouting", reiter: "overview", wuensche: [["scoutPlan:reiter", "mappe"]] } },
        );
      }
      return liste;
    }
    case "hq":
      return seite(view, "office:reiter", [
        ["vorstand", "Vorstand", "ziele vertrauen"],
        ["gespraech", "Gespräch"],
        ...(toepfeAbSaison1(gameState) ? [["budget", "Budget"] as [string, string]] : []),
        ["praemien", "Prämien"],
        ["transfer", "Bilanz", "transfer-bilanz"],
        ["kabine", "Kabine", "moral kapitän"],
      ]);
    case "finances":
      return seite(view, "finanzen:ansicht", [
        ["uebersicht", "Kasse", "übersicht"],
        ["geldfluss", "Geldfluss"],
        ["kontoauszug", "Kontoauszug", "buchungen"],
        ["budgets", "Budgets"],
        ["sponsor", "Sponsor"],
        ["kredite", "Kredite", "zinsen schulden"],
        ["guv", "GuV", "gewinn verlust"],
        ["apron", "Apron", "gehaltslinie"],
        ["arena", "Arena & Fans", "tickets dauerkarten"],
      ]);
    case "prize":
      return seite(
        view,
        sponsorSterneAktiv(gameState) ? "sponsoren:sterne:ansicht" : "sponsoren:ansicht",
        sponsorSterneAktiv(gameState)
          ? [
              ["angebote", "Angebote"],
              ["vertrag", "Vertrag im Detail"],
              ["saison", "Ziele und Prämien", "sonderziele"],
              ["tv", "TV-Gelder", "fernsehgeld"],
            ]
          : [
              ["vertrag", "Laufender Vertrag"],
              ["angebote", "Verhandlung", "angebote"],
              ["liga", "Liga-Vergleich"],
              ["rechnung", "Saisonfaktor"],
            ],
      );
    case "marketing":
      return seite(view, "marketing:ansicht", [
        ["aktion", "Aktion"],
        ["fans", "Fans", "fanbasis"],
        ["marketing", "Marketing", "werbung"],
        ["verlauf", "Verlauf"],
        ["botschafter", "Markenbotschafter"],
      ]);
    case "seasonV2":
      return seite(view, "saisonstand:ansicht", [
        ["tabelle", "Tabelle", "saisonstand"],
        ["matrix", "Disziplin-Matrix"],
        ["verlauf", "Saisonverlauf"],
      ]);
    case "players": {
      const umfang: Reiter[] = [
        { id: "kader", label: "Mein Kader", oeffnen: { art: "seite", view, wuensche: [["spieler:umfang", "kader"]] } },
        { id: "frei", label: "Freie Spieler", stichworte: "vereinslos ablösefrei", oeffnen: { art: "seite", view, wuensche: [["spieler:umfang", "frei"]] } },
        { id: "merk", label: "Merkliste", oeffnen: { art: "seite", view, wuensche: [["spieler:umfang", "merk"]] } },
        { id: "streu", label: "Streudiagramm", oeffnen: { art: "seite", view, wuensche: [["spieler:ansicht", "streu"]] } },
      ];
      const saetze = (
        [
          ["ueber", "Überblick"],
          ["leist", "Leistung"],
          ["eig", "Eignung"],
          ["geld", "Vertrag & Geld"],
          ["train", "Training & Entwicklung"],
          ["attr", "Attribute"],
        ] as Array<[string, string]>
      ).map(([id, label]): Reiter => ({
        id,
        label,
        oeffnen: {
          art: "seite",
          view,
          wuensche: [
            ["spieler:satz", id],
            ["spieler:ansicht", "liste"],
          ],
        },
      }));
      return [...saetze, ...umfang];
    }
    case "ranks":
      return seite(view, "ranks:sicht", [
        ["teams", "Teams"],
        ["spieler", "Spieler"],
      ]);
    case "leagueLeaders":
      return seite(view, "bestenliste:reiter", [
        ["spieler", "Spieler"],
        ["teams", "Teams"],
        ["entwicklung", "Entwicklung"],
        ["awards", "Awards", "auszeichnungen medaillen"],
        ["rekorde", "Rekorde", "legenden"],
      ]);
    case "seasonArchive":
      return HISTORIE_REITER.map((r) => ({ id: r.id, label: r.label, oeffnen: { art: "seite", view: r.view } }));
    case "teamSettings":
      return seite(view, "einstellungen:reiter", [
        ["mitspieler", "Mitspieler und Delegation"],
        ["regeln", "Spielregeln"],
        ["passwort", "Mein Passwort"],
        ["profil", "Team-Profil"],
      ]);
    default:
      return [];
  }
}

/** Alle Seiten des Menüs mit ihren Reitern, in Menü-Reihenfolge: erst alle Seiten, dann alle Reiter. */
export function baueSucheZiele(gameState: GameState): SucheZiel[] {
  const seiten: SucheZiel[] = [];
  const reiter: SucheZiel[] = [];
  for (const gruppe of FOUNDATION_NAV_GROUPS) {
    for (const punkt of gruppe.items) {
      if (NUR_ENTWICKLER_ANSICHTEN.has(punkt.id)) continue;
      const alt = SEITEN_STICHWORTE[punkt.id] ?? "";
      seiten.push({
        id: `seite-${punkt.id}`,
        label: punkt.label,
        ort: gruppe.label,
        art: "Seite",
        stichworte: `${alt} ${gruppe.label}`,
        oeffnen: { art: "seite", view: punkt.id },
      });
      for (const r of reiterDerSeite(punkt.id, gameState)) {
        reiter.push({
          id: `reiter-${punkt.id}-${r.id}`,
          label: r.label,
          ort: `${punkt.label} · ${gruppe.label}`,
          art: "Reiter",
          stichworte: `${r.stichworte ?? ""} ${punkt.label} ${alt}`,
          oeffnen: r.oeffnen,
        });
      }
    }
  }
  return [...seiten, ...reiter];
}

/** Klein, ohne Umlaute: „ausruestung“ findet „Ausrüstung“ und umgekehrt. */
export function suchForm(text: string): string {
  return text.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
}
