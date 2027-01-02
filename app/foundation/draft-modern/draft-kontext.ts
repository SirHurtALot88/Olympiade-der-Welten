import type { AnzeigeSpanne } from "@/lib/foundation/potenzial-anzeige";
import type { DraftScoutNote } from "@/app/foundation/draft-modern/draft-scout-noten";
import type { KartenfarbenLage } from "./DraftMeinKopf";
import type { StufenSchwellen } from "@/lib/foundation/stufen-farbe";
import type { LigaDraftAnsicht } from "@/lib/draft/liga-draft-ansicht";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import type { DraftKaderZeile } from "./draft-liga";
import type { SpielerSicht } from "@/lib/market/transfermarkt-sicht";
import type { TeamVorbereitung } from "@/lib/market/transfermarkt-kaderstaerke";
import type { Bekannter } from "@/lib/beziehungen/kader-bekannte";

/** Ein Spieler des eigenen Kaders (Spielstand plus Draft-Picks) mit seinen exakten Eignungen. */
export type DraftMeinKaderSpieler = { playerId: string; name: string; className: string; ratings: Record<string, number | null | undefined> | null | undefined; vertragText?: string | null };

/** `gehaltEcht` = was der Pick bucht; nur für Sperren. Gezeigt wird `item.salary` bzw. `item.gehaltSpanne`. */
export type DraftZeile = { item: TransfermarktFreeAgentItem; sicht: SpielerSicht; gehaltEcht: number; potenzial?: AnzeigeSpanne | null };

/** Was jede Teil-Ansicht der Draft-Seite braucht. Alles nur lesend; geschrieben wird über `aktionen`. */
export type DraftKontext = {
  /** Spielstand-Id: Schlüssel für die gemerkten Filter des Draft-Bretts. */
  saveId: string;
  /** Laufzeit und Ende des Draft-Vertrags, z. B. „1 Saison, bis einschl. S1“. */
  draftVertrag: string;
  /** Regel `draftLaufzeit`: die Vertragslänge wird beim Pick gewählt (Chips 1 bis 5 Saisons). */
  laufzeitWahl: boolean;
  /** Regel `draftVerhandlung`: jeder eigene Pick läuft durch den Verhandlungstisch. */
  verhandlung: boolean;
  /** Eigene Verträge je Endsaison (Index 0 = endet nach der laufenden Saison), für „Verträge enden nach“. */
  meineVertragsEnden: number[];
  /** Nummer der laufenden Saison. */
  saisonNummer: number;
  ansicht: LigaDraftAnsicht;
  hintergrund: boolean;
  /** Freie Spieler des Bretts (Feed minus gebuchte Picks), mit Scouting-Sicht. */
  zeilen: DraftZeile[];
  zeilenById: Map<string, DraftZeile>;
  feedBusy: boolean;
  feedFehler: string | null;
  /** Die erste Seite des Spielerfelds steht, der Rest (alle freien Spieler) kommt noch. */
  feedNachladen?: boolean;
  /** Scout-Note und Urteil je gesichtetem Spieler wie in der Scout-Mappe; `null`/fehlt = Spielstand ohne Scout-Kraft. */
  scoutNoten?: Map<string, DraftScoutNote> | null;
  /** Alter in Jahren (immer sichtbar, auch ungescoutet); `null` ohne Lebenslauf. */
  alterVon?: (playerId: string) => number | null;
  nebelAus: boolean;
  /** Stufenfarbe (Chris, 07.12.): Liga-Skala je Spalte, aus den wahren Werten aller Spieler (`lib/foundation/stufen-farbe.ts`). */
  stufenSchwellen: StufenSchwellen;
  /** Hover-Satz zur Farbe von POW bis SOC; fehlt, solange es noch kein Liga-Feld gibt. */
  bereichTip?: string;
  /** Bereich und Startplätze je Disziplin laut Spielplan, für die 20er-Übersicht beim gewählten Spieler. */
  disziplinInfo?: Record<string, { kategorie: string; plaetze: number }>;
  disziplin: string;
  setDisziplin: (id: string) => void;
  wappen: (teamId: string) => string | null;
  portrait: (playerId: string) => string | null;
  figur: (playerId: string) => string | null;
  teamName: (teamId: string) => string;
  teamKuerzel: (teamId: string) => string;
  /** Wunschliste (Spieler-Ids) und Umschalter aus dem Scouting. */
  wunsch: Set<string>;
  toggleWunsch: (item: DraftZeile["item"]) => void;
  /** Nimmt einen Spieler von der Merkliste, auch wenn er nicht mehr im Brett steht. */
  streicheWunsch: (playerId: string) => void;
  /** Öffnet das Spielerprofil (Kurzprofil-Drawer) über der Draft-Seite — verlässt den Draft nicht. */
  profil: (playerId: string) => void;
  /** Budget verschieben (Regler „Transfer ↔ Gehalt“): schreibt über den Finanz-Schreibweg und lädt die Sicht neu. `undefined`: nur Ansicht. */
  umschichten?: (betrag: number) => Promise<{ ok: boolean; meldung: string }>;
  spielerName: (playerId: string) => string;
  /** Kaderstärke je Disziplin mit Liga-Rang des eigenen Teams (live, `draft-liga.ts`); `null` ohne eigenes Team. */
  raenge: DraftKaderZeile[] | null;
  /** Eigene Spieler (inkl. Picks, die der Spielstand noch nicht kennt) für „Mein Kader in ⟨Disziplin⟩“. */
  meinKader: DraftMeinKaderSpieler[];
  /** Wen kennt ein Spieler aus meinem Kader (sichtbare Einträge je Spieler-Id); `null` ohne Beziehungsstand. */
  bekannte: Map<string, Bekannter[]> | null;
  /** Kartenfarben-Lage (Liga-Ø und freie gute Spieler je Farbe), `null` ohne eigenes Team. */
  kartenfarbenLage: KartenfarbenLage | null;
  /** Vorbereitete Kaderrechnung des eigenen Teams (live mit allen Picks) für „Wirkung auf deinen Kader“; `null` ohne eigenes Team. */
  vorbereitung: TeamVorbereitung | null;
  wahl: string | null;
  /** `wahl` ist nur die Vormerkung aus dem Vorschlag des GM; der Mensch hat noch nichts selbst gewählt. */
  wahlIstVorschlag?: boolean;
  setWahl: (playerId: string | null) => void;
  /** Klickregel (UX 19.11.): 1. Klick wählt aus, Klick auf das Ausgewählte öffnet das Profil; Vergebenes öffnet sofort das Profil. */
  klick: (playerId: string) => void;
  /** Vertragsfenster direkt aus der Liste (Chris, 01.01.). */
  verhandeln?: (playerId: string) => void;
  /** Name = Abkürzung: wählt aus (wenn noch frei) und öffnet das Profil. */
  nameKlick: (playerId: string) => void;
  schau: string | null;
  setSchau: (teamId: string | null) => void;
};
