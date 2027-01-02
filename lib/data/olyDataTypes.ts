import type { HandgeldInfo } from "@/lib/contracts/handgeld";
import type { Werbeklausel } from "@/lib/marketing/marketing-modell";
import type { AusruestungRegelStempel, AusruestungSpielstand } from "@/lib/ausruestung/ausruestung-typen";
import type { ArenaRegelStempel, ArenaTeamStand } from "@/lib/arena/arena-typen";
import type { MedaillenRegelStempel, MedaillenVergabe } from "@/lib/medaillen/medaillen-typen";
import type { ErinnerungsFoto } from "@/lib/feier/feier-typen";
import type { FeierRegelStempel } from "@/lib/feier/feier-regel";
import type { AwardsRegelStempel, AwardsVergabe } from "@/lib/awards/awards-typen";
import type { SponsorRegelStempel, SponsorSterneProfil, SponsorTopfVertrag } from "@/lib/sponsors/sponsor-topf-typen";
import type { ErgebnisAnzeigeZahl } from "@/lib/resolve/ergebnis-anzeige-typen";
import type { SeasonGuvPosten } from "@/lib/finance/season-end-guv";
import type { LeagueTier } from "@/lib/season/league-split";
import type { ArenaReplayDisziplin } from "@/lib/foundation/battle-arena/arena-replay-umschlag";
// `import type` -- rein typseitig, erzeugt keine Laufzeit-Zirkularitaet trotz des
// Rueckimports von GameState/Player aus dieser Datei in arena-headless-runner.ts (s. dort).
import type { ArenaMomentEintrag } from "@/lib/battle/arena-headless-runner";
// Nur ein Typ-Import: zur Laufzeit bleibt davon nichts, der Zirkel ist also keiner. Derselbe
// Grund gilt fuer `ArenaAusfall` -- s. dort fuer die Begruendung des Rueckimports.
import type { ArenaAusfall } from "@/lib/resolve/legacy-matchday-resolve-types";
import type { FoundationSeasonHistoryEntry } from "@/lib/persistence/foundation-season-history-projection";
import type { FoundationFieldRaceProjection } from "@/lib/persistence/foundation-field-race-projection";

export type DisciplineCategory =
  | "power"
  | "speed"
  | "mental"
  | "social";

export type TeamArchetype = "balanced" | "sprinter_factory" | "powerhouse" | "youth_focus" | "value_hunter";

export type ContractStatus =
  | "active"
  | "expiring"
  | "renewal_pending"
  | "out_of_contract"
  | "released"
  | "free_agent";

export type TransferListingStatus = "open" | "pending" | "closed";
export type ContractShape = "balanced" | "front_loaded" | "back_loaded";
export type GamePhase =
  | "season_active"
  | "season_completed"
  | "season_review"
  | "season_rewards"
  | "player_development"
  // Karriereenden (21.12.): Uebersicht, wer die Karriere beendet und wer als Wiedergeburt zurueckkommt. Liegt zwischen Entwicklung und Training/Ziele.
  | "karriereenden"
  // Die Station des SAISONENDES (Training/Ziele, nach der Spielerentwicklung). Hiess bis 0.4.11
  // ebenfalls `preseason_management` — derselbe Name wie der frische Spielaufbau, obwohl es der
  // gegenteilige Zeitpunkt ist. Aus dieser Doppeldeutigkeit sind zwei Fehler entstanden (der
  // Setup-Draft feuerte am Saisonende erneut, Client wie Server). Deshalb ein eigener Name.
  | "season_end_management"
  // Nur noch der FRISCHE Aufbau vor dem allerersten Spieltag. Neue Spiele legt
  // `new-game-setup-service` in `season_active` an; diese Phase tragen nur noch Altstaende.
  | "preseason_management"
  | "transfer_sell_phase"
  | "transfer_buy_phase"
  | "lineup_setup"
  | "next_season_ready";

export type SeasonTransitionState = {
  transitionId: string;
  fromSeasonId: string;
  toSeasonId: string;
  currentStep: string;
  status: "idle" | "preview" | "applying" | "applied" | "failed";
  completedSteps: string[];
  warnings: string[];
  errors: string[];
  createdAt: string;
  appliedAt?: string;
  /**
   * Saison-Id, fuer die die Saisonende-Entwicklung bereits WIRKLICH auf die Attribute geschrieben
   * wurde (verhandlung-/saisonende-Ablauf).
   *
   * GEMELDET: „Kannst du dafuer sorgen, dass nach MD10 bevor man verkaufen kann die
   * Trainingsupgrades der spieler schon durch laufen und die neuen Marktwerte dann verfuegbar
   * sind? erst DANN darf wirklich verkauft werden."
   *
   * Genau das ging vorher nicht: der Schritt „Spielerentwicklung" schaltete nur die Phase weiter
   * („preview_only_no_attribute_writes"), gerechnet wurde erst beim Start der NEUEN Saison — also
   * hinter dem Transferfenster. Man verkaufte zu Marktwerten, die der Spieler schon nicht mehr
   * hatte. Jetzt schreibt der Schritt selbst, und dieser Marker verhindert, dass die Entwicklung
   * beim Saisonstart ein zweites Mal laeuft.
   */
  progressionAppliedForSeasonId?: string | null;
  /**
   * Saison-Id, fuer die die KI-Verkaeufe des Saisonendes bereits gelaufen sind.
   *
   * Derselbe Zweck wie `progressionAppliedForSeasonId` eine Zeile darueber, und aus demselben
   * Grund noetig: der Schritt „Verkaeufe" schreibt jetzt selbst, also muss er sich merken, dass er
   * fertig ist. Ohne den Marker verkauft die KI bei jedem erneuten Durchlauf der Station ein
   * weiteres Mal Spieler — und ein Klick zurueck und wieder vor wuerde Kader leerraeumen.
   */
  aiSeasonEndSellsAppliedForSeasonId?: string | null;
};

export type ScenarioType =
  | "fresh_start"
  | "new_game"
  | "ai_redraft_test"
  | "season1_simulation"
  | "season1_completed"
  | "season_transition_test"
  | "season2_start"
  | "live_feature_test"
  | "sandbox_multiseason_test"
  | "manager_multiplayer_test"
  | "sandbox_snapshot"
  /**
   * Der dedizierte, schreibgeschuetzte Spielstand fuer den CI-Gameplay-Smoke
   * (`scripts/ensure-ci-gameplay-smoke-save.ts`).
   *
   * Das Skript benutzte diesen Wert seit jeher, nur stand er nie in der Union. Folge: der Vergleich
   * `save.scenarioMeta?.scenarioType === SMOKE_SCENARIO_TYPE`, mit dem es einen BESTEHENDEN
   * Smoke-Save wiederfinden will, verglich zwei Typen ohne Schnittmenge — er konnte nie wahr werden.
   * Das Skript legte deshalb bei JEDEM CI-Lauf einen neuen Smoke-Save an, statt den vorhandenen
   * wiederzuverwenden. Zur Laufzeit faellt das nicht auf, weil `tsx` nicht typprueft.
   */
  | "gameplay_smoke_readonly";

/**
 * Der Spielmodus eines Saves (docs/design/battle-mode-spielmodus-plan.md, Abschnitt 2.1) — ein
 * Save-Fakt, bei Anlage entschieden, danach nie mehr geaendert. `"manager"` ist der heutige Zustand
 * (32 Teams, ein Rangraum, PPS-Formel), `"battle"` aktiviert den bereits gebauten Liga-Split-Stack
 * (Fixtures, liga-lokales Scoring, Sponsor-/Gebaeude-Rabatt) plus, in spaeteren PRs, echte
 * Arena-Ergebnisse fuer Basketball. Fehlt das Feld (jeder Save vor diesem Feature), gilt "manager" —
 * siehe `resolveGameMode()` in lib/season/game-mode.ts, der EINZIGEN Quelle fuer dieses Fallback.
 */
export type GameMode = "manager" | "battle";

export type ScenarioMeta = {
  scenarioType: ScenarioType;
  label: string;
  description?: string;
  /** Siehe {@link GameMode}. Fehlt bei jedem Save vor diesem Feature -> Fallback "manager". */
  gameMode?: GameMode;
  saveCategory?: "manual" | "autosave" | "pre-deploy" | "pre-season" | "post-season" | "emergency" | "recovery";
  // PAKET 2 (docs/MULTIPLAYER_MODI_1V1_2V2_PLAN.md, E4): "online_1v1"/"online_2v2" ergaenzt, damit
  // ein 1+1-/2+2-Raum sein eigenes `FoundationSaveModePreset` (lib/persistence/foundation-save-mode.ts)
  // ueberhaupt tragen kann. FUND: diese Werte-Liste steht literal an VIER Stellen dupliziert
  // (hier x2, lib/persistence/types.ts, lib/game/new-game-setup-service.ts `NewGamePresetId`,
  // lib/foundation/tabs/foundation-page-types.ts `NewGamePresetId`) statt an einer -- eine
  // bestehende Verletzung der Hausregel "eine Quelle pro Groesse", die NICHT aus diesem Paket
  // stammt. Sie hier zu vereinheitlichen war nicht Teil des Auftrags (die zwei `NewGamePresetId`-
  // Stellen gehoeren zum getrennten Solo-"Neues Spiel"-Wizard-System, siehe Kommentar an
  // `createRoomCoopSave`s Aufruf in room-store.ts) -- nur die zwei fuer Paket 2 tatsaechlich
  // benoetigten Stellen (hier und lib/persistence/types.ts) wurden ergaenzt.
  saveMode?: "solo_1" | "solo_2" | "solo_4" | "online_1v1" | "online_2v2" | "online_4v4" | "custom";
  /**
   * Fog of War des Transfermarkts (Chris, 18.11.): `true` schaltet den Scouting-Nebel ganz aus, alle Werte erscheinen
   * exakt und werden danach sortiert (Test und Spielbeginn). Fehlt das Feld, ist der Nebel AN (Standard). Gelesen von
   * `lib/market/transfermarkt-nebel-einstellung.ts`.
   */
  scoutingNebelAus?: boolean;
  newGamePresetId?: "solo_1" | "solo_2" | "solo_4" | "online_1v1" | "online_2v2" | "online_4v4" | "custom";
  humanControlledTeamCount?: number;
  /** Teams im Spielstand beim Anlegen (32 im bisherigen Spiel, 40 im Liga-Format 40, `lib/season/liga-format.ts`); fehlt bei alten Staenden. */
  teamCount?: number;
  createdAt: string;
  sourceSaveId?: string;
  isStableTestPoint?: boolean;
  allowTestWrites?: boolean;
  containsFinalStandings?: boolean;
  containsSeasonHistory?: boolean;
  activeSeasonId?: string;
  activeMatchday?: number;
  gamePhase?: string;
  roomId?: string;
  roomCode?: string;
  roomParticipants?: Array<{
    participantId: string;
    userId: string;
    displayName: string;
    role: "host" | "player" | "spectator";
    connectionStatus: "online" | "offline" | "reconnecting";
    controlledTeamIds: string[];
    readyState: "not_ready" | "ready" | "waiting";
    lastSeenAt: string;
  }>;
  teamOwnership?: Array<{
    teamId: string;
    controllerType: "human" | "ai" | "passive";
    userId?: string;
    participantId?: string;
    ownerDisplayName?: string;
  }>;
};

export type GameInboxCategory =
  | "task"
  | "warning"
  | "news"
  | "result"
  | "finance"
  | "transfer"
  | "training"
  | "contract"
  | "facility"
  | "sponsor";

export type GameInboxSeverity = "info" | "warning" | "critical";
export type GameInboxStatus = "open" | "done" | "dismissed";

/** Interesse-Stufe einer KI-Merkliste: 1 = beobachtet, 2 = interessiert, 3 = Wunschziel. */
export type KiMerklisteStufe = 1 | 2 | 3;

/** Zusatz an einem Wunschlisten-Eintrag eines KI-Teams: dieselben Felder wie `KiMerklisteEintrag` ohne `playerId`. */
export type KiWunschMeta = Omit<KiMerklisteEintrag, "playerId">;

export type KiMerklisteEintrag = {
  playerId: string;
  /** Team, dem der Spieler beim letzten Abgleich gehoerte; `null` = freier Spieler des Transfermarkts. */
  besitzerTeamId: string | null;
  stufe: KiMerklisteStufe;
  /** Vorsprung des Kaufnutzens vor dem Stop-Nutzen (Rangfolge, nicht anzeigen). */
  vorsprung: number;
  /** Disziplin, in der der Spieler dem Team am meisten bringen wuerde (Bedarf x Wert). */
  disziplinId: string | null;
  /** Wie viele Spieler des KI-Teams diese Disziplin bereits solide (> 60) abdecken. */
  abgedeckt: number;
  /** Spieltag, an dem der Spieler auf die Liste kam (bleibt, solange er drauf steht). */
  seit: string | null;
  /** Letzter Abgleich. */
  stand: string | null;
};

/**
 * KLUB_PLAN (27.12., `lib/ai/klub-plan.ts`, Doku `docs/regeln/klub-plan.md`): der Plan EINES KI-Klubs. Geheim: verlaesst den Server nie (`nebel-kasse-filter.ts`).
 * Betraege der Geldtoepfe werden live gerechnet (`klubPlanToepfeFuer`), gespeichert ist nur die Aufteilung (`anteile`).
 */
export type KlubPlanZiel = "titel" | "aufstieg" | "mitte" | "klassenerhalt" | "umbau";
export type KlubPlanUrteil = "halten" | "verlaengern" | "abgeben" | "offen";
export type KlubPlanWeg = "kasse" | "raten" | "erst_verkaufen" | "vertragsende" | "sommer";
export type KlubPlanBauFokus = "reha" | "training" | "scouting" | "arena";

export type KlubPlanSchwaeche = {
  disciplineId: string;
  /** Erreichbare Punkte: so viele Punkte mehr bringt ein besserer Spieler in den offenen Duellen (Erwartungswert). */
  punkte: number;
  duelle: number;
  /** Disziplinrang des Klubs in seiner Liga. */
  rang: number;
};

/** Nur Spieler mit einem Urteil stehen hier; alle anderen des Kaders sind „offen“. */
export type KlubPlanKaderZeile = {
  playerId: string;
  urteil: Exclude<KlubPlanUrteil, "offen">;
  grund: "kern" | "stamm" | "talent" | "schwaeche" | "fehlkauf" | "sitzt" | "alt" | "entbehrlich" | "geld" | "linie";
  /** Nur bei „abgeben“: darunter gibt er ihn nicht her (C). */
  mindestpreis?: number;
};

export type KlubPlanWunsch = {
  playerId: string;
  /** `null` = vertragslos. */
  besitzerTeamId: string | null;
  /** Die Schwaeche, die er loest; `null` = allgemeine Verstaerkung. */
  disciplineId: string | null;
  hoechstpreis: number;
  /** Spieltag, an dem der Spieler auf die Liste kam. */
  seit: string | null;
  weg: KlubPlanWeg;
  /** Auf der Liste, weil er zu den besten bezahlbaren gehört, nicht wegen einer Lücke. */
  star?: true;
};

export type KlubPlan = {
  seasonId: string;
  matchdayId: string | null;
  /** In dieser Saison schon erledigte Anlaesse (fester Zeitpunkt oder Ereignis). */
  anlaesse: string[];
  ziel: KlubPlanZiel;
  anteile: { verlaengern: number; kaufen: number; bauen: number };
  kaderZiel: number;
  bauFokus: KlubPlanBauFokus;
  schwaechen: KlubPlanSchwaeche[];
  kader: KlubPlanKaderZeile[];
  wuensche: KlubPlanWunsch[];
  /** Merker fuer die Ereignis-Anlaesse: feste Einnahmen, verletzte Kernspieler, Manager (GM-Id), Kasse unter Reserve. */
  merker: { einnahmen: number; verletzt: string[]; manager?: string | null; knapp: boolean };
};

/** KB1a (19.12.): ein Gebot eines KI-Teams auf einen Spieler eines fremden Teams, gerechnet im Fenster-/Spieltagsabschluss. Noch keine Buchung. */
export type KiGebot = {
  teamId: string;
  playerId: string;
  besitzerTeamId: string;
  /** Was der Käufer zahlen würde (C). */
  betrag: number;
  richtpreis: number;
  marktwert: number;
  /** Zahlungsbereitschaft des Käufers (C), `betrag` liegt darunter oder gleich. */
  zahlungsbereitschaft: number;
  /** 0 bis 1, Wissensstufe / 5; 1 ohne Nebel. */
  wissensgrad: number;
  /** Höchstes Gebot der Mitbieter, `null` allein. */
  zweitesGebot: number | null;
  mitbieter: number;
  stufe: number | null;
  /** Disziplin mit dem größten Nutzen für den Käufer. */
  disziplinId: string | null;
  stand: string | null;
  /** KB1b (19.12., Stempel kaeuferVerfuegbarkeit): Verfügbarkeit des Spielers beim Verkäufer, Abgabedruck des Verkäufers (0 bis 1), Gelegenheitskauf, Ersatz-Deckel. */
  verfuegbarkeit?: "zu-haben" | "aufpreis" | "nicht-zu-haben" | null;
  gelistet?: boolean;
  /** Eine KI mit Abgabedruck über 0,5 listet ihn selbst (die Transferliste TL1 übernimmt das später). */
  listeAuto?: boolean;
  abgabedruck?: number;
  verfuegbarkeitGrund?: string | null;
  /** Der Richtpreis ohne Verfügbarkeit (P1a). */
  richtpreisNormal?: number;
  gelegenheit?: boolean;
  /** Obergrenze durch die beste Alternative, nur wenn eine Alternative den Deckel gesetzt hat. */
  ersatzGrenze?: number | null;
  /** KI-TAUSCH (21.12., lib/ai/ki-tausch.ts): der eigene Spieler, der fuer dieses Gebot geht, weil der Gehaltsrahmen sonst nicht reicht. */
  tauschAbgangPlayerId?: string | null;
  /** NACHLEGEN: Gehaltsfaktor, mit dem ein reicher KI-Klub ihn ueberzeugt (ohne Feld: das normale Angebot). */
  gehaltFaktor?: number;
  /** MEHR_WECHSEL: Gebot klar ueber Marktwert (reicher Klub); der KI-Kaeufer eroeffnet gleich mit diesem Betrag. */
  ueberWert?: boolean;
  /** KI_KLUB_WISSEN: Faktor unter 1 auf das erste Gebot, wenn der Klub den Preis nicht genau kennt. */
  eroeffnungFaktor?: number;
  /** KI_KLUB_WISSEN: bis zu diesem Preis (C) legt er nach, wenn die Forderung des Verkaeufers zeigt, dass er zu niedrig geschaetzt hat. */
  lernGrenze?: number;
};

export type GameInboxItem = {
  itemId: string;
  saveId: string;
  seasonId: string;
  matchday?: number | string | null;
  teamId?: string | null;
  playerId?: string | null;
  category: GameInboxCategory;
  severity: GameInboxSeverity;
  title: string;
  description: string;
  ctaLabel?: string | null;
  targetView: string;
  targetParams: Record<string, string | number | boolean | null>;
  status: GameInboxStatus;
  createdAt: string;
  source: string;
};

export type AiPreseasonAutomationRunRecord = {
  runId: string;
  seasonId: string;
  status: "running" | "completed" | "failed" | "skipped";
  mode: "setup_draft" | "season_market" | "none";
  startedAt: string;
  completedAt?: string | null;
  aiTeamsTotal: number;
  aiTeamsCompleted: number;
  managerActionsApplied: number;
  transferBuysApplied: number;
  transferSellsApplied: number;
  warnings: string[];
  blockingReasons: string[];
  /**
   * Optionale, kompakte Kategorie-Aufstellung (angewandt vs. blockiert) der
   * angewandten AI-Manager-Aktionen, damit ein Diagnose-UI angewandt/blockiert
   * pro Kategorie ("Training", "Gebäude", …) zeigen kann, ohne aus den rohen
   * `blockingReasons` neu abzuleiten. Rückwärtskompatibel optional: alte Records
   * ohne dieses Feld rendern weiterhin (das UI leitet dann einen Fallback ab).
   */
  actionBreakdown?: { category: string; applied: number; blocked: number }[];
  /** Lauf des Fensters zur Saisonmitte (Stempel `transferMitte`); gespeichert unter `<seasonId>@mitte`. Ohne Feld: Saisonstart-Lauf. */
  fenster?: "mitte";
};

/** Abschnitte der KI-Einkaufsrunde zur Saisonmitte, die nach einem Neustart nicht noch einmal laufen (`lib/ai/ki-mittelrunde.ts`). */
export type KiMittelRundenPhase = "manager" | "verkauf" | "schulden" | "kauf" | "nachrunde";

/** Stand der KI-Einkaufsrunde zur Saisonmitte im Spielstand: ueberlebt einen Server-Neustart mitten im Lauf. */
export type KiMittelRunde = {
  seasonId: string;
  status: "offen" | "fertig";
  /** ISO-Zeit, ab der die Runde offen ist (Spieltagsabschluss). */
  seit: string;
  /** Wie oft die Runde begonnen wurde. */
  versuche: number;
  fertigePhasen: KiMittelRundenPhase[];
  kaeufe: number;
  verkaeufe: number;
  /** Nach zu vielen gescheiterten Anlaeufen nicht mehr versucht. */
  aufgegeben?: boolean;
  /** Zaehlt jede gebuchte Stufe der Runde: ein Browser-Stand mit anderem Wert kennt die Kaeufe noch nicht (PUT in `singleplayer-state`). */
  stand?: number;
  /** Teams, deren Manager-Aktionen (Gebaeude, Training) schon gebucht sind; sie laufen beim Nachholen nicht noch einmal. */
  managerTeams?: string[];
};

export type PlayerMoraleVisibleMood = "angry" | "unhappy" | "neutral" | "happy" | "excellent";

export type PlayerMoraleContractIntent =
  | "willing_to_extend"
  | "short_term_only"
  | "demands_raise"
  | "considering_exit"
  | "refuses_extension";

export type PlayerMoraleReason = {
  reasonId: string;
  label: string;
  valueDelta: number;
  source: string;
};

export type PlayerMoraleState = {
  playerId: string;
  teamId: string;
  morale: number;
  visibleMood: PlayerMoraleVisibleMood;
  lastUpdatedSeasonId: string;
  inactiveSeasons?: number;
  reasons: PlayerMoraleReason[];
  contractIntent: PlayerMoraleContractIntent;
  /**
   * Additiv (18.11., Ansicht "Nach dem Spieltag"): der gespeicherte Wert VOR der Fortschreibung dieses
   * Spieltags. Reine Anzeige-Hilfe, geht in keine Rechnung ein. Alte Staende haben das Feld nicht.
   */
  vorher?: { morale: number; matchdayId: string };
  /** EREIGNISSE (22.12.): Anteil der Moral aus Ereignis-Briefen, der in `morale` enthalten ist (nur Spielstaende mit Stempel `ereignisse`). */
  ereignisPunkte?: number;
  /** ABSCHIED VON FREUNDEN (26.12.): Anteil der Moral aus verkauften Freunden, der in `morale` enthalten ist (Teil `freundschaft-moral`). */
  abschiedPunkte?: number;
};

/**
 * Spieler-Form (0..100, 50 neutral), Prototyp 17.11. hinter `OLY_FORM_MORAL`
 * (lib/morale/form-moral-modifikator.ts). Additiv und optional: ohne den Schalter wird das Feld
 * nie geschrieben, ältere Spielstände laden unverändert.
 */
export type PlayerFormHistoryEntry = {
  seasonId: string;
  matchdayId: string;
  /** Form nach diesem Spieltag (0..100). */
  form: number;
  /** Form davor. */
  vorher: number;
  eingesetzt: boolean;
  /** Perzentil der tatsaechlichen Leistung / der Erwartung (0..100), nur bei Einsatz in einer Disziplin mit >=3 Teilnehmern. */
  leistungPerz?: number | null;
  erwartungPerz?: number | null;
  /** Disziplin, aus der das Perzentil stammt (bei zwei Disziplinen die mit dem groesseren Abstand). */
  disziplinId?: string | null;
  /** Bremse: Erschoepfung (Punkte Abzug am Ziel) oder Verletzung (feste Punkte). */
  bremse?: { art: "erschoepfung" | "verletzung"; punkte: number } | null;
  /** Abzug durch Trainings-Ueberlastung (Regel E), Punkte > 0, sonst null. */
  ueberlastung?: number | null;
  /** Formpunkte aus der Ansprache (lib/morale/ansprache.ts). */
  ansprache?: number | null;
  /** Form-Regel v2 (28.11.): an diesem Spieltag verletzt gesperrt (Marke `w`); den Abzug traegt nur der erste Tag (`bremse`). */
  gesperrt?: boolean;
  /** FORM LENKEN (26.12.): selbst beeinflusste Punkte dieses Spieltags (s. `PlayerFormVerlaufEintrag.s`). */
  steuerung?: { l?: number; f?: number; p?: number; w?: number } | null;
};

/**
 * Gespeicherter Verlaufs-Eintrag (KOMPAKT, Review-Befund 6: lange Schluessel und Nullfelder blaehten den
 * Spielstand um ~670 KB nach zehn Spieltagen). Lesen ueber `entpackeFormVerlauf` (liefert
 * `PlayerFormHistoryEntry`). Felder ohne Wert fehlen ganz.
 */
export type PlayerFormVerlaufEintrag = {
  /** Spieltag-Id. */
  m: string;
  /** Form danach (0..100). */
  f: number;
  /** 1 = eingesetzt (fehlt = kein Einsatz). */
  e?: 1;
  /** Leistungs-Perzentil 0..100. */
  l?: number;
  /** Erwartungs-Perzentil 0..100. */
  x?: number;
  /** Disziplin des Perzentils. */
  d?: string;
  /** Bremse: a = "e" Erschoepfung / "v" Verletzung, p = Punkte. */
  b?: { a: "e" | "v"; p: number };
  /** Form davor, nur am ersten Eintrag einer Saison (sonst der Wert des Vor-Eintrags). */
  v?: number;
  /** Abzug durch Trainings-Ueberlastung (Regel E, Punkte > 0), zusaetzlich zur Bremse. */
  u?: number;
  /**
   * Form-Regel v2 (28.11., lib/resolve/form-regel.ts): 1 = an diesem Spieltag verletzt und gesperrt. Unter v2 kostet nur der ERSTE
   * gesperrte Spieltag einer Verletzung den Formabzug (`b`), die Folgetage tragen nur diese Marke.
   */
  w?: 1;
  /** Formpunkte aus der Ansprache an diesem Spieltag (lib/morale/ansprache.ts), schon in `f` enthalten. */
  g?: number;
  /** FORM LENKEN (26.12., Teil „form“): zusaetzliche Punkte; l Lieblingsdisziplin, f frisch, p Pause, w Formwoche. */
  s?: { l?: number; f?: number; p?: number; w?: number };
};

/** Ziel-Disziplin + Weg fuer das Training (Regel A). `weg` 0 = Primaerweg (Hauptattribut), 1/2 = Nebenweg. */
export type PlayerTrainingsZiel = {
  disziplinId: string;
  /** Index in die drei schwersten Matrix-Attribute der Disziplin: dieses bekommt 60 %. */
  weg: 0 | 1 | 2;
  gesetztAm?: string;
};

/**
 * Gespeicherter Trainings-Eintrag eines Spieltags (KOMPAKT wie der Form-Verlauf). Lesen ueber
 * `entpackeTrainingsVerlauf` in `lib/training/spieltag-training.ts`.
 */
export type TrainingsSpieltagEintrag = {
  /** Spieltag-Id. */
  m: string;
  /** "t" = trainiert und gebucht, "v" = verletzt (kein Zuwachs, keine Trainingslast). */
  s: "t" | "v";
  /** Ziel-Disziplin. */
  d?: string;
  /** Weg-Index (0 = Primaerweg). */
  w?: 0 | 1 | 2;
  /** Quelle des Ziels: "m" vom Manager gesetzt, "k" KI-Vorschlag. */
  q?: "m" | "k";
  /** Intensitaet. */
  i?: "leicht" | "mittel" | "hart";
  /** Trainingshaerte (22.12.): der Spieler war an diesem Spieltag muede (hartes Training zaehlte wie mittleres); fehlt = nicht muede oder Regel aus. */
  k?: true;
  /** Gebuchter Zuwachs je Attribut (nur Werte ungleich 0), nach Decke. */
  z?: Partial<Record<PlayerGeneratorAttributeName, number>>;
  /**
   * Entwicklung neu, Runde 2 (22.11.): Leistungsanteil dieses Spieltags je Attribut, MIT Vorzeichen (PP gegen den Liga-Median),
   * und Abbau je Attribut (>= 0). Netto auf dem Attribut = z + p - a. Fehlen beide, ist der Eintrag aelter (nur Training).
   */
  p?: Partial<Record<PlayerGeneratorAttributeName, number>>;
  a?: Partial<Record<PlayerGeneratorAttributeName, number>>;
  /**
   * Entwicklung neu (22.11.): Leistungseinheit je Einsatz-Disziplin dieses Spieltags (roh, mit Vorzeichen, vor Gewicht/Schwung/Kappung). Daraus
   * entsteht beim Saisonwechsel die Leistungs-Erwartung fuer die Folgesaison (`Player.leistungsErwartung`).
   */
  y?: Record<string, number>;
  /** Trainingsvorlieben (22.11.): das Ziel dieses Spieltags war eine Lieblings-Disziplin (1) oder die ungeliebte (-1); fehlt = neutral oder Regel aus. */
  v?: 1 | -1;
  /** PP-Fingerabdruck dieses Spieltags beim Buchen (`ppHashFuerTag`): weicht er beim erneuten Buchen ab, wird L neu gerechnet. */
  h?: string;
  /** Ligafaktor, mit dem der Abbau `a` dieses Spieltags gebucht wurde (`ligaAbbauFaktor`); fehlt = 1. */
  f?: number;
  /** Trainingslast dieses Spieltags (Fatigue-Anteil, nach Reha-Rabatt). */
  l?: number;
  /**
   * Zuwachs `z` steht fest, ist aber noch NICHT auf die Attribute gebucht: der Spieltag ist erst halb
   * gewertet (Arena-Teilbuchung nach D1). Gebucht wird er mit dem Abschluss-Commit (D2), damit sich
   * Kader und Arena-Eingabe zwischen D1 und D2 nicht aendern (s. `accumulateMatchdayTrainingProgress`).
   */
  o?: true;
};

export type PlayerFormState = {
  playerId: string;
  teamId: string;
  form: number;
  lastSeasonId: string;
  lastMatchdayId: string;
  appearances: number;
  /**
   * Verlauf der laufenden Saison (neueste zuletzt, hoechstens `FORM_VERLAUF_MAX`). Additiv und optional:
   * Staende ohne das Feld laden unveraendert, die Kurve beginnt dann beim naechsten Spieltag.
   */
  verlauf?: PlayerFormVerlaufEintrag[];
};

export type PlayerRelationshipEventRecord = {
  eventId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  reason: string;
  delta: number;
  severity: "positive" | "neutral" | "negative";
  createdAt: string;
  source: "promised_role_morale";
};

export type PlayerDemandStatus = "open" | "fulfilled" | "at_risk" | "failed";

export type PlayerDemandRecord = {
  /** WORT_ZAEHLT: Spieltage, an denen er verletzt oder gesperrt fehlte (zaehlen beim anteiligen Soll nicht mit). */
  ausfallTage?: number;
  /** WORT_ZAEHLT: Druck auf die Moral erst ab so vielen Einsaetzen Rueckstand aufs anteilige Soll. */
  kulanz?: number;
  demandId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  type: "discipline_start" | "captaincy" | "appearances" | "facility" | "role" | "training_mode";
  label: string;
  detail: string;
  targetDisciplineId?: string | null;
  targetDisciplineName?: string | null;
  targetCategory?: DisciplineCategory | null;
  targetValue?: number | string | null;
  currentValue?: number | string | null;
  status: PlayerDemandStatus;
  moraleReward: number;
  moralePenalty: number;
  priority: "low" | "medium" | "high";
  source: string;
};

export type TeamCaptainRecord = {
  seasonId: string;
  teamId: string;
  playerId: string;
  playerName: string;
  leadershipScore: number;
  style: "leader" | "inspirer" | "enforcer" | "operator" | "wildcard";
  effects: {
    moraleBuffer: number;
    rivalryPressureReductionPct: number;
    teamPowerModifierPct: number;
    conflictSoftenChancePct: number;
  };
  traitSignals: string[];
  source: string;
  /**
   * KAPITAENS-PROFIL (07.12., docs/design/kapitaen-bau-07-12.md): der Vize-Kapitaen. Gibt die Haelfte seiner besten Wirkung dazu und
   * traegt die Binde mit eigenem Profil, solange der Kapitaen verletzt ist oder das Team verlassen hat. Fehlt = kein Vize.
   */
  vizePlayerId?: string | null;
  vizePlayerName?: string | null;
  /**
   * Der eine Wechsel mitten in der Saison (ganzer Kader −3 Moral fuer zwei Spieltage, der Neue wirkt am ersten Spieltag `matchdayId`
   * halb, der Abgesetzte verliert Moral). Fehlt = kein Wechsel in dieser Saison. Zur Saisonpause frei.
   */
  wechsel?: { matchdayId: string | null; vonPlayerId: string; vonPlayerName: string; anzahlGebuchtBeimWechsel: number } | null;
  /**
   * Schnappschuss der Profile (Stufen je Wirkung vor dem Gesamtdeckel), vom Server bei Ernennung, beim Laden und nach jedem Spieltag frisch
   * aus den Attributen gerechnet. Browser und Server lesen dieselben Stufen (der Browser kennt die Attributblaetter fremder Teams nicht).
   */
  profilStand?: {
    kapitaen: Record<string, number>;
    kapitaenRolle: TeamCaptainRecord["style"];
    vize?: Record<string, number> | null;
    vizeRolle?: TeamCaptainRecord["style"] | null;
  } | null;
};

/**
 * KAPITAENS-BILANZ (07.12.): was die Binde an einem gebuchten Spieltag bewirkt hat, je Team und Seite. Rein Anzeige (Kachel „Was die Binde
 * in dieser Saison bewirkt hat“); die Wirkungen selbst bucht jede Stelle aus `lib/morale/kapitaens-binde.ts`.
 */
export type KapitaensBilanzEintrag = {
  seasonId: string;
  matchdayId: string;
  teamId: string;
  side: "d1" | "d2";
  disciplineId: string;
  traegerId: string;
  traegerName: string;
  vertretung: boolean;
  halb: boolean;
  gegnerTeamIds: string[];
  rivale: boolean;
  kapitaenAufgestellt: boolean;
  /** Kapitaens-Karte dieser Seite (Spielplan), sonst null. */
  karte: { farbe: string; wert: number } | null;
  /** Gebuchte Kapitaens-Form je Aufgestelltem (nach Deckel). */
  form: Array<{ playerId: string; plan: number; nerven: number; summe: number }>;
  stufen: Record<string, number>;
};

export type WinterpauseBahnArt = "verkauf" | "kauf" | "vertrag";

/** Eine Bahn des Winterpausen-Bretts: welcher Spieler, was in früheren Wochen darin stand, ob zurückgestellt. */
export type WinterpauseZeile = {
  playerId: string;
  art: WinterpauseBahnArt;
  wochen: Partial<Record<1 | 2 | 3, string>>;
  ruht?: boolean;
};

export type StandingRecord = {
  points: number;
  rank?: number | null;
  /**
   * Idempotency baseline for standings-apply: the team's points BEFORE `matchdayBaselineId`'s delta
   * was applied, plus which matchday that baseline belongs to. On a `forceReplace` re-apply of the
   * same matchday, the projected points are recomputed from this baseline (baseline + delta) instead
   * of the already-incremented live `points`, so the delta is not double-counted. Undefined until a
   * matchday has been applied to this record.
   */
  matchdayBaselinePoints?: number | null;
  matchdayBaselineId?: string | null;
  /**
   * PUNKTEVERHAELTNIS (docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md): Saisonsumme der
   * ±D-Werte aller gebuchten Battle-Duelle — Tiebreaker nach `points`, KEINE Zusatzpunkte. Nur in
   * Battle-Saves gesetzt; wird bei jeder Buchung aus `DisciplineResultRecord.verhaeltnis` neu
   * summiert (idempotent, keine eigene Baseline noetig), s. lib/standings/standings-verhaeltnis.ts.
   */
  verhaeltnis?: number | null;
  cashFc?: number | null;
  startplatz?: number | null;
  rankDiff?: number | null;
  sponsorBasis?: number | null;
  sponsorRank?: number | null;
  sponsorSeason?: number | null;
  sponsorTotal?: number | null;
  guv?: number | null;
  /**
   * Aufschlüsselung der GuV in ihre Posten (`lib/finance/season-end-guv.ts`) — VOLLSTÄNDIG, auch die
   * Posten mit 0. Wird bei der Saisonende-Buchung mitgeschrieben, damit der Hover die Zusammensetzung
   * auch dann zeigen kann, wenn eine Ansicht aus dem gespeicherten Stand statt aus dem Live-Feed liest.
   * Fehlt das Feld (ältere Spielstände), fällt der Hover auf die schmale Herleitung zurück.
   */
  guvPosten?: SeasonGuvPosten[] | null;
  /** TV-Gelder (Ligageld) der Saison; fehlt ohne Ligageld. Nur Anzeige: `sponsorTotal` bleibt die Gesamtsumme. */
  tvGeldCash?: number | null;
  cashTotal?: number | null;
};

/**
 * Fortgeschriebener Beliebtheits-KPI eines Teams (TEIL A). Anders als der frühere stateless,
 * größen-korrelierte KPI wird dieser Wert Saison für Saison FORTGESCHRIEBEN (siehe
 * `advanceTeamBeliebtheitForSeasonTransition` in lib/economy/team-beliebtheit.ts):
 *   value[t] = clamp(REVERT*1.0 + (1-REVERT)*value[t-1] + GAIN*spotlightDelta[t], 0.5, 1.5)
 * `value` bleibt in [0.5, 1.5], neutral 1.0 (= Liga-Durchschnitt), und speist weiter die
 * Arena-Kopplung (facility-season-end-service liest `.value` als arenaPopularityFactor).
 * `spotlightDelta` ist LIGA-ZENTRIERT um 0 (Σ über die Liga ≈ 0) und aus überwiegend
 * größen-neutralen End-of-Season-Signalen zusammengesetzt (siehe `components`).
 */
export type TeamBeliebtheitRecord = {
  /** Fortgeschriebener Faktor, geclampt auf [0.5, 1.5]; 1.0 = Liga-Durchschnitt. */
  value: number;
  /** Liga-zentrierter Spotlight-Impuls dieser Saison (Σ über die Liga ≈ 0). */
  spotlightDelta: number;
  /** Bereits gewichtete, liga-zentrierte Einzelbeiträge zum spotlightDelta (Summe = spotlightDelta). */
  components: {
    /** Rang-Überperformance: expectedRank − finalRank (größen-neutral). */
    overperf: number;
    /** Bracket-Helden: Anteil Kader mit bracketScore≈1 (größen-neutral). */
    bracket: number;
    /** Upsets: zugelassene/erzielte Aufholjagden schwächer erwarteter Teams. */
    upset: number;
    /** Saison-Sprung: finalRank vs. bisher bester/mittlerer historischer Rang. */
    jump: number;
    /** Disziplin-Spotlight: Anteil Kader mit rankInDiscipline<=3 pro Kadergröße. */
    discipline: number;
    /** FanFavorites + Kosmetik-Trait-Term (bestehende weiche Effekte). */
    fanFavorites: number;
    /**
     * TEIL B — erfüllte Sponsor-Bonusziele mit spotlightBonus (liga-zentriert). Rückwärtskompatibel
     * optional: fehlt der Beitrag (Alt-Saves, keine Ziele), zählt er als 0.
     */
    objective?: number;
  };
};

export type StandingsApplyAuditLogRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  action: "apply";
  payload: {
    idempotencyKey: string;
    totalTeams: number;
    appliedTeams: number;
    tieGroupsCount: number;
    previewWarningsCount: number;
  };
  createdAt: string;
};

export type CashPrizeApplyLogRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  action: "apply";
  payload: {
    idempotencyKey: string;
    totalTeams: number;
    appliedTeams: number;
    totalPrizeMoney: number;
    /** Preisgeld-Tabelle ist Benchmark-only; kein Cash-Payout auf Team-Wallets. */
    benchmarkOnly?: boolean;
    cashPayoutApplied?: boolean;
  };
  createdAt: string;
};

export type ObjectiveRewardApplyLogRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  action: "apply";
  payload: {
    totalCashDelta: number;
    totalBoardConfidenceDelta: number;
    appliedTeams: number;
    /**
     * Cash-Wirkung JE TEAM, so wie sie gebucht wurde.
     *
     * Vorher trug der Log nur Summen. Wer nachrechnen wollte, wer wie viel bekommen hat, musste die
     * Abrechnung aus dem Spielstand NEU herleiten — und traf dabei nicht mehr denselben Zustand:
     * die Ziele werden am Saisonende NACH Sponsor, Apron und Gebäuden gebucht, also gegen einen
     * anderen Cash-Stand als den, den ein Nachrechner vor dem Apply sieht. Genau daran ist die
     * Cashflow-Invariante aufgelaufen. Der Log nennt die Zahlen jetzt selbst.
     *
     * Ältere Spielstände führen das Feld nicht; fehlend heisst „nicht protokolliert", nicht „null".
     */
    cashDeltaByTeamId?: Record<string, number>;
    /**
     * Die Ziele der menschlichen Teams, wie sie abgerechnet wurden (Rundgang 3, W4). Nach der Abrechnung werden sie nicht mehr neu berechnet:
     * die Entwicklung beim Saisonwechsel verschob sonst Zielhöhen („Top 7“ wurde „Top 6“) und Zählstände des schon gebuchten Saisonendes.
     * Ältere Belege führen das Feld nicht; dann wird wie früher gerechnet.
     */
    ziele?: TeamSeasonObjectiveRecord[];
  };
  createdAt: string;
};

/**
 * Audit R2/V7: Audit-Eintrag für Notfall-Kasse-Aufstockungen, die die KI-Preseason-Roster-Reparatur an
 * Teams unter dem Cash-Floor vergibt (damit sie den Pflicht-Mindestkader kaufen können). Dieses Geld
 * entsteht aus dem Nichts — ohne diesen Ledger-Eintrag wäre die Injektion unsichtbar/unauditierbar und die
 * Wert-Erhaltung (Cash wird nicht aus dem Nichts geschaffen) verschleiert. `cashBefore`/`cashAfter` machen
 * den erzeugten Betrag (`amount = cashAfter - cashBefore`) nachvollziehbar.
 */
export type AiEmergencyCashInjectionRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  reason: "preseason_roster_repair_cash_floor";
  cashBefore: number;
  cashAfter: number;
  amount: number;
  createdAt: string;
};

export type MatchdayAdvanceLogRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  fromMatchdayId: string;
  toMatchdayId: string | null;
  action: "advance";
  payload: {
    idempotencyKey: string;
    lockedLineups: number;
    resolvedFixtures: number;
    resultApplied: boolean;
    standingsApplied: boolean;
    cashApplied: boolean;
  };
  createdAt: string;
};

export type PlayerProgressionSpendUpgradeRecord = {
  playerId: string;
  attribute: PlayerGeneratorAttributeName;
  fromValue: number;
  toValue: number;
  cost: number;
  source: "manual_xp_spend_preview" | "season_end_regression" | "organic_season_progression";
  /**
   * Herkunft der Änderung je Attribut, wie sie die organische Progression berechnet hat
   * (`OrganicProgressionAttributeBreakdown`). Bisher wurde nur `fromValue`/`toValue`
   * festgehalten — in der Trainingshistorie stand danach eine Zahl ohne Erklärung, und ein
   * Zuwachs aus Spieltags-Leistungen sah aus wie ein Erfolg des Trainingsplans.
   *
   * Optional, weil die Felder erst ab dieser Version geschrieben werden: Für Saisons, die
   * vorher abgeschlossen wurden, gibt es die Aufteilung nicht mehr — sie ließe sich nur
   * schätzen. Die Historie fällt dort auf die Saison-Summen aus `organicMeta` zurück.
   * Nur bei `source: "organic_season_progression"` gesetzt.
   */
  originTraining?: number;
  originSpillover?: number;
  originPerformance?: number;
  originRegression?: number;
};

export type PlayerProgressionEconomySnapshot = {
  attributes: Partial<Record<PlayerGeneratorAttributeName, number>>;
  disciplineRatings: Record<string, number>;
  ovr: number | null;
  mvs: number | null;
  marketValue: number | null;
  salary: number | null;
  bracket: string | null;
};

export type PlayerProgressionSpendEventRecord = {
  eventId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  upgrades: PlayerProgressionSpendUpgradeRecord[];
  xpEarned?: number;
  xpSpent: number;
  currentXPBefore?: number;
  currentXPAfter?: number;
  lifetimeXPBefore?: number | null;
  lifetimeXPAfter?: number | null;
  progressionSnapshotBefore?: PlayerProgressionEconomySnapshot;
  progressionSnapshotAfter?: PlayerProgressionEconomySnapshot & {
    marketValuePreview: number | null;
    salaryPreview: number | null;
    bracketPreview: string | null;
  };
  economyWarnings?: string[];
  timestamp: string;
  source: "manual_season_end_xp_spend" | "organic_season_progression";
  organicMeta?: {
    trainingClass: string;
    secondaryTrainingClass?: string | null;
    trainingMode: "leicht" | "mittel" | "hart";
    classBefore: string;
    classAfter: string;
    netSetpoints: number;
    trainingSetpoints: number;
    performanceSetpoints: number;
    traitModifierPct?: number;
  };
};

export type PlayerBaselineRecord = {
  playerId: string;
  name: string;
  race: string;
  className: string;
  subclasses: string[];
  traits: string[];
  traitsPositive?: string[];
  traitsNegative?: string[];
  attributes: Partial<Record<PlayerGeneratorAttributeName, number>>;
  marketValue: number | null;
  salary: number | null;
  seasonZeroEconomy?: {
    source: "season_0_computed" | "season_0_backfilled" | "season_0_reconstructed";
    marketValue: number | null;
    salary: number | null;
    purchasePrice: number | null;
    salaryMarketValue: number | null;
    baseMarketValue: number | null;
    salaryBase: number | null;
    traitPercentSum: number | null;
    marketValueSource: string;
    salarySource: string;
    computedAt: string;
  };
  bracket: string | null;
  disciplineRatings: Record<string, number>;
  imageRef: string | null;
  source: "import" | "seed" | "legacy";
  sourceFile?: string | null;
  sourceHash?: string | null;
  baselineVersion: string;
  checksum?: string;
  checksumAlgorithm?: "sha256";
  createdAt: string;
  importedAt?: string;
  reconstructionWarning?: "baseline_reconstructed_from_mutated_state";
};

export type PlayerBaselineWriteGuardEvent = {
  eventId: string;
  playerId: string;
  reason: "player_baseline_write_blocked";
  attemptedSource: string;
  previousChecksum: string | null;
  attemptedChecksum: string | null;
  timestamp: string;
};

/**
 * Eine gespeicherte Konjunktur-Reihe, die NICHT zu dem passt, was der Seed aus
 * `(saveId, seasonId)` errechnet.
 *
 * WARUM DAS AUFGESCHRIEBEN WIRD, statt es stillschweigend zu überschreiben: der Faktor entscheidet
 * über Sponsorenzahlungen und die Apron-Drosselung. Wer ihn beim Laden austauscht, ändert
 * rückwirkend die Grundlage von Geld, das schon geflossen ist — und niemand erführe davon. Der
 * Wächter lässt die gespeicherte Reihe deshalb STEHEN und schreibt die Abweichung auf.
 */
export type SeasonEconomyFactorGuardEvent = {
  eventId: string;
  seasonId: string;
  reason: "season_economy_factor_mismatch";
  /** Die Faktoren, die im Spielstand stehen — und mit denen gerechnet wurde. */
  storedFactors: number[];
  /** Was der Seed aus (saveId, seasonId) heute ergäbe. */
  seededFactors: number[];
  timestamp: string;
};

export type TeamIdentity = {
  teamId: string;
  playerType?: string | null;
  pow: number;
  spe: number;
  men: number;
  soc: number;
  ambition: number;
  finances: number;
  boardConfidence: number;
  harmony: number;
  manners: number;
  popularity: number;
  cooperation: number;
  playerMin: number;
  playerOpt: number;
  /**
   * KADER-REGEL (29.11., lib/resolve/kader-regel.ts): abgeleitete Kopie der Kader-Verschiebung der laufenden Saison (0 oder 2),
   * gesetzt von `withNormalizedTeamIdentityOverrides` aus dem Stempel `seasonState.kaderRegel`; `playerMin`/`playerOpt` tragen sie schon.
   * Nie von Hand setzen, nie speichern wollen: die Wahrheit ist der Stempel.
   */
  kaderPlus?: number;
  /** MINDESTKADER +1 (21.12.): abgeleitete Kopie des Zusatzes nur auf das Minimum (0 oder 1); `playerMin` trägt ihn schon. */
  kaderMinExtra?: number;
  sourceNote?: string;
};

export type TeamIdentityOverride = Partial<Omit<TeamIdentity, "teamId">>;

export type TeamGeneralManagerArchetype =
  | "bargain_hunter"
  | "talent_builder"
  | "star_chaser"
  | "depth_spammer"
  | "elite_curator"
  | "facility_architect"
  | "risk_gambler"
  | "culture_keeper"
  | "rivalry_hawk"
  | "systems_tinkerer";

export type TeamGeneralManagerProfile = {
  gmId: string;
  name: string;
  archetype: TeamGeneralManagerArchetype;
  title: string;
  description: string;
  pow: number;
  spe: number;
  men: number;
  soc: number;
  ambition: number;
  finances: number;
  boardConfidence: number;
  harmony: number;
  manners: number;
  popularity: number;
  cooperation: number;
  playerOptDelta: -2 | -1 | 0 | 1 | 2;
  preferredTraits: string[];
  facilityPriorities: string[];
  marketDoctrine: string;
  lineupDoctrine: string;
  bias: Partial<TeamStrategyBias>;
};

export type TeamGeneralManagerAssignment = {
  teamId: string;
  gmId: string;
  assignedSeasonId: string;
  influencePct: number;
  source: "auto_generated" | "auto_wildcard" | "human_slot" | "board_replacement";
  previousGmId?: string | null;
  /** Saison, in der hier zuletzt wirklich ein ANDERER Sportchef kam (`assignedSeasonId` wird jede Saison neu gesetzt, auch beim Behalten). */
  changedSeasonId?: string | null;
  dismissalReason?: ManagerEntlassungsGrund | null;
  /** Nur bei einem Wechsel mitten in der Saison (Manager-Karussell): der gewertete Spieltag. */
  changedMatchdayId?: string;
  changedSpieltag?: number;
};

export type ManagerEntlassungsGrund =
  | "low_board_confidence"
  | "high_board_pressure"
  | "board_objective_missed"
  | "losing_streak"
  | "cash_crisis";

export type ManagerWechselEintrag = {
  seasonId: string;
  /** `null` = Wechsel zum Saisonstart. */
  matchdayId: string | null;
  spieltag: number | null;
  teamId: string;
  alterGmId: string;
  neuerGmId: string;
  grund: ManagerEntlassungsGrund | null;
};

export type PlayerAttributeSheetStats = {
  height?: number | null;
  /**
   * true, solange `height` aus lib/player-generator/provisional-height.ts geschaetzt
   * ist (Rasse+Subklasse+Statur-Heuristik), statt aus echten importierten Daten zu
   * stammen. Muss beim Import echter Height-Werte auf false/undefined zurueckgesetzt
   * werden — sonst laesst sich ein geschaetzter nicht mehr von einem echten Wert
   * unterscheiden.
   */
  heightIsEstimate?: boolean | null;
  power?: number | null;
  health?: number | null;
  stamina?: number | null;
  intelligence?: number | null;
  awareness?: number | null;
  determination?: number | null;
  speed?: number | null;
  dexterity?: number | null;
  charisma?: number | null;
  will?: number | null;
  spirit?: number | null;
  torment?: number | null;
};

export type PlayerGeneratorRoleIntent = "offense" | "defense" | "support" | "allround" | "specialist" | "chaos";

export type PlayerGeneratorStrengthTier = "very_weak" | "weak" | "normal" | "strong" | "elite" | "legendary";

export type PlayerGeneratorRandomness = "low" | "medium" | "high";

export type PlayerGeneratorArchetype =
  | "mage"
  | "beast"
  | "rogue"
  | "tank"
  | "warrior"
  | "social_icon"
  | "construct"
  | "undead"
  | "nature"
  | "demon"
  | "angel"
  | "pirate"
  | "ninja"
  | "mercenary";

/**
 * Distribution "silhouette" for the generator's 4 axes (POW/SPE/MEN/SOC).
 * Orthogonal to `roleIntent`/`preferredArchetype` (which decide flavour and
 * WHICH axis peaks): a silhouette decides the SHAPE of the descending-axis
 * distribution while the peak-weighted Current Ability is held constant.
 * `null`/absent → no distribution shaping (legacy behaviour, unchanged).
 */
export type PlayerGeneratorSilhouette = "allrounder" | "duo" | "specialist" | "rohdiamant";

export type PlayerGeneratorAxisIntentValue = 1 | 2 | 3 | 4 | 5 | null | "auto";

export type PlayerGeneratorAxisIntent = {
  pow?: PlayerGeneratorAxisIntentValue;
  spe?: PlayerGeneratorAxisIntentValue;
  men?: PlayerGeneratorAxisIntentValue;
  soc?: PlayerGeneratorAxisIntentValue;
};

export type PlayerGeneratorResolvedAxisIntent = {
  pow: 1 | 2 | 3 | 4 | 5;
  spe: 1 | 2 | 3 | 4 | 5;
  men: 1 | 2 | 3 | 4 | 5;
  soc: 1 | 2 | 3 | 4 | 5;
};

export type PlayerGeneratorAxisSource =
  | "user"
  | "auto-role"
  | "auto-archetype"
  | "blended";

export type PlayerGeneratorInput = {
  name?: string | null;
  roleIntent: PlayerGeneratorRoleIntent;
  strengthTier: PlayerGeneratorStrengthTier;
  axisIntent: PlayerGeneratorAxisIntent;
  randomness: PlayerGeneratorRandomness;
  preferredArchetype?: PlayerGeneratorArchetype | null;
  /** Optional axis-distribution silhouette; `null`/absent → no shaping. */
  silhouette?: PlayerGeneratorSilhouette | null;
  targetTeamId?: string | null;
  contractMode?: "value" | "balanced" | "front_loaded" | "back_loaded" | "prove_it" | null;
  raceHint?: string | null;
  classHint?: string | null;
  traitHint?: string | null;
  seed?: string | null;
};

export type PlayerGeneratorAttributes = {
  power: number;
  health: number;
  stamina: number;
  intelligence: number;
  awareness: number;
  determination: number;
  speed: number;
  dexterity: number;
  charisma: number;
  will: number;
  spirit: number;
  torment: number;
  height?: number | null;
};

export type PlayerGeneratorAttributeName = Exclude<keyof PlayerGeneratorAttributes, "height">;

export type PlayerGeneratorMatchState = "ok" | "warning" | "failed";

export type PlayerGeneratorValidationStatus =
  | "ready_for_review"
  | "needs_edit"
  | "blocked_missing_engine"
  | "blocked_archetype_conflict";

export type PlayerGeneratorClassSuggestion = {
  className: string;
  fitScore: number;
  reasons: string[];
  warnings: string[];
};

export type PlayerGeneratorFormulaSourceStatus = "ready" | "missing_source" | "incomplete_source" | "blocked";

export type PlayerGeneratorMarketValueEngineStatus = "ready" | "blocked_missing_rank_to_mw_source";

export type PlayerGeneratorSalaryEngineStatus = "ready_if_market_value_input_present" | "blocked_missing_salary_sources";

export type PlayerGeneratorClassEngineStatus = "ready" | "heuristic" | "blocked_missing_class_factors";

export type PlayerGeneratorMarketValueStatus = "ready" | "missing_market_value_engine" | "heuristic_estimate";

export type PlayerGeneratorSalaryStatus = "ready" | "missing_salary_engine" | "missing_market_value_input";

export type PlayerGeneratorFormulaStatusSnapshot = {
  attributeSalaryModifiersStatus: PlayerGeneratorFormulaSourceStatus;
  traitSalaryFactorsStatus: PlayerGeneratorFormulaSourceStatus;
  rankMarketValueStatus: PlayerGeneratorFormulaSourceStatus;
  classFactorsStatus: PlayerGeneratorFormulaSourceStatus;
  marketValueEngineStatus: PlayerGeneratorMarketValueEngineStatus;
  salaryEngineStatus: PlayerGeneratorSalaryEngineStatus;
  classEngineStatus: PlayerGeneratorClassEngineStatus;
  warnings: string[];
};

export type PlayerGeneratorEngineStatusView = {
  marketValueEngine: "ready" | "blocked" | "incomplete_source" | "heuristic";
  salaryEngine: "ready" | "missing_market_value_input" | "blocked";
  classEngine: "ready" | "heuristic" | "blocked";
  potentialEngine: "ready" | "missing_progression_source";
};

export type PlayerGeneratorDraftStatusView = {
  ovr: "draft_preview";
  pps: "draft_preview";
};

export type PlayerGeneratorSaveStatusView = {
  save: "draft_only";
  // Phase 2: "enabled" when `commitReasons` is empty, i.e. the draft has a
  // real ovr/marketValue/salary and no hard validation block. Prior to
  // Phase 2 this was hardcoded "disabled" (the commit path did not exist
  // yet) — `commit_path_not_ready` below is kept only so old persisted
  // drafts/fixtures created before Phase 2 still satisfy the type.
  commit: "enabled" | "disabled";
  commitReasons: Array<
    | "market_value_engine_blocked"
    | "salary_engine_blocked"
    | "salary_engine_waits_for_market_value"
    | "draft_validation_blocked"
    | "commit_path_not_ready"
  >;
};

export type PlayerGeneratorQualityWarningCode =
  | "archetype_constraint_failed"
  | "role_profile_weak"
  | "too_flat_profile"
  | "axis_auto_resolved"
  | "archetype_pool_missing"
  | "unknown_trait"
  | "unknown_class"
  | "unknown_race";

export type PlayerGeneratorDraft = {
  draftId: string;
  input: PlayerGeneratorInput;
  generated: {
    name: string;
    portraitUrl?: string | null;
    race: string;
    className: string;
    classSuggestion: PlayerGeneratorClassSuggestion;
    subclasses: string[];
    traitsPositive: string[];
    traitsNegative: string[];
    attributes: PlayerGeneratorAttributes;
    axes: {
      pow: number;
      spe: number;
      men: number;
      soc: number;
    };
    disciplineRatings: Record<string, number>;
    disciplineOutlook?: Array<{
      disciplineId: string;
      disciplineName: string;
      rating: number;
      category: DisciplineCategory | string;
      bestSlotLabel: string | null;
      bestSlotScore: number | null;
      keyAttributes: PlayerGeneratorAttributeName[];
    }>;
    ovr: number | null;
    pps: number | null;
    potential: number | null;
    projectedRole?: "star" | "starter" | "rotation" | "prospect" | "flier";
    captaincyScore?: number | null;
    teamFit?: {
      teamId: string | null;
      teamName: string | null;
      score: number | null;
      axisFit: number | null;
      gmFit: number | null;
      traitFit: number | null;
      rosterNeed: "thin" | "healthy" | "crowded" | "unknown";
      reasons: string[];
      warnings: string[];
    };
    economyProjection?: {
      marketValueEstimate: number | null;
      salaryEstimate: number | null;
      valueRatio: number | null;
      salaryPressure: "low" | "medium" | "high" | "unknown";
      contractMode: "value" | "balanced" | "front_loaded" | "back_loaded" | "prove_it";
      recommendedContractLength: number | null;
      salarySchedule: Array<{ yearIndex: number; label: string; salary: number }>;
      warnings: string[];
    };
    marketValue: number | null;
    salary: number | null;
    marketValueStatus: PlayerGeneratorMarketValueStatus;
    salaryStatus: PlayerGeneratorSalaryStatus;
    formulaStatus: PlayerGeneratorFormulaStatusSnapshot;
    diagnostics: {
      archetypeMatch: PlayerGeneratorMatchState;
      roleMatch: PlayerGeneratorMatchState;
      statSilhouette: PlayerGeneratorMatchState;
      engineStatus: PlayerGeneratorEngineStatusView;
      draftStatus: PlayerGeneratorDraftStatusView;
      saveStatus: PlayerGeneratorSaveStatusView;
      qualityWarnings: PlayerGeneratorQualityWarningCode[];
      statSpread: number;
      flatAttributeCount: number;
      resolvedAxisIntent: PlayerGeneratorResolvedAxisIntent;
      axisIntentSources: {
        pow: PlayerGeneratorAxisSource;
        spe: PlayerGeneratorAxisSource;
        men: PlayerGeneratorAxisSource;
        soc: PlayerGeneratorAxisSource;
      };
      /**
       * The steering target `buildAxisTargets()` aimed for (post role/archetype
       * bias + randomness jitter, pre attribute-silhouette shaping), so the
       * requested-vs-achieved drift against `generated.axes` is legible. Null
       * when the draft's attributes were recalculated from a manual edit and no
       * fresh target was generated for this pass (see recalculatePlayerGeneratorDraft).
       */
      axisTargets: { pow: number; spe: number; men: number; soc: number } | null;
      peakAttributes: PlayerGeneratorAttributeName[];
      weakAttributes: PlayerGeneratorAttributeName[];
      archetypeSummary: string[];
      roleSummary: string[];
    };
  };
  warnings: string[];
  validationStatus: PlayerGeneratorValidationStatus;
  createdAt: string;
  updatedAt?: string;
};

/** Ein Leiden an einem Spieler (`lib/leiden/leiden-spieltag.ts`). */
export type PlayerLeidenRecord = {
  id: import("@/lib/leiden/leiden-icons").LeidenId;
  /** Stufe heute (1 leicht, 2 mittel, 3 schwer); sinkt mit der Heilung. */
  stufe: 1 | 2 | 3;
  /** Stufe beim Beginn. */
  start: 1 | 2 | 3;
  seit: { seasonId: string; matchdayId: string };
  /** Der Anlass als Satz, wie er in der Akte steht. */
  ausloeser: string;
  /** Dauer in Spieltagen und was davon noch offen ist; `null` = chronisch. */
  dauer: number | null;
  rest: number | null;
  /** Ausgeheilt, ein Teil bleibt (nur Attribute, kein Training/Moral mehr). */
  bleibt?: true;
  /** Stempel `leidenBehandlung`: die Entscheidung des Klubs; gilt nur, solange der Spieler bei `teamId` ist. */
  behandlung?: { teamId: string; an: boolean; von: "mensch" | "ki" };
};

/** Eine Zeile im Abzug-Konto: `werte` = tatsächlich vom gespeicherten Attributbogen abgezogen. */
export type AttributAbzugRecord = {
  quelle: "leiden" | "verletzung";
  ref: string;
  werte: Partial<Record<PlayerGeneratorAttributeName, number>>;
};

/** Ein Folgeschaden aus einer Verletzung (Stempel `verletzungsSchaden`, lib/verletzung/verletzungs-schaden-spieltag.ts). Was noch abgezogen ist, steht im Abzug-Konto. */
export type VerletzungsSchadenRecord = {
  /** Kennung des Verletzungs-Ereignisses. */
  id: string;
  seit: { seasonId: string; matchdayId: string };
  /** Letzter Spieltag des Ausfalls; `null` = bis Saisonende. */
  ausBis: string | null;
  diagnose: string | null;
  art: string;
  schwere: "mittel" | "schwer" | "sehr_schwer";
  /** Am Tag der Verletzung verlorene Attributpunkte. */
  verlust: Partial<Record<PlayerGeneratorAttributeName, number>>;
  /** Anteil davon, der zurueckkommt (0,5 bis 1). */
  zurueckAnteil: number;
  /** Erholungs-Spieltage nach der Rueckkehr und wie viele davon gelaufen sind. */
  dauer: number;
  schritt: number;
  zuletzt?: string;
  fertig?: { seasonId: string; matchdayId: string };
  /** Bleibender Teil, der ins Potenzial gewandert ist (Stempel `potenzialSchaden`): das Wachstum rechnet ihn nicht mehr als nachholbare Luft. */
  imPotenzial?: Partial<Record<PlayerGeneratorAttributeName, number>>;
};

/** Leiden-Meldung der laufenden Saison (Postfach). */
export type LeidenEreignisRecord = {
  id: string;
  seasonId: string;
  matchdayId: string;
  playerId: string;
  teamId: string;
  leidenId: import("@/lib/leiden/leiden-icons").LeidenId;
  stufe: 1 | 2 | 3;
  art: "neu" | "besser" | "geheilt" | "bleibend" | "verweigert";
  ausloeser?: string;
  /** Nur `verweigert`: der Spieltag, an dem der Spieler nicht antritt. */
  zielMatchdayId?: string;
};

export type Player = {
  /** Kampfart der Figur (30.12.): nur, wenn sie keinen Eintrag in `data/generated/kampfrollen.json` hat (Werkstatt, neue Spiele). */
  kampfart?: { rolle: "nahkampf" | "fernkampf" | "magie" | "heiler" | "assassine"; waffe: string; ruestung: "keine" | "leicht" | "mittel" | "schwer"; element?: string };
  id: string;
  name: string;
  portraitPath?: string | null;
  portraitUrl?: string | null;
  rating: number;
  marketValue: number;
  salaryDemand: number;
  displayMarketValue?: number;
  /**
   * MARKTWERT-ANZEIGE (M3, nur im neuen Marktwert-Modell und nur in der Auslieferung an den Browser, nie im Spielstand): der Marktwert, den DIESER Betrachter sieht.
   * Eigene Spieler exakt (`exakt: true`, von = bis), fremde als Spanne nach Wissensstufe; der wahre Wert liegt irgendwo darin, nicht in der Mitte. Rueckweg in den Spielstand wird gestrichen.
   */
  marktwertAnzeige?: { von: number; bis: number; exakt: boolean };
  /** Marktwert je Spieltag der laufenden Saison, nur in der Auslieferung und nur bei exakt bekanntem Wert (nie im Spielstand). */
  marktwertVerlauf?: { tage: number[]; werte: number[] };
  displaySalary?: number;
  pps?: number | null;
  ovr?: number | null;
  currentXP?: number | null;
  spentXP?: number | null;
  lifetimeXP?: number | null;
  trainingMode?: "leicht" | "mittel" | "hart" | null;
  trainingClass?: string | null;
  /**
   * Per-matchday training accumulation for the current season (anti-cheese). Instead of a single
   * season-end training budget derived from whatever `trainingMode` happens to be set at season end,
   * each resolved matchday records the mode that was active for that matchday. The season-end organic
   * progression then derives its base training budget + performance-weight from the EXACT per-mode
   * matchday counts (see `resolveSeasonTrainingAccumulatorInputs`). Additive/optional: absent/null →
   * legacy behaviour (mode-at-season-end). Reset to null every preseason baseline pass.
   */
  seasonTrainingAccumulator?: {
    seasonId: string;
    matchdaysCounted: number;
    modeByMatchday: Record<string, "leicht" | "mittel" | "hart">;
    accumulatedTrainingFatigue: number;
    updatedAt: string;
    /** Trainingsschicht vor dem gerade nur halb gebuchten Spieltag `m` (nach D1), siehe `trainingsSchichtVorSpieltag`. */
    vorSpieltag?: { m: string; wert: number };
    /**
     * TRAINING JE SPIELTAG (Chris, 18.11., `lib/training/spieltag-training.ts`): je abgerechnetem
     * Spieltag ein Eintrag — was trainiert wurde, welcher Zuwachs GEBUCHT wurde, welche Last. Ein
     * Spieltag mit Eintrag `s: "t"` ist je Spieltag gebucht und zaehlt am Saisonende NICHT noch
     * einmal ins Trainingsbudget. Kompakt gespeichert, lesbar ueber `entpackeTrainingsVerlauf`.
     * Fehlt das Feld (Alt-Stand, Schalter aus), gilt die alte Saisonend-Buchung.
     */
    verlauf?: TrainingsSpieltagEintrag[];
    /** Attribute vor dem ersten je-Spieltag gebuchten Zuwachs dieser Saison (Saisonbilanz). */
    startAttribute?: Partial<Record<PlayerGeneratorAttributeName, number>>;
    /** Disziplinwerte vor dem ersten je-Spieltag gebuchten Zuwachs dieser Saison (Saisonend-Delta). */
    startDisziplinwerte?: Record<string, number>;
  } | null;
  /**
   * Entwicklung neu (22.11.): Leistungs-Erwartung aus der VORSAISON fuer die Prognose zu Saisonbeginn (statt L = 0). `jeDisziplin` summiert die
   * Leistungseinheiten (z) der Einsaetze je Disziplin, `n` zaehlt sie; `tage` sind die Trainingstage der Saison. Wird beim Saisonwechsel aus
   * dem Verlauf gebaut (`baueLeistungsErwartung`); nur Prognose, nie gebucht.
   */
  leistungsErwartung?: { seasonId: string; tage: number; jeDisziplin: Record<string, { n: number; summe: number }> } | null;
  /**
   * Ziel-Disziplin + Weg (Regel A, Chris 18.11.). Vom Manager gesetzt; fehlt es, trainiert der Spieler
   * auf den Vorschlag der KI-Logik (fuer Mensch und KI dieselbe). Wirkt ab dem naechsten Spieltag.
   */
  trainingsZiel?: PlayerTrainingsZiel | null;
  cost?: number;
  upkeepBase?: number;
  className: string;
  race: string;
  alignment: string;
  gender: string;
  referenceClass?: string | null;
  imageSource?: string | null;
  bracketLabel?: string | null;
  subclasses: string[];
  traitsPositive: string[];
  traitsNegative: string[];
  /** Festgelegte Persönlichkeits-Achsen (Spieler-Werkstatt, 26.12.); sie gehen vor der Herleitung. Alte Spieler haben das Feld nicht. */
  persoenlichkeit?: import("@/lib/persoenlichkeit/persoenlichkeit-kern").PersoenlichkeitsFestlegung;
  /** Nur neue Spiele ab 29.12.: Aufschlag je Wert auf die gerechnete Persönlichkeit (`lib/alter/attribut-verteilung.ts`). */
  persoenlichkeitVersatz?: import("@/lib/persoenlichkeit/persoenlichkeit-kern").PersoenlichkeitsFestlegung;
  /** PRAEGUNG (30.12., lib/persoenlichkeit/praegung.ts): Verschiebung je Wert durch das Erlebte, -30 bis +30; nur neue Spiele. */
  praegung?: import("@/lib/persoenlichkeit/persoenlichkeit-kern").PersoenlichkeitsFestlegung;
  /** In der Spieler-Werkstatt geändert: Größe (1 bis 10) und eigene Geschichte gehen den gemeinsamen Dateien vor. */
  groesse?: number;
  lore?: { text?: string; kurz?: string };
  /** NACHFOLGER (28.12., Teil `nachfolger`, lib/alter/nachfolger.ts): wessen Erbe er antritt. Fehlt bei allen anderen. */
  nachfolge?: {
    vorgaengerId: string;
    vorgaengerName: string;
    /** Die erste Generation; an ihren Namen haengt jeder Zusatz. */
    stammId: string;
    stammName: string;
    /** 2 = erster Nachfolger. */
    generation: number;
    /** Welche Namensart des Volkes, einmal gezogen. */
    variante: 0 | 1;
    /** Saison, in der er antritt. */
    saison: number;
    /** Olympiade-Klub des Vorgaengers am Ende (kleiner Herz-Grund). */
    vaterTeamId: string | null;
  };
  coreStats: {
    pow: number;
    spe: number;
    men: number;
    soc: number;
  };
  attributeSheetStats?: PlayerAttributeSheetStats;
  attributeSheetRatings?: {
    powerRating?: string | null;
    healthRating?: string | null;
    staminaRating?: string | null;
    intelligenceRating?: string | null;
    awarenessRating?: string | null;
    determinationRating?: string | null;
    speedRating?: string | null;
    dexterityRating?: string | null;
    charismaRating?: string | null;
    willRating?: string | null;
    spiritRating?: string | null;
    tormentRating?: string | null;
  };
  preferredDisciplineIds: string[];
  disciplineRatings: Record<string, number>;
  previousDisciplineRatings?: Record<string, number>;
  lastSeasonDisciplineValues?: Record<string, number>;
  currentDisciplineValues?: Record<string, number>;
  disciplineDelta?: Record<string, number>;
  classHistory?: Array<{
    seasonId: string;
    className: string;
    previousClassName?: string | null;
    reason: "seed" | "organic_progression" | "manual" | "klassen_ausgleich";
    /** Nur bei "klassen_ausgleich": der Grund in einem Satz. */
    begruendung?: string;
    createdAt: string;
  }>;
  /** KLASSEN-AUSGLEICH (Stempel `klassenAusgleich`): die zwölf Werte, mit denen der Spieler seine jetzige Klasse hat (Reihenfolge `PROGRESSION_ATTRIBUTE_ORDER`). */
  klassenAnker?: number[];
  injuryHistory?: PlayerInjuryHistoryRecord[];
  /** LANGZEIT-LEIDEN (23.12., lib/leiden/, Stempel `spielerLeiden`): laufende Leiden und bleibende Folgen; fehlt = keine. */
  leiden?: PlayerLeidenRecord[];
  /** Ausgeheilte Leiden (nur Kennungen, für das Rückfallrisiko). */
  leidenFrueher?: import("@/lib/leiden/leiden-icons").LeidenId[];
  /** ABZUG-KONTO: was wegen Leiden (später auch Verletzungsfolgen, V4) gerade von den Attributwerten abgezogen ist. */
  attributAbzuege?: AttributAbzugRecord[];
  /** FOLGESCHAEDEN aus Verletzungen (Stempel `verletzungsSchaden`), auch die ausgeheilten; fehlt = keine. */
  verletzungsSchaeden?: VerletzungsSchadenRecord[];
  lastOrganicProgression?: {
    seasonId: string;
    classBefore: string;
    classAfter: string;
    trainingClass: string;
    secondaryTrainingClass?: string | null;
    trainingMode: "leicht" | "mittel" | "hart";
    traitModifierPct: number;
    facilityModifierPct: number;
    marketValuePressureTotal: number;
    trainingSetpoints: number;
    appliedTrainingSetpoints?: number;
    performanceSetpoints: number;
    appliedPerformanceSetpoints?: number;
    regressionCombinedTotal?: number;
    netSetpoints: number;
    fatigueLoad: number;
    topGains: Array<{ attribute: PlayerGeneratorAttributeName; delta: number }>;
    topLosses: Array<{ attribute: PlayerGeneratorAttributeName; delta: number }>;
    attributeDeltas: Partial<Record<PlayerGeneratorAttributeName, number>>;
    createdAt: string;
  } | null;
  economyAfterUpgradePreview?: {
    marketValuePreview: number | null;
    salaryExpectation: number | null;
    renewalSalaryPreview: number | null;
    currentContractSalary: number | null;
    ovrPreview: number | null;
    mvsUnchanged: number | null;
    marketValueWarnings?: string[];
    salaryWarnings?: string[];
    warningLevel?: "none" | "gt_25_pct" | "gt_50_pct" | "gt_90_pct";
    updatedAt: string;
    source: "season_end_xp_spend_preview";
  } | null;
  disciplineTierCounts: {
    above20: number;
    above40: number;
    above60: number;
    above80: number;
  };
  flavorEn: string;
  flavorDe: string;
  fatigue: number;
  form: number;
  /**
   * ALTFELD — NICHT mehr als Potenzial-Quelle lesen. Wird nur einmalig beim Import
   * (`character-import-service`: max(rating, Top-3-Ø) + 4) bzw. beim Generator-Commit
   * gesetzt und danach nie gepflegt. Das Saisonende-Modell driftet ausschließlich
   * `playerPotential[].hiddenPotentialScore`; am Live-Spielstand (2026-08, n=2984) wichen
   * dadurch ALLE Spieler ab (Median +16,1 Punkte, hiddenPotentialScore fast immer höher).
   * Die eine gültige Quelle ist `gameState.playerPotential[].hiddenPotentialScore`,
   * aufgelöst über `resolvePlayerPotentialScoreFromGameState`
   * (lib/scouting/player-attribute-ceiling-service.ts). Das Feld bleibt nur für
   * Persistenz-Roundtrips und Alt-Saves ohne Records bestehen.
   */
  potential: number;
};

export type PlayerPotentialBand = "low" | "medium" | "high" | "elite" | "unknown";
export type PlayerPotentialSource = "generated" | "imported" | "scouted" | "missing";

export type PlayerPotentialSeasonSnapshot = {
  seasonId: string;
  hiddenPotentialScore: number;
  overallStars: number;
  byAxis: {
    pow: number;
    spe: number;
    men: number;
    soc: number;
  };
};

export type PotenzialBereiche = { pow: number; spe: number; men: number; soc: number };

export type PotenzialGrund = "leistung_stark" | "leistung_schwach" | "einsaetze_viele" | "einsaetze_wenige" | "verletzung" | "einstellung_gut" | "einstellung_schwach" | "ueberschaetzt" | "unterschaetzt" | "kein_klarer_grund";

export type PotenzialSchadenZeile = {
  /** Eindeutig je Fall: `verletzung:…`, `leiden:…` oder `gewachsen:…`. */
  ref: string;
  quelle: "verletzung" | "leiden" | "gewachsen";
  seit: { seasonId: string; matchdayId: string };
  /** Anlass im Klartext (Diagnose bzw. Leiden), fuer die Akte. */
  anlass: string;
  /** Wovon abgezogen wurde: Punkte je Attribut-Obergrenze (negativ = dazugewonnen). */
  werte: Partial<Record<PlayerGeneratorAttributeName, number>>;
  /** Vom Potenzialwert abgezogen (alte Skala; negativ = dazugewonnen). */
  punkte: number;
  /** Leiden: ausgeheilt, der Rest steht noch. */
  geheilt?: true;
};

export type PlayerPotentialRecord = {
  playerId: string;
  potentialBand: PlayerPotentialBand;
  hiddenPotentialScore?: number;
  hiddenPotentialCeilingByAxis?: {
    pow: number;
    spe: number;
    men: number;
    soc: number;
  };
  hiddenPotentialOverallStars?: number;
  hiddenAttributeCeiling?: Partial<Record<PlayerGeneratorAttributeName, number>>;
  lastSeasonSnapshot?: PlayerPotentialSeasonSnapshot;
  revealedPotentialRange?: {
    min: number;
    max: number;
  };
  confidence: number;
  source: PlayerPotentialSource;
  /**
   * UNSICHERES POTENZIAL (29.12., lib/resolve/potenzial-unsicher.ts). Mit der Regel ist `hiddenPotentialScore` nur noch die SCHAETZUNG
   * (Anzeige, KI, Preise). Der wahre Wert steht hier und darf ausschliesslich von der Wachstumsrechnung gelesen werden
   * (Waechter `tests/potenzial-unsicher-waechter.test.ts`); Zugriff nur ueber `wahreSicht`.
   */
  wahresPotenzial?: number;
  /** Wie sicher sich dieser Spieler einschaetzen laesst (sichtbar, verraet den wahren Wert nicht): bestimmt die Mindestbreite der Spanne. */
  potenzialKlarheit?: "klar" | "normal" | "wundertuete";
  /** Was die Ziehung ergeben hat (verdeckt): wirkt wie `wahresPotenzial` nur in der Wachstumsrechnung (Verlauf und Lerntempo). */
  potenzialFall?: "geplatzt" | "frueh" | "spaet" | "normal";
  /** Gewichte je Bereich (Mittel 1), mit denen Decken-Verschiebungen verteilt werden; verdeckt wie `wahresPotenzial`. */
  potenzialVerteilung?: PotenzialBereiche;
  /** Was schwere Verletzungen und Leiden vom Potenzial abgezogen haben (Stempel `potenzialSchaden`); schon in Wert und Obergrenzen eingerechnet. */
  potenzialSchaeden?: PotenzialSchadenZeile[];
  /** Letzter Saisonwechsel: um wie viel sich die Schaetzung bewegt hat und warum (fuer die Anzeige; ohne wahren Wert). */
  potenzialTrend?: { seasonId: string; delta: number; grund: PotenzialGrund; /** Bewegung der Schaetz-Decken je Bereich. */ bereiche?: PotenzialBereiche };
  /**
   * Version des Potenzial-Generator-Modells, mit dem hiddenPotentialScore erzeugt
   * wurde (siehe POTENTIAL_MODEL_VERSION). Fehlt/älter → Save wird beim Laden einmalig
   * auf das aktuelle Modell migriert.
   */
  modelVersion?: number;
};

/**
 * LEBENSLAUF EINES SPIELERS (ALTER_REGEL, 19.12., Konzept alter/konzept.md, Scheibe A0): sichtbares Alter plus verdeckter Verlauf.
 * Das Alter steht NICHT als Zahl im Spielstand, sondern als Basis (`alterBasis` in der Saison `basisSaison`); es steigt von selbst
 * mit jeder neuen Saison (`lebenslaufAlter`, lib/alter/lebenslauf.ts). So kann kein Saisonwechsel es doppelt oder gar nicht zaehlen.
 * Entwicklungs- und Verlaufstyp, Abbaustart, Tempo und Karriereende sind verdeckt (A0 liest nur das Alter; die Werte brauchen A2 bis A4).
 */
export type PlayerLifecycleRecord = {
  playerId: string;
  /** Alter in der Saison `basisSaison`. */
  alterBasis: number;
  /** Laufende Nummer der Saison ("season-3" = 3), in der `alterBasis` gilt. */
  basisSaison: number;
  /** Wie schnell das Potenzial aufgeholt wird (Verteilung 3/7/20/40/20/10 %). */
  entwicklung: "wunder" | "blitz" | "schnell" | "normal" | "langsam" | "stockend";
  /** Regel (70 %) oder Ausnahme: Fruehbluether, Fruehabbau, Spaetzuender, Dauerlaeufer. */
  verlauf: "regel" | "fruehbluether" | "fruehabbau" | "spaetzuender" | "dauerlaeufer";
  /** Alter, ab dem der Abbau beginnt (26 bis 38). */
  abbauStart: number;
  /** Anteil des Gesamtwerts, der je Abbau-Saison verloren geht (steigt spaeter je Abbaujahr). */
  abbauTempo: number;
  /** Alter des Karriereendes (hoechstens 40). */
  karriereEnde: number;
  /** Wievieltes Leben (1 = erstes; Wiedergeburt A4, `lib/alter/karriere-ende.ts`). */
  leben: number;
  /** Fruehere Leben (aelteste zuerst), eingetragen bei der Wiedergeburt; fehlt im ersten Leben. */
  fruehere?: Array<{ leben: number; saison: number; alterEnde: number; teamId: string | null; staerke: number }>;
};

/**
 * KARRIEREENDE: die Entscheidung eines Charakters am Spieltag der Saisonmitte (`lib/alter/karriere-ende.ts`, Stempel `karriereEnde`). `chance` ist die Wahrscheinlichkeit, noch ein Jahr
 * dranzuhaengen; `ende` das Ergebnis der Ziehung. `zusatzJahre` zaehlt die Jahre ueber dem verdeckten Karriereende-Alter (kein festes Hoechstalter, die Chance sinkt je Zusatzjahr).
 */
export type KarriereEndeEntscheidung = {
  playerId: string;
  /** Team am Entscheidungstag; `null` = ohne Team (Pool oder Ausland). */
  teamId: string | null;
  /** Auslandsklub am Entscheidungstag (Kennung wie `SchattenTeam.id`); `null`/fehlt = nicht im Ausland. Die Welt verliert den Spieler am Saisonende, die Uebersicht braucht den Klub. */
  auslandKlubId?: string | null;
  alter: number;
  zusatzJahre: number;
  chance: number;
  ende: boolean;
  /** Nur bei `ende` und mit dem Teil `abschiedssaison`; fehlt = bekannt wie frueher. */
  ansage?: KarriereAnsage;
  /** Nur "oeffentlich": ab diesem gebuchten Spieltag weiss es jeder. */
  ansageAb?: number;
  /** KARRIEREENDE DURCH VERLETZUNG (29.12., `lib/alter/karriere-aus.ts`): an welchem Spieltag und womit; fehlt beim Karriereende aus Altersgruenden. */
  verletzung?: { matchdayId: string; spieltag: number; diagnose: string | null; disziplinId: string | null; gemeldet?: true; sponsorPlatz?: number };
};

/** Abschiedssaison (28.12., `lib/alter/abschiedssaison-kern.ts`): wem der Spieler sein Karriereende sagt. */
export type KarriereAnsage = "oeffentlich" | "klub" | "still";

/** Das Karriereende-Buch EINER Saison (`seasonState.karriereBuch`): Entscheidungen am Spieltag 10, Ausfuehrung am Saisonende, Wiedergeburt zum Saisonwechsel. */
/** NACHFOLGER (28.12.): die Akte eines Ehemaligen, `seasonState.ehemalige[alteKennung]` (lib/alter/ehemalige.ts). */
export type EhemaligerSpieler = {
  /** Der Spieler am Ende seiner Laufbahn (ohne Potenzial; wer nie bei uns war, ohne Langtexte). */
  spieler: Player;
  nachfolgerId: string;
  /** Saisonnummer des Karriereendes. */
  saison: number;
  alter: number;
  teamId: string | null;
  auslandKlubId: string | null;
  staerke: number | null;
};

export type KarriereBuch = {
  seasonId: string;
  saison: number;
  /** Gebuchte Spieltage zum Zeitpunkt der Entscheidung. */
  spieltag: number;
  entscheidungen: KarriereEndeEntscheidung[];
  /** Saisonende: Vertraege der Karriereenden sind beendet (ohne Zahlung), Spieler aus Kader und Ausland genommen. */
  ausgefuehrt: boolean;
  /** Saisonwechsel: die Wiedergeburten mit 18 sind gebucht. */
  wiedergeboren: boolean;
  /** Buch nur durch Verletzungen angelegt: die Entscheidungen der Saisonmitte stehen noch aus. */
  vorDerMitte?: true;
};

export type Team = {
  teamId: string;
  shortCode: string;
  name: string;
  logoPath?: string | null;
  budget: number;
  cash: number;
  identityId: string;
  humanControlled: boolean;
  rosterLimit: number;
  rosterMinTarget?: number | null;
  rosterOptTarget?: number | null;
  /** KADER-REGEL (29.11.): abgeleitete Kopie der Kader-Verschiebung der Saison (0 oder 2), siehe `TeamIdentity.kaderPlus`. */
  kaderPlus?: number;
  /** MINDESTKADER +1 (21.12.): abgeleitete Kopie des Zusatzes nur auf das Minimum, siehe `TeamIdentity.kaderMinExtra`. */
  kaderMinExtra?: number;
};

export type TeamControlMode = "manual" | "ai" | "passive";

// Save-/gameplay-level control. This controls local AI/manual/passive behavior
// in simulations and singleplayer flows, but it does not grant multiplayer
// write permissions. Online writes are authorized by teamOwnership.
export type TeamControlSettings = {
  teamId: string;
  controlMode: TeamControlMode;
  ownerId?: string | null;
  // Legacy local owner slot for old saves/UI filters. Keep for compatibility;
  // do not use as final online multiplayer ownership.
  ownerSlot?: string | null;
  displayLabel?: string | null;
  aiLineupPreviewEnabled: boolean;
  aiLineupApplyEnabled?: boolean;
  aiLineupAutoApplyEnabled: boolean;
  aiTransferPreviewEnabled: boolean;
  aiTransferAutoApplyEnabled: boolean;
  aiSellPreviewEnabled: boolean;
  aiSellAutoApplyEnabled: boolean;
  /**
   * KREDIT-BUDGET, das dieses Team anderen Teams zur Verfuegung stellt (Mio).
   *
   * CHRIS: „wie kann man als spieler kredite an AI Teams anbieten? die picken ja direkt ihre
   * spieler das heißt wenn ich z.B. C-C spiele wäre es gut wenn das geht, die sollen damit ihr geld
   * verdienen! … sonst muss es eine möglichkeit geben, ein budget für kredite vorab festzulegen an
   * dem andere teams sich bedienen können."
   *
   * Nur fuer von Hand gefuehrte Teams von Belang: KI-Teams entscheiden selbst und stellen ihr Geld
   * ohnehin zur Verfuegung. Fuer ein manuell gefuehrtes Team ist ein Team-Kredit dagegen eine
   * Entscheidung ueber das Geld des Spielers — ohne gesetztes Budget taucht es gar nicht erst als
   * Geldgeber auf. `null`/`0` heisst also „verleihe nichts"; das ist der Startwert.
   *
   * Gegenzaehler ist die bereits verliehene Summe: es kann nie mehr als dieses Budget gleichzeitig
   * draussen sein.
   */
  lendingBudget?: number | null;
  /**
   * DELEGATION JE BEREICH (Chris, 18.11., docs/design/mehrspieler-delegation-18-11.md): welcher
   * Bereich eines MENSCHLICHEN Teams von der KI erledigt wird. Nur fuer `controlMode: "manual"` von
   * Belang. Fehlt das Feld, gilt die Voreinstellung des Besitzers (`resolveTeamDelegation` in
   * lib/foundation/team-delegation.ts): Chris/Franky „voll selbst“ (= Verhalten wie vor dem Feld),
   * Ramona „Halbautomatik“.
   */
  delegation?: TeamDelegation | null;
  notes?: string | null;
  strategyLock?: string | null;
};

/** Die Bereiche, die ein menschlicher Manager selbst entscheidet oder an die KI abgibt. */
export type DelegationBereich = "einsatzliste" | "draft" | "transfers" | "training" | "gebaeude" | "sponsor" | "ausruestung" | "vorstand" | "kapitaen" | "ereignisse" | "marketing";

/** Die drei festen Stufen; Einzelschalter in `TeamDelegation.bereiche` gehen ihnen vor. */
export type DelegationStufe = "voll_selbst" | "halbautomatik" | "voll_ki";

export type DelegationWahl = "selbst" | "ki";

export type TeamDelegation = {
  stufe: DelegationStufe;
  /** Einzelschalter je Bereich; ueberschreiben die Stufe. */
  bereiche?: Partial<Record<DelegationBereich, DelegationWahl>> | null;
  /**
   * „Mensch ueberschreibt, KI respektiert das“ fuer das Training: Spieler, deren Trainingsmodus/
   * -klasse der Mensch selbst gesetzt hat. Die delegierte KI fasst sie nicht an, bis der Mensch
   * den Spieler zurueck auf KI stellt (`/api/training` mit `zurueckAufKi: true`).
   */
  trainingSelbstSpielerIds?: string[] | null;
  geaendertAm?: string | null;
};

export type TeamStrategyBias = {
  cashPriority: number;
  valuePriority: number;
  starPriority: number;
  riskTolerance: number;
  wageSensitivity: number;
  sellForProfitAggression: number;
  shortContractPreference: number;
  longContractPreference: number;
  loyaltyBias: number;
  harmonyStrictness: number;
  rosterDepthPreference: number;
  eliteSmallRosterPreference: number;
};

export type TeamStrategyLevel = "low" | "medium" | "high";

export type TeamStrategyProfile = {
  teamId: string;
  teamCode?: string;
  teamName?: string;
  strategyVersion?: string;
  strategySummary: string;
  buyStyle: string;
  sellStyle: string;
  contractStyle: string;
  rosterStyle: string;
  fantasyTheme?: string | null;
  loreTheme?: string | null;
  preferredArchetypes: string[];
  secondaryArchetypes?: string[];
  avoidedArchetypes: string[];
  dislikedArchetypes?: string[];
  preferredRaces: string[];
  dislikedRaces?: string[];
  avoidedRaces: string[];
  preferredClasses: string[];
  dislikedClasses?: string[];
  avoidedClasses: string[];
  preferredTraits?: string[];
  dislikedTraits?: string[];
  rosterMinTarget?: number | null;
  rosterOptTarget?: number | null;
  prefersDepth?: TeamStrategyLevel;
  prefersStars?: TeamStrategyLevel;
  prefersAllrounders?: TeamStrategyLevel;
  prefersSpecialists?: TeamStrategyLevel;
  shortContractsBias?: TeamStrategyLevel;
  longContractsBias?: TeamStrategyLevel;
  spendAggression?: TeamStrategyLevel;
  saveDiscipline?: TeamStrategyLevel;
  overpayTolerance?: TeamStrategyLevel;
  sellAggression?: TeamStrategyLevel;
  profitSellBias?: TeamStrategyLevel;
  loyaltyPreference?: TeamStrategyLevel;
  riskToleranceLevel?: TeamStrategyLevel;
  emergencyBuyBias?: TeamStrategyLevel;
  powBias?: number | null;
  speBias?: number | null;
  menBias?: number | null;
  socBias?: number | null;
  lineupStyleNote?: string | null;
  transferStyleNote?: string | null;
  sellStyleNote?: string | null;
  hardNoGos: string[];
  lockedNoGos?: string[];
  strategyWarnings?: string[];
  notes?: string | null;
  bias: TeamStrategyBias;
};

export type FormCardColor = "red" | "green" | "blue" | "yellow";

export type FormCardRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  playerName: string;
  cardColor: FormCardColor;
  cardValue: number;
  createdAt: string;
};

export type TeamPowerCategory = "power" | "speed" | "mental" | "social" | "flex";
export type TeamPowerEffectType = "self_boost" | "support_boost" | "snipe_debuff" | "field_debuff" | "rivalry_debuff";
export type TeamPowerTargetMode = "self" | "single_top" | "single_rival" | "single_rank_neighbor" | "rank_band";
export type TeamPowerConditionalTrigger = "rival_top8_discipline" | "target_top8_discipline";
export type TeamPowerAttributeTag =
  | "power"
  | "health"
  | "determination"
  | "stamina"
  | "speed"
  | "dexterity"
  | "awareness"
  | "intelligence"
  | "will"
  | "charisma"
  | "spirit"
  | "torment";

export type TeamPowerRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  label: string;
  description: string;
  category: TeamPowerCategory;
  effectType: TeamPowerEffectType;
  targetMode: TeamPowerTargetMode;
  targetLimit: number;
  conditionalBonusPct?: number;
  conditionalTrigger?: TeamPowerConditionalTrigger;
  conditionalDescription?: string;
  source: "team_identity" | "facility";
  sourceRank?: number;
  sourceFacilityId?: string;
  modifier: number;
  positiveAttributeTags?: TeamPowerAttributeTag[];
  negativeAttributeTag?: TeamPowerAttributeTag | null;
  chargesTotal: number;
  selectedForSeason: boolean;
  isPassive?: boolean;
  createdAt: string;
};

export type TeamFacilityRecord = {
  level: number;
  enabled: boolean;
  conditionPct?: number;
  activeVariant?: string;
  lastPaidSeasonId?: string;
  disabledReason?: string;
};

export type TeamFacilityCollection = {
  facilities: Record<string, TeamFacilityRecord>;
  /** GEBAEUDE_ARTEN (21.12.): ABGELEITET, nie gespeichert (`getTeamFacilityState` setzt ihn bei jedem Lesen neu). Gesetzt = Fanshop ist ein Fanartikel-Gebaeude mit diesem Fan-Faktor; fehlt = alte Zahlen. */
  fanartikelFaktor?: number;
  /** GEBAEUDE_WERTE (24.12.): ABGELEITET, nie gespeichert (wie `fanartikelFaktor`). Gesetzt = neue Trainingsgebäude-Werte; fehlt = Katalogwerte. */
  gebaeudeWerte?: GebaeudeWerteKontext;
};

export type GebaeudeWerteKontext = {
  /** Akademie nach Alter (bis 23) statt nach F/E/D: nur wo die Alter-Regel gilt. */
  akademieNachAlter: boolean;
  /** Der Spezialtrakt behandelt Leiden nur, wo die Behandlungs-Regel gilt (sonst verschweigt die Karte die Plätze). */
  leidenPlaetze: boolean;
  /** GELDGEBÄUDE (24.12., Scheibe 3): Faktoren für Fanshop und Marketing-Zentrale. Fehlt = bisherige Einnahmen. */
  geld?: GeldGebaeudeKontext;
  /** GEHALTSFALLE (01.01.): Stufe 1 von Fanshop und Marketing-Zentrale ist guenstig und ohne Unterhalt. */
  einstiegGuenstig?: boolean;
};

export type GeldGebaeudeKontext = {
  // Alle Felder werden erst beim Lesen gerechnet (`geldGebaeudeKontextFuer`).
  readonly fanFaktor: number;
  readonly ligaFaktor: number;
  readonly wirtschaftsFaktor: number;
  /** Marketing-Betrag der Kasse je Saison (C). Wird erst beim Lesen gerechnet (Marketing liest Moral und Kader). */
  readonly marketingKasse: number;
};

/**
 * Ein vom Sponsor geliehenes Gebäude. `zustandPct` ist die Vertragsvariable: derselbe Gebäudetyp
 * auf derselben Stufe kann neu oder gebraucht verliehen werden und ist dann verschieden wertvoll.
 * `ruht` schaltet die Leihe ab, wenn die Rangmarke des Vertrags gerissen ist — der Cash-Verzicht
 * laeuft dabei weiter.
 */
/**
 * DER LEIH-BLOCK EINER SPONSOR-KARTE — bei der Erzeugung eingefroren, bei der Unterschrift 1:1 in
 * den Vertrag kopiert. Fehlt er, ist es eine reine Cash-Karte.
 *
 * Strukturell (keine Importe aus `lib/sponsor`) gehalten, damit der Datentyp nicht an der
 * Rechenschicht haengt; gebaut wird er ausschliesslich von `verteileLeihgabenAufSlate`.
 */
export type SponsorOfferLeihe = {
  facilityId: string;
  /** ASCII-Schreibweise der Rarität, wie in `lib/sponsor/sponsor-leihe.ts`. */
  raritaet: "gewoehnlich" | "magisch" | "selten" | "legendaer";
  /** Umwandlungskurs dieser Rarität (1,4 / 1,8 / 2,3 / 3,0). */
  kurs: number;
  /** Gebäudestufe je Vertragsjahr. */
  stufenreihe: number[];
  /** Cash-Verzicht je Vertragsjahr — steckt bereits in der Leiter (E1), ist KEINE Abzugszeile. */
  verzichtJeSaison: number[];
  /** Was der Sponsor je Vertragsjahr bereitstellt — Anrechnungsbasis der Übernahme. */
  leihwertJeSaison: number[];
  /** Zustand des Gebäudes bei Übergabe (0..100) — die Vertragsvariable aus E7. */
  startZustandPct: number;
  /**
   * DIE RANGMARKE: bis zu welchem Tabellenplatz das geliehene Gebäude wirkt. Bei Unterschrift
   * eingefroren, relativ zum Startblock, nie darüber (Abschnitt 4.4). Darunter **ruht** das
   * Gebäude — der Cash-Verzicht läuft trotzdem weiter, das ist der Preis des Risikos.
   *
   * Fehlt sie, wirkt die Leihe unbedingt (Angebote aus der Zeit vor Schritt 6).
   */
  rangmarke?: number;
  /** Wie hart die Marke gesetzt ist: `hart` = eigener Startblock, `mild` = ein Block darunter. */
  rangmarkenHaerte?: "mild" | "hart";
  /** Selbstbaukosten der zuletzt erreichten Stufe — Grundlage des Übernahmepreises. */
  katalogkostenEndstufe: number;
};

export type SponsorLeihgabeRecord = {
  facilityId: string;
  stufe: number;
  zustandPct: number;
  ruht?: boolean;
  /** Der Vertrag, aus dem die Leihe stammt — fuer Anzeige und Aufraeumen beim Vertragsende. */
  seasonId: string;
  offerId?: string;
};

/**
 * DAS ANGEBOT AM VERTRAGSENDE: das geliehene Gebäude behalten, zum Preis aus
 * `berechneUebernahmepreis` (Katalogkosten − bereitgestellter Leihwert − geerbte Reparatur).
 *
 * Es entsteht beim Saisonwechsel, wenn ein Sponsorvertrag mit Leihe auslaeuft, und verschwindet,
 * sobald das Team zugreift oder ablehnt. Nimmt es niemand an, faellt das Gebäude ersatzlos weg —
 * das Team steht wieder auf seinem eigenen Bestand.
 */
export type SponsorUebernahmeAngebot = {
  teamId: string;
  /** Saison, in der das Angebot auf dem Tisch liegt. */
  seasonId: string;
  facilityId: string;
  /** Die zuletzt geliehene Stufe — die bekommt man, keine andere. */
  stufe: number;
  /** Zustand bei der Uebergabe. Nach drei Saisons Verschleiss ist das der halbe Preisunterschied. */
  zustandPct: number;
  preis: number;
  /** Der Vertrag, aus dem die Leihe stammte. */
  offerId?: string;
};

export type FacilityEventRecord = {
  eventId: string;
  seasonId: string;
  teamId: string;
  facilityId: string;
  previousLevel: number;
  nextLevel: number;
  cost: number;
  timestamp: string;
  /** Spieltag, in dessen Zeitungsausgabe das Ereignis gehoert (beim Spieltagswechsel gesetzt, `lib/zeitung/archiv.ts`). */
  matchdayId?: string | null;
  source:
    | "manual_facility_upgrade"
    | "manual_facility_downgrade"
    | "facility_build_started"
    | "facility_build_completed"
    | "facility_upkeep_paid"
    | "facility_upkeep_unpaid"
    | "facility_income_collected"
    | "facility_condition_decay"
    | "manual_facility_maintenance";
  previousConditionPct?: number;
  nextConditionPct?: number;
  /** GEBAEUDE_UEBERSCHUSS (21.12.): gesetzt, wenn die KI diesen Bau aus dem Ueberschuss bezahlt hat (Art des Rendite-Gebaeudes); zaehlt nicht gegen Investitionstopf und Baufreigabe. */
  ausUeberschuss?: "fanshop" | "marketing" | "stadion" | "bedarf";
};

export type TeamSeasonObjectiveCategory =
  | "sport"
  | "finance"
  | "transfer"
  | "roster"
  | "facility"
  | "development"
  | "morale"
  | "player"
  | "sponsor";

/** @deprecated Legacy star-tier archetype. Superseded by SponsorCurveShape + SponsorRarity. Kept only for
 * back-compat reading of old saves during migration; the active model no longer assigns it. */
export type SponsorArchetype = "security" | "performance" | "identity";

/**
 * Rarity replaces the old 1..5 star tier as the Etat (total-payout) dial. Bounded spread (see
 * SPONSOR_RARITIES in lib/sponsor/sponsor-curve-shapes.ts): gewöhnlich (lowest) → legendär (highest),
 * factors 0.90 / 1.00 / 1.07 / 1.15 — salary-anchored, so it never dwarfs a team's wage bill.
 */
export type SponsorRarity = "gewöhnlich" | "magisch" | "selten" | "legendär";

/**
 * NUR NOCH LESEN. Thematische Familie einer alten Kurvenform. Die Angebotserzeugung wuerfelt seit dem
 * Aufraeumen des Sponsor-Cutovers die sechs Modellkurven (siehe SPONSOR_V2_CURVES) und kennt keine
 * Familien mehr; dieser Typ existiert fuer die Anzeige und Abrechnung von Altvertraegen.
 */
export type SponsorCurveFamily = "titel" | "europa" | "stetig" | "aufstieg" | "sicherheit";

/**
 * Die Kurvenform beschreibt, WO ueber die Endtabelle (Platz 1..32) das feste Etat eines Sponsors sitzt.
 *
 * War zwischen dem V2-Cutover und dem Ligaleiter-Umbau (sponsor-liga-leiter.ts) nur noch ein
 * Anzeige-Etikett ohne Wirkung auf die Auszahlung. Seit dem Umbau ist sie WIEDER ein Erzeugungs-Feld:
 * jedes Angebot zieht eine der 11 Formen (sponsor-tier-pool.ts), und `sponsorKurvenLeiter`
 * (sponsor-liga-leiter.ts) normiert sie auf denselben Erwartungswert wie die neutrale Ligaleiter — die
 * Form entscheidet also NUR NOCH, wo das Geld liegt, nicht wie viel es insgesamt ist. Die 11
 * `reference`-Arrays dazu stehen in lib/sponsor/sponsor-curve-shapes.ts.
 */
export type SponsorCurveShape =
  | "titeljaeger"
  | "meisterschale"
  | "koenigsklasse"
  | "europapokal"
  | "conference"
  | "stetig"
  | "mittelfeld"
  | "aufsteiger"
  | "konsolidierung"
  | "sicherheit"
  | "klassenerhalt";

/**
 * `improvement` (Tabellenziel) und `overperformance` (Ueberperformance) werden NICHT MEHR ERZEUGT — die
 * beiden Module gehoerten zum alten Sponsorsystem und sind aus der Angebotserzeugung entfernt. Sie
 * bleiben Teil des Typs, weil Vertraege und Angebote in bestehenden Spielstaenden sie tragen und
 * Anzeige, Evaluator und Abrechnung sie weiter verstehen muessen. Wer sie wieder BAUT, bricht
 * tests/sponsor-v1-erzeugung-tot.test.ts.
 */
export type SponsorOfferComponentKind = "base" | "rank" | "improvement" | "special" | "overperformance";

/**
 * Eine Stufe eines mehrstufigen Sonderziels (TEIL B). `threshold` ist die (aufsteigend sortierte)
 * Mindest-Metrik, ab der die Stufe erreicht ist; `fraction` der Anteil des `rewardCash`, der bei dieser
 * Stufe ausgezahlt wird (z. B. 0.4 / 0.7 / 1.0 für 40/70/100 %). `label` ist die UI-Beschriftung der Stufe.
 */
export type SponsorObjectiveStage = {
  threshold: number;
  fraction: number;
  label: string;
};

export type SponsorOfferComponent = {
  componentId: string;
  kind: SponsorOfferComponentKind;
  label: string;
  targetValue: number | string;
  rewardCash: number;
  penaltyCash?: number;
  specialKey?: string | null;
  /**
   * TEIL B — mehrstufiges Sonderziel: anteilige Auszahlung je erreichter Stufe. Rückwärtskompatibel
   * optional: fehlt `stages`, bleibt das Sonderziel binär (Fraction 0 oder 1 über den bestehenden
   * Evaluator-Pfad). Stufen sind aufsteigend nach `threshold` zu lesen; der Evaluator liefert die höchste
   * erreichte Stufen-Fraction, die Settlement zahlt `rewardCash * fraction`.
   */
  stages?: SponsorObjectiveStage[];
  /**
   * TEIL B — Beliebtheits-Impuls (Spotlight) bei Erfüllung. Roh-Magnitude (grob 0..1), die als
   * ZUSÄTZLICHES, LIGA-ZENTRIERTES Signal in die Beliebtheits-Fortschreibung der Folge-Saison einfließt
   * (Σ über die Liga ≈ 0). Skaliert mit der erreichten Stufen-Fraction. Rückwärtskompatibel optional.
   */
  spotlightBonus?: number;
  /**
   * NUR NOCH LESEN (Altvertraege): beim SIGNIEREN eingefrorene Rate für lineare, gedeckelte Module:
   * - `kind: "overperformance"` zahlt `min(rewardCash, ratePerUnitC × max(0, targetValue − finalRank))`,
   *   wobei `targetValue` der eingefrorene Erwartungsrang und `rewardCash` der Cap ist.
   * - `kind: "improvement"` (neuer per-Platz-Modus) zahlt `min(rewardCash, ratePerUnitC × max(0, startRank − finalRank))`.
   * Fehlt `ratePerUnitC`, gilt der Legacy-Binär-Pfad (Improvement: rewardCash bei ≥ targetValue Plätzen).
   */
  ratePerUnitC?: number;
  /** P3 — Kappungsgrenze in Plätzen für die per-Einheit-Module (max. vergütete Ränge/Plätze). */
  maxUnits?: number;
};

export type SponsorDemandProfile = "safe" | "balanced" | "ambitious" | "elite";

export type SponsorTermSeasons = 1 | 2 | 3;

export type SponsorNegotiationProfile = "safe" | "balanced" | "ambitious";

export type SponsorEventType = "activation_bonus" | "clause_trigger" | "partner_conflict" | "sponsor_termin";

export type SponsorEventRecord = {
  eventId: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  matchday: number;
  eventType: SponsorEventType;
  sponsorName: string;
  cashDelta: number;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  message: string;
};

/**
 * SPONSORSYSTEM V3 — die bei Unterschrift eingefrorenen Konditionen (Sponsor-Ligaleiter: Sockel nach
 * Startrang + Wertungstopf nach Endrang, seit dem Ligaleiter-Umbau).
 *
 * `rankLadder[finalRank - 1]` ist die FERTIG GETILTETE Leiter `L(f) = M(f) + beta·(M(f) − A)` — die
 * Auszahlung vor Untergrenze und Sonderziel. `baseLadder` ist dieselbe Leiter OHNE Tilt — beim
 * Live-Pfad die geshapete Ligaleiter (`sponsorKurvenLeiter`, sponsor-liga-leiter.ts), bei aus der
 * Migration gehobenen Altvertraegen weiterhin die reine Preisgeld-Benchmark; sie steht mit im
 * Vertrag, damit Anzeige und Abrechnung zeigen koennen, WOVON die gewaehlte Karte abweicht, ohne die
 * Liga-Groessen des Unterschriftszeitpunkts noch einmal zu rekonstruieren.
 *
 * Die vollstaendige Auszahlung liefert `sponsorV3Settle` in lib/sponsor/sponsor-v3-model.ts.
 */
export type SponsorV3ContractTermsRecord = {
  version: 3;
  rankLadder: number[];
  baseLadder: number[];
  anchor: number;
  tilt: number;
  cardKey: string;
  cardName: string;
  rarity: string;
  startRank: number;
  goalKey: string | null;
  goalP: number;
  goalSize: number;
  salaryFactor: number;
  floor: number;
  /** Kurvenform, aus der `baseLadder` gebaut wurde — nur Anzeige, siehe SponsorCurveShape. */
  curveShape?: SponsorCurveShape;
  /**
   * V4-Zielachse: wofuer dieser Sponsor zahlt, gemessen gegen die bei Angebotserzeugung
   * eingefrorene eigene Ausgangslage. Fehlt bei der Basis-Karte und bei Altvertraegen.
   */
  axis?: { key: string; baseline: number; scale: number; offset: number };
  /**
   * ENTFALLEN: `advance` (V4-Vorschuss, bei Unterschrift ausgezahlt und am Saisonende samt Gebuehr
   * verrechnet). Sponsorgeld flieszt jetzt ausnahmslos am Saisonende — Begruendung in
   * sponsor-v3-model.ts. Das Feld wird BEWUSST nicht neu deklariert: gespeicherte Vertraege aus
   * laufenden Spielen tragen es noch, aber keine Rechenstelle liest es mehr, und ein Typ, der es
   * weiter kennt, wuerde genau dazu einladen.
   */
  /**
   * Cash-Verzicht der Gebäude-Karte (E1), der in dieser Leiter BEREITS steckt. Dokumentarisch —
   * und die Grundlage dafür, dass der Mehrjahres-Roll ihn beim Neubau der Leiter wieder abzieht.
   * Fehlt bei reinen Cash-Karten und bei Altverträgen.
   */
  leihVerzicht?: number;
};

/**
 * LEGACY-FELD: die eingefrorenen Konditionen des abgeloesten V2-Modells, wie sie in Spielstaenden von
 * vor dem V3-Umbau stehen. Sie werden NICHT mehr gerechnet — die einmalige, versionierte Migration
 * (`lib/sponsor/sponsor-v3-migration.ts`) ersetzt sie bei jedem noch nicht abgerechneten Vertrag
 * durch die V3-Basisleiter. Der Typ bleibt nur, damit das Lesen alter Saves typisiert bleibt.
 */
export type SponsorLegacyV2TermsRecord = {
  version: 2;
  rankLadder?: number[];
  rarity?: string;
  goalKey?: string | null;
  [key: string]: unknown;
};

export type SponsorOffer = {
  offerId: string;
  seasonId: string;
  teamId: string;
  archetype: SponsorArchetype;
  /**
   * WIEDER EIN ERZEUGUNGS-FELD (Sponsor-Ligaleiter, sponsor-liga-leiter.ts): die Kurvenform bestimmt,
   * WO auf der Sockel+Wertungstopf-Leiter dieses Angebot sein Geld hat — `sponsorKurvenLeiter` liest
   * sie beim Bauen der `sponsorV3`-Konditionen. War zwischenzeitlich (V2/V3-Cutover bis zu diesem
   * Umbau) nur noch ein Anzeige-Feld an Alt-Angeboten; optional bleibt sie trotzdem, weil sehr alte
   * Spielstaende sie erst beim Laden ueber `normalizeLegacySponsors` (save-repository.ts) bekommen.
   */
  curveShape?: SponsorCurveShape;
  /** Rarity = the Etat dial that replaced the legacy star tier (transitional-optional; required after cutover). */
  rarity?: SponsorRarity;
  name: string;
  flavor: string;
  components: SponsorOfferComponent[];
  totalUpsideEstimate: number;
  commercialRating?: number;
  sponsorBrandId?: string;
  sponsorParentBrandId?: string;
  variantKey?: string;
  termSeasons?: SponsorTermSeasons;
  negotiationProfile?: SponsorNegotiationProfile;
  demandProfile?: SponsorDemandProfile;
  teamQualityRank?: number;
  /** Exactly one offer per team uses challenge specials (axis / salary / transfer). */
  isChallengeOffer?: boolean;
  /**
   * Golden-Sponsor-Los: höchstens EIN Slot/Team kann golden werden (underdog-/beliebtheits-gewichtet,
   * mit Cooldown). Golden ist KEIN eigener Rarity-Sprung — der Offer behält seine rarity — sondern hebt
   * die Rang-Meilenstein-Komponente (gedeckelt). Wird in chooseSponsorOffer in den Vertrag mitkopiert.
   */
  isGolden?: boolean;
  /**
   * P4 — Baukasten: stabile Liste der Modul-IDs, aus denen dieses Angebot zusammengesetzt ist (Cash-Module
   * = die `components`, plus nicht-Cash-Perks wie „Spotlight ×2" bei legendär/golden). Rein deskriptiv für
   * UI/Debug; die Auszahlung läuft weiter über `components`. Optional/rückwärtskompatibel.
   */
  moduleIds?: string[];
  /**
   * DIE GEBÄUDE-LEIHE DIESER KARTE (E1). Gesetzt heisst: weniger Cash, dafür ein Gebäude. Der
   * Verzicht steckt bereits in der Leiter (`sponsorV3.leihVerzicht`) — hier steht, wofür.
   */
  sponsorLeihe?: SponsorOfferLeihe;
  /** SPONSORSYSTEM V3: eingefrorene Konditionen. Jedes erzeugte Angebot traegt sie. */
  sponsorV3?: SponsorV3ContractTermsRecord;
  /** LEGACY, nur noch gelesen: V2-Konditionen aus Spielstaenden von vor dem V3-Umbau. */
  sponsorV2?: SponsorLegacyV2TermsRecord;
  /** SPONSOREN MIT STERNEN (07.12., lib/sponsors/sponsor-sterne-angebote.ts): Profil der Marke unter dem Stempel "sterne". */
  sponsorSterne?: SponsorSterneProfil;
};

export type SponsorCommercialRating = {
  score: number;
  /** Erwartete Rarity aus dem Kommerz-Score (ersetzt den früheren 1..5-Sterne-Hint). */
  rarityHint: SponsorRarity;
  breakdown: {
    recentPerformance: number;
    rosterPotential: number;
    prestige: number;
  };
  inputs: {
    lastSeasonRank: number | null;
    avgWeightedRank: number | null;
    qualityRank: number | null;
    marketValuePercentile: number;
    axisPercentile: number;
    depthScore: number;
    prestigeMedalScore: number;
  };
};

export type TeamSponsorContractPayouts = {
  baseFirstPaid?: boolean;
  baseSecondPaid?: boolean;
  rankPaid?: boolean;
  improvementPaid?: boolean;
  specialPaid?: boolean;
};

export type TeamSponsorContract = {
  seasonId: string;
  teamId: string;
  offerId: string;
  archetype: SponsorArchetype;
  /** Die Kurvenform des unterschriebenen Angebots, 1:1 uebernommen (siehe `SponsorOffer.curveShape`). */
  curveShape?: SponsorCurveShape;
  /** Rarity — the Etat dial that replaced the legacy star tier (transitional-optional; required after cutover). */
  rarity?: SponsorRarity;
  name: string;
  chosenAt: string;
  startRank: number | null;
  components: SponsorOfferComponent[];
  payouts: TeamSponsorContractPayouts;
  commercialRating?: number;
  sponsorBrandId?: string;
  sponsorParentBrandId?: string;
  variantKey?: string;
  termSeasons?: SponsorTermSeasons;
  seasonsRemaining?: number;
  negotiationProfile?: SponsorNegotiationProfile;
  demandProfile?: SponsorDemandProfile;
  teamQualityRankAtSign?: number;
  /** Golden-Sponsor-Vertrag (aus dem gewählten Offer mitkopiert) — Rang-Payout-Boost gedeckelt. */
  isGolden?: boolean;
  /**
   * Die Gebäude-Leihe dieses Vertrags, 1:1 vom Angebot übernommen. Sie ist die Quelle für die
   * Leihgabe im Season-State, für den Stufen-Aufstieg beim Saisonwechsel und für den
   * Übernahmepreis am Vertragsende.
   */
  sponsorLeihe?: SponsorOfferLeihe;
  /**
   * LOCKED-AT-SIGNING Rang-Payout-Leiter: `lockedRankPayoutLadder[finalRank - 1]` = die volle
   * getSponsorPayoutForFinalRankAndTier-Summe für diesen Endrang, berechnet mit dem Anker + salaryFactor
   * ZUM ZEITPUNKT DER UNTERSCHRIFT. Das Settlement zahlt am erreichten Endrang aus dieser gespeicherten
   * Leiter (statt die Kurve aus den Season-End-Ankern neu abzuleiten), sodass eine Anker-/salaryFactor-Drift
   * über die Saison die Auszahlung eines bereits unterschriebenen Vertrags nicht mehr verändert. Fehlt das
   * Feld (Altsaves vor diesem Fix), fällt das Settlement auf die alte Season-End-Ableitung zurück.
   */
  lockedRankPayoutLadder?: number[];
  /** salaryFactor zum Zeitpunkt der Unterschrift — für konsistente Meilenstein-Anzeige im Settlement. */
  salaryFactorAtSign?: number;
  /**
   * SPONSORSYSTEM V3: beim Unterschreiben aus dem Angebot mitkopierte Konditionen. Fehlt das Feld,
   * stammt der Vertrag aus einem Spielstand von vor dem V3-Umbau; die einmalige, versionierte
   * Migration (`lib/sponsor/sponsor-v3-migration.ts`) setzt es beim Laden nach.
   */
  sponsorV3?: SponsorV3ContractTermsRecord;
  /** LEGACY, nur noch gelesen: V2-Konditionen aus Spielstaenden von vor dem V3-Umbau. */
  sponsorV2?: SponsorLegacyV2TermsRecord;
  /**
   * SPONSOR-TOPF (24.11., lib/sponsors/): Vertragsart, gewaehlte Laufzeit, Farb-Partner und Treue des neuen Systems. Nur gesetzt, wenn
   * der Vertrag unter dem Stempel `seasonState.sponsorRegel` ("topf") unterschrieben oder dorthin ueberfuehrt wurde.
   */
  sponsorTopf?: SponsorTopfVertrag;
};

export type ScoutIntelSource = "watchlist" | "wishlist_mirror" | "passive_need" | "roster" | "auftrag";

export type ScoutWissenStand = {
  /** Verzeichnis der Spieler, die irgendein Team kennt; die Einträge verweisen auf die Stelle darin. */
  ids: string[];
  /** Je Team `nummer.prozent.tag[.folge]`, getrennt durch `;`. */
  teams: Record<string, string>;
  /** Spieltag-Schlüssel des letzten Scout-Laufs bzw. der letzten Duelle (nie zweimal je Spieltag). */
  gelaufen?: string;
  duelle?: string;
  /** Je Team Spieler, die der Mensch auffrischen will; sie kommen beim nächsten Lauf zuerst dran. */
  /** Fertige Suchprofile der Manager je Team und Auftrag (je Profil einmal; `sig` = Profil, für das gemeldet wurde). */
  fertig?: Record<string, Record<string, { sig: string; schluessel: string; saisonId: string; grund: "ziel" | "leer" }>>;
  auffrischen?: Record<string, string[]>;
  /** Je Team die Saison, in der der einmalige Lauf vor dem Draft (8.000 Punkte) schon gelaufen ist. */
  vorDraft?: Record<string, string>;
};

export type PlayerScoutIntelRecord = {
  playerId: string;
  teamId: string;
  seasonId: string;
  source: ScoutIntelSource;
  certainty: number;
  startedAt: string;
  lastTickAt: string | null;
  ticksCompleted: number;
  /**
   * Geparkt (seit 11.11.): Wunschlisten-Eintrag außerhalb der aktiven Scouting-Queue (fertig
   * gescoutet oder unter die aktiven Plätze sortiert). Fortschritt bleibt erhalten, tickt aber
   * nicht und belegt keinen Slot. Fehlt bei alten Saves = aktiv.
   */
  parked?: boolean;
  /** Quelle `auftrag` (Scouting-Aufträge, 13.12.): der Auftrag, der den Spieler gesichtet hat (`seasonState.scoutAuftraegeByTeamId`). */
  auftragId?: string;
  /**
   * Quelle `auftrag`, Wissen für alle Gesichteten (14.12.): Zeitpunkt der letzten Sichtung bzw. Pflege (Spieljahr und Spieltag). Daraus verblasst die
   * Sicherheit (`lib/scouting/scout-wissen.ts`). Fehlt = altes Wissen ohne Verblassen.
   */
  sichtJahr?: number;
  sichtSpieltag?: number;
  /** Warum der Gesichtete nicht passte: `art:schluessel:schwelle` des ersten verfehlten Ziels (nur Kurzbericht, kein Fund). */
  grund?: string;
};

/**
 * SCOUTING-AUFTRÄGE (13.12., docs/design/scouting-auftraege-kern-13-12.md, Stempel `seasonState.scoutAuftragRegel`).
 * Ein Auftrag sagt dem Scout, wo er suchen soll. Alles Folgende liegt je Team in `seasonState.scoutAuftraegeByTeamId`.
 */
export type ScoutAuftragQuelle = "mensch" | "chefscout" | "ki";
export type ScoutAuftragAchse = "pow" | "spe" | "men" | "soc";
/** Verdeckte Stärken kennen nur drei Stufen: solide ab 55, stark ab 65, Spitze ab 75. */
export type ScoutStaerkeStufe = "solide" | "stark" | "spitze";
export type ScoutAttributName =
  | "power" | "health" | "stamina" | "intelligence" | "awareness" | "determination"
  | "speed" | "dexterity" | "charisma" | "will" | "spirit" | "torment";

/** Suchbereich (genau einer). Achse, Klasse, Rasse und „offen“ sind für jeden sichtbar; die Disziplin liegt im Nebel. */
export type ScoutAuftragBereich =
  | { art: "achse"; achse: ScoutAuftragAchse; ab: number }
  | { art: "disziplin"; disziplinId: string; stufe: ScoutStaerkeStufe }
  | { art: "klasse"; className: string }
  | { art: "rasse"; race: string }
  /** Kampfrolle (öffentlich sichtbar, Quelle `data/generated/kampfrollen.json` plus Heiler-Tags). */
  | { art: "rolle"; rolle: ScoutRolle }
  /** „Bedarf“: der Chefscout wählt je Spieltag die größte Lücke des Kaders (`ScoutAuftragTeamStand.bedarf`); der k-te Bedarfs-Auftrag nimmt die k-te Lücke. */
  | { art: "bedarf" }
  | { art: "offen" };

export type ScoutRolle = "nahkampf" | "fernkampf" | "magie" | "heiler" | "assassine";

/** Stärke (bis zu zwei je Auftrag). */
export type ScoutAuftragStaerke =
  | { art: "achse"; achse: ScoutAuftragAchse; ab: number }
  | { art: "disziplin"; disziplinId: string; stufe: ScoutStaerkeStufe }
  | { art: "attribut"; attribut: ScoutAttributName; stufe: ScoutStaerkeStufe };

/** Marktwert und Gehalt sind immer exakt bekannt, deshalb sind diese Filter immer scharf (Gehalt je Saison, Einheit C). */
export type ScoutAuftragFilter = {
  marktwertVon?: number | null;
  marktwertBis?: number | null;
  gehaltBis?: number | null;
  /** Standard false = nur freie Spieler; true = auch Spieler anderer Teams. */
  auchAndereTeams?: boolean;
  /** Kombinierter Suchbereich (19.12.): mehrere Kriterien zugleich. Fehlt = es gilt `bereich`. */
  suche?: ScoutAuftragSuche;
  /** Suchprofil nach erstem Eindruck (Scout-Plan, 22.12.; Stempel `scoutKraft`, `lib/scouting/scout-profil.ts`). */
  profil?: ScoutProfilSuche;
};

export type ScoutProfilAlter = "u21" | "21-23" | "24-27" | "28-31" | "ue32";
export type ScoutProfilArt = "sofort" | "talent" | "schnaeppchen" | "soeldner";

/**
 * Ein Suchprofil: je Zeile gilt „eines davon“, zwischen den Zeilen alle. Leer = „Alle“. Alles, was Stärke, Potenzial oder Disziplinen betrifft,
 * prüft nur den ERSTEN EINDRUCK (Spannen ohne Wissen), damit die Trefferzahl nichts verrät.
 */
export type ScoutProfilSuche = {
  alter?: ScoutProfilAlter[];
  art?: ScoutProfilArt[];
  bereiche?: ScoutAuftragAchse[];
  disziplinen?: string[];
  klassen?: string[];
  mwVon?: number | null;
  mwBis?: number | null;
  gehaltBis?: number | null;
  /** Ab welchem Team-Fit ein Spieler zu uns käme (Söldner immer); `null` = auch Unwillige. */
  fitAb?: number | null;
  /** Nur Vereinslose oder nur Spieler unter Vertrag; fehlt = egal. */
  vertrag?: "vereinslos" | "vertrag" | null;
  geschlecht?: Array<"m" | "f" | "n">;
  rassen?: string[];
};

/**
 * KOMBINIERTER SUCHBEREICH (Chris, 19.12.: „mehrere Filter setzen können, nicht nur Achse ODER Klasse ODER Rasse“). Zwischen den Arten gilt UND,
 * innerhalb von Klassen, Rassen und Disziplinen ODER (eine der gewählten), bei Achsen müssen alle gewählten erreicht sein. Leer = „Alle“.
 * Achsen, Klassen und Rassen sieht jeder (öffentlich); die Disziplinen liegen im Nebel und werden beim Sichten geprüft.
 */
export type ScoutAuftragSuche = {
  achsen?: Array<{ achse: ScoutAuftragAchse; ab: number }>;
  klassen?: string[];
  rassen?: string[];
  disziplinen?: { ids: string[]; stufe: ScoutStaerkeStufe };
};

export type ScoutFund = {
  playerId: string;
  /** Scout-Note: Mittel der Untergrenzen der gezeigten Bereiche der verdeckten Ziele (0 ohne verdecktes Ziel). */
  note: number;
  /** Spieltag-Schlüssel der Sichtung. */
  seit: string;
};

export type ScoutAuftrag = {
  id: string;
  quelle: ScoutAuftragQuelle;
  bereich: ScoutAuftragBereich;
  staerken: ScoutAuftragStaerke[];
  filter: ScoutAuftragFilter;
  pausiert?: boolean;
  /** SCOUT-KRAFT (22.12.): Anteil an der Scout-Kraft (1 wenig, 2 normal, 3 viel; fehlt = normal) und Regler 0 (tief) bis 1 (breit; fehlt = 2/3). */
  anteil?: number;
  breite?: number;
  /** Bis wohin das Profil aufdeckt (fehlt = ganz). Ist alles Passende so weit, meldet es sich einmal im Postfach. */
  ziel?: "halb" | "ganz";
  /**
   * SCOUT_TRUPP (19.12.): so viele Scouts des Trupps sind diesem Auftrag zugeteilt (0 bis Trupp-Größe). Fehlt der Wert, gilt die Standardzuteilung
   * (so viele Scouts, wie das alte Tempo der Office-Stufe an Sichtungen brachte); ein Auftrag ohne Scout sichtet nichts. Ohne Stempel ohne Wirkung.
   */
  scouts?: number;
  /** Saison, in der `gesichtet`, `funde` und `knappDaneben` gelten (Wissen gilt je Saison; der Auftrag selbst übersteht den Wechsel). */
  saisonId: string;
  gestartetAm: string;
  /** In dieser Saison schon gesichtete Spieler (nie wieder gesichtet). */
  gesichtet: string[];
  /** „Passt nicht“: nie wieder in diesem Auftrag (über Saisons hinweg). */
  abgelehnt: string[];
  /** Höchstens 10, beste Note zuerst. */
  funde: ScoutFund[];
  /** Höchstens 5 Spieler, die höchstens 10 Punkte unter dem Ziel liegen. */
  knappDaneben: ScoutFund[];
  /** Zuletzt ausgeführter Spieltag-Schlüssel und ob der Auftrag dort wegen leerer Kasse ruhte. */
  letzterLauf?: { schluessel: string; ruhte: boolean } | null;
  /** Nur bei Bereich „Bedarf“: der Bereich, in den er zuletzt aufgelöst wurde (Wanderung des Bedarfs = neuer Anfang). */
  aufgeloest?: string | null;
};

export type ScoutAuftragGebuehr = {
  seasonId: string;
  /** Spieltag-Schlüssel (Saison:Spieltag). */
  schluessel: string;
  /** Betrag in C, positiv = abgebucht. */
  betrag: number;
  /** Wie viele bezahlte Aufträge diesen Spieltag liefen (mit Stempel `scoutTrupp`: wie viele Scouts über der gratis Grenze arbeiteten). */
  auftraege: number;
  zeit: string;
};

/**
 * Der Bedarf eines Teams an einem Spieltag, gerechnet mit derselben Bedarfsrechnung wie der KI-Kauf (`computeDisciplineNeeds` über
 * `buildOrganicDraftFrame`). Der Chefscout schreibt ihn je Spieltag; der Kern liest nur diese Zeile (kein Import der schweren Rechnung).
 */
export type ScoutBedarf = {
  /** Spieltag-Schlüssel (Saison:Spieltag), an dem gerechnet wurde. */
  schluessel: string;
  /** Größte Lücke zuerst (Bedarfsgewicht absteigend, dann weniger Abdeckung, dann Kennung). Höchstens 6. */
  disziplinen: Array<{ disziplinId: string; stufe: ScoutStaerkeStufe; abgedeckt: number }>;
  /** Marktwert höchstens so hoch wie die Freigabe des Vorstands (sonst Kasse); `null` = keine Grenze. */
  marktwertBis: number | null;
  /** Gehalt (je Saison) höchstens wie der teuerste eigene Spieler; `null` = keine Grenze. */
  gehaltBis: number | null;
};

/** Ein Gerücht für die Liga-News: nur der Suchbereich eines Teams, nie Filter, nie Funde (für alle Teams gleich). */
export type ScoutGeruecht = {
  id: string;
  seasonId: string;
  /** Spieltag-Schlüssel. */
  schluessel: string;
  teamId: string;
  art: "achse" | "disziplin" | "klasse" | "rasse" | "rolle";
  /** Achse (pow, spe, men, soc), Disziplin-Kennung, Klasse, Rasse oder Rolle. */
  wert: string;
};

export type ScoutAuftragTeamStand = {
  auftraege: ScoutAuftrag[];
  /** Chefscout füllt freie Plätze nach Bedarf (Standard an; bei delegierten Käufen immer an). */
  chefscout: boolean;
  /** Beste Funde kommen von selbst auf die Wunschliste (Standard an, nur Menschen). */
  autoWunschliste?: boolean;
  /** Bedarf des Teams, vom Chefscout je Spieltag geschrieben. */
  bedarf?: ScoutBedarf | null;
  /** Letztes Gerücht über dieses Team (Saison und Spieltag-Nummer), für die Pause zwischen zwei Gerüchten. */
  letztesGeruecht?: { seasonId: string; spieltag: number } | null;
  naechsteNr: number;
  gebuehren: ScoutAuftragGebuehr[];
  /** Rundungsrest der Gebühr (unter 0,1 C), geht in den nächsten Spieltag. */
  gebuehrRest: number;
  /** Zuletzt ausgeführter Spieltag-Schlüssel (Idempotenz). */
  letzterSpieltag?: string | null;
};

/**
 * FINANZEN JE SPIELTAG (22.11., docs/design/finanzen-je-spieltag-22-11.md): eine Buchung je Team und Spieltag.
 * Betraege mit Vorzeichen in C (Gehalt und Unterhalt negativ, Sponsor-Basis und Gebaeude-Einnahme positiv), auf 0,1
 * gerundet; `rest` traegt den Rundungsrest in den naechsten Spieltag (Summe ueber die Saison = Saisonbetrag auf 0,05).
 */
export type SpieltagFinanzBuchung = {
  id: string;
  seasonId: string;
  matchdayId: string;
  /** 1-basiert im Spielplan der Saison. */
  matchdayIndex: number;
  /** Spieltage der Saison zum Zeitpunkt der Buchung (der Nenner der Anteile). */
  matchdayCount: number;
  teamId: string;
  gehalt: number;
  sponsorBasis: number;
  gebaeudeEinnahme: number;
  gebaeudeUnterhalt: number;
  /**
   * RANG-ABSCHLAG (Chris, 22.11.): Vorschuss auf die Sponsor-Rangpraemie, 0,8 x (Leiter(Platz nach diesem Spieltag) - Sockel) / N.
   * Fehlt in Zeilen, die vor dieser Regel gebucht wurden (dann 0). Der Schlussausgleich am Saisonende bucht
   * Rangpraemie(Endrang) - Summe dieser Abschlaege.
   */
  rangAbschlag?: number;
  /** Tabellenplatz, nach dem der Abschlag berechnet wurde (Anzeige: "Platz x"). */
  rang?: number | null;
  cashDelta: number;
  /**
   * MARKETING (22.11., docs/design/marketing-22-11.md, Stempel `seasonState.marketingRegel`): Teammarke und Team-Anteile am Werbegeld,
   * zu 1/N je Spieltag, immer >= 0 und in `cashDelta` enthalten. Fehlt in Zeilen ohne Marketing (dann 0).
   */
  marketing?: number;
  /**
   * TICKETS (22.11., docs/design/arena-tickets-medaillen-22-11.md, Stempel `seasonState.arenaRegel`): die Tageskasse dieses Heimspiels
   * (Steh, Sitz, Loge) in C, immer >= 0 und in `cashDelta` enthalten. Fehlt in Zeilen ohne Arena-Regel und an Auswaertsspieltagen (dann 0).
   */
  tickets?: number;
  /** Davon Tageskasse der Playoff-Heimspiele (in `tickets` und `cashDelta` enthalten; nur an der letzten Zeile der Saison). */
  playoffTickets?: number;
  /** DAUERKARTEN: das Geld, das an diesem Spieltag gutgeschrieben wurde (nur Spieltag 1, wenn vorher nicht gewaehlt wurde). In `cashDelta` enthalten. */
  dauerkarten?: number;
  /**
   * KREDITRATEN JE SPIELTAG (22.11., lib/finance/kredit-raten.ts, Stempel `seasonState.kreditRegel`): Zins und Tilgung der laufenden
   * Kredite dieses Teams (beide <= 0, in `cashDelta` enthalten) und der Rueckfluss aus Team-Krediten an den Geber (>= 0, ebenfalls in
   * `cashDelta`). In der GuV zaehlt nur der Zins. `kredit` haelt die Aufteilung je Kredit. Fehlt in Zeilen ohne Kreditraten.
   */
  kreditZins?: number;
  kreditTilgung?: number;
  /** Rate einer Vertragsaufloesung (<= 0, Stempel `vertragAufloesen`). */
  abfindungRate?: number;
  /** Behandlung chronischer Leiden an diesem Spieltag (<= 0, Stempel `leidenBehandlung`). */
  leidenBehandlung?: number;
  /** Zinsen auf die Kasse (Stempel `zinsen`): Strafzins auf ein Minus (< 0) oder Guthabenzins (> 0). */
  zinsen?: number;
  kreditEingang?: number;
  kredit?: SpieltagKreditPosten[];
  /**
   * TV-GELD JE SPIELTAG (22.12., Stempel `seasonState.tvGeldSpieltag`): der TV-Anteil (Ligageld), der IN `sponsorBasis` steckt (kein eigener Zufluss, nur "davon"), nach der Tabelle
   * nach diesem Spieltag. Fehlt ohne die Regel.
   */
  tvGeld?: number;
  /**
   * TV-KORREKTUR (nur die Buchung des letzten Spieltags): Anspruch nach Endtabelle minus Summe aller `tvGeld` der Saison, darf negativ sein, in `cashDelta` enthalten (NICHT in
   * `sponsorBasis`). Ab hier steht das TV-Geld der Saison fest.
   */
  tvKorrektur?: number;
  rest: {
    gehalt: number;
    sponsorBasis: number;
    gebaeudeEinnahme: number;
    gebaeudeUnterhalt: number;
    marketing?: number;
    tickets?: number;
    tvGeld?: number;
    leidenBehandlung?: number;
    zinsen?: number;
  };
  createdAt: string;
};

export type SponsorPayoutLogRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  phase: "base_first" | "base_second" | "season_end";
  componentId: string | null;
  cashDelta: number;
  action: "apply";
  createdAt: string;
};

/**
 * APRON — die beim SCHLIESSEN DES KAUFFENSTERS eingefrorenen Gehaltslinien (siehe
 * lib/season/apron-service.ts und `ensureSeasonApronLinesFrozen` in apron-settlement-service.ts).
 * Bewusst NICHT am Saisonende berechnet: sonst kauft man blind gegen eine Grenze, die sich durch die
 * eigenen Käufe verschiebt. Und bewusst NICHT mehr am Ende des Preseason-Workflows: das Kauffenster
 * der neuen Saison öffnet ERST DANACH — eine dort eingefrorene Linie misst die ausgedünnten
 * Nach-Verkaufs-Kader und gilt dann für eine Liga, die es so nicht mehr gibt (gemessener Schaden:
 * Median 45,0 eingefroren, Liga-Median nach dem Fenster 63,9 → 29 von 32 Teams über der Linie,
 * 3 Empfänger teilen 428,7). `medianSalary`/`line1`/`line2` sind ab dem Einfrieren fix für die
 * gesamte Saison, egal wie sich die Gehälter danach noch verschieben (Verletzungsersatz etc.).
 */
export type ApronLinesSnapshot = {
  seasonId: string;
  frozenAtMatchdayId: string;
  createdAt: string;
  /**
   * HERKUNFT des Snapshots — ohne den Vermerk war ein von einem Alt-Build zu früh eingefrorener
   * Stand von außen nicht von einem gültigen zu unterscheiden (so festgesessen auf Chris' Save,
   * Median 45,0 gegen real 69,8):
   *   - "transfers_finalized" = beim Bestätigen von „Transfers finalisieren" geschrieben. DAS ist
   *     seit Chris' Meldung („ich habe nun transfers finalisiert -> apron müsste nun eingefroren
   *     werden") der reguläre Zeitpunkt: mit dem Finalisieren endet der Kaderbau der Saison.
   *   - "buy_window_close" = von `ensureSeasonApronLinesFrozen` geschrieben. Solange das
   *     Kauffenster offen ist, wird bei jedem Aufruf nachgeführt; endgültig ist der letzte Stand
   *     vor dem ersten gewerteten Spieltag. Bleibt der Vermerk für Spielstände ohne menschliches
   *     Team (Simulation) und für den Fall, dass ein Spieltag ohne vorheriges Finalisieren läuft.
   *   - "recompute_repair" = per `scripts/repariere-apron-linien.ts` neu berechnet, nachdem ein
   *     Alt-Build-Snapshot in einer bereits gespielten Saison festsaß; `note` nennt Zeitpunkt und
   *     Grund.
   * Fehlt das Feld, stammt der Snapshot von einem älteren Build, der VOR dem Kauffenster der
   * Saison einfror (Preseason-Workflow/New-Game). Solche Snapshots werden in einer bereits
   * gespielten Saison BEWUSST NICHT automatisch ersetzt: eine Grenze, die mitten in der Saison
   * wandert, ist genau das, wovor das Einfrieren schützt. Die Heilung läuft ausschließlich über
   * das Reparaturskript, das vorher nachweist, dass seit dem ersten gewerteten Spieltag keine
   * Transfers stattfanden — nur dann ist die Neuberechnung der Stand vom Fensterschluss und keine
   * Schätzung.
   */
  frozenAtEvent?: "transfers_finalized" | "buy_window_close" | "recompute_repair";
  /** Freitext-Herkunftsvermerk (Reparaturskript: Zeitpunkt und Grund der Neuberechnung). */
  note?: string;
  medianSalary: number;
  line1: number;
  line2: number;
  /** true = die Liga hatte beim Einfrieren noch keine echten Gehälter (Season-1-Fallback). */
  usedReferenceSalary: boolean;
};

/** Ein Ledger-Eintrag der Apron-Abrechnung (Saisonende) — analog zu SponsorPayoutLogRecord. */
export type ApronSettlementLogRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  phase: "season_end";
  /** "levy" = Abgabe (negativ), "payout" = Ausschüttung aus dem Topf (positiv oder 0). */
  kind: "levy" | "payout";
  cashDelta: number;
  action: "apply";
  createdAt: string;
};

/**
 * TASK #158 — Idempotenz-/Audit-Marker für den `league_movement`-Schritt (Saisonende, Battle-Mode
 * mit aktivem Liga-Split). Analog zu `ApronSettlementLogRecord`/`SponsorPayoutLogRecord`: ein
 * Eintrag je Saison verhindert, dass der Schritt bei einem erneuten Aufruf (z. B. ein wiederholter
 * `runLocalSeasonCompletion`-Dry-Run/Execute) die bereits neu zugeordnete Liga ein zweites Mal
 * gegen sich selbst auswertet.
 */
export type LeagueMovementLogRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  createdAt: string;
  promotedTeamIds: string[];
  relegatedTeamIds: string[];
  /** AUFSTIEG_PLAYOFF (19.12., `lib/season/aufstieg-playoff.ts`): die zwei Duelle dieser Saison; fehlt bei der alten Regel. */
  playoff?: LeagueMovementPlayoffRecord[];
  /** Die gespielten Duelle passten nicht zur Endtabelle (23.12.): Klartext fürs Postfach; fehlt, wenn alles passte. */
  playoffHinweis?: string;
};

/** Ein Playoff-Duell im Protokoll: nur IDs und Ränge, Namen kommen beim Anzeigen aus den Teams. */
export type LeagueMovementPlayoffRecord = {
  nr: number;
  liga1TeamId: string;
  liga1Rang: number;
  liga2TeamId: string;
  liga2Rang: number;
  /** `staerkeLiga1/2`: Kaderstärke beider Teams in der Disziplin beim Festschreiben (seit 22.12., ältere Protokolle ohne). */
  /** `siegerTeamId: null` = Unentschieden (nur in der Arena gespielte Duelle). */
  spiele: Array<{ disziplinId: string; siegerTeamId: string | null; staerkeLiga1?: number; staerkeLiga2?: number }>;
  siegerTeamId: string;
};

/** Ein in der Arena gerechnetes Spiel eines Playoff-Duells, mit den Eingaben für die Wiedergabe (gezeigt = gebucht). */
export type PlayoffArenaSpiel = {
  disziplinId: string;
  punkteLiga1: number;
  punkteLiga2: number;
  siegerTeamId: string | null;
  /** Wer in diesem Spiel stand (Spieler-IDs); geht müder ins nächste Spiel des Duells. */
  eingesetzt?: string[];
  /** Die automatisch gebauten Aufstellungen beider Teams (für die Vorstellung in der Arena). */
  entwuerfe?: LineupDraft[];
  replay: import("@/lib/foundation/battle-arena/arena-replay-umschlag").ArenaReplayDisziplin;
};

export type PlayoffArenaDuell = {
  nr: number;
  liga1TeamId: string;
  liga1Rang: number;
  liga2TeamId: string;
  liga2Rang: number;
  /** Drei Disziplinen, mit der Paarung ausgelost. */
  disziplinen: string[];
  spiele: PlayoffArenaSpiel[];
};

export type LoanLenderType = "bank" | "team"; // "team" erst Phase 3

export type LoanRecord = {
  loanId: string;
  borrowerTeamId: string;
  lenderType: LoanLenderType;
  lenderTeamId?: string; // nur bei lenderType === "team"
  principalOriginal: number; // ursprüngliche Kreditsumme
  principalOutstanding: number; // Restschuld -> die Schulden-Seite
  interestRatePerSeason: number; // fix bei Abschluss (z. B. 0.152)
  termSeasons: number; // 1..10
  seasonsRemaining: number;
  installmentPerSeason: number; // Annuität, konstante Jahresrate
  originatedSeasonId: string;
  status: "active" | "paid" | "defaulted";
  missedPayments: number;
  /** KREDITGELD (01.01., `lib/finance/kredit-geld.ts`): eigener, voll freier Posten fuer Abloesen und Gebaeude; `ausgegebenStart` = Ausgaben der Saison bei Aufnahme. */
  kreditGeld?: { betrag: number; ausgegebenStart: number };
  /** SAISON_KREDIT (22.12., Stempel `saisonKredit`): Kredit fuer die Zahlungsfaehigkeit bis Saisonende (deckt die Prognose); fehlt = anderer Zweck. */
  zweck?: "saison";
  /** KM8 (`kreditGespraech`): der Geber stundet die naechste Rate (`zugesagt`), danach `genutzt` -- hoechstens einmal je Kredit. */
  stundung?: "zugesagt" | "genutzt";
  /** Saison, in der der Kredit zurückgezahlt war. */
  bezahltSaisonId?: string;
  /** Nur bei vorzeitiger Ablösung: so viele Raten waren bis dahin bezahlt (Jahresraten-Kredit: so viele Saisons). */
  abgeloestNachRaten?: number;
  /** Stempel `saisonKredit`: der Kredit eines KI-Klubs im Übergangsfenster zu dieser Saison (höchstens einer je Fenster). */
  uebergangsFensterSaison?: number;
  /**
   * RATEN JE SPIELTAG (22.11., lib/finance/kredit-raten.ts, Stempel `seasonState.kreditRegel`): Anzahl der Spieltage je Saison, auf die
   * sich die Rate verteilt (der Nenner). Gesetzt = der Kredit wird je Spieltag getilgt; fehlt = Rate am Saisonende (alter Weg).
   * `installmentPerSeason` bleibt die Jahressumme (`rateJeSpieltag x ratenJeSaison`), `seasonsRemaining` ist `ceil(ratenOffen / ratenJeSaison)`.
   */
  ratenJeSaison?: number;
  /** Noch offene Raten (Laufzeit x Spieltage am Anfang, je gebuchtem Spieltag eine weniger). */
  ratenOffen?: number;
  /** Die gleichbleibende Rate je Spieltag (Annuitaet mit Zins je Saison / `ratenJeSaison`). */
  rateJeSpieltag?: number;
  /** Rundungsrest der Raten (Zins und Tilgung, je unter 0,05), der in die naechste Rate geht; Kasse und Restschuld bleiben so auf Dauer deckungsgleich. */
  ratenRest?: { zins: number; tilgung: number };
};

/**
 * Eine Kreditanfrage eines KI-Teams an ein MENSCHLICHES Team (18.12., Chris: „andere teams koennen ja auch beim spieler kredite anfordern,
 * wenn er ablehnt nehmen sie ihn woanders auf"). Steht im Spielstand, das Postfach des Gebers liest sie von dort.
 * `offen` = wartet auf den Menschen; sonst ist sie beantwortet oder abgelaufen und sagt im Ergebnis, wo das Geld am Ende herkam.
 */
export type KiKreditAnfrageStatus = "offen" | "angenommen" | "abgelehnt" | "verfallen";
export type KiKreditAnfrageRecord = {
  anfrageId: string;
  seasonId: string;
  /** Spieltag, an dem sie gestellt wurde; mit dem Abschluss dieses Spieltags verfaellt eine unbeantwortete Anfrage. */
  matchdayId: string | null;
  borrowerTeamId: string;
  lenderTeamId: string;
  principal: number;
  termSeasons: number;
  interestRatePerSeason: number;
  installmentPerSeason: number;
  rateJeSpieltag?: number;
  gesamtZinsen: number;
  /** Satz und Gesamtzinsen des besten anderen Angebots zum Zeitpunkt der Anfrage (der Grund, warum es sich fuer die KI lohnt). */
  andererSatz: number;
  andereZinsen: number;
  status: KiKreditAnfrageStatus;
  erstelltAm: string;
  beantwortetAm?: string;
  /** Was am Ende daraus wurde: Kredit beim Menschen, Kredit woanders (`anderswoVon`), Bedarf weggefallen oder nicht moeglich. */
  ergebnis?: "mensch" | "anderswo" | "bedarf_entfallen" | "nicht_moeglich";
  loanId?: string;
  anderswoVon?: string;
};

export type LoanApplyLogRecord = {
  seasonId: string; // Saison, in der die Rate verbucht wurde
  loanId: string;
  installmentCharged: number;
  interestPortion: number;
  principalPortion: number;
  createdAt: string;
  /**
   * Ledger-Quelle des Eintrags. Fehlt/`"settlement"` = reguläre Saison-End-Ratenbuchung
   * (`applyLoanSettlement`). `"early_payoff"` = vorzeitige Ablösung (`applyEarlyPayoff`), die
   * denselben Cash-Effekt trägt (Kreditnehmer −payoff, Team-Verleiher +payoff) und deshalb hier
   * geloggt wird, damit die Cash-Reconciliation (transfer-finance-audit.ts) sie nicht als Leck
   * meldet. Die Saison-End-Settlement-Idempotenz (`previewLoanSettlement`/`season-completion-service`)
   * ignoriert `"early_payoff"`-Einträge bewusst — eine In-Season-Ablösung darf das Settlement
   * derselben Saison NICHT als "bereits gelaufen" markieren.
   */
  kind?: "settlement" | "early_payoff";
};

/** Ein Kredit-Posten einer Spieltagsbuchung (Zahlen positiv): was der Kredit an diesem Spieltag an Zins und Tilgung gezahlt hat. */
export type SpieltagKreditPosten = {
  loanId: string;
  zins: number;
  tilgung: number;
  /** Nur bei Zahlungsausfall: der nicht gezahlte Teil der Rate (kapitalisiert, samt 5 % Strafzins). */
  ausfall?: number;
};

/**
 * Ledger-Eintrag für die Kredit-AUSZAHLUNG (Origination), analog `loanApplyLogs` (die nur die
 * Saison-End-Raten abdecken). Ohne diesen Log war der Cash-Sprung bei Kreditaufnahme aus dem
 * Ledger nicht rekonstruierbar (siehe tests/economy-cashflow-invariant.test.ts, das die Auszahlung
 * bislang selbst als "loan:origination(unlogged)" markiert hat).
 */
export type LoanOriginationLogRecord = {
  loanId: string;
  seasonId: string;
  borrowerTeamId: string;
  borrowerCashDelta: number; // = +principal
  lenderType: LoanLenderType;
  lenderTeamId?: string; // nur bei lenderType === "team"
  lenderCashDelta?: number; // = -principal, nur bei lenderType === "team"
  principal: number;
  createdAt: string;
};

export type ScoutingWatchlistEntry = {
  playerId: string;
  teamId: string;
  seasonId: string;
  addedAt: string;
  source: "manual_scouting_hub" | "transfer_wishlist_mirror";
  note?: string | null;
};

/**
 * EIN LESEZEICHEN — nicht zu verwechseln mit der Scouting-Beobachtungsliste.
 *
 * GEWUENSCHT (Chris): „man sollte sich aussuchen können welche teams getrackt werden, dass man so
 * ne wishlist option bei teams und spielern hat wie so lesezeichen und sich die dann noch mal
 * angucken kann".
 *
 * WARUM NICHT DIE VORHANDENE `ScoutingWatchlistEntry` ERWEITERT WURDE — die ist etwas anderes,
 * und der Unterschied faellt erst auf, wenn man sie missbraucht:
 *
 *   - sie haengt an einer SAISON (`seasonId`) und ist beim Saisonwechsel weg,
 *   - sie hat eine Platzgrenze (`scouting-wishlist-slots.ts`),
 *   - und sie blendet jeden Spieler aus, der in EINEM Kader steht — sie ist eine Liste von
 *     TRANSFERZIELEN, und ein Spieler mit Vertrag ist keins mehr.
 *
 * Genau das darf ein Lesezeichen nicht tun: wer sich den eigenen Aufsteiger merkt, will ihn beim
 * naechsten Blick wiederfinden und nicht feststellen, dass er verschwunden ist, weil man ihn
 * gekauft hat.
 *
 * AM BESITZER, NICHT AM TEAM. Die Merkliste ist eine Ansichts-Vorliebe, keine Spieltatsache: im
 * Koop fuehrt Chris seine eigene und Franky seine, und keiner sieht oder ueberschreibt die des
 * anderen. Ohne Anmeldung (Solo) gibt es genau einen Eimer — `ownerId` steht dann auf null.
 */
export type MerklisteArt = "team" | "spieler";

export type MerklisteEintrag = {
  art: MerklisteArt;
  /** Team-ID oder Spieler-ID, je nach `art`. */
  id: string;
  /** Besitzer der Liste. `null` = Solo/ohne Anmeldung, ein einziger gemeinsamer Eimer. */
  ownerId: string | null;
  angelegtAm: string;
  notiz?: string | null;
};

export type TeamSeasonObjectiveStatus = "open" | "completed" | "failed" | "at_risk";

export type TeamSeasonObjectiveRecord = {
  seasonId: string;
  teamId: string;
  objectiveId: string;
  category: TeamSeasonObjectiveCategory;
  label: string;
  detail?: string | null;
  actionHint?: string | null;
  targetValue: number | string | boolean | null;
  currentValue: number | string | boolean | null;
  status: TeamSeasonObjectiveStatus;
  rewardCash?: number;
  penaltyCash?: number;
  boardConfidenceDelta?: number;
  source: string;
  /**
   * Optionales Zusatzziel: Der Vorstand stellt pro Saison nur EIN verbindliches Rang-Ziel. Jedes
   * weitere Rang-Ziel im Slate wird bei der Vergabe herabgestuft — es kann Bonus bringen, kostet
   * aber weder Cash noch Vertrauen, wenn es verfehlt wird. Ältere Spielstände führen das Feld
   * nicht; fehlend bedeutet "verbindlich".
   */
  optional?: boolean;
  /**
   * Der ausgewiesene Wert ist eine HOCHRECHNUNG: das Ziel hängt an Cash, und die Einnahmen der
   * Saison (Sponsor, Apron, Gebäude) werden erst am Saisonende gebucht. Die Oberfläche schreibt
   * das dazu, und bis zur Abrechnung kann der Status höchstens "gefährdet" sein. Ältere
   * Spielstände führen das Feld nicht; fehlend bedeutet "steht fest".
   */
  provisional?: boolean;
  /** `vorstandEinZiel`: das urspruengliche Rang-Ziel des Vorstands, wenn `targetValue` das vereinbarte ist. */
  vorstandRang?: number;
  /**
   * Laufzeit des Ziels in Saisons (Office 21.11.): `vonSaisonNr` bis `bisSaisonNr` einschliesslich. Fehlt das Feld,
   * gilt das Ziel nur diese Saison. Ein Ziel mit Laufzeit wird in jeder Saison der Laufzeit neu vergeben und
   * einzeln abgerechnet.
   */
  laufzeit?: { vonSaisonNr: number; bisSaisonNr: number };
  /** Bei der Vergabe verworfenes Ziel, das dieses ersetzt (Widerspruchspruefung, Office 21.11.). */
  ersetzt?: { label: string; weil: string };
  /**
   * VORSTAND_GESPRAECH_REGEL „neu": im Gespraech getauscht gegen DASSELBE Ziel mit anderer Latte. Der Refresh rechnet Stand
   * und Status weiter aus dem Generator, aber gegen diese Marke (`lib/board/ziel-tausch-angebote.ts`), nicht gegen die Vorgabe.
   */
  lattenTausch?: { richtung: "rang" | "min"; marke: number; format: "zahl" | "top" | "min"; deltaOk: number; deltaFail: number; rewardCash?: number; /** `vorstandEinZiel`: Vereinbartes, das beim Tausch schon galt. */ verschiebung?: number };
  /** VORSTAND_ZIEL_POOL (27.12.): „Das kannst du tun“ auf der Zielkarte. */
  poolTipp?: string | null;
  /** VORSTAND_ZIEL_POOL: bei der Vergabe festgehaltene Werte (Startwert, Farbe, Gebaeude). */
  poolStand?: { startWert?: number; achse?: "pow" | "spe" | "men" | "soc"; gebaeudeId?: string; zielStufe?: number } | null;
};

/**
 * Finanzkonzept V2 (Zwei Budgets des Vorstands, 18.11.): die Entscheidungen eines Teams im laufenden Fenster.
 * Gilt nur fuer die Saison `seasonId`; in der naechsten Saison rechnet der Vorstand beide Toepfe neu und der
 * Zustand faellt weg (`lesVorstandZustand` in `lib/finance/vorstand-budget-zustand.ts`).
 */
export type AlleAufEineKarteRecord = {
  /** Wer die Wette ausgeloest hat: Mensch (Antrag), KI (Ambition/Doktrin) oder Vorstand (Saisonziel). */
  quelle: "mensch" | "ki" | "vorstand";
  seit: string;
  /** Ein Satz: warum. */
  grund: string;
  /** Eingefrorenes Saisonziel: Endrang bis hierhin (1 = Meister). */
  zielRang: number;
  erwartungsRang: number;
  ausgangVertrauen: number | null;
  /** `vorstandEinZiel`: das Ziel der Karte ERSETZT das Saisonziel (keine zweite Wette daneben). */
  ersetzt?: boolean;
  /** Nur mit `ersetzt`: das Rang-Ziel des Vorstands, von dem aus `zielRang` gerechnet ist. */
  basisRang?: number;
};

export type VorstandBudgetProtokollEintrag = {
  zeit: string;
  art: "umschichten" | "ruecklage_anzapfen" | "alles_auf_eine_karte" | "lockerung";
  text: string;
  betrag?: number;
};

/** Eine Zeile der Quoten-Rechnung (Anzeige im Vorstandsgespraech: gezeigt = gebucht). */
export type VorstandQuoteZeile = { schluessel: string; punkte: number; text: string };

/**
 * DYNAMISCHE GEHALTSQUOTE (21.12.): was der Vorstand einem Team fuer EINE Saison freigibt, eingefroren zum Saisonstart (nie mitten in der Saison neu gerechnet).
 * `punkte` = gedaempfte Quote (100 = feste Einnahmen), `ziel` = Zielquote Q* vor der Daempfung, `boostMax` = Zielquote des Polster-Bonus (Grundquote plus Anteil am Polster, hoechstens das Doppelte der Grundquote).
 */
export type VorstandQuoteEintrag = {
  seasonId: string;
  punkte: number;
  ziel: number;
  boostMax: number;
  /** Gedaempfte Grundquote und Boost darauf (punkte = grund + boost). */
  grund?: number;
  boost?: number;
  /** Sonderregel: sparsames Team mit grossem Polster griff in dieser Saison voll an (Halte-Schwelle der Folgesaison niedriger). */
  wucht?: boolean;
  /** Liga (1 oder 2) zum Saisonstart: die Folgesaison erkennt daran den Aufsteiger. */
  liga?: 1 | 2;
  zeilen: VorstandQuoteZeile[];
  /** Kasse, feste Einnahmen und Quote zum Saisonstart: Grundlage von Betriebsergebnis, Absturz-Schutz und Daempfung der Folgesaison. */
  kasse: number;
  festeEinnahmen: number;
  vorjahr?: { seasonId: string; punkte: number; kasse: number; festeEinnahmen: number } | null;
};

export type VerhandlungstischZiel = {
  punkt: "rivale" | "star" | "blamage" | "kasse" | "haus" | "moral";
  /** Vertrauen bei geschafft / verfehlt (gebucht erst bei der Abrechnung). */
  ok: number;
  nein: number;
  /** Zielwert: Top-Grenze (Star), hoechste Zahl Blamagen, C in der Kasse, Stufe des Gebaeudes, Moral. */
  wert?: number;
  /** Gebaeude-Kennung (haus). */
  id?: string;
};

export type VerhandlungstischZustand = {
  /** Die unterschriebene Wahl: je Punkt die Stufe. */
  wahl: Record<string, number>;
  ziele: VerhandlungstischZiel[];
  /** Getauschtes Bereichsziel. */
  bereich?: { art: "stimmung" | "leichter" | "schwerer"; rang?: number } | null;
  lieblingFreigegeben?: boolean;
};

export type VorstandBudgetZustand = {
  seasonId: string;
  /** C Jahresgehalt, die vom Transfer- in den Gehaltstopf geschoben wurden (negativ: umgekehrt). */
  umschichtung: number;
  /** C aus dem Ruecklage-Ziel, die zusaetzlich in den Transfertopf geholt wurden (zur Quote). */
  ruecklageAngezapft: number;
  /** Vertrauenskosten des Anzapfens (Betrag, positiv); wirkt erst bei der naechsten Festlegung. */
  vertrauensKosten: number;
  alleAufEineKarte: AlleAufEineKarteRecord | null;
  /** Letzter abgelehnter Antrag (nur Anzeige). */
  letzterAntragAbgelehnt?: { zeit: string; grund: string } | null;
  protokoll: VorstandBudgetProtokollEintrag[];
  /** Vorstandsgespraech (Office 21.11): Anzahl Quotenstufen, die der Vorstand fuer diese Saison anhebt (0 oder 1). */
  stufenAnhebung?: number;
  /** Vorstandsgespraech: einmaliges Sonderbudget in C Jahresgehalt, aus dem Vorbehalt in den Gehaltstopf. */
  sonderGehalt?: number;
  /** Budget-Gespraech (23.11.): Anzahl Quotenstufen, die der Vorstand fuer diese Saison senkt (0 oder 1; Ambition „Bescheiden“). */
  stufenSenkung?: number;
  /** Budget-Gespraech (23.11.): Zusage „Ruecklage voll halten“ — die volle Ruecklage gilt auch in Saison 1 / im ersten Fenster. */
  ruecklageVoll?: boolean;
  /** Budget-Gespraech (23.11.): Ambition „Bescheiden“ — zusaetzliches Rang-Ziel zwei Plaetze unter dem Ziel des Vorstands. */
  zielTief?: { zielRang: number; basisRang: number; plaetze?: number; ausTisch?: boolean; /** `vorstandEinZiel`: ersetzt das Rang-Ziel, statt nur dazuzukommen. */ ersetzt?: boolean } | null;
  /**
   * BUDGET-HEBEL (13.12., `lib/resolve/budget-hebel.ts`): Schritte der Freigabe-Quote gegen den Vorschlag (−2 Sicherheitskurs … +2 Angriff) auf der
   * Leiter 50/70/80/90/100/110 %. Ersetzt unter der Hebel-Regel `stufenAnhebung`/`stufenSenkung`.
   */
  quoteSchritte?: number;
  /** BUDGET-HEBEL: Ruecklage-Stufe „eisern“ / „vorsichtig“ (halten mehr als die Regel); locker/mutig laufen ueber das Anzapfen. */
  ruecklageStufe?: "eisern" | "vorsichtig" | null;
  /** BUDGET-HEBEL: Gehaltsrahmen des Gespraechs (Stars holen, Grosszuegig, Diszipliniert, Sparkurs); null/fehlend = Vorschlag. */
  gehaltsRahmen?: "stars" | "grosszuegig" | "diszipliniert" | "sparkurs" | null;
  /** BUDGET-HEBEL: Rang-Ziel dieser Wahl; verfehlt der Rang es, kostet „Stars holen“ / „Grosszuegig“ zusaetzlich Vertrauen. */
  gehaltsRahmenZielRang?: number | null;
  /** BUDGET-HEBEL: Anteil des Transfertopfs, der fuer Arena und Gebaeude gebunden ist (0,05 / 0,10 / 0,15); 0 oder fehlend = nichts gebunden. */
  investitionAnteil?: number;
  /** BUDGET-HEBEL: der beim Vereinbaren gebundene Betrag in C (eingefroren; das Ziel „investiert“ misst die Gebaeude- und Arena-Ausgaben dagegen). */
  investitionBetrag?: number;
  /** VERHANDLUNGSTISCH (24.12., `lib/finance/verhandlungstisch.ts`): was auf dem Tisch unterschrieben wurde und was daraus am Saisonende gewertet wird. */
  tisch?: VerhandlungstischZustand;
  /** VORSTAND_BAUFREIGABE (13.12., `lib/finance/vorstand-baufreigabe-kassensturz.ts`): die Baufreigabe dieser Saison aus den Kassenstuerzen. */
  baufreigabe?: VorstandBaufreigabeZustand;
};

/** Ein Kassensturz eines Teams (auch mit Betrag 0: dann steht der Grund da, und der Termin ist abgehakt). */
export type VorstandKassensturzEintrag = {
  /** Der Spieltag, nach dem der Kassensturz lief. */
  matchdayId: string;
  /** Nummer des Spieltags (1-basiert) und Zahl der Spieltage der Saison. */
  nachSpieltag: number;
  spieltage: number;
  /** Freigabe an diesem Termin (C, >= 0). */
  betrag: number;
  /** Erwirtschaftet seit Saisonbeginn (E), Spielraum bis zum Sicherheitsboden der naechsten Saison (S), Quote, Anspruch gesamt. */
  erwirtschaftet: number;
  spielraum: number;
  quote: number;
  anspruch: number;
  /** Ein Satz: warum dieser Betrag (bzw. warum nichts). */
  grund: string;
  zeit: string;
};

export type VorstandBaufreigabeZustand = {
  /** Summe aller Freigaben dieser Saison (C); Gebaeude und Arena zahlen daraus zuerst. */
  summe: number;
  /** Gebaeude- und Arena-Ausgaben der Saison zum Zeitpunkt der ersten Freigabe: nur was danach gebaut wird, zahlt aus der Baufreigabe. */
  gebaeudeBisher: number;
  termine: VorstandKassensturzEintrag[];
};

/**
 * BUDGET-VEREINBARUNG (23.11., `lib/finance/vorstand-budget-gespraech.ts`): der Stempel des Budget-Gespraechs je Team und Saison.
 * Gesetzt beim Unterschreiben (Mensch), sofort (KI/delegiert) oder beim Fristablauf (Vorschlag). Die Wirkung steht in
 * `seasonState.vorstandBudget`; der Stempel ist das Protokoll und das Tor vor Draft bzw. Transferfenster.
 */
export type BudgetVereinbarungStempel = {
  seasonId: string;
  gefuehrtVon: "mensch" | "ki" | "vorschlag";
  ownerId: string | null;
  zeit: string;
  vertrauenStart: number | null;
  quoteBasis: number;
  quote: number;
  ambition: "tief" | "ziel" | "hoch" | "alles";
  zielRang: number | null;
  ruecklageStufe: "eisern" | "vorsichtig" | "normal" | "locker" | "mutig";
  /** BUDGET-HEBEL (13.12.): Schritte der Ambition gegen den Vorschlag, Gehaltsrahmen, gebundener Anteil. */
  ambitionSchritt?: number;
  gehaltsrahmen?: "stars" | "grosszuegig" | "vorschlag" | "diszipliniert" | "sparkurs";
  investition?: number;
  umschichtung: number;
  zusagen: string[];
  transferTopf: number;
  gehaltsTopf: number;
};

/** Eine Zusage des Spielers im Vorstandsgespraech. */
export type VorstandZusageArt = "zielhoch" | "deckel" | "vertrauen" | "binden" | "zusatz" | "gespraech" | "stufeTiefer" | "ruecklageVoll";
/** Worum der Spieler im Vorstandsgespraech bittet. */
export type VorstandBitteArt = "stufe" | "sonder" | "anzapf" | "alles" | "ziel" | "liebling";

export type VorstandGespraechProtokollEintrag = {
  zeit: string;
  bitte: VorstandBitteArt;
  /** Verhandlungstisch: alle Bitten dieses Gesprächs (`bitte` ist die erste). */
  bitten?: VorstandBitteArt[];
  zusagen: VorstandZusageArt[];
  ausgang: "zustimmung" | "gegenangebot" | "ablehnung" | "zurueckgezogen";
  text: string;
  gewicht: number;
  verlangt: number;
  runde: number;
};

/** Ein offenes Gegenangebot des Vorstands (nur ein Gespraech zugleich). */
export type VorstandGespraechOffen = {
  bitte: VorstandBitteArt;
  betrag?: number;
  zielId?: string;
  /** VORSTAND_GESPRAECH_REGEL „neu": das gewaehlte Ersatzangebot beim Ziel-Tausch (`lib/board/ziel-tausch-angebote.ts`). */
  angebotId?: string;
  zusagen: VorstandZusageArt[];
  vorschlag: VorstandZusageArt[];
  runde: number;
  gewicht: number;
  verlangt: number;
};

/** Zustand der Gespraeche eines Teams in einer Saison (Office 21.11). */
export type VorstandGespraechZustand = {
  seasonId: string;
  /** Verbrauchte Gespraeche (hoechstens 2 je Saison). */
  genutzt: number;
  offen: VorstandGespraechOffen | null;
  /** Gebundene Zusagen dieser Saison (wirken als Vorstandsziele bzw. Sperren). */
  /** `betrag`: eingesetztes Vertrauen (Verhandlungstisch), sonst gilt der Standard. */
  zusagen: Array<{ art: VorstandZusageArt; seit: string; zielRang?: number; playerId?: string; plaetze?: number; zielId?: string; betrag?: number; /** nur `zielhoch`, `vorstandEinZiel`: ersetzt das Rang-Ziel. */ ersetzt?: boolean }>;
  /** Der Lieblingsspieler darf ohne Vertrauensverlust verkauft werden. */
  lieblingFreigegeben: boolean;
  /** VORSTAND_GESPRAECH_REGEL „neu": so viele Gespraeche hat der Mensch als Gegenleistung abgegeben (verringert die zwei je Saison). */
  abgegeben?: number;
  protokoll: VorstandGespraechProtokollEintrag[];
};

/** Praemienplan eines Teams (Office 21.11, Reiter Praemien). Stufen 0 = aus bis 3. */
export type VorstandPraemienPlan = {
  seasonId: string;
  siegStufe: number;
  treueStufe: number;
  /** In dieser Saison aus dem Gehaltstopf gebucht (C Jahresgehalt-Gegenwert). */
  siegGebucht: number;
  treueGebucht: number;
  /**
   * Seiten, die bereits praemiert wurden, damit nichts doppelt gebucht wird. Schluessel `${matchdayResultId}:${side}`
   * (D1 und D2 werden gestaffelt gebucht); ein Schluessel ohne `:d1`/`:d2` (aeltere Staende) gilt fuer beide Seiten.
   */
  praemierteSpieltage: string[];
  praemierteVerlaengerungen: string[];
  protokoll: Array<{ zeit: string; art: "sieg" | "treue" | "plan"; text: string; betrag?: number }>;
};

/**
 * UNGEKUERZTES Geld-Log der Vorstands-Praemien (Office 21.11): jede gezahlte Praemie ein Eintrag, je Team, ueber alle Saisons.
 * `plan.protokoll` ist nur die gekuerzte Anzeige; Finanz-Audit und Kontoauszug lesen dieses Log.
 */
export type VorstandPraemienLogEintrag = {
  id: string;
  seasonId: string;
  teamId: string;
  art: "sieg" | "treue";
  /** Cash-Wirkung auf das Team (negativ = gezahlt). */
  cashDelta: number;
  zeit: string;
  matchdayResultId?: string;
  side?: "d1" | "d2";
  contractId?: string;
  /** Treuepraemie: der Spieler; Siegpraemie: leer (Summe ueber die Eingesetzten). */
  playerId?: string;
  siege?: number;
  eingesetzte?: number;
};

export type TeamBoardConfidenceRecord = {
  teamId: string;
  value: number;
  pressure: number;
  warnings: string[];
  /**
   * Board-Objectives V2 (OLY_BOARD_OBJECTIVES_V2): the perceived-pressure layer — a momentum-smoothed,
   * patience-adjusted pressure distinct from the raw inverse-of-value `pressure`. Consequences (GM
   * firing, AI bias, GM psychology) read this when present. Undefined under V1.
   */
  perceivedPressure?: number;
  /** V2 EMA state for perceivedPressure momentum, carried across refreshes/seasons. */
  pressureMomentum?: number;
  /** Stempel `vertrauenAktuell`: zuletzt uebernommener berechneter Wert (`lib/board/vertrauen-abgleich.ts`). */
  berechnet?: number;
};

/** KLUB_GEDAECHTNIS: eine Tat, an die sich ein Manager erinnert. */
export type KlubTat = "handschlag" | "frech" | "geplatzt" | "kredit_zurueck" | "kredit_verpasst" | "weggeschnappt" | "gefallen_getan" | "gefallen_verweigert" | "wortbruch" | "leihe_genutzt" | "leihe_sitzen";

/** KLUB_GESPRAECH (KM5): eine Zeile auf dem Tisch. In `gebe` gibt der Anrufende, in `bekomme` gibt der Angerufene. */
export type GespraechPosten =
  | { art: "geld"; betrag: number }
  | { art: "bericht"; playerId: string }
  | { art: "nicht_abwerben" }
  | { art: "vorkaufsrecht"; playerId: string }
  | { art: "nicht_bieten"; playerId: string }
  | { art: "gefallen"; groesse: "klein" | "gross" }
  | { art: "einloesen"; gefallenId: string }
  /** KM8: der Klub dieser Seite leiht dem anderen. `zins` rechnet der Server (Satz je Saison); beim Anruf ist er zugesagt. */
  | { art: "kredit"; betrag: number; laufzeit: number; zins?: number }
  /** KM8: eine Rate spaeter (nur per Anruf, der Geber stundet). */
  | { art: "stundung"; loanId: string }
  /** KLUB_ABMACHUNGEN: der Klub dieser Seite verleiht den Spieler an den anderen (eigener Vorschlag, Bedingungen wie im Leih-Fenster). */
  | { art: "leihe"; playerId: string; dauer: "winter" | "saisonende"; gehaltsAnteil: number }
  /** KLUB_ABMACHUNGEN: ein Freundschaftsspiel in der Preseason (eigener Vorschlag, nur unter Befreundeten). */
  | { art: "freundschaftsspiel" }
  /** KLUB_PAKET: Versprechen, am Spieltag die beste freie Formkarte gegen diesen Rivalen des anderen zu legen. */
  | { art: "schuetzenhilfe"; matchdayId: string; rivaleTeamId: string };

/** KLUB_ABMACHUNGEN: ein vereinbartes bzw. gespieltes Freundschaftsspiel. */
export type KlubSpiel = {
  id: string;
  seasonId: string;
  a: string;
  b: string;
  status: "vereinbart" | "gespielt";
  /** `null` = Unentschieden bzw. noch nicht gespielt. */
  siegerTeamId?: string | null;
  /** Eintrittsgeld je Klub (C), erst mit `gespielt`. */
  einnahmeJeKlub?: number;
  /** Wer mitgespielt hat (zweite Reihe beider Klubs). */
  spielerIds?: string[];
};

export type KlubAbmachung = {
  id: string;
  art: "nicht_abwerben" | "vorkaufsrecht" | "nicht_bieten" | "schuetzenhilfe";
  /** Schützenhilfe: an welchem Spieltag und gegen wen. */
  matchdayId?: string | null;
  rivaleTeamId?: string | null;
  /** Wer gebunden ist (bei `nicht_abwerben` beide). */
  geberTeamId: string;
  nehmerTeamId: string;
  playerId?: string | null;
  seasonNr: number;
  bisSaison: number;
  status: "laeuft" | "gebrochen" | "beendet";
  gebrochenVon?: string | null;
  /** Angebote, die es beim Handschlag schon gab (zählen nicht als Bruch). */
  vorher: string[];
  /** Vorkaufsrecht: fremdes Angebot → Woche, in der der Berechtigte davon erfahren hat. */
  gemeldet?: Record<string, string>;
};

export type KlubGefallen = {
  id: string;
  schuldnerTeamId: string;
  glaeubigerTeamId: string;
  groesse: "klein" | "gross";
  seasonNr: number;
  bisSaison: number;
  status: "offen" | "eingeloest" | "verweigert";
};

/** Ein Anruf eines KI-Klubs bei einem Menschen oder ein Vorschlag unter Menschen. `gebe`/`bekomme` aus Sicht von `anTeamId`. */
export type KlubAnruf = {
  id: string;
  vonTeamId: string;
  anTeamId: string;
  gebe: GespraechPosten[];
  bekomme: GespraechPosten[];
  satz: string;
  woche: string;
  seasonNr: number;
  status: "offen" | "angenommen" | "abgelehnt" | "verfallen";
};

export type KlubZahlung = {
  id: string;
  seasonId: string;
  /** `null` = vor dem ersten Spieltag (wie beim Transferverlauf). */
  matchdayId: string | null;
  vonTeamId: string;
  anTeamId: string;
  betrag: number;
  /** `leihe_kaufoption` zählt nur beim Empfänger (der Käufer steht schon im Transferverlauf). */
  art: "gespraech" | "leihe_gebuehr" | "leihe_gehaltsausgleich" | "leihe_versprechen" | "leihe_kaufoption";
  playerId?: string | null;
};

export type KlubHandel = {
  abmachungen: KlubAbmachung[];
  gefallen: KlubGefallen[];
  anrufe: KlubAnruf[];
  /** Laufende Gespräche, Schlüssel "VON>MIT": Geduld und ob diese Woche schon eingeschlagen oder aufgelegt wurde. */
  gespraeche: Record<string, { woche: string; punkte: number; zu: "einig" | "geplatzt" | null }>;
  /** Schon weitergegebene Berichte, "GEBER>NEHMER:playerId:saison". */
  berichte: string[];
  wortbruch: Array<{ teamId: string; beiTeamId: string; seasonNr: number; satz: string }>;
  /** Über Gespräche erhaltenes Bargeld, "saisonNr:teamId" → C (nur die laufende Saison); danach richtet sich die Geldbremse. */
  gespraechsGeld?: Record<string, number>;
  verlauf: Array<{ id: string; seasonNr: number; woche: string; a: string; b: string; satz: string }>;
  /** Laufende Nummer der Handschläge, nie gekürzt (IDs bleiben eindeutig, auch wenn der Verlauf voll ist). */
  laufNr?: number;
  /** KLUB_ABMACHUNGEN: Freundschaftsspiele (laufende und letzte Saison, für den Kontoauszug). */
  spiele?: KlubSpiel[];
  /** KLUB_ABMACHUNGEN: welche Wochen-Durchgänge der KI-Klubs schon liefen, "saison:woche". */
  kiLauf?: string[];
};

export type ManagerErinnerung = {
  id: string;
  tat: KlubTat;
  /** Der Klub, der etwas getan hat. */
  gegenTeamId: string;
  /** Der Klub, bei dem der Manager damals arbeitete. */
  beiTeamId: string;
  seasonId: string;
  matchday?: number | null;
  /** Positiv = gut in Erinnerung; verblasst je Saison. */
  gewicht: number;
  playerId?: string | null;
  betrag?: number | null;
  /** Bei `weggeschnappt`: der Klub, zu dem der Spieler ging. */
  dritterTeamId?: string | null;
};

export type ManagerAkteRecord = {
  erinnerungen: ManagerErinnerung[];
  /** Summe der aelteren Eintraege je Klub. */
  rest?: Record<string, number>;
};

export type TeamRelationshipEventRecord = {
  eventId: string;
  seasonId: string;
  matchdayId?: string | null;
  fromTeamId: string;
  toTeamId: string;
  delta: number;
  reason: "rivalry_win" | "rivalry_loss" | "rivalry_close_finish" | "ally_shared_success" | "manual_adjustment";
  source: "matchday_result" | "manual" | "system_preview";
  createdAt: string;
};

/**
 * VORVERTRAG (22.12., Stempel `vorvertrag`, lib/market/vorvertrag.ts): Angebot an einen Spieler, dessen Vertrag am Saisonende auslaeuft. `zugesagt` = er wechselt beim
 * Saisonwechsel abloesefrei zum Ziel (nie vereinslos). `punkte` entscheidet zwischen mehreren Angeboten und dem eigenen Klub.
 */
export type VorvertragRecord = {
  id: string;
  seasonId: string;
  playerId: string;
  vonTeamId: string;
  /** Team der Olympiade, oder mit `ausland` die Kennung eines Auslandsklubs. */
  zielTeamId: string;
  ausland?: { name: string; mw: number } | null;
  anbieterart: "mensch" | "ki";
  gehalt: number;
  laufzeit: number;
  handgeld: { betrag: number; proJahr: number; laufzeit: number } | null;
  /** EXTRA-HANDGELD (22.12., Stempel `handgeldAufschlag`): der freiwillige Teil in `handgeld.betrag`. */
  handgeldAufschlag?: number;
  /** Die KI hat hier schon einmal nachgelegt (hoechstens einmal je Angebot). */
  nachgelegt?: boolean;
  referenzGehalt: number;
  punkte: number;
  /** Spieltagsabschluesse seit dem Angebot. */
  abschluesse: number;
  erstelltSpieltag: number;
  status: "offen" | "zugesagt" | "abgelehnt" | "zurueckgezogen" | "vollzogen" | "gescheitert";
  grund?: string;
  entschiedenSpieltag?: number;
  /** ABSCHLUSS_BESTAETIGUNG (22.12.): zugesagt, aber der Mensch hat noch nicht „Akzeptieren“ gedrueckt. */
  bestaetigungOffen?: boolean;
  /** LIGAKLAUSEL: vor dem Auf-/Abstieg des Zielklubs geschlossen; in dieser Liga gilt das vereinbarte Gehalt. */
  klauselHeimLiga?: "liga1" | "liga2";
};

export type ContractEventRecord = {
  eventId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  eventType: "contract_renewed" | "contract_expired" | "player_released" | "contract_expired_exit";
  exitValue?: number | null;
  saleFactor?: number | null;
  marketValueAtExit?: number | null;
  purchasePrice?: number | null;
  profitLoss?: number | null;
  oldSalary: number | null;
  newSalary: number | null;
  oldLength: number | null;
  newLength: number | null;
  /** AI renewal/exit rationale (MS-3.2). */
  decisionReason?: string | null;
  timestamp: string;
  /** Spieltag, in dessen Zeitungsausgabe das Ereignis gehoert (beim Spieltagswechsel gesetzt, `lib/zeitung/archiv.ts`). */
  matchdayId?: string | null;
  source:
    | "season_end_contract_tick"
    | "manual_contract_renewal"
    | "ai_contract_renewal"
    | "manual_player_release"
    | "ai_player_release"
    | "manual_contract_expiry"
    | "ai_contract_expiry";
};

export type AiManagerBudgetReservationRecord = {
  teamId: string;
  seasonId: string;
  sourcePlanId: string;
  cashReserve: number;
  salaryReserve: number;
  transferBudget: number;
  buildingBudget: number;
  maintenanceBudget: number;
  emergencyBudget: number;
  updatedAt: string;
};

/** Tracks when AI teams spend below their liquidity buffer to finish roster rebuilds. */
export type AiCashBufferDipLedgerEntry = {
  teamId: string;
  seasonId: string;
  dipCount: number;
  totalDipped: number;
  lastAt: string;
  /** After the first dip, AI should bias toward profit sells and cheap-salary picks. */
  rebuildFocusActive: boolean;
};

export type AiManagerTrainingSettingRecord = {
  teamId: string;
  seasonId: string;
  sourcePlanId: string;
  trainingFocus: "POW" | "SPE" | "MEN" | "SOC" | "BALANCED" | "RECOVERY";
  trainingIntensity: "light" | "normal" | "hard";
  playerTrainingMode: "leicht" | "mittel" | "hart";
  expectedXpEffect: number;
  expectedRecoveryEffect: number;
  expectedInjuryRiskEffect: number;
  updatedAt: string;
};

/**
 * Audit trail for the season-long training intensity lock: written the moment
 * a team's training focus/intensity or per-player training modes are
 * confirmed (via `applyTeamTrainingSettings`, `applyPlayerTrainingModes`, or
 * the manual per-player training UI). Purely informational/"nachvollziehbar" —
 * the actual lock is enforced live via
 * `isTrainingIntensityLockedForSeason`/`evaluateGamePhaseAction(gameState,
 * "set_training")` in lib/foundation/game-phase-action-policy.ts, so this
 * record cannot go stale in a way that would bypass the block.
 */
export type TrainingIntensityConfirmationRecord = {
  teamId: string;
  seasonId: string;
  confirmedAt: string;
  sourcePlanId: string;
};

export type AiManagerContractStrategy =
  | "extend_core"
  | "salary_cap"
  | "sell_if_offer"
  | "do_not_renew"
  | "wait_and_see"
  | "prospect_hold"
  | "market_test";

export type AiManagerContractStrategyRecord = {
  teamId: string;
  playerId: string;
  seasonId: string;
  strategy: AiManagerContractStrategy;
  reason: string;
  sourcePlanId: string;
  updatedAt: string;
};

export type PlayerInjuryStatus = "healthy" | "injured" | "recovering";

export type PlayerInjuryRiskRollRecord = {
  fatigueBefore: number;
  riskPercent: number;
  roll: number;
  result: "healthy" | "injured";
  source: "fatigue_injury_risk_v1" | "fatigue_injury_rehearsal_v1";
};

export type PlayerAvailabilityStateRecord = {
  playerId: string;
  teamId: string;
  fatigue: number;
  injuryStatus: PlayerInjuryStatus;
  injuryUntilMatchday?: string;
  injuredAtSeasonId?: string;
  injuredAtMatchdayId?: string;
  injuryReason?: string;
  injuryRiskLastRoll?: PlayerInjuryRiskRollRecord;
};

/**
 * Ein Wuerfelwurf gegen das Verletzungsrisiko — einer je eingesetztem Spieler und Spieltag.
 *
 * ZWEI DINGE IN EINEM TYP: bei `result: "healthy"` (am Live-Spielstand 4988 von 5032 Zeilen) ist
 * das eine BELASTUNGS-MESSUNG — `fatigueBefore` speist den Spieltags-Schnitt in
 * `computePlayerSeasonAverageMatchdayFatigue`. Erst bei `result: "injured"` wird daraus ein
 * Verletzungs-Datensatz mit Ausfall- und Genesungs-Angaben.
 *
 * Die Felder der zweiten Haelfte sind deshalb optional: auf gesunden Zeilen standen sie
 * ausnahmslos auf `null` bzw. `1` und wurden von keiner Lesestelle je angesehen
 * (`injuryEventToPlayerHistoryRecord` verwirft alles ausser `injured` sofort). Sie werden beim
 * Speichern weggelassen, siehe `lib/persistence/save-payload-slimming.ts` — 593 KB, die keine
 * Auskunft trugen.
 */
export type InjuryEventRecord = {
  eventId: string;
  seasonId: string;
  matchdayId: string;
  teamId: string;
  playerId: string;
  /** Belastung vor dem Spieltag — der Grund, warum auch gesunde Wuerfe aufbewahrt werden. */
  fatigueBefore: number;
  riskPercent: number;
  roll: number;
  result: "healthy" | "injured";
  /** Nur bei `injured` gespeichert; fehlt sie, ist sie `1`. Ab Stempel `verletzungsFolgen` auch laenger (Einsatzverletzung: Ausfall-Spieltage). */
  unavailableForMatchdays?: number;
  /** Reha-Stufe beim Verletzen: nur für die angezeigte Spanne (`verletzungs-spanne.ts`), fehlt ohne Reha. */
  rehaStufe?: number;
  /**
   * VERLETZUNGS_FOLGEN (V1, 21.12., lib/verletzung/): nur bei einer Verletzung unter Stempel `verletzungsFolgen` = "neu". Fehlen sie, ist es die alte Ausdauerverletzung.
   * `ursache`: Ausdauerverletzung (wie bisher, Schwere leicht) oder Einsatzverletzung. `moment`: Anteil der Disziplin (0 bis 1), an dem es geschah.
   * `ueberhangSpieltage`: Spieltage, die ueber das Saisonende hinausgehen (V1 schneidet die Sperre am Saisonende ab, der Rest steht hier fuer V4/V7).
   */
  ursache?: "ausdauer" | "einsatz" | "training";
  schwere?: "leicht" | "mittel" | "schwer" | "sehr_schwer";
  art?: string;
  /** V3: Name der Verletzung (`lib/verletzung/verletzungs-diagnosen.ts`), z. B. „Kreuzbandriss“. */
  diagnose?: string;
  /** V3: reine Einsatzverletzung, die Leistung an diesem Spieltag wurde NICHT halbiert (`halbiertAmSpieltag`). */
  ohneAbzug?: true;
  disziplinId?: string | null;
  moment?: number;
  /** VERLETZUNG ALS MOMENT (23.12.): was in der Arena passiert ist (ausschaltung, treffer, falle, sturz, unfall, rausschub, angeschlagen) und durch wen; fehlt ohne Arena-Moment bzw. ohne Fremdeinwirkung. */
  vorfallArt?: string;
  verursacherId?: string;
  verursacherName?: string;
  ueberhangSpieltage?: number;
  /** Diese Verletzung hat die Karriere beendet (`lib/alter/karriere-aus.ts`). */
  karriereAus?: true;
  unavailableUntil?: string | null;
  normalRecovery?: number | null;
  injuryRecovery?: number | null;
  fatigueAfterRecovery?: number | null;
  /**
   * Fehlt das Feld, ist es `fatigue_injury_risk_v1` — der Standard steht in
   * `INJURY_EVENT_DEFAULT_SOURCE`, nicht tausendfach im Spielstand. Proben-Wuerfe
   * (`fatigue_injury_rehearsal_v1`) behalten ihre Angabe.
   */
  source?: "fatigue_injury_risk_v1" | "fatigue_injury_rehearsal_v1";
  timestamp: string;
};

export type PlayerInjuryHistoryRecord = {
  /** V3 (Stempel `verletzungsFolgen`): Name, Schwere und Ursache; fehlen bei älteren Einträgen. */
  diagnose?: string;
  schwere?: "leicht" | "mittel" | "schwer" | "sehr_schwer";
  ursache?: "ausdauer" | "einsatz" | "training";
  disziplinId?: string | null;
  /** Diese Verletzung beendet die Karriere. */
  karriereAus?: true;
  /** VERLETZUNG ALS MOMENT (23.12.): durch wen (Name), fehlt ohne Fremdeinwirkung. */
  verursacherName?: string;
  /** V3: an diesem Spieltag wurde die Leistung nicht halbiert. */
  ohneAbzug?: true;
  eventId: string;
  seasonId: string;
  seasonName?: string;
  matchdayId: string;
  matchdayLabel?: string;
  teamId: string;
  fatigueBefore: number;
  riskPercent: number;
  unavailableUntil: string | null;
  matchdaysMissed: number;
  /** Nur beim Lesen gesetzt, solange die Verletzung läuft: so wird die Dauer angezeigt (nie `matchdaysMissed`). */
  ausfallSpanne?: { min: number; max: number };
  injuryRecoveryPct: number;
  timestamp: string;
};

export type PreSeasonWorkflowLogRecord = {
  logId: string;
  saveId: string;
  fromSeasonId: string;
  toSeasonId: string;
  stepId: string;
  status: "started" | "applied" | "failed";
  errors: string[];
  warnings: string[];
  affectedEntities: string[];
  timestamp: string;
};

export type Discipline = {
  id: string;
  name: string;
  category: DisciplineCategory;
  weight: number;
  originalOrder?: number;
  displayOrder?: number;
  /**
   * NICHT die Wertungsgroesse. Das ist der Katalog-Startzustand (Tabelle `disciplines`,
   * Seed-Daten in lib/data/dataAdapter.ts) — der Spielplan wuerfelt die tatsaechlich fuer eine
   * Saison geltende Kadergroesse jede Saison neu aus (`buildSeasonSeededDisciplineSchedule`,
   * lib/season/season-discipline-schedule.ts) und legt sie in
   * `seasonState.disciplineSchedule[].discipline1/2.playerCount` ab. Am Live-Spielstand
   * gemessen weichen 15 von 20 Disziplinen zwischen Katalog und Spielplan ab; gegen die
   * Standings-Punkte nachgerechnet stimmt fuer alle 32 Teams nur der Spielplan-Wert. Wer
   * wissen will, wie viele Spieler DIESE Saison in einer Disziplin antreten (Aufstellung,
   * Anzeige, Rangpunkte, KI), muss den Spielplan-Slot lesen — `buildSeasonDisciplinePlayerCountMap`
   * in lib/season/season-discipline-schedule.ts liefert das je Disziplin fertig mit Katalog-
   * Rueckfall fuer Disziplinen, die (noch) keinen Spielplan-Eintrag haben.
   */
  playerCount?: number;
  mutator1?: string | null;
  mutator2?: string | null;
};

export type RosterPromisedRole = "starter" | "rotation" | "bench" | "prospect";

/** VERHANDLUNG-SPIELER (S5, 21.12.): die Kaderrollen des Football Managers, von oben nach unten (`lib/market/kaderrolle.ts`). */
export type KaderRolle = "star" | "schluessel" | "stamm" | "rotation" | "ersatz" | "reserve";

/** VERHANDLUNG-SPIELER: das Versprechen beim Wechsel (gespeichert am Kadereintrag); `quote` = erwarteter Anteil der gewerteten Spieltage, an denen er spielt. */
export type RollenVersprechen = {
  rolle: KaderRolle;
  quote: number;
  seasonId: string;
  gegebenAm: string | null;
  /** M8: aus der Ansprache zugesagt. In dieser Saison rechnet nur die Zusage im Ereignisbuch ab, keine eigene Einsatz-Forderung. */
  ausAnsprache?: boolean;
  /** WORT_ZAEHLT: seine Staerke (Mittel der zwoelf Attribute, ungestreckt) bei der Zusage; faellt er deutlich, ist er „schwaecher geworden“. */
  staerke?: number;
  /** WORT_ZAEHLT: Vertragsende (Saisonnummer) der Zusage; ein anderes Ende = neuer Vertrag, neue Rolle. */
  bis?: number;
  /** WORT_ZAEHLT: Rolle steht nur im Vertrag, niemand hat sie ausdruecklich versprochen. */
  vertrag?: true;
  /** WORT_ZAEHLT: „Du bleibst mein Star“ trotz gefallener Werte: volle Erwartung. */
  stern?: true;
  /** WORT_ZAEHLT: Spieltage dieser Saison, an denen er verletzt oder gesperrt fehlte. */
  ausfall?: { saison: string; tage: number };
};

/** LEIHE (KM6): die Bedingungen einer laufenden Leihe, am Kadereintrag gespeichert. */
export type LeiheVertrag = {
  verleiherTeamId: string;
  seasonId: string;
  dauer: "winter" | "saisonende";
  /** Leihgebuehr, sofort bezahlt. */
  gebuehr: number;
  /** Anteil des Gehalts fuer die Leihzeit, den der Ausleiher traegt (0,5 bis 1). */
  gehaltsAnteil: number;
  einsatzVersprechen: boolean;
  /** Preis der Kaufoption im Sommer; `null` = keine. */
  kaufOption: number | null;
  /** Der Ausleiher hat die Option gezogen: vollzogen beim Saisonwechsel. */
  optionGezogen?: boolean;
  /** Rueckruf in der Winterpause vereinbart. */
  rueckruf: boolean;
  /** So viele Spieltage der Saison waren beim Beginn schon gewertet. */
  abSpieltag: number;
  /** Aus dem Ausland geliehen: sein Vertrag dort, zu dem er zurueckkehrt. */
  ausland?: import("@/lib/schatten/schatten-typen").SchattenVertrag;
};

/** LEIHE (KM6): Angebote zwischen zwei Menschen, Verlauf und die Laeufe der KI. */
export type LeihBuch = {
  angebote: Array<{ id: string; vonTeamId: string; anTeamId: string; verleiherTeamId: string; ausleiherTeamId: string; playerId: string; dauer: "winter" | "saisonende"; gehaltsAnteil: number; einsatzVersprechen: boolean; kaufOption: number | null; rueckruf: boolean; seasonId: string; status: "offen" | "angenommen" | "abgelehnt" }>;
  verlauf: Array<{ playerId: string; verleiherTeamId: string; ausleiherTeamId: string; seasonId: string; ende: "zurueck" | "gekauft"; einsaetze: number; spieltage: number }>;
  /** `<seasonId>:<sommer|winter>` = dort ist die KI schon gelaufen. */
  kiLauf: string[];
};

/** LIGAKLAUSEL (29.12., `lib/contracts/abstiegs-klausel.ts`). `heim` = Liga bei Unterschrift, `aktiv` = geltendes Gehalt, `seit` = Saison der letzten Umstellung. */
export type LigaGehalt = { heim: "liga1" | "liga2"; aktiv: "liga1" | "liga2"; liga1: number; liga2: number; seit?: string };

export type RosterEntry = {
  id: string;
  teamId: string;
  playerId: string;
  /**
   * Der Countdown — ABGELEITET, sobald `contractEndSeasonNumber` gesetzt ist.
   *
   * Bleibt vorerst das Feld, das die meisten Lesestellen benutzen (93 Dateien in `lib/` und
   * `app/`). Die Wahrheit ist die Endsaison; siehe `lib/contracts/vertragslaufzeit.ts`.
   */
  contractLength: number;
  /**
   * WERBEKLAUSEL (22.11., Marketing): -1 = Spieler behaelt mehr, 0 = Standard, +1 = Team bekommt mehr. Fehlt = 0 (neutral). Die Verhandlung
   * ueber die Klausel ist Folgeauftrag; das Feld ist vorbereitet und wird vom Team-Anteil gelesen.
   */
  marketingKlausel?: -1 | 0 | 1;
  /**
   * DIE SAISON, NACH DER DER VERTRAG ENDET — die Wahrheit ueber die Laufzeit.
   *
   * Eine Zahl, die nicht fortgeschrieben werden muss: „laeuft aus" heisst, dass sie die laufende
   * Saison IST. Der Countdown daneben wird daraus gerechnet. Optional, weil Altstaende sie noch
   * nicht tragen — dann leitet `endSaisonNummer` sie einmalig aus `contractLength` ab.
   */
  contractEndSeasonNumber?: number;
  contractStatus?: ContractStatus;
  contractShape?: ContractShape;
  yearlySalarySchedule?: ContractYearSalary[];
  salary: number;
  /**
   * DAS BEI UNTERSCHRIFT VERHANDELTE JAHRESGEHALT — die Bemessungsgrundlage der Apron.
   *
   * Persistiert und danach UNVERAENDERLICH, bis derselbe Vertrag neu unterschrieben wird. Genau
   * darin liegt sein Zweck: `salary` wird bei JEDEM Saisonwechsel von
   * `advanceRosterContractSchedule` mit der Jahr-1-Rate der Rest-Schedule ueberschrieben, und auch
   * der Durchschnitt der REST-Schedule schrumpft bei einem front_loaded-Vertrag Jahr fuer Jahr
   * (3 Jahre 1,2/1,0/0,8 ⇒ Basen 1,0a / 0,9a / 0,8a = Σ 2,7a statt 3,0a). Beide waeren
   * formabhaengig — die Apron wuerde sich durch Front-Loading senken lassen.
   *
   * Optional, weil Bestandsvertraege das Feld nicht tragen; der Leser
   * (`resolveNegotiatedAnnualSalary`) und der Lade-Backfill
   * (`withNegotiatedSalaryBenchmark`) fuellen es aus dem Schedule-Durchschnitt nach.
   */
  negotiatedAnnualSalary?: number | null;
  /**
   * HANDGELD (H1, 19.12., `lib/contracts/handgeld.ts`, Stempel `handgeldRegel`): bei Unterschrift einmalig aus der Kasse gezahlt.
   * `proJahr` (Betrag ÷ Laufzeit bei Unterschrift) zaehlt zur Apron-Basis, solange der Vertrag laeuft (Frage 20). Fehlt ohne Regel;
   * eine neue Unterschrift (Verlaengerung) ersetzt den Vertrag und damit den Eintrag.
   */
  handgeld?: { betrag: number; proJahr: number; laufzeit: number } | null;
  /**
   * WECHSELSPERRE NACH VERLAENGERUNG (23.12., `lib/market/verlaengert-sperre.ts`): bei der Verlaengerung gesetzt, sperrt Verkauf und
   * Abwerben bis einschliesslich Winterfenster (`winter`) bzw. Fenster zum Saisonwechsel (`saisonwechsel`) der Saison `saison`.
   * Ein neuer Vertrag (Kauf, Vorvertrag) ersetzt den Eintrag.
   */
  wechselSperre?: { saison: number; bis: "winter" | "saisonwechsel" } | null;
  /** LIGAKLAUSEL: die zwei Jahresgehaelter des Vertrags; fehlt, solange seit der Unterschrift weder gebucht noch verlaengert wurde. */
  ligaGehalt?: LigaGehalt;
  /** LEIHE (27.12., KM6, `lib/leihe/leihe.ts`): gesetzt = der Spieler ist ausgeliehen. `teamId` ist der Ausleiher, gehoeren tut er `leihe.verleiherTeamId`. */
  leihe?: LeiheVertrag | null;
  upkeep: number;
  purchasePrice?: number | null;
  currentValue?: number | null;
  promisedRole?: RosterPromisedRole | null;
  /** VERHANDLUNG-SPIELER (S5): Rollen-Versprechen aus dem Spielergespraech; wirkt nur mit Stempel `verhandlungSpieler`. */
  rollenVersprechen?: RollenVersprechen | null;
  /**
   * VERHANDLUNG-KLAUSELN (S8): Ausstiegsklausel aus dem Spielergespraech (Stempel `verhandlungKlauseln`). Bietet ein Klub mindestens `betrag` (alles sofort), wechselt der Spieler OHNE Verhandlung mit dem
   * Verkaeufer; gilt bis einschliesslich Saison `bisSaisonNr`. Steht am Kadereintrag des Klubs, der sie gewaehrt hat; mit dem Wechsel faellt sie weg.
   */
  ausstiegsKlausel?: { betrag: number; bisSaisonNr: number; seasonId: string } | null;
  joinedSeasonId: string;
  /**
   * Saison-1-Draft-Pick (Review 22.11. Befund 9): gesetzt, sobald der Spieler im Liga-Setup-Draft (Blocklauf ODER Einzelschritt) zum
   * Team kam. Die Sperre „feste Konditionen, verhandelt wird erst am Ende von Saison 1“ liest diese Kennung (und weiter den
   * Draft-Verlauf), damit sie nicht vom Draft-Weg abhaengt. Siehe `lib/contracts/draft-pick-markierung.ts`.
   */
  draftPickS1?: true;
  /** FREIGEGEBEN (Chris 22.12., `lib/contracts/vertrag-freigeben.ts`): der Klub verlaengert nicht; gilt nur in dieser Saison bei diesem Team. */
  nichtVerlaengern?: { seasonId: string; teamId: string; spieltag: number | null; von: "mensch" | "ki" } | null;
  /** Freigabe zurueckgenommen: halbe Moral-Strafe und hoehere Forderung bis Saisonende. */
  freigabeZurueckgenommen?: { seasonId: string; teamId: string } | null;
  /**
   * Verlaengerung WAEHREND der Saison (21.11., docs/design/verlaengerung-in-saison-21-11.md).
   *
   * Das neue Gehalt gilt ab dem naechsten Spieltag, gebucht wird die Saison aber in EINER Summe am Saisonende:
   * damit nichts rueckwirkend teurer (oder billiger) wird, haelt dieser Vermerk fest, wie viele Spieltage dieser Saison
   * noch zum ALTEN Gehalt liefen. `getTeamActualSalaryTotal` mischt daraus die Saisonsumme. Zugleich der Beleg
   * „einmal je Spieler und Saison“.
   */
  /** Regel `vereinslosSofort`: verpflichtet, während der Spieltag schon feststand. Erst ab `matchdayIndex` (1-basiert) einsetzbar und bezahlt. */
  spielberechtigtAb?: { seasonId: string; matchdayIndex: number } | null;
  inSaisonVerlaengerung?: {
    seasonId: string;
    /** Spieltage, die beim Unterschreiben schon gebucht waren (alt gerechnet). */
    spieltageAlt: number;
    /** Spieltage der ganzen Saison. */
    spieltageGesamt: number;
    /** Saisongehalt (`contract.salary`) VOR der Unterschrift. */
    altesGehalt: number;
    /** Saisongehalt NACH der Unterschrift. */
    neuesGehalt: number;
    /** Letzte gebundene Saison (Nummer). */
    endSaisonNummer: number | null;
  } | null;
};

export type ContractYearSalary = {
  yearIndex: number;
  seasonOffset: number;
  label: string;
  salary: number;
};

export type ContractNegotiationDraftStatus =
  | "preview_only"
  | "ready_for_review"
  | "countered"
  | "accepted_pending_confirm"
  | "rejected_bad_experience"
  | "blocked_missing_salary_source"
  | "blocked_read_only";

export type ContractNegotiationDraft = {
  draftId: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  playerName: string;
  contractLength: number;
  contractShape: ContractShape;
  expectedSalary: number | null;
  offeredSalary: number | null;
  yearlySalarySchedule: ContractYearSalary[];
  totalSalary: number | null;
  roundingAdjustment: number | null;
  buyoutCost: number | null;
  bracket: number | null;
  teamFit: number | null;
  acceptanceScore: number | null;
  acceptChance: number | null;
  counterChance: number | null;
  rejectChance: number | null;
  reasons: string[];
  warnings: string[];
  blockingReasons: string[];
  status: ContractNegotiationDraftStatus;
  /** VERTRAGS_PUNKTE: Rolle und Klauseln des Angebots (`vertragsKennung`); nur am Draft-Tisch. */
  vertragsKennung?: string | null;
  /**
   * Sein letztes GELD-Wort in dieser Verhandlung (verhandlung-rework.md Abschnitt 9.3).
   *
   * Abschnitt 7 hatte das Gegenangebot ausdrücklich für nicht speicherwürdig erklärt — es war
   * eine gedächtnislose Funktion von (Angebot, Forderung, Wille, Traits) und jederzeit neu
   * herleitbar. Mit der Erwiderung ist es das nicht mehr: wer entgegenkommt, soll die Zahl
   * sinken sehen, und dafür muss die Vorrunde bekannt sein.
   *
   * Geschrieben bei `status = "countered"` mit Geld-Gegenangebot; genullt bei jedem
   * Statuswechsel weg von "countered" und bei Konditionenwechsel (sein Wort galt für die
   * damalige Laufzeit/Form — andere Konditionen sind eine neue Sachlage).
   */
  lastCounterSalary?: number | null;
  /**
   * Trotz-Aufschlag auf die Forderung, als Anteil (0,03 = +3 %) — verhandlung-rework.md
   * Abschnitt 9.1.
   *
   * Wächst nur monoton (`max`): es zählt der tiefste je VERHANDELTE Griff, nicht der zuletzt
   * getippte. Tippen ist frei (die Vorschau rechnet ihn, zeigt ihn aber seit 10.11. nicht
   * mehr vorher an — verhandlung-rework.md 12.1); Verhandeln klebt. Klebrig für die
   * Dauer dieses Drafts (Season/Team/Spieler) — wäre er durch anschließendes Wohlverhalten
   * abbaubar, wäre Lowball-zuerst gratis.
   *
   * Genullt beim Übergang zu `rejected_bad_experience`: dort greift die Vertrauensbruch-Strafe
   * (×1,12), und beides zu stapeln wäre zweimal kassiert für denselben Vorfall.
   */
  defianceSurchargePct?: number;
  /**
   * GENANNTE FORDERUNG (27.12.): das Paket, zu dem er in dieser Verhandlung Ja gesagt hat (sein Geld-Gegenangebot bzw. „beim Gehalt
   * einig“ mit seiner Wunsch-Laufzeit und -Form). `gehalt` zählt ein Extra-Handgeld schon mit. Wer genau das (oder mehr) bietet,
   * bekommt die Zusage; bleibt über das Einschlagen hinaus stehen und fällt erst mit einer Absage.
   */
  genannteZusage?: { gehalt: number; contractLength: number; contractShape: ContractShape } | null;
  updatedAt: string;
};

export type TransferWishlistEntry = {
  id: string;
  saveId: string;
  seasonId: string;
  playerId: string;
  playerName: string;
  className: string;
  race: string;
  marketValue: number | null;
  salary: number | null;
  bracket: number | null;
  pow?: number | null;
  spe?: number | null;
  men?: number | null;
  soc?: number | null;
  teamId?: string | null;
  createdAt: string;
  /**
   * Nur bei Eintraegen eines KI-Teams (Runde 2, 21.11.): die Ableitung aus `lib/ai/ki-merkliste.ts` (Stufe, Grund, seit).
   * Fehlt bei jedem Eintrag eines Menschen. Wer die Wunschliste eines Menschen anzeigt oder aendert, ueberspringt Eintraege mit `ki`.
   */
  ki?: KiWunschMeta;
  /** Scouting focus queue order — lower rank scouts first. Falls back to createdAt for legacy entries. */
  priorityRank?: number | null;
  /** Scouting-Aufträge (13.12.): der Eintrag kam von selbst aus der Fundliste dieses Auftrags (Auto-Wunschliste). Fehlt bei Handeinträgen. */
  autoScout?: { auftragId: string; seit: string } | null;
  /**
   * Projected yearly salary schedule this (not-yet-signed) target would command
   * if signed today — view-model-only, computed via `projectWishlistSalarySchedule`
   * (see `lib/market/contract-negotiation-preview.ts`). Never persisted; only set
   * on the derived wishlist rows the UI renders.
   */
  projectedSalarySchedule?: ContractYearSalary[] | null;
};

export type TransferSellMarkerEntry = {
  id: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  playerName: string;
  contractLength: number;
  buyoutCost: number | null;
  marketValueAtExit: number | null;
  morale: number | null;
  createdAt: string;
};

export type Contract = {
  id: string;
  playerId: string;
  teamId: string | null;
  salary: number;
  expiresAtMatchday: number;
  status: ContractStatus;
};

export type TransferListing = {
  id: string;
  playerId: string;
  sellerTeamId: string | null;
  askingPrice: number;
  minimumSalary: number;
  status: TransferListingStatus;
  createdAt: string;
};

/** Erwartung beim Kauf (eingefroren). `quelle`: "kauf" = am Kauftag geschrieben, "naechster-spieltag" = beim naechsten Spieltag nachgerechnet (Rueckfallregel). */
export type TransferErwartungRecord = {
  seasonId: string;
  teamId: string;
  playerId: string;
  ovr: number | null;
  /** OVR-Rang im eigenen Kader am Kauftag (1 = bester, der Neue eingerechnet) und die Kadergroesse dabei. */
  kaderRang: number | null;
  kaderGroesse: number;
  marktwert: number | null;
  moral: number | null;
  quelle: "kauf" | "naechster-spieltag";
  matchdayId: string | null;
};

export type TransferBilanzAnlass = "halbzeit" | "ende";
export type TransferBilanzCharakter = "antreiber" | "kaufmann" | "kassenwart";
/** 0 = noch kein Urteil (unter 3 Einsaetzen), 1 Fehlgriff, 2 Enttaeuschend, 3 Solide, 4 Gut angelegt, 5 Volltreffer. */
export type TransferBilanzStufe = 0 | 1 | 2 | 3 | 4 | 5;

/** Ein Einsatz im Raster der Detailkarte: [Spieltag-Nr, Disziplin, PP, Rang im Team, Rang in der Liga, Feldgroesse]. */
export type TransferBilanzFeld = [number, string, number, number, number, number];

export type TransferBilanzZeile = {
  playerId: string;
  playerName: string;
  className: string | null;
  race: string | null;
  ovr: number | null;
  /** "kauf" = Kauf im Fenster, "draft" = Saison-1-Draft, "liga" = aus der Liga. */
  quelle: string;
  verkauft: boolean;
  abloese: number;
  gehaltSaison: number;
  vertragBisSaison: number | null;
  einsaetze: number;
  teambeste: number;
  top10: number;
  pp: number;
  ppJeEinsatz: number | null;
  sollPpJeEinsatz: number | null;
  ppJeC: number | null;
  ausfallSpieltage: number;
  /** Die Spieltage (1-basiert), an denen der Spieler verletzt fehlte; fehlt das Feld, gab es keinen. */
  ausfallTage?: number[];
  kaderRangPp: number | null;
  kaderRangOvrKauf: number | null;
  kaderGroesse: number;
  marktwertKauf: number | null;
  marktwertJetzt: number | null;
  moralKauf: number | null;
  moralJetzt: number | null;
  /** Teilwerte 0 bis 100 (null = nicht rechenbar). */
  leistung: number | null;
  preis: number | null;
  wert: number | null;
  einsatz: number | null;
  bilanzwert: number | null;
  stufe: TransferBilanzStufe;
  /** Lieblings-Disziplinen aus dem Profil und wie oft jede gespielt wurde. */
  lieblinge: Array<{ disciplineId: string; einsaetze: number }>;
  /** Einsaetze im Raster; nur fuer Teams von Menschen (KI-Teams tragen keine Felder). */
  felder?: TransferBilanzFeld[];
};

export type TransferBilanzRecord = {
  seasonId: string;
  teamId: string;
  anlass: TransferBilanzAnlass;
  matchdayId: string;
  spieltag: number;
  spieltageGesamt: number;
  gebuchtAm: string;
  charakter: TransferBilanzCharakter;
  gewichte: { leistung: number; preis: number; wert: number; einsatz: number };
  zeilen: TransferBilanzZeile[];
  /** Mediane der Liga, gegen die gerechnet wurde. */
  liga: { medianPpJeC: number | null; kaderschnittEinsaetze: number | null; neuzugaenge: number };
  gesamt: { bilanzwert: number | null; stufe: TransferBilanzStufe; abloese: number; einsaetze: number; pp: number; wertzuwachs: number; bewertet: number };
  /** Rang der Transferphase: in der eigenen Liga und unter allen Teams (1 = bester, null ohne Urteil). */
  rang: { liga: number | null; ligaVon: number; alle: number | null; alleVon: number };
  vertrauen: {
    /** Wirkte die Bilanz aufs Vertrauen? (Stempel neu, nicht Saison 1, keine Notbremse) */
    wirkt: boolean;
    /** Soll-Summe der Saison aus diesem Urteil (±0,30, ±0,15, 0). */
    saisonSumme: number;
    /** Nach diesem Anlass insgesamt gebucht (Halbzeit: ±0,15 hoechstens; Ende: gleich `saisonSumme`). */
    gebuchtGesamt: number;
    /** In DIESEM Anlass neu gebucht (Ende: Differenz zur Halbzeit). */
    gebuchtNeu: number;
    vorher: number | null;
    nachher: number | null;
  };
  /** Nur fuer Teams von Menschen: Kader nach PP (Kaderrang) und die Punktwolke aller Neuzugaenge der Liga [Gehalt je Saison, PP je Einsatz]. */
  kader?: Array<{ playerId: string; name: string; pp: number; neu: boolean }>;
  ligaPunkte?: Array<[number, number]>;
};

/** Eine Rate einer Ablöse: faellig zur Saisonmitte der Saison mit der Nummer `saison`. */
export type AbloeseRate = {
  /** Saisonnummer, in deren Saisonmitte die Rate faellig ist (season-3 = 3). */
  saison: number;
  betrag: number;
  /** Gebucht (Kasse des Kaeufers runter, Kasse des Verkaeufers rauf): Saison, Spieltag, Zeitpunkt. Fehlt, solange offen. */
  gebucht?: { seasonId: string; matchdayId: string; createdAt: string } | null;
};

/** VERHANDLUNG-KLAUSELN (S7): die Bausteine neben dem Geld im Klub-Angebot. Weiterverkaufsanteil in % (0 bis 30, 5er-Schritte) NUR vom Gewinn; Einsatz-Bonus: nach `einsaetze` Einsaetzen zahlt der Kaeufer `betrag` C an den Verkaeufer (0,5er-Schritte). `spieltagBonus` (Stempel `einsatzBoni`): `betrag` C je Spieltag mit Einsatz, hoechstens `spieltage` mal. */
export type AngebotKlauseln = {
  weiterverkaufProzent?: number | null;
  einsatzBonus?: { einsaetze: number; betrag: number } | null;
  spieltagBonus?: { spieltage: number; betrag: number } | null;
  /** RUECKKAUFRECHT (Stempel `klauselRueckkauf`): der Verkäufer darf ihn in den nächsten `sommer` Sommern für `faktor` x Verkaufspreis zurückholen. */
  rueckkauf?: AngebotRueckkauf | null;
};

export type AngebotRueckkauf = { faktor: number; sommer: 1 | 2 };

/**
 * VERHANDLUNG-KLAUSELN: ein laufender Klausel-Vertrag nach einem Wechsel (`seasonState.klauselVertraege`).
 * `weiterverkauf`: verkauft der Zahler den Spieler weiter, bekommt der Empfaenger `prozent` vom Gewinn (Verkaufspreis minus `basis`, nie Verlust), einmalig, bis `bisSaisonNr`.
 * `einsatz_bonus`: erreicht der Spieler im Dress des Zahlers `einsaetze` Einsaetze, bekommt der Empfaenger `betrag` (einmalig, bis `bisSaisonNr`).
 * `spieltag_bonus` (Stempel `einsatzBoni`): je Spieltag, an dem der Spieler beim Zahler eingesetzt wird, bekommt der Empfaenger `betrag`; hoechstens `einsaetze` Spieltage (zwei Disziplinen am selben Spieltag zaehlen einmal).
 * `einsatz_praemie` (S8): Praemie des Spielers selbst, `betrag` je Einsatz in seinen ersten `einsaetze` Einsaetzen; kein Empfaengerteam (Senke), `empfaengerTeamId` ist `null`.
 */
export type KlauselVertrag = {
  id: string;
  /** `gehalt_zuschuss` (Verhandlungstisch): der abgebende Klub (Zahler) trägt je Spieltag `betrag` vom Gehalt, solange der Spieler beim Empfänger steht. */
  /** `rueckkauf` (Stempel `klauselRueckkauf`): der Empfaenger (alter Klub) darf den Spieler beim Zahler (neuer Klub) für `betrag` zurückholen; bucht selbst nie Geld. */
  art: "weiterverkauf" | "einsatz_bonus" | "spieltag_bonus" | "einsatz_praemie" | "gehalt_zuschuss" | "rueckkauf" | "erfolgs_bonus";
  /** `erfolgs_bonus` (Erfolgsgehalt): Ziel am Saisonende; `betrag` zahlt der Klub an den Spieler, je Saison der Vertragslaufzeit. */
  ziel?: "meister" | "aufstieg" | "top3" | "top6" | "top10" | "klassenerhalt";
  playerId: string;
  playerName?: string | null;
  /** Wer die Klausel bezahlt (der Kaeufer, der den Spieler hat), und wer das Geld bekommt (der Verkaeufer von damals; null bei der Spieler-Praemie). */
  zahlerTeamId: string;
  empfaengerTeamId: string | null;
  seasonId: string;
  erstelltAm: string;
  /** Laufnummer der Saison, bis zu der die Klausel gilt (einschliesslich). */
  bisSaisonNr: number;
  prozent?: number | null;
  /** Kaufpreis des Wechsels (Basis des Gewinns). */
  basis?: number | null;
  einsaetze?: number | null;
  betrag?: number | null;
  /** Einsatz-Zaehlung: bisher gezaehlte Einsaetze seit dem Wechsel und Stand der Saison beim letzten Abgleich. */
  gezaehlt?: number | null;
  stand?: { seasonId: string; einsaetze: number } | null;
  /** Gebucht (erledigt): Betrag, Zeitpunkt; bei `einsatz_praemie` je Abgleich die ausgezahlte Summe in `gezahlt`. */
  gebucht?: Array<{ seasonId: string; matchdayId: string; createdAt: string; betrag: number; grund?: string | null }>;
  erledigt?: boolean;
};

/** Raten einer Vertragsaufloesung (`seasonState.abfindungsRaten`, Stempel `vertragAufloesen`). `jahre[0]` ist der Rest der Spielzeit, die als naechste gebucht wird. */
export type AbfindungsPlan = {
  id: string;
  teamId: string;
  playerId: string;
  playerName: string;
  seasonId: string;
  matchdayId: string | null;
  gesamt: number;
  jahre: number[];
  createdAt: string;
};

/** Ratenplan einer Ablöse (`seasonState.abloeseRatenPlaene`, Stempel `abloeseRaten`). `gesamt` = `sofort` + Summe der Raten. */
export type AbloeseRatenPlan = {
  id: string;
  playerId: string;
  playerName?: string | null;
  kaeuferTeamId: string;
  verkaeuferTeamId: string;
  /** Saison und Spieltag des Kaufs. */
  kaufSeasonId: string;
  kaufSaison: number;
  gesamt: number;
  sofort: number;
  raten: AbloeseRate[];
  /** TRANSFER_GELD_SOFORT (lib/finance/transfer-geld-vorab.ts): Geld, das mit der Bestaetigung floss (`offen` = Wechsel steht noch aus, `verrechnet`, `zurueck` = geplatzt; `gegenbuchung` = die Rueckzahlung). */
  vorab?: { art: "angebot" | "ausland"; dealId: string; status: "offen" | "verrechnet" | "zurueck"; gebunden?: { abloese: number; handgeld: number; gehalt: number; kader: 0 | 1 }; /** VERKAUFSWEGE: Vermittlergebuehr, die schon von dieser Zahlung abging; der Kaeufer zahlt voll. */ gebuehr?: number; gegenbuchung?: boolean };
};

/** Vorgang „Angebot an ein anderes Team“ (siehe `SeasonState.angebote`). */
export type AngebotStatus = "offen" | "gegenforderung" | "angenommen" | "abgelehnt" | "verfallen" | "ausgefuehrt" | "gescheitert" | "zurueckgenommen";

/** Geduld des Verkaeufer-Teams gegenueber einem Kaeufer (Stempel `verhandlungGeduld`): `geduld` 0 bis 100 zum Spieltag `spieltag`, erholt sich je Spieltag; `sperreBis` = bis zu diesem Spieltag (ausschliesslich) spricht das Team nicht mit dem Kaeufer. */
/** VERHANDLUNG-SPIELRAUM: Zaehler je Saison fuer die spaetere Messung (`lib/market/verhandlung-zaehler.ts`). */
export type VerhandlungsZaehler = {
  seasonId: string;
  /** Neue Vorgaenge (erstes Gebot). */
  angebote: number;
  /** Antworten der Verkaeufer-KI insgesamt (jede Runde). */
  runden: number;
  angenommen: number;
  gegenangebot: number;
  letztes: number;
  /** Absage mit Grund (zu niedrig, nicht zu haben) und ausgeschlagenes „letztes Angebot“. */
  abgelehnt: number;
  /** Das Team hat die Verhandlung abgebrochen (Sperre). */
  gescheitert: number;
};

export type VerhandlungsStand = {
  seasonId: string;
  kaeuferTeamId: string;
  verkaeuferTeamId: string;
  geduld: number;
  spieltag: number;
  sperreBis?: number | null;
};

/** VERHANDLUNG-SPIELER (S5): das Gespraech mit dem Spieler nach der Einigung der Klubs; steht am Angebot (`AngebotVorgangRecord.spieler`). */
/** Von sich aus angeboten, ohne dass er es verlangt (`docs/regeln/vertrags-punkte.md`). */
export type FreiwilligeKlauseln = { ausstiegVielfaches: number | null; einsatzPraemie: boolean };

export type SpielerGespraechRecord = {
  /** `offen` = der Mensch redet noch mit ihm (das Geschaeft wartet), `einig` = Bedingungen stehen, `standard` = er nimmt seine Standard-Konditionen (nicht gesprochen oder Frist um), `nein` = er hat abgelehnt. */
  phase: "offen" | "einig" | "standard" | "nein";
  /** Spieltagsabschluesse bei offenem Fenster, die er noch wartet (Start 2). */
  fristRest?: number | null;
  runde?: number | null;
  /** Seine Geduld (0 bis 100); jede Runde ohne Einigung kostet, ein Lowball viel. */
  geduld?: number | null;
  /** Die Rolle, die er nach seiner Staerke im neuen Kader erwartet (mit Ego). */
  erwartet?: KaderRolle | null;
  /** Mein letztes Gebot an ihn. `klausel` (S8): habe ich seine Forderung (Ausstiegsklausel bzw. Einsatzpraemie) gewaehrt? */
  gebot?: { gehalt: number; laufzeit: number; rolle: KaderRolle; klausel?: boolean | null; klauselVielfaches?: number | null; form?: ContractShape | null; freiwillig?: FreiwilligeKlauseln | null } | null;
  /** Seine Gegenforderung (Gehalt je Saison und/oder Laufzeit und Form). */
  gegen?: { gehalt: number | null; laufzeit: number | null; form: ContractShape | null } | null;
  /** Die vereinbarten Bedingungen (Phase `einig`). */
  einig?: { gehalt: number; laufzeit: number; form: ContractShape; rolle: KaderRolle; klausel?: "ausstieg" | "praemie" | null; klauselVielfaches?: number | null; freiwillig?: FreiwilligeKlauseln | null } | null;
  /** Seine letzte Antwort (fuer den Satz im Kasten). */
  antwort?: "zusage" | "gegen" | "lowball" | "zu_kurz" | "nein" | null;
  neinGrund?: "wille" | "geld" | "rueckzieher" | "geduld" | null;
};

/** VERHANDLUNGSTISCH (Stempel `angebotsTisch`): Zustand eines Gesprächs am Tisch, je Angebot. Regeln in `lib/market/angebots-tisch.ts`. */
export type AngebotTischStand = {
  richtung: "verkauf" | "kauf";
  /** Geduld in fünf Punkten und die laufende Runde. */
  punkte: number;
  runde: number;
  /** Sofortwert ihres aktuellen Angebots bzw. ihrer Forderung; `start` = beim Eröffnen. */
  ihr: number;
  start: number;
  /** Sofortwert meines zuletzt gelegten Pakets. */
  letzterWert: number | null;
  letztes: boolean;
  /** Nachfragen: wie oft, in welcher Runde zuletzt, und was ich weiss. */
  fragen: number;
  gefragtRunde: number;
  weiss: string[];
  druck: boolean;
  druckPlus: number;
  /** Tauschspieler: wer schon Nein gesagt hat (gilt für das Gespräch) und wer Ja. */
  nein: string[];
  ja: string[];
  /** Gehaltszuschuss im zuletzt gelegten Paket (Anteil, 0 = keiner). */
  zuschussAnteil: number;
  /** Wert des Tauschspielers im aktuellen Paket (er wechselt zu diesem Betrag), sonst `null`. */
  tauschWert?: number | null;
  log: Array<{ runde: number; mein: number | null; ihr: number }>;
  spruch: string;
  ausgang?: "einig" | "geplatzt" | "aufgestanden" | null;
};

export type AngebotVorgangRecord = {
  /** RUECKKAUF: die Gegenforderung der KI verlangt ein Rueckkaufrecht (wird bei der Zusage zur Klausel). */
  gegenRueckkauf?: AngebotRueckkauf | null;
  /** RUECKKAUF: dieser Vorgang zieht das Recht mit dieser Vertrags-Id (fester Preis, der Verkaeufer kann nicht ablehnen). */
  rueckkaufVertragId?: string | null;
  tisch?: AngebotTischStand | null;
  id: string;
  seasonId: string;
  /** Wer bietet: ein Mensch (Postfach, Profil) oder ein KI-Team (kommt mit V3). */
  anbieterart: "mensch" | "ki";
  kaeuferTeamId: string;
  verkaeuferTeamId: string;
  playerId: string;
  /** Kader-Eintrag des Spielers beim Verkaeufer zum Zeitpunkt des Angebots. */
  activePlayerId: string;
  /** Der gebotene Betrag in C; nach einer angenommenen Gegenforderung der Betrag der Gegenforderung. */
  betrag: number;
  /** ABLOESE-RATEN (21.12., Football-Manager-Logik): Sofortbetrag in C (auch 0) und Anzahl der jaehrlichen Raten (1 bis 5); `betrag` ist der Gesamtpreis. Fehlt = alles sofort. */
  sofort?: number | null;
  raten?: number | null;
  gestelltAm: string | null;
  status: AngebotStatus;
  /** LIGAKLAUSEL: vor dem Auf-/Abstieg des Kaeufers zugesagt; in dieser Liga gilt das vereinbarte Gehalt. */
  klauselHeimLiga?: "liga1" | "liga2";
  /** Gegenforderung des Verkaeufers (nur Status `gegenforderung`). */
  gegenBetrag?: number | null;
  /** ABLOESE-RATEN: Sofortbetrag und Ratenzahl der Gegenforderung („60 sofort“, „30 sofort + 40 in 3 Raten“, „80 in 4 Raten“); fehlen sie, gilt die Zahlweise des Gebots. */
  gegenSofort?: number | null;
  gegenRaten?: number | null;
  /** Code, warum es abgelehnt wurde oder nicht ausgefuehrt werden konnte (Anzeige ueber `vormerkGrundText`/`angebotGrundText`). */
  grund?: string | null;
  /** Im Budget des Kaeufers reservierter Betrag; nur solange der Vorgang offen, in Gegenforderung oder angenommen ist. */
  reserviert: number;
  /** Wie viele Spieltagsabschluesse der Vorgang noch auf eine Antwort wartet (Mensch als Verkaeufer bzw. als Kaeufer der Gegenforderung). */
  fristAbschluesse?: number;
  /** Der Preis, zu dem der Wechsel gebucht wurde (Status `ausgefuehrt`). */
  preis?: number | null;
  /** VERHANDLUNG-GEDULD (21.12.): Runde (1 = erstes Gebot), Geduld des Verkaeufers nach seiner letzten Antwort (0 bis 100), `letztes` = die Gegenforderung ist sein letztes Angebot (nur annehmen oder ablehnen), Barwert des zuletzt beurteilten Gebots (Verschlechterung kostet extra). */
  runde?: number | null;
  geduld?: number | null;
  letztes?: boolean | null;
  verhandlungBarwert?: number | null;
  /** VERHANDLUNG-SPIELRAUM (21.12.): die letzte Forderung des Verkaeufers in Sofortgeld (Barwert), von der aus er in der naechsten Runde nachgibt; fehlt in Runde 1 (dann gilt der Wunschpreis). */
  verhandlungForderung?: number | null;
  /** KI_ANGEBOTE (21.12., V3): so viel zahlt das bietende KI-Team hoechstens (Zahlungsbereitschaft aus dem Gebot); darueber lehnt es eine Gegenforderung ab. Nur bei `anbieterart: "ki"`. */
  kiGrenze?: number | null;
  /** KI-TAUSCH (21.12.): der eigene Spieler, der mit dem Kauf geht (verkauft im Wechsel vor dem Kauf); der Gehaltsrahmen des Kaeufers rechnet mit seinem Gehalt. */
  tauschAbgangPlayerId?: string | null;
  /** NACHLEGEN: Gehaltsfaktor, mit dem ein reicher KI-Klub ihn ueberzeugt (ohne Feld: das normale Angebot). */
  gehaltFaktor?: number;
  /** VERHANDLUNG-INTERESSEN (21.12.): so viele andere Klubs fragen nach dem Spieler und ob der Kaeufer ein Rivale des Verkaeufers ist, beim letzten Urteil (der Verkaeufer verweist darauf). */
  verhandlungMitbieter?: number | null;
  verhandlungRivale?: boolean | null;
  /** VERKAEUFER_WICHTIGKEIT: warum der Verkaeufer so viel verlangt (ein Satz fuer den Menschen); `null`, wenn die Wichtigkeit nichts verteuert hat. */
  verkaeuferWichtigkeitSatz?: string | null;
  /** VERHANDLUNG-SPIELER (S5): das Gespraech mit dem Spieler nach der Klub-Einigung. */
  spieler?: SpielerGespraechRecord | null;
  /** VERHANDLUNG-KLAUSELN (S7): Weiterverkaufsanteil und Einsatz-Bonus im Gebot. */
  klauseln?: AngebotKlauseln | null;
  /** VERMITTLER_ANGEBOT (22.12.): vom Spielervermittler geholt. Gegenforderung nur mit `verkaufsWege` und bei Klubs unserer Ligen. */
  vermittler?: boolean;
  /** KI_KAEUFER (S6): Zahlungsbereitschaft des KI-Kaeufers in Sofortgeld (aus `kiGebote`); damit antwortet er auf Gegenforderungen. Fehlt bei Angeboten von Menschen. */
  kiZahlung?: number | null;
  /** KI_KLUB_WISSEN: hoechster Preis, den der Klub zahlt, nachdem er die Forderung kennt (er hatte zu niedrig geschaetzt). */
  kiLernGrenze?: number | null;
  /** KI_KAEUFER (S6): der Verlauf der Verhandlung eines KI-Angebots, Zeile fuer Zeile (hoechstens 12), fuer Anzeige und Beleg. */
  kiVerlauf?: Array<{ von: "kaeufer" | "verkaeufer"; art: "gebot" | "gegenforderung" | "letztes" | "angenommen" | "abgelehnt" | "gescheitert"; betrag: number | null }> | null;
  /** VERHANDLUNG-KLAUSELN (S8): der Wechsel kam ueber die Ausstiegsklausel des Spielers zustande (das Team musste nicht antworten, Betrag = Klausel). */
  ausstieg?: boolean | null;
  aktualisiertAm?: string | null;
  /** ABSCHLUSS_BESTAETIGUNG (22.12.): diese Teams haben „Akzeptieren“ gedrueckt. */
  bestaetigtVon?: string[] | null;
  /** ABSCHLUSS_BESTAETIGUNG: der Kaeufer hat eine Gegenforderung angenommen, dann bestaetigt auch ein menschlicher Verkaeufer. */
  gegenAngenommen?: boolean | null;
  /** KI_BEOBACHTER: der Kaeufer legt nach einer Absage nach; `vorher` = sein abgelehntes Gebot. */
  nachfass?: { vorher: number } | null;
};

/** KI_BEOBACHTER (27.12.): eine Absage an einen KI-Klub. `id` = der abgelehnte Vorgang. */
export type KiNachfass = {
  id: string;
  seasonId: string;
  /** Abschnitt der Saison beim letzten Entscheid (`saisonAbschnitt`): „spaeter“ ist faellig, wenn er sich geaendert hat. */
  abschnitt: string;
  kaeuferTeamId: string;
  verkaeuferTeamId: string;
  playerId: string;
  grund: string | null;
  /** Das abgelehnte Gebot (C). */
  gebot: number;
  /** Seine Zahlungsbereitschaft damals. */
  zahlung: number;
  /** Seine Obergrenze fuer diesen Spieler, steht mit dem ersten Entscheid fest (nie angezeigt). */
  grenze?: number | null;
  art: "offen" | "mehr_geld" | "tausch" | "spaeter" | "aufgegeben" | "erledigt";
  erledigt?: boolean;
  neuesAngebotId?: string | null;
  /** Wie der umworbene Spieler das Nachlegen sieht (`lib/market/umworben-reaktion.ts`), je Spieler einmal in der Saison. */
  reaktion?: { art: string; punkte: number; satz: string } | null;
  /** Laenge der Transfer-Historie beim Absagen: spaetere Kaeufe des Klubs sind „stattdessen geholt“. */
  historie?: number | null;
};

export type TransferHistoryEntry = {
  /** HERZ (lib/wechsel/herz.ts): Heimkehr zum Herzensklub, einmal je Karriere. */
  heimkehr?: boolean;
  /** WORT_ZAEHLT: wichtigster Grund des Abgangs (lib/morale/abgangs-grund.ts). */
  abgang?: "wort" | "spielzeit" | "stimmung" | "geld" | "sportlich" | "vertragsende" | "angebot";
  id: string;
  playerId: string;
  playerName?: string | null;
  seasonId: string;
  matchdayId?: string | null;
  phase?: string | null;
  source?: string | null;
  seasonLabel: string;
  transferType: "buy" | "sell" | "contract_exit";
  fromTeamId: string | null;
  toTeamId: string | null;
  /** Verkauf ins Ausland: der Klub, der gekauft hat (`toTeamId` bleibt `null`). Nur fuer die Anzeige (`wechsel-wege.ts`). */
  zielKlubId?: string | null;
  fee: number;
  /** Buyout-Kosten (Restgehalt-Ablösung), die vom Bruttoerlös (fee) abgezogen wurden. Nur bei transferType "sell". */
  buyoutCost?: number | null;
  /** Tatsächlicher Cash-Zufluss/-Abfluss (fee − buyoutCost). Bei "buy"/"contract_exit" i.d.R. gleich fee. */
  /** TRANSFER_GELD_SOFORT: so viel der Abloese war schon mit der Bestaetigung geflossen (eigene Zeile im Ratenplan, nicht in diesem Eintrag). */
  vorabBezahlt?: number | null;
  netCashImpact?: number | null;
  salary: number;
  /** HANDGELD (H1): bei diesem Kauf zusaetzlich zur Ablöse aus der Kasse gezahlt (nie Teil der Ablöse). */
  handgeld?: number | null;
  /**
   * ABLOESE-RATEN (21.12., lib/finance/abloese-raten.ts): bei einem Kauf mit Raten der Teil der Ablöse, der bei der Unterschrift bar gezahlt wurde (Anzahlung).
   * `fee` bleibt der volle Preis; der Rest kommt als Raten (`seasonState.abloeseRatenPlaene`). Ohne Raten fehlt das Feld (dann ist `fee` ganz bar).
   */
  /** VERKAUFSWEGE: Gebuehr des Spielervermittlers, schon von `netCashImpact` abgezogen. */
  vermittlerGebuehr?: number | null;
  abloeseSofort?: number | null;
  /** ABGABE_AUFLOESUNG (21.12.): Abgabe ohne Kaeufer = Vertragsaufloesung; `fee` ist 0, `buyoutCost` die gezahlte Abfindung (halbes Restgehalt). */
  aufloesung?: boolean;
  marketValue: number;
  remainingContractLength: number;
  happenedAt: string;
  /** GRUND des Wechsels (21.12., nur KI-Kaderplanung, reine Anzeige/Messung): z. B. `kosten_nutzen`, `cash_verkauf`, `ausgleich`, `umbau`, `upgrade_churn`, `lore` beim Verkauf; beim Kauf `<Kaderplan-Grund> kader/opt`. */
  grund?: string | null;
};

export type Matchday = {
  id: string;
  seasonId: string;
  index: number;
  label: string;
  fixtureIds: string[];
};

export type SeasonDisciplineScheduleSourceStatus =
  | "mapped"
  | "legacy_seed"
  | "season_seed"
  | "discipline_schedule_rule_missing";

export type SeasonDisciplineScheduleSlot = {
  disciplineId: string;
  displayName: string;
  order: number | null;
  playerCount: number | null;
  category: DisciplineCategory;
  /**
   * Additiv, optional — welches der (bei Battle-Mode-Repeat) zwei Saison-Vorkommen dieser
   * Disziplin dieser Slot ist. `undefined` fuer jeden Save vor Battle-Mode-20-Spieltage (W1,
   * 06.09.) und fuer jeden Manager-Mode-Save (Repeat-Faktor 1) — dort gibt es nur EIN Vorkommen,
   * das Feld bleibt faktisch 1/unbenutzt und die Ausgabe bit-identisch. Siehe
   * `getSeasonDisciplineRepeatCount` in lib/season/season-discipline-schedule.ts.
   */
  occurrenceInSeason?: 1 | 2;
  /**
   * Additiv, optional (mini-dm-spielplan-verankerung-Review-Fix, 14.09.; Mini-DM-Sonderfall seit
   * PR 1 der 2-6-Spieler-Rueckkehr, 21.10., ZURUECKGENOMMEN): der `playerCount`-Wert, den diese
   * Disziplin/Seite OHNE eine zusaetzliche, nur-fuer-Kader/Pod-Zwecke gedachte Ueberschreibung
   * gezogen haette — fuer JEDE Disziplin, Mini-DM eingeschlossen, IDENTISCH zu `playerCount`.
   *
   * Zwischen dem 14.09. und dem 21.10. war Mini-DM hier die einzige Ausnahme: `playerCount` war
   * fest `1` (Kadergroesse/FFA-Pod, Chris' inzwischen zurueckgenommene Entscheidung), waehrend
   * dieses Feld weiterhin den eigentlichen, seed-gezogenen `[2..6]`-Wert trug — den das
   * liga-weite PPS-Renn-Scoring (`getRankToPointsValue()`/`resolveDisciplinePlayerCount()`) lesen
   * MUSSTE, weil `references/sheets/rank-to-points.json` keine Zeile fuer `playerCount: 1` hat
   * (Review-Fund PR #930). Seit PR 1 (21.10.) zieht Mini-DM wieder die normale `[2,3,4,5,6]`-
   * Ziehung wie tdm/gewichtheben/hockey/breaking — `playerCount` und `legacyScorePlayerCount`
   * laufen fuer sie wieder synchron.
   *
   * Das Feld bleibt bestehen, statt entfernt zu werden: andere Codepfade
   * (`rank-to-points.ts`/`standings-preview-engine.ts`) lesen es weiterhin bevorzugt, und ein
   * bereits PERSISTIERTER Alt-Spielplan-Slot aus der Fixierungszeit kann noch `playerCount: 1`
   * mit abweichendem `legacyScorePlayerCount` tragen — `getSeasonDisciplineSchedule()`
   * (`normalizeStoredMiniDmPlayerCounts()`) gleicht genau das fuer noch nicht gespielte
   * Spieltage beim Lesen wieder an. `undefined`/fehlend faellt auf `playerCount` zurueck —
   * bit-identisch zum Stand vor diesem Feld fuer jeden aelteren, bereits persistierten
   * Spielplan-Eintrag.
   */
  legacyScorePlayerCount?: number | null;
};

export type SeasonDisciplineScheduleEntry = {
  seasonId: string;
  matchdayId: string;
  matchdayIndex: number;
  matchdayLabel: string;
  discipline1: SeasonDisciplineScheduleSlot | null;
  discipline2: SeasonDisciplineScheduleSlot | null;
  sourceStatus: SeasonDisciplineScheduleSourceStatus;
  sourceNote: string | null;
};

/** Season-end depth stress from lineup coverage; drives opt bump for the next preseason. */
export type TeamRosterStressRecord = {
  teamId: string;
  sourceSeasonId: string;
  matchdaysTotal: number;
  matchdaysWithSlotGaps: number;
  matchdaysWithRosterLimited: number;
  conserveSideUses: number;
  endedBelowBaseOpt: boolean;
  depthStressScore: number;
  optBump: number;
  generatedAt: string;
};

export type FormCardPlanRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  matchdayId: string;
  disciplineSide: "d1" | "d2";
  disciplineId: string | null;
  primaryFormCardId: string | null;
  secondaryFormCardId: string | null;
  /**
   * Vorgeplante Intensitaet dieser Spieltag-Seite (Formplan). Rein planerisch:
   * die Wertung liest weiterhin ausschliesslich `LineupDraftModifiers.intensity`
   * des am Spieltag gespeicherten Entwurfs. Der Plan sagt "hier will ich pushen"
   * und wird beim Oeffnen des Spieltags in den Entwurf uebernommen — er ersetzt
   * ihn nicht. `null`/fehlend = kein Plan (die Einsatzliste startet auf "normal").
   */
  plannedIntensity?: "conserve" | "normal" | "push" | null;
  updatedAt: string;
};

export type Fixture = {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  matchdayId: string;
  status: "scheduled" | "resolved";
  /**
   * Liga, in der diese Paarung ausgetragen wird — siehe lib/season/league-split.ts. Optional und von
   * keinem heutigen Fixture-Generator gesetzt (`buildSeasonFixtures` in
   * preseason-workflow-service.ts kennt den Split noch nicht, PR 1 aus
   * docs/design/liga-split-plan.md); fehlt bei jedem heutigen Spielstand.
   */
  leagueTier?: LeagueTier;
};

export type Season = {
  id: string;
  name: string;
  year: number;
  currentMatchday: number;
  matchdayIds: string[];
  totalMatchdays?: number;
  isCompleted?: boolean;
};

export type MatchdayResultStatus = "preview_applied" | "superseded" | "voided";

export type LegacyResultReadinessStatus =
  | "ready"
  | "underfilled_roster"
  | "missing_lineup"
  | "invalid_lineup"
  | "missing_score_coverage"
  | "unknown";

export type MatchdayResultRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  status: MatchdayResultStatus;
  sourceVersion: string;
  teamsTotal: number;
  teamsReady: number;
  teamsUnderfilled: number;
  teamsMissingLineup: number;
  teamsInvalidLineup: number;
  teamsMissingScoreCoverage: number;
  warningsCount: number;
  createdAt: string;
  updatedAt: string;
};

export type DisciplineResultRecord = {
  id: string;
  matchdayResultId: string;
  teamId: string;
  disciplineId: string;
  disciplineSide: "d1" | "d2";
  rank: number;
  baseScore: number;
  totalScore: number;
  formModifier?: number | null;
  readinessStatus: LegacyResultReadinessStatus;
  warnings: string[];
  createdAt: string;
  /**
   * STANDINGS-BYPASS-FIX (docs/design/standings-bypass-fix-plan-15-09.md, 15.09.): additive,
   * optionale Felder -- durchgereicht aus `DisciplineResultWritePayload`
   * (legacy-matchday-result-mapper.ts), das sie wiederum 1:1 aus der Live-Preview
   * (`DisciplineTeamResolvePreview`) uebernimmt. Aeltere, bereits persistierte Zeilen (vor diesem
   * Fix geschrieben) haben diese Felder nicht -- jeder Leser muss ihr Fehlen als
   * `resolutionSource: "pps"` behandeln, nie werfen (kein Breaking Change am Schema).
   */
  teamPoints?: number | null;
  pointSource?: string;
  /**
   * `"pps_duell"` seit der PPS-Duell-Bruecke (16.10.), `"mini_dm_pod"` seit dem Mini-DM-Pod-Resolve
   * (19.10., docs/design/mini-dm-pod-resolve-19-10.md) -- s. `DisciplineResolutionSource` in
   * legacy-matchday-resolve-types.ts.
   */
  resolutionSource?: "pps" | "arena" | "pps_duell" | "mini_dm_pod";
  arenaMatchSeed?: string | null;
  /**
   * PUNKTEVERHAELTNIS (docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md): additiv und
   * optional wie `momente`, nur an Battle-Duell-Zeilen gesetzt. `marge` = roher Abstand beider
   * Seiten, `verhaeltnis` = ±D (0..10) aus Sicht dieses Teams, `margeM90` = die verwendete
   * Bezugsgroesse (`null` = Rueckfall-D), `duellSeiten` = Rohwerte [dieses Team, Gegner]. Rohwerte
   * UND D werden gespeichert, damit eine Nachjustierung der Formel keine neue Simulation braucht.
   */
  opponentTeamId?: string | null;
  marge?: number | null;
  verhaeltnis?: number | null;
  margeM90?: number | null;
  duellSeiten?: [number, number] | null;
  /**
   * NIVEAU+MARGE 0-10-NORMIERUNG (Teil B, 19.10.): `[eigenes Ergebnis, gegnerisches Ergebnis]`, s.
   * `DisciplineTeamResolvePreview.ergebnisNormiert` (legacy-matchday-resolve-types.ts) fuer die volle
   * Begruendung. Additiv wie `marge`/`verhaeltnis`; aeltere Zeilen ohne dieses Feld werden beim Lesen
   * aus `marge`/`margeM90`/`duellSeiten` live nachberechnet (s. season-matchday-fixtures-overview.ts).
   */
  ergebnisNormiert?: [number, number] | null;
  /**
   * ERGEBNISSKALA (18.11., lib/resolve/ergebnis-skala.ts): `"e1"`, wenn `ergebnisNormiert`,
   * `verhaeltnis` und `miniDmPod.wert` dieser Zeile nach der einheitlichen Skala E1 gerechnet sind
   * (Saison-Stempel `seasonState.wertungsSkalen.ergebnis`). Fehlt = Skala vom 19.10.
   */
  ergebnisSkala?: "e1";
  /**
   * PP-SKALA DER ZEILE (18.11., lib/resolve/wertungs-skalen.ts `ppSkalaVersionFuerZeile()`): `"c2"`, wenn
   * die Spieler-PP dieser Zeile mit C2 gerechnet wurden. Der Ledger rechnet PPS-Duell-Zeilen damit nach
   * derselben Skala nach, mit der sie gebucht wurden -- auch nach einer Umstellung mitten in der Saison.
   */
  ppSkala?: "c2";
  /**
   * MINI-DM-POD-RESOLVE (19.10., docs/design/mini-dm-pod-resolve-19-10.md): additiv und optional,
   * NUR an `resolutionSource: "mini_dm_pod"`-Zeilen gesetzt -- jede andere Disziplin/jeder andere
   * Modus bleibt unberuehrt. Seit 01.11. fuer JEDE Vierer-Pod-Disziplin (Mini-DM, Battlefield, s.
   * `VIERER_POD_DISCIPLINE_IDS`); Feldname aus Persistenz-Gruenden unveraendert. Traegt die echte Vierergruppe (Pod), aus der `teamPoints` (2-1-0-0)
   * stammt, damit die UI (season-matchday-fixtures-overview.ts) die Gruppe als das zeigen kann, was
   * sie ist -- vier Teams, nicht ein 2-Team-Duell. `wert` ist die N-Team-0-10-Normierung dieses
   * Teams (`berechneErgebnisNormiertNTeam()`, mini-dm-pod-resolve.ts) -- dieselbe Garantie wie
   * `ergebnisNormiert` (Platzierungsreihenfolge kann nie kippen), nur fuer vier statt zwei Teams.
   */
  miniDmPod?: {
    podId: string;
    /** 1 = bester Platz im Pod, 4 (Staffel „gross“: 16) = schlechtester -- s. `MiniDmPodOverride.platz`. */
    platz: number;
    /** Die vier Teams der Gruppe; bei der Staffel im Format „gross“ (18.12., `staffelFormat`) alle 16 Teams der Liga. */
    teamIds: readonly string[];
    wert: number;
    /**
     * STAFFEL „GROSS“ (18.12., B12-Fundstelle 1): der Eintrag der Bilanzspalte 3P-2P-U-N dieser Zeile nach Vierteln (`bilanzNachVierteln`, Platz 1-4 = 3P,
     * 5-8 = 2P, 9-12 = U, 13-16 = N). Die Bilanz liest ihn statt aus den Punkten (4,5 / 4 / ... / 0,5) zu raten. Nur an Pods mit 16 Teams, sonst fehlend.
     */
    bilanz?: "3P" | "2P" | "U" | "N";
    /**
     * PR 4 (Opus-Plan 21.10., Mini-DM-6-Rollen-Umbau): additiv und optional -- `undefined`/fehlend
     * fuer JEDE heute existierende Zeile (der PPS-Pod-Pfad setzt diese drei Felder nicht, s.
     * `MiniDmPodOverride` in mini-dm-pod-resolve.ts). `quelle === "ffa"` ist das Signal, an dem
     * `derivePlayerPointsForDuellGroup()` (season-points-ledger.ts) zwischen dem (bisherigen)
     * PPS-Pod-Pfad und dem (ab PR 5 echten) FFA-Pod-Pfad unterscheidet -- fehlt `quelle`, gilt
     * weiter der PPS-Pfad (Rueckwaertskompatibilitaet, jeder bestehende Battle-Save bleibt
     * unberuehrt). `rundenPunkteSumme`/`teilnahme` sind rein informativ (UI/Report).
     */
    quelle?: "pps" | "ffa" | "bahn";
    rundenPunkteSumme?: number;
    teilnahme?: readonly boolean[];
    /** BAHN-POD (02.11., `quelle: "bahn"`): Teamwert des Vier-Team-Rennens (Burgpunkte bzw. Zielzeit). */
    teamWert?: number | null;
  } | null;
  /**
   * "SPIEL DES TAGES" (Task #31 Paket 1, docs/design/fable-ideen-feldspiel-30-09.md Abschnitt 2.1,
   * Klasse A): wie `arenaMatchSeed` additiv und optional -- aeltere Zeilen (vor dieser Aenderung
   * geschrieben) haben dieses Feld nicht, jeder Leser behandelt sein Fehlen als "keine Momente",
   * nie als Fehler (kein Breaking Change am Schema). S. `ArenaMomentEintrag`,
   * lib/battle/arena-headless-runner.ts.
   */
  momente?: ArenaMomentEintrag[] | null;
  /** ANZEIGE-ZAHL (21.11., Spieltagswertung): Zeitsumme bzw. besiegte Gegner, s. `ErgebnisAnzeigeZahl`. */
  ergebnisAnzeige?: ErgebnisAnzeigeZahl | null;
  /** WARUM-ZERLEGUNG (22.12., lib/resolve/ergebnis-teile.ts): woher der Wert kommt; fehlt bei aelteren Zeilen. */
  teile?: import("@/lib/resolve/ergebnis-teile").ErgebnisTeile;
  /** WERTUNGSMODUS (28.11., lib/resolve/wertungs-modus.ts): nach welchem Modus diese Duell-Zeile gebucht ist. Fehlt = heutige Zuordnung. */
  wertungsModus?: "team" | "solo" | null;
  /** GEWICHTHEBEN (06.12.): "schicht" = Sandsack-Schicht (Silo-kg); fehlt = Hantel (Sinclair). Bestimmt die Einheit der Team-Summe. */
  gewichthebenFormat?: "schicht" | "seil" | null;
  /**
   * SICHTBARE ARENA-AUSFÄLLE (Plan docs/design/battle-arena-auto-run-anbindung-plan-16-10.md
   * Abschnitt 3.2 Punkt 3, PR 1): additiv und optional wie `momente` -- aeltere Zeilen (vor dieser
   * Aenderung geschrieben) haben dieses Feld nicht, jeder Leser behandelt sein Fehlen als "kein
   * Ausfall bekannt", nie als Fehler (kein Breaking Change am Schema). Durchgereicht aus
   * `DisciplineTeamResolvePreview.arenaAusfall` (legacy-matchday-resolve-types.ts), das dieses
   * Feld schon 1:1 traegt.
   */
  arenaAusfall?: ArenaAusfall | null;
};

/**
 * ZERLEGUNG DES WETTKAMPFWERTS EINES EINSATZES (Reiter „Leistung“, Hover „So kamen die PP zustande“), beim Auflösen einmal gerechnet und
 * beim Buchen mitgeschrieben (`lib/resolve/einsatz-wert-teile.ts`). Kurze Schlüssel, Nullwerte fehlen ganz (Spielstand-Größe). Der Rest
 * (Moral, Mutator, Erschöpfung, Ausrüstung, Rundung) wird nicht gespeichert: er ist `w − Eignung − f − k − c − v − r`.
 */
export type EinsatzWertTeile = {
  /** Eignung (Basis); fehlt, wenn sie gleich `baseValue` der Zeile ist. */
  e?: number;
  /** Wert im Wettkampf (Arena-Disziplin: Eingang in die Simulation samt Rolle; sonst `finalPlayerScore`). */
  w: number;
  /** Anteil Form in Punkten. */
  f?: number;
  /** Form (0..100) vor dem Spieltag. */
  fv?: number;
  /** Anteil Formkarte in Punkten. */
  k?: number;
  /** Summe der Kartenwerte der gespielten Formkarten. */
  kw?: number;
  /** Farbe der (größten) gespielten Formkarte. */
  kf?: string;
  /** 1 = Farbbonus (Klassenfarbe gleich Kartenfarbe). */
  kb?: 1;
  /** Anteil Kapitän in Punkten. */
  c?: number;
  /** Abzug wegen Verletzung in dieser Disziplin (≤ 0). */
  v?: number;
  /** Rollenpassung des Platzes. */
  r?: number;
};

export type PlayerDisciplinePerformanceRecord = {
  id: string;
  matchdayResultId: string;
  teamId: string;
  playerId: string;
  activePlayerId: string | null;
  disciplineId: string;
  disciplineSide: "d1" | "d2";
  slotIndex: number;
  baseValue: number;
  finalPlayerScore: number;
  /** Systematischer Form-Anteil in `finalPlayerScore` (s. `formSystematisch` der Score-Engine); fehlt bei aelteren Zeilen. */
  formSystematisch?: number | null;
  mutatorScoreBonus?: number | null;
  mutatorPpsBonus?: number | null;
  /**
   * MUTATOR ORGANISCH (29.09., lib/battle/battle-mutator-organisch.ts): Trefferzahl 0/1/2 gegen den
   * Spieltagswurf. Noetig, seit im Battle-Arena-Pfad kein flacher Bonus mehr gebucht wird
   * (`mutatorScoreBonus`/`mutatorPpsBonus` sind dort 0) — ohne dieses Feld liesse sich ein Treffer
   * dort nicht mehr erkennen. Optional: aeltere Zeilen tragen es nicht, Leser fallen dann auf
   * `mutatorScoreBonus / 6` zurueck (s. spielplan-mutator-summary.ts).
   */
  mutatorHits?: number | null;
  /**
   * SUPPORT (Teamhilfe, 13.12., lib/resolve/arena-support.ts): Hilfen dieses Auftritts (Climbing: am Seil hochgezogen/angeschoben,
   * selbst Hilfe bekommen, geopferte Zeit; TDM Respawn, 16.12.: geheilt und abgefangen mit Mengen). Reine Statistik fuer Spielerakte und Rekordbuch, nie Teil von Wertung oder PP. Fehlt
   * bei allen Zeilen ohne Hilfe und bei aelteren Zeilen.
   */
  support?: { gegeben: number; bekommen: number; gezogen: number; geschoben: number; opferSek: number; geheilt?: number; heilZahl?: number; abgefangen?: number; abfangZahl?: number };
  scoreContribution: number;
  rankInTeam: number;
  rankInDiscipline: number;
  isTop10: boolean;
  isMvpCandidate: boolean;
  storyWeight: number | null;
  /**
   * ERWARTETE PP dieses Einsatzes, beim Auflösen mit derselben Funktion gerechnet wie die Erwartung von Arena-HUD und Spielende
   * (`erwartungImSpieltag`). Reine Anzeige; fehlt bei Zeilen ohne diese Rechnung (vor dem 22.12. gebucht, kein Motor-Spieltag).
   */
  erwartetePp?: number;
  /** Einsatz-PP (29.12., lib/resolve/einsatz-pp.ts): Anteil von `scoreContribution` für harten Einsatz; fehlt ohne Zuschlag. */
  einsatzPp?: number;
  /** Zerlegung des Wettkampfwerts, s. `EinsatzWertTeile`. Fehlt bei älteren Zeilen. */
  wertTeile?: EinsatzWertTeile;
  createdAt: string;
};

export type DisciplineHighlightRecord = {
  id: string;
  matchdayResultId: string;
  disciplineId: string | null;
  highlightType: "best_player_discipline" | "strongest_team_score" | "closest_score_gap" | "missing_lineup_warning" | "injury_event";
  teamId: string | null;
  playerId: string | null;
  relatedTeamId: string | null;
  importanceScore: number;
  shortSummary: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
};

/**
 * Vorberechneter Spieltag: das Resolve-Ergebnis, einmal gerechnet und abgelegt.
 *
 * `payload` ist die Resolve-Vorschau (`LegacyMatchdayResolvePreviewPayload`) — hier
 * bewusst als `unknown` typisiert, damit die Datentypen nicht gegen die Resolve-Schicht
 * ziehen; `lib/foundation/matchday-resolve-snapshot.ts` liest ihn typisiert.
 *
 * `signature` bindet den Snapshot an die Eingaben, aus denen er entstand (Aufstellungen,
 * Kapitaene, Verfuegbarkeit). Aendert sich davon etwas, ist er ungueltig und wird neu
 * gerechnet — ein Snapshot darf niemals ein Ergebnis zu einer Aufstellung liefern, die
 * so gar nicht mehr antritt.
 */
/**
 * ARENA-VORLAUF (PR 3, K1 — `docs/design/battle-arena-auto-run-anbindung-plan-16-10.md`
 * Abschnitt 2.2): Status des Hintergrundlaufs, der die Arena-Duelle eines Battle-Spieltags
 * VOR der Buehne rechnet und in den `MatchdayResolveSnapshotRecord` schreibt. JE SPIELTAG
 * statt des alten saveweiten Einzelfelds `seasonState.arenaMatchdayResolveStatus` (Befund F5:
 * das alte Feld kennt weder Spieltag noch Zeitstempel und blieb nach einem Container-Neustart
 * fuer immer "in_progress"). `"ready"` UND `"failed"` sind beide TERMINAL — "failed" heisst nur
 * "mindestens eine Disziplin ist ohne Arena-Ergebnis auf die PPS-Duell-Bruecke gefallen", nicht
 * "nichts wurde gebucht": der Auto-Run bucht in beiden Faellen den Snapshot, nur sein Inhalt
 * unterscheidet sich (reines Arena-Ergebnis vs. eine mit `arenaAusfall` markierte Bruecke).
 */
export type ArenaVorlaufStatus = "in_progress" | "ready" | "failed";

export type ArenaVorlaufDisziplinEintrag = {
  status: "arena" | "ausgefallen";
  /**
   * BAHN-POD (02.11.): `"bahn_pod"`, wenn diese Disziplin an diesem Spieltag als Vier-Team-Rennen
   * vorgerechnet wurde (Takeshi's Castle/Staffel an Pod-Tagen, `lib/resolve/bahn-pod-matchday.ts`) --
   * dann ist `eingabeHash` der Pod-Fingerabdruck (`berechneBahnPodEingabeHash`), nicht der des
   * Zweier-Duells. Fehlt es, gilt wie bisher das Duell bzw. (Mini-DM) der FFA-Fingerabdruck.
   */
  format?: "bahn_pod";
  ausfall?: ArenaAusfall | null;
  dauerMs?: number | null;
  /**
   * OPUS-AUFLAGE B2 (Plan Abschnitt 9, Punkt 2): Fingerabdruck ueber Saat, Kader, Aufstellung,
   * Mutator-Wurf und Motor-Datei-Hash fuer GENAU diese Disziplin dieses Spieltags — berechnet von
   * `berechneArenaEingabeHash()` (`lib/battle/arena-eingabe-hash.ts`). Nicht nur diagnostisch:
   * `resolveMatchdayPreviewToBook()` (`lib/foundation/matchday-resolve-snapshot.ts`) berechnet ihn
   * beim Buchen ERNEUT und verwirft den Snapshot fuers Buchen, wenn er nicht mehr passt — sichtbar
   * (Warnung, neuer Vorlauf) statt eine stille Divergenz zwischen Vorlauf- und Buchungszustand zu
   * buchen.
   */
  eingabeHash?: string | null;
  /**
   * OPUS-REVIEW (Nachtrag 18.10., Design-Fix "Wiederholung gehoert in den Vorlauf selbst"): wie
   * viele INTERNE Versuche diese Disziplin innerhalb EINES `fuehreVorlaufAus()`-Laufs brauchte
   * (1 oder 2, s. `MAX_AUTOMATISCHE_VERSUCHE` in arena-vorlauf-service.ts) — NICHT dasselbe wie
   * `ArenaVorlaufRecord.versuch` (das zaehlt EXTERNE Neustarts derselben Signatur: erzwungen durch
   * den geplanten "Arena erneut versuchen"-Knopf oder eine neue Signatur, nie automatisch). Vor
   * diesem Fix persistierte ein erster Fehlschlag sofort als `"failed"`, und erst ein SPAeTERER,
   * externer Aufrufer (Buchung, Buehnen-Poll, Lineup-Speichern) stiess den automatischen zweiten
   * Versuch an -- das liess den Zustand fuer den Spieler flackern ("ausgefallen" -> kurz danach
   * wieder "laeuft") und machte "failed" zweideutig (endgueltig ODER "gleich kommt noch ein
   * Versuch"). Jetzt passiert die Wiederholung SOFORT, noch VOR dem Schreiben -- persistiert wird
   * nur noch das ENDGUELTIGE Ergebnis, "failed" ist ab dann immer terminal.
   */
  versucheIntern?: number;
  /**
   * TEILWARNUNGEN BEI GESAMTERFOLG (OPUS-REVIEW, PR 5 des 6-PR-Opus-Plans 21.10., Mini-DM-FFA-
   * Vorlauf-Verdrahtung, Pflicht-Fix 4): additiv, optional -- bisher ausschliesslich fuer Mini-DM
   * gesetzt (`lib/battle/arena-vorlauf-service.ts`s Mini-DM-Zweig). `status: "arena"` heisst nur
   * "MINDESTENS EIN Pod/Team hat ein gueltiges Ergebnis geliefert" -- ohne dieses Feld gingen
   * einzelne, strukturell unvollstaendige Pods (fehlende Runde, fremde Rollen-ID, vom Motor
   * ignoriertes k) bei einem Teilerfolg STILL unter (sie fallen defensiv auf den PPS-Pod-Pfad
   * zurueck, aber ohne sichtbare Spur). Jede Zeile hier beschreibt EINEN verworfenen Pod dieser
   * Disziplin dieses Spieltags, `null`/fehlend/leer heisst "keine Teilwarnung". `undefined` fuer
   * jeden Save/jede andere Disziplin von vor diesem Feld — `JSON.stringify` laesst es ohnehin weg.
   */
  teilwarnungen?: string[] | null;
};

export type ArenaVorlaufRecord = {
  saveId: string;
  seasonId: string;
  matchdayId: string;
  /** `buildMatchdayResolveSignature()` beim Start — passt sie beim Schreiben nicht mehr, wird verworfen. */
  signature: string;
  status: ArenaVorlaufStatus;
  startedAt: string;
  finishedAt?: string | null;
  /**
   * Wievielter EXTERNER Neustart fuer diese Signatur -- NICHT die automatische Wiederholung bei
   * `absturz`/`timeout`/`chromium_start` (die passiert seit dem Design-Fix vom 18.10. INTERN
   * innerhalb EINES Laufs, s. `ArenaVorlaufDisziplinEintrag.versucheIntern`, und persistiert nie
   * ein Zwischenergebnis). Steigt nur bei einem `erzwingeNeuenVersuch` (der geplante "Arena
   * erneut versuchen"-Knopf, oder eine arenaEingabeHash-Divergenz beim Buchen) oder bei einer
   * neuen Signatur -- im automatischen Normalfall bleibt dieses Feld bei 1.
   */
  versuch: number;
  /** je arena-aufgeloester Disziplin dieses Spieltags (D1 und/oder D2, s. WEG B). */
  disziplinen: Record<string, ArenaVorlaufDisziplinEintrag>;
};

export type MatchdayResolveSnapshotRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  signature: string;
  /**
   * Signatur NUR ueber die Aufstellungen, je Disziplin-Seite getrennt, plus die
   * Verfuegbarkeit der auf DIESER Seite eingesetzten Spieler.
   *
   * Warum getrennt: Der D1-Commit schreibt die Fatigue der in D1 gelaufenen Spieler und
   * veraendert damit die volle `signature` — der Snapshot waere ausgerechnet fuer den
   * D2-Commit ungueltig. Fuer D2 zaehlt aber nur, ob sich an D2 etwas geaendert hat. Mit
   * der seitenweisen Signatur laesst sich genau das pruefen, statt die Pruefung fuer den
   * ganzen Spieltag auszuschalten (dabei ueberlebte auch ein laengst verfallener
   * Snapshot und wurde als "Ergebnis" gezeigt).
   *
   * Alt-Snapshots ohne dieses Feld gelten als nicht mehr pruefbar und werden verworfen —
   * lieber die gebuchte Wahrheit als eine huebschere Vorschau.
   */
  sideSignatures?: Record<"d1" | "d2", string>;
  previewStatus: string;
  readinessByTeamId: Record<
    string,
    {
      readinessStatus: string;
      reasonCodes: string[];
      shortReason: string;
    }
  >;
  payload: unknown;
  /**
   * GESETZT, SOBALD GENAU DIESE RECHNUNG GEBUCHT WURDE — mit der Ergebnis-ID, in die sie floss.
   *
   * GEMELDET VON CHRIS an der Arena: „Screenshot 1 zeigt die Ergebnisse. Screenshot 2 zeigt andere
   * ergebnisse ungefähr ne Minute später nachdem gebucht wurde. […] ich will keinen switch mehr
   * sehen dass die punkte sich ändern."
   *
   * URSACHE: Ist ein Spieltag DURCH, gab `readMatchdayResolveSnapshot` bewusst `null` zurück (ein
   * veralteter Snapshot darf die gebuchte Wahrheit nicht überstimmen). Die Arena fiel damit auf den
   * LIVE-Pfad zurück und rechnete den Spieltag neu — gegen den Zustand NACH der Buchung. Und genau
   * die schreibt die Nach-Spieltags-Fatigue: dieselbe Disziplin kommt danach anders heraus. Am
   * Screenshot: Malagor 98,8 → 92,1, Silver Soldiers 14,9 → 14,2, Cold Steel 14,4 → 14,9 — samt
   * getauschter Plätze.
   *
   * Der Stempel löst das ohne Vergleichsheuristik: eine Vorberechnung, die nachweislich GEBUCHT
   * wurde, ist keine Vorschau mehr, sondern der Beleg des Ergebnisses. Sie darf danach angezeigt
   * werden — und nur sie. Ein Snapshot ohne Stempel bleibt nach der Buchung ungültig, wie bisher.
   */
  bookedAt?: string | null;
  /** Das Ergebnis, in das diese Rechnung gebucht wurde. Zusammen mit `bookedAt` der Beleg. */
  bookedMatchdayResultId?: string | null;
  createdAt: string;
  /**
   * ARENA-VORLAUF (PR 3, K1): `null`/fehlend, solange kein Vorlauf fuer diesen Spieltag lief oder
   * er noch gar nicht anwendbar ist (Manager Mode, keine arena-aufgeloeste Disziplin an D1/D2).
   * Additiv wie `bookedAt` — ein Snapshot ohne dieses Feld verhaelt sich wie vor PR 3.
   */
  arenaVorlauf?: ArenaVorlaufRecord | null;
  /**
   * REPLAY-ABLAGE (06.12., docs/design/replay-gebucht-06-12.md): je motor-gebuchter Disziplin die Team-Eingaben
   * (Kader, Aufstellung, Strategie) des gebuchten Laufs, geschrieben vom Apply (`baueArenaReplayAblage`). Ein Replay
   * der gebuchten Seite speist den Motor damit statt mit dem heutigen Spielstand. Fehlt bei alten Buchungen.
   */
  arenaReplay?: Record<string, ArenaReplayDisziplin> | null;
};

export type ResultAuditLogRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  matchdayResultId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

export type SeasonSnapshotTeamRecord = {
  teamId: string;
  teamCode: string;
  teamName: string;
  rank: number | null;
  points: number | null;
  disciplinePoints: number | null;
  disciplinePointsByArea: {
    pow: number | null;
    spe: number | null;
    men: number | null;
    soc: number | null;
  };
  cashEnd: number | null;
  /**
   * DER KONTOSTAND, MIT DEM DAS TEAM IN DIE NAECHSTE SAISON GEHT — eingefroren am Saisonstart,
   * NACH Kaeufen, Kaderfuellung und Krediten.
   *
   * CHRIS' REGEL: „die snapshots für Cash und Marktwert sollen ja auch erst am anfang der Saison
   * nach den Käufen stattfinden für die ewige Tabelle / Finanzen."
   *
   * Warum ein EIGENES Feld statt `cashEnd` zu ueberschreiben: `cashEnd` ist der wahre
   * Saison-Endstand (nach Sponsoren, vor dem Transferfenster) und die Bezugsgroesse des
   * Abgleichs in `getSnapshotCashByTeam`. Wird er mit dem Stand nach den Kaeufen ueberschrieben,
   * rechnet der Abgleich die Preseason-Ausgaben doppelt und meldet ein falsches
   * `cash_reconciliation_delta_hard` — genau der Grund, aus dem
   * `buildTeamEntryEconomyFromGameState` das Feld bisher gar nicht anfasste. Die Ansichten lesen
   * jetzt `cashEntry` zuerst und fallen auf `cashEnd` zurueck, wo es fehlt (Altsaves).
   */
  cashEntry?: number | null;
  /**
   * DER KONTOSTAND AN DER SAISONGRENZE — das Geld, das ein Team wirklich in die neue Saison
   * mitgenommen hat. Eingefroren im `next_season_setup`, unmittelbar NACH der Vertragsalterung
   * (`computeSeasonEndContractTick`) und BEVOR die neue Saison-ID gesetzt ist.
   *
   * WOZU EIN DRITTER CASH-WERT. Zwischen `cashEnd` (Ende der Saisonabrechnung, vor dem
   * Transfermarkt — Chris' Regel) und `cashEntry` (nach den Kaeufen der Folgesaison) liegen
   * Buchungen, die auf die ALTE Saison gebucht werden, aber erst beim Saisonwechsel stattfinden:
   * die auslaufenden Vertraege. Ihr Ablösewert (`contract_exit`, `transferHistory` mit der ALTEN
   * `seasonId`) landet auf `team.cash`, nachdem der Schnappschuss laengst steht.
   *
   * Gemessen am Live-Abbild `new-game-1785823388048-1hf25q`: 54 `ai_contract_expiry`-Abgaenge,
   * zusammen +1085,24 C, gebucht 0,7 s NACH `createSeasonSnapshot`. Genau dieser Betrag war die
   * Luecke, die `buildTransferFinanceAudit` als `cash_reconciliation_delta_hard` der FOLGE-Saison
   * meldete (bis 112,9 C bei 19 von 32 Teams) — das Audit verankerte Saison N+1 auf `cashEnd`,
   * und das ist nicht das Geld, mit dem das Team gestartet ist.
   *
   * `cashEnd` bleibt deshalb, was Chris will (Stand vor Marktoeffnung, das zeigt die Historie),
   * und dieses Feld ist die Buchungsgrenze fuer den Abgleich. Write-once: einmal gesetzt, nie
   * wieder angefasst.
   */
  cashCarryOver?: number | null;
  /** Roster size captured at season_end (post-sell). Preserved when entry roster is patched after next preseason buys. */
  rosterEndPostSell?: number | null;
  rosterEnd: number;
  rosterCountEnd?: number | null;
  salaryEnd: number | null;
  salaryTotalEnd?: number | null;
  marketValueEnd: number | null;
  marketValueTotalEnd?: number | null;
  /**
   * DER MARKTWERT, MIT DEM DAS TEAM DIE SAISON WIRKLICH BEENDET HAT — eingefroren NACH dem
   * Trainings-Apply und der Marktwert-Neuberechnung (`player_development`), aber VOR dem
   * Transferfenster.
   *
   * Nötig, weil der Snapshot selbst frueher entsteht: die Reihenfolge am Saisonende ist
   * `… → snapshot → transition → player_development → transfer_sell_phase`. `marketValueEnd` traegt
   * deshalb den Stand VOR der Entwicklung, und `patchCompletedSeasonSnapshotAfterPreseasonBuy`
   * ueberschreibt ihn spaeter zusaetzlich mit dem Eintrittsstand der NAECHSTEN Saison. Beide Werte
   * beantworten eine andere Frage als „wie stark war das Team am Saisonende" — und genau die
   * braucht man, um Saisons ueber Jahre miteinander zu vergleichen.
   *
   * Dieses Feld wird nach dem Einfrieren NICHT mehr angefasst. Fehlt es (Altsaves, oder eine Saison,
   * in der die Entwicklung nicht lief), fallen die Ansichten auf `marketValueTotalEnd` zurueck.
   */
  marketValueSeasonEnd?: number | null;
  /**
   * Die uebrigen Momentwerte zum selben Zeitpunkt wie `marketValueSeasonEnd`:
   * Ende `player_development`, also NACH dem Trainings-Apply und VOR dem ersten
   * Verkauf des Transferfensters.
   *
   * Warum eigene Felder statt `cashEnd`/`salaryEnd`/`rosterEnd`: Die alten Felder
   * bezeichnen andere Zeitpunkte und werden von spaeteren Patches ueberschrieben —
   * `salaryEnd`/`rosterEnd` tragen nach `patchCompletedSeasonSnapshotAfterPreseasonBuy`
   * den Eintrittsstand der FOLGE-Saison, `cashEnd` den Stand nach den Verkaeufen.
   * Die Historie zeigte dadurch drei Spalten mit drei verschiedenen Zeitpunkten,
   * zwei davon aus der falschen Saison (gemeldet von Chris).
   *
   * Alle drei werden wie `marketValueSeasonEnd` write-once gesetzt und danach nie
   * wieder angefasst. `cashEnd` bleibt unveraendert bestehen — es ist die
   * Bezugsgroesse des Cash-Abgleichs (`cash_reconciliation_delta_hard`).
   */
  cashSeasonEnd?: number | null;
  salarySeasonEnd?: number | null;
  rosterSeasonEnd?: number | null;
  /** Zeitpunkt des Einfrierens — belegt, dass der Block wirklich vor der Verkaufsphase entstand. */
  seasonEndFrozenAt?: string | null;
  /**
   * Woher der Snapshot stammt. `"post_sell_fallback"` markiert einen Datensatz, der
   * NICHT beim Saisonabschluss entstand, sondern nachtraeglich beim
   * `next_season_setup` — dann liegen die Verkaeufe bereits dahinter und die
   * eingefrorenen Felder bleiben leer, statt eine falsche Zahl zu behaupten.
   */
  economySnapshotSource?: "season_completion" | "post_sell_fallback";
  transferCount: number;
  transferBuyCount: number;
  transferSellCount: number;
  transferBuyTotal?: number | null;
  transferSellTotal?: number | null;
  /**
   * Transferbilanz der Saison nach „Fenster vor Saison N gehoert zu Saison N" (Chris 18.11.,
   * `lib/season/transferbilanz-buchung.ts`). `null` in Saison 1: der Draft ist Kaderaufbau, keine Transferbilanz.
   */
  transferNet: number | null;
  /** Nur Saison 1: Kaderaufbau aus dem Startbudget (Erloese − Ausgaben, negativ = ausgegeben). Optional: Altstaende. */
  kaderaufbauNet?: number | null;
  kaderaufbauBuyTotal?: number | null;
  kaderaufbauSellTotal?: number | null;
  kaderaufbauBuyCount?: number | null;
  cashFc?: number | null;
  startplatz?: number | null;
  rankDiff?: number | null;
  sponsorBasis?: number | null;
  sponsorRank?: number | null;
  sponsorSeason?: number | null;
  sponsorTotal?: number | null;
  guv?: number | null;
  cashTotal?: number | null;
  isGold?: boolean;
  isSilver?: boolean;
  isBronze?: boolean;
  isTop5?: boolean;
  isTop10?: boolean;
  avgRankContribution?: number | null;
  /**
   * TASK #158/#161, liga-split-plan.md 10.8: Liga-Zugehoerigkeit DIESES Teams IN DIESER Saison
   * (eingefroren beim Snapshot, bevor `league_movement` sie fuer die naechste Saison aendert).
   * `undefined`/fehlend fuer jeden Manager-Mode-/Legacy-Save ohne aktiven Liga-Split.
   */
  leagueTier?: LeagueTier | null;
  /**
   * TASK #158/#161, Chris' Entscheidung vom 18.10. (liga-split-plan.md 10.8): Liga-2-Rang-1 zaehlt
   * als EIGENER, von `isGold` getrennter Titel ("Zweitliga-Meister") — nicht derselbe
   * "Meistertitel" wie der Liga-1-/Gesamt-Sieger. `isGold` bedeutet seitdem bei aktivem Split
   * ausschliesslich "Liga-1-Meister" (s. `season-snapshot-service.ts`).
   */
  isLiga2Champion?: boolean;
};

export type SeasonSnapshotPlayerDisciplineBreakdownRecord = {
  disciplineId: string;
  disciplineName: string;
  appearances: number;
  totalContribution: number | null;
  averageContribution: number | null;
  averageFinalScore: number | null;
  /**
   * DISZIPLIN-LAUFBAHN (Q2, docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt 3.2,
   * docs/design/disziplin-laufbahn-q2-15-10.md): wie `DisciplineResultRecord.momente?` und
   * `SeasonState.staffelWechselPaare?` additiv und optional -- jeder Schnappschuss von vor dieser
   * Aenderung hat dieses Feld nicht, jeder Leser behandelt sein Fehlen als "noch keine Laufbahn-
   * Zaehler erfasst", nie als Fehler (kein Breaking Change am Schema, keine Migration noetig).
   *
   * Je Saison-Zaehler (Saison-SUMME, nie ein Einzelereignis), gefuellt aus
   * `lib/season/player-discipline-laufbahn.ts` (`finalizeLaufbahnCounters`), beim Saisonabschluss
   * aus den da noch vorhandenen `playerDisciplinePerformances` des Spieltags gefaltet -- NIE
   * waehrend der laufenden Saison inkrementiert (das waere genau der O7-Fehler aus dem
   * Achtzehnten Nachtrag: ein neu gebuchter AELTERER Spieltag koennte einen Zaehler eines
   * NEUEREN zuruecksetzen). Bekannte Schluessel (jeder optional, fehlt ein Schluessel, gab es dazu
   * keine Daten -- nie als "0" zu lesen):
   *   - `starts`: Einsaetze (== `appearances` oben, hier nur der Vollstaendigkeit halber gespiegelt)
   *   - `siege`: Spieltage mit `rankInDiscipline === 1` (ligaweiter Bestwert dieser Disziplin)
   *   - `podien`: Spieltage mit `rankInDiscipline <= 3`
   *   - `silber`, `bronze`, `top10`, `top25`, `top50` (22.12.): Spieltage auf Platz 2, Platz 3 bzw. Platz 1 bis 10/25/50
   *     (verschachtelt: Top 25 enthält Top 10). Immer mitgeschrieben, auch als 0; fehlt `top50`, ist die Saison von vorher.
   *   - `rangSumme`: Summe von `rankInDiscipline` ueber alle Spieltage (fuer den Mittelwert beim Lesen)
   *   - `bestRang`: kleinster `rankInDiscipline` der Saison
   *   - `bestWertung`: groesster `finalPlayerScore` der Saison
   *   - `spielerDesSpieltags`: Spieltage mit `isMvpCandidate === true` -- deckt sich heute mit
   *     `siege` (derselbe Rang-1-Wurf bestimmt beide), bleibt aber ein eigener Schluessel, falls ein
   *     Chassis `isMvpCandidate` einmal unabhaengig vom Rang vergibt.
   *   - `hilfen`, `hilfenBekommen`, `hochgezogen`, `angeschoben`, `opferSek` (SUPPORT, 13.12.): Hilfen im Spiel (Climbing: am Seil
   *     hochgezogen/angeschoben), selbst Hilfe bekommen und geopferte Zeit in Sekunden; nur gesetzt, wenn es dazu Daten gibt.
   *     TDM (16.12.): dazu `heilungen`, `geheilt` (Leben), `abgefangen` (Treffer) und `abgefangenSchaden`.
   *   - `verletzungen`: Verletzungen dieser Saison, deren Spieltags-Einsatzliste (`lineupDrafts`,
   *     ueber `resolveInjuryMatchdayDisciplines`) diese Disziplin traegt. Steht ein Spieler am
   *     Verletzungs-Spieltag in BEIDEN Disziplinen, zaehlt die Verletzung bei beiden -- der Wurf
   *     selbst haengt am Spieltag, nicht an einer Disziplin (`InjuryEventRecord` hat kein
   *     `disciplineId`), es wird nichts geraten, nur nicht an EINE von zwei moeglichen verschenkt.
   * NICHT enthalten: die disziplineigenen Zaehler aus 3.2.3 (Ausschaltungen, Schaden, Assists,
   * Rebounds, Duelle gewonnen, ...) -- nachgemessen (s. Design-Doc) traegt heute keiner von ihnen
   * ueber einen Boxscore bis in den Spielstand, nur ein skalarer `finalPlayerScore` plus der
   * ligaweite `rankInDiscipline`. Erfunden wird hier nichts; was nicht aus einem bereits
   * gespeicherten Feld kommt, faellt weg.
   */
  laufbahn?: Record<string, number>;
};

export type SeasonSnapshotPlayerTeamBreakdownRecord = {
  teamId: string | null;
  teamCode: string | null;
  teamName: string | null;
  appearances: number;
  totalPoints: number | null;
  /** Nur bei Wechsel in eine andere Liga mitten in der Saison (22.12.): Disziplinen bei diesem Team, damit Liga 1 und 2 trennbar bleiben. */
  disciplineBreakdown?: Array<Pick<SeasonSnapshotPlayerDisciplineBreakdownRecord, "disciplineId" | "appearances" | "totalContribution" | "laufbahn">>;
};

export type SeasonSnapshotPlayerPerformanceRecord = {
  playerId: string;
  playerName: string;
  teamId: string | null;
  teamCode: string | null;
  teamName: string | null;
  seasonId?: string;
  appearances: number;
  totalContribution: number | null;
  totalPoints?: number | null;
  averageContribution: number | null;
  averageFinalScore: number | null;
  powPoints?: number | null;
  spePoints?: number | null;
  menPoints?: number | null;
  socPoints?: number | null;
  ovr?: number | null;
  /** OVR auf der Skala unserer Liga am Saisonende (20.12., `lib/season/ovr-liga-festschreiben.ts`); fehlt in älteren Saisons. */
  ovrLiga?: number | null;
  ovrRank?: number | null;
  pps?: number | null;
  ppsRank?: number | null;
  mvs?: number | null;
  mvsRank?: number | null;
  marketValue?: number | null;
  /** Nur in der Browser-Kurzfassung: der Marktwert aus `karriereArchiv.marktwerte` (`marketValue` ist der Leistungswert). */
  marktwertGezeigt?: number;
  purchasePrice?: number | null;
  projectedSellValue?: number | null;
  projectedSellFactor?: number | null;
  saleFactorBracket?: number | null;
  saleFactorRankInBracket?: number | null;
  saleFactorBracketSize?: number | null;
  salary?: number | null;
  contractLength?: number | null;
  promisedRole?: RosterPromisedRole | null;
  top10Count: number;
  mvpCount: number;
  bestDisciplineId: string | null;
  bestDisciplineLabel?: string | null;
  bestDisciplineScore: number | null;
  disciplineBreakdown?: SeasonSnapshotPlayerDisciplineBreakdownRecord[];
  teamBreakdown?: SeasonSnapshotPlayerTeamBreakdownRecord[];
  warnings?: string[];
};

export type SeasonSnapshotTransferRecord = {
  transferId: string;
  seasonId: string;
  matchdayId?: string | null;
  phase?: string | null;
  playerId: string;
  playerName: string;
  fromTeamId: string | null;
  fromTeamName: string | null;
  toTeamId: string | null;
  toTeamName: string | null;
  type: "buy" | "sell" | "contract_exit";
  amount: number | null;
  salary: number | null;
  marketValue: number | null;
  amountDeltaToMarketValue?: number | null;
  amountMarketValueFactor?: number | null;
  contractLength: number | null;
  source: string;
  happenedAt?: string | null;
};

export type SeasonSnapshotGeneralManagerRecord = {
  teamId: string;
  teamCode: string;
  teamName: string;
  gmId: string;
  gmName: string;
  gmTitle: string;
  gmArchetype: TeamGeneralManagerArchetype;
  assignedSeasonId: string;
  source: TeamGeneralManagerAssignment["source"];
  influencePct: number;
  boardConfidenceValue?: number | null;
  boardPressure?: number | null;
  previousGmId?: string | null;
  dismissalReason?: TeamGeneralManagerAssignment["dismissalReason"];
};

export type TeamDisciplineRankSnapshotRecord = {
  teamId: string;
  teamCode?: string | null;
  teamName: string;
  totalRank: number;
  powRank: number;
  speRank: number;
  menRank: number;
  socRank: number;
  disciplineRanks?: Record<string, number>;
  scorePack?: {
    total: number;
    pow: number;
    spe: number;
    men: number;
    soc: number;
    disciplines?: Record<string, number>;
  };
};

/**
 * HERKUNFTSVERMERK der Teamstärke-Ränge im Saison-Schnappschuss.
 *
 * GEMELDET VON CHRIS: „die snapshots für die ranking änderungen [müssen] sich auf den season 1 lauf
 * beziehen vor verkäufen! … da ist N-N zb 32. das kann nicht der stand während der saison gewesen
 * sein". Befund: `buildSeasonSnapshotRecord` rechnete die Ränge beim Saisonabschluss aus dem
 * LIVE-Kader — der lag im echten Spielstand vier Tage nach dem letzten Spieltag, nach 49 Verkäufen.
 *
 * Deshalb steht am Datensatz jetzt, WOHER die Ränge stammen:
 *   - `matchday_capture`: bei der Wertung des letzten Spieltags festgehalten (der Soll-Weg),
 *   - `season_end_live`: Rückfall für Altstände ohne festgehaltenen Satz — Live-Kader beim
 *     Saisonabschluss, also potenziell nach Verkäufen,
 *   - `transfer_history_reconstruction`: rückwirkend aus der Transferhistorie rekonstruiert
 *     (scripts/repariere-s1-teamstaerke-snapshot.ts).
 */
export type TeamDisciplineRankSnapshotMeta = {
  source: "matchday_capture" | "season_end_live" | "transfer_history_reconstruction";
  /** Spieltag, dessen Kaderstand die Ränge abbilden (bei `season_end_live` null). */
  matchdayId?: string | null;
  /** Zeitpunkt, zu dem der Kaderstand galt bzw. festgehalten wurde. */
  capturedAt?: string | null;
  note?: string | null;
};

/**
 * Bei jeder Spieltagswertung festgehaltene Teamstärke-Ränge — der jeweils letzte gewinnt.
 *
 * Ein Eintrag pro Saison (Upsert über `seasonId`). Der Saison-Schnappschuss übernimmt diesen Satz,
 * statt beim Saisonabschluss neu aus dem Live-Kader zu rechnen — zwischen letztem Spieltag und
 * Abschluss liegen sonst Verkäufe/Vertragsenden, die die Saisonränge verfälschen (siehe
 * TeamDisciplineRankSnapshotMeta). Muster: matchdayResolveSnapshots, nur pro Saison statt pro
 * Spieltag. Einträge vergangener Saisons bleiben als kleines Audit-Archiv stehen.
 */
export type TeamStrengthRankCaptureRecord = {
  id: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  capturedAt: string;
  records: TeamDisciplineRankSnapshotRecord[];
};

/**
 * Eine Auszeichnung, wie sie im Saison-Schnappschuss liegenbleibt. Bewusst eine FLACHE Kopie der
 * Felder aus `SeasonReviewAward` statt eines Imports: der Schnappschuss ist ein gespeichertes
 * Format und darf sich nicht mitbewegen, wenn der Dienst seinen Typ aendert.
 */
export type SeasonSnapshotAwardRecord = {
  awardId: string;
  label: string;
  category: "team" | "player" | "transfer" | "discipline";
  winnerType: "team" | "player";
  winnerId: string;
  winnerName: string;
  value: number | string | null;
  reason: string;
};

/** Siehe `lib/season/karriere-archiv.ts`. Kompakte Felder, weil es je Saison rund 2.200 Einträge sind. */
export type KarriereArchiv = {
  version: 1;
  /** [Spieler, Auslandsklub (oder null), Platz des Klubs, PP, Einsätze, Gehalt, Marktwert, Attribut-Schnitt]; `null` = unbekannt. */
  ausland: Array<[string, string | null, number | null, number | null, number | null, number | null, number | null, (number | null)?]>;
  /** Verletzungen im Ausland: [Spieler, Spieltag, Ausfall in Spieltagen, Diagnose]. */
  ausfaelle: Array<[string, number, number, string | null]>;
  /** Kaderspieler unserer Teams ohne einen Einsatz: [Spieler, Team, Gehalt, Marktwert, Attribut-Schnitt]. */
  bank: Array<[string, string, number | null, number | null, (number | null)?]>;
  /** Podest-Plätze: [Spieler, Spieltag, Disziplin, Platz 1 bis 3]. */
  podeste: Array<[string, number, string, number]>;
  /** Spieler des Spiels (meiste PP eines Duells): [Spieler, Spieltag, Disziplin]. */
  spielBeste: Array<[string, number, string]>;
  /** Echter Marktwert am Saisonende je Spieler unserer Teams (31.12., nur im Marktwert-Modell; `bank` und die Zeilen halten den Leistungswert). */
  marktwerte?: Record<string, number>;
};

/** Team → Disziplin → [Siege 3P, Siege 2P, Unentschieden, Niederlagen, Punkte, Wertung, Verhältnis]. Siehe `lib/season/statistik-nachlass.ts`. */
export type TeamDisziplinBilanz = Record<string, Record<string, [number, number, number, number, number, number, number]>>;

/** Zwölf Attribute je Spieler in der Reihenfolge `playerGeneratorAttributeKeys`. `start` nur, wo die Vorsaison keinen Stand hat. */
export type AttributStaende = {
  version: 1;
  ende: Record<string, number[]>;
  start?: Record<string, number[]>;
};

/** Leistung gegen Erwartung eines Spielers über eine Saison (27.12., lib/season/erwartung-bilanz.ts). `platz`: Schnitt im Starterfeld. */
export type SaisonErwartungZeile = {
  playerId: string;
  teamId: string;
  einsaetze: number;
  pp: number;
  verglichen: number;
  verglichenPp: number;
  erwartet: number;
  platz: number;
  erwarteterPlatz: number;
  /** Schnitt der Starterfelder dieser Einsätze. */
  feld: number;
};

export type SeasonSnapshotRecord = {
  snapshotId?: string;
  /** Festgeschriebener Schnitt „Belastung vor dem Spieltag“ je Spieler; danach fehlen die gesunden Würfe (`lib/persistence/spielstand-schlank.ts`). */
  belastungSchnitt?: Record<string, number>;
  seasonId: string;
  seasonName: string;
  createdAt?: string;
  archivedAt: string;
  source?: "local";
  status?: "completed" | "partial" | "dry_run";
  sourceStatus?: "mapped" | "partial" | "missing_source";
  finalStandings: SeasonSnapshotTeamRecord[];
  teamSnapshots?: SeasonSnapshotTeamRecord[];
  /**
   * WERTUNGSSKALEN DER ARCHIVIERTEN SAISON (18.11., lib/resolve/wertungs-skalen.ts): mit welcher PP- und
   * Ergebnisskala diese Saison gerechnet wurde. Fehlt = vor dem 18.11. archiviert (alte Skalen).
   * Saisonuebergreifende Summen (ewige Tabelle, Laufbahn) koennen daran ablesen, ab wann die neue Skala gilt.
   */
  wertungsSkalen?: { seasonId: string; pp: "alt" | "c2"; ergebnis: "alt" | "e1"; ppAb?: string; ppTagesanker?: boolean; ppTagesverteilung?: boolean } | null;
  /** Top-6 discipline strength ranks per team at season end (for Ranks archive). */
  teamDisciplineRankSnapshots?: TeamDisciplineRankSnapshotRecord[];
  /** Woher `teamDisciplineRankSnapshots` stammt — fehlt bei Altständen (dann: Live-Kader beim Abschluss). */
  teamDisciplineRankSnapshotMeta?: TeamDisciplineRankSnapshotMeta;
  matchdayResults?: MatchdayResultRecord[];
  disciplineResults?: DisciplineResultRecord[];
  playerDisciplinePerformances?: PlayerDisciplinePerformanceRecord[];
  disciplineHighlights?: DisciplineHighlightRecord[];
  playerPerformances: SeasonSnapshotPlayerPerformanceRecord[];
  playerPerformanceSnapshots?: SeasonSnapshotPlayerPerformanceRecord[];
  /** OVR auf der Skala unserer Liga am Saisonende für Spieler OHNE Einsatzzeile (Bank, Ausland, Pool); mit Einsatz steht er in `playerPerformances[].ovrLiga`. Fehlt in älteren Saisons. */
  ovrLigaOhneEinsatz?: Record<string, number>;
  transferSnapshots?: SeasonSnapshotTransferRecord[];
  gmAssignments?: SeasonSnapshotGeneralManagerRecord[];
  /**
   * VERDICHTETER RÜCKBLICK (19.12., lib/season/rueckblick-kompakt.ts): gesetzt, sobald die Einzelzeilen dieser vergangenen Saison
   * durch Zusammenfassungen ersetzt sind. `playerDisciplinePerformances` ist dann leer, `disciplineResults` trägt nur noch
   * Spieltag, Team, Disziplin und Formwirkung, `disciplineHighlights` ist leer. Fehlt das Feld, liegen die Einzelzeilen voll vor.
   */
  verdichtet?: { version: 1; auftritte: number };
  /** KARRIERE-ARCHIV (22.12., lib/season/karriere-archiv.ts): Auslandssaison, Bank und Podest-Spieltage für die Karriereseite; nur Anzeige. Fehlt in älteren Saisons. */
  karriereArchiv?: KarriereArchiv;
  /** Leistung gegen Erwartung je Spieler (27.12., „Erzähl mir“: Letzte Saison). Fehlt in älteren Saisons. */
  erwartungsBilanz?: SaisonErwartungZeile[];
  /** Bilanz je Team und Disziplin (22.12.); fehlt in älteren Saisons. */
  teamDisziplinBilanz?: TeamDisziplinBilanz;
  /** Attribute je Spieler am Saisonende (22.12.); fehlt in älteren Saisons. */
  attributStaende?: AttributStaende;
  /** Je Spieler und Team: Auftritte und Punkte (Rundung wie `buildEternalPlayerTable`). Nur an verdichteten Saisons. */
  auftrittsSummen?: Array<{ playerId: string; teamId: string; auftritte: number; punkte: number }>;
  /** Je Spieler die Spieltage mit mindestens einem Auftritt (für die Ermüdungs-Anzeige). Nur an verdichteten Saisons. */
  einsatzSpieltage?: Record<string, string[]>;
  /**
   * DIE AUSZEICHNUNGEN DIESER SAISON — Ticket #41.
   *
   * CHRIS: „Dafür hätte ich gerne im Spielerprofil die Icons dass man auch später direkt sieht ah
   * der spieler gehört [dazu]". Genau daran haengt dieses Feld: `buildSeasonReview` ermittelt die
   * Auszeichnungen beim Saisonabschluss, aber sie wurden NIRGENDS abgelegt. Mit dem
   * Saisonwechsel waren sie weg — ein Spieler konnte also MVP gewesen sein, ohne dass es eine
   * Saison spaeter noch irgendwo stand.
   *
   * Optional, weil Bestandsspielstaende das Feld nicht haben. Fehlt es, zeigt das Profil keine
   * Auszeichnungen statt falscher — eine leere Liste waere hier eine Luege.
   */
  seasonAwards?: SeasonSnapshotAwardRecord[];
  /**
   * ERINNERUNGSFOTOS dieser Saison (29.11., lib/feier/): Datensaetze, keine Bilder. Beim Saisonabschluss geschrieben, wenn die Feier-Regel der
   * Saison "an" war; fehlt das Feld, gab es keine Feier. Ein Foto zeigt eine Figur, sobald es sie gibt (beim Zeichnen gilt der aktuelle Index).
   */
  /** AUFSTIEG_PLAYOFF (22.12.): die Duelle dieser Saison. Vorhanden heißt: diese Saison lief mit der Playoff-Regel. */
  playoff?: LeagueMovementPlayoffRecord[];
  erinnerungsfotos?: ErinnerungsFoto[];
  /** Die Award-Vergabe mit Stufen (29.11., lib/awards): additiv, Altstaende tragen sie nicht. */
  awardsVergabe?: AwardsVergabe | null;
  /** Die Disziplin-Medaillen dieser Saison (29.11.): Kopie von `seasonState.medaillenVergabe` zum Saisonabschluss; Altstaende tragen sie nicht. */
  medaillenVergabe?: MedaillenVergabe | null;
  /** Set when rosterEnd/cashEnd were refreshed from the next season's preseason (post-buy entry state). */
  entryRosterPatchedAt?: string | null;
  entryRosterPatchedFromSeasonId?: string | null;
  warnings?: string[];
};

export type AiLifecyclePhase =
  | "new_game_setup"
  | "preseason_review"
  | "preseason_strategy"
  | "preseason_market"
  | "preseason_facilities"
  | "preseason_training_setup"
  | "matchday_preparation"
  | "matchday_resolve"
  | "matchday_review"
  | "midseason_check"
  | "season_end_review"
  | "postseason_management"
  | "season_transition";

export type AiLifecyclePhaseStatus = "pending" | "running" | "completed" | "failed" | "blocked" | "skipped" | "degraded";

export type AiLifecyclePhaseRunRecord = {
  runId: string;
  saveId: string;
  seasonId: string;
  matchdayId?: string | null;
  phase: AiLifecyclePhase;
  status: AiLifecyclePhaseStatus;
  startedAt: string;
  completedAt?: string | null;
  durationMs?: number | null;
  memoryPeakMb?: number | null;
  warnings: string[];
  blockers: string[];
  affectedTeams: string[];
  affectedPlayers: string[];
  outputFiles: string[];
  canResume: boolean;
};

export type AiManagerMemoryRecord = {
  teamId: string;
  seasonId: string;
  lastSeasonRank: number | null;
  lastSeasonPoints: number | null;
  prizeMoney: number | null;
  cashTrend: "up" | "down" | "flat" | "unknown";
  salaryTrend: "up" | "down" | "flat" | "unknown";
  rosterSizeTrend: "up" | "down" | "flat" | "unknown";
  playerPerformanceNotes: string[];
  underperformingPlayers: string[];
  breakoutPlayers: string[];
  injuryProblems: string[];
  fatigueProblems: string[];
  disciplineWeaknesses: string[];
  disciplineStrengths: string[];
  boardTrustTrend: "up" | "down" | "flat" | "unknown";
  moraleTrend: "up" | "down" | "flat" | "unknown";
  transferMistakes: string[];
  goodTransfers: string[];
  facilityNeeds: string[];
  trainingEffectiveness: string[];
  nextSeasonHints: string[];
  source: "ai_lifecycle_season_review";
  generatedAt: string;
};

export type AiSeasonStrategy =
  | "win_now_push"
  | "balanced_growth"
  | "rebuild_prospect"
  | "eco_round"
  | "roster_repair"
  | "cash_recovery"
  | "facility_push"
  | "salary_control"
  | "market_attack"
  | "depth_repair";

export type AiTacticalMode =
  | "standard"
  | "injury_crisis"
  | "fatigue_crisis"
  | "protect_lead"
  | "chase_top10"
  | "salary_freeze"
  | "rotate_more"
  | "train_light"
  | "overpay_for_core"
  | "market_window"
  | "morale_repair";

export type AiLineupStrategy =
  | "best_score_now"
  | "protect_stars"
  | "rotate_depth"
  | "develop_prospects"
  | "avoid_injury"
  | "captain_star"
  | "captain_safe"
  | "risk_high_ceiling"
  | "preserve_for_later_matchday";

export type TeamDoctrineRecord = {
  teamId: string;
  doctrineName: string;
  identityPillars: string[];
  preferredWinPath: string;
  secondaryWinPath: string;
  forbiddenPaths: string[];
  rosterPhilosophy: string;
  transferPhilosophy: string;
  trainingPhilosophy: string;
  facilityPhilosophy: string;
  contractPhilosophy: string;
  riskPhilosophy: string;
  identityStrictness: "low" | "medium" | "high";
  adaptationFlexibility: "low" | "medium" | "high";
};

export type AiStrategyShiftRecord = {
  trigger: string;
  oldStrategy: AiSeasonStrategy;
  newStrategy: AiSeasonStrategy;
  doctrineCompatibility: "green" | "yellow" | "red";
  benefit: string;
  risk: string;
  boardAcceptance: "low" | "medium" | "high";
  identityRisk: "low" | "medium" | "high";
  duration: string;
  reviewPoint: string;
};

export type AiIdentityGuardResult = {
  teamId: string;
  decisionType: string;
  identityScore: number;
  doctrineFit: "green" | "yellow" | "red";
  identityRisk: "low" | "medium" | "high";
  adaptationAllowed: boolean;
  reason: string;
  hardFails: string[];
};

export type AiManagerDecisionJournalEntry = {
  season: string;
  phase: AiLifecyclePhase | "audit";
  teamId: string;
  decisionType:
    | "strategy_shift"
    | "roster_target"
    | "player_buy"
    | "player_sell"
    | "renewal"
    | "training_change"
    | "building_maintenance"
    | "building_upgrade"
    | "eco_round"
    | "overpay"
    | "stop_under_opt"
    | "tactical_adjustment";
  decision: string;
  strategyBefore: AiSeasonStrategy | AiTacticalMode | "unknown";
  strategyAfter: AiSeasonStrategy | AiTacticalMode | "unknown";
  doctrineFit: "green" | "yellow" | "red";
  expectedOutcome: string;
  actualOutcome?: string | null;
  reason: string;
  rejectedAlternatives: string[];
  risk: "low" | "medium" | "high";
  wasCorrect?: boolean | null;
};

export type AiSeasonStrategyStateRecord = {
  teamId: string;
  seasonId: string;
  seasonStrategy: AiSeasonStrategy;
  tacticalMode: AiTacticalMode;
  doctrineCompatibility: "green" | "yellow" | "red";
  reason: string;
  updatedAt: string;
};

export type NewGameFlowStepId =
  | "season_intro"
  | "team_confirm"
  | "roster_review"
  | "appoint_captain"
  | "first_transfers"
  | "fill_roster"
  | "training_facilities"
  | "choose_sponsor"
  | "set_lineup";

export type NewGameFlowStepStatus = "open" | "completed" | "skipped";

export type NewGameFlowStepRecord = {
  stepId: NewGameFlowStepId;
  status: NewGameFlowStepStatus;
  completedAt?: string | null;
  skippedAt?: string | null;
};

export type NewGameFlowState = {
  active: boolean;
  selectedTeamId?: string | null;
  dismissed?: boolean;
  completedAt?: string | null;
  updatedAt?: string | null;
  steps?: NewGameFlowStepRecord[];
  /**
   * KOOP: der Einstiegs-Fortschritt EINES Raum-Teilnehmers, keyed per `participantId`.
   *
   * WARUM: Beim 4v4-Preset baut JEDER Mensch seinen eigenen Kader auf (siehe
   * `kickoffLeagueSetupDraft`-Ausschluss beider Team-Saetze in `startRoom`). Die Top-Level-Felder
   * oben (`active`/`selectedTeamId`/`steps`/`completedAt`/`dismissed`) sind aber EIN Wert fuer den
   * GANZEN Save — bei zwei Menschen ueberschreibt jeder Schreibzugriff den des anderen
   * (`selectedTeamId` last-writer-wins) und ein team-loser Schritt wie `season_intro` gilt nach
   * EINEM Abschluss faelschlich fuer BEIDE. Siehe Messbefund in
   * `tests/coop-onboarding-new-game-flow-zwei-sitzungen.test.ts`.
   *
   * MIGRATIONSREGEL (bindend fuer jeden Leser dieses Feldes, siehe
   * `lib/game/new-game-flow-scope.ts`): fehlt `byParticipant` ODER fehlt darin ein Eintrag fuer den
   * fragenden Teilnehmer (aeltere Saves, Solo-Saves, oder der Teilnehmer hat noch keinen eigenen
   * Schritt geschrieben), gelten die TOP-LEVEL-Felder dieses Objekts unveraendert als Fallback —
   * das IST der Normalfall fuer Solo, kein Sonderfall. Ein Solo-Save befuellt `byParticipant` nie
   * und verhaelt sich dadurch bit-identisch zum Verhalten vor Einfuehrung dieses Feldes. Sobald ein
   * Save an einen Raum mit einem bekannten Teilnehmer gebunden ist, wird ausschliesslich hier
   * gelesen/geschrieben — die Top-Level-Felder bleiben dann auf ihrem Anfangszustand eingefroren
   * (kein Feld wird doppelt gepflegt, sie sind nur noch der Alt-Save-Fallback).
   */
  byParticipant?: Record<string, NewGameFlowState>;
};

export type AdminBalancingConfigInput = {
  version?: number;
  classProgressionWeights?: Record<string, Partial<Record<PlayerGeneratorAttributeName, number>>>;
  traitTrainingFactorsPct?: Record<string, number>;
  prizeMoneyPercents?: number[];
  updatedAt?: string | null;
};

export type AdminBalancingConfig = {
  version: number;
  classProgressionWeights: Record<string, Record<PlayerGeneratorAttributeName, number>>;
  traitTrainingFactorsPct: Record<string, number>;
  prizeMoneyPercents: number[];
  updatedAt?: string | null;
};

/** A team the fresh-Season-1 background roster-fill left below its minimum roster (or otherwise blocked). */
export type LeagueSetupTeamWarning = {
  teamId: string;
  teamName: string;
  rosterAfter: number;
  targetMin: number;
  status: string;
};

/**
 * LIGA-DRAFT IM EINZELSCHRITT (Draft-Neubau, 18.11.; docs/design/draft-modern-18-11.md und
 * docs/design/draft-neubau-kern-18-11.md). Der Zustand liegt im Spielstand (`seasonState.ligaDraft`), damit jeder
 * Mitspieler denselben Draft sieht und ein Neustart des Servers nichts verliert. Fehlt er, laeuft der Draft nicht
 * (bzw. lief ueber den alten Hintergrundlauf).
 */
export type LigaDraftSitzArt = "ki" | "mensch";

export type LigaDraftTeamStatus =
  /** Pickt an seinem Platz in der Reihenfolge. */
  | "aktiv"
  /** Pickt nicht mehr (KI hoert auf, Kader voll, Mensch „Ich bin fertig“, Draft-Ende). */
  | "fertig"
  /** Variante A: aus der Reihenfolge genommen; pickt nach dem Draft ohne Reihenfolge aus dem Rest. */
  | "nachzug";

export type LigaDraftFertigGrund =
  | "ki_stop"
  | "kader_voll"
  | "max_picks"
  | "nichts_leistbar"
  | "kauf_blockiert"
  | "mensch_fertig"
  | "draft_ende"
  /** Der Gastgeber hat den Draft abgebrochen (`/api/draft` Aktion `abbrechen`). */
  | "abgebrochen";

export type LigaDraftTeamZustand = {
  teamId: string;
  art: LigaDraftSitzArt;
  /** Besitzer des Teams (Mensch) — fuer Anzeige und Rechte; bei KI `null`. */
  ownerId: string | null;
  /** Mensch: der eigene GM pickt an seinem Platz (Variante B, oder delegierter Draft). KI: immer `true`. */
  autoPick: boolean;
  status: LigaDraftTeamStatus;
  fertigGrund: LigaDraftFertigGrund | null;
  /** Gepickte Spieler in diesem Draft. */
  picks: number;
  /** Ausgelassene Picks (nur Menschen). */
  auslassungen: number;
  /** Spieler, deren genauen Preis dieses Team vor dem Pick erfragt hat (Nebel): der Preis bleibt dann sichtbar, Marktwert und Eignung nicht. */
  preisAuskunft?: string[];
  /** DRAFT_VERHANDLUNG: geplatzte Verhandlungen seit dem letzten eigenen Zug (`lib/draft/draft-verhandlung.ts`). */
  absagen?: Array<{ playerId: string; zug: number; anzahl: number; abgebrochen: boolean }>;
  /** Planrahmen-Anker: Kader und Kasse zu Draft-Beginn (die KI plant wie der Blocklauf ab diesem Stand). */
  startKaderIds: string[];
  startKasse: number;
  /** Superstar-Lizenz, einmal zu Draft-Beginn vergeben (`null`: Komposition aus). */
  superstarLizenz: boolean | null;
  /**
   * Startwahl eines Menschen (19.11.): `offen` = noch nicht entschieden, der Draft steht bei Pick 1 und nichts laeuft;
   * `spielen` = Draft spielen (Pick 1, auf Knopfdruck, mit Verhandeln); `selbst` = „Selbst kaufen“ (Ueberspringen A: die KI
   * pickt ohne ihn fertig, danach kauft er aus dem Rest). Fehlt das Feld (aelterer Draft, Tests), gibt es keine Wahl und der
   * Draft laeuft wie bisher.
   */
  startWahl?: "offen" | "spielen" | "selbst";
  /** MERKLISTE IM DRAFT (24.12.): die eigene Reihenfolge (`lib/draft/wunsch-reihenfolge.ts`). */
  wunschReihenfolge?: string[];
  /** Draft am Stück mit Merkliste (`lib/draft/draft-wunschlauf.ts`). */
  wunschLauf?: LigaDraftWunschLauf;
};

export type LigaDraftWunschSperre = "zu_teuer" | "reserve" | "gehalt" | "abgesagt" | "will_nicht" | "nicht_kaufbar";

export type LigaDraftWunschHalt = "angehalten" | "liste_leer" | "nichts_bezahlbar" | "kader_voll" | "draft_ende" | "fehler";

export type LigaDraftWunschLauf = {
  an: boolean;
  /** Länge des Verlaufs beim Start: ab hier zählt der Schlussbericht. */
  ab: number;
  /** Länge des Verlaufs beim Ende. */
  bis: number | null;
  halt: LigaDraftWunschHalt | null;
  /** Beim letzten eigenen Zug: warum die noch freien Gemerkten nicht genommen wurden. */
  uebersprungen: Array<{ playerId: string; grund: LigaDraftWunschSperre }>;
};

export type LigaDraftTop3Eintrag = { playerId: string; nutzen: number };

export type LigaDraftEintrag = {
  /** Laufende Nummer ueber alle Eintraege (1, 2, …). */
  nr: number;
  /** Pick-Nummer (nur `art: "pick"`), sonst `null`. */
  pickNr: number | null;
  runde: number;
  /** 1-basierter Platz in der Runde (bei Nachzug `null`). */
  platz: number | null;
  teamId: string;
  art: "pick" | "auslassen" | "aus" | "ueberspringen";
  playerId: string | null;
  /** Wer entschieden hat: KI-Team, Mensch, Auto-Pick eines Menschen, Mensch im Nachzug. */
  quelle: "ki" | "mensch" | "auto" | "nachzug";
  abloese: number | null;
  gehalt: number | null;
  transferId: string | null;
  /** Was die KI bei diesem Pick sah (Top 3), sonst `null`. */
  top3: LigaDraftTop3Eintrag[] | null;
  /** Kurzgrund (z. B. Fertig-Grund oder Ueberspring-Variante). */
  grund: string | null;
  zeit: string;
};

export type LigaDraftZustand = {
  version: 1;
  saisonId: string;
  status: "laeuft" | "nachzug" | "fertig";
  /** Saat fuer Gleichstaende in der Reihenfolge. */
  seed: string;
  regeln: { maxRunden: number; maxPicksJeTeam: number; minKader: number };
  /** 1-basiert. */
  runde: number;
  /** Reihenfolge der laufenden Runde: schwaechstes Team zuerst (beim Rundenstart berechnet). */
  reihenfolge: string[];
  /** 0-basierter Index in `reihenfolge`: wer als Naechstes dran ist (fertige Teams werden uebersprungen). */
  platz: number;
  teams: Record<string, LigaDraftTeamZustand>;
  verlauf: LigaDraftEintrag[];
  erstelltAm: string;
  aktualisiertAm: string;
  beendetAm: string | null;
  /** DRAFT_LAUFZEIT (23.12.): der Nachlauf hat KI- und Auto-Picks ihre Vertragslängen gegeben (nur einmal). */
  laufzeitenVergeben?: boolean;
};

/**
 * Frozen per-player valuation row captured at MD10 season end. Once the season is completed
 * (gamePhase !== "season_active"), OVR/MVS/PPs/MW and the sale-factor bracket rank are read from
 * this snapshot instead of being recomputed pool-relative, so post-season sales/roster changes do
 * NOT shift the valuations of the remaining players. All fields are null-tolerant for draft/import
 * players without ratings.
 */
export type FrozenValuationPlayerRow = {
  playerId: string;
  frozenOvr: number | null;
  frozenOvrRank: number | null;
  frozenMvs: number | null;
  /** MVS als Formel-Betrag (`mvsBetrag`) zum Einfrier-Zeitpunkt (Regel `mvs-skala`); fehlt bei alten Schnappschüssen. */
  frozenMvsBasis?: number | null;
  frozenMvsRank: number | null;
  frozenPps: number | null;
  frozenPpsRank: number | null;
  frozenPpPow: number | null;
  frozenPpPowRank: number | null;
  frozenPpSpe: number | null;
  frozenPpSpeRank: number | null;
  frozenPpMen: number | null;
  frozenPpMenRank: number | null;
  frozenPpSoc: number | null;
  frozenPpSocRank: number | null;
  frozenMw: number | null;
  frozenSaleBracket: number | null;
  frozenSaleRankInBracket: number | null;
  frozenSaleBracketSize: number | null;
};

export type FrozenValuationSnapshot = {
  seasonId: string;
  frozenAtMatchdayId: string;
  createdAt: string;
  playersById: Record<string, FrozenValuationPlayerRow>;
  teamAggregatesByTeamId?: Record<string, { frozenTeamOvr: number | null; frozenTeamMvs: number | null }>;
};

// SPUR MENSCHEN (26.12.): Eintraege der Felder in `SeasonState` (siehe dort).
/** Ein Streit im eigenen Team (lib/morale/frust.ts): wer wen angeschrien, umgestossen oder aufgerichtet hat, und was es an Moral kostet. */
export type FrustEintrag = {
  seasonId: string;
  matchdayId: string;
  disciplineId: string;
  teamId: string;
  akteurId: string;
  zielId: string;
  art: "angebruellt" | "eigenrempler" | "aufgerichtet";
  grund?: string;
  moralAkteur: number;
  moralZiel: number;
};

export type DerbyEintrag = {
  seasonId: string;
  matchdayId: string;
  teamId: string;
  rivaleTeamId: string;
  ausgang: "sieg" | "remis" | "niederlage";
  /** Gebuchter Moral-Anteil am Spieltag des Derbys; er verblasst mit dem Alter des Eintrags. */
  moral: number;
};

/** LEBENDIGE DERBYS (28.12., Teil `derby-lebendig`, lib/rivalries/derby.ts): was eine Paarung angeheizt hat, je Paar `A|B`. */
export type DerbyGrund = {
  art: "eng" | "weggeschnappt" | "wortbruch";
  seasonId: string;
  /** Nur beim engen Spiel. */
  spieltag?: number;
  /** Wer es getan bzw. gewonnen hat; beim Remis einer von beiden. */
  vonTeamId: string;
  gegenTeamId: string;
  punkte?: [number, number];
  playerId?: string;
};

export type DerbyPokal = {
  name: string;
  halterTeamId: string | null;
  /** Spieltag und Anlass der letzten Aenderung (fuer den Arenaboten). */
  seasonId: string;
  matchdayId: string;
  ereignis: "neu" | "gewonnen" | "verteidigt" | "remis";
  punkte?: [number, number];
};

export type DerbyPaarLage = { z: number; grund?: DerbyGrund; pokal?: DerbyPokal };

export type DerbyLage = { seasonId: string; gebucht: string[]; paare: Record<string, DerbyPaarLage> };

export type FreundAbschied = { seasonId: string; matchdayId: string; teamId: string; playerId: string; freundId: string; punkte: number };

export type KabinenWunsch = {
  id: string;
  seasonId: string;
  matchdayId: string;
  teamId: string;
  playerId: string;
  freundId: string;
  status: "offen" | "erfuellt" | "verfallen";
};

export type AnspracheEintrag = {
  seasonId: string;
  matchdayId: string;
  teamId: string;
  playerId: string;
  ton: "loben" | "klartext" | "ruhe";
  moral: number;
  formziel?: number;
  /** Teil "ansprache-abnutzung": ging daneben (kein Bonus, Moral sinkt). */
  daneben?: true;
  /** M8: was mit dieser Ansprache zugesagt wurde (die Zusage selbst steht im Ereignisbuch). */
  versprechen?: "einsaetze" | "rolle" | "vertrag" | "gebaeude";
};

export type AnsageMut = "sicher" | "offen" | "mutig";

/** Ansage vor dem Spieltag (lib/ansage/ansage.ts): je Klub und Spieltag höchstens eine; `ergebnis`, `fans`, `team` erst nach der Wertung. */
export type GmBerichtEintrag = {
  id: string;
  seasonId: string;
  matchdayId: string;
  teamId: string;
  art: "reparatur" | "aufloesung" | "kredit" | "ansage";
  schluessel: string;
  playerId?: string | null;
  titel: string;
  text: string;
};

/** HERAUSFORDERUNGEN (02.01.2027, lib/herausforderung/herausforderung.ts): ein Spieler fordert einen Spieler des Tagesgegners. */
export type HerausforderungAnlass = "fehde" | "revanche" | "alterklub" | "zeitung" | "derby" | "lauf" | "nachbarn" | "krise";
export type HerausforderungAusgang = "forderer" | "gefordert" | "remis" | "dagegen" | "verfallen" | "gebremst";
export type HerausforderungSeite = { teamId: string; playerId: string; antwort?: "staerken" | "bremsen"; zu?: boolean };
export type HerausforderungEintrag = {
  seasonId: string;
  matchdayId: string;
  disciplineId: string;
  anlass: HerausforderungAnlass;
  art: "augenhoehe" | "david";
  /** Punkte Vorsprung des Geforderten, wie ihn der Manager sehen kann. */
  abstand: number;
  forderer: HerausforderungSeite;
  gefordert: HerausforderungSeite;
  ergebnis?: { ausgang: HerausforderungAusgang; ppForderer: number; ppGefordert: number };
};

export type AnsageEintrag = {
  seasonId: string;
  matchdayId: string;
  teamId: string;
  art: "disziplin" | "spieler" | "nichts";
  disciplineId?: string;
  playerId?: string;
  mut?: AnsageMut;
  /** Arena geöffnet: die Wahl steht. */
  zu?: boolean;
  ergebnis?: "geklappt" | "schief" | "ohne";
  fans?: number;
  team?: number;
};

export type FormwocheEintrag = { seasonId: string; matchdayId: string; teamId: string; playerId: string };

/** M9b: `tief` = Spieltage in Folge unter der Schwelle; `seit` ("seasonId:matchdayId") = der Wechselwunsch ist offen. */
/** `beschwerde` (Teil "gespraech-zwei"): aus einem geplatzten Gespraech ("offen") oder still umgesehen ("heimlich"); gehoert `lib/morale/beschwerde.ts`. */
export type WechselwunschEintrag = { playerId: string; teamId: string; tief: number; seit: string | null; beschwerde?: "offen" | "heimlich" | "bestechung" };

export type KarriereVorzeichen = {
  seasonId: string;
  matchdayId: string;
  teamId: string;
  playerId: string;
  wahl?: "letzte_saison" | "ersatz" | "abwarten";
};

export type BewaehrungEintrag = {
  seasonId: string;
  teamId: string;
  abMatchdayId: string;
  /** Letzter Spieltag (Nummer ab 1), bis zu dem das Ziel gilt. */
  bisSpieltag: number;
  /** Die zwei angebotenen Ziele (Kennungen) und die Wahl. */
  angebot: string[];
  gewaehlt: string | null;
  status: "offen" | "laeuft" | "geschafft" | "verfehlt";
};

export type ChronikEintrag = {
  seasonId: string;
  matchdayId: string | null;
  art: "derby" | "sensation" | "abschied" | "zugang" | "karriereende" | "freundschaft_bund" | "bewaehrung" | "aufstieg" | "titel";
  /** Kennungen der Beteiligten (Spieler, Teams). */
  ids: string[];
  /** Entscheidet, was bei Ueberlauf bleibt. */
  gewicht: number;
};

/** SOMMER_GELD: was nach der Saisonabrechnung zum Einkaufen da ist. `ausgegebenStart`/`verkaeufeStart` = Stand der Saison beim Anlegen; alles danach zaehlt gegen bzw. fuer den Topf. */
export type SommerGeldTopf = {
  seasonId: string;
  /** Ergebnis der Abrechnung (Kasse nachher minus vorher, ohne Kredite). */
  grundlage: number;
  /** Satz des Vorstands (0,7 bis 1). */
  satz: number;
  /** Unverbrauchtes Transferbudget der Saison samt freigegebenem Anteil aus Verkaeufen. */
  rest: number;
  /** Zum Einkaufen; nie mehr als die Kasse. */
  betrag: number;
  kasseVorher: number;
  kasseNachher: number;
  ausgegebenStart: number;
  verkaeufeStart: number;
  /** Zeitpunkt der Abrechnung: was danach gekauft wurde, stammt aus diesem Topf (Anzeige Woche 4). */
  angelegtAm?: string;
  /** Aufschlüsselung der `grundlage` aus den Buchungen der Abrechnung; die Summe ist die Grundlage. */
  posten?: Array<{ art: SommerGeldPostenArt; betrag: number; text?: string }>;
};

export type SommerGeldPostenArt = "sponsor" | "ziele" | "gehaelter" | "gebaeude" | "kredit" | "steuer" | "sonstiges";

export type SommerUrteilArt = "drauf" | "bleibt" | "sparen";
export type SommerUrteilAntwort = "nehmen" | "gehalt" | "liegen" | "passt" | "mehr" | "zusagen" | "verhandeln" | "ablehnen";

/** Sein Urteil in Woche 4 (`lib/finance/sommer-urteil.ts`). Die Beträge wirken nur auf den Rest und nur bis zum Winter. */
export type SommerUrteil = {
  seasonId: string;
  urteil: SommerUrteilArt;
  antwort: SommerUrteilAntwort | null;
  /** Freies Transferbudget beim Saisonwechsel, ohne sein Urteil: darauf beziehen sich die Beträge. */
  basis: number;
  kasse: number;
  reserve: number;
  gehalt: number;
  linie: number;
  /** Was er drauflegt (`drauf`, `bleibt`) bzw. um wie viel die Gehälter sinken sollen (`sparen`). */
  betrag: number;
  zielRang: number | null;
  transferDelta: number;
  gehaltDelta: number;
  /** Nur nach „Zusagen“: am Deadline Day geprüft. */
  erfuellt?: boolean | null;
  angelegtAm?: string;
};

/** Wer die Geldstrafe einer Karte traegt: die Klubkasse (Standard) oder der Spieler (vom Gehalt einbehalten). */
export type KartenStrafeZahler = "klub" | "spieler";

export type KartenAntwort = "passt" | "ruegen" | "selbst" | "klubstrafe";
export type KartenHaltung = "einsichtig" | "normal" | "stur";

export type KartenStrafenStand = {
  /** Je Karte eine Zeile. `s` Saison, `m` Spieltag, `d` Disziplin, `t` Team, `p` Spieler, `c` Strafe in Cent. */
  strafen?: Array<{ s: string; m: string; d: string; t: string; p: string; art: "gelb" | "zeit" | "rot"; c: number; z: KartenStrafeZahler; g?: true; k?: number }>;
  /** Gefuehrte Gespraeche (`g` an der Strafe): Antwort und Haltung, merkt sich die Praegung (Schritt 5). */
  gespraeche?: Array<{ s: string; m: string; t: string; p: string; a: KartenAntwort; h: KartenHaltung }>;
  /** Rueckzahlung aus dem Liga-Topf je Team und Spieltag (Cent). */
  topf?: Array<{ s: string; m: string; t: string; c: number }>;
  /** Hausregel je Team; ohne Eintrag zahlt der Klub. */
  hausregel?: Record<string, KartenStrafeZahler>;
};

/** PRAEGUNG: Merker der Buchung. Die Verschiebung selbst steht an `Player.praegung`. */
export type PraegungStand = {
  /** Die zuletzt gebuchte Saison (Buchung genau einmal). */
  saison: string;
  /** Je Spieler und Weg (Ursache + Wert + Richtung), wie oft er schon gewirkt hat (er nutzt sich ab). */
  weg?: Record<string, Record<string, number>>;
  /** Je Spieler die schon gewaehrten Loyalitaetspunkte aus vollen Saisons (zusammen hoechstens 10). */
  jahre?: Record<string, number>;
  /** Je Spieler die schon gezaehlten Erzfeinde. */
  erz?: Record<string, string[]>;
};

export type SeasonState = {
  seasonId: string;
  schedule: Fixture[];
  disciplineSchedule?: SeasonDisciplineScheduleEntry[];
  seasonEconomyFactors?: SeasonEconomyFactorRecord[];
  /**
   * Fresh-Season-1 league setup: the AI teams' rosters are auto-filled in the background right after the
   * save is created (the fill takes ~40s). "in_progress" while it runs, "ready" once every team has a roster,
   * "failed" if the background fill errored (the human can retry the fill from the Cockpit). Absent = no
   * background setup pending (e.g. an already-populated save). The UI shows a "Liga wird erstellt…" state and
   * polls until "ready" before letting the human start matchdays.
   */
  leagueSetupStatus?: "in_progress" | "ready" | "failed";
  /**
   * Teams that the fresh-Season-1 background roster-fill could NOT bring up to their minimum roster (or that
   * ended blocked). Empty/absent = every team reached at least its minimum. `leagueSetupStatus` may still be
   * "ready" (the league is playable) while this is non-empty — the UI surfaces these as "needs attention"
   * instead of pretending the fill fully succeeded, so an under-filled team is never silently shipped.
   */
  leagueSetupWarnings?: LeagueSetupTeamWarning[];
  /**
   * Battle Mode PR7 (docs/design/battle-mode-spielmodus-plan.md, Abschnitt 3.4/5.1): der
   * Basketball-Anteil eines Spieltags-Apply in einem Battle-Mode-Save laeuft ueber echte
   * Arena-Duelle (Playwright-Chromium, ~6-16s je Liga) — derselbe Hintergrundlauf-/Polling-Vertrag
   * wie `leagueSetupStatus` oben, nur fuer `lib/season/arena-matchday-resolve-service.ts`.
   * "in_progress" waehrend des Laufs, "ready"/"failed" danach, absent = kein Arena-Lauf anhaengig
   * (Manager Mode, Nicht-Basketball-Spieltag, oder noch nie ausgeloest).
   */
  arenaMatchdayResolveStatus?: "in_progress" | "ready" | "failed";
  /** Liga-Draft im Einzelschritt (Saison 1), s. `LigaDraftZustand`. Fehlt er, laeuft kein solcher Draft. */
  ligaDraft?: LigaDraftZustand;
  standings: Record<string, StandingRecord>;
  teamIdentityOverrides?: Record<string, TeamIdentityOverride>;
  teamGeneralManagers?: Record<string, TeamGeneralManagerAssignment>;
  teamControlSettings?: Record<string, TeamControlSettings>;
  teamStrategyProfiles?: Record<string, TeamStrategyProfile>;
  aiPreseasonAutomationRuns?: Record<string, AiPreseasonAutomationRunRecord>;
  /** KI-Einkaufsrunde zur Saisonmitte, offen oder fertig. Schreibt nur der Server. */
  kiMittelRunde?: KiMittelRunde;
  teamFacilities?: Record<string, TeamFacilityCollection>;
  /**
   * GELIEHENE GEBÄUDE aus laufenden Sponsorvertraegen, je Team. Sie liegen NEBEN dem eigenen
   * Bestand, nicht darin: `getTeamFacilityState` legt sie beim Lesen darueber (Maximum aus eigen
   * und geliehen), sodass jede Wirkungsrechnung sie sieht, ohne von der Leihe zu wissen. Endet der
   * Vertrag oder reisst die Rangmarke, faellt das Team auf den eigenen Bestand zurueck — deshalb
   * darf die Leihe nie in `teamFacilities` geschrieben werden.
   */
  sponsorLeihgabenByTeamId?: Record<string, SponsorLeihgabeRecord[]>;
  /** Offene Übernahme-Angebote aus ausgelaufenen Leihverträgen (siehe `SponsorUebernahmeAngebot`). */
  sponsorUebernahmeAngeboteByTeamId?: Record<string, SponsorUebernahmeAngebot[]>;
  facilityEvents?: FacilityEventRecord[];
  /** Arenabote (23.12., `lib/zeitung/archiv.ts`): eingefrorene Ausgaben der laufenden Saison. Reine Anzeige, faehrt nicht zum Browser. */
  zeitungsArchiv?: import("@/lib/zeitung/typen").ZeitungsArchivEintrag[];
  /** Arenabote Seite 2 (28.12.): eingefrorene Ausblicke der laufenden Saison. Reine Anzeige, faehrt nicht zum Browser. */
  zeitungsAusblicke?: import("@/lib/zeitung/typen").ZeitungsAusblickEintrag[];
  teamSeasonObjectives?: TeamSeasonObjectiveRecord[];
  boardConfidence?: Record<string, TeamBoardConfidenceRecord>;
  /** Finanzkonzept V2: Umschichten, Ruecklage anzapfen, "Alles auf eine Karte" je Team (siehe `VorstandBudgetZustand`). */
  vorstandBudget?: Record<string, VorstandBudgetZustand>;
  /** DYNAMISCHE GEHALTSQUOTE (21.12., `lib/finance/vorstand-quote-dynamisch.ts`): je Team die zum Saisonstart eingefrorene Quote des Vorstands (Punkte, 100 = Basis). */
  vorstandQuote?: Record<string, VorstandQuoteEintrag>;
  /** Budget-Vereinbarung je Team in der laufenden Saison (23.11., `BudgetVereinbarungStempel`). */
  budgetVereinbarung?: Record<string, BudgetVereinbarungStempel>;
  /** Vorstandsgespraeche je Team (Office 21.11). */
  vorstandGespraeche?: Record<string, VorstandGespraechZustand>;
  /** Praemienplaene je Team (Office 21.11). */
  vorstandPraemien?: Record<string, VorstandPraemienPlan>;
  /** Ungekuerztes Geld-Log der Vorstands-Praemien je Team (alle Saisons, Saisonwechsel loescht nichts). */
  vorstandPraemienLogs?: Record<string, VorstandPraemienLogEintrag[]>;
  previousSeasonBoardConfidence?: Record<string, TeamBoardConfidenceRecord>;
  teamRelationshipEvents?: TeamRelationshipEventRecord[];
  contractEvents?: ContractEventRecord[];
  playerAvailabilityState?: PlayerAvailabilityStateRecord[];
  injuryEvents?: InjuryEventRecord[];
  /** Erste Saison, deren gesunde Würfe nach dem Wechsel festgeschrieben werden (`lib/persistence/spielstand-schlank.ts`). */
  spielstandSchlankAb?: number;
  /** LANGZEIT-LEIDEN: welche Spieltage schon verrechnet sind und wie viele neue Fälle die Saison bisher hat. */
  leidenStand?: {
    seasonId: string;
    gewertet: string[];
    neu: { liga: number; ausland: number };
    /** Behandlungskosten je Spieltag und Team (Stempel `leidenBehandlung`), gebucht mit den Spieltagsfinanzen. */
    kosten?: Record<string, Record<string, number>>;
    /** Verweigerungen: der Spieler tritt an `matchdayId` nicht an. `mindestKader` = kleiner darf der Kader dafür nicht werden. */
    verweigert?: Array<{ matchdayId: string; playerId: string; teamId: string; mindestKader: number }>;
  } | null;
  /** LANGZEIT-LEIDEN: Meldungen der laufenden Saison (nur eigene Ligen). */
  leidenEreignisse?: LeidenEreignisRecord[];
  preSeasonWorkflowLogs?: PreSeasonWorkflowLogRecord[];
  playerGeneratorDrafts?: PlayerGeneratorDraft[];
  contractNegotiationDrafts?: ContractNegotiationDraft[];
  transferWishlist?: TransferWishlistEntry[];
  transferSellMarkers?: TransferSellMarkerEntry[];
  standingsApplyLogs?: StandingsApplyAuditLogRecord[];
  /**
   * Audit R2/V4: Saison-IDs, für die die Formkarten-Übernutzungs-Strafe bereits auf die Endtabelle
   * angewandt wurde (Punktabzug + Re-Rank, in der season-completion-Kaskade VOR Snapshot/Rang-Payouts).
   * Idempotenz-Marker, damit ein erneuter Abschluss-Lauf die Strafpunkte nicht doppelt abzieht.
   */
  formCardPenaltyAppliedSeasonIds?: string[];
  /** Zum Anzeigen: was die Formkarten-Strafe je Saison und Team gekostet hat (Punkte, ungespielte Minuskarten). */
  formCardPenaltyDetails?: Record<string, Record<string, { punkte: number; karten: number }>>;
  /**
   * Audit R2/V7: Ledger der Notfall-Kasse-Aufstockungen (KI-Preseason-Roster-Reparatur unter Cash-Floor).
   * Macht das aus dem Nichts erzeugte Geld auditierbar (siehe AiEmergencyCashInjectionRecord).
   */
  aiEmergencyCashInjections?: AiEmergencyCashInjectionRecord[];
  cashPrizeApplyLogs?: CashPrizeApplyLogRecord[];
  matchdayAdvanceLogs?: MatchdayAdvanceLogRecord[];
  objectiveRewardApplyLogs?: ObjectiveRewardApplyLogRecord[];
  /**
   * WELCHES SPONSORSYSTEM DIESER SPIELSTAND BENUTZT — im Save, nicht in der Umgebung.
   *
   * Vorher entschied eine Umgebungsvariable (`OLY_SPONSOR_V2`) im Moment der Angebotserzeugung,
   * welches Modell ein Spiel bekommt. Danach war sie unsichtbar wirkungslos — und das war die
   * eigentliche Falle: startete derselbe Spielstand spaeter auf einem Server ohne die Variable,
   * erzeugte der naechste Saisonuebergang (`ensureSeasonSponsorOffers`) fuer ein V2-Spiel
   * stillschweigend wieder Angebote nach altem Recht. Das Regelwerk kippte, je nachdem wie der
   * Server gestartet wurde.
   *
   * Deshalb steht die Version jetzt IM SPIELSTAND und wird genau einmal bei der Erzeugung gesetzt.
   * `3` = Preisgeld-Sockel mit EV-neutralen Aufsaetzen (lib/sponsor/sponsor-v3-*), `2` = das
   * abgeloeste Kurve-x-Klausel-x-Sonderziel-Modell, `1` = das Modell davor.
   *
   * DER VERMERK BESCHREIBT AB V3 NUR NOCH DIE HERKUNFT. Die Abrechnung selbst haengt nicht mehr
   * daran: `sponsorLadderMigrationVersion` unten sagt, ob die Leitern dieses Spielstands schon auf
   * die V3-Basis gehoben wurden — und danach rechnen alle noch offenen Vertraege nach V3.
   */
  sponsorSystemVersion?: 1 | 2 | 3;
  /**
   * WERTUNGSSKALEN DIESER SAISON (18.11., lib/resolve/wertungs-skalen.ts): welche Spieler-PP-Skala
   * ("c2" = Zwei-Anker, Deckel 5) und welche Team-Ergebnisskala ("e1" = einheitliche 0-10-Skala) diese
   * Saison rechnet. Gesetzt beim Anlegen und beim Saisonwechsel, nie mitten in der Saison. Fehlt der
   * Stempel (bestehender Spielstand) oder gehoert er zu einer anderen Saison, gilt "alt".
   */
  wertungsSkalen?: { seasonId: string; pp: "alt" | "c2"; ergebnis: "alt" | "e1"; ppAb?: string; ppTagesanker?: boolean; ppTagesverteilung?: boolean };
  /**
   * WIRTSCHAFTS-REGELN DIESER SAISON (22.11., lib/resolve/wirtschafts-regeln.ts): Kaderpflicht-Quote, Erwartungsanker, Kernschutz und
   * Rueckkauf-Sperre. Gesetzt beim Anlegen und beim Saisonwechsel, nie mitten in der Saison. Fehlt der Stempel oder gehoert er zu einer
   * anderen Saison, gilt "alt". `vorjahr`: Platzierung der Vorsaison je Team als Anteil 0..1 in der heutigen Liga.
   */
  wirtschaftsRegeln?: {
    seasonId: string;
    quote: "alt" | "neu";
    anker: "alt" | "neu";
    kernschutz: "alt" | "neu";
    /** 23.11.: Toepfe und Vorstands-Quote schon ab Saison 1, Startvertrauen aus der Identitaet (Budget-Gespraech). Fehlt = "alt". */
    toepfeS1?: "alt" | "neu";
    /** 24.11.: KI verlaengert nicht, was sie verkaufen wuerde; Verkaufspruefung netto nach Rest-Buyout (verkauf-restgehalt-24-11.md). Fehlt = "alt". */
    restgehalt?: "alt" | "neu";
    /** 24.11.: Abgang am Vertragsende nur nach den Verkaufs-Schwellen, Restgehalt-Verkauf praktisch gesperrt (verkauf-restgehalt-24-11.md Abschnitt 7). Fehlt = "alt". */
    verkaufSchwellen?: "alt" | "neu";
    vorjahr?: Record<string, number>;
  } | null;
  /**
   * FINANZEN JE SPIELTAG (22.11., lib/finance/finanzen-je-spieltag.ts): "v1" = Gehalt, Sponsor-Basis, Gebaeude-Einnahme
   * und -Unterhalt werden je Spieltag zu 1/N gebucht (`spieltagFinanzen`), nur Rang-/Sonderziel-Sponsor, Apron, Ziele
   * und Kredit bleiben am Saisonende. Gesetzt beim Anlegen und beim Saisonwechsel, nie mitten in der Saison. Fehlt der
   * Stempel oder gehoert er zu einer anderen Saison, gilt der alte Weg (alles am Saisonende).
   */
  finanzenJeSpieltag?: { seasonId: string; version: "v1" } | null;
  /**
   * STARTBUDGET-STAFFEL (22.11., lib/resolve/startbudget-staffel.ts): Aufschlag auf die Startkasse je Team nach Budget-Platz
   * (`20 + 2 x (32 - Platz)`), gesetzt NUR beim Anlegen eines Spiels. `team.budget` bleibt die Basis (Rang, Stufen), `team.cash` startet bei
   * budget + aufschlag. Fehlt der Stempel (bestehender Spielstand), gab es keinen Aufschlag.
   */
  // `kaderStartkasse`: der Startkassen-Zuschlag der Kader-Regel (lib/resolve/kader-regel.ts, +40 C), im Aufschlag enthalten.
  startbudgetStaffel?: { regel: "alt" | "neu"; aufschlag: Record<string, number>; kaderStartkasse?: number } | null;
  /** Ledger der Spieltagsbuchungen (je Team und Spieltag eine Zeile), siehe `SpieltagFinanzBuchung`. */
  spieltagFinanzen?: SpieltagFinanzBuchung[];
  /**
   * BELASTUNGSREGEL DIESER SAISON (21.11., lib/fatigue/belastung-regel-stempel.ts): "v2" = Last je Platz
   * aus Stufe und Resistenz, Pause nach Spieltag 10, aktive Erholung 4,0. Gesetzt beim Anlegen und beim
   * Saisonwechsel (nur Battle-Doppelsaisons), nie mitten in der Saison. Fehlt der Stempel oder gehoert er
   * zu einer anderen Saison, gilt die alte Regel (16 je Einsatz, keine Pause).
   */
  belastungsRegel?: { seasonId: string; version: "v2" } | null;
  /**
   * DIE GEBUCHTE PAUSE nach Spieltag 10 (v2-Saison): je Spieler der Konto-Stand davor und danach. Steht
   * hier, damit ein erneutes Buchen von Spieltag 10 (forceReplace) die Pause exakt zuruecknehmen kann
   * (`restorePreMatchdayAvailability`) und die Einsatzliste sie zeigen kann. Zaehlt NICHT als Spieltag
   * (Sperren, Trainingsschicht).
   */
  belastungsPause?: BelastungsPauseRecord | null;
  /**
   * CLIMBING-FORMAT DIESER SAISON (Canyon live, 18.11., lib/resolve/climbing-format.ts): Wechselliste
   * "standard"/"canyon" je Spieltag, gesetzt beim Laden. Gebuchte Spieltage behalten ihr Format.
   */
  climbingFormat?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "standard" | "canyon" }> } | null;
  /**
   * BATTLEFIELD-FORMAT DIESER SAISON (Fuenf-Punkte-Domination live, 22.11., lib/resolve/battlefield-format.ts):
   * Wechselliste "orte3"/"domination5" je Spieltag, gesetzt beim Laden. Gebuchte Spieltage behalten ihr Format.
   */
  battlefieldFormat?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "orte3" | "domination5" | "domination5frei" }> } | null;
  /**
   * HOCKEY-TORWART-REGEL DIESER SAISON (22.11., lib/resolve/hockey-torwart.ts): Wechselliste "alt"/"neu" je Spieltag,
   * gesetzt beim Laden. Gebuchte Spieltage behalten ihre Regel.
   */
  hockeyTorwart?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** MINIDM_SCHUETZEN (02.01., lib/resolve/minidm-schuetzen.ts): Wechselliste der laufenden Saison. */
  minidmSchuetzen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** POD_KAMPFART (02.01., lib/resolve/pod-kampfart.ts): Wechselliste der laufenden Saison. */
  podKampfart?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KLUB_PAKET (02.01., lib/resolve/klub-paket.ts): Wechselliste der laufenden Saison. */
  klubPaket?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KLUB_NUTZEN (02.01., lib/resolve/klub-nutzen.ts): Wechselliste der laufenden Saison. */
  klubNutzen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GEHALTS_FALLE (01.01., lib/resolve/gehalts-falle.ts): Wechselliste der laufenden Saison. */
  gehaltsFalle?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** CLIMBING_WERTUNG (01.01., lib/resolve/climbing-wertung.ts): Wechselliste der laufenden Saison. */
  climbingWertung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KAUF_RECHNUNG (01.01., lib/resolve/kauf-rechnung.ts): Wechselliste der laufenden Saison. */
  kaufRechnung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KLUB_HALTUNG (01.01., lib/resolve/klub-haltung.ts): Wechselliste der laufenden Saison. */
  klubHaltung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** FENSTER_UEBERHANG (01.01., lib/resolve/fenster-ueberhang.ts): Wechselliste der laufenden Saison. */
  fensterUeberhang?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_UEBERSCHUSS_KAUF (01.01., lib/resolve/ki-ueberschuss-kauf.ts): Wechselliste der laufenden Saison. */
  kiUeberschussKauf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STAR_LOHN (01.01., lib/resolve/star-lohn.ts): Wechselliste der laufenden Saison. */
  starLohn?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** MARKETING_WACHSTUM (01.01., lib/resolve/marketing-wachstum.ts): Wechselliste der laufenden Saison. */
  marketingWachstum?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** PP_EIGNUNG (01.01., lib/resolve/pp-eignung.ts): Wechselliste der laufenden Saison. */
  ppEignung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** POTENZIAL_SCHADEN (01.01., lib/resolve/potenzial-schaden.ts): Wechselliste der laufenden Saison. */
  potenzialSchaden?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_SCHUTZ (01.01., lib/resolve/ausland-schutz.ts): Wechselliste der laufenden Saison. */
  auslandSchutz?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ERFOLGS_GEHALT (01.01., lib/resolve/erfolgs-gehalt.ts): Wechselliste der laufenden Saison. */
  erfolgsGehalt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** MORAL_ABSAGE (01.01., lib/resolve/moral-absage.ts): Wechselliste der laufenden Saison. */
  moralAbsage?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TDM_ANGRIFFSTEMPO (31.12., lib/resolve/tdm-angriffstempo.ts): Wechselliste der laufenden Saison. */
  tdmAngriffstempo?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TDM_WENDIGKEIT (31.12., lib/resolve/tdm-wendigkeit.ts): Wechselliste der laufenden Saison. */
  tdmWendigkeit?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** LEISTUNG_JE_SPIEL (31.12., lib/resolve/leistung-je-spiel.ts): Wechselliste der laufenden Saison. */
  leistungJeSpiel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TDM_ANTEILE (30.12., lib/resolve/tdm-anteile.ts): Wechselliste der laufenden Saison. */
  tdmAnteile?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** BESTECHUNG (lib/resolve/bestechung-spieltag.ts): die gebuchten Faelle der laufenden und der vorigen Saison. */
  bestechungsBuch?: { faelle: BestechungsEintrag[] } | null;
  /** BESTECHUNG (lib/resolve/bestechung.ts, seit Schritt 3 mit Wirkung und Kabinenbrief): Wechselliste der laufenden Saison. */
  bestechungBrief?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ZURUF_WIRKUNG (30.12., lib/resolve/zuruf-wirkung.ts): Wechselliste der laufenden Saison. */
  zurufWirkung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * ZURUFE IM SPIEL (30.12., lib/resolve/eingriffe-zurufe.ts): die gerufenen Befehle je Spieltag, Disziplin und Team, in Rufreihenfolge.
   * `fertig` = das Team hat das Spiel zu Ende gesehen, danach gilt kein Ruf mehr.
   */
  zurufe?: Record<string, Record<string, Record<string, { liste: Array<{ e: number; t: number; art: "zuruf" | "haltung" | "uebernahme"; befehl: string; n?: string | null }>; fertig?: boolean }>>> | null;
  /** EINGRIFFE_REGEL (30.12., lib/resolve/eingriffe-regel.ts): Wechselliste der laufenden Saison; `ursprung` = mit der Regel angelegtes Spiel. */
  eingriffeRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPONSOR_STERNE_GEWICHT (30.12., lib/resolve/sponsor-sterne-gewicht.ts): Wechselliste der laufenden Saison. */
  sponsorSterneGewicht?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPONSOR_ZIEL_TAUSCH (30.12., lib/resolve/sponsor-ziel-tausch.ts): Wechselliste der laufenden Saison. */
  sponsorZielTausch?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TAUZIEHEN (30.12., lib/resolve/tauziehen.ts): Wechselliste der laufenden Saison. */
  tauziehen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPURT_DRAENGELN (30.12., lib/resolve/spurt-draengeln.ts): Wechselliste der laufenden Saison. */
  spurtDraengeln?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** TDM_SAMMELN (30.12., lib/resolve/tdm-sammeln.ts): Wechselliste der laufenden Saison. */
  tdmSammeln?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** TDM_FAELLT (30.12., lib/resolve/tdm-faellt.ts): Wechselliste der laufenden Saison. */
  tdmFaellt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KAMPFART_NACHTRAG (30.12., lib/resolve/kampfart-nachtrag.ts): Wechselliste der laufenden Saison. */
  kampfartNachtrag?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TV_LEISTUNG (30.12., lib/resolve/tv-leistung.ts): Wechselliste der laufenden Saison. */
  tvLeistung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERLETZUNGS_SCHADEN (30.12., lib/resolve/verletzungs-schaden.ts): Wechselliste der laufenden Saison. */
  verletzungsSchaden?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** PRAEGUNG (30.12., lib/resolve/praegung.ts): Wechselliste der laufenden Saison. */
  praegung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** PRAEGUNG (lib/persoenlichkeit/praegung.ts): Merker der Saisonende-Buchung. */
  praegungStand?: PraegungStand | null;
  /** KARTEN_STRAFEN (30.12., lib/resolve/karten-strafen.ts): Wechselliste der laufenden Saison. */
  kartenStrafen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KARTEN_STRAFEN (lib/resolve/karten-strafe-buchung.ts): gebuchte Geldstrafen, Rueckzahlungen aus dem Liga-Topf und die Hausregel je Team. */
  kartenStrafenStand?: KartenStrafenStand | null;
  /** KAUF_MIT_VERTRAG (29.12., lib/resolve/kauf-mit-vertrag.ts): Wechselliste der laufenden Saison; `ursprung` = mit der Regel angelegt. */
  kaufMitVertrag?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPONSOR_TYPEN (29.12., lib/resolve/sponsor-typen.ts): Wechselliste der laufenden Saison. */
  sponsorTypen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STARS_HALTEN (29.12., lib/resolve/stars-halten.ts): Wechselliste der laufenden Saison. */
  starsHalten?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STARS_HALTEN (lib/market/stars-halten.ts): Stars je KI-Klub, die in dieser Saison gefragt wurden und nicht verlaengert haben. */
  starsNein?: { seasonId: string; spieler: Record<string, string[]> } | null;
  /** HANDELSKLUB (29.12., lib/resolve/handelsklub.ts): Wechselliste der laufenden Saison. */
  handelsklub?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STAMM_HALTEN (29.12., lib/resolve/stamm-halten.ts): Wechselliste der laufenden Saison. */
  stammHalten?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SPONSOR_MIX (29.12., lib/resolve/sponsor-mix.ts): Wechselliste der laufenden Saison. */
  sponsorMix?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SPIELER_WUENSCHE (29.12., lib/resolve/spieler-wuensche.ts): Wechselliste der laufenden Saison. */
  spielerWuensche?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** LAGE_AUSGLEICH (29.12., lib/resolve/lage-ausgleich.ts): Wechselliste der laufenden Saison. */
  lageAusgleich?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** DUELL_PAARUNG (29.12., lib/resolve/duell-paarung.ts): Wechselliste der laufenden Saison. */
  duellPaarung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ABSTIEGS_KLAUSEL (29.12., lib/resolve/abstiegs-klausel.ts): Wechselliste der laufenden Saison. */
  abstiegsKlausel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_KAUFPREIS (29.12., lib/resolve/ki-kaufpreis.ts): Wechselliste der laufenden Saison; `ursprung` = mit der Regel angelegt. */
  kiKaufpreis?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KLUB_GELDPLAN: Saisons in Folge, in denen Gehaelter plus Raten eines KI-Klubs ueber den festen Einnahmen lagen. */
  dauerlast?: Record<string, { seasonId: string; jahre: number }>;
  /** KLUB_GELDPLAN (29.12., lib/resolve/klub-geldplan.ts): Wechselliste der laufenden Saison; `ursprung` = mit der Regel angelegt. */
  klubGeldplan?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KADER_ERSATZ (29.12., lib/resolve/kader-ersatz.ts): Wechselliste der laufenden Saison. */
  /** KADER_ERSATZ, Notbremse des Vorstands: Klubwert zum Saisonbeginn und wer im Sparkurs ist. */
  kaderWertBuch?: { seasonId: string; werte: Record<string, number>; sparkurs: string[] } | null;
  kaderErsatz?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** TV_AUFSCHLAG (29.12., lib/resolve/tv-aufschlag.ts): Wechselliste der laufenden Saison. */
  tvAufschlag?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Auf- und Abstieg im Ausland samt TV-Umschichtung (29.12.), Regel `lib/resolve/ausland-auf-abstieg.ts`. */
  auslandAufAbstieg?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** EINNAHMEN_FANS (29.12., lib/resolve/einnahmen-fans.ts): Wechselliste der laufenden Saison. */
  einnahmenFans?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** Regel `topstarFans` (`lib/resolve/topstar-fans.ts`, 02.01.): Topstars bringen 1 bis 5 % mehr Fans; nur neue Spiele (`ursprung`). */
  topstarFans?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** UNSICHERES POTENZIAL (29.12., lib/resolve/potenzial-unsicher.ts): seit welcher Saison; `aus` = per Schalter ruhend. */
  potenzialUnsicher?: { seit: string; aus?: true; ursprung?: "neu" } | null;
  /** POTENZIAL AUF DER TRAININGSSKALA (02.01., lib/resolve/potenzial-staerke.ts): nur neue Spiele, beim Anlegen gesetzt. */
  potenzialStaerke?: "neu";
  /** EINSATZ_PP (29.12., lib/resolve/einsatz-pp.ts): Wechselliste der laufenden Saison. */
  einsatzPp?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** LIGAKLAUSEL: Kadereinträge von vor der Regel (ohne Klausel, bis neu unterschrieben wird). Nur beim ersten Stempeln eines laufenden Spiels. */
  abstiegsKlauselAltvertraege?: string[];
  /** KLASSEN_AUSGLEICH (28.12., lib/resolve/klassen-ausgleich.ts): Wechselliste der laufenden Saison. */
  /** KLASSEN-AUSGLEICH: Zuschläge je Klasse (Rangfolge wie bei der letzten Abrechnung) und die Wechsel der letzten Abrechnung. */
  klassenBuch?: {
    /** Saison, an deren Ende abgerechnet wurde; `null` = nur Startwerte. */
    saisonId: string | null;
    zuschlaege: number[];
    wechsel: Array<{ playerId: string; von: string; nach: string; art: "klar" | "ausgleich"; grund: string }>;
  } | null;
  klassenAusgleich?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ALTERS_RISIKO (28.12., lib/resolve/alters-risiko.ts): Wechselliste der laufenden Saison. */
  altersRisiko?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VOLK_ALTERUNG (28.12., lib/resolve/volk-alterung.ts): Wechselliste der laufenden Saison. */
  volkAlterung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** LIGA-ANSEHEN (29.12., lib/liga/liga-ansehen.ts): Stand seit dem letzten Saisonwechsel; fehlt ohne Teil bzw. in der ersten Saison. */
  ligaAnsehen?: { saisonId: string; jahre: number; stufe: number; beste: number; teuerUns: number; teuerAndere: number } | null;
  /** NACHWUCHS_SCHUB (28.12., lib/resolve/nachwuchs-schub.ts): Wechselliste der laufenden Saison. */
  nachwuchsSchub?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_VERTRAGS_MASS (28.12., lib/resolve/ki-vertrags-mass.ts): Wechselliste der laufenden Saison. */
  kiVertragsMass?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERLAENGERN_VOR_VERKAUF (28.12., lib/resolve/verlaengern-vor-verkauf.ts): Wechselliste der laufenden Saison. */
  verlaengernVorVerkauf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** AUSLAND_ENTWICKLUNG (28.12., lib/resolve/ausland-entwicklung.ts): Wechselliste der laufenden Saison. */
  auslandEntwicklung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ERST_VERLAENGERN (28.12., lib/resolve/erst-verlaengern.ts): Wechselliste der laufenden Saison. */
  erstVerlaengern?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** MARKTWERT_VERLETZUNG (28.12., lib/resolve/marktwert-verletzung.ts): Wechselliste der laufenden Saison. */
  marktwertVerletzung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KAUF_MIT_ABFINDUNG (28.12., lib/resolve/kauf-mit-abfindung.ts): Wechselliste der laufenden Saison. */
  kaufMitAbfindung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GELD_LUECKEN (28.12., lib/resolve/geld-luecken.ts): Wechselliste der laufenden Saison. */
  geldLuecken?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** WETTESSEN_KOENNEN (28.12., lib/resolve/wettessen-koennen.ts): Wechselliste der laufenden Saison. */
  wettessenKoennen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STREIT_ZEIT (28.12., lib/resolve/streit-zeit.ts): Wechselliste der laufenden Saison. */
  streitZeit?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_PREIS_GLEICH (28.12., lib/resolve/ausland-preis-gleich.ts): Wechselliste der laufenden Saison. */
  auslandPreisGleich?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GEMEINSAMER_MARKT (28.12., lib/resolve/gemeinsamer-markt.ts): Wechselliste der laufenden Saison. */
  gemeinsamerMarkt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_LEIHE (28.12., lib/resolve/ausland-leihe.ts): Wechselliste der laufenden Saison. */
  auslandLeihe?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** MINIDM_FALLEN (28.12., lib/resolve/minidm-fallen.ts): Wechselliste der laufenden Saison. */
  minidmFallen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** FORDERUNGS_GRENZE (28.12., lib/resolve/forderungs-grenze.ts): Wechselliste der laufenden Saison. */
  forderungsGrenze?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_FENSTER_PLAN (27.12., lib/resolve/ki-fenster-plan.ts): Wechselliste der laufenden Saison. */
  kiFensterPlan?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** WETTESSEN_GERICHTE (27.12., lib/resolve/wettessen-gerichte.ts): Wechselliste der laufenden Saison. */
  wettessenGerichte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSWEICHEN (28.12., lib/resolve/ausweichen.ts): Wechselliste der laufenden Saison. */
  ausweichen?: { seasonId: string; disziplinen: string[]; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** DIRTY_SPORT (27.12., lib/resolve/dirty-sport.ts): Wechselliste der laufenden Saison. */
  dirtySport?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ISPY_RUHE (27.12., lib/resolve/ispy-ruhe.ts): Wechselliste der laufenden Saison. */
  /** SCHIRI-NACHSICHT (29.12., lib/resolve/schiri-nachsicht.ts): erstes Vergehen oft nur Ermahnung; nur neue Spiele. */
  schiriNachsicht?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  ispyRuhe?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** REGEL ISPY_GEMEINSAM (lib/resolve/ispy-gemeinsam.ts): je I-Spy-Raetsel nur einmal, beide Teams duerfen ran. */
  ispyGemeinsam?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_BEOBACHTER (27.12., lib/resolve/ki-beobachter.ts): KI-Klubs lassen nach einer Absage nicht locker; nur neue Spiele. */
  kiBeobachter?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_BEOBACHTER: Absagen an KI-Klubs und was sie daraus gemacht haben (`lib/market/ki-nachfassen.ts`). */
  kiNachfassen?: KiNachfass[];
  /** VERTRAGSLOS_WEITERVERKAUF (27.12., lib/resolve/vertragslos-weiterverkauf.ts): Wechselliste der laufenden Saison. */
  vertragslosWeiterverkauf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_KLUB_PFLEGE (29.12., lib/resolve/ki-klub-pflege.ts): Wechselliste der laufenden Saison. */
  kiKlubPflege?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** HALTEFRIST (29.12., lib/resolve/haltefrist.ts): KI-Klubs halten Zugaenge; `ursprung: "neu"` = neues Spiel mit der Regel. */
  haltefrist?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" | "neu2" } | null;
  /** KI_TRAINING_LAGE (27.12., lib/resolve/ki-training-lage.ts): Wechselliste der laufenden Saison. */
  kiTrainingLage?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KLUB_ABMACHUNGEN (27.12., lib/resolve/klub-abmachungen.ts): Wechselliste der laufenden Saison. */
  klubAbmachungen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KREDIT_GESPRAECH (27.12., lib/resolve/kredit-gespraech.ts): Wechselliste der laufenden Saison. */
  kreditGespraech?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERMITTLER_BIETER (27.12., lib/resolve/vermittler-bieter.ts): Wechselliste der laufenden Saison. */
  /** VERMITTLER_BIETER: wie oft der Vermittler in diesem Fenster je Spieler losgeschickt wurde („es spricht sich herum“). */
  vermittlerFenster?: { schluessel: string; versuche: Record<string, number> };
  vermittlerBieter?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** INTERESSE_STUFEN (27.12., lib/resolve/interesse-stufen.ts): Wechselliste der laufenden Saison. */
  interesseStufen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** MANAGER_KARUSSELL (27.12., lib/resolve/manager-karussell.ts): Stempel, nur neue Spiele. */
  managerKarussell?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Alle Manager-Wechsel mit Stempel `managerKarussell`: Stationen der Manager und Quelle der Zeitungsmeldung. */
  managerWechsel?: ManagerWechselEintrag[];
  /** Leitzins der Saison samt Wirtschaftsfaktor (lib/finance/zinsen-stand.ts), geschrieben von der Spieltagsbuchung. */
  leitzins?: { seasonId: string; satz: number; faktor: number } | null;
  /** ZINSEN (27.12., lib/resolve/zinsen.ts): Strafzins auf ein Minus, Guthabenzins auf grosse Kassen; `ursprung: "neu"` = neues Spiel mit der Regel. */
  zinsen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KLAUSEL_RUECKKAUF (27.12., lib/resolve/klausel-rueckkauf.ts): Wechselliste der laufenden Saison. */
  klauselRueckkauf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** LEIHE (KM6, lib/leihe/leihe.ts): Angebote zwischen Menschen, Verlauf, Laeufe der KI. */
  leihBuch?: LeihBuch | null;
  /** LEIHE (27.12., lib/resolve/leihe.ts): Wechselliste der laufenden Saison. */
  leihe?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KLUB_GESPRAECH (27.12., lib/resolve/klub-gespraech.ts): Wechselliste der laufenden Saison. */
  klubGespraech?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KLUB_GESPRAECH (27.12., KM5, lib/klub/klub-gespraech.ts): Abmachungen, Gefallen, Anrufe und Gespräche zwischen Klubs. */
  klubHandel?: KlubHandel | null;
  /** Geld zwischen Klubs ohne Transfer-Eintrag (`lib/finance/klub-zahlungen.ts`): für Kontoauszug und Vorstands-Topf. */
  klubZahlungen?: KlubZahlung[];
  /** KLUB_GEDAECHTNIS (27.12., lib/resolve/klub-gedaechtnis.ts): Wechselliste der laufenden Saison. */
  /** KLUB_GEDAECHTNIS (27.12., `lib/klub/klub-beziehung.ts`): bleibende Klub-zu-Klub-Werte, Schluessel "VON>ZU", nur Abweichungen vom Beziehungsblatt. */
  klubBeziehung?: Record<string, number> | null;
  /** Gedaechtnis je Manager (gmId), haengt an der Person, nicht am Klub. */
  managerAkte?: Record<string, ManagerAkteRecord> | null;
  klubGedaechtnisStand?: { seasonId: string; gebucht: string[]; kredite?: string[] } | null;
  klubGedaechtnis?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_DUELL (27.12., lib/resolve/ki-duell.ts): Wechselliste der laufenden Saison. */
  kiDuell?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SOMMER_GELD (27.12., lib/resolve/sommer-geld.ts): Wechselliste der laufenden Saison. */
  sommerGeld?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SOMMER_GELD: der Sommer-Topf je Menschen-Team, angelegt mit der Saisonabrechnung (`lib/finance/sommer-geld.ts`). */
  sommerGeldToepfe?: Record<string, SommerGeldTopf> | null;
  sommerUrteile?: Record<string, SommerUrteil> | null;
  /** ANGEBOTS_TISCH (26.12., lib/resolve/angebots-tisch.ts): Wechselliste der laufenden Saison. */
  angebotsTisch?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ZU_HABEN (27.12., lib/resolve/zu-haben.ts): Wechselliste der laufenden Saison. */
  zuHaben?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VORSTAND_ZIEL_POOL (27.12., lib/resolve/vorstand-ziel-pool.ts): Wechselliste der laufenden Saison. */
  vorstandZielPool?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /**
   * SPUR MENSCHEN (26.12., Pakete M1 bis M13): `menschenRegel` sagt, welche Teile dieses Spiel hat (`teile`, nur neue Spiele;
   * `aus` = per Schalter abgeschaltet), Abfrage nur `menschenTeilAktiv` (lib/resolve/menschen-regel.ts). Alle Felder darunter
   * sind optional und werden erst vom jeweiligen Paket geschrieben; sie ueberleben den Saisonwechsel (das Paket raeumt selbst auf).
   */
  menschenRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu"; teile?: string[]; aus?: string[]; nachruesten?: boolean; nachgeruestet?: Array<{ seasonId: string; teile: string[] }> } | null;
  /** M1: schon abgearbeitete Spieltage der laufenden Saison ("seasonId:matchdayId"). */
  menschenGebucht?: string[];
  /** M4: Spiele gegen Rivalen und ihr Nachhall in der Moral. */
  derbyBuch?: DerbyEintrag[];
  /** Lebendige Derbys: Zuendstoff und Wanderpokale (Teil `derby-lebendig`). */
  derbyLage?: DerbyLage;
  /** Streit im eigenen Team aus der Arena (lib/morale/frust.ts, Menschen-Teil "frust"): nur die laufende Saison. */
  frustBuch?: FrustEintrag[];
  /** M5: Abschied eines Freundes, je Verkauf und Zurueckgebliebenem genau ein Eintrag. */
  freundAbschiede?: FreundAbschied[];
  /** M6: offene Kabinen-Wuensche ("Hol meinen Freund"). */
  kabinenWuensche?: KabinenWunsch[];
  /** M7: Ansprachen an Spieler (hoechstens eine je Spieltag und Klub). */
  ansprachen?: AnspracheEintrag[];
  /** Ansagen vor dem Spieltag, nur die laufende Saison (lib/ansage/ansage.ts). */
  ansagen?: AnsageEintrag[];
  herausforderungen?: HerausforderungEintrag[];
  /** Spieltage (`saison:spieltag`), für die schon gezogen wurde. */
  herausforderungGezogen?: string[];
  /** M9: angesetzte Formwochen. */
  formwochen?: FormwocheEintrag[];
  /** M9b: Wechselwuensche nach tiefer Moral (lib/season/menschen/moral-verhalten.ts). */
  wechselWuensche?: WechselwunschEintrag[];
  /** PRESSE P1 (Menschen-Teil "presse", lib/morale/presse-kern.ts): Geschichten der laufenden Saison. */
  presse?: import("@/lib/morale/presse-kern").PresseGeschichte[];
  /** PRESSE P2 (lib/morale/presse-geruechte.ts, Menschen-Teil "presse-geruechte"): Gerüchte der laufenden Saison. */
  presseGeruechte?: import("@/lib/morale/presse-geruechte").PresseGeruecht[];
  /** M11: wer uebers Aufhoeren nachdenkt und was der Klub darauf antwortet. Verraet keine verdeckten Werte. */
  karriereVorzeichen?: KarriereVorzeichen[];
  /** M12: Bewaehrungen beim Vorstand. */
  bewaehrungen?: BewaehrungEintrag[];
  /** M13: Vereinschronik je teamId, nur Kennungen, keine Texte. */
  vereinsChronik?: Record<string, ChronikEintrag[]>;
  /** SAISON_KALENDER (26.12., lib/resolve/saison-kalender.ts): Wechselliste der laufenden Saison. */
  saisonKalender?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /**
   * Fortschritt im Saisonkalender (`lib/season/saison-kalender.ts`): die höchste abgeschlossene Woche OHNE Spiel dieser Saison.
   * Spieltag-Wochen stehen nicht hier, sie ergeben sich aus den gewerteten Spieltagen. Eintrag einer anderen Saison zählt nicht.
   * `fertig`: die Teams, deren Menschen für die laufende Halt-Woche „Fertig“ gemeldet haben (`lib/season/kalender-halt.ts`).
   */
  kalender?: { seasonId: string; erledigtBis: number; fertig?: { wocheNr: number; teamIds: string[] }; marktRunde?: { wocheNr: number; runde: number } | null } | null;
  /** MARKTRUNDEN (27.12., K4, `lib/ai/ki-markt-runde.ts`): welche Schritte dieser Saison gelaufen sind und was dabei gewechselt hat. */
  kiMarktRunden?: {
    seasonId: string;
    erledigt: string[];
    wechsel: Record<string, Array<{ playerId: string; vonTeamId: string; zuTeamId: string; betrag: number }>>;
    /** Je Schritt die Angebote mit einem Menschen, die in diesem Schritt geplatzt sind (Angebots-Kennungen). */
    geplatzt?: Record<string, string[]>;
  } | null;
  /** WINTERPAUSE (27.12., P5, `lib/foundation/saison-woche/winterpause-brett.ts`): Bahnen je Team; nur Spiele mit Saisonkalender. */
  winterpause?: { seasonId: string; teams: Record<string, WinterpauseZeile[]>; /** Kleine Anfragen, die der Mensch zurückgeholt hat (Angebots-Kennungen je Team). */ geholt?: Record<string, string[]> } | null;
  /** Winterwoche zu, Durchgang der Klubs noch nicht gebucht (`lib/season/winter-durchgang.ts`). */
  winterDurchgangOffen?: { seasonId: string; woche: 1 | 2 | 3 } | null;
  /** ASSISTENT FUER DIE ROUTINE (26.12., P12, `lib/assistent/`): Vorgaben und Wochenbericht je Team; nur Spiele mit Saisonkalender. */
  assistent?: Record<string, AssistentTeamStand> | null;
  /** GM-BERICHT (31.12., `lib/foundation/gm-bericht.ts`): was der GM in abgegebenen Bereichen entschieden hat. */
  gmBerichte?: GmBerichtEintrag[] | null;
  /** ASSISTENTIN „Erzähl mir“ (27.12.): je Team, bis wohin sie beim letzten „Seit dem letzten Mal“ erzählt hat. Nur Erinnerung. */
  assistentRueckblick?: Record<string, import("@/lib/assistent/rueckblick/typen").RueckblickGemerkt> | null;
  /** DREI KARTEN (P7/P8, `lib/foundation/drei-karten.ts`): je Team, was schon Karte war, damit nichts dauernd wiederkommt. */
  kartenMerker?: Record<string, KartenMerker> | null;
  /** GELD_PLAN_KOSTEN (26.12., lib/resolve/geld-plan-kosten.ts): Wechselliste der laufenden Saison. */
  geldPlanKosten?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** MARKETING_AKTIONEN (26.12., lib/resolve/marketing-aktionen.ts): Wechselliste der laufenden Saison. */
  marketingAktionen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ABBAU_BREMSE (26.12., lib/resolve/abbau-bremse.ts): Wechselliste der laufenden Saison. */
  abbauBremse?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** LOHN_WACHSTUM (24.12., lib/resolve/lohn-wachstum.ts): letzte Saison mit Lohnhoehe 1; jede Saison danach +1,5 % auf neue Vertraege. */
  lohnWachstumBasis?: number | null;
  /** LOHN_WACHSTUM: Wechselliste der laufenden Saison. */
  lohnWachstum?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SPONSOR_NACH_DRAFT (24.12., lib/resolve/sponsor-nach-draft.ts): Wechselliste der laufenden Saison. */
  sponsorNachDraft?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GELD_REST (24.12., lib/resolve/geld-rest.ts): Wechselliste der laufenden Saison. */
  geldRest?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GELD_REST: eingefrorener Stand der Saison (Vorab-Schaetzung bzw. Stichtag), gelesen nur ueber `geldRestStandVon`. */
  geldRestStand?: import("@/lib/sponsors/geld-rest-stand").GeldRestStand | null;
  /** LIEBLING_ZIEL (24.12., lib/resolve/liebling-ziel.ts): Wechselliste der laufenden Saison. */
  lieblingZiel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERHANDLUNGSTISCH (24.12., lib/resolve/verhandlungstisch.ts): Wechselliste der laufenden Saison; `alle` = Fassung für alle Spiele (ältere Stempel zählen nicht). */
  verhandlungstisch?: { seasonId: string; alle?: true; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ERLOES_NACH_FREIGABE (24.12., lib/resolve/erloes-nach-freigabe.ts): Wechselliste der laufenden Saison. */
  erloesNachFreigabe?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GEBAEUDE_WERTE (24.12., lib/resolve/gebaeude-werte.ts): Wechselliste der laufenden Saison. */
  gebaeudeWerte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SPONSOR_VERTRAGSFORM (24.12., lib/resolve/sponsor-vertragsform.ts): Wechselliste der laufenden Saison; `ursprung` = nur neue Spiele. */
  sponsorVertragsform?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** ARENA_SPREIZUNG (24.12., lib/resolve/arena-spreizung.ts): Wechselliste der laufenden Saison; `ursprung` nur bei neuen Spielen. */
  arenaSpreizung?: { seasonId: string; ursprung?: "neu"; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** LEISTUNGS_GEHALT (28.12., lib/resolve/leistungs-gehalt.ts): Wechselliste der laufenden Saison. */
  alterLaufzeitRegel?: { seasonId: string; ursprung?: "neu"; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  leistungsGehaltRegel?: { seasonId: string; ursprung?: "neu"; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** Persoenliche Lage der Spieler aus der abgelaufenen Saison (lib/contracts/leistungs-gehalt.ts); wird je Saison ersetzt. */
  leistungsGehalt?: { saison: string; ausgleich: number; ausgleichUnsere?: number; je: Record<string, [string, number, number, number, number, 0 | 1]> } | null;
  /** GEHALTS_NACHLASS (24.12., lib/resolve/gehalts-nachlass.ts): Wechselliste der laufenden Saison. */
  gehaltsNachlass?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** DRAFT_VERHANDLUNG (24.12., lib/resolve/draft-verhandlung.ts): Wechselliste der laufenden Saison. */
  draftVerhandlung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERTRAGS_PUNKTE (24.12., lib/resolve/vertrags-punkte.ts): Wechselliste der laufenden Saison. */
  vertragsPunkte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** CHARAKTER_ANWEISUNGEN (23.12., lib/resolve/charakter-anweisungen.ts): Wechselliste der laufenden Saison. */
  charakterAnweisungen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VORSTAND_ZIEL_ZUSAGE (24.12., lib/resolve/vorstand-ziel-zusage.ts): Wechselliste der laufenden Saison. */
  vorstandEinZiel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  vorstandZielZusage?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERLETZUNGS_MOMENT (23.12., lib/resolve/verletzungs-moment.ts): Wechselliste der laufenden Saison. */
  verletzungsMoment?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPIELER_LEIDEN (23.12., lib/resolve/spieler-leiden.ts): Wechselliste der laufenden Saison. */
  spielerLeiden?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** Chronische Leiden: Behandlung wählbar und mit Kosten (lib/resolve/leiden-behandlung.ts). */
  leidenBehandlung?: import("@/lib/resolve/leiden-behandlung").LeidenBehandlungStempel;
  /** SOZIAL_BAUSTEIN (23.12., lib/resolve/sozial-baustein.ts): Wechselliste der laufenden Saison. */
  sozialBaustein?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** DRAFT_RUECKLAGE_FEST (24.12., lib/resolve/draft-ruecklage-fest.ts): Wechselliste der laufenden Saison. */
  draftRuecklageFest?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KAMPF_ROLLEN (23.12., lib/resolve/kampf-rollen.ts): Wechselliste der laufenden Saison. */
  kampfRollen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** BATTLEFIELD_BUND (23.12., lib/resolve/battlefield-bund.ts): Wechselliste der laufenden Saison. */
  battlefieldBund?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERLETZUNGS_KATALOG (23.12., lib/resolve/verletzungs-katalog.ts): Wechselliste der laufenden Saison. */
  verletzungsKatalog?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SPURT_TACKLE_NAEHE (23.12., lib/resolve/spurt-tackle-naehe.ts): Wechselliste der laufenden Saison. */
  spurtTackleNaehe?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERTRAGS_MITTE (23.12., lib/resolve/vertrags-mitte.ts): KI entscheidet Vertraege bis zur Saisonmitte; nur neue Spiele. */
  /** VERTRAGS_MITTE: wen ein KI-Klub diese Saison nicht verlaengern will; steht auf der Transferliste (lib/contracts/vertrags-mitte-merker.ts). */
  vertragsMitteAbgabe?: {
    seasonId: string;
    liste: Array<{ teamId: string; playerId: string; rang: number; grund: string | null; willVerlaengern: boolean; neuesGehalt: number | null }>;
  } | null;
  vertragsMitte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** FRUEH_VERLAENGERN (23.12., lib/resolve/frueh-verlaengern.ts): vorzeitig verlaengern bei jeder Restlaufzeit; nur neue Spiele. */
  fruehVerlaengern?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** GEHALT_AUS_KASSE (23.12., lib/resolve/gehalt-aus-kasse.ts): Wechselliste der laufenden Saison. `seit`: wann die Regel in einem laufenden Spiel eingeschaltet wurde. */
  gehaltAusKasse?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu"; seit?: string } | null;
  /** Ausgabe der Spielerliste, mit der das Spiel begonnen hat (lib/players/spieler-ausgabe.ts). Ohne Angabe: Ausgabe 1. */
  spielerAusgabe?: number | null;
  /** DRAFT_LAUFZEIT (23.12., lib/resolve/draft-laufzeit.ts): Wechselliste der laufenden Saison. */
  draftLaufzeit?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** DRAFT_GEHALT_SPANNE (23.12., lib/resolve/draft-gehalt-spanne.ts): Wechselliste der laufenden Saison. */
  draftGehaltSpanne?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPANNEN_SAAT (23.12., lib/resolve/spannen-saat.ts): Wechselliste der laufenden Saison. */
  spannenSaat?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu"; saat?: number } | null;
  /** KI_SCOUT_ZIEL (23.12., lib/resolve/ki-scout-ziel.ts): Wechselliste der laufenden Saison. */
  kiScoutZiel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** TEAM_KERN (23.12., lib/resolve/team-kern.ts): Wechselliste der laufenden Saison. */
  teamKern?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPONSOR_LOS (23.12., lib/resolve/sponsor-los.ts): Wechselliste der laufenden Saison; `saat` ist der Spiel-Schluessel der Sponsor-Ziehung. */
  sponsorLos?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; saat?: string } | null;
  /** VERLAENGERT_SPERRE (23.12., lib/resolve/verlaengert-sperre.ts): Wechselliste der laufenden Saison. */
  verlaengertSperre?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STARTPLATZ_LIGA (23.12., lib/resolve/startplatz-liga.ts): Wechselliste der laufenden Saison. */
  startplatzLiga?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KADERGELD_OHNE_BAU (23.12., lib/resolve/kadergeld-ohne-bau.ts): Wechselliste der laufenden Saison. */
  kadergeldOhneBau?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** MORAL_LEISTUNG (23.12., lib/resolve/moral-leistung.ts): Wechselliste der laufenden Saison. */
  moralLeistung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_VERKAUF_LEISTUNG (23.12., lib/resolve/ki-verkauf-leistung.ts): Wechselliste der laufenden Saison. */
  kiVerkaufLeistung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KLUB_PLAN (27.12., lib/resolve/klub-plan.ts): Wechselliste der laufenden Saison; `ursprung: "neu"` = neues Spiel mit der Regel. */
  klubPlanRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KLUB_PLAN (lib/ai/klub-plan.ts): ein Plan je KI-Klub. Geheim, geht nie an den Browser. */
  klubPlan?: Record<string, KlubPlan> | null;
  /** KI_GELD_NUTZEN (22.12., lib/resolve/ki-geld-nutzen.ts): Wechselliste der laufenden Saison. */
  kiGeldNutzen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_DRAFT_ALTER (28.12.): Alter im Startdraft, nur neue Spiele. Siehe `lib/resolve/ki-draft-alter.ts`. */
  kiDraftAlter?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI-Schwierigkeitsgrad (31.12., `lib/resolve/ki-stufen.ts`); ohne Feld „Blutzoll“, die KI von heute. */
  kiStufen?: {
    stufe: "leichenschmaus" | "blutzoll" | "fegefeuer";
    jeTeam?: Record<string, "leichenschmaus" | "blutzoll" | "fegefeuer">;
    naechste?: { stufe: "leichenschmaus" | "blutzoll" | "fegefeuer"; zustimmung: string[] } | null;
  } | null;
  /** Paket K6 (27.12., `lib/resolve/ki-draft-plan.ts`): KI füllt im Startdraft gezielt hintere Disziplinen. */
  kiDraftPlan?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Startdraft: KI plant das Gehalt nach den geschätzten Apron-Linien ihrer Liga (`lib/resolve/draft-apron.ts`). */
  draftApron?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  draftRestgeld?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** START_ZIELE (22.12., lib/resolve/start-ziele.ts): Wechselliste der laufenden Saison. */
  startZiele?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /**
   * START_ZIELE: die beim Anlegen festgeschriebenen Vorstandsziele je Team (`lib/board/start-ziele-stand.ts`). `rang` = Ligarang-Ziel, `rangErwartung` = Erwartung, an der das
   * Vertrauen misst; `bereich`/`bereichRang` = das Bereichsziel; `farbStart` = Startwert je Farbe für das Farbziel des Sponsors. Gilt nur für `seasonId` (Saison 1, vor dem Draft).
   */
  startZielStand?: {
    seasonId: string;
    teams: Record<
      string,
      { rang: number; rangErwartung: number; bereich: "pow" | "spe" | "men" | "soc"; bereichRang: number; ligaGroesse: number; farbStart: { pow: number; spe: number; men: number; soc: number } }
    >;
  } | null;
  /** TRANSFER_GELD_SOFORT (22.12., lib/resolve/transfer-geld-sofort.ts): Wechselliste der laufenden Saison. */
  transferGeldSofort?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** PLATZ_LEISTUNG (22.12., lib/resolve/platz-leistung.ts): Wechselliste der laufenden Saison. */
  /** MAUERSTURM (30.12., lib/resolve/climbing-mauersturm.ts): nur Spiele, die mit der Regel angelegt wurden. */
  climbingMauersturm?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  platzLeistung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ABSCHLUSS_BESTAETIGUNG (22.12., lib/resolve/abschluss-bestaetigung.ts): Wechselliste der laufenden Saison. */
  abschlussBestaetigung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_MARKT_LISTE (22.12., lib/resolve/ki-markt-liste.ts): Wechselliste der laufenden Saison; `ursprung` nur bei neuen Spielen. */
  kiMarktListe?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERMITTLER_ANGEBOT (22.12., lib/resolve/vermittler-angebot.ts): Wechselliste der laufenden Saison. */
  vermittlerAngebot?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** Wie gelistete Spieler es aufgenommen haben (lib/morale/listen-stimmung.ts). */
  listenStimmungen?: import("@/lib/morale/listen-stimmung").ListenStimmungEintrag[];
  /** Neid auf ein ueberhoehtes Gehalt (31.12., `lib/morale/neid.ts`), nur die laufende Saison. */
  neidStimmungen?: import("@/lib/morale/neid").NeidEintrag[];
  /** LISTEN_STIMMUNG (22.12., lib/resolve/listen-stimmung.ts): Wechselliste der laufenden Saison. */
  listenStimmung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KADER_AM_WECHSEL (22.12., lib/resolve/kader-am-wechsel.ts): Wechselliste der laufenden Saison. */
  kaderAmWechsel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_BESTE_FREIE (22.12., lib/resolve/ausland-beste-freie.ts): Wechselliste der laufenden Saison. */
  auslandBesteFreie?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_VOLLE_KADER (22.12., lib/resolve/ausland-volle-kader.ts): Wechselliste der laufenden Saison. */
  auslandVolleKader?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLANDS_GM (22.12., lib/resolve/auslands-gm.ts): Wechselliste der laufenden Saison. */
  auslandsGm?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GELDVERLEIHER (22.12., lib/schatten/klub-darlehen.ts): Geld zwischen unserem Verleiher und Auslandsklubs; Betrag positiv. */
  klubDarlehen?: Array<{ seasonId: string; geber: string; klub: string; art: "vergabe" | "zins" | "tilgung"; betrag: number; createdAt: string }> | null;
  /** GELDVERLEIHER (22.12., lib/resolve/geldverleiher.ts): Wechselliste der laufenden Saison; `ursprung: "neu"` = neues Spiel mit der Regel. */
  geldverleiher?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** MVS_SKALA (22.12., lib/resolve/mvs-skala.ts): Wechselliste der laufenden Saison. */
  /** MVS ersetzt durch PP (Geld, KI) und Medaillenpunkte (Ruhm), `lib/resolve/mvs-ersatz.ts`. */
  mvsErsatz?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  mvsSkala?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KAPITAEN_VERLETZT (22.12., lib/resolve/kapitaen-verletzt.ts): Wechselliste der laufenden Saison. */
  kapitaenVerletzt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KAUF_ZUSAGE (22.12., lib/resolve/kauf-zusage.ts): Wechselliste der laufenden Saison. */
  kaufZusage?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_FEHLKAUF (22.12., lib/resolve/ki-fehlkauf.ts): Wechselliste der laufenden Saison; `ursprung: "neu"` = neues Spiel mit der Regel. */
  kiFehlkauf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_FEHLKAUF (lib/ai/ki-fehlkauf.ts): welche Klubs in dieser Saison einen Fehlkauf abgegeben haben (begrenzt die Haeufigkeit). */
  kiFehlkaufBuch?: { seasonId: string; liste: KiFehlkaufZeile[] } | null;
  /** ZEITFAHREN_ECHTE_KARTE (22.12., lib/resolve/zeitfahren-echte-karte.ts): Wechselliste der laufenden Saison. */
  zeitfahrenEchteKarte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VEREINSLOS_SOFORT (22.12., lib/resolve/vereinslos-sofort.ts): Vertragslose auch bei geschlossenem Fenster; `ursprung: "neu"` = neues Spiel mit der Regel. */
  vereinslosSofort?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** EINSATZ_BONI (22.12., lib/resolve/einsatz-boni.ts): Wechselliste der laufenden Saison. */
  einsatzBoni?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VORVERTRAG (22.12., lib/market/vorvertrag.ts): Angebote an Spieler mit auslaufendem Vertrag (laufende Saison). */
  vorvertraege?: VorvertragRecord[];
  /** EXTRA-HANDGELD (22.12., lib/resolve/handgeld-aufschlag.ts): Wechselliste der laufenden Saison. */
  handgeldAufschlag?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Stempel `angebotsRegel` (02.01., nur neue Spiele): Extra-Handgeld, Laufzeit über dem Wunsch, Einsatzprämie (`docs/regeln/angebots-regel.md`). */
  angebotsRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VORVERTRAG (22.12., lib/resolve/vorvertrag.ts): Wechselliste der laufenden Saison. */
  vorvertrag?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ABGANGS_REGELN (22.12., lib/resolve/abgangs-regeln.ts): Wechselliste der laufenden Saison. */
  abgangsRegeln?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TV_GELD_SPIELTAG (22.12., lib/resolve/tv-geld-spieltag.ts): Wechselliste der laufenden Saison. */
  tvGeldSpieltag?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KAEUFER_EINSTIEG (22.12., lib/resolve/kaeufer-einstieg.ts): die KI steigt am Richtpreis ein, die Grenze darueber ist weich gebremst. */
  kaeuferEinstieg?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** NORMALPREIS (22.12., lib/resolve/normal-preis.ts): Verkaufswert = Marktwert x Vertragslage, KI zahlt im letzten Vertragsjahr kaum mehr. */
  normalPreis?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** ANGEBOTS_STREUUNG (22.12., lib/resolve/angebots-streuung.ts): Wechselliste der laufenden Saison. */
  angebotsStreuung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** ANGEBOTS_STREUUNG: jeder Angebotsversuch der Saison mit Spieltag und Ausgang (die Vorgaenge selbst werden gekappt). */
  angebotVersuche?: { seasonId: string; liste: Array<{ id: string; spieltag: string | null; ausgang: AngebotVorgangRecord["status"]; grund?: string | null }> } | null;
  /** SAISON_KREDIT (22.12., lib/resolve/saison-kredit.ts): Wechselliste der laufenden Saison. */
  saisonKredit?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KAUF_BEDARF (22.12., lib/resolve/kauf-bedarf.ts): Wechselliste der laufenden Saison. */
  kaufBedarf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_LOHN (22.12., lib/resolve/ausland-lohn.ts): Wechselliste der laufenden Saison. */
  auslandLohn?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** AUSLAND_MARKT (22.12., lib/resolve/ausland-markt.ts): Wechselliste der laufenden Saison. */
  auslandMarkt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_DIREKTKAUF (22.12., lib/resolve/ausland-direktkauf.ts): Wechselliste der laufenden Saison. */
  auslandDirektkauf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_DIREKT_AUSLAND (22.12., lib/resolve/ki-direkt-ausland.ts): Wechselliste der laufenden Saison. */
  kiDirektAusland?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_OHNE_TAUSCH (22.12., lib/resolve/ki-ohne-tausch.ts): Wechselliste der laufenden Saison. */
  kiOhneTausch?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** WECHSEL_GEHALT (22.12., lib/resolve/wechsel-gehalt.ts): Wechselliste der laufenden Saison. */
  wechselGehalt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERLETZUNGS_FOLGEN (21.12., lib/resolve/verletzungs-folgen.ts): Wechselliste der laufenden Saison. */
  verletzungsFolgen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** REHA_VERLETZUNG (21.12., lib/resolve/reha-verletzung.ts): Wechselliste der laufenden Saison. */
  rehaVerletzung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_KLUB_WISSEN (22.12., `lib/resolve/ki-klub-wissen.ts`): KI-Klubs rechnen ihre Gebote mit ihrem Scouting-Wissen. */
  kiKlubWissen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SCOUT_SPANNEN (22.12., lib/resolve/scout-spannen.ts): Wechselliste der laufenden Saison. */
  scoutSpannen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERTRAUEN_AKTUELL (22.12., lib/resolve/vertrauen-aktuell.ts): Wechselliste der laufenden Saison. */
  vertrauenAktuell?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** EREIGNISSE (22.12., lib/resolve/ereignisse.ts): Wechselliste der laufenden Saison. */
  ereignisse?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** EREIGNISSE: die Briefe und ihre Antworten (lib/ereignisse/typen.ts). */
  ereignisBuch?: import("@/lib/ereignisse/typen").EreignisBuch | null;
  /** TEXTBAUSTEINE (30.12., lib/text/textbausteine.ts): gelesene Textbausteine je Bereich (Postfach: Team-ID). Nur Anzeige. */
  textGedaechtnis?: Record<string, import("@/lib/text/textbausteine").TextGedaechtnis> | null;
  /** SCHICKSALSTAGE (lib/schicksal/schicksal-kern.ts): ausgerufene Weltereignisse, Wahl je Klub. */
  schicksal?: import("@/lib/schicksal/schicksal-kern").SchicksalStand | null;
  /** VERLETZUNGS_QUOTE (22.12., lib/resolve/verletzungs-quote.ts): Wechselliste der laufenden Saison. */
  verletzungsQuote?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** TRAININGS_HAERTE (22.12., lib/resolve/trainings-haerte.ts): Wechselliste der laufenden Saison. */
  /** Regel `wachstumsFormel` (22.12.): Quellen des Zuwachses im Kader (`lib/resolve/wachstums-formel.ts`). */
  /** WORT_ZAEHLT (28.12., lib/resolve/wort-zaehlt.ts): Wechselliste der laufenden Saison. */
  wortZaehlt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  wachstumsFormel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  trainingsHaerte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** WACHSTUMS_BREMSE (22.12., lib/resolve/wachstums-bremse.ts): Wechselliste der laufenden Saison. */
  wachstumsBremse?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu"; wiedergeburt?: "alt" } | null;
  /** AUSLANDS_VERLETZUNGEN (22.12., lib/resolve/auslands-verletzungen.ts): Wechselliste der laufenden Saison. */
  auslandsVerletzungen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERTRAGSENDE_OHNE_GELD (22.12., lib/resolve/vertragsende-ohne-geld.ts): Wechselliste der laufenden Saison. */
  vertragsendeOhneGeld?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ERSATZ_DECKEL (22.12., lib/resolve/ersatz-deckel.ts): Wechselliste der laufenden Saison. */
  ersatzDeckel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KADER_SICHERUNG (22.12., lib/resolve/kader-sicherung.ts): Wechselliste der laufenden Saison. */
  kaderSicherung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_NOTKADER (22.12., lib/resolve/ki-notkader.ts): Wechselliste der laufenden Saison. */
  kiNotkader?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_NACHWUCHS (22.12., lib/resolve/ki-nachwuchs.ts): KI-Klubs holen junge Spieler. `ursprung: "neu"` nur in neuen Spielen. */
  kiNachwuchs?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** MINDESTKADER_AUSNAHME (22.12., lib/resolve/mindestkader-ausnahme.ts): Wechselliste der laufenden Saison. */
  mindestkaderAusnahme?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KADER_SYMMETRIE (22.12., lib/resolve/kader-symmetrie.ts): Wechselliste der laufenden Saison. */
  kaderSymmetrie?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPONSOR_SCHEIN_ZIEL (22.12., lib/resolve/sponsor-schein-ziel.ts): Wechselliste der laufenden Saison. */
  sponsorScheinZiel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** AUFLOESUNG_OHNE_MARKTWERT (22.12., lib/resolve/aufloesung-ohne-marktwert.ts): Wechselliste der laufenden Saison. */
  aufloesungOhneMarktwert?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_ANGEBOTE (21.12., lib/resolve/ki-angebote.ts): Wechselliste der laufenden Saison. */
  kiAngebote?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KADER_TRAINING (21.12., lib/resolve/kader-training.ts): Wechselliste der laufenden Saison. */
  kaderTraining?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_KRAEFTE (22.12., lib/resolve/ki-kraefte.ts): Wechselliste der laufenden Saison, nur neue Spiele (`ursprung: "neu"`). */
  kiKraefte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VK_WEG (21.12., lib/resolve/vk-weg.ts): Wechselliste der laufenden Saison. */
  vkWeg?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** HANDGELD_NUR_FREI (21.12., lib/resolve/handgeld-nur-frei.ts): Wechselliste der laufenden Saison. */
  handgeldNurFrei?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** HANDGELD_MARKTWERT (24.12., lib/resolve/handgeld-marktwert.ts): Wechselliste der laufenden Saison. */
  handgeldMarktwert?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** AUSLANDS_MARKTPREIS (24.12., lib/resolve/auslands-marktpreis.ts): Wechselliste der laufenden Saison. */
  auslandsMarktpreis?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERHANDLUNG_INTERESSEN (21.12., lib/resolve/verhandlung-interessen.ts): Wechselliste der laufenden Saison. */
  verhandlungInteressen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** ABGABE_AUFLOESUNG (21.12., lib/resolve/abgabe-aufloesung.ts): Wechselliste der laufenden Saison. */
  vertragAufloesen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  abgabeAufloesung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KAUF_HALTBAR (21.12., lib/resolve/kauf-haltbar.ts): Wechselliste der laufenden Saison, nur neue Spiele. */
  kaufHaltbar?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** GEHALT_PUFFER (22.12., `lib/resolve/gehalt-puffer.ts`): KI-Klubs zahlen Mehrgehalt aus dem Puffer, volle Klubs tauschen; nur neue Spiele. */
  /** VERKAEUFER_WICHTIGKEIT (22.12.): der abgebende Klub verlangt nach der Wichtigkeit des Spielers. */
  verkaeuferWichtigkeit?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  mehrWechsel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  gehaltPuffer?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** GELD_VERTEILUNG (22.12., `lib/resolve/geld-verteilung.ts`): Schere Liga 1 zu 2, TV-Geld Aurelien, KI-Gebaeude als Luxus; nur neue Spiele. */
  geldVerteilung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Stempel `laufzeitPlan` (22.12.): KI-Laufzeiten nach Rolle und Alter, kleiner Nachlass fuer lange Vertraege; nur neue Spiele. */
  laufzeitPlan?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Stempel `verlaengerungPlan` (22.12.): Verlaengern schon in Saison 1, wichtige zuerst, ueber die Spieltage verteilt; nur neue Spiele. */
  verlaengerungPlan?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Verlaengerungen, die ein Klub wollte und nicht zustande brachte (`spieltag` null = beim Saisonwechsel). */
  gescheiterteVerlaengerungen?: Array<{ seasonId: string; teamId: string; playerId: string; spieltag: number | null; grund: string }>;
  /** AM TISCH MIT DEM SPIELER (Teil `spieler-tisch`): laufende Gespraeche dieser Saison je `teamId|playerId` (`lib/contracts/spieler-tisch.ts`). */
  spielerTisch?: Record<string, import("@/lib/contracts/spieler-tisch-kern").SpielerTischStand> | null;
  /** GELD_GEBIET (21.12., lib/resolve/geld-gebiet.ts): Wechselliste der laufenden Saison. */
  geldGebiet?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SCOUT_DUELL (21.12., lib/resolve/scout-duell.ts): Wechselliste der laufenden Saison. */
  scoutDuell?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SCOUT-KRAFT (22.12.): Regel-Stempel (`lib/resolve/scout-kraft.ts`). */
  scoutKraft?: import("@/lib/resolve/scout-kraft").ScoutKraftStempel | null;
  /** SCOUT-KRAFT: Wissen je Team, kurz gespeichert (`lib/scouting/scout-kraft.ts`). */
  scoutWissen?: ScoutWissenStand;
  /**
   * KENNENLERNEN IM DUELL (21.12., lib/scouting/scout-duell-wissen.ts): je Team (Schluessel `teamId`) die Spieler seiner Gegner, die es an einem Spieltag im Einsatz gesehen hat:
   * `[Sicherheit, Saison-Nummer, Spieltag]` der letzten Begegnung. Verblasst wie eine Sichtung, faellt bei 0 weg, hoechstens `SCOUT_DUELL_JE_TEAM_MAX` je Team. Nur mit Stempel `scoutDuell` „neu“.
   */
  scoutDuellByTeamId?: Record<string, Record<string, [number, number, number]>>;
  /** ATTRIBUT_SKALA (21.12., lib/resolve/attribut-skala.ts): Wechselliste der laufenden Saison, nur neue Spiele (`ursprung: "gestreckt"` = mit gestreckten Attributen angelegt). */
  attributSkala?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "gestreckt" }>; ursprung?: "gestreckt" } | null;
  /**
   * ATTRIBUT_SKALA-ANKER (21.12.): beim Anlegen EINMAL gemessen, bleibt fuer das Spiel. `mittelAlt`/`mittelNeu` = neun Knoten des Schnitts der zwoelf Attribute (roh -> gestreckt),
   * `gesamtAlt`/`gesamtNeu` dieselben Stellen des Gesamtwerts (`gesamtwertAusAttributen`, fuer den Vergleich mit dem Potenzial), `faktor` = mittlere Steigung (Budgets der Entwicklung).
   */
  /** Attribute gleichmäßig verteilt und Persönlichkeit gestreckt (nur beim Anlegen, `lib/alter/attribut-verteilung.ts`). */
  attributVerteilung?: "gleich" | null;
  /** Matrix-Tausche zwischen Disziplinen (nur beim Anlegen, `lib/player-generator/matrix-stand.ts`). */
  matrixStand?: "speed-tdm" | "tdm-power" | "max30" | null;
  attributSkalaAnker?: { mittelAlt: number[]; mittelNeu: number[]; gesamtAlt: number[]; gesamtNeu: number[]; faktor: number } | null;
  /** LOHN_GEBIET (21.12., lib/resolve/lohn-gebiet.ts): Wechselliste der laufenden Saison. */
  lohnGebiet?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** MARKTWERT_AUFSCHLAG (21.12., lib/resolve/marktwert-aufschlag.ts): Wechselliste der laufenden Saison, nur neue Spiele. */
  marktwertAufschlag?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** MARKTWERT_NEBEL (21.12., lib/resolve/marktwert-nebel.ts): Wechselliste der laufenden Saison, nur neue Spiele (Bekanntheit des Aufschlags, Spanne bei Fremden). */
  marktwertNebel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERHANDLUNG_KLAUSELN (S7/S8, 21.12., lib/resolve/verhandlung-klauseln.ts): Wechselliste der laufenden Saison. */
  verhandlungKlauseln?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KI_KAEUFER (S6, 21.12., lib/resolve/ki-kaeufer.ts): KI-Klubs verhandeln als Kaeufer. Wechselliste der laufenden Saison. */
  kiKaeufer?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERHANDLUNG_SPIELER (S5, 21.12., lib/resolve/verhandlung-spieler.ts): Wechselliste der laufenden Saison. */
  verhandlungSpieler?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERHANDLUNG_SPIELRAUM (21.12., lib/resolve/verhandlung-spielraum.ts): Wechselliste der laufenden Saison. */
  verhandlungSpielraum?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** ABLOESE_RATEN (21.12., lib/resolve/abloese-raten.ts): Wechselliste der laufenden Saison. */
  abloeseRaten?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERKAUFSWEGE (22.12.): Liste und Vermittler mit Chance, Gebuehr und neuen Preisen. */
  verkaufsWege?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu"; saat?: number } | null;
  /** ABLOESE-RATEN: Ratenplaene aller Kaeufe mit Raten (bleiben ueber die Saisons, bis die letzte Rate gebucht ist). */
  abloeseRatenPlaene?: AbloeseRatenPlan[];
  /** Offene Raten aufgeloester Vertraege (lib/finance/abfindungs-raten.ts). */
  abfindungsRaten?: AbfindungsPlan[];
  /** VERHANDLUNG-KLAUSELN (S7/S8): laufende Klausel-Vertraege (Weiterverkaufsanteil, Einsatz-Bonus, Einsatzpraemie); Stempel `verhandlungKlauseln`. */
  klauselVertraege?: KlauselVertrag[];
  /** VERHANDLUNG-GEDULD (21.12., lib/resolve/verhandlung-geduld.ts): Wechselliste der laufenden Saison. */
  verhandlungGeduld?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VERHANDLUNG-GEDULD: Geduld und Sperre je Paar (Kaeufer, Verkaeufer) in dieser Saison (`lib/market/angebot-verhandlung.ts`). */
  verhandlungsStaende?: VerhandlungsStand[];
  /** VERHANDLUNG-SPIELRAUM: Zaehler je Saison (Angebote, Antworten, Annahmen, Gegenangebote, Absagen, Scheitern). */
  verhandlungsZaehler?: VerhandlungsZaehler[];
  /** AUSLAND_REICHTUM (21.12., lib/resolve/ausland-reichtum.ts): Wechselliste der laufenden Saison. */
  auslandReichtum?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** WELT_ENTWICKLUNG (21.12., lib/resolve/welt-entwicklung.ts): Wechselliste der laufenden Saison. */
  weltEntwicklung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_GELD (21.12., lib/resolve/ausland-geld.ts): Wechselliste der laufenden Saison. */
  auslandGeld?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KARRIEREENDE-BUCH (21.12., lib/alter/karriere-ende.ts, Stempel `karriereEnde`): Entscheidungen, Ausfuehrung und Wiedergeburt der Saison. Fehlt ohne Regel. */
  karriereBuch?: KarriereBuch | null;
  /** KARRIERE_ENDE (21.12., lib/resolve/karriere-ende.ts): Wechselliste der laufenden Saison. */
  karriereEnde?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** AUSLAND_GEHALT_WELT (21.12., lib/resolve/ausland-gehalt-welt.ts): Wechselliste der laufenden Saison. */
  auslandGehaltWelt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** VORSTAND_GEHALT_BASIS (21.12., lib/resolve/vorstand-gehalt-basis.ts): Wechselliste der laufenden Saison. */
  vorstandGehaltBasis?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** WERBESATZ je Team (22.12., Star-Kurve): -1 Spieler behalten mehr, 0 ausgewogen, 1 Verein nimmt mehr; fehlt = KI-Wahl bzw. ausgewogen. */
  marketingSatz?: Record<string, -1 | 0 | 1> | null;
  /** EIGENE_SPONSOREN (21.12., lib/resolve/eigene-sponsoren.ts): Wechselliste der laufenden Saison; `ursprung: "neu"` = das Spiel wurde mit festem eigenem Sponsor-Topf angelegt. */
  eigeneSponsoren?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** SPONSOR OHNE RANG-PRAEMIEN (21.12., Chris; `lib/resolve/sponsor-ohne-rang.ts`): `neu` = Sockel-Vertraege plus Sonderziele, kein Platzgeld/Praemien-Marken (der Tabellenplatz zahlt das Ligageld). Nur neue Spiele. */
  sponsorOhneRang?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Sponsor-Treue hoeher und ueber Verlaengerungen, Liga 2 mehr Sockel (`lib/resolve/sponsor-treue.ts`); nur neue Spiele. */
  sponsorTreue?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** LOHN_KLASSEN (20.12., lib/resolve/lohn-klassen.ts): Wechselliste der laufenden Saison; `ursprung: "neu"` = das Spiel wurde als Lohnklassen-Spiel angelegt. */
  lohnKlassen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** DRAFT_GEHALT_RAHMEN (21.12., lib/resolve/draft-gehalt-rahmen.ts): Gehaltsrahmen im Startdraft, nur neue Spiele (`ursprung`). */
  /** VORSTAND_REGLER (21.12., lib/resolve/vorstand-regler.ts): Draft 100 % Freigabe, Umschichten 2:1 mit Bestaetigung; nur neue Spiele. */
  vorstandRegler?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  draftGehaltRahmen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** DRAFT_GEHALT_BODEN (22.12., lib/resolve/draft-gehalt-boden.ts): in Saison 1 ist das Gehaltsbudget nach dem Draft mindestens so hoch wie die Draft-Gehaelter; nur neue Spiele. */
  draftGehaltBoden?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** Der Stand je Team beim Ende des Startdrafts (C Jahresgehalt): Gehaelter und Zuschlag fuer fehlende Kaderplaetze (`lib/finance/draft-gehalt-boden.ts`). */
  draftGehaltBodenStand?: { seasonId: string; teams: Record<string, { gehalt: number; spielraum: number; umschichtung: number; abloesen?: number }> } | null;
  /** DRAFT_GELD (21.12., lib/resolve/draft-geld.ts): mehr Gehaltsrahmen unserer Ligen im Startdraft, nur neue Spiele (`ursprung`). */
  draftGeld?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** AUSLAND_KADER (21.12., lib/resolve/ausland-kader.ts): Zielkader der Auslandsklubs je Gebiet und Liga, Hoechstkader 18, nur neue Spiele (`ursprung`). */
  auslandKader?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** KADER_NACH_BEDARF (22.12., lib/resolve/kader-nach-bedarf.ts): Auslandsklubs nehmen nur bei Bedarf auf, nur neue Spiele (`ursprung`). */
  kaderNachBedarf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** LOHN_UNTEN (21.12., lib/resolve/lohn-unten.ts): Wechselliste der laufenden Saison, nur neue Spiele. */
  lohnUnten?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** GEBAEUDE_UEBERSCHUSS (21.12., lib/resolve/gebaeude-ueberschuss.ts): Wechselliste der laufenden Saison, nur neue Spiele; KI baut Rendite-Gebaeude aus dem Ueberschuss. */
  gebaeudeUeberschuss?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /** GEBAEUDE_ARTEN (21.12., lib/resolve/gebaeude-arten.ts): Wechselliste der laufenden Saison, nur neue Spiele; Fanshop wird Fanartikel-Gebaeude (kleine Rendite, Fan-Faktor), Marketing-Zentrale ist baubar. */
  gebaeudeArten?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /**
   * LOHNNIVEAU JE LEISTUNGSKLASSE (20.12., lib/contracts/gehaltskurve.ts, Stempel `lohnKlassen`): das Buch der vier Klassen-Niveaus (schwach bis stark, Mittel 1).
   * `saison` = die Saison, an deren Ende zuletzt nachgezogen wurde (je Saison genau einmal). Fehlt es, gilt der Start (die heutige Gehaltskurve).
   */
  lohnNiveau?: { saison: string; niveau: [number, number, number, number]; druck?: [number, number, number, number]; /** Allgemeine Lohnhoehe (weicher Regler, Start 1); fehlt = 1. */ hoehe?: number; /** Signal der Hoehe in dieser Messung: Anteil Klubs mit Kader unter 12 minus Anteil ab 15 (Kontrolle). */ hoeheSignal?: number; /** Lohnhoehe der vier Kontinente (Stempel `lohnGebiet`); Olympiade steht in `hoehe`. Fehlt = 1. */ hoeheGebiet?: { AUR: number; SOL: number; BRU: number; VES: number }; /** Kontrolle (Stempel `lohnGebiet`): Abstand der Kader zum Soll und Anteil Klubs im Minus je Gebiet. */ gebietAbstand?: Record<string, number>; gebietNot?: Record<string, number>; /** STAR_LOHN: Niveau stammt aus der Rechnung mit der Regel. */ starLohn?: true } | null;
  /** MARKTWERT_MODELL (21.12., lib/resolve/marktwert-modell.ts): Wechselliste der laufenden Saison; `ursprung: "neu"` = das Spiel wurde als Marktwert-Modell-Spiel angelegt. */
  marktwertModell?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu" } | null;
  /**
   * MARKTWERT-BUCH (21.12., lib/marktwert/marktwert-spielstand.ts, Stempel `marktwertModell`): der gezeigte Marktwert je Spieler (`[gezeigt, Ziel, Staerke zu Saisonbeginn, Staerke zu
   * Beginn der Vorsaison]`), je Spieltag einmal fortgeschrieben. Fehlt es (alt), gilt der Leistungswert `player.marketValue`.
   */
  marktwertBuch?: { saison: string; tag: number; letzter?: string | null; werte: Record<string, [number, number, number, number | null]>; tage?: number[]; verlauf?: Record<string, number[]> } | null;
  /** LIGAGELD (20.12., lib/resolve/ligageld.ts): Wechselliste der laufenden Saison. */
  ligageld?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" | "wertung" | "laufend" }>; ursprung?: "neu" | "wertung" | "laufend" } | null;
  /** TDM_ROLLEN_AUFSTELLUNG (20.12., lib/resolve/tdm-rollen-aufstellung.ts): Wechselliste der laufenden Saison. */
  tdmRollenAufstellung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** APRON_SCHARF (20.12., lib/resolve/apron-scharf.ts): Wechselliste der laufenden Saison. */
  apronScharf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** NOT_RESERVE (20.12., lib/resolve/not-reserve.ts): Wechselliste der laufenden Saison. */
  notReserve?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERTRAGSLOSE_ANGEBOT (20.12., lib/resolve/vertragslose-angebot.ts): Wechselliste der laufenden Saison. */
  vertragsloseAngebot?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_BUCHUNG (20.12., lib/resolve/ausland-buchung.ts): Wechselliste der laufenden Saison. */
  auslandBuchung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ZEITFAHREN_KONTAKT_NAEHE (20.12., lib/resolve/zeitfahren-kontakt-naehe.ts): Wechselliste der laufenden Saison. */
  zeitfahrenKontaktNaehe?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** APRON_REGEL (20.12., lib/resolve/apron-regel.ts): Wechselliste der laufenden Saison. */
  apronRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLAND_NIVEAU (20.12., lib/resolve/ausland-niveau.ts): Wechselliste der laufenden Saison. */
  auslandNiveau?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GEHALTS_MARKT (20.12., lib/resolve/gehalts-markt.ts): Wechselliste der laufenden Saison. */
  gehaltsMarkt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** WELT_BOERSE (20.12., lib/resolve/welt-boerse.ts): Wechselliste der laufenden Saison. */
  weltBoerse?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SCHATTEN_WERTUNG (20.12., lib/resolve/schatten-wertung.ts): Wechselliste der laufenden Saison. */
  schattenWertung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VEREINSLOS_ABLOESE (20.12., lib/resolve/vereinslos-abloese.ts): Wechselliste der laufenden Saison. */
  vereinslosAbloese?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ENTWICKLUNGSPLAETZE (20.12., lib/resolve/entwicklungsplaetze.ts): Wechselliste der laufenden Saison. */
  entwicklungsplaetze?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SCHATTEN_BREMSE (20.12., lib/resolve/schatten-bremse.ts): Wechselliste der laufenden Saison. */
  schattenBremse?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ENTFALTUNG_EINSATZ (20.12., lib/resolve/entfaltung-einsatz.ts): Wechselliste der laufenden Saison. */
  entfaltungEinsatz?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GELD_KREISLAUF (20.12., lib/resolve/geld-kreislauf.ts): Wechselliste der laufenden Saison. */
  geldKreislauf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_LORE_MARKT (20.12., lib/resolve/ki-lore-markt.ts): Wechselliste der laufenden Saison. */
  kiLoreMarkt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_DRAFT_TABELLE (20.12., lib/resolve/ki-draft-tabelle.ts): Wechselliste der laufenden Saison. */
  kiDraftTabelle?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ANGEBOT_VORGANG (20.12., lib/resolve/angebot-vorgang.ts): Wechselliste der laufenden Saison. */
  angebotVorgang?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VORSTAND_FENSTER_TOPF (20.12., lib/resolve/vorstand-fenster-topf.ts): Wechselliste der laufenden Saison. */
  vorstandFensterTopf?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUSLANDS_PREIS (20.12., lib/resolve/auslands-preis.ts): Wechselliste der laufenden Saison. */
  auslandsPreis?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** MARKT_PREIS_GLEICH (20.12., lib/resolve/markt-preis-gleich.ts): Wechselliste der laufenden Saison. */
  marktPreisGleich?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ZEITFAHREN_ETAPPEN_PROFIL (19.12., lib/resolve/zeitfahren-etappen-profil.ts): Wechselliste der laufenden Saison. */
  zeitfahrenEtappenProfil?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_DRAFT_LORE (20.12., lib/resolve/ki-draft-lore.ts): Wechselliste der laufenden Saison. */
  kiDraftLore?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GEHALTS_MODELL (19.12., lib/resolve/gehalts-modell.ts): Wechselliste der laufenden Saison. */
  gehaltsModell?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "lage" }> } | null;
  /** SCHATTEN_HANDSCHRIFT (20.12., lib/resolve/schatten-handschrift.ts): Wechselliste der laufenden Saison. */
  schattenHandschrift?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** LAUFZEIT_TENDENZ (20.12., lib/resolve/laufzeit-tendenz.ts): Wechselliste der laufenden Saison. */
  laufzeitTendenz?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** BASKETBALL_REBOUND (19.12., lib/resolve/basketball-rebound.ts): Wechselliste der laufenden Saison. */
  basketballRebound?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STAFFEL_STRECKE (20.12., lib/resolve/staffel-strecke.ts): Wechselliste der laufenden Saison; Gelaende-Rundkurs der Grossen Staffel. */
  staffelStrecke?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "gelaende" }> } | null;
  /** ZEITFAHREN_ETAPPEN_LAENGE (20.12., lib/resolve/zeitfahren-etappen-laenge.ts): Wechselliste der laufenden Saison. */
  zeitfahrenEtappenLaenge?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ALTER_REGEL (19.12., lib/resolve/alter-regel.ts, Konzept alter/konzept.md): Wechselliste der laufenden Saison. */
  alterRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STÄRKE-ANKER (20.12., lib/resolve/staerke-anker.ts): einmal gemessener Maßstab der Anzeige „Stärke“ (Mitte aller Spieler = 60). Ohne `knoten`: Bester = 100, linear. Mit `knoten` (21.12.): gestreckt, Rohwerte an neun Stellen der Welt. Nur Anzeige. */
  staerkeAnker?: { gemessenIn: string | null; median: number; best: number; anzahl: number; knoten?: number[] } | null;
  /** AUSLANDSANGEBOTE an unsere Teams (T5 bis T7, 19.12., lib/schatten/auslands-angebote.ts); nur mit Stempel `auslandsAngebote` „neu“. */
  auslandsAngebotListe?: import("@/lib/schatten/schatten-typen").AuslandsAngebotRecord[];
  /** AUSLANDS_ANGEBOTE (19.12., lib/resolve/auslands-angebote.ts): Wechselliste der laufenden Saison. */
  auslandsAngebote?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ABLOESE_BRACKET (19.12., lib/resolve/abloese-bracket.ts): Wechselliste der laufenden Saison. */
  abloeseBracket?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SPIELERVERMITTLER (19.12., lib/resolve/spielervermittler.ts): Wechselliste der laufenden Saison. */
  spielervermittler?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SCHATTEN_WELT (19.12., lib/resolve/schatten-welt.ts): Wechselliste der laufenden Saison. */
  schattenWelt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SCOUT_TRUPP (19.12., lib/resolve/scout-trupp.ts): Wechselliste der laufenden Saison. */
  scoutTrupp?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** HANDGELD_REGEL (19.12., lib/resolve/handgeld-regel.ts): Wechselliste der laufenden Saison. */
  handgeldRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** Letzter Fehler im Scouting-Lauf des Spieltagsabschlusses (19.12.): `null`/fehlt = der letzte Lauf war in Ordnung. Nur Anzeige, keine Wertung. */
  scoutLetzterFehler?: { matchdayId: string; meldung: string; zeit: string } | null;
  /** KI_VORMERKEN (19.12., lib/resolve/ki-vormerken.ts): Wechselliste der laufenden Saison. */
  kiVormerken?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TRANSFER_IMMER (19.12., lib/resolve/transfer-immer.ts): Wechselliste der laufenden Saison. */
  transferImmer?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** AUFSTIEG_PLAYOFF (19.12., lib/resolve/aufstieg-playoff.ts): Wechselliste der laufenden Saison. */
  aufstiegPlayoff?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TRANSFERLISTE_REGEL (19.12., lib/resolve/transferliste-regel.ts): Wechselliste der laufenden Saison. */
  transferlisteRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KAEUFER_VERFUEGBARKEIT (19.12., lib/resolve/kaeufer-verfuegbarkeit.ts): Wechselliste der laufenden Saison. */
  kaeuferVerfuegbarkeit?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERLAENGERUNG_LEISTUNG (19.12., lib/resolve/verlaengerung-leistung.ts): Wechselliste der laufenden Saison. */
  verlaengerungLeistung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** FORDERUNG_AUFSCHLAG (19.12., lib/resolve/forderung-aufschlag.ts): Wechselliste der laufenden Saison. */
  forderungAufschlag?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GEHALTSKURVE (19.12., lib/resolve/gehaltskurve.ts): Wechselliste der laufenden Saison. */
  gehaltskurve?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VERHANDLUNG_REGEL (18.12., lib/resolve/verhandlung-regel.ts): Wechselliste der laufenden Saison. */
  /** ABLOESE_MODELL (19.12., lib/resolve/abloese-modell.ts): Wechselliste der laufenden Saison. */
  abloeseModell?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KAEUFER_GEBOT (19.12., lib/resolve/kaeufer-gebot.ts): Wechselliste der laufenden Saison (Standard alt, wirkt nur mit verhandlungRegel neu). */
  kaeuferGebot?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KB1a (19.12., lib/ai/kaeufer-gebot.ts): die Gebote der KI-Teams des letzten Fenster-/Spieltagsabschlusses (nur mit Stempel kaeuferGebot neu). */
  /**
   * GEHALTSMARKT, Lernen am Markt (20.12., `lib/contracts/gehalts-markt-spielstand.ts`): Faktor der Gehaltsforderung je Vertragslosem (Spieler-ID), der von Fenster zu Fenster
   * weich zur besten wirklichen Zahlungsbereitschaft der KI-Klubs sinkt. Nur gefüllt mit aktivem Stempel `gehaltsMarkt`; fehlt ein Spieler, startet er bei `1 + Startaufschlag`.
   */
  marktForderung?: { seasonId: string; fenster: number; stand: Record<string, number> } | null;
  /**
   * VERTRAGSLOSE BIETEN SICH SELBST AN (20.12., `lib/contracts/selbstangebot-spielstand.ts`, Stempel `vertragsloseAngebot`): Buch der Vertragslosen. `fenster` zaehlt die Fensterenden,
   * `frei` je Spieler die Fenster seit dem Freiwerden, `gescheitert` die misslungenen Einigungen, `anbieter` wer sich gerade anbietet (Gehaltsabschlag fuer Auslandsklubs),
   * `liste` die Angebote dieses Fensters an unsere Teams (Quelle der Postfach-Meldungen).
   */
  selbstAngebote?: {
    seasonId: string;
    fenster: number;
    frei: Record<string, number>;
    gescheitert: Record<string, number>;
    anbieter: Record<string, { grund: "ohne_angebot" | "einigung_gescheitert"; abschlag: number }>;
    liste: Array<{
      id: string;
      playerId: string;
      teamId: string;
      fenster: number;
      grund: "ohne_angebot" | "einigung_gescheitert";
      passung: number;
      marktwert: number;
      forderungNormal: number;
      forderungJetzt: number;
    }>;
  } | null;
  kiGebote?: { seasonId: string; matchdayId: string | null; gebote: KiGebot[]; verloren: number; gelegenheitTeams?: string[] } | null;
  verhandlungRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TRANSFER_WECHSEL (19.12., lib/resolve/transfer-wechsel.ts): Wechselliste der laufenden Saison. */
  transferWechsel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SCOUT_TEMPO (18.12., lib/resolve/scout-tempo.ts): Wechselliste der laufenden Saison. */
  scoutTempo?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" | "schnell" }> } | null;
  /** ARCHIV_SAISONS (19.12., lib/resolve/archiv-saisons.ts): Wechselliste der laufenden Saison. */
  archivSaisons?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ARENA_START (18.12., lib/resolve/arena-start.ts): Wechselliste der laufenden Saison. */
  arenaStart?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TRANSFER_MITTE (18.12., lib/resolve/transfer-mitte.ts): Wechselliste der laufenden Saison. */
  transferMitte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * VERKAUF VORMERKEN (18.12., lib/market/verkauf-vormerkung.ts, Stempel `transferMitte`): Spieler, die ein Team ausserhalb eines
   * Transferfensters abgeben will. Sie bleiben im Kader (und spielen), bis das naechste Fenster (Saisonmitte oder Saisonende) offen ist;
   * dann wird zum Wert DIESES Zeitpunkts verkauft. Zuruecknehmbar. Je Team getrennt.
   */
  verkaufVormerkungen?: Array<{
    id: string;
    teamId: string;
    /** Kader-Eintrag (`rosters[].id`), nicht die Spieler-ID. */
    activePlayerId: string;
    playerId: string;
    seasonId: string;
    vorgemerktAm: string | null;
    /** Marktwert zum Zeitpunkt des Vormerkens, nur fuer die Anzeige „Wert damals“. */
    marktwertDamals: number | null;
    /**
     * SPIELERVERMITTLER (19.12., lib/market/spielervermittler.ts, Stempel `spielervermittler`): gesetzt = der Vermittler sucht im naechsten Fenster
     * ein ECHTES KI-Team, das den Spieler nimmt (Bedarf und Geld). Kein garantierter Verkauf: findet sich keins, bleibt der Spieler.
     * Die Felder sind die Spanne zum Zeitpunkt des Beauftragens (Anzeige); gerechnet wird im Fenster mit dem dann gueltigen Marktwert.
     */
    vermittler?: {
      /** Wen der Vermittler zuletzt gefragt hat und woran es lag (lib/ai/kaeufer-gebot.ts). */
      umfrage?: { gefragt: number; ohneBedarf: number; ohneGeld: number; zuTeuer?: number; kaderVoll?: number; klubNein?: number; spielerNein?: number; keinGeldFrei?: number; sonstNein?: number } | null;
      /** VERMITTLER_BIETER (27.12.): darunter verkauft er nicht; die Klubs überbieten sich. Fehlt bei Aufträgen ohne die Regel (alter Weg). */
      mindestPreis?: number | null;
      mwFix: number;
      faktorMin: number;
      faktorMax: number;
      preisMin: number;
      preisMax: number;
      quelle: "mensch" | "ki";
      /** Angebote, die der Vermittler SCHON VOR dem Fenster geholt hat (innerhalb eines Spieltags nach dem Beauftragen, danach je Spieltagsabschluss neu); echte KI-Teams mit Bedarf und Geld, beste zuerst. */
      angebote?: Array<{ teamId: string; preis: number; /** VERKAUFSWEGE: was der Klub hoechstens zahlt (Grundlage zum Nachverhandeln). */ zb?: number; /** Klub im Ausland (dann ist `teamId` dessen Kennung). */ ausland?: string }>;
      /** VERKAUFSWEGE: Chance bis zum naechsten Fenster zum Zeitpunkt der letzten Suche (0 bis 1). */
      chance?: number | null;
      /** Spieltag der letzten Suche (Anzeige „geprueft am“). */
      geprueftAm?: string | null;
    } | null;
  }>;
  /**
   * TRANSFERLISTE (19.12., lib/market/transferliste.ts, Stempel `transferlisteRegel`, Konzept 8b): Spieler, die ein Team abgeben will. Kein
   * Sofort-Verkauf; verkauft wird weiter im Fenster. ohne Grenze, Mensch mit freiwilligem Wunschpreis (22.12.), je Team
   * getrennt, jederzeit setz- und entfernbar. Die KI traegt im Spieltagsabschluss ein (nie beim Klick). Eintraege ohne passenden Kaderplatz zaehlen nicht (werden still verworfen).
   */
  transferliste?: Array<{
    id: string;
    teamId: string;
    /** Kader-Eintrag (`rosters[].id`), nicht die Spieler-ID. */
    activePlayerId: string;
    playerId: string;
    seasonId: string;
    /** Spieltag, an dem der Eintrag gesetzt wurde (Datum der Liste). */
    seit: string | null;
    quelle: "mensch" | "ki";
    /** Nur bei KI-Eintraegen: warum (fuer den Hover). */
    grund?: "ueberzaehlig" | "letztes-jahr" | "leistung" | "gehalt" | "geld" | "hoch-im-kurs" | "ersatz" | "fehlkauf" | "star-verkauf" | null;
    /** KI_MARKT_LISTE: wie dringend der Klub ihn los sein will (0 bis 1); nur KI-Eintraege. */
    drang?: number | null;
    /** KI_MARKT_LISTE: Chance, dass der Vermittler einen Kaeufer findet (`verkaufs-chance.ts`), beim Listen gerechnet; nur unsere KI-Klubs. */
    chance?: number | null;
    /** WUNSCHPREIS (22.12., freiwillig, C): so viel Abloese will der Manager haben. Ohne Wert: „Preis offen“, die Bieter schaetzen selbst. */
    wunschpreis?: number | null;
  }> | null;
  /**
   * ANGEBOTE ZWISCHEN TEAMS (20.12., lib/market/angebot-vorgang.ts, Stempel `angebotVorgang`): ein Team bietet fuer einen Spieler MIT Vertrag
   * bei einem anderen Team. Die Verkaeufer-KI antwortet im Spieltagsabschluss (Annahme, Gegenforderung, Absage, ohne Wuerfel), ein Mensch als
   * Verkaeufer im Postfach. Ausgefuehrt wird nur im offenen Fenster (kein Sofort, kein Abschlag). Der Betrag ist im Budget des Kaeufers reserviert.
   */
  angebote?: AngebotVorgangRecord[];
  /** Fenster zum Saisonwechsel: der Hintergrundlauf ist angestossen und noch nicht gebucht (`lib/season/wechsel-fenster-lauf.ts`). */
  wechselFensterLauf?: { seasonId: string; anlaeufe: number } | null;
  /**
   * KAUF VORMERKEN (18.12., lib/market/kauf-vormerkung.ts, Stempel `transferMitte`): freie Spieler, die ein Team im Fenster zur Saisonmitte
   * holen will. Der Kauf laeuft erst, wenn dieses Fenster offen ist, zum Preis DIESES Zeitpunkts mit den Standard-Konditionen; geht er dann
   * nicht (Spieler weg, Kasse, Kader voll), faellt die Vormerkung mit einer Zeile im Verlauf weg. Je Team getrennt, zuruecknehmbar.
   */
  kaufVormerkungen?: Array<{
    id: string;
    teamId: string;
    playerId: string;
    seasonId: string;
    vorgemerktAm: string | null;
    /** Marktwert beim Vormerken, nur fuer die Anzeige „Wert damals“. */
    marktwertDamals: number | null;
    /** TRANSFER_IMMER (19.12.): im Budget reservierter Betrag (Preisschaetzung beim Vormerken, C); gebucht wird erst bei der Ausfuehrung. */
    reserviert?: number | null;
    /** KI_VORMERKEN (19.12.): `"ki"` = vom KI-Team im Spieltagsabschluss vorgemerkt (lib/ai/ki-vormerken.ts); fehlt = Mensch. */
    quelle?: "ki";
    /** ENTWICKLUNGSPLAETZE (20.12., lib/ai/ki-entwicklungsplaetze.ts): `"entwicklung"` = junger Spieler (bis 23) fuer einen Entwicklungsplatz; bleibt ohne Merklisten-Eintrag bestehen. */
    zweck?: "entwicklung";
    /** KAUF_ZUSAGE (22.12., lib/market/kauf-zusage.ts): verhandelte Einigung. Der Spieler ist vergeben und kommt zu GENAU diesen Konditionen. */
    zusage?: KaufZusageKonditionen;
    /** ABSCHLUSS_BESTAETIGUNG (22.12., lib/market/abschluss-bestaetigung.ts): einig, aber noch nicht bestaetigt. */
    bestaetigung?: "offen";
    /** ABSCHLUSS_BESTAETIGUNG: wann der bestaetigte Wechsel kommt. „sofort“ = beim Akzeptieren (offenes Fenster oder Vertragslose sofort). */
    wann?: "sofort" | "fenster";
  }>;
  /**
   * VERLAENGERUNG VORMERKEN (19.12., lib/contracts/verlaengerung-vormerkung.ts, Stempel `transferImmer`): ein Vertrag, den ein Team verlaengern will, solange
   * die Verlaengerung noch zu ist (letzter Spieltag gespielt bis vor den Vertraegen des Saisonendes). Ausgefuehrt wird mit dem Schritt
   * `season_end_management`, nach der Vertragsalterung, zu den Standard-Konditionen des Vertragsdienstes. Je Team getrennt, zuruecknehmbar.
   */
  verlaengerungVormerkungen?: Array<{
    id: string;
    teamId: string;
    /** Kader-Eintrag (`rosters[].id`), nicht die Spieler-ID. */
    activePlayerId: string;
    playerId: string;
    seasonId: string;
    vorgemerktAm: string | null;
    /** Gewuenschte neue Laufzeit in Saisons (1 bis 5). */
    laufzeit: number;
  }>;
  /** KI_DRAFT_KLEIN_BUDGET (18.12., lib/resolve/ki-draft-klein-budget.ts): Wechselliste der laufenden Saison. */
  kiDraftKleinBudget?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * KI_DRAFT_CLAUDE-Hinweis (18.12., lib/draft/claude-draft.ts): der Monatsdeckel der Claude-Draftwahl ist erreicht; die KI-Teams draften
   * bis zum naechsten Monat mit der Code-KI. Das Postfach der Menschen zeigt es einmal je Monat (`inbox-ki-draft-claude.ts`).
   */
  kiDraftClaudeHinweis?: { art: "deckel"; monat: string; ausgegebenUsd: number; deckelUsd: number; gesetztAm: string } | null;
  /** KI_DRAFT_CLAUDE (18.12., lib/resolve/ki-draft-claude.ts): Wechselliste der laufenden Saison; Standard alt (aus). */
  kiDraftClaude?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** START_VERTRAUEN (18.12., lib/resolve/start-vertrauen.ts): Wechselliste der laufenden Saison. */
  startVertrauen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SHOWCASE_REGEL (18.12., lib/resolve/showcase-regel.ts): Wechselliste der laufenden Saison. */
  showcaseRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STAFFEL_FORMAT (18.12., lib/resolve/staffel-format.ts): Wechselliste der laufenden Saison; "gross" = ein Rennen je Liga mit 16 Teams, Standard "alt". */
  staffelFormat?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "gross" }> } | null;
  /** KI_DRAFT_STORY (18.12., lib/resolve/ki-draft-story.ts): Wechselliste der laufenden Saison. */
  kiDraftStory?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** PUSTE_REGEL (18.12., lib/resolve/puste-regel.ts): Wechselliste der laufenden Saison; Standard alt (aus), Schalter OLY_PUSTE. */
  pusteRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TAKESHI_POOL (18.12., lib/resolve/takeshi-pool.ts): Wechselliste der laufenden Saison; "alt" = heutiges Takeshi (Standard), "pool" = Pool-Disziplin. */
  takeshiPool?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "pool" }> } | null;
  /** KI_MINDESTKADER (18.12., lib/resolve/ki-mindestkader.ts): Wechselliste der laufenden Saison. */
  kiMindestkader?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KI_KREDIT_ANFRAGE (18.12., lib/resolve/ki-kredit-anfrage.ts): Wechselliste der laufenden Saison. */
  kiKreditAnfrage?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SCHUB_DUELL_REGEL (18.12., lib/resolve/schub-duell-regel.ts): Wechselliste der laufenden Saison (Standard alt = aus). */
  schubDuellRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KAMPF_LEICHT (16.12., lib/resolve/kampf-leicht.ts): Wechselliste der laufenden Saison. */
  kampfLeicht?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** FORMKARTEN_STAERKE (16.12., lib/resolve/formkarten-staerke.ts): Wechselliste der laufenden Saison. */
  formkartenStaerke?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** PERSOENLICHKEITS_REGEL (16.12., lib/resolve/persoenlichkeits-regel.ts): Wechselliste der laufenden Saison. */
  persoenlichkeitsRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * SPIELER_BEZIEHUNGEN_REGEL (15.12., lib/resolve/spieler-beziehungen-regel.ts): Wechselliste der laufenden Saison; Server-Standard alt (aus),
   * Rueckweg OLY_SPIELER_BEZIEHUNGEN=alt, Notbremse aus-sofort.
   */
  spielerBeziehungenRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** KLUB_VERHAELTNIS (23.12., lib/resolve/klub-verhaeltnis.ts): Wechselliste der laufenden Saison; nur neue Spiele. `aus` = Server-Rueckweg, Anzeige aus. */
  klubVerhaeltnis?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }>; ursprung?: "neu"; aus?: boolean } | null;
  /** KLUB-BUCH (23.12., lib/klub/klub-buch.ts): Verhaeltnis Spieler zu Klubs mit Tagebuch. Nur mit Stempel `klubVerhaeltnis`, keine Wirkung auf Geld. */
  klubBuch?: import("@/lib/klub/klub-buch").KlubBuch | null;
  /**
   * SPIELER-BEZIEHUNGEN (15.12., lib/beziehungen/spieler-beziehungen.ts): gerichtete Beziehung je Spielerpaar, -100..+100 aus laufendem Anteil und Narbe,
   * hoechstens 8 je Spieler. Nicht zu verwechseln mit `playerRelationshipEvents` (Spieler <-> Verein). Nur gebucht, wenn die Regel gilt; B1 ohne Wirkung.
   */
  /** LORE_BEZIEHUNGEN (23.12., lib/resolve/lore-beziehungen-regel.ts): einmalige Marke, dass die Startbeziehungen aus der Lore gebucht sind. */
  loreBeziehungen?: { seasonId: string | null; nachgetragen: boolean; quellen: string[] } | null;
  /** AUSWÄRTSREISEN (28.12., lib/reisen/, Teil `reisen`): eigene Wahlen, gebuchte Fahrten und Rückzahlungen aus dem Reisetopf. */
  reisen?: ReisenStand | null;
  spielerBeziehungen?: { version: 1; von: Record<string, Record<string, { laufend: number; narbe: number; begegnet?: boolean; seit?: string; gemeinsam?: number }>>; gebucht?: string[] } | null;
  /** SCHIRI_REGEL (15.12., lib/resolve/schiri-regel.ts): Wechselliste der laufenden Saison. */
  schiriRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * KARTENKONTO (16.12., lib/resolve/schiri-karten.ts): die Karten der Schiedsrichter (Gelb, Zeitstrafe, Rot) je Spieler, historisch (Karriere und je Saison), dazu die offenen
   * Gelben fuer die 5-Gelbe-Sperre und die Sperren (Rot = 1 Spieltag, 5 Gelbe = 1 Spieltag). Nur gebucht, wenn `schiriRegel` gilt. `gebucht` haelt Spieltag:Disziplin der laufenden Saison (Idempotenz).
   */
  kartenKonto?: {
    version: 1;
    spieler: Record<string, {
      karriere: { gelb: number; zeit: number; rot: number };
      saisons: Record<string, { gelb: number; zeit: number; rot: number }>;
      gelbOffen: number;
      gelbOffenSaisonId: string | null;
      sperren: number;
    }>;
    sperren: Array<{ spielerId: string; grund: "rot" | "gelb5" | "bestechung"; gebuchtSaisonId: string; gebuchtMatchdayId: string; sperreSaisonId: string | null; sperreMatchdayId: string | null }>;
    gebucht?: string[];
  } | null;
  /** JURY_REGEL (15.12., lib/resolve/jury-regel.ts): Wechselliste der laufenden Saison. */
  juryRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** FECHTEN_PLANKE (15.12., lib/resolve/fechten-planke.ts): Wechselliste der laufenden Saison; Server-Standard alt, Rueckweg OLY_FECHTEN_PLANKE=alt. */
  fechtenPlanke?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** STRECKEN_ABSCHNITTE (14.12., lib/resolve/strecken-abschnitte.ts): Wechselliste der laufenden Saison; Standard aus, Rueckweg OLY_STRECKEN_ABSCHNITTE=aus. */
  streckenAbschnitte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "aus" | "abschnitte" }> } | null;
  /** KI_VORSTAND_VERHANDLUNG (14.12., lib/resolve/ki-vorstand-verhandlung.ts): Wechselliste der laufenden Saison. */
  kiVorstandVerhandlung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ZEITFAHREN_RUNDFAHRT (14.12., lib/resolve/zeitfahren-rundfahrt.ts): Wechselliste der laufenden Saison; Standard aus, Rueckweg OLY_ZEITFAHREN_RUNDFAHRT=aus. */
  zeitfahrenRundfahrt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "aus" | "rundfahrt" }> } | null;
  /** DREI_PUNKTE (13.12., lib/resolve/drei-punkte.ts): Wechselliste der laufenden Saison. */
  dreiPunkte?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SCOUT_AUFTRAG_REGEL (13.12., lib/resolve/scout-auftrag-regel.ts): Wechselliste der laufenden Saison. */
  scoutAuftragRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VORSTAND_BAUFREIGABE (13.12., lib/resolve/vorstand-baufreigabe.ts): Wechselliste der laufenden Saison (Kassensturz und Bauen in der Saison; laufender Spielstand ab dem naechsten gewerteten Spieltag). */
  vorstandBaufreigabe?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** SAISON_ZUWACHS_DECKEL (13.12., lib/resolve/saison-zuwachs-deckel.ts): Wechselliste der laufenden Saison. */
  saisonZuwachsDeckel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TDM_FORMAT (13.12., lib/resolve/tdm-format.ts): Wechselliste der laufenden Saison. */
  tdmFormat?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VORSTAND_VERHANDLUNG (13.12., lib/resolve/vorstand-verhandlung.ts): Wechselliste der laufenden Saison. */
  vorstandVerhandlung?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** ARENA_KERN (13.12., lib/resolve/arena-kern.ts): Wechselliste der laufenden Saison. */
  arenaKern?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** BAHN_KONTAKT (13.12., lib/resolve/bahn-kontakt.ts): Wechselliste der laufenden Saison. */
  bahnKontakt?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** VORSTAND_GESPRAECH_REGEL (13.12., lib/resolve/vorstand-gespraech-regel.ts): Wechselliste der laufenden Saison. */
  vorstandGespraechRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** BUDGET_HEBEL (13.12., lib/resolve/budget-hebel.ts): Wechselliste der laufenden Saison. */
  budgetHebel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * KAPITAENS-PROFIL (07.12., lib/resolve/kapitaens-profil.ts, docs/design/kapitaen-bau-07-12.md): welche Regel der Saison-Kapitaen
   * dieser Saison rechnet. "profil" = acht Wirkungen (Rueckhalt ... Haerte), "alt" = Fuehrungswert-Formel. Gesetzt beim Anlegen und
   * beim Saisonwechsel; ein laufender Spielstand bekommt beim Laden "alt" fuer die laufende Saison.
   */
  kapitaensProfil?: { seasonId: string; regel: "profil" | "alt" } | null;
  /** KAPITAENS-BILANZ (07.12.): gebuchte Kapitaens-Wirkungen je Spieltag, Team und Seite (nur Anzeige, `KapitaensBilanzEintrag`). */
  kapitaensBilanz?: KapitaensBilanzEintrag[] | null;
  /** TRAININGS_WUNSCH (07.12., lib/resolve/trainings-wunsch.ts): Wechselliste der laufenden Saison. */
  trainingsWunsch?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** GAST_RUECKFALL (07.12., lib/resolve/gast-rueckfall.ts): Wechselliste der laufenden Saison. */
  gastRueckfall?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * LAUFENDE GEBAEUDE-BAUTEN je Team und Gebaeude (07.12., `lib/facilities/facility-bauzeit.ts`). Die Stufe im Bestand (`teamFacilities`) bleibt
   * bis zur Fertigstellung die alte; der Eintrag verschwindet beim Buchen des Spieltags, an dem die Bauzeit ablaeuft. Laeuft ueber den Saisonwechsel weiter.
   */
  gebaeudeBauten?: Record<
    string,
    Partial<
      Record<
        string,
        {
          facilityId: string;
          vonStufe: number;
          zielStufe: number;
          bauzeit: number;
          startPos: number;
          fertigPos: number;
          kosten: number;
          variante?: string | null;
          gestartetAm: string;
        }
      >
    >
  >;
  /** BAUZEIT_REGEL (07.12., lib/resolve/bauzeit-regel.ts): Wechselliste der laufenden Saison. */
  bauzeitRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** TRANSFER_BILANZ_REGEL (07.12., lib/resolve/transfer-bilanz-regel.ts): Wechselliste der laufenden Saison. */
  transferBilanzRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * TRANSFER-BILANZ (07.12., lib/board/transfer-bilanz.ts): die beim Kauf eingefrorene Erwartung je Neuzugang der laufenden Saison.
   * Schluessel `${seasonId}|${teamId}|${playerId}`; Eintraege anderer Saisons fallen beim naechsten Schreiben weg.
   */
  transferErwartungen?: Record<string, TransferErwartungRecord>;
  /** TRANSFER-BILANZ: die gebuchten Bilanzen je Team, Saison und Anlass (Halbzeit, Ende). Eine Quelle fuer Seite, Meldung, Karte und Vertrauen. */
  transferBilanzen?: TransferBilanzRecord[];
  /** RUHM_REGEL (05.12., lib/resolve/ruhm-regel.ts): Wechselliste der laufenden Saison. */
  ruhmRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * FORMKARTEN-REGEL DIESER SAISON (22.11., lib/resolve/formkarten-regel.ts): "plusminus" (Gegenfarbe, Kartenwerte 2/4/6/8)
   * oder "alt" (18.11.). Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel; gilt fuer die ganze Saison.
   */
  formkartenRegel?: { seasonId: string; regel: "alt" | "plusminus" } | null;
  /**
   * SPONSOR-REGEL DIESER SAISON (24.11., lib/resolve/sponsor-regel.ts): "topf" (Liga-Topf, Grundbetrag nach Erwartungsrang, Leistungsteil,
   * Farb-Partner) oder "alt". Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel; haelt auch den am Stichtag eingefrorenen Topf.
   */
  sponsorRegel?: SponsorRegelStempel | null;
  /**
   * ENTWICKLUNGSREGEL DIESER SAISON (22.11., lib/resolve/entwicklung-regel.ts): "neu" (PP-Faktor auf das Training, Ertragskurve,
   * Verfall, mittelwertneutrale Potentialdrift) oder "alt". Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel.
   */
  entwicklungsRegel?: { seasonId: string; regel: "alt" | "neu" | "neu2" | "neu3" | "neu4" | "neu5" | "neu6" | "neu7" | "neu8" } | null;
  /**
   * TRAININGSVORLIEBEN DIESER SAISON (22.11., lib/resolve/trainings-vorlieben.ts): "v1" = zwei Lieblings-Disziplinen (Training x1,15, Moral +3) und eine
   * ungeliebte (x0,80, Moral -6) je Spieler gelten; "aus" = nichts davon. Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel, nie mitten in der Saison.
   */
  trainingsVorlieben?: { seasonId: string; regel: "aus" | "v1" } | null;
  /**
   * FORM-REGEL DIESER SAISON (28.11., lib/resolve/form-regel.ts, docs/design/form-last-kadergroesse-28-11.md): "v2" = Leistung gegen die
   * Erwartung NACH Regression zur Mitte und Verletzungsabzug einmal je Verletzung; "v1" = wie bis 28.11. Gesetzt beim Anlegen eines Spiels
   * und beim Saisonwechsel, nie mitten in der Saison.
   */
  formRegel?: { seasonId: string; regel: "v1" | "v2" } | null;
  /**
   * MARKETING-REGEL DIESER SAISON (22.11., lib/marketing/marketing-regel.ts): "an" = Werbegeld, Team-Anteil, Teammarke und Moral-Zuschlag
   * gelten; "aus" = nichts davon. Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel, nie mitten in der Saison. Dazu die Fanfarbe
   * je Team (vier Zahlen, driftet beim Saisonwechsel), ihr Verlauf und der Verlaufstext je Saisonwechsel.
   */
  marketingRegel?: {
    seasonId: string;
    regel: "an" | "aus";
    fanfarbe?: Record<string, [number, number, number, number]>;
    verlauf?: Record<string, Array<{ seasonId: string; farbe: [number, number, number, number]; grund: string }>>;
    /** Teamerfolg der VORSAISON je Team, beim Saisonwechsel aus dem Snapshot geschrieben (Browser ohne Snapshots rechnet damit gleich). */
    teamErfolg?: Record<string, { punkte: number; grund: string; stufe: "verfehlt" | "erreicht" | "titel" | "keiner" }>;
    /** Teammarke je Liga zur Haelfte gleich, zur Haelfte nach Fanbasis × Beliebtheit (24.12., `lib/marketing/teammarke-fans.ts`); fehlt = nach Budget-Rang. */
    teammarke?: "fans";
    /** Spiegel der Notbremse `OLY_TEAMMARKE=alt-sofort`, vom Server beim naechsten Buchen gesetzt. */
    teammarkeNotbremse?: boolean;
    /** Spiegel der Notbremse `OLY_MARKETING=aus-sofort`, vom Server beim naechsten Buchen gesetzt: ab dann buchen/wirken keine neuen Anteile, Gebuchtes bleibt. */
    notbremse?: boolean;
    /**
     * WERBEKLAUSEL + AUSHAENGESCHILD (23.11., docs/design/werbeklausel-aushaengeschild-23-11.md): "klausel-v2" = Klausel je Vertrag mit Gehaltswirkung und
     * Sicherheitsnetz je Stufe, Aushaengeschild mit Sperre und KI-Wahl nach Zusatzertrag. Fehlt = Regel von 22.11. (Klausel immer Standard).
     * Gesetzt wie die Regel selbst nur beim Anlegen und beim Saisonwechsel.
     */
    version?: "klausel-v2";
    /** Obergrenze des Team-Anteils in % (28.11.: 70). Fehlt = Stempel aus der Zeit davor, Grenze 65 bis zum naechsten Saisonwechsel. */
    teamAnteilMax?: number;
    /** STAR-KURVE (22.12., nur neue Spiele): Werbegeld folgt der Staerke, Netz 32/35/38 %, Team-Deckel weich. Fehlt = Kurve vom 22.11. */
    werbeKurve?: "star";
    /** Notbremse `OLY_WERBE_KURVE=alt-sofort`, von der Buchung gespiegelt: die Saison rechnet mit der alten Kurve. */
    werbeKurveNotbremse?: boolean;
    /** Aushaengeschild der VORSAISON je Team (Spieler-Id), beim Saisonwechsel geschrieben: zweimal derselbe in Folge laesst die Klasse in die Vorlieben der Fans wachsen. */
    gesichtVorsaison?: Record<string, string>;
    /** Gewachsene Fan-Vorliebe je Team: eine Klasse, die zu den „Fans moegen“ zaehlt (ein Zugang je Team, ein neuer ersetzt den frueheren). */
    klassenVorliebe?: Record<string, { klasse: string; seitSaisonId: string }>;
  } | null;
  /**
   * KREDIT-REGEL DIESER SAISON (22.11., lib/finance/kredit-raten.ts): "raten" = Zins und Tilgung der Kredite werden je Spieltag
   * gebucht (Ledger `spieltagFinanzen`); "saisonende" = wie bisher eine Jahresrate am Saisonende. Gesetzt beim Anlegen eines Spiels
   * und beim Saisonwechsel, nie mitten in der Saison. Ein bestehender Spielstand bekommt fuer die laufende Saison "saisonende".
   */
  kreditRegel?: { seasonId: string; regel: "raten" | "saisonende" } | null;
  /**
   * MARKETING-STAND JE TEAM (22.11., lib/marketing/marketing-team.ts): das eingefrorene Rechenergebnis der Saison. Nur der Server schreibt
   * ihn (`bucheSpieltagFinanzen`: erster Spieltag der Saison, neu bei geaendertem Kader-Hash). Seite, GuV-Prognose, Moral-Zuschlag und
   * Buchung lesen ihn; ohne Stand rechnet die Seite eine als "Vorschau" gekennzeichnete Zahl.
   */
  marketingStand?: Record<
    string,
    {
      seasonId: string;
      kaderHash: string;
      berechnetAmSpieltag: number;
      /** Teammarke nach Fans, fuer die Saison eingefroren (Stempel `teammarke: "fans"`). */
      teammarke?: number;
      /** Teammarke + Team-Anteile je Saison (Betrag fuer die Kasse). */
      ansKasse: number;
      /** Moral OHNE Werbe-Zuschlag je Spieler zum Stand der Berechnung (eingefroren). */
      moralOhne: Record<string, number | null>;
      /** Leistungsperzentil je Spieler zum Stand der Berechnung (eingefroren). */
      leistungPerz: Record<string, number>;
      /** Moral-Zuschlag je Spieler (nach Deckel). */
      moralZuschlag: Record<string, number>;
      /** Star-Kurve: Form-Faktor je Spieler und die Zahl der gewerteten Spieltage, zu denen er gehoert. */
      form?: Record<string, number>;
      formStand?: number;
    }
  > | null;
  /** Manager-Wahl des Aushaengeschilds je Team und Saison (optional; ohne Eintrag gilt die KI-Regel). */
  marketingAushaengeschild?: Record<string, { seasonId: string; playerId: string; /** true: bestaetigt, bis Saisonende gesperrt (23.11.). */ gesperrt?: boolean; von?: "mensch" | "ki" }> | null;
  /**
   * ARENA-REGEL DIESER SAISON (22.11., lib/arena/arena-regel.ts): "an" = Platzarten, Tickets, Dauerkarten, Ausbau von Hand; "aus" = das alte
   * Gebaeude "Arena Upgrade". Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel, nie mitten in der Saison.
   */
  arenaRegel?: ArenaRegelStempel | null;
  /** ARENA-STAND JE TEAM (22.11., lib/arena/arena-stand.ts): Plaetze, Fanbasis, Stimmung, Dauerkarten, Heimspiele. Nur der Server schreibt. */
  arena?: Record<string, ArenaTeamStand> | null;
  /**
   * MEDAILLEN-REGEL DIESER SAISON (22.11., lib/medaillen/medaillen-regel.ts): Disziplin-Medaillen und Farb-Meister am Saisonende, bezahlt aus
   * dem Rangpraemien-Topf. Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel.
   */
  medaillenRegel?: MedaillenRegelStempel | null;
  /** KAPITAEN-REGEL DER ARENA (28.11., lib/resolve/kapitaen-regel.ts): "an" = der Captain wirkt in arena-gebuchten Disziplinen. Gesetzt beim Anlegen und beim Saisonwechsel. */
  kapitaenRegel?: { seasonId: string; regel: "an" | "aus"; verletzung?: "halb" } | null;
  /** Nachgemessene Kapitäns-Faktoren je Spieltag (28.12., lib/resolve/kapitaen-faktoren.ts). */
  kapitaenFaktoren?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "fein" }> } | null;
  /**
   * FEIER-REGEL DER SAISON (29.11., lib/feier/feier-regel.ts): "an" = am Saisonende entstehen die Erinnerungsfotos und die Feier oeffnet
   * sich einmal je Manager von selbst. Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel.
   */
  feierRegel?: FeierRegelStempel | null;
  /**
   * Saisonende-Feier gesehen, je Besitzer (`ownerId`), nicht je Spielstand (29.11., lib/feier/feier-gesehen.ts): die Saison-Kennungen,
   * deren Feier sich fuer diesen Manager schon geoeffnet hat. Geschrieben ueber `/api/season/feier-gesehen`.
   */
  feierGesehen?: Record<string, string[]>;
  /** KI-KAUFRUNDEN vom Saisonwechsel (27.12., Spiele mit Kalender): Saison-Kennung, fuer die sie in der Preseason gelaufen sind. */
  kiNachholRunden?: string;
  /**
   * DIE WAND (27.12., Postseason Woche 2): je Team der Moment, den der Manager am großen Abend als schönsten gewählt hat. Nur
   * Erinnerung, ohne Wirkung. Geschrieben über `/api/saisonende/wand`.
   */
  saisonWand?: { seasonId: string; proTeam: Record<string, { playerId: string; disciplineId: string; matchdayId: string }> };
  /**
   * TUTORIAL-STAND je Besitzer (`ownerId`), nicht je Spielstand und nicht je Team (13.12., lib/tutorial/tutorial-stand.ts): Erste-Saison-Tour,
   * gesehene Seiten-Touren, „nie wieder zeigen“. Keine Spielregel, keine Wertung. Geschrieben ueber `/api/team-settings/tutorial`.
   */
  tutorialStand?: Record<string, import("@/lib/tutorial/tutorial-stand").TutorialStand>;
  /** DIE VERGABE der abgelaufenen Saison (Medaillen, Farb-Meister, Geld, Moral): wird am Saisonende gebucht und beim Wechsel ins Archiv-Stempel der neuen Saison uebernommen. */
  medaillenVergabe?: MedaillenVergabe | null;
  /** AWARDS-REGEL DIESER SAISON (29.11., lib/awards/awards-regel.ts): Spieler-Awards mit Stufen am Saisonende, Wirkung auf Moral und Werbewert. Gesetzt beim Anlegen und beim Saisonwechsel. */
  awardsRegel?: AwardsRegelStempel | null;
  /** DIE AWARD-VERGABE der laufenden Saison (29.11., lib/awards/awards-vergabe.ts): wird am Saisonende gebucht und beim Saisonabschluss ins Archiv (`SeasonSnapshotRecord.awardsVergabe`) kopiert. */
  awardsVergabe?: AwardsVergabe | null;
  /**
   * BASKETBALL-PUSTE-REGEL DIESER SAISON (22.11., lib/resolve/basketball-puste.ts): Wechselliste "alt"/"neu" je Spieltag,
   * gesetzt beim Laden. Gebuchte Spieltage behalten ihre Regel.
   */
  basketballPuste?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /**
   * BASKETBALL-REGEL "DEFENSE" DIESER SAISON (28.11., lib/resolve/basketball-regel.ts): Wechselliste "puste"/"defense";
   * neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Notbremse ab dem naechsten Spieltag.
   */
  basketballRegel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "puste" | "defense" | "rang" }> } | null;
  /**
   * HOCKEY-ROLLEN DIESER SAISON (28.11., lib/resolve/hockey-rollen.ts): Wechselliste "neu"/"rollen"; neues Spiel ab Saison 1,
   * laufender Spielstand ab dem naechsten Saisonwechsel, Notbremse ab dem naechsten Spieltag.
   */
  hockeyRollen?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "neu" | "rollen" }> } | null;
  /**
   * HOCKEY-MODUS DIESER SAISON (29.11., lib/resolve/hockey-modus.ts): Feldspiel oder Shootout je Saison aus dem Spielplan
   * (ab Saison 2 etwa jede zweite bis dritte Saison), Wertung Team-Score bzw. Solo-Duelle; Wechselliste fuer die Notbremse.
   */
  hockeyModus?: { seasonId: string; wechsel: Array<{ ab: string | null; modus: "feld" | "shootout" }>; wertung: "team" | "solo" } | null;
  /**
   * BREAKING-FORMAT DIESER SAISON (22.11., lib/resolve/breaking-format.ts): Wechselliste "gauntlet"/"tagteam" je Spieltag,
   * gesetzt beim Laden. Gebuchte Spieltage behalten ihr Format.
   */
  breakingFormat?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "gauntlet" | "tagteam" }> } | null;
  /**
   * WERTUNG "EIN MASS" DIESER SAISON (0b/0h, 28.11., lib/resolve/wertung-ein-mass.ts): Wechselliste "alt"/"neu" je Spieltag,
   * gesetzt beim Laden und Buchen. Gebuchte Spieltage behalten ihre Regel.
   */
  wertungEinMass?: { seasonId: string; wechsel: Array<{ ab: string | null; regel: "alt" | "neu" }> } | null;
  /** WERTUNGSMODUS TEAM / SOLO (28.11., lib/resolve/wertungs-modus.ts): Zuordnung je Disziplin fuer die Saison. */
  wertungsModi?: { seasonId: string; quelle: "saison" | "heute"; modi: Record<string, "team" | "solo"> } | null;
  /** KAMPF-REGEL TDM/MINI-DM (28.11., lib/resolve/kampf-regel.ts): Zielwahl und Laufwege der Gefechte, je Saison. */
  kampfRegel?: { seasonId: string; regel: "alt" | "neu" } | null;
  /** ZEITFAHREN-STRECKE (28.11., lib/resolve/zeitfahren-strecke.ts): lange Strecke und groesserer Startabstand, je Saison. */
  zeitfahrenStrecke?: { seasonId: string; regel: "alt" | "lang" | "dicht" } | null;
  /**
   * KADER-REGEL (29.11., lib/resolve/kader-regel.ts): Kadergroesse +2 (Pflichtkader 10, Team-Opt + 2, Maximum 16) und +40 C Startkasse je Team,
   * je Saison. `startkasseGebucht`: die +40 C sind schon in der Kasse (beim Anlegen im Startbudget, sonst zum Saisonwechsel).
   */
  kaderRegel?: { seasonId: string; version: "alt" | "plus2" | "plus4"; startkasseGebucht?: boolean } | null;
  /** TAKESHI-KURS (29.11., lib/resolve/takeshi-kurs.ts): laengerer Parcours mit mehr Fallen, je Saison. */
  takeshiKurs?: { seasonId: string; regel: "alt" | "lang" | "weit" } | null;
  /** CLIMBING-ROUTE (30.11., lib/resolve/climbing-route.ts): lange Route in drei Gebieten oder die eine Canyon-Wand, je Saison. */
  climbingRoute?: { seasonId: string; regel: "kurz" | "lang" } | null;
  /** BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): Showcase mit drei Auftrittsrunden ("neu") oder einer ("alt"), je Saison. */
  showcaseFormat?: { seasonId: string; regel: "alt" | "neu" } | null;
  /** BUEHNE MEHR INHALT (29.11.): Wettessen mit drei Gaengen ("neu") oder einem ("alt"), je Saison. */
  wettessenFormat?: { seasonId: string; regel: "alt" | "neu" } | null;
  /** DAUER NACH KADERGROESSE (30.11., lib/resolve/dauer-nach-kadergroesse.ts): Bloecke nach k ("neu", Stand 30.11.), dazu TDM-Serie, Breaking und I-Spy ("neu2", seit 01.12.) oder wie vor dem 30.11. ("alt"), je Saison. */

  dauerRegel?: { seasonId: string; regel: "alt" | "neu" | "neu2" } | null;
  /** BUEHNE MEHR INHALT (29.11.): Speed-Schach mit drei Partien je Brett ("neu") oder einer ("alt"), je Saison. */
  speedSchachFormat?: { seasonId: string; regel: "alt" | "neu" } | null;
  /**
   * SPIELZEIT-REGEL (30.11., lib/resolve/spielzeit-regel.ts): Hockey (Drittel), Basketball (Viertel), Gewichtheben (Versuche) und Spurt-Hatz (Wellen) in
   * der gekuerzten Spielzeit ("kurz") oder wie bis zum 30.11. ("alt"), je Saison.
   */
  spielzeitRegel?: { seasonId: string; regel: "alt" | "kurz" } | null;
  /**
   * AUSRUESTUNGS-REGEL DIESER SAISON (22.11., lib/ausruestung/ausruestung-regel.ts): Wechselliste (Besitz, Wirkung, Schmiede, Effekte)
   * je Spieltag, gesetzt beim Laden. Gebuchte Spieltage behalten ihre Stufe. Phase 1a: nur Besitz, Wirkung "keine".
   */
  ausruestungRegel?: AusruestungRegelStempel | null;
  /**
   * MIGRATION M1 (docs/SPONSOR_PREISGELD_SOCKEL_ENTWURF.md, Abschnitt 5). Versionsstempel der
   * einmaligen Neuberechnung noch NICHT abgerechneter Sponsorleitern auf die V3-Basisleiter.
   *
   * Warum ueberhaupt eine Migration, obwohl unterschriebene Vertraege sonst nie nachtraeglich
   * geaendert werden: die Regel schuetzt vor STILLER DRIFT (Anzeige != Settlement, Ankerwanderung).
   * M1 ist das Gegenteil davon — eine explizite, einmalige, versionierte Design-Korrektur. Wer die
   * alte Leiter behaelt, konserviert einen erkannten Systemfehler eine volle Saison lang; das
   * schuetzt keinen Spieler, es schuetzt den Fehler. Der Stempel sorgt dafuer, dass sie GENAU EINMAL
   * laeuft; danach gilt die Nie-nachtraeglich-Regel unveraendert auch fuer V3-Leitern.
   */
  sponsorLadderMigrationVersion?: number;
  sponsorOffersByTeamId?: Record<string, SponsorOffer[]>;
  sponsorContractsByTeamId?: Record<string, TeamSponsorContract>;
  sponsorBrandHistoryByTeamId?: Record<string, string[]>;
  /** SPONSOR-TOPF: gespielte SAISONEN je Team und Dachmarke (zaehlt beim Saisonwechsel, nicht je Unterschrift); Bezug der Treue (0 bis 3). */
  sponsorMarkenSaisonenByTeamId?: Record<string, Record<string, number>>;
  sponsorEvents?: SponsorEventRecord[];
  sponsorPayoutLogs?: SponsorPayoutLogRecord[];
  /** Zu Saisonbeginn eingefrorene Apron-Linien dieser Saison. Siehe ApronLinesSnapshot. */
  apronLinesSnapshot?: ApronLinesSnapshot;
  /**
   * TASK #158/#161, Chris' Entscheidung vom 18.10. (liga-split-plan.md 10.4): „Ja, Apron künftig
   * pro Liga rechnen". Nur bei aktivem Liga-Split (`isLeagueSplitActive`) befüllt — je Liga EIN
   * eigener Median-Snapshot statt des einen globalen `apronLinesSnapshot` über alle 32 Teams.
   * `apronLinesSnapshot` bleibt daneben bestehen (auf den Liga-1-Scope berechnet) für Leser, die
   * noch keine Liga kennen (s. `ensureSeasonApronLinesFrozen`, `resolveSeasonApronLinesForTeam`).
   * Legacy-/Manager-Mode-Saves ohne Split befüllen dieses Feld nie.
   */
  apronLinesSnapshotByLeague?: Partial<Record<LeagueTier, ApronLinesSnapshot>>;
  /** Ledger der Apron-Abgaben/Ausschüttungen — Idempotenz-Marker + Audit-Trail, analog sponsorPayoutLogs. */
  apronSettlementLogs?: ApronSettlementLogRecord[];
  /**
   * Fortgeschriebener Beliebtheits-KPI pro Team (TEIL A). Wird 1×/Saison am Saison-Ende (vor der
   * Sponsor-Angebots-Generierung des nächsten Zyklus) fortgeschrieben. Rückwärtskompatibel optional:
   * fehlt der Eintrag, fällt die Fortschreibung auf einen neutralen Vorwert 1.0 zurück.
   */
  beliebtheitByTeamId?: Record<string, TeamBeliebtheitRecord>;
  /** Zeitreihe der fortgeschriebenen Beliebtheits-`value`s pro Team (älteste zuerst), für Debug/Balance. */
  beliebtheitHistoryByTeamId?: Record<string, number[]>;
  /**
   * Golden-Sponsor-Cooldown: true, wenn das Team in der VORSAISON einen golden Slot hatte. Speist den
   * COOLDOWN_PENALTY-Term in rollGoldenLuck, damit kein Team dauerhaft golden bleibt. Rückwärtskompatibel
   * optional: fehlt der Eintrag, gilt hadGoldenLastSeason = false.
   */
  goldenSponsorHistoryByTeamId?: Record<string, boolean>;
  loans?: LoanRecord[];
  loanApplyLogs?: LoanApplyLogRecord[]; // Idempotenz-Log analog objectiveRewardApplyLogs
  loanOriginationLogs?: LoanOriginationLogRecord[]; // Ledger für Kredit-Auszahlung (Origination), siehe T-016
  /** KI-KREDITANFRAGEN an menschliche Teams (18.12., lib/ai/ki-kredit-anfrage.ts); nur mit Stempel `kiKreditAnfrage` „neu“. */
  kiKreditAnfragen?: KiKreditAnfrageRecord[];
  scoutingWatchlist?: ScoutingWatchlistEntry[];
  /** NACHFOLGER (28.12.): Akten der Ehemaligen je alter Kennung, nie in `players`. */
  ehemalige?: Record<string, EhemaligerSpieler> | null;
  scoutIntelByTeamId?: Record<string, PlayerScoutIntelRecord[]>;
  /** SCOUTING-AUFTRÄGE (13.12.): Aufträge, Funde und Gebühren je Team; nur mit Stempel `scoutAuftragRegel` „neu“. */
  scoutAuftraegeByTeamId?: Record<string, ScoutAuftragTeamStand>;
  /** Gerüchte über den Suchbereich von Teams (Liga-News, für alle Teams gleich); höchstens `SCOUT_GERUECHTE_MAX`, die ältesten fallen weg. */
  scoutGeruechte?: ScoutGeruecht[];
  formCards?: FormCardRecord[];
  formCardPlans?: FormCardPlanRecord[];
  teamPowers?: TeamPowerRecord[];
  lineupDrafts?: LineupDraft[];
  /** „Soll pausieren“ je Team und Spieltag (`lib/assistent/pausen-marke.ts`). */
  pausenMarken?: PausenMarke[];
  /**
   * STAFFEL O7 "EINGESPIELTE PAARE" (11.10., s. `StaffelWechselPaarRecord`): wie `momente?` an
   * `DisciplineResultRecord` additiv und optional -- jeder Spielstand von vor dieser Aenderung hat
   * dieses Feld nicht, und jeder Leser behandelt sein Fehlen als "noch keine Paar-Geschichte"
   * (`?? []`, Bonus 0), nie als Fehler (kein Breaking Change am Schema, keine Migration noetig).
   * Traegt bewusst ueber den Saisonwechsel: der Saisonstart (preseason-workflow-service.ts)
   * kopiert den alten `seasonState` per Spread und setzt nur die aufgezaehlten Felder zurueck --
   * dieses gehoert nicht dazu, weil die Staffel je Team nur ein- bis zweimal pro Saison laeuft und
   * ein reiner Saisonzaehler die Stufe "eingespielt" (ab drei Spielen) nie erreichen koennte.
   */
  staffelWechselPaare?: StaffelWechselPaarRecord[];
  /** Per-team depth stress ledger for next-season roster planning (computed at season_end). */
  teamRosterStressByTeamId?: Record<string, TeamRosterStressRecord>;
  matchdayResults?: MatchdayResultRecord[];
  disciplineResults?: DisciplineResultRecord[];
  playerDisciplinePerformances?: PlayerDisciplinePerformanceRecord[];
  disciplineHighlights?: DisciplineHighlightRecord[];
  resultAuditLogs?: ResultAuditLogRecord[];
  /**
   * Die EINE Rechnung des laufenden Spieltags. Entsteht, sobald alle Aufstellungen
   * stehen (also auf dem Weg zur Arena), und ist danach die gemeinsame Quelle fuer
   * die Arena-Buehne und beide Disziplin-Buchungen. Vorher rechneten Vorschau,
   * D1-Commit und D2-Commit jeweils neu — und kamen wegen der zwischenzeitlich
   * geschriebenen Fatigue nicht auf dieselben Zahlen.
   *
   * Immer hoechstens ein Eintrag: der des aktuell offenen Spieltags. Aeltere werden
   * beim Schreiben ersetzt, damit der Save nicht mit Vorschauen zulaeuft.
   */
  matchdayResolveSnapshots?: MatchdayResolveSnapshotRecord[];
  /**
   * Teamstärke-Ränge, festgehalten bei der Wertung eines Spieltags (Standings-Apply) — ein Eintrag
   * pro Saison, der jeweils letzte Spieltag gewinnt. Quelle der `teamDisciplineRankSnapshots` im
   * Saison-Schnappschuss; siehe TeamStrengthRankCaptureRecord.
   */
  teamStrengthRankCaptures?: TeamStrengthRankCaptureRecord[];
  seasonSnapshots?: SeasonSnapshotRecord[];
  /**
   * NUR ANZEIGEFRACHT, NIEMALS QUELLE. Schlanke Fassung der abgeschlossenen Saisons fuer den
   * Browser, weil die Anfangsladung `seasonSnapshots` streicht (siehe
   * `foundation-season-history-projection`). Wird nie in den Spielstand zurueckgeschrieben — sie
   * traegt absichtlich weniger Felder als das Original, und ein Rueckschreiben waere Datenverlust.
   */
  foundationSeasonHistory?: FoundationSeasonHistoryEntry[];
  /**
   * NUR ANZEIGEFRACHT, NIEMALS QUELLE — Geschwister der Saison-Historie oben: der fertige
   * Feld-Rennen-Ledger (gewertete Spieltage je Team), serverseitig auf dem vollen Save
   * gerechnet, weil die Anfangsladung `matchdayResults`/`disciplineResults` auf den aktiven
   * Spieltag beschneidet und ein Browser-Neubau sonst „0 gespielte Spieltage" ergibt
   * (siehe `foundation-field-race-projection`). Wird nie zurueckgeschrieben.
   */
  foundationFieldRace?: FoundationFieldRaceProjection;
  /** Nur im Browser (kompakter Spielstand, nie gespeichert): je Spieler echter Attribut-Schnitt heute und erreichbar (`potenzial-anzeige.ts`). */
  foundationPotenzialAnzeige?: Record<string, [schnitt: number, erreichbar: number | null]>;
  /** Nur im Browser (nie gespeichert): je Spieler Summe der Attributveränderung seit Saisonstart (`bestenlisten/entwicklung-modell.ts`). */
  foundationSaisonZuwachs?: { saisonId: string; summen: Record<string, number> };
  /**
   * HIER STANDEN FUENF WEITERE PROJEKTIONEN — `foundationFormCardBonus`, `foundationRecordBook`,
   * `foundationDisciplineTally`, `foundationMatchdayPoints`, `foundationPpAreaFormBonus`. Sie sind
   * ERSATZLOS ENTFERNT.
   *
   * Alle fuenf gab es nur, weil die Anfangsladung `disciplineResults` und `lineupDrafts` auf den
   * aktiven Spieltag beschnitt. Seit `8ec6454b` fahren beide Listen vollstaendig mit; die Leser
   * rechnen wieder selbst richtig. Nachgemessen an beiden aktiven Spielstaenden: mit und ohne
   * Projektion Zeichen fuer Zeichen dasselbe Ergebnis.
   *
   * Kommt die Beschneidung je zurueck, kommen NICHT die Projektionen zurueck — dann waere der
   * Schnitt selbst der Fehler. Siehe `compactFoundationInitialGameState`.
   */
  aiManagerBudgetReservations?: Record<string, AiManagerBudgetReservationRecord>;
  aiCashBufferDipLedger?: Record<string, AiCashBufferDipLedgerEntry>;
  aiManagerTrainingSettings?: Record<string, AiManagerTrainingSettingRecord>;
  trainingIntensityConfirmations?: Record<string, TrainingIntensityConfirmationRecord>;
  /** Startstufe = Wunsch (24.12., lib/training/start-stufe.ts): je Menschen-Team die bekannten Spieler, Wert = von Hand gesetzte Stufe. */
  trainingStartStufe?: Record<string, Record<string, "leicht" | "mittel" | "hart" | null>>;
  /**
   * Postfach (21.11.): welche Meldungen ein Manager schon gelesen hat, je Besitzer (`ownerId`), nicht je Spielstand —
   * sonst liest Franky Chris' Post „weg“. Nur Kennungen (`GameInboxItem.itemId`), geschrieben über `/api/inbox/gelesen`.
   */
  inboxGelesen?: Record<string, string[]>;
  /**
   * KI-MERKLISTE, ALTE FORM (Runde 1, 21.11.): wird nicht mehr geschrieben. Seit Runde 2 liegt die Liste im selben Speicher
   * wie die des Menschen (`transferWishlist`, Eintraege mit `ki`-Zusatz). Das Feld bleibt nur als Lese-Huelle fuer alte
   * Spielstaende; die naechste Neuberechnung beim Spieltagsabschluss uebernimmt es und entfernt es.
   * `kiMerklisteStand` sagt weiter, wann zuletzt neu gerechnet wurde.
   */
  kiMerkliste?: Record<string, KiMerklisteEintrag[]>;
  kiMerklisteStand?: { seasonId: string; matchdayId: string | null } | null;
  aiManagerContractStrategies?: Record<string, AiManagerContractStrategyRecord>;
  aiManagerSellStrategies?: Record<string, AiManagerContractStrategyRecord>;
  aiLifecyclePhaseRuns?: AiLifecyclePhaseRunRecord[];
  aiManagerMemory?: Record<string, AiManagerMemoryRecord>;
  teamDoctrines?: Record<string, TeamDoctrineRecord>;
  aiSeasonStrategyState?: Record<string, AiSeasonStrategyStateRecord>;
  aiManagerDecisionJournal?: AiManagerDecisionJournalEntry[];
  newGameFlow?: NewGameFlowState;
  adminBalancingConfig?: AdminBalancingConfigInput;
  /** Pre-computed ledger + OVR/PPS/MVS ratings; invalidated via contentSignature. */
  persistedSeasonDerivations?: unknown;
  /**
   * Snapshot of OVR/MVS/PPs/MW + sale-factor bracket ranks taken at MD10 season end. Present only
   * after the season completes; cleared when a new season activates. See FrozenValuationSnapshot.
   */
  frozenValuationSnapshot?: FrozenValuationSnapshot;
  /**
   * LIGA-ZUGEHOERIGKEIT je Team (docs/design/liga-split-plan.md, Abschnitt 2.1). Optional und von
   * keinem heutigen Code gesetzt — ein fehlendes Feld heisst Legacy-32er-Modus, siehe
   * `isLeagueSplitActive` in lib/season/league-split.ts. Aendert sich pro Saison (Auf-/Abstieg), ist
   * also ein Saison-Fakt wie `standings`, nicht Team-Identitaet.
   */
  leagueByTeamId?: Record<string, LeagueTier>;
  /**
   * TASK #158 — Idempotenz-/Audit-Ledger des `league_movement`-Schritts (Saisonende). Siehe
   * `LeagueMovementLogRecord`, `lib/season/league-movement-service.ts`. Optional und nur bei
   * Battle-Mode-Saves mit aktivem Liga-Split befüllt.
   */
  leagueMovementLogs?: LeagueMovementLogRecord[];
  /** AUFSTIEG_PLAYOFF in der Arena: Paarungen ab dem letzten Spieltag, die Spiele kommen nach und nach dazu (`lib/season/playoff-arena.ts`). */
  playoffSerie?: { seasonId: string; duelle: PlayoffArenaDuell[] };
  /**
   * AUFSTIEG_PLAYOFF (22.12.): das Ergebnis der zwei Duelle, sobald beide entschieden sind (`lib/season/playoff-arena.ts`). Der Auf-/Abstieg im
   * Saisonwechsel übernimmt genau dieses Ergebnis, auch wenn sich bis dahin Kader geändert haben (gezeigt = gebucht).
   */
  aufstiegPlayoffErgebnis?: { seasonId: string; duelle: LeagueMovementPlayoffRecord[] } | null;
  /**
   * Migrationsmarker fuer den Liga-Split, nach dem Muster von `sponsorLadderMigrationVersion` oben
   * (Plan-Abschnitt 8). Optional, von keinem heutigen Code gesetzt oder gelesen.
   */
  leagueSplitMigrationVersion?: number;
};

export type SeasonEconomyFactorRecord = {
  seasonId: string;
  seasonLabel: string;
  horizonIndex: number;
  factor: number;
  source: "sheet_seed" | "rolled" | "carried" | "prognose";
  rollSeed?: string | null;
  carriedFromSeasonId?: string | null;
  generatedAt?: string;
};

export type MatchdayState = {
  matchdayId: string;
  status: "planning" | "ready" | "resolved";
  pendingTeamIds: string[];
  resolvedFixtureIds: string[];
};

export type LineupDisciplineSide = "d1" | "d2";

export type BelastungsPauseRecord = {
  seasonId: string;
  /** Der Spieltag, nach dem die Pause liegt (Spieltag 10). */
  nachMatchdayId: string;
  eintraege: Array<{
    playerId: string;
    teamId: string;
    /** Konto-Stand (Match-Fatigue ohne Trainingsschicht) vor der Pause. */
    fatigueVorher: number;
    /** Gutgeschriebene Erholung: Bank-Erholung (28 + Reha) x Trainingsmodus, Verletzte entsprechend. */
    erholung: number;
    fatigueNachher: number;
    verletzt?: boolean;
  }>;
};

export type LineupDraftEntry = {
  disciplineId: string;
  disciplineSide: LineupDisciplineSide;
  slotIndex: number;
  playerId: string;
  activePlayerId: string | null;
  isCaptain?: boolean;
};

export type LineupDraftModifierSide = {
  primaryFormCardId?: string | null;
  secondaryFormCardId?: string | null;
  mutatorTrait1?: string | null;
  mutatorTrait2?: string | null;
  teamPowerId?: string | null;
  intensity?: "conserve" | "normal" | "push" | null;
  /**
   * STRATEGIE-VORLAGE der Mannschaft für diese Disziplin-Seite (docs/design/strategie-templates-16-11.md
   * Abschnitt 3.1, Katalog `lib/lineups/strategie-vorlagen.ts`). Fehlt das Feld oder ist es `null`,
   * gilt NEUTRAL — es wird nie ein Eintrag "neutral" geschrieben. Nur Verhalten, keine Stat.
   * Gelesen nur hinter der Flagge `OLY_STRATEGIE_VORLAGEN` (Standard aus).
   */
  strategie?: string | null;
  /**
   * BREAKING-WAFFENFOLGE je Spieler (22.11., docs/design/breaking-tagteam-22-11.md): Spieler-Id -> Waffe je eigenem Gang
   * ("wucht" | "hieb" | "zermuerbung" | null = die KI waehlt). Genau eine Waffe je Gang; der Index zaehlt die eigenen Gaenge
   * (die Folge wiederholt sich). Fehlt das Feld oder ein Eintrag, waehlt die KI deterministisch (Konterwahl).
   */
  breakingWaffen?: Record<string, Array<string | null>> | null;
  /**
   * ANWEISUNG je Spieler (23.12., docs/regeln/charakter-anweisungen.md): Spieler-Id -> "angriff" | "halten" | "schutz" | "jagd".
   * Fehlt das Feld oder ein Eintrag, entscheidet der Motor nach Rolle und Persoenlichkeit. Nur TDM und Zeitfahren.
   */
  anweisungen?: Record<string, string> | null;
  /**
   * ZURUF-PLAN (Konzept 4.2): höchstens zwei vorab gesetzte Wenn-dann-Anweisungen. Im Pilot
   * Wettessen bewusst NICHT gelesen — Bühnen-Würfe fallen vorab, Bühnen haben keinen Zuruf
   * (Konzept 4.2); der erste Zuruf-Plan kommt mit Football (Schritt 3). Das Feld steht hier nur,
   * damit das Datenmodell nicht ein zweites Mal angefasst werden muss.
   */
  zurufPlan?: LineupZurufAnweisung[] | null;
};

/** Feste, kurze Anlass-Liste des Zuruf-Plans (Konzept 4.2). */
export type LineupZurufAnlass = "rueckstand_haelfte" | "fuehrung_letztes_drittel" | "unterzahl";

export type LineupZurufAnweisung = {
  wenn: LineupZurufAnlass;
  /** Kennung einer Strategie-Vorlage derselben Disziplin. */
  dann: string;
};

export type LineupDraftModifiers = {
  d1: LineupDraftModifierSide;
  d2: LineupDraftModifierSide;
};

export type BestechungsEintrag = {
  seasonId: string;
  matchdayId: string;
  teamId: string;
  spielerId: string;
  disziplinId: string;
  schiriId: string;
  zeitpunkt: "vorher" | "im-spiel";
  preisCent: number;
  ausgang: "wirkt" | "geld-weg" | "auffliegt";
  spaeterAufgeflogen: boolean;
  /** Fliegt erst nach dem naechsten gewerteten Spieltag auf. */
  offen?: boolean;
  /** Antwort auf den Kabinenbrief: 1 zahlen und loben, 2 zahlen und verbieten, 3 nicht zahlen, 4 nicht zahlen und bestrafen. */
  antwort?: 1 | 2 | 3 | 4;
  /** Spieltag (1-basiert), an dem geantwortet wurde. */
  antwortAb?: number;
  haltung?: "einsichtig" | "normal" | "stur";
};

export type LineupDraft = {
  lineupId: string;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  teamId: string;
  status: "draft" | "submitted" | "locked" | "resolved";
  entries: LineupDraftEntry[];
  modifiers?: LineupDraftModifiers;
  /** Aufgestellte Spieler, die seit der Abgabe den Kader verlassen haben (`aufstellung-kader-abgleich.ts`). Neu speichern leert es. */
  abgaenge?: string[];
  createdAt: string;
  updatedAt: string;
};

/**
 * STAFFEL O7 "EINGESPIELTE PAARE" (Fable 4.1, docs/design/fable-ideen-bahn-30-09.md; Chris'
 * Freigabe 11.10.): wie oft ein Geber/Nehmer-Paar EINES Teams in der Staffel ohne Unterbrechung
 * zusammen gewechselt hat. Gerichtet: Geber = Bein i, Nehmer = Bein i+1 in Aufstellungs-
 * reihenfolge (Slot-Reihenfolge, seit O7 auch die Bein-Reihenfolge des Motors). Ein Paar, das im
 * naechsten tatsaechlich gelaufenen Staffel-Spiel seines Teams nicht mehr benachbart steht
 * (Kaderwechsel, neue Reihenfolge), verliert seinen Eintrag; beim naechsten gemeinsamen Spiel
 * beginnt es wieder bei 1. Gepflegt ausschliesslich von
 * lib/season/staffel-wechsel-paar-bonus-service.ts.
 */
export type StaffelWechselPaarRecord = {
  id: string;
  saveId: string;
  /** Saison des LETZTEN gezaehlten Spiels (nicht: Gueltigkeit — der Zaehler traegt ueber den Saisonwechsel). */
  seasonId: string;
  teamId: string;
  geberPlayerId: string;
  nehmerPlayerId: string;
  /** Anzahl gemeinsamer Staffel-Spiele in Folge, einschliesslich `lastMatchdayId`. Immer >= 1. */
  gamesTogether: number;
  /** Spieltag des letzten gezaehlten Spiels; zusammen mit `seasonId` der Idempotenz-Schluessel. */
  lastMatchdayId: string;
  updatedAt: string;
};

export type GameLogEntry = {
  id: string;
  type: "system" | "ai" | "transfer" | "season";
  message: string;
  createdAt: string;
};

export type MappingWarningType =
  | "playerWithoutTeam"
  | "teamWithoutPlayers"
  | "mappingRowWithoutPlayerMatch"
  | "duplicateMappedPlayer"
  | "unknownTeamCode"
  | "duplicateTeamCode"
  | "officialTeamPendingCode";

export type MappingWarning = {
  type: MappingWarningType;
  message: string;
  teamId?: string;
  playerName?: string;
};

export type MappingReport = {
  mappingSource: string;
  teamSource: string;
  generatedAt: string;
  processedMappingRows: number;
  importedPlayerCount: number;
  matchedRosterCount: number;
  teamCount: number;
  unmappedPlayers: string[];
  teamsWithoutPlayers: string[];
  mappingRowsWithoutPlayerMatch: string[];
  duplicateMappedPlayers: string[];
  unknownTeamCodes: string[];
  duplicateTeamCodes: string[];
  warnings: MappingWarning[];
};

/** KI_FEHLKAUF: warum der Klub den Spieler fuer einen Fehlkauf haelt. */
export type KiFehlkaufGrund = "sitzt" | "teuer";
export type KiFehlkaufZeile = {
  teamId: string;
  playerId: string;
  /** Gewertete Spieltage beim Urteil. */
  spieltag: number;
  grund: KiFehlkaufGrund;
  /** Feste Zusage (angenommenes Angebot) oder `null`: er steht nur auf der Liste bzw. beim Vermittler. */
  kaeuferTeamId: string | null;
  preis: number | null;
  /** Spieler, dem er zuletzt als Ersatz ein Angebot gemacht hat (fehlt = noch kein bezahlbares Ziel). */
  ersatzPlayerId?: string;
  /** So viele Ersatzangebote hat er schon gemacht. */
  ersatzVersuche?: number;
};

export type GameState = {
  /**
   * NEBEL-KASSE (Schritt 2, 07.12., `lib/finance/nebel-kasse-filter.ts`): NUR in der Auslieferung an den Browser gesetzt, nie gespeichert
   * (der Schreibweg entfernt es). Nennt die Teams, deren Kassenfelder der Server durch die Stufenzahl ersetzt hat (`kasseStufenwert`),
   * und die Saison, fuer die das gilt. Die Anzeige (`finanzSichtFuerTeam`) macht daraus wieder die Spanne.
   */
  nebelKasse?: {
    seasonId: string;
    teamIds: string[];
    /** Ligaränge der verwalteten Teams, vom Server auf exakten Kassen gerechnet (fremde Werte gehen nie mit). */
    raenge?: Record<string, { gehaltsquote: number | null; cashPuffer: number | null; kasse: number; /** Geld aus den Vorstandszielen am Saisonende. */ zielCashPrognose?: number }>;
  };
  gamePhase?: GamePhase;
  seasonTransition?: SeasonTransitionState;
  scenarioMeta?: ScenarioMeta;
  saveVersion?: number;
  lastAppliedEventId?: string | null;
  appliedEventIds?: string[];
  seasonReviewState?: unknown;
  preSeasonWorkflowState?: unknown;
  /**
   * Lesezeichen auf Teams und Spieler, je Besitzer. BEWUSST AUF DER OBERSTEN EBENE und nicht in
   * `seasonState`: die Liste ueberlebt den Saisonwechsel, das ist ihr halber Zweck. Siehe
   * `MerklisteEintrag` und lib/merkliste/merkliste-service.ts.
   */
  merkliste?: MerklisteEintrag[];
  /**
   * SCHATTEN-WELT (T1, 19.12., lib/schatten/*, Stempel `seasonState.schattenWelt`): vier Auslands-Kontinente mit 160 Klubs, nur Zahlen. BEWUSST
   * AUF DER OBERSTEN EBENE (ueberlebt den Saisonwechsel). Fehlt ohne Regel oder vor dem ersten Saisonwechsel mit Regel.
   */
  schattenWelt?: import("@/lib/schatten/schatten-typen").SchattenWeltDaten;
  season: Season;
  seasonState: SeasonState;
  matchdayState: MatchdayState;
  teams: Team[];
  teamIdentities: TeamIdentity[];
  players: Player[];
  disciplines: Discipline[];
  rosters: RosterEntry[];
  contracts: Contract[];
  transferListings: TransferListing[];
  transferHistory: TransferHistoryEntry[];
  playerBaselines?: PlayerBaselineRecord[];
  baselineWriteGuardEvents?: PlayerBaselineWriteGuardEvent[];
  /**
   * Abweichungen zwischen gespeicherter und geseedeter Konjunktur-Reihe. Leer im Normalfall;
   * ein Eintrag heisst, dass jemand nachsehen sollte (siehe `SeasonEconomyFactorGuardEvent`).
   */
  seasonEconomyFactorGuardEvents?: SeasonEconomyFactorGuardEvent[];
  playerPotential?: PlayerPotentialRecord[];
  /** Alter und verdeckter Lebenslauf je Spieler (ALTER_REGEL, `lib/alter/lebenslauf.ts`). Fehlt, solange die Regel nicht gilt. */
  playerLifecycle?: PlayerLifecycleRecord[];
  playerMoraleState?: PlayerMoraleState[];
  /** Spieler-Form, nur mit `OLY_FORM_MORAL=1` gepflegt (s. `PlayerFormState`). */
  playerFormState?: PlayerFormState[];
  /**
   * AUSRUESTUNG (22.11., lib/ausruestung/*): Besitz je Team (Lager, Materialien, Teile, Ruhm, Truhen). BEWUSST AUF DER OBERSTEN
   * EBENE (ueberlebt den Saisonwechsel). Fremde Teams stehen NICHT in der Nutzlast an den Browser (`ausruestung-sicht.ts`).
   */
  ausruestung?: AusruestungSpielstand | null;
  playerRelationshipEvents?: PlayerRelationshipEventRecord[];
  playerDemands?: PlayerDemandRecord[];
  teamCaptains?: TeamCaptainRecord[];
  playerProgressionEvents?: PlayerProgressionSpendEventRecord[];
  gameInboxItems?: GameInboxItem[];
  logs: GameLogEntry[];
  mappingReport: MappingReport;
};

export type SaveGameState = {
  saveId: string;
  name?: string;
  status?: "active" | "archived" | "template";
  createdAt: string;
  updatedAt: string;
  gameState: GameState;
};

export type ServerGameSaveRecord = {
  saveId: string;
  roomId: string | null;
  ownerUserId: string | null;
  activeSeasonId: string;
  activeMatchday: string | number | null;
  gamePhase: GamePhase;
  scenarioMeta?: ScenarioMeta;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type ServerGameStatePayload = {
  players: Player[];
  playerBaselines: PlayerBaselineRecord[];
  teams: Team[];
  teamIdentities: TeamIdentity[];
  rosters: RosterEntry[];
  contracts: Contract[];
  transferListings: TransferListing[];
  transferHistory: TransferHistoryEntry[];
  facilities: NonNullable<SeasonState["teamFacilities"]>;
  facilityEvents: NonNullable<SeasonState["facilityEvents"]>;
  progressionEvents: NonNullable<GameState["playerProgressionEvents"]>;
  lineups: NonNullable<SeasonState["lineupDrafts"]>;
  formCards: NonNullable<SeasonState["formCards"]>;
  mutators: {
    source: "lineup_modifiers" | "missing_source";
    lineupModifiers: Array<{
      lineupId: string;
      seasonId: string;
      matchdayId: string;
      teamId: string;
      modifiers: LineupDraftModifiers | null;
    }>;
  };
  matchdayResults: NonNullable<SeasonState["matchdayResults"]>;
  disciplineResults: NonNullable<SeasonState["disciplineResults"]>;
  playerDisciplinePerformances: NonNullable<SeasonState["playerDisciplinePerformances"]>;
  standings: SeasonState["standings"];
  seasonHistory: NonNullable<SeasonState["seasonSnapshots"]>;
  workflowLogs: NonNullable<SeasonState["preSeasonWorkflowLogs"]>;
  roomParticipants: NonNullable<SeasonState["teamControlSettings"]>;
  teamOwnership: NonNullable<SeasonState["teamControlSettings"]>;
  scenarioMeta?: ScenarioMeta;
};

export type ServerActionRequest = {
  roomId: string;
  saveId: string;
  userId: string;
  teamId?: string | null;
  actionType: string;
  payload: Record<string, unknown>;
  confirmToken?: string | null;
  expectedSaveVersion: number;
  idempotencyKey?: string | null;
};

export type ServerActionConflictCode =
  | "save_version_conflict"
  | "action_already_applied"
  | "confirm_token_stale";

export type OlySeedData = {
  teamIdentities: TeamIdentity[];
  teams: Team[];
  disciplines: Discipline[];
  players: Player[];
  rosters: RosterEntry[];
  contracts: Contract[];
  transferListings: TransferListing[];
  transferHistory: TransferHistoryEntry[];
  season: Season;
  matchdays: Matchday[];
  fixtures: Fixture[];
  mappingReport: MappingReport;
};

/** KAUF_ZUSAGE (22.12.): was mit der Einigung feststeht (`lib/market/kauf-zusage.ts`). */
export type KaufZusageKonditionen = {
  abloese: number;
  /** Verhandeltes Jahresgehalt (mit Werbeklausel). */
  gehalt: number;
  /** Gehalt je Vertragsjahr nach Zahlungsplan. */
  jahresGehaelter: number[];
  laufzeit: number;
  form: ContractShape;
  klausel: Werbeklausel | null;
  handgeld: HandgeldInfo | null;
  /** Rolle und Klauseln aus der Einigung (`docs/regeln/vertrags-punkte.md`). */
  punkte?: { rolle: KaderRolle | null; ausstiegVielfaches: number | null; einsatzPraemie: boolean } | null;
  /** Spielstand-Datum der Einigung. */
  zugesagtAm?: string;
};

/** Grenzen, die ein Mensch seinem Assistenten fuer EIN Team setzt. 0 bzw. `false` = macht er nicht. */
export type AssistentVorgaben = {
  /** Gebaeude reparieren, hoechstens so viel C je Kalenderwoche. */
  reparierenBisC: number;
  /** Auslaufende Vertraege verlaengern, deren neues Gehalt je Saison hoechstens so hoch ist (C). */
  vertragBisC: number;
  /** Laufzeit dieser Verlaengerungen in Saisons. */
  vertragSaisons: number;
  /** Ueberlastete Spieler trainieren leicht, sonst gilt der Plan des Menschen. */
  muedeLeicht: boolean;
  /** Anfragen unter so viel Prozent des Marktwerts sagt die Assistentin ab; 0 = aus. */
  anfragenAbProzent: number;
};

/** „Soll pausieren“ (`lib/assistent/pausen-marke.ts`): gilt nur an diesem Spieltag. */
export type PausenMarke = {
  teamId: string;
  seasonId: string;
  matchdayId: string;
  playerId: string;
  grund: string;
  /** Für „Doch nicht“: der Hinweis, der die Marke gesetzt hat, und die Plätze, die dabei frei wurden. */
  hinweis?: string;
  raus?: LineupDraftEntry[];
  /** Wer laut Vorschlag am besten einspringt. */
  einspringer?: string;
};

export type AssistentOffen = {
  art: "vertrag" | "gebaeude";
  /** `playerId` bzw. `facilityId`. */
  id: string;
  grund: string;
};

/** Was der Assistent in EINER Kalenderwoche getan hat und was beim Menschen bleibt. */
export type AssistentWoche = {
  seasonId: string;
  wocheNr: number;
  repariert: Array<{ facilityId: string; kostenC: number }>;
  verlaengert: Array<{ playerId: string; gehaltC: number; saisons: number }>;
  offen: AssistentOffen[];
};

export type KartenMerker = {
  seasonId: string;
  woche: number;
  vergeben: Partial<Record<"markt" | "mannschaft" | "verein", string>>;
  /** Kartenschlüssel → Stand, mit dem er zuletzt Karte war. */
  gezeigt?: Record<string, string>;
};

export type AssistentTeamStand = {
  vorgaben: AssistentVorgaben;
  /**
   * Spieler, die der Assistent auf leicht gestellt hat (`vorher` = Stufe des Menschen) oder die der Mensch trotz Muedigkeit selbst
   * gesetzt hat (`uebersteuert`: Finger weg, bis er wieder frisch ist). Gilt nur in der Saison `seasonId`.
   */
  schonung?: { seasonId: string; spieler: Record<string, { vorher: "leicht" | "mittel" | "hart" | null; uebersteuert?: boolean }> } | null;
  woche?: AssistentWoche | null;
  /** Hinweise, die in der Kalenderwoche `wocheNr` beantwortet sind („So machen“ bzw. „Lass mal“). */
  ruht?: { seasonId: string; wocheNr: number; schluessel: string[] } | null;
};

/** Auswärtsreisen, kompakt: s Saison, m Spieltag, t Klub, g Gegner, km Entfernung, c Cent, st Stufe, l Liga. */
export type ReisenStand = {
  wahl?: Record<string, { immer?: "guenstig" | "normal" | "komfort"; spieltag?: Record<string, "guenstig" | "normal" | "komfort"> }>;
  fahrten?: Array<{ s: string; m: string; t: string; g: string; km: number; c: number; st: "guenstig" | "normal" | "komfort"; l: string }>;
  topf?: Array<{ s: string; m: string; t: string; c: number; spieltage: string[] }>;
};
