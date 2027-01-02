import type { ReactNode } from "react";
import type { WertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";
import type { LegacyLineupFocusV2BoardProps } from "@/lib/lineups/legacy-lineup-board-props";
import type { LineupRosterShortfall } from "@/lib/lineups/lineup-roster-shortfall";
import type { LegacyLineupPreviewResult, LegacyLineupScoreResult } from "@/lib/lineups/legacy-lineup-types";
import type { MatchdayIntensityStage } from "@/lib/lineups/matchday-slot-roles";
import type { LineupKulisseAnzeige } from "@/lib/lineups/lineup-kulisse";

/** Was der Client an die Einsatzliste (Taktik-Seite) übergibt. */
type NlCandidateEntry = LegacyLineupFocusV2BoardProps["candidateGroups"][number]["entries"][number];
type NlBestSlotEntry = { slotKey: string; disciplineSide: "d1" | "d2"; slotIndex: number; projectedScore: number | null; projectedDelta: number | null; fitSummary: string };

/**
 * Formkarten-Direktzuweisung pro Diszi (Feature): der Client liefert je Seite die
 * bereits gefilterten/formatierten Kartenoptionen (primär/sekundär) plus die aktuelle
 * Auswahl. Die Einsatzliste rendert daraus zwei kompakte Dropdowns und ruft
 * `onAssignDisciplineFormCard` — die Persistenz (Formplan + Modifier-Sync) liegt beim Client.
 */
type NlFormCardAreaColor = "red" | "green" | "blue" | "yellow";
type NlFormCardChoice = { id: string; label: string; color?: NlFormCardAreaColor | null };

type NlDisciplineFormCardControl = {
  disciplineId: string | null;
  colorLabel: string | null;
  primarySelectedId: string | null;
  secondarySelectedId: string | null;
  primaryOptions: NlFormCardChoice[];
  secondaryOptions: NlFormCardChoice[];
};

/**
 * Team-Power-Auswahl je Disziplin. Der Client liefert die bereits gefilterte,
 * sortierte und beschriftete Optionsliste (Effekt · Bereich · Prozent · Fit ·
 * Ladungen · Quelle) sowie eine Kurzfassung der aktuellen Auswahl — die
 * Einsatzliste rendert daraus nur noch das Dropdown und meldet die Wahl über
 * `onAssignTeamPower` zurück. Eine Power kann pro Spieltag nur EINMAL gesetzt
 * werden; die Sperre der bereits in der anderen Diszi belegten Power steckt
 * schon in der gelieferten Optionsliste.
 */
type NlTeamPowerChoice = { id: string; label: string; isDebuff: boolean; isOffFit: boolean };
type NlDisciplineTeamPowerControl = {
  disciplineId: string | null;
  selectedId: string | null;
  options: NlTeamPowerChoice[];
  /** Beschriftung der Leer-Option — nennt bei leerer Liste auch den Grund. */
  emptyLabel: string;
  /** Tooltip des Selects (Quelle + Grund, bei Read-Only zusätzlich die Sperre). */
  title: string;
  /** Kurzfassung der gewählten Power (Wirkung · Fit · Ladungen), sonst `null`. */
  selectedSummary: string | null;
  sourceLabel: string | null;
};

export type EinsatzlisteProps = Pick<
  LegacyLineupFocusV2BoardProps,
  | "context"
  | "slots"
  | "selections"
  | "activeSlotKey"
  | "nextOpenSlotKey"
  | "onActiveSlotChange"
  | "rosterCardByActivePlayerId"
  | "slotCandidateSummaryByKey"
  | "slotPreviewByKey"
  | "slotRoleByKey"
  | "slotIssuesByKey"
  | "candidateGroups"
  | "candidateTab"
  | "onCandidateTabChange"
  | "playerBestSlotSummaryByActivePlayerId"
  | "captains"
  | "captainSelectEntriesBySide"
  | "captainInfoBySide"
  | "captainDraftRemaining"
  | "captainSeasonUsedWithDraft"
  | "captainSeasonLimit"
  | "onUpdateCaptain"
  | "lineupMeta"
  | "d1Rank"
  | "d2Rank"
  | "getSelectedOptionMeta"
  | "onAssignPlayer"
  | "assignPulse"
  | "onClearSlot"
  | "onOpenPlayer"
  | "isReadOnly"
  | "isBusy"
  | "matchdayPreviewCards"
  | "lineupFlowSummary"
  | "lineupSaveCta"
  | "lineupReadyToSave"
  | "lineupFinishItems"
  | "formatProjectedMetricWindow"
  | "onFocusNextOpenSlot"
  | "onAutoFillOpenSlots"
  | "onSaveDraft"
  | "getDisciplineIntensity"
  | "onUpdateDisciplineIntensity"
  | "playerFilter"
  | "onPlayerFilterChange"
  | "controlsSlot"
  | "arenaReady"
  | "onNavigateArena"
  | "onOpenTeamForderungen"
  | "onOpenTeam"
  | "onOpenNachDemSpieltag"
  | "disciplineTacticPreviewBySide"
> & {
  /** Die Abgabe (PUT der Einsatzliste) laeuft gerade — Sofort-Rueckmeldung am Abgabe-Knopf. */
  isSavingLineup?: boolean;
  /** Abgegeben oder gewertet: die Ansicht darf nichts mehr ändern (die Handler im Client sperren ohnehin). */
  abgabeFest?: boolean;
  /**
   * Mehrere Plaetze in einem Schritt neu belegen (nur die moderne Einsatzliste nutzt das; die
   * klassische ignoriert es). Slot -> activePlayerId, "" = leer. Der Client prueft jede Belegung
   * mit derselben Sperrlogik wie `updateSelection` und legt einen Undo-Punkt an.
   */
  onApplyAssignments?: (nextSelections: Record<string, string>, label: string, detail: string) => void;
  /** „Beste Aufstellung“ gedrückt: fällige Pflichtkarten mitlegen. */
  onBesteAufstellung?: () => void;
  /** Slot, der gerade real zugewiesen wurde (Client-State, ~900ms Lebenszeit). */
  recentlyAssignedSlotKey: string | null;
  /** Undo-Snapshot-Metadaten aus dem Client (null = nichts rückgängig zu machen). */
  undoInfo: { label: string; detail: string } | null;
  onUndo: () => void;
  /** Letzte Statusmeldung des Clients (Save-Feedback etc.). */
  statusMessage: string;
  errors: string[];
  /**
   * Kader kleiner als die Plätze dieses Spieltags (null = alles deckbar). Ohne diesen
   * Hinweis lief die Kandidatenliste irgendwann leer und sagte nur "Keine Kandidaten" —
   * gemeldet als "spieler können nichtmehr in disziplinen eingesetzt werden".
   */
  rosterShortfall?: LineupRosterShortfall | null;
  /**
   * GEGNER DES SPIELTAGS (11.11., Chris: "man sollte auch in der Einsatzliste sehen, wer die Gegner
   * am aktuellen Spieltag sind"). Je Disziplin-Slot die Vierergruppe bzw. der Duell-Gegner aus dem
   * Spielplan (`getSpieltagsGegnerFuerTeam`, dieselbe Quelle wie Resolve). Leer/null = nichts zeigen.
   */
  spieltagsGegner?: Array<{ disciplineSide: "d1" | "d2"; displayName: string; art: "pod" | "duell"; gegnerNamen: string[]; gegnerTeamIds?: string[] }> | null;
  /**
   * STRATEGIE-VORLAGEN (Pilot Wettessen, 17.11., docs/design/strategie-templates-16-11.md 4.1): die
   * Spielweise je Disziplin-Seite. Nur gesetzt, wenn die Flagge `OLY_STRATEGIE_VORLAGEN` an ist —
   * fehlen beide Props, gibt es keine Zeile „Spielweise" (Standard). `null` = neutral.
   */
  getDisciplineStrategie?: (disciplineSide: "d1" | "d2") => string | null;
  onUpdateDisciplineStrategie?: (disciplineSide: "d1" | "d2", strategie: string | null) => void;
  /**
   * BREAKING-WAFFENFOLGE (22.11., lib/lineups/breaking-waffen.ts): je Spieler eine Waffe je eigenem Gang. `spieler` liefert die
   * gesetzten Spieler der Seite in Slot-Reihenfolge (= Wechselreihenfolge), `folge` die gesetzte Waffenfolge, `setze` schreibt
   * einen Eintrag (`null` = die KI waehlt). Fehlt die Prop, gibt es keinen Waffenblock.
   */
  breakingWaffen?: {
    /** Nur im Tag-Team-Format gesetzt (`breakingFormatFuer(...) === "tagteam"`); im alten Gauntlet gibt es keine Waffenwahl. */
    aktiv: boolean;
    spieler: (disciplineSide: "d1" | "d2") => Array<{ activePlayerId: string; name: string; slotNr: number }>;
    folge: (disciplineSide: "d1" | "d2", activePlayerId: string) => Array<string | null>;
    setze: (disciplineSide: "d1" | "d2", activePlayerId: string, gang: number, waffe: string | null) => void;
  };
  /**
   * ANWEISUNGEN (23.12., lib/lineups/anweisungen.ts): je Spieler eine von vier Anweisungen fuer TDM und Zeitfahren, `null` = automatisch
   * (nach Rolle und Persoenlichkeit). `aktiv` nur unter dem Stempel `charakterAnweisungen`. Fehlt die Prop, gibt es keinen Block.
   */
  /** ROLLEN-BILDSCHIRM (02.01., app/foundation/rollen): Knopf beim Time-Trial-Block; `null`, wenn es keine Rollen gibt. */
  rollenKnopf?: (disciplineSide: "d1" | "d2") => ReactNode;
  anweisungen?: {
    aktiv: boolean;
    spieler: (disciplineSide: "d1" | "d2") => Array<{ activePlayerId: string; name: string; slotNr: number }>;
    wahl: (disciplineSide: "d1" | "d2", activePlayerId: string) => string | null;
    setze: (disciplineSide: "d1" | "d2", activePlayerId: string, anweisung: string | null) => void;
  };
  /**
   * Letztes Preview-Ergebnis des Clients (derselbe Feed, den die klassische
   * Einsatzliste für ihren Scoreboard-Reveal nutzt). Treibt die Resolve-Show —
   * null/nicht-ok => Show wird gar nicht angeboten (progressive Enhancement).
   */
  resolvePreview: LegacyLineupPreviewResult | null;
  /**
   * Formkarten-Direktzuweisung je Diszi (optional, additiv). Ist die Prop gesetzt,
   * zeigt jede Disziplin zwei Dropdowns (primäre/sekundäre Formkarte). Fehlt sie
   * (z. B. Read-Only-Kontexte ohne Formkarten), bleibt die Ansicht unverändert.
   */
  formCardControlsBySide?: { d1: NlDisciplineFormCardControl; d2: NlDisciplineFormCardControl } | null;
  /** Minuskarten-Frist (22.12.): ab wann jedes Mal eine liegen muss; `pflicht` = schon heute. */
  minuskarten?: { hinweis: string; pflicht: boolean } | null;
  onAssignDisciplineFormCard?: (
    side: "d1" | "d2",
    slot: "primary" | "secondary",
    cardId: string | null,
    disciplineId: string | null,
  ) => void;
  /** Pro Seite: läuft gerade ein Formplan-Save (Dropdowns kurz deaktivieren). */
  formCardSavePendingSide?: { d1: boolean; d2: boolean } | null;
  /**
   * STAFFEL O7 „Eingespielte Paare" (optional, additiv): gemeinsame Staffel-Spiele je
   * Geber>Nehmer-Paar (`"geberSpielerId>nehmerSpielerId"`) VOR diesem Spieltag, aus dem
   * Paar-Zähler des Spielstands (lib/season/staffel-wechsel-paar-bonus-service.ts). Die Ansicht
   * zeigt am NEHMER-Slot ein kleines Badge, solange das Paar in der aktuellen Auswahl direkt
   * benachbart steht (Slot-Reihenfolge = Bein-Reihenfolge). Fehlt die Prop (kein
   * Staffel-Spieltag, keine Paar-Geschichte), bleibt die Ansicht unverändert.
   */
  staffelPairGamesByKey?: Record<string, number> | null;
  /**
   * OBERFLAECHEN-EFFEKTE (optional, additiv; lib/lineups/lineup-kulisse.ts): je Disziplin-Seite
   * der Platz, auf dem gespielt wird, und je Spieler (Schluessel Player.id) die Tendenz
   * `++ / + / 0 / - / --`. Nur gesetzt, wo die Arena den Effekt wirklich rechnet (Battle-Modus,
   * Disziplin mit Kulissen-Profil). Fehlt die Prop, bleibt die Ansicht unveraendert.
   */
  kulisseBySide?: { d1: LineupKulisseAnzeige | null; d2: LineupKulisseAnzeige | null } | null;
  /**
   * WERTUNGSMODUS (28.11., lib/resolve/wertungs-modus.ts, Chris: „das muss auch in der einsatzliste klar sein ob eine diszi team
   * score hat oder solo score 1v1"): je Disziplin-Seite Marke, Erklaerung und Remis-Hinweis. Fehlt die Prop oder ist die Seite
   * `null` (Vierer-Pod), zeigt die Ansicht nichts Neues.
   */
  wertungsModusBySide?: { d1: WertungsModusAnzeige | null; d2: WertungsModusAnzeige | null } | null;
  /**
   * Team-Power-Auswahl je Diszi (optional, additiv). Fehlt die Prop, bleibt die
   * Ansicht unverändert — dieselbe Konvention wie bei den Formkarten.
   */
  teamPowerControlsBySide?: { d1: NlDisciplineTeamPowerControl; d2: NlDisciplineTeamPowerControl } | null;
  onAssignTeamPower?: (side: "d1" | "d2", powerId: string | null) => void;
  /**
   * Bandbreite (low/high) der Disziplin-Projektion je Intensitätsstufe — passend
   * zu den Punktwerten aus `disciplineTacticPreviewBySide`. Quelle: dieselbe
   * Projektionsfunktion, aufsummiert über die Slots der Seite (s. Client-Memo
   * `focusV2DisciplineTacticRangeBySide`). Fehlt die Prop, zeigt der Header nur
   * die Punktwerte wie bisher.
   */
  disciplineTacticRangeBySide?: Record<
    "d1" | "d2",
    Record<MatchdayIntensityStage, { low: number; high: number } | null>
  > | null;
  /**
   * Zusatzfelder derselben Preview-Karte, die der Board-Typ nicht listet: die
   * bereits im Client berechneten Disziplin-Summen (Punkt + Bandbreite). Werden
   * per Intersection ergänzt, damit das HUD die erwarteten Punkte je Disziplin
   * ausweisen kann, ohne den v2-Board-Vertrag zu ändern.
   */
  matchdayPreviewCards: {
    d1Projected: number | null;
    d2Projected: number | null;
    d1RangeLow: number | null;
    d1RangeHigh: number | null;
    d2RangeLow: number | null;
    d2RangeHigh: number | null;
  };
};

/* --- Format-Helfer (lokal, präsentational) --------------------------- */
