"use client";

import { KALENDER_WOCHE_OFFEN, kalenderSperrtSpieltag } from "@/lib/season/kalender-sperre";
import { formatCockpitReason } from "@/lib/foundation/tabs/cockpit-ui-helpers";
import { leseArenaDisziplin, merkeArenaDisziplin } from "@/lib/foundation/arena-gemerkte-disziplin";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { standVorSpieltag } from "@/lib/standings/stand-vor-spieltag";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildPlayerSeasonAwards } from "@/lib/foundation/player-season-awards";
import { istZustandUnbekannt } from "@/lib/foundation/antwort-als-json";
import dynamic from "next/dynamic";

import type { ArenaVorlaufStatus, GameState } from "@/lib/data/olyDataTypes";
import { haengeBuehnenStilEin, vorladeArenaDateien } from "@/lib/foundation/battle-arena/arena-vorladen";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { useZuschauen } from "@/lib/room/use-zuschauen";
import { leseZuschauen, setzeZuschauen } from "@/lib/room/zuschauen";
import { useArenaRoomSync } from "@/lib/room/use-arena-room-sync";
import { ARENA_OHNE_WARTEN_NACH_MS, arenaSteuerungGesperrt, darfRaumDisziplinFolgen, weiterKnopfGesperrt } from "@/lib/room/arena-sync-state";
import type { RoomArenaState } from "@/types/game";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import {
  buildDisciplineStageModel,
  type DisciplineStageSlot,
} from "@/lib/foundation/discipline-stage/discipline-stage-data";
import {
  buildDisciplineStageTeamsFromPreview,
  type StageTeamMeta,
} from "@/lib/foundation/discipline-stage/discipline-stage-from-preview";
import {
  buildDisciplineStageTeamsFromBookedResult,
  chooseDisciplineStageTeams,
} from "@/lib/foundation/discipline-stage/discipline-stage-from-booked-result";
import { orderStageTeamsBySeasonRank } from "@/lib/foundation/discipline-stage/discipline-stage-team-order";
import { resolveDisciplineStageSlotCount } from "@/lib/foundation/discipline-stage/discipline-stage-slot-count";
import {
  spieltagsTopSpielerAusBuchung,
  spieltagsTopSpielerAusVorschau,
  summiereSpieltagsTopSpieler,
  waehleSpieltagsTopSpielerZeilen,
} from "@/lib/foundation/discipline-stage/discipline-stage-matchday-top-players";
import { buildMatchdayInjuryMarks } from "@/lib/foundation/discipline-stage/discipline-stage-matchday-injuries";
import { replayNachArenaReset } from "@/lib/foundation/discipline-stage/discipline-stage-replay-gate";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
// Direkt aus `nl-tones` statt aus dem `new-look`-Sammelmodul: dort haengen React-Bauteile dran,
// die dieses Buendel sonst mitzoege (siehe `ci:client-bundle-lint`).
import { ermittleOffeneMenschen, namenListe, zaehleEigeneKlubs } from "@/lib/foundation/discipline-stage/offene-menschen";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";
import { resolveAwardedPlayerPoints } from "@/lib/foundation/player-points-total";
import DisciplineStageHighlights from "@/app/foundation/discipline-stage/DisciplineStageHighlights";
import { SPIELTAGS_TOPSPIELER_LIMIT } from "@/lib/foundation/discipline-stage/discipline-stage-matchday-top-players";
import DisciplineStageTopPlayers, { type DisciplineStageTopPlayer } from "@/app/foundation/discipline-stage/DisciplineStageTopPlayers";
import { getRankToPointsValue, resolveDisciplinePlayerCount } from "@/lib/resolve/rank-to-points";
import { getLeagueOf } from "@/lib/season/league-split";
import { baueFixtureIndex, findeSpieltagsFixtures, istDuellWertung } from "@/lib/resolve/battle-mode-pps-duell";
import { ermittleSpielerHoehe } from "@/lib/player-generator/provisional-height";
import DisciplineStageNativeArena, { type StagePrimitive, type StageMotif, type StageEnv, type StageLiveResultsByTeam } from "@/app/foundation/discipline-stage/arena/DisciplineStageNativeArena";
import type { DisciplineStageDrawerTarget } from "@/app/foundation/discipline-stage/DisciplineStageDrawer";
// PERF: Der Drawer (~1.300 Zeilen) zeigt bis zum ersten Team-/Spieler-Klick nichts an
// (er rendert `null`, solange `target` leer ist — siehe DisciplineStageDrawer.tsx) und
// gehört daher nicht ins Erstlade-Bundle der Arena. Er bleibt als Geschwister-Element
// GENAUSO wie vorher immer in der Baumstruktur (siehe Render unten, „Geschwister NACH
// der Arena" — Grund: Arena darf bei einem Drawer-Klick nicht remounten), nur die
// Komponente selbst kommt jetzt über next/dynamic. Dadurch beginnt der Chunk-Download
// bereits beim Arena-Mount im Hintergrund (kein Suspense-Fallback nötig, der Drawer
// zeigt ja ohnehin nichts vor dem ersten Klick) — bis der Spieler tatsächlich klickt,
// ist der Chunk in aller Regel längst da, kein Ladeframe beim Öffnen.
const DisciplineStageDrawer = dynamic(() => import("@/app/foundation/discipline-stage/DisciplineStageDrawer"), {
  ssr: false,
});
// BATTLE ARENA IM SPIELTAG (02.11., lib/foundation/battle-arena/arena-spieltag-ansicht.ts): der
// echte Motor mit den PixelLab-Figuren. Nur in Battle-Saves mit Motor-Wertung im Baum, deshalb
// dynamisch -- Manager-Saves laden den Chunk nie.
type BattleArenaHostBauteil = typeof import("@/app/foundation/battle-arena/FoundationBattleArenaHost").default;
/** Schon geladener Host: `dynamic` zeigt auch dann erst eine Runde nichts, und der Vorraum würde beim Wechsel zur Arena kurz verschwinden. */
let geladenerHost: BattleArenaHostBauteil | null = null;
const ladeBattleArenaHost = () =>
  import("@/app/foundation/battle-arena/FoundationBattleArenaHost").then((modul) => {
    geladenerHost = modul.default;
    return modul;
  });
const FoundationBattleArenaHostNachgeladen = dynamic(ladeBattleArenaHost, {
  ssr: false,
});
// PERF-GEGENPROBE: DisciplineStageMatchdayPanel (~1.187 Zeilen) bleibt bewusst STATISCH.
// Anders als der Drawer ist es NICHT dauerhaft im Baum (siehe `{mode === "real" && preview
// && matchdayPanel ? … : null}` weiter unten) — es erscheint, sobald die Resolve-Preview
// steht, und die kommt oft aus dem Session-Cache (siehe `getMatchdayArenaBaseBundle` im
// Preview-Effekt), der SYNCHRON im ersten Effekt-Durchlauf treffen kann. Ein next/dynamic
// an dieser Stelle würde den Chunk-Import erst in genau dem Moment anstoßen, in dem das
// Panel ohnehin sofort erscheinen soll — im Cache-Treffer-Fall bekäme der Spieler einen
// echten Ladeframe direkt unter der Bühne zu sehen, den es vorher nicht gab. Das wäre ein
// sichtbarer Rückschritt, deshalb bleibt dieser Import unverändert.
import SpieltagswertungKurz from "@/app/foundation/discipline-stage/SpieltagswertungKurz";
import { saisonRangOffen } from "@/app/foundation/discipline-stage/spieltagswertung-zeilen";
import { baueArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import { ARENA_ZWEITE_DISZIPLIN_EREIGNIS, nochmalBuchenEingabe } from "@/lib/foundation/battle-arena/arena-spielende";
import type {
  MatchdayPanelPlayerRow,
  MatchdayPanelSideResult,
  MatchdayPanelStandingRow,
  MatchdayPanelTeamResult,
} from "@/app/foundation/discipline-stage/DisciplineStageMatchdayPanel";
import { buildMatchdayTeamModifiers } from "@/lib/foundation/matchday-team-modifiers";
import { buildStandingsMatchdayRankPair } from "@/lib/foundation/season-standings-matchday-rank-delta";
import { getMatchdayScoringProgress, getSeasonDisciplineScheduleEntry, isViererPodDiscipline } from "@/lib/season/season-discipline-schedule";
import {
  buildMatchdayArenaBaseSessionKey,
  buildMatchdayLineupRevision,
  getMatchdayArenaBaseBundle,
  setMatchdayArenaBaseBundle,
  uebernimmLaufendenArenaVorabruf,
} from "@/lib/foundation/matchday-arena-session-cache";
import DisciplineStageHoverPreview, { type DisciplineStageHoverTarget } from "@/app/foundation/discipline-stage/DisciplineStageHoverPreview";
import { baueGewertetenEinsatz } from "@/app/foundation/discipline-stage/hover-gewerteter-einsatz";
import { fmt1 } from "@/app/foundation/discipline-stage/stage-format";
import { buildTeamRelationshipMap } from "@/lib/foundation/team-relationship";
import {
  getManualControlTeamIds,
  getTeamControlSettings,
  getTeamOwner,
  resolveOwnerDisplayLabel,
} from "@/lib/foundation/team-control-settings";
import {
  leseArenaTeamAuswahl,
  leseGemerkteIds,
  normalisiereMerklistenBesitzer,
} from "@/lib/merkliste/merkliste-service";
import { buildPlayerRatingContractMap, type PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import {
  getMatchdayArenaReadiness,
  getMatchdayLeagueLineupReadiness,
  hasCurrentMatchdayResult,
} from "@/lib/foundation/matchday-arena-readiness";
import {
  getLineupDraftSideCounts,
  getTeamMatchdayLineupDraft,
  getTeamRosterPlayerIds,
} from "@/lib/foundation/matchday-lineup-readiness";
import { VeloPendingRanking } from "@/components/foundation/velo-ui";
import { preloadDisciplineField } from "@/app/foundation/discipline-stage/arena/disciplines/registry";
import DisciplinePixelScene from "@/app/foundation/discipline-stage/DisciplinePixelScene";
import {
  bestimmeArenaSpieltagAnsicht,
  beschreibeGebuchtesArenaErgebnis,
  findeEigeneWertungsZeilen,
  grundOhneMotorSpiel,
  waehleArenaFlaeche,
  zeigtArenaDenGebuchtenSieger,
} from "@/lib/foundation/battle-arena/arena-spieltag-ansicht";
import { halteAngeschauteSpiele } from "@/lib/foundation/battle-arena/arena-endstand-halten";
import { ArenaErneutLadenKnopf, ArenaLadeHinweis } from "./ArenaLadeHinweis";
import { arenaBildWirdNachgeladen, arenaLadeZustand, naechsteArenaBildWiederholungMs, naechsteArenaLadeWiederholungMs } from "@/lib/foundation/battle-arena/arena-lade-zustand";
import { wirdAusMotorGebucht } from "@/lib/lineups/formkarten-wirkung";
import { baueWechselSpielliste, waehleWechselStandard } from "@/lib/foundation/battle-arena/arena-wechsel";
import { baueRegieSchritte, ordneRegieMitspieler } from "@/lib/foundation/battle-arena/arena-regie";
import { baueVorraumTeams } from "@/lib/foundation/battle-arena/arena-vorraum";
import type { ArenaRegie } from "@/app/foundation/battle-arena/ArenaRegieleiste";
import ArenaWechsel from "@/app/foundation/battle-arena/ArenaWechsel";
import ArenaVollflaecheBuehne from "@/app/foundation/battle-arena/ArenaVollflaecheBuehne";
import { ArenaLadebild } from "@/app/foundation/battle-arena/ArenaVorraum";
import ArenaRegieleiste from "@/app/foundation/battle-arena/ArenaRegieleiste";
import ArenaBrueckeAnsicht from "@/app/foundation/battle-arena/ArenaBrueckeAnsicht";
import { arenaBildSteht, nachArenaBild } from "@/lib/foundation/arena-bild-vorrang";
import { ArenaVorlaufVorstellung } from "@/app/foundation/battle-arena/ArenaVorlaufVorstellung";
import { SpielendeWeiterKnopf } from "@/app/foundation/battle-arena/ArenaSpielende";
import { isBattleModeSave } from "@/lib/season/game-mode";
import { mutatorTexte } from "@/lib/battle/mutator-texte";
import { isMutatorAlsFormAktiv, MUTATOR_FORM_JE_TREFFER } from "@/lib/battle/battle-mutator-organisch";
import { prefetchDisciplineStageMedia } from "@/lib/foundation/foundation-panel-prefetch";
import { loescheArenaTakt, setArenaTakt } from "@/lib/foundation/arena-takt-store";
import type { ArenaReplayAntwort, ArenaReplayZustand } from "@/lib/foundation/battle-arena/arena-replay-umschlag";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { SpielerLink } from "@/components/foundation/broadcast";

// Disziplinen mit fertigem nativem Renderer (löst schrittweise das iframe ab).
// Nativer Renderer je Disziplin. Engine, FX, Sounds, Ticker, Podest, Detail-
// Tabelle und Top-10 sind für alle 20 gleich; nur das Feld-Primitive unterscheidet
// die Optik: track (Oval, Position = Punkte), lanes (Bahnen, Fortschritt = Punkte),
// towers (Türme, Höhe = Punkte).
const NATIVE_PRIMITIVE: Record<string, StagePrimitive> = {
  // track — Renn-/Parcours-Logik auf einer Bahn
  staffel: "track",
  spurt: "bump", // Slalom/Bump: Rang-über-Etappen-Linien (nutzt rankHistory)
  "takeshis-castle": "parcours", // Schlangen-Parcours (Serpentine)
  "mini-dm": "duelhp", // 1v1-Lebensbalken (Fighting-Game-HP)
  battlefield: "territory", // Squarified Treemap (Gebietseroberung, Fläche ∝ Score)
  // lanes / Row-Familie — parallele Reihen bis zum Ziel
  "time-trial": "peloton", // Straße: Ausreißer/Hauptfeld
  "speed-schach": "klassen", // Liga-Klassen-Bänder (Elo-Klassen)
  fechten: "lamps", // Treffer-Lampen (rot/grün)
  tennis: "klassen", // Liga-Klassen-Bänder (Setzköpfe)
  wettessen: "platter", // leergegessene Teller + 🍴
  "i-spy": "spybar", // Späh-/Sichtfeld-Balken, 🔍 + Funde
  // Turm-Familie — Höhe/Wertung = Punkte
  basketball: "court", // Wurfkarte (Halbfeld)
  gewichtheben: "barbell", // Hantel-Säulen mit Scheiben
  climbing: "mountain", // Gipfelsturm (Berg-Serpentine)
  eiskunstlauf: "stage", // Kür auf der Ruhm-Treppe wie Showcase
  showcase: "stage", // Showcase-Bühne mit Tiefe (Ruhm-Treppe → Podest)
  football: "parcours", // Raumgewinn-Parcours (Serpentine) auf dem Flutlicht-Rasen
  hockey: "rink", // Eisrink von oben
  breaking: "thermometer", // Schmerz-Thermometer (grün → glühend rot)
  tdm: "kda", // K/D/A-Scoreboard aus dem Score abgeleitet
};

export type DisciplineStageArenaProps = {
  gameState: GameState;
  selectedTeamId: string;
  activeManagerTeamId: string | null;
  saveId?: string | null;
  seasonId?: string | null;
  matchdayId?: string | null;
  onAdvanceMatchday?: ((optionen?: { ohneWarten?: boolean }) => void | Promise<void>) | null;
  /**
   * Bucht die gerade zu Ende gespielte Disziplin. Wird direkt beim Zieleinlauf gerufen —
   * die Platzierungspunkte stehen damit im Saisonstand, sobald der Endscreen erscheint.
   * `"d1"` schreibt einen halben Spieltag, `"d2"` schliesst ihn ab. Ohne diesen Callback
   * bleibt die Buehne reine Vorschau (z. B. `dev-arena`).
   */
  onCommitDiscipline?:
    | ((
        side: "d1" | "d2",
        shownPreview: LegacyMatchdayResolvePreview | null,
        /** `quickSim`: die Disziplin endete per "⏩ Quick-Sim" (s. `commitArenaDiscipline`). */
        optionen?: { quickSim?: boolean },
      ) => Promise<unknown>)
    | null;
  /** Rechnet die Buchung der laufenden Disziplin schon vor, ohne zu schreiben (23.12.). */
  onPrepareDiscipline?: ((side: "d1" | "d2", shownPreview: LegacyMatchdayResolvePreview | null) => void) | null;
  onOpenPlayer?: ((playerId: string) => void) | null;
  onOpenTeam?: ((teamId: string) => void) | null;
  /**
   * Öffnet die Einsatzliste (S3): der Pre-Matchday-Zustand macht „deine Einsatzliste
   * fehlt" zum Helden mit echtem CTA — ohne Handler (z. B. `dev-arena`) bleibt der
   * Zustand rein informativ.
   */
  onOpenLineup?: (() => void) | null;
  /** Einsatzliste eines WEITEREN eigenen Teams öffnen (wechselt das aktive Team), solange dort die Taktik fehlt. */
  onOpenLineupForTeam?: ((teamId: string) => void) | null;
  /** Multiplayer-Room-Kontext — aktiviert Co-op-Ready-Gate + host-getriebenen Lockstep-Reveal. */
  roomContext?: FoundationRoomContext | null;
  /**
   * Kanonische, ligaweite OVR/Rang-Karte (Server-Slice auf dem VOLLEN Save) — dieselbe
   * Quelle wie Kader/Spielerprofil/Ranglisten. Bevorzugt gegenüber der lokalen
   * `buildPlayerRatingContractMap(gameState)`-Berechnung, die auf dem kompakten
   * Client-Payload eine PLAUSIBLE FALSCHE Zahl liefert (disciplineResults/matchdayResults
   * sind dort bis auf den aktiven Spieltag gestrichen — siehe
   * docs/CLIENT_PAYLOAD_LEERE_ABLEITUNGEN.md). Fehlt/leer (z. B. dev-arena ohne Shell-
   * Kontext): lokaler Fallback, wie bisher.
   */
  canonicalRatingByPlayerId?: Map<string, PlayerRatingContractRow> | null;
};

// Mutator-Traits = echte Spielregel (lib/lineups/legacy-lineup-modifiers.ts):
// 2 Traits werden pro Disziplin bestimmt; jeder eingesetzte Spieler mit
// passendem Trait bekommt +6 Score pro Treffer (max +12) und +0,3 Player-Points.
const MUTATOR_TRAIT_BONUS = 6;
const MUTATOR_PP_BONUS = 0.3;
const POSITIVE_MUTATOR_TRAITS = [
  "Altruistic", "Ambitious", "Caring", "Cool", "Diligent", "Disciplined", "Eloquent", "Fair",
  "FanFavorite", "Fearless", "FiredUp", "Flexible", "Healthy", "Loyal", "Motivated", "Relaxed",
  "Resourceful", "Sexy",
];
const NEGATIVE_MUTATOR_TRAITS = [
  "Timid", "Cheater", "ColdBlooded", "Cruel", "Devious", "Diva", "Egomaniac", "FaintHearted",
  "Feisty", "Gambler", "Lazy", "Manipulative", "Mercenary", "Obsessive", "Paranoid", "Renegade",
  "Scandalous", "Vindictive",
];
const ALL_MUTATOR_TRAITS = [...POSITIVE_MUTATOR_TRAITS, ...NEGATIVE_MUTATOR_TRAITS];
const POSITIVE_TRAIT_SET = new Set(POSITIVE_MUTATOR_TRAITS.map((t) => t.toLowerCase()));

// 2 Traits deterministisch aus dem Pool wählen (seed = Wurf).
/**
 * Zurueck an den Anfang der Buehne.
 *
 * Der "Weiter zu Disziplin 2"-Knopf sitzt UNTER der Arena. Ohne diesen Sprung stand man
 * nach dem Wechsel mitten in der Spieltags-Wertung und musste die neue Disziplin erst
 * wieder hochsuchen. Ziel ist der Arena-Container aus dem Shell (`foundation-matchday-arena`);
 * fehlt er, wird auf den Seitenanfang zurueckgefallen.
 */
function scrollArenaIntoView() {
  if (typeof document === "undefined") return;
  const container = document.getElementById("foundation-matchday-arena");
  if (container) {
    container.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function pickMutatorTraits(seed: number): string[] {
  const rng = mulberry32(seed);
  const pool = [...ALL_MUTATOR_TRAITS];
  const out: string[] = [];
  for (let i = 0; i < 2 && pool.length > 0; i += 1) {
    const idx = Math.floor(rng() * pool.length);
    out.push(pool.splice(idx, 1)[0]!);
  }
  return out;
}

// +6-Mods für die Traits, die dieser Spieler tatsächlich hat (case-insensitiv).
function traitMutatorMods(playerTraits: string[], chosenTraits: string[]): StageMod[] {
  const owned = new Set(playerTraits.map((t) => t.toLowerCase()));
  const mods: StageMod[] = [];
  for (const trait of chosenTraits) {
    if (owned.has(trait.toLowerCase())) {
      mods.push({ k: trait, sign: 1, amt: MUTATOR_TRAIT_BONUS });
    }
  }
  return mods;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

type StageMod = { k: string; sign: 1 | -1; amt: number; injury?: boolean };

// Echte Save-Werte als additive Mods, damit val + Σmods = net (die Modellrechnung).
function realMods(slot: DisciplineStageSlot): StageMod[] {
  const mods: StageMod[] = [];
  if (slot.fatiguePenalty > 0) {
    mods.push({ k: "Fatigue", sign: -1, amt: slot.fatiguePenalty });
  }
  if (slot.formSwing !== 0) {
    mods.push({
      k: slot.formSwing > 0 ? "Form" : "Formtief",
      sign: slot.formSwing > 0 ? 1 : -1,
      amt: Math.abs(slot.formSwing),
    });
  }
  return mods;
}

// Disziplin-eigene Slot-Labels — die ECHTEN Namen aus den Disziplin-Szenen
// (Etappen-Button, Ticker, Spotlight, Detail-Tabelle). Hardcodiert übernommen,
// damit sie den iframe-Abriss überleben. Für 3 Szenen ohne definierte Namen
// (mini-dm, battlefield, i-spy) ein thematischer Fallback.
const SLOT_VOCAB: Record<string, string[]> = {
  staffel: ["Start Runner", "Tempo Link", "Baton Tech", "Curve Runner", "Anchor"],
  spurt: ["Block Start", "Acceleration", "Top Speed", "Drive Phase", "Photo Finish"],
  "time-trial": ["Tempomacher", "Linienleser", "Windbrecher", "Zeitwächter", "Schlussspurt"],
  hockey: ["Power Forward", "Defensive Wall", "Playmaker", "Slot Finisher", "Kapitänsreihe"],
  football: ["Line Power", "Route Burst", "Field Read", "Red Zone", "Locker Leader"],
  basketball: ["Tip-Off", "Fast Break", "Downtown", "And-One", "Buzzer Beater", "Overtime"],
  wettessen: ["Amuse-Bouche", "Suppe", "Hauptgang", "Wildbret", "Dessert"],
  // 6 Einträge: gewichtheben/climbing/i-spy haben playerCount 6 (siehe lib/data/dataAdapter.ts) — mit nur
  // 5 Vokabeln fiel der letzte Slot auf das generische „Etappe 6" zurück.
  gewichtheben: ["Power Opener", "Safe Lift", "Pressure Lift", "Technical Lift", "Grip Anchor", "Maximalversuch"],
  climbing: ["Route Reader", "Grip Specialist", "Pace Climber", "Endurance Wall", "Summit Push", "Top-Out"],
  eiskunstlauf: ["Edge Control", "Jump Setup", "Spin Grace", "Crowd Moment", "Final Pose"],
  showcase: ["Stage Lead", "Crowd Hook", "Style Tech", "Big Moment", "Finale"],
  "speed-schach": ["Eröffnung", "Mustererkenner", "Zeitdruck", "Variantenrechner", "Endspiel-Anker"],
  fechten: ["Duelist", "Aggressor", "Defender", "Technician", "Final Touch"],
  tennis: ["Serve", "Return", "Rally Control", "Net Pressure", "Tiebreak Clutch"],
  breaking: ["First Blood", "Pain Threshold", "Stone Face", "Mind Fortress", "Unbroken"],
  "takeshis-castle": ["Gate Crash", "Balance Run", "Trap Reader", "Chaos Dodge", "Final Wall"],
  tdm: ["Opener", "Trader", "Anchor", "Lurker", "Closer"],
  // Szenen ohne definierte SLOTS — thematischer Fallback:
  battlefield: ["Ansturm", "Flanke", "Verteidigung", "Belagerung", "Sturm-Finale"],
  // Rollen-Klartext statt generischer "Runde N" (PR 6 des 6-PR-Opus-Plans 21.10., "Buehnen-
  // Anzeige"): dieselben sechs Rollen-Themen wie `MINI_DM_FFA_ROLLEN6`
  // (lib/resolve/mini-dm-pod-resolve.ts) / `DISCIPLINE_ROLE_THEMES["mini-dm"]`
  // (lib/lineups/matchday-slot-roles.ts), in exakt derselben Reihenfolge -- Mini-DM spielt seit
  // der 2-6-Spieler-Rueckkehr (21.10.) variabel k=2..6 Runden statt fest vier, s. SLOT_VOCAB-
  // Kommentar oben zu gewichtheben/climbing fuer dasselbe Muster (6 explizite Namen statt des
  // generischen "Etappe N"-Rueckfalls ab dem letzten Index).
  "mini-dm": ["Frontliner", "Finisher", "Trick Fighter", "Iron Guard", "Chaos Driver", "Last Hit"],
  "i-spy": ["Erster Fund", "Zweiter Fund", "Dritter Fund", "Vierter Fund", "Fünfter Fund", "Letzter Fund"],
};

// Skin je Disziplin: Akzentfarbe (Feldlinien + Wasserzeichen) + Hintergrund-
// Motiv. Farben als hsl() (kein Hex → Design-Token-Lint bleibt sauber).
// Athletik-Stadion (Aschenbahn + Rasen-Innenfeld + Ränge) — die volle Stimmung
// der Original-Staffel-Arena, Farben als hsl().
const STADIUM_ATHLETICS: StageEnv = {
  sky: ["hsl(28 38% 20%)", "hsl(28 42% 9%)"],
  stands: "hsl(28 36% 22%)",
  surface: ["hsl(20 74% 46%)", "hsl(12 68% 34%)", "hsl(7 70% 17%)"],
  line: "hsl(38 50% 88%)",
  infield: ["hsl(140 45% 32%)", "hsl(148 50% 20%)"],
};

// Weitere atmosphärische Umgebungen (Fable-Konzept) — Abnahme-Slice.
const ENV_ICE_RINK: StageEnv = {
  sky: ["hsl(214 78% 5%)", "hsl(210 55% 10%)"],
  stands: "hsl(210 45% 16%)",
  surface: ["hsl(200 50% 78%)", "hsl(202 44% 64%)", "hsl(203 42% 40%)"],
  line: "hsl(199 74% 60%)",
  glow: { color: "hsl(196 100% 87%)", kind: "spot" },
  deco: [{ kind: "sheen", color: "hsl(196 100% 90%)" }],
};
const ENV_VELODROME: StageEnv = {
  sky: ["hsl(216 45% 4%)", "hsl(214 40% 9%)"],
  stands: "hsl(214 35% 14%)",
  surface: ["hsl(213 35% 15%)", "hsl(212 32% 18%)", "hsl(214 40% 10%)"],
  line: "hsl(207 48% 80%)",
  glow: { color: "hsl(215 64% 53%)", kind: "finish" },
  deco: [{ kind: "spotlights", color: "hsl(48 30% 88%)", count: 2 }],
};
const ENV_JUNGLE: StageEnv = {
  sky: ["hsl(87 31% 6%)", "hsl(80 25% 10%)"],
  stands: "hsl(90 20% 9%)",
  surface: ["hsl(43 39% 67%)", "hsl(43 30% 55%)", "hsl(43 26% 42%)"],
  line: "hsl(45 45% 82%)",
  infield: ["hsl(96 30% 22%)", "hsl(100 32% 14%)"],
  deco: [
    { kind: "silhouette", color: "hsl(90 22% 7%)" },
    { kind: "lanterns", color: "hsl(28 90% 55%)", halo: "hsl(20 85% 45%)" },
  ],
};

// Showcase-Bühne mit Tiefe (Violett-Bühne) — stage-Primitive: die stage-Layer
// (Treppe/Podest/Spotlight) werden im Renderer selbst gezeichnet; env.line = Gold.
const ENV_SHOWSTAGE: StageEnv = {
  sky: ["hsl(268 30% 6%)", "hsl(268 35% 14%)"],
  stands: "hsl(268 40% 10%)",
  surface: ["hsl(268 40% 12%)", "hsl(268 45% 8%)", "hsl(268 50% 5%)"],
  line: "hsl(41 100% 77%)",
  deco: [
    { kind: "spotlights", color: "hsl(43 100% 85%)", count: 3 },
    { kind: "silhouette", color: "hsl(268 30% 4%)" },
  ],
};

// --- Restliche atmosphärische Umgebungen (Fable-Atmosphären-Vorlage, hsl) ---
const ENV_BATTLEFIELD: StageEnv = {
  sky: ["hsl(255 12% 4%)", "hsl(260 12% 9%)"],
  stands: "hsl(258 12% 12%)",
  surface: ["hsl(30 15% 30%)", "hsl(28 14% 22%)", "hsl(26 14% 15%)"],
  line: "hsl(38 48% 62%)",
  infield: ["hsl(90 12% 14%)", "hsl(95 12% 9%)"],
  deco: [
    { kind: "silhouette", color: "hsl(258 12% 7%)" },
    { kind: "lanterns", color: "hsl(20 90% 55%)", halo: "hsl(10 80% 40%)" },
  ],
};
const ENV_CHESS_HALL: StageEnv = {
  sky: ["hsl(30 30% 5%)", "hsl(28 32% 9%)"],
  stands: "hsl(30 28% 14%)",
  surface: ["hsl(36 30% 17%)", "hsl(34 28% 13%)", "hsl(30 26% 9%)"],
  line: "hsl(43 63% 62%)",
  deco: [{ kind: "checker", light: "hsl(42 40% 70%)", dark: "hsl(25 30% 18%)" }],
};
const ENV_FENCING_HALL: StageEnv = {
  sky: ["hsl(204 20% 5%)", "hsl(205 18% 9%)"],
  stands: "hsl(205 16% 14%)",
  surface: ["hsl(206 14% 20%)", "hsl(205 12% 16%)", "hsl(205 12% 11%)"],
  line: "hsl(200 17% 84%)",
  glow: { color: "hsl(48 30% 88%)", kind: "flood" },
  deco: [{ kind: "sheen", color: "hsl(200 20% 80%)" }],
};
const ENV_TENNIS_NIGHT: StageEnv = {
  sky: ["hsl(40 27% 5%)", "hsl(45 20% 8%)"],
  stands: "hsl(130 25% 12%)",
  surface: ["hsl(130 40% 16%)", "hsl(131 38% 12%)", "hsl(131 36% 9%)"],
  line: "hsl(45 36% 86%)",
  glow: { color: "hsl(48 30% 88%)", kind: "flood" },
};
const ENV_BANQUET: StageEnv = {
  sky: ["hsl(25 50% 5%)", "hsl(24 45% 9%)"],
  stands: "hsl(24 40% 14%)",
  surface: ["hsl(33 45% 25%)", "hsl(31 40% 19%)", "hsl(30 38% 13%)"],
  line: "hsl(38 41% 76%)",
  deco: [
    { kind: "lanterns", color: "hsl(41 79% 57%)", halo: "hsl(28 70% 40%)" },
    { kind: "banners", cloth: "hsl(12 55% 34%)", trim: "hsl(41 65% 55%)" },
  ],
};
const ENV_POWER_STAGE: StageEnv = {
  sky: ["hsl(135 15% 4%)", "hsl(130 12% 8%)"],
  stands: "hsl(130 12% 12%)",
  surface: ["hsl(24 40% 24%)", "hsl(24 40% 18%)", "hsl(24 38% 12%)"],
  line: "hsl(30 35% 68%)",
  glow: { color: "hsl(43 90% 80%)", kind: "spot" },
  deco: [{ kind: "spotlights", color: "hsl(43 90% 82%)", count: 2 }],
};
const ENV_FLOODLIT_STADIUM: StageEnv = {
  sky: ["hsl(135 15% 4%)", "hsl(139 18% 8%)"],
  stands: "hsl(139 16% 12%)",
  surface: ["hsl(139 45% 17%)", "hsl(140 42% 12%)", "hsl(140 40% 8%)"],
  line: "hsl(38 27% 80%)",
  glow: { color: "hsl(48 30% 88%)", kind: "flood" },
  deco: [{ kind: "grid", color: "hsl(140 30% 55%)" }],
};
const ENV_ICE_STADIUM: StageEnv = {
  sky: ["hsl(210 58% 5%)", "hsl(208 50% 9%)"],
  stands: "hsl(208 40% 14%)",
  surface: ["hsl(200 45% 74%)", "hsl(202 42% 58%)", "hsl(203 40% 36%)"],
  line: "hsl(197 78% 88%)",
  glow: { color: "hsl(197 90% 85%)", kind: "spot" },
  deco: [{ kind: "sheen", color: "hsl(197 90% 88%)" }],
};
const ENV_BATTLE_STAGE: StageEnv = {
  sky: ["hsl(15 40% 3%)", "hsl(8 45% 7%)"],
  stands: "hsl(8 30% 12%)",
  surface: ["hsl(10 40% 11%)", "hsl(8 42% 8%)", "hsl(8 42% 5%)"],
  line: "hsl(30 35% 82%)",
  deco: [
    { kind: "grid", color: "hsl(1 72% 48%)" },
    { kind: "spotlights", color: "hsl(44 80% 60%)", count: 2 },
  ],
};
const ENV_NEON_SEARCH: StageEnv = {
  sky: ["hsl(267 44% 5%)", "hsl(270 40% 9%)"],
  stands: "hsl(268 35% 13%)",
  surface: ["hsl(268 35% 12%)", "hsl(268 38% 9%)", "hsl(268 38% 6%)"],
  line: "hsl(271 61% 80%)",
  deco: [
    { kind: "grid", color: "hsl(272 70% 60%)" },
    { kind: "sheen", color: "hsl(271 60% 70%)" },
  ],
};
// Taktisches Deathmatch-HUD für TDM: kaltes Schwarz mit Neon-Rot-Anflug, rote
// Rasterlinien statt Skyline — Scoreboard/Kill-Feed statt 3D-Feld. Farben als hsl().
const ENV_TDM_HUD: StageEnv = {
  sky: ["hsl(222 28% 4%)", "hsl(2 34% 7%)"],
  stands: "hsl(2 24% 11%)",
  surface: ["hsl(222 20% 10%)", "hsl(222 22% 6%)", "hsl(2 26% 5%)"],
  line: "hsl(2 76% 64%)",
  deco: [{ kind: "grid", color: "hsl(2 70% 46%)" }],
};

// Berg-Panorama für den Gipfelsturm (Climbing): dämmriger Himmel → warmer Horizont,
// Fels-Oberfläche, Schnee-Linien, Sonne als Spot-Glow. Farben als hsl().
const ENV_MOUNTAIN: StageEnv = {
  sky: ["hsl(214 55% 20%)", "hsl(28 46% 40%)"],
  stands: "hsl(220 18% 26%)",
  surface: ["hsl(220 16% 24%)", "hsl(220 16% 17%)", "hsl(222 18% 12%)"],
  line: "hsl(200 30% 90%)",
  glow: { color: "hsl(38 90% 78%)", kind: "spot" },
};
// Parkett-Court für die Basketball-Wurfkarte: warmes Holz, cremefarbene Linien,
// Hallen-Spot. Farben als hsl().
const ENV_COURT: StageEnv = {
  sky: ["hsl(24 30% 8%)", "hsl(24 30% 12%)"],
  stands: "hsl(24 30% 14%)",
  surface: ["hsl(30 55% 55%)", "hsl(28 52% 45%)", "hsl(26 50% 34%)"],
  line: "hsl(40 60% 90%)",
  glow: { color: "hsl(45 90% 82%)", kind: "spot" },
};

// Warme Nahkampf-Dojo-Arena für Mini-DM (Auto-Battler-Pit): warmes Rot/Gold statt
// TDMs kaltem Schwarz-Rot-HUD. Der native duelhp-Zweig zeichnet den Pit selbst
// (eigene warme Radial-Stimmung + Gold-Ränder); dieses env hält die Identität für
// etwaige Nicht-Native-Fallbacks konsistent. Farben als hsl().
const ENV_ARENA_PIT: StageEnv = {
  sky: ["hsl(340 30% 12%)", "hsl(20 24% 7%)"],
  stands: "hsl(20 24% 13%)",
  surface: ["hsl(35 34% 34%)", "hsl(30 30% 24%)", "hsl(24 26% 15%)"],
  line: "hsl(45 82% 62%)",
  glow: { color: "hsl(45 88% 64%)", kind: "spot" },
  deco: [{ kind: "banners", cloth: "hsl(356 55% 30%)", trim: "hsl(45 65% 55%)" }],
};

const DISCIPLINE_SKIN: Record<string, { accent: string; motif: StageMotif; env?: StageEnv }> = {
  staffel: { accent: "hsl(14 80% 58%)", motif: "chevrons", env: STADIUM_ATHLETICS },
  spurt: { accent: "hsl(38 90% 58%)", motif: "chevrons", env: STADIUM_ATHLETICS },
  "takeshis-castle": { accent: "hsl(160 55% 50%)", motif: "grid", env: ENV_JUNGLE },
  "mini-dm": { accent: "hsl(45 82% 60%)", motif: "combat", env: ENV_ARENA_PIT },
  battlefield: { accent: "hsl(80 45% 52%)", motif: "combat", env: ENV_BATTLEFIELD },
  "time-trial": { accent: "hsl(190 75% 56%)", motif: "chevrons", env: ENV_VELODROME },
  "speed-schach": { accent: "hsl(215 28% 64%)", motif: "board", env: ENV_CHESS_HALL },
  fechten: { accent: "hsl(210 62% 66%)", motif: "combat", env: ENV_FENCING_HALL },
  tennis: { accent: "hsl(90 62% 55%)", motif: "court", env: ENV_TENNIS_NIGHT },
  wettessen: { accent: "hsl(32 78% 60%)", motif: "plates", env: ENV_BANQUET },
  basketball: { accent: "hsl(24 85% 57%)", motif: "court", env: ENV_COURT },
  gewichtheben: { accent: "hsl(210 14% 64%)", motif: "weights", env: ENV_POWER_STAGE },
  climbing: { accent: "hsl(16 62% 56%)", motif: "grid", env: ENV_MOUNTAIN },
  eiskunstlauf: { accent: "hsl(195 70% 72%)", motif: "ice", env: ENV_ICE_RINK },
  showcase: { accent: "hsl(310 62% 63%)", motif: "stage", env: ENV_SHOWSTAGE },
  football: { accent: "hsl(140 55% 50%)", motif: "court", env: ENV_FLOODLIT_STADIUM },
  hockey: { accent: "hsl(205 72% 63%)", motif: "court", env: ENV_ICE_STADIUM },
  breaking: { accent: "hsl(275 60% 65%)", motif: "stage", env: ENV_BATTLE_STAGE },
  "i-spy": { accent: "hsl(260 58% 65%)", motif: "grid", env: ENV_NEON_SEARCH },
  tdm: { accent: "hsl(2 78% 62%)", motif: "combat", env: ENV_TDM_HUD },
};

function slotLabel(disciplineId: string, index: number, total: number): string {
  const vocab = SLOT_VOCAB[disciplineId];
  if (vocab && vocab[index]) return vocab[index];
  if (total <= 1) return "Einzel";
  return `Etappe ${index + 1}`;
}

/** So lange laeuft die Disziplin, bevor die Buchung vorgerechnet wird (die Buehne laedt vorher in Ruhe). */
const VORRECHNEN_NACH_MS = 6_000;

/**
 * Legt Spieler auf IHRE Slot-Position statt sie dicht durchzureichen — Ticket #35.
 *
 * Die Laenge richtet sich nach dem hoechsten besetzten Slot, unbesetzte Etappen bleiben `null`.
 * Ein Team, das lueckenlos ab Slot 0 aufstellt (der Regelfall, so fuellt die KI), bekommt damit
 * exakt dasselbe Array wie vorher — die Aenderung wird nur dort sichtbar, wo wirklich eine Luecke
 * ist.
 */
function verteileAufSlots<Q extends { slotIndex?: number }, R>(
  eintraege: readonly Q[],
  bauen: (eintrag: Q) => R,
): Array<R | null> {
  if (eintraege.length === 0) return [];
  const laenge = eintraege.reduce((max, eintrag) => Math.max(max, (eintrag.slotIndex ?? 0) + 1), 0);
  const bahnen: Array<R | null> = Array.from({ length: Math.max(laenge, eintraege.length) }, () => null);
  let naechsteFreie = 0;
  for (const eintrag of eintraege) {
    // Ohne `slotIndex` (alte Spielstaende, Modell-Modus) der bisherige dichte Weg — nichts erfinden.
    const ziel = eintrag.slotIndex ?? naechsteFreie;
    const platz = ziel >= 0 && ziel < bahnen.length && bahnen[ziel] == null ? ziel : naechsteFreie;
    bahnen[platz] = bauen(eintrag);
    naechsteFreie = Math.max(naechsteFreie, platz + 1);
  }
  return bahnen;
}

export default function DisciplineStageArena({
  gameState,
  selectedTeamId,
  activeManagerTeamId,
  saveId,
  seasonId,
  matchdayId,
  onAdvanceMatchday,
  onCommitDiscipline,
  onPrepareDiscipline,
  onOpenPlayer,
  onOpenTeam,
  onOpenLineup,
  onOpenLineupForTeam,
  roomContext,
  canonicalRatingByPlayerId,
}: DisciplineStageArenaProps) {
  /**
   * Audit-Punkt 2 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md): „Mein Team" hing bisher NUR an der
   * lokalen Auswahl (`activeManagerTeamId`/`selectedTeamId`), nie am Raum-Besitz. Fehlte der
   * `team=`-Parameter (Direktaufruf, Lesezeichen, Reload), griff ein Rückfall auf `user_local` —
   * bei Franky also FÄLSCHLICH Chris' Team, samt „★ Dein Team", Podest-Rahmen, Endstands-Zeile
   * und „DEIN LÄUFER" (alles hängt kaskadierend an `ownTeamId`, siehe `isOwn`-Zuweisungen unten).
   *
   * Im Raum entscheidet deshalb der Besitz aus `teamControlSettings` (`getTeamOwner`), nicht die
   * lokale Auswahl — abgeglichen gegen `roomContext.ownerId`, NICHT `roomContext.userId`:
   * `userId` ist ohne Login ein zufälliger `user-<uuid>`-String, der mit keinem gespeicherten
   * `ownerId` übereinstimmt (siehe Kommentar an `FoundationRoomContext.ownerId`,
   * `lib/room/foundation-room-context-client.ts` — von der Sitzrolle abgeleitet, exakt der Raum
   * hier gebraucht wird). Fehlt `ownerId` (alter Link/Zuschauer-Sitz), bleibt die Zeile beim
   * lokalen Wert — kein Verschlechtern gegenüber vorher. Gehört die lokale Auswahl nicht dem
   * Teilnehmer, wird auf dessen erstes eigenes Team umgezogen. Solo (`roomContext` ist `null`)
   * bleibt exakt wie vorher — kein Verhaltensunterschied.
   */
  const ownTeamId = useMemo(() => {
    const localTeamId = activeManagerTeamId ?? selectedTeamId ?? null;
    if (!roomContext?.ownerId) {
      return localTeamId;
    }
    const controlSettings = gameState?.seasonState?.teamControlSettings ?? {};
    const belongsToSelf = (teamId: string | null | undefined) => {
      if (!teamId) return false;
      const settings = controlSettings[teamId];
      return Boolean(settings) && getTeamOwner(settings) === roomContext.ownerId;
    };
    if (belongsToSelf(localTeamId)) {
      return localTeamId;
    }
    const ownedTeam = (gameState?.teams ?? []).find((team) => belongsToSelf(team.teamId));
    return ownedTeam?.teamId ?? localTeamId;
  }, [activeManagerTeamId, selectedTeamId, roomContext, gameState?.seasonState?.teamControlSettings, gameState?.teams]);

  // Drawer-Overlay über der laufenden Arena. WICHTIG: drawerTarget fließt NICHT in
  // den Arena-key oder das teams-Memo ein — sonst würde ein Klick die Arena
  // remounten und zurücksetzen (genau der Bug, den der Drawer ersetzt).
  const [drawerTarget, setDrawerTarget] = useState<DisciplineStageDrawerTarget>(null);
  // Hover zeigt eine kompakte, am MAUS-CURSOR verankerte Vorschau (NICHT den vollen
  // rechten Drawer). Der volle Drawer öffnet ausschließlich per KLICK (gepinnt).
  const [hoverPreview, setHoverPreview] = useState<DisciplineStageHoverTarget>(null);
  // Letzte Cursor-Position (window-weit). Die Hover-Handler der Arena tragen keine
  // Koordinaten, daher lesen wir hier die aktuelle Position beim Hover-Eintritt aus.
  const cursorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onMove = (event: MouseEvent) => {
      cursorRef.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  const openDrawerPinned = (target: NonNullable<DisciplineStageDrawerTarget>) => {
    setHoverPreview(null); // Klick pinnt den vollen Drawer → Hovercard schließen
    setDrawerTarget(target);
  };
  const previewPlayer = (id: string | null) => {
    if (id != null) {
      const { x, y } = cursorRef.current;
      setHoverPreview({ kind: "player", id, x, y });
    } else {
      setHoverPreview(null);
    }
  };
  const previewTeam = (teamId: string | null) => {
    if (teamId != null) {
      const { x, y } = cursorRef.current;
      setHoverPreview({ kind: "team", id: teamId, x, y });
    } else {
      setHoverPreview(null);
    }
  };

  const disciplines = useMemo(
    () =>
      [...(gameState?.disciplines ?? [])].sort(
        (a, b) => (a.displayOrder ?? a.originalOrder ?? 0) - (b.displayOrder ?? b.originalOrder ?? 0),
      ),
    [gameState?.disciplines],
  );

  const defaultDisciplineId = useMemo(() => {
    // Erst die Disziplin des laufenden Spieltags (sonst zeigt die Ladeseite nach einem Neuladen kurz „Staffel“): D1, nach gebuchter D1 die D2.
    if (matchdayId) {
      try {
        const eintrag = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
        const stand = getMatchdayScoringProgress(gameState, matchdayId);
        const d1 = eintrag?.discipline1?.disciplineId;
        const d2 = eintrag?.discipline2?.disciplineId;
        const gemerkt = leseArenaDisziplin(`${saveId}|${seasonId}|${matchdayId}`);
        const erste = gemerkt && (gemerkt === d1 || gemerkt === d2) ? gemerkt : stand?.d1.scored && !stand?.d2.scored && d2 ? d2 : (d1 ?? d2);
        if (erste && disciplines.some((d) => d.id === erste)) return erste;
      } catch {
        // Spielplan unlesbar: Rückfall wie bisher.
      }
    }
    if (disciplines.some((d) => d.id === "staffel")) {
      return "staffel";
    }
    return disciplines.find((d) => NATIVE_PRIMITIVE[d.id])?.id ?? disciplines[0]?.id ?? "staffel";
  }, [disciplines, gameState, matchdayId, saveId, seasonId]);

  const [disciplineId, setDisciplineId] = useState<string>(defaultDisciplineId);
  // Fuer den Nachlade-Poll: er soll beim Wechsel der Disziplin nicht neu anlaufen.
  const gezeigteDisziplinRef = useRef(disciplineId);
  useEffect(() => {
    gezeigteDisziplinRef.current = disciplineId;
  }, [disciplineId]);
  const [mode, setMode] = useState<"real" | "random">("real");
  const [seed, setSeed] = useState<number>(1);

  // Dev-/Test-Chrome (Modus-Umschalter, Modell-Check, Lesehilfe) ist standardmäßig
  // versteckt: die Bühne wirkt wie ein Spiel, nicht wie ein Dev-Tool. Nur mit ?dev
  // in der URL oder localStorage-Flag erscheint die Test-Oberfläche wieder. Lesen im
  // Effect (nicht beim ersten Render) verhindert SSR-Hydration-Mismatch.
  const [devMode, setDevMode] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasQuery = new URLSearchParams(window.location.search).has("dev");
    const hasFlag = window.localStorage.getItem("oly-stage-dev") === "1";
    if (hasQuery || hasFlag) setDevMode(true);
  }, []);

  const model = useMemo(
    () => buildDisciplineStageModel(gameState, disciplineId, ownTeamId),
    [gameState, disciplineId, ownTeamId],
  );

  // Lookups (Kürzel/Logo je Team, Portrait je Spieler) für das Engine-Mapping.
  const teamMetaById = useMemo(() => {
    const map = new Map<string, StageTeamMeta>();
    for (const team of gameState?.teams ?? []) {
      map.set(team.teamId, {
        code: team.shortCode,
        name: team.name,
        logoUrl: getTeamLogoBrowserUrl(team.teamId, team.logoPath ?? null),
      });
    }
    return map;
  }, [gameState?.teams]);

  const portraitById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const player of gameState?.players ?? []) {
      map.set(player.id, getPlayerPortraitBrowserUrl(player.id, player.portraitUrl ?? null, player.portraitPath ?? null));
    }
    return map;
  }, [gameState?.players]);

  const playerNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const player of gameState?.players ?? []) {
      map.set(player.id, player.name);
    }
    return map;
  }, [gameState?.players]);

  /**
   * Tasks #21/#24a (Basketball-Sprungball/Eishockey-Bully, Chris 13.10. — docs/design/
   * chris-feedback-breite-runde-13-10.md Abschnitt "Basketball" Punkt 21 / "Eishockey" Punkt
   * 24): „die 2 größten Spieler oder die 'Centers'" sollen den Sprungball/Bully ausführen —
   * dafür braucht die Arena eine Körpergröße je Spieler. `attributeSheetStats.height` ist bei
   * vielen (insb. älteren) Spielern noch `null` (echte Werte kommen erst später von Chris, s.
   * `lib/player-generator/provisional-height.ts`); `ermittleSpielerHoehe` ist dafür der EINZIGE
   * vorgesehene sichere Zugriffspfad (echte Height, sonst Rasse/Subklassen-Schätzung) — betrifft
   * NICHT die gesperrte Eignungsmatrix (`official-discipline-weights.ts`), height ist dort kein
   * Attribut.
   */
  const playerHeightById = useMemo(() => {
    const map = new Map<string, number>();
    for (const player of gameState?.players ?? []) {
      map.set(
        player.id,
        ermittleSpielerHoehe(player.attributeSheetStats?.height ?? null, player.race, player.subclasses),
      );
    }
    return map;
  }, [gameState?.players]);

  // Kanonische Ratings (OVR/Rang/PP/MVS) je Spieler für Drawer, Hover-Vorschau, Chips
  // und Star-Rahmen — EINMAL je gameState memoisiert.
  //
  // Quelle bevorzugt `canonicalRatingByPlayerId` (Server-Slice auf dem vollen Save,
  // dieselbe wie Kader/Spielerprofil/Ranglisten). Der lokale Fallback
  // `buildPlayerRatingContractMap(gameState)` rechnet aus dem KOMPAKTEN Client-Payload
  // nach — `disciplineResults`/`matchdayResults` sind darin bis auf den aktiven Spieltag
  // gestrichen, und der daraus gebaute Saison-Punkte-Ledger ist entsprechend falsch. Das
  // ergab in der Buehne eine plausible, aber FALSCHE OVR (gemessen an einem Spielstand
  // mit 5 abgeschlossenen Spieltagen: kanonisch 58,87, lokal 81,61 fuer denselben
  // Spieler) statt der ligaweiten OVR "aus allen Spieltagen", die ueberall sonst steht
  // — siehe docs/CLIENT_PAYLOAD_LEERE_ABLEITUNGEN.md. Der Fallback bleibt nur fuer
  // Kontexte ohne Shell (z. B. `dev-arena`-Vorschau), die keine kanonische Karte liefern.
  const ratingByPlayerId = useMemo<Map<string, PlayerRatingContractRow>>(() => {
    if (canonicalRatingByPlayerId && canonicalRatingByPlayerId.size > 0) {
      return canonicalRatingByPlayerId;
    }
    try {
      return buildPlayerRatingContractMap(gameState);
    } catch {
      return new Map<string, PlayerRatingContractRow>();
    }
  }, [gameState, canonicalRatingByPlayerId]);

  // Echte Resolve-Preview der Arena laden (nur wenn Matchday-Kontext vorhanden).
  const [preview, setPreview] = useState<LegacyMatchdayResolvePreview | null>(null);
  const vorschauRef = useRef(preview);
  useEffect(() => {
    vorschauRef.current = preview;
  }, [preview]);
  /**
   * ARENA-VORLAUF-STATUS, NUR FUERS NACHLADEN (Latenz-Fix 18.10., Chris' Top-Prio-Meldung "das darf
   * nicht passieren ... muss direkt starten"): `/api/matchday/arena-base` liefert seit PR 3
   * (K1) ein `arenaVorlauf`-Feld (`{status, disziplinen}`), das diese Komponente bisher komplett
   * ignorierte. Die Buehne zeigte dadurch sofort die SCHNELLE PPS-Duell-Vorschau (kein Chromium im
   * Request, s. `loadMatchdayArenaBase()`), aber NIE automatisch die echten Arena-Duell-Zeilen,
   * sobald der Hintergrund-Vorlauf fertig wurde -- nur ein manueller Reload half. `previewState`
   * bleibt bewusst UNBERUEHRT davon (kein Spinner, kein Blockieren): die Buehne startet weiter
   * sofort, dieses Feld steuert nur den stillen Nachlade-Poll unten und den kleinen Hinweis-Badge.
   */
  const [arenaVorlaufStatus, setArenaVorlaufStatus] = useState<ArenaVorlaufStatus | null>(null);
  // FORTSCHRITT DES VORLAUFS (18.11., Chris: "lange Wartezeit nach Einsatzliste abgeben"): welche
  // Disziplinen der Server gerade rechnet und welche fertig sind (`leseArenaVorlaufFortschritt`), fuer
  // "Arena wird vorbereitet … Climbing 1/2". Nur Anzeige.
  const [arenaVorlaufFortschritt, setArenaVorlaufFortschritt] = useState<{
    geplant: string[];
    fertig: string[];
    laufendSeitMs: number;
  } | null>(null);
  const [briefingItems, setBriefingItems] = useState<
    { teamId: string; currentRank: number | null; projectedRank: number | null }[]
  >([]);
  // Saison-Standings-Vorschau (Rang/Punkte VOR und projiziert NACH dem Spieltag) für das
  // Team-Matchday-PP-Panel unten — die Briefing-Items tragen nur currentRank, hier stecken
  // projectedRank/projectedPoints/pointsDelta drin.
  const [standingsItems, setStandingsItems] = useState<MatchdayPanelStandingRow[]>([]);
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "ready" | "unavailable">("idle");
  // Erlaubt manuelles Neuladen der Engine-Preview (Retry-Button), falls der erste Versuch
  // fehlschlägt/hängt — ohne den Retry säßen normale Spieler bei „unavailable" still fest.
  const [previewReloadNonce, setPreviewReloadNonce] = useState(0);
  // „Arena erneut laden“: der nächste Abruf lässt das Arena-Spiel neu rechnen (einmalig, s. `holeArenaSpielNeu`).
  const arenaErneutRef = useRef(false);
  // Stille Wiederholungen nach einem gescheiterten Abruf (s. arena-lade-zustand.ts), je Spielstand/Spieltag/Team.
  const ladeWiederholungen = useRef<{ schluessel: string; anzahl: number }>({ schluessel: "", anzahl: 0 });
  // Gescheitert, aber die nächste stille Wiederholung ist schon geplant: für den Vorraum lädt es noch.
  const [wiederholungGeplant, setWiederholungGeplant] = useState(false);
  /**
   * „Tafel gelesen, ab auf die Bühne." Bewusst NUR im Komponentenzustand und nicht im Spielstand:
   * die Tafel soll vor JEDEM Spieltag einmal kommen (das war Chris' Anliegen), aber wer sie
   * weggeklickt hat, soll beim Hin- und Herwechseln nicht wieder darauf landen. Ein neuer Spieltag
   * mountet die Arena neu, damit steht der Merker wieder auf `false`.
   */
  const [preMatchdayDismissed, setPreMatchdayDismissed] = useState(false);

  /**
   * Stand der Aufstellungen dieses Spieltags. Teil des Cache-Schluessels UND Ausloeser des Effekts
   * darunter: ziehen die KI-Aufstellungen nach, waehrend die Buehne offen steht, muss die Preview
   * neu geholt werden. Vorher blieb die alte stehen — und gebucht wurde spaeter etwas anderes,
   * als ueber den Schirm gelaufen war.
   */
  const lineupRevision = useMemo(
    () =>
      buildMatchdayLineupRevision(gameState?.seasonState?.lineupDrafts, {
        seasonId: seasonId ?? "",
        matchdayId: matchdayId ?? "",
      }),
    [gameState?.seasonState?.lineupDrafts, seasonId, matchdayId],
  );

  // DER ENDSTAND BLEIBT STEHEN (02.01., s. arena-endstand-halten.ts): jede neue Vorschau geht hier durch. Ein schon angesehenes Spiel
  // verschwindet nicht, nur weil der Server den Spieltag gerade neu rechnet.
  const angeschautSchluessel = `${saveId ?? ""}|${seasonId ?? ""}|${matchdayId ?? ""}|${ownTeamId ?? ""}`;
  const angeschautRef = useRef<{ fuer: string; ids: Set<string> }>({ fuer: "", ids: new Set() });
  const merkeAngeschaut = useCallback(
    (id: string) => {
      if (angeschautRef.current.fuer !== angeschautSchluessel) angeschautRef.current = { fuer: angeschautSchluessel, ids: new Set() };
      angeschautRef.current.ids.add(id);
    },
    [angeschautSchluessel],
  );
  const [gehalteneDisziplinen, setGehalteneDisziplinen] = useState<string[]>([]);
  const uebernimmVorschau = useCallback(
    (neu: LegacyMatchdayResolvePreview | null) => {
      const stand = halteAngeschauteSpiele({
        bisher: vorschauRef.current,
        neu,
        angeschaut: angeschautRef.current.fuer === angeschautSchluessel ? angeschautRef.current.ids : new Set<string>(),
        spieltag: { saveId: saveId ?? "", seasonId: seasonId ?? "", matchdayId: matchdayId ?? "" },
      });
      setPreview(stand.preview);
      setGehalteneDisziplinen(stand.gehalten);
      return stand.preview;
    },
    [angeschautSchluessel, saveId, seasonId, matchdayId],
  );

  useEffect(() => {
    if (!saveId || !seasonId || !matchdayId) {
      setPreviewState("unavailable");
      return;
    }
    const controller = new AbortController();

    // Session-Cache zuerst: Der Lineup→Arena-Übergang füllt ihn während der Übergabe-Animation
    // vor (prefetchMatchdayArenaBase mit includeDetails), und beim Zurückwechseln in die Arena
    // liegt das Bundle ohnehin noch. Vorher lud die Arena bei JEDEM Mount neu — der teuerste
    // Teil des Öffnens (Resolve-Preview für 32 Teams, ~1 s Serverzeit) lief also immer wieder.
    // Der Schlüssel trägt `includeDetails`, ein Light-Prefetch kann hier also nicht treffen.
    const sessionKey = buildMatchdayArenaBaseSessionKey({
      saveId,
      seasonId,
      matchdayId,
      teamId: ownTeamId ?? "",
      source: "sqlite",
      includeDetails: true,
      lineupRevision,
    });
    // Beim manuellen Retry (previewReloadNonce > 0) den Cache bewusst ÜBERSPRINGEN: Wer auf
    // „Engine erneut laden" drückt, will einen echten neuen Versuch — ein Cache-Treffer würde
    // sonst immer dasselbe (womöglich leere) Ergebnis zurückgeben und der Button wäre wirkungslos.
    const cached =
      previewReloadNonce > 0
        ? null
        : getMatchdayArenaBaseBundle<{
            resolvePreview?: { preview?: unknown } | null;
            briefingStandings?: { items?: unknown } | null;
            standingsPreview?: { items?: unknown } | null;
            arenaVorlauf?: {
              status?: ArenaVorlaufStatus | null;
              fortschritt?: { geplant: string[]; fertig: string[]; laufendSeitMs: number } | null;
            } | null;
          }>(sessionKey);
    if (cached) {
      const cachedPreview = (cached.resolvePreview?.preview ?? null) as typeof preview;
      const gezeigteVorschau = uebernimmVorschau(cachedPreview);
      setBriefingItems(Array.isArray(cached.briefingStandings?.items) ? (cached.briefingStandings.items as MatchdayPanelStandingRow[]) : []);
      setStandingsItems(Array.isArray(cached.standingsPreview?.items) ? (cached.standingsPreview.items as MatchdayPanelStandingRow[]) : []);
      setPreviewState(gezeigteVorschau ? "ready" : "unavailable");
      setArenaVorlaufStatus(cached.arenaVorlauf?.status ?? null);
      setArenaVorlaufFortschritt(cached.arenaVorlauf?.fortschritt ?? null);
      return;
    }

    setPreviewState("loading");
    const query = new URLSearchParams({ saveId, seasonId, matchdayId, teamId: ownTeamId ?? "", source: "sqlite", includeDetails: "1" });
    if (arenaErneutRef.current) query.set("arenaErneut", "1");
    arenaErneutRef.current = false;
    const ladeSchluessel = `${saveId}|${seasonId}|${matchdayId}|${ownTeamId ?? ""}`;
    if (ladeWiederholungen.current.schluessel !== ladeSchluessel) {
      ladeWiederholungen.current = { schluessel: ladeSchluessel, anzahl: 0 };
    }
    let wiederholung: number | undefined;
    const spaeterNochmal = () => {
      const pause = naechsteArenaLadeWiederholungMs(ladeWiederholungen.current.anzahl);
      setWiederholungGeplant(pause != null);
      if (pause == null) return;
      wiederholung = window.setTimeout(() => {
        ladeWiederholungen.current.anzahl += 1;
        setPreviewReloadNonce((nonce) => nonce + 1);
      }, pause);
    };
    const url = `/api/matchday/arena-base?${query.toString()}`;
    const frisch = () => fetch(url, { cache: "no-store", signal: controller.signal }).then((res) => (res.ok ? res.json() : null));
    // Holt der Sprung aus der Einsatzliste gerade genau diese Antwort, wird sie uebernommen statt ein zweites Mal gerechnet.
    const vorab = uebernimmLaufendenArenaVorabruf<Awaited<ReturnType<Response["json"]>>>(url);
    (vorab ? vorab.then((antwort) => antwort ?? frisch()) : frisch())
      .then((payloadJson) => {
        // Genau wie im catch-Zweig: eine Antwort, die schon eingereiht war, als der Effekt
        // aufgeräumt wurde (Spieltags-/Team-Wechsel), darf den State nicht mehr beschreiben —
        // sonst blitzt die Vorschau des alten Spieltags auf, bis der neue Request antwortet.
        if (controller.signal.aborted) return;
        const enginePreview = payloadJson?.resolvePreview?.preview ?? null;
        // Für den nächsten Besuch (Tab-Wechsel, Rückkehr aus dem Spielerprofil) mitschreiben —
        // dieselbe Ablage, aus der der Lineup→Arena-Übergang vorbefüllt. Ohne Vorschau nichts merken,
        // sonst bekäme der nächste Besuch dieselbe leere Antwort.
        if (payloadJson?.context && enginePreview) {
          setMatchdayArenaBaseBundle(sessionKey, payloadJson);
        }
        if (enginePreview) {
          ladeWiederholungen.current.anzahl = 0;
        } else {
          spaeterNochmal();
        }
        const gezeigteVorschau = uebernimmVorschau(enginePreview);
        setBriefingItems(Array.isArray(payloadJson?.briefingStandings?.items) ? payloadJson.briefingStandings.items : []);
        setStandingsItems(Array.isArray(payloadJson?.standingsPreview?.items) ? payloadJson.standingsPreview.items : []);
        setPreviewState(gezeigteVorschau ? "ready" : "unavailable");
        setArenaVorlaufStatus(payloadJson?.arenaVorlauf?.status ?? null);
        setArenaVorlaufFortschritt(payloadJson?.arenaVorlauf?.fortschritt ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          const gezeigteVorschau = uebernimmVorschau(null);
          setBriefingItems([]);
          setStandingsItems([]);
          setPreviewState(gezeigteVorschau ? "ready" : "unavailable");
          setArenaVorlaufStatus(null);
          spaeterNochmal();
        }
      });
    return () => {
      controller.abort();
      window.clearTimeout(wiederholung);
    };
  }, [saveId, seasonId, matchdayId, ownTeamId, previewReloadNonce, lineupRevision, uebernimmVorschau]);

  /**
   * STILLER NACHLADE-POLL (Latenz-Fix 18.10.): solange `arenaVorlaufStatus === "in_progress"`,
   * fragt die Buehne denselben Endpunkt in kurzem Abstand erneut ab — OHNE `previewState`
   * anzuruehren (kein Spinner, kein Re-Mount, die bereits gezeigte PPS-Duell-Vorschau bleibt
   * stehen). Sobald der Vorlauf "ready"/"failed" meldet (oder der Server gar keinen Vorlauf mehr
   * kennt, `null`), ersetzt genau EIN leiser Refresh die Vorschau durch die dann echten
   * Arena-Duell-Zeilen — der Spieler sieht den Sprung, aber nie ein Laden/Warten davor. Zaehlt NUR
   * Versuche, keine Wanduhr: `ARENA_VORLAUF_STAGE_POLL_MAX_VERSUCHE` deckt denselben Worst-Case
   * (zwei automatische Versuche je Disziplin, zwei Disziplinen seriell hinter dem Chromium-
   * Semaphor, grosszuegige Reserve) wie `ARENA_VORLAUF_POLL_MAX_VERSUCHE` beim Buchen
   * (`use-foundation-shell-router-body-scope.tsx`) — nur mit kuerzerem Intervall, weil hier
   * niemand auf einen Buchungs-Klick wartet, der Poll also ruhig oefter, aber leiser nachsehen darf.
   */
  useEffect(() => {
    if (arenaVorlaufStatus !== "in_progress" || !saveId || !seasonId || !matchdayId) {
      return undefined;
    }
    const controller = new AbortController();
    let versuch = 0;
    const ARENA_VORLAUF_STAGE_POLL_INTERVAL_MS = 4_000;
    const ARENA_VORLAUF_STAGE_POLL_MAX_VERSUCHE = 225; // ~15 Minuten Reserve, s. Kommentar oben.
    // SCHNELL ZUERST (18.11., Wartezeit-Befund): ein Spieltags-Vorlauf ist meist nach wenigen Sekunden
    // fertig; mit festen 4 s wartete die Buehne danach im Mittel noch ~2 s, bis sie es merkte. Die ersten
    // 20 Abfragen (~20 s) gehen deshalb im Sekundentakt -- die Status-Abfrage ohne Details ist billig
    // (s. Kommentar oben) --, danach wie bisher alle 4 s. Die Gesamtreserve (Versuche) bleibt.
    const ARENA_VORLAUF_STAGE_POLL_SCHNELL_MS = 1_000;
    const ARENA_VORLAUF_STAGE_POLL_SCHNELL_VERSUCHE = 20;

    const sessionKey = buildMatchdayArenaBaseSessionKey({
      saveId,
      seasonId,
      matchdayId,
      teamId: ownTeamId ?? "",
      source: "sqlite",
      includeDetails: true,
      lineupRevision,
    });
    const basisParams = { saveId, seasonId, matchdayId, teamId: ownTeamId ?? "", source: "sqlite" };
    // OPUS-REVIEW PR #1290: der STATUS-Poll fragt OHNE Details (`arenaVorlauf` liefert die Route
    // unabhaengig davon) -- waehrend genau dieser Wartezeit rechnen auf dem 2-vCPU-CX23 bis zu zwei
    // Chromium-Prozesse, und ein voller Detail-Payload (Resolve-Vorschau 32 Teams + Tabelle) alle 4s
    // je offenem Tab nimmt ihnen nur CPU weg. Die Details holt GENAU EIN Abruf, sobald der Vorlauf
    // terminal ist.
    const statusQuery = new URLSearchParams({ ...basisParams, includeDetails: "0" });
    const detailQuery = new URLSearchParams({ ...basisParams, includeDetails: "1" });
    const holeJson = async (query: URLSearchParams) => {
      const res = await fetch(`/api/matchday/arena-base?${query.toString()}`, { cache: "no-store", signal: controller.signal });
      // OPUS-REVIEW PR #1290: eine Nicht-OK-Antwort (502 waehrend eines Deploys, 500 unter Last)
      // ist VORUEBERGEHEND, kein terminaler Zustand -- vorher wurde sie wie "Server kennt keinen
      // Vorlauf" behandelt und beendete den Poll fuer immer; die Arena-Zeilen kamen dann nie.
      if (!res.ok) throw new Error(`arena-base ${res.status}`);
      return res.json();
    };
    const naechsterVersuchOderAufgeben = () => {
      if (versuch < ARENA_VORLAUF_STAGE_POLL_MAX_VERSUCHE) {
        timerRef = window.setTimeout(
          () => void pollEinmal(),
          versuch < ARENA_VORLAUF_STAGE_POLL_SCHNELL_VERSUCHE ? ARENA_VORLAUF_STAGE_POLL_SCHNELL_MS : ARENA_VORLAUF_STAGE_POLL_INTERVAL_MS,
        );
      } else {
        // Worst-Case-Budget ausgeschoepft -- server-seitig B1/B2 (arena-vorlauf-service.ts)
        // haetten den Lauf laengst terminal gemacht. Aufgeben statt endlos weiterzufragen; der
        // Hinweis-Badge verschwindet damit ebenfalls (vorher blieb er im Fehlerzweig stehen).
        setArenaVorlaufStatus(null);
      }
    };

    const uebernehme = (payloadJson: Awaited<ReturnType<typeof holeJson>>) => {
      const enginePreview = payloadJson?.resolvePreview?.preview ?? null;
      if (!enginePreview) return;
      uebernimmVorschau(enginePreview);
      setBriefingItems(Array.isArray(payloadJson?.briefingStandings?.items) ? payloadJson.briefingStandings.items : []);
      setStandingsItems(Array.isArray(payloadJson?.standingsPreview?.items) ? payloadJson.standingsPreview.items : []);
    };
    // Die gezeigte Disziplin ist fertig, die andere rechnet noch (25.12.): ihre Zeilen einmal vorab holen, dann steht die Arena schon.
    let teilGeholtFuer: string | null = null;
    const holeTeil = async (fertig: string[]) => {
      const gezeigt = gezeigteDisziplinRef.current;
      if (!gezeigt || teilGeholtFuer === gezeigt || !fertig.includes(gezeigt)) return;
      const payloadJson = await holeJson(detailQuery);
      if (controller.signal.aborted || !payloadJson?.arenaVorlauf?.teilFertig?.includes(gezeigt)) return;
      teilGeholtFuer = gezeigt;
      uebernehme(payloadJson);
    };

    const pollEinmal = async () => {
      versuch += 1;
      try {
        const statusJson = await holeJson(statusQuery);
        if (controller.signal.aborted) return;
        const nextStatus: ArenaVorlaufStatus | null = statusJson?.arenaVorlauf?.status ?? null;
        setArenaVorlaufFortschritt(statusJson?.arenaVorlauf?.fortschritt ?? null);
        if (nextStatus === "in_progress") {
          await holeTeil(statusJson?.arenaVorlauf?.fortschritt?.fertig ?? []);
          if (!controller.signal.aborted) naechsterVersuchOderAufgeben();
          return;
        }
        // Fertig ("ready"/"failed") ODER der Server kennt gar keinen Vorlauf mehr (z. B. nach
        // einer Buchung, die den Record abgeloest hat) -- genau EIN leiser Uebernahme-Schritt.
        // Steht die gezeigte Disziplin schon da, wartet dieser Abruf auf das Arena-Bild (31.12.): er baut am Server den ganzen
        // Spieltag auf und hielt sonst die Arena-Dateien ~2 s auf, seit das Vorrechnen den Vorlauf früh fertig macht.
        if (vorschauRef.current?.disciplinePreviews.some((d) => d.disciplineId === gezeigteDisziplinRef.current)) {
          await nachArenaBild();
          if (controller.signal.aborted) return;
        }
        const payloadJson = await holeJson(detailQuery);
        if (controller.signal.aborted) return;
        const detailStatus: ArenaVorlaufStatus | null = payloadJson?.arenaVorlauf?.status ?? null;
        if (detailStatus === "in_progress") {
          // Zwischen den zwei Abrufen ist ein NEUER Vorlauf angelaufen (z. B. erzwungener Versuch
          // nach einer Eingabe-Divergenz). Weiter pollen -- ein `setArenaVorlaufStatus("in_progress")`
          // waere hier ein No-op ohne Re-Render, der Effekt liefe nie wieder an.
          naechsterVersuchOderAufgeben();
          return;
        }
        if (payloadJson?.context) {
          setMatchdayArenaBaseBundle(sessionKey, payloadJson);
        }
        // Läuft Disziplin 1 schon, darf das Übernehmen das Spiel nicht anhalten: React zeichnet es in kleinen Stücken dazwischen.
        startTransition(() => {
          uebernehme(payloadJson);
          setArenaVorlaufStatus(detailStatus);
        });
      } catch {
        // Netzwerk-/HTTP-Fehler: nicht hart scheitern lassen, der naechste Tick versucht es
        // erneut -- die bereits gezeigte Vorschau bleibt in jedem Fall stehen.
        if (controller.signal.aborted) return;
        naechsterVersuchOderAufgeben();
      }
    };

    let timerRef = window.setTimeout(() => void pollEinmal(), ARENA_VORLAUF_STAGE_POLL_SCHNELL_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timerRef);
    };
  }, [arenaVorlaufStatus, saveId, seasonId, matchdayId, ownTeamId, lineupRevision, uebernimmVorschau]);

  // VORLADEN WAEHREND DES WARTENS (18.11., s. lib/foundation/battle-arena/arena-vorladen.ts): solange
  // der Vorlauf rechnet, holt der Browser schon das Host-Modul und die Arena-Dateien (Huelle, CSS, ~5 MB
  // Motor) -- vorher begann das Laden erst, wenn der Vorlauf fertig war.
  // Seit 19.12. schon beim Betreten der Arena (echte Werte), nicht erst wenn der Spielstand das gebuchte Spiel kennt: Messung mit
  // 3 MB/s: das Host-Modul und `battle-mode.engine.js` (2,5 MB) begannen erst, als die Aufstellung schon stand (10 s), und
  // „Zur Arena“ wurde erst nach weiteren 4 s klickbar. Jetzt laufen sie parallel zu Spielstand und Aufstellung.
  useEffect(() => {
    if (arenaVorlaufStatus !== "in_progress" && !(mode === "real" && !devMode)) return;
    haengeBuehnenStilEin();
    void ladeBattleArenaHost().catch(() => undefined);
    vorladeArenaDateien();
  }, [arenaVorlaufStatus, mode, devMode]);

  const engineDiscipline = useMemo(
    () => preview?.disciplinePreviews.find((d) => d.disciplineId === disciplineId) ?? null,
    [preview, disciplineId],
  );

  // Team-Matchday-PP-Panel (unten): alles aus der Resolve-Preview ableiten (die IMMER
  // vorliegt, wenn die Engine-Arena läuft) — so erscheint das Panel zuverlässig, statt an
  // fehlender Standings-/Spielplan-Nebenquelle zu scheitern. d1/d2 kommen kanonisch aus den
  // teamResults (d1DisciplineId/d2DisciplineId), Namen aus den disciplinePreviews (Fallback:
  // Spielplan). Rang vor/nach: Standings-Preview (projectedRank), Briefing als Vorher-Fallback.
  const matchdayPanel = useMemo(() => {
    if (!preview) return null;
    const results = preview.teamResults ?? [];
    if (results.length === 0) return null;
    const d1Id = results.find((r) => r.d1DisciplineId)?.d1DisciplineId ?? null;
    const d2Id = results.find((r) => r.d2DisciplineId)?.d2DisciplineId ?? null;
    const nameById = new Map(preview.disciplinePreviews.map((d) => [d.disciplineId, d.disciplineName] as const));
    let schedule: { d1?: { disciplineId: string; displayName: string } | null; d2?: { disciplineId: string; displayName: string } | null } | null = null;
    if (matchdayId) {
      try {
        const entry = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
        if (entry) {
          schedule = {
            d1: entry.discipline1?.disciplineId ? { disciplineId: entry.discipline1.disciplineId, displayName: entry.discipline1.displayName } : null,
            d2: entry.discipline2?.disciplineId ? { disciplineId: entry.discipline2.disciplineId, displayName: entry.discipline2.displayName } : null,
          };
        }
      } catch {
        schedule = null;
      }
    }
    const nameOf = (id: string | null): string =>
      id ? nameById.get(id) ?? (schedule?.d1?.disciplineId === id ? schedule.d1.displayName : schedule?.d2?.disciplineId === id ? schedule?.d2?.displayName ?? id : id) : id ?? "";
    const d1 = d1Id ? { disciplineId: d1Id, displayName: nameOf(d1Id) } : schedule?.d1 ?? null;
    const d2 = d2Id ? { disciplineId: d2Id, displayName: nameOf(d2Id) } : schedule?.d2 ?? null;
    // Rang-Quelle je Team zusammenführen: Standings (Rang vor+nach) > Briefing (nur vorher).
    const rankByTeam = new Map<string, MatchdayPanelStandingRow>();
    for (const b of briefingItems) {
      rankByTeam.set(b.teamId, { teamId: b.teamId, currentRank: b.currentRank, projectedRank: b.projectedRank ?? null, currentPoints: null, projectedPoints: null, pointsDelta: null });
    }
    for (const s of standingsItems) rankByTeam.set(s.teamId, s);
    /**
     * A1 (Audit Spieltag): der Saison-Rang VOR dem Spieltag kommt kanonisch aus
     * `seasonState.standings` — derselben Quelle wie Home-KPI, Saisonstand und die
     * Bahn-Reihenfolge der Bühne. Die Standings-/Briefing-Preview nummerierte bei
     * 0 Punkten schlicht alphabetisch durch: dasselbe Team stand als „Rang 19" im
     * Kopf und als Zeile 22 in der Wertung, und die ersten drei Teams des Alphabets
     * bekamen Medaillen-Optik. Preview-Werte bleiben nur Rückfall, falls der lokale
     * Spielstand (z. B. dev-arena ohne volles Save) keinen Rang trägt.
     */
    const canonicalStandings = gameState.seasonState?.standings ?? {};
    const canonicalRankOf = (teamId: string): number | null => {
      const rank = canonicalStandings[teamId]?.rank;
      return typeof rank === "number" && Number.isFinite(rank) ? rank : null;
    };
    /**
     * GEMELDET VON CHRIS (Spieltag 4): „auch nach D1 müsste es ja eine Rangänderung geben …
     * ausgangsrang ist z. B. der von MD3" — und nach der Buchung von D2 stand in der S-Rang-Spalte
     * bei allen 32 Teams „7 → 7", „22 → 22" usw.
     *
     * Ursache: Sobald der Spieltag GEBUCHT ist, trägt `standings[team].rank` bereits den Stand NACH
     * diesem Spieltag — als „vorher" gelesen war das Paar zwangsläufig entartet (vorher == nachher).
     * Der echte Ausgangsrang steckt in `matchdayBaselinePoints` (Punktestand VOR der Wertung,
     * geschrieben von standings-apply für genau diesen Spieltag). Die Rangliste daraus baut
     * `buildStandingsMatchdayRankPair` — DIESELBE Rechnung, aus der auch der Saisonstand seine
     * Rang-Bewegung bezieht (eine Quelle pro Größe, sonst widersprechen sich zwei Seiten).
     *
     * Vor der Buchung (auch beim halb gewerteten Spieltag) bleibt `standings.rank` der Stand nach
     * dem VORIGEN Spieltag und ist damit selbst der richtige „vorher"-Wert.
     */
    const bookedForThisMatchday =
      matchdayId != null &&
      results.some((r) => canonicalStandings[r.teamId]?.matchdayBaselineId === matchdayId);
    const baselineRankPairByTeam = bookedForThisMatchday
      ? buildStandingsMatchdayRankPair(
          // Liga je Team: Vorher-Rang je Liga wie der kanonische Nachher-Rang (`standings.rank`) —
          // sonst „26. → 12." (Vorher über 32 Teams, Nachher ligalokal), 21.11.
          (gameState.teams ?? []).map((team) => ({
            teamId: team.teamId,
            teamName: team.name,
            league: gameState.seasonState?.leagueByTeamId?.[team.teamId] ?? null,
          })),
          canonicalStandings,
          gameState,
        )
      : null;
    const standings: MatchdayPanelStandingRow[] = results.map((r) => {
      const s = rankByTeam.get(r.teamId);
      const pair = baselineRankPairByTeam?.get(r.teamId) ?? null;
      // Punkte vor / nach (22.12.): nach der Buchung traegt die Vorschau in `currentPoints` schon die neue Summe („7,0 → 7,0“) und
      // bleibt bis zum Neuladen auf dem Stand davor („5,0 → 5,0“) — dann zaehlt der Saisonstand samt seinem Stand vor dem Spieltag.
      const gebuchterStand = canonicalStandings[r.teamId]?.matchdayBaselineId === matchdayId ? canonicalStandings[r.teamId] : null;
      return {
        teamId: r.teamId,
        currentRank: pair != null ? pair.previousRank : canonicalRankOf(r.teamId) ?? s?.currentRank ?? null,
        projectedRank: pair != null ? canonicalRankOf(r.teamId) ?? pair.currentRank : s?.projectedRank ?? null,
        currentPoints: gebuchterStand?.matchdayBaselinePoints ?? s?.currentPoints ?? null,
        projectedPoints: gebuchterStand?.points ?? s?.projectedPoints ?? null,
        pointsDelta: s?.pointsDelta ?? null,
      };
    });
    // Mutator-PP (die „0,3er") pro Team, spielergenau + getrennt nach d1/d2. Direkt aus der
    // Resolve-Preview: jeder Entry trägt mutatorPpsBonus (1:1 dem Spieler gutgeschrieben, kein
    // Team-Split). So kann das Panel den Mutator-Anteil separat vom Team-PP ausweisen.
    const mutatorByTeam = new Map<string, { d1Pp: number; d2Pp: number; d1Players: { name: string; pp: number }[]; d2Players: { name: string; pp: number }[] }>();
    for (const dp of preview.disciplinePreviews ?? []) {
      const side = dp.disciplineId === d1?.disciplineId ? "d1" : dp.disciplineId === d2?.disciplineId ? "d2" : null;
      if (!side) continue;
      for (const tr of dp.teamResults ?? []) {
        const cur = mutatorByTeam.get(tr.teamId) ?? { d1Pp: 0, d2Pp: 0, d1Players: [], d2Players: [] };
        for (const e of tr.entries ?? []) {
          const pp = e.mutatorPpsBonus ?? 0;
          if (pp > 0.0001) {
            if (side === "d1") {
              cur.d1Pp += pp;
              cur.d1Players.push({ name: e.playerName, pp });
            } else {
              cur.d2Pp += pp;
              cur.d2Players.push({ name: e.playerName, pp });
            }
          }
        }
        mutatorByTeam.set(tr.teamId, cur);
      }
    }
    /**
     * ROHDATEN FÜR „Δ MODIFIKATOREN" — je Team und Disziplin-Seite die BASIS-Summe (Leistung vor
     * allen Modifikatoren, `entry.baseValue`) und der ENDSTAND (`teamResult.score`).
     *
     * Bewusst nur die Summen und NICHT die fertigen Ränge: welche Seite aufgedeckt ist, weiß allein
     * das Panel (`d1Revealed`/`d2Revealed`), und die Aufdeck-Regel liegt dort für Punkte, Form,
     * Captain und Mutator schon zentral. Zwei Stellen, die dieselbe Regel je selbst auslegen,
     * laufen früher oder später auseinander — genau daran krankte die Bühne zuletzt.
     *
     * Wozu das gut ist: das alte „Daten-Ansicht"-Scoreboard zeigte, was Fatigue, Captain,
     * Formkarten und Mutatoren an PLÄTZEN gebracht haben. Auf Wunsch von Chris zurückgeholt —
     * hier aus den Rohsummen der Resolve-Vorschau, nicht aus einer zweiten Rangrechnung. Die gab
     * es einmal (`lib/season/matchday-arena-presenter.ts`, `baseRank`/`rankDelta`); sie hatte
     * keinen Aufrufer, sortierte bei Gleichstand nach Teamname statt wie die Engine nach
     * `rankDescendingSharedTies` und ist am 11.08.2026 gelöscht worden.
     */
    const modifierBaseByTeam = new Map<string, { d1Base: number; d1Score: number; d2Base: number; d2Score: number }>();
    for (const dp of preview.disciplinePreviews ?? []) {
      const seite = dp.disciplineId === d1?.disciplineId ? "d1" : dp.disciplineId === d2?.disciplineId ? "d2" : null;
      if (!seite) continue;
      for (const tr of dp.teamResults ?? []) {
        const cur = modifierBaseByTeam.get(tr.teamId) ?? { d1Base: 0, d1Score: 0, d2Base: 0, d2Score: 0 };
        const basisSumme = (tr.entries ?? []).reduce((summe, e) => summe + (e.baseValue ?? 0), 0);
        if (seite === "d1") {
          cur.d1Base += basisSumme;
          cur.d1Score += tr.score ?? 0;
        } else {
          cur.d2Base += basisSumme;
          cur.d2Score += tr.score ?? 0;
        }
        modifierBaseByTeam.set(tr.teamId, cur);
      }
    }

    // Spieler je Team und Disziplin-Seite für die ausklappbaren Spalten der Spieltags-
    // Wertung. Quelle sind dieselben Resolve-Entries wie oben — kein zweiter Rechenweg.
    // `pp` ist der dem Spieler gutgeschriebene Player-Point-Anteil, `score` sein
    // Beitrag zum Team-Score (die Zahl, nach der die Arena animiert).
    const playersByTeam = new Map<string, { d1: MatchdayPanelPlayerRow[]; d2: MatchdayPanelPlayerRow[] }>();
    const mutatorAlsFormHier = gameState != null && isBattleModeSave(gameState) && isMutatorAlsFormAktiv();
    for (const dp of preview.disciplinePreviews ?? []) {
      const side = dp.disciplineId === d1?.disciplineId ? "d1" : dp.disciplineId === d2?.disciplineId ? "d2" : null;
      if (!side) continue;
      for (const tr of dp.teamResults ?? []) {
        const cur = playersByTeam.get(tr.teamId) ?? { d1: [], d2: [] };
        for (const e of tr.entries ?? []) {
          if (!e.playerId) continue;
          // PP INKLUSIVE Mutator-Bonus — dieselbe Definition wie im Saison-Ledger
          // (`points = basePoints + mutatorPpsBonus`, season-points-ledger.ts).
          // `pointsAwarded` ist nur der verteilte Basis-Anteil, `mutatorPpsBonus`
          // liegt in der Resolve-Engine als eigenes Feld daneben. Vorher stand hier
          // allein `pointsAwarded`: die Summe der Spieler-Chips ergab damit die
          // Basis-PP des Teams statt des Gesamtwerts, obwohl der Chip-Tooltip
          // "davon ◆ X Mutator" behauptete, der Bonus stecke schon drin.
          const basePp = e.pointsAwarded ?? null;
          const mutatorPp = e.mutatorPpsBonus ?? null;
          cur[side].push({
            playerId: e.playerId,
            name: e.playerName ?? e.playerId,
            // Ueber den geteilten Helfer statt inline: dieselbe Summe zieht auch der
            // Ledger, der Team-Hover und die Top-Spieler-Zeile. Zwei Stellen, die
            // "Anteil + Mutator" jeweils selbst ausrechnen, laufen frueher oder
            // spaeter auseinander — genau so ist dieser Fehler entstanden.
            pp: resolveAwardedPlayerPoints({ pointsAwarded: basePp, mutatorPpsBonus: mutatorPp }),
            score: e.finalPlayerScore ?? null,
            mutatorPp,
            // MUTATOR = FORM (Battle-Modus, 18.11.): wo der Mutator getroffen hat, steht der Formschub am Spieler.
            mutatorForm: mutatorAlsFormHier && (e.mutatorHits ?? 0) > 0 ? (e.mutatorHits ?? 0) * MUTATOR_FORM_JE_TREFFER : null,
            mutatorHits: mutatorAlsFormHier && (e.mutatorHits ?? 0) > 0 ? e.mutatorHits ?? null : null,
            // Ligaweiter OVR-Rang fuer den Star-Tier-Rahmen des Chips. Quelle ist die
            // bereits vorhandene `ratingByPlayerId` — `buildPlayerRatingContractMap`
            // OHNE `playerIds`, sonst schrumpfte der Normalisierungs-/Rang-Pool auf die
            // eingesetzten Spieler und die Raenge waeren falsch (Top 50 der Liga, nicht
            // Top 50 dieses Spieltags).
            ovrRank: ratingByPlayerId.get(e.playerId)?.ovrRank ?? null,
            portraitUrl: portraitById.get(e.playerId) ?? null,
            isCaptain: e.isCaptain === true,
          });
        }
        playersByTeam.set(tr.teamId, cur);
      }
    }
    // Höchste PP zuerst — die Reihenfolge ist die Aussage der Aufklappung.
    for (const sides of playersByTeam.values()) {
      for (const key of ["d1", "d2"] as const) {
        sides[key].sort((left, right) => (right.pp ?? -1) - (left.pp ?? -1) || (right.score ?? 0) - (left.score ?? 0));
      }
    }
    // Punkte je RANG (nicht flach). Bug zuvor: der Roll-up gab bei gleich-/null-
    // bewerteten Teams jedem Rang 1 → alle bekamen den Platz-1-Wert (z. B. 6,6 in der
    // Zweierdisziplin). Hier je Disziplin die Teams NACH ihrem echten Disziplin-Score
    // platzieren (dieselbe Zahl, nach der die Arena animiert) und den Platz über die
    // kanonische rank→points-Tabelle (getRankToPointsValue) in Punkte übersetzen.
    // Teams ohne echten (positiven) Score bekommen 0 statt fälschlich den Platz-1-Wert.
    const placementPointsForSide = (
      discipline: { disciplineId: string; displayName: string } | null,
      side: "d1" | "d2",
    ): Map<string, number> => {
      const map = new Map<string, number>();
      if (!discipline) return map;
      const dp = (preview.disciplinePreviews ?? []).find((entry) => entry.disciplineId === discipline.disciplineId);
      if (!dp) return map;
      const playerCount = resolveDisciplinePlayerCount(gameState, {
        matchdayId: matchdayId ?? null,
        disciplineId: discipline.disciplineId,
        disciplineSide: side,
      });
      // Fallback je Team auf den bereits von der Engine berechneten teamPoints-Wert,
      // falls die Spieleranzahl (und damit die rank→points-Suche) mal nicht auflösbar ist —
      // besser der Engine-Wert als alles auf 0.
      const engineTeamPoints = new Map(
        (dp.teamResults ?? []).map((tr) => [tr.teamId, Number.isFinite(tr.teamPoints ?? NaN) ? (tr.teamPoints as number) : null] as const),
      );
      // BATTLE-DUELLE (Arena oder PPS-Duell-Bruecke, 16.10.): die Engine hat 2/1/0 je Fixture
      // gebucht — die Rangtabelle hier wuerde stattdessen bis 19,9 Punkte fuer Rang 1 anzeigen.
      // Dann zeigt die Buehne GENAU die gebuchte Zahl.
      if ((dp.teamResults ?? []).some((tr) => istDuellWertung(tr))) {
        for (const tr of dp.teamResults ?? []) map.set(tr.teamId, engineTeamPoints.get(tr.teamId) ?? 0);
        return map;
      }
      const scoring = (dp.teamResults ?? [])
        .map((tr) => ({ teamId: tr.teamId, score: Number.isFinite(tr.score) ? tr.score : 0 }))
        .filter((tr) => tr.score > 0)
        .sort((left, right) => right.score - left.score);
      // Standard Competition Ranking (1, 2, 2, 4) — Gleichstand teilt den besseren Rang.
      let previousScore: number | null = null;
      let sharedRank = 0;
      scoring.forEach((tr, index) => {
        const rounded = Math.round(tr.score * 10) / 10;
        if (previousScore === null || rounded !== previousScore) {
          sharedRank = index + 1;
          previousScore = rounded;
        }
        map.set(tr.teamId, getRankToPointsValue(playerCount, sharedRank) ?? engineTeamPoints.get(tr.teamId) ?? 0);
      });
      // Teams ohne echten Score: keine Platzierungs-Punkte (nicht der Platz-1-Wert).
      for (const tr of dp.teamResults ?? []) {
        if (!map.has(tr.teamId)) map.set(tr.teamId, 0);
      }
      return map;
    };
    const d1PointsByTeam = placementPointsForSide(d1, "d1");
    const d2PointsByTeam = placementPointsForSide(d2, "d2");
    // B4 (Opus-Review, PR 3/K1): „PPS-Wertung — Arena ausgefallen: <Grund>" je Team UND
    // Disziplin-Seite -- PR1 setzt `arenaAusfall` direkt auf dem TeamResult DER AUSGEFALLENEN
    // Disziplin (legacy-matchday-resolve-engine.ts), nicht auf dem aggregierten
    // `preview.teamResults`. Dieselbe `disciplinePreviews`-Suche wie `placementPointsForSide`,
    // nur fuer dieses eine Feld statt fuer die Punkte.
    const arenaAusfallGrundForSide = (
      discipline: { disciplineId: string; displayName: string } | null,
    ): Map<string, string> => {
      const map = new Map<string, string>();
      if (!discipline) return map;
      const dp = (preview.disciplinePreviews ?? []).find((entry) => entry.disciplineId === discipline.disciplineId);
      if (!dp) return map;
      for (const tr of dp.teamResults ?? []) {
        if (tr.arenaAusfall?.grund) map.set(tr.teamId, tr.arenaAusfall.grund);
      }
      return map;
    };
    /**
     * ERGEBNIS IN WORTEN je Team und Seite (Spieltagswertung neu, 18.11.) — nur Felder, die die Preview
     * schon liefert: Gruppe aus `miniDmPod` (Platz, Gruppenwert, die vier Teams), Duell aus
     * `duellSeiten` + `opponentTeamId`. Keine eigene Rechnung; fehlt beides, bleibt der Eintrag leer.
     */
    const ergebnisForSide = (
      discipline: { disciplineId: string; displayName: string } | null,
    ): Map<string, MatchdayPanelSideResult> => {
      const map = new Map<string, MatchdayPanelSideResult>();
      if (!discipline) return map;
      const dp = (preview.disciplinePreviews ?? []).find((entry) => entry.disciplineId === discipline.disciplineId);
      if (!dp) return map;
      for (const tr of dp.teamResults ?? []) {
        if (tr.miniDmPod) {
          map.set(tr.teamId, {
            art: "gruppe",
            platz: tr.miniDmPod.platz,
            wert: tr.miniDmPod.teamWert ?? tr.miniDmPod.wert ?? null,
            podId: tr.miniDmPod.podId,
            teamIds: [...tr.miniDmPod.teamIds],
            // ERGEBNISSKALA E1: der gebuchte 0-10-Wert des Teams in der Gruppe (nur bei E1-Zeilen).
            skala: tr.ergebnisSkala === "e1" && typeof tr.miniDmPod.wert === "number" ? tr.miniDmPod.wert : null,
          });
        } else if (tr.duellSeiten) {
          map.set(tr.teamId, {
            art: "duell",
            eigen: tr.duellSeiten[0],
            gegner: tr.duellSeiten[1],
            gegnerTeamId: tr.opponentTeamId ?? null,
            skala: tr.ergebnisSkala === "e1" && Array.isArray(tr.ergebnisNormiert) ? [tr.ergebnisNormiert[0], tr.ergebnisNormiert[1]] : null,
            verhaeltnis: typeof tr.verhaeltnis === "number" ? tr.verhaeltnis : null,
            zahl: tr.ergebnisAnzeige ?? null,
            wertungsModus: tr.wertungsModus ?? null,
            gewichthebenFormat: tr.gewichthebenFormat ?? null,
          });
        }
      }
      return map;
    };
    const d1ErgebnisByTeam = ergebnisForSide(d1);
    const d2ErgebnisByTeam = ergebnisForSide(d2);
    const d1ArenaAusfallByTeam = arenaAusfallGrundForSide(d1);
    const d2ArenaAusfallByTeam = arenaAusfallGrundForSide(d2);
    const teamResults: MatchdayPanelTeamResult[] = results.map((r) => {
      // `?? null` statt `?? 0`: liefert die Disziplin ueberhaupt kein Team-Ergebnis
      // (kein `disciplinePreview` zu dieser Disziplin — z. B. weil d1/d2 nur aus dem
      // Spielplan stammen), ist der Wert UNBEKANNT und nicht "null Punkte". Die 0 war
      // hier doppelt schaedlich: die Spieltags-Wertung zeigte eine erfundene 0, und die
      // Aufdeck-Regel der Arena (`teamResults.some((row) => row.d1Points != null)`)
      // konnte nie greifen, weil `d1Points` damit NIE null war. Teams, die in der
      // Disziplin gewertet wurden, aber keinen Score haben, stehen weiterhin auf 0 —
      // die setzt `placementPointsForSide` selbst.
      // PLATZIERUNGS-PUNKTE PLUS MUTATOR-AUFSCHLAG — dieselbe Summe, die gebucht wird
      // (`points = basePoints + mutatorPpsBonus`, season-points-ledger.ts).
      //
      // CHRIS' MELDUNG `vjirth`: „S-C sollte in Basketball 9,1 Punkte haben laut Arena, hat im
      // Saisonstand dann aber 9,9 Punkte stehen." Nachgemessen am Live-Abbild: die
      // Saisonstand-Spalte zieht `pointsByDiscipline` aus dem Ledger und enthaelt den Aufschlag,
      // die Arena rechnete rein aus der Rang-zu-Punkte-Tabelle. Der Aufschlag liegt hier schon
      // fertig in `mutatorByTeam` — er wurde nur nie addiert.
      // Das `?? null` daraus bleibt UNANGETASTET (siehe Absatz darueber): der Aufschlag kommt
      // nur dazu, wo es ueberhaupt eine Platzierungs-Zahl gibt. Aus einem unbekannten Wert darf
      // kein „0 plus Mutator" werden, sonst faellt die Aufdeck-Regel der Arena.
      const mutator = mutatorByTeam.get(r.teamId) ?? null;
      const mitMutator = (punkte: number | null | undefined, aufschlag: number) =>
        punkte == null ? null : Math.round((punkte + aufschlag) * 10) / 10;
      const d1Points = d1 ? mitMutator(d1PointsByTeam.get(r.teamId), mutator?.d1Pp ?? 0) : null;
      const d2Points = d2 ? mitMutator(d2PointsByTeam.get(r.teamId), mutator?.d2Pp ?? 0) : null;
      return {
        teamId: r.teamId,
        d1DisciplineId: d1?.disciplineId ?? null,
        d1Points,
        d2DisciplineId: d2?.disciplineId ?? null,
        d2Points,
        totalPoints: (d1Points ?? 0) + (d2Points ?? 0),
        missingLineup: r.missingLineup,
        d1ArenaAusfallGrund: d1ArenaAusfallByTeam.get(r.teamId) ?? null,
        d2ArenaAusfallGrund: d2ArenaAusfallByTeam.get(r.teamId) ?? null,
        d1Ergebnis: d1ErgebnisByTeam.get(r.teamId) ?? null,
        d2Ergebnis: d2ErgebnisByTeam.get(r.teamId) ?? null,
      };
    });
    // Captain-/Formkarten-Einsatz je Team — 1:1 aus derselben Preview, damit die
    // Wertung zeigt, WOMIT ein Team in den Spieltag gegangen ist (kein Recompute).
    const modifiersByTeam = buildMatchdayTeamModifiers({
      disciplinePreviews: preview.disciplinePreviews ?? [],
      d1DisciplineId: d1?.disciplineId ?? null,
      d2DisciplineId: d2?.disciplineId ?? null,
    });
    return { d1, d2, standings, mutatorByTeam, modifierBaseByTeam, playersByTeam, modifiersByTeam, teamResults };
  }, [preview, gameState, matchdayId, briefingItems, standingsItems, ratingByPlayerId, portraitById]);

  /**
   * Liga und Besitzer je Team für die Filter der Spieltagswertung (Ligen, „Menschen") und die Marke „Du" bzw.
   * den Namen des Menschen. Quelle sind `seasonState.leagueByTeamId` und `teamControlSettings` — dieselben
   * wie bei der Arena-Teamauswahl; auf einem halbfertigen Spielstand ohne `seasonState` bleibt beides leer.
   */
  const wertungsTeamInfo = useMemo(() => {
    const leagueByTeam = new Map<string, "liga1" | "liga2">();
    const humanLabelByTeam = new Map<string, string>();
    if (!gameState?.seasonState) return { leagueByTeam, humanLabelByTeam };
    for (const team of gameState.teams ?? []) {
      const tier = getLeagueOf(gameState, team.teamId);
      if (tier) leagueByTeam.set(team.teamId, tier);
    }
    for (const teamId of getManualControlTeamIds(gameState)) {
      const label = resolveOwnerDisplayLabel(getTeamOwner(getTeamControlSettings(gameState, teamId)));
      humanLabelByTeam.set(teamId, label ?? "Mensch");
    }
    return { leagueByTeam, humanLabelByTeam };
  }, [gameState]);

  /**
   * Buchungszustand des Spieltags aus dem SAVE (nicht aus Session-State): welche
   * Disziplin-Seite ist bereits gewertet? Das ist die Antwort auf den Reload
   * mitten im Spieltag — `endedDisciplineIds` (Session) ist dann leer, aber die
   * D1-Buchung steht längst im Spielstand. Dieselbe Quelle benutzen Spielplan
   * („läuft") und Spieltagsergebnis („Zwischenstand"); ohne sie erzählte die
   * Arena nach dem Reload „nichts gestartet", während D1 gebucht war.
   */
  const scoringProgress = useMemo(
    () => (matchdayId ? getMatchdayScoringProgress(gameState, matchdayId) : null),
    [gameState, matchdayId],
  );

  // Spieltags-Disziplinen (d1/d2) DIREKT aus dem Saison-Spielplan — unabhängig von der Engine-Preview.
  // `matchdayPanel` liefert dieselbe Info, ist aber an `preview` gekoppelt (frühes `if (!preview) return null`).
  // Fällt die Preview aus (Netzfehler/leeres Ergebnis), wusste die Bühne vorher NICHT mehr, welche zwei
  // Disziplinen anstehen → Dropdown zeigte alle ~20 Disziplinen und der geführte „Weiter zu Disziplin 2"-
  // Schritt verschwand. Der Spielplan steht aber lokal im gameState und braucht die Engine gar nicht.
  const scheduleSides = useMemo(() => {
    if (!matchdayId) return null;
    try {
      const entry = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
      if (!entry) return null;
      return {
        d1: entry.discipline1?.disciplineId
          ? { disciplineId: entry.discipline1.disciplineId, displayName: entry.discipline1.displayName }
          : null,
        d2: entry.discipline2?.disciplineId
          ? { disciplineId: entry.discipline2.disciplineId, displayName: entry.discipline2.displayName }
          : null,
      };
    } catch {
      return null;
    }
  }, [gameState, matchdayId]);

  // Engine-Panel bevorzugt (es kennt die real aufgelösten Disziplinen), Spielplan als Rückfallebene.
  const matchdaySides = useMemo(
    () => ({
      d1: matchdayPanel?.d1 ?? scheduleSides?.d1 ?? null,
      d2: matchdayPanel?.d2 ?? scheduleSides?.d2 ?? null,
    }),
    [matchdayPanel, scheduleSides],
  );

  // Bühne muss mit einer Disziplin DES aktuellen Spieltags starten, nicht mit dem
  // hart kodierten Default ("staffel"). Sonst zeigt die Arena eine Disziplin ohne
  // Preview-Daten → vereinfachtes Modell statt der bestätigten Einsatzliste, und es
  // wirkt wie der falsche Spieltag. Einmal pro Spieltag ausrichten (respektiert
  // manuelle Dropdown-Auswahl); beim Spieltagswechsel richtet es neu aus.
  //
  // Halber Spieltag: ist D1 laut Save schon gebucht und D2 offen, richtet die
  // Bühne auf D2 aus — der Spieler soll nach einem Reload dort weitermachen, wo
  // der Spieltag wirklich steht, nicht vor der bereits gewerteten Staffel.
  //
  // Beim Rendern statt in einem Effekt und schon aus dem Spielplan (23.12.): sonst zeigte
  // die Ladeseite nach einem Neuladen kurz „Staffel“, bis die Vorschau geladen war.
  const [ausgerichtetFuer, setAusgerichtetFuer] = useState<string | null>(null);
  const d1Id = matchdaySides.d1?.disciplineId ?? null;
  const d2Id = matchdaySides.d2?.disciplineId ?? null;
  const spieltagsPaar = d1Id || d2Id ? `${matchdayId}|${d1Id}|${d2Id}` : null;
  if (spieltagsPaar && ausgerichtetFuer !== spieltagsPaar) {
    setAusgerichtetFuer(spieltagsPaar);
    // Bevorzugte Start-Disziplin: die zuletzt in diesem Tab gezeigte, sonst die erste noch UNGEWERTETE Seite des Spieltags.
    const gemerkt = leseArenaDisziplin(`${saveId}|${seasonId}|${matchdayId}`);
    const gemerktGueltig = gemerkt && (gemerkt === d1Id || gemerkt === d2Id) ? gemerkt : null;
    const preferred = gemerktGueltig ?? (scoringProgress?.d1.scored && !scoringProgress?.d2.scored && d2Id ? d2Id : d1Id ?? d2Id);
    if (preferred && disciplineId !== preferred && (gemerktGueltig || disciplineId !== d2Id)) {
      setDisciplineId(preferred);
    }
  }

  // Erst nach der Ausrichtung merken: vorher steht noch der Rueckfall-Wert da und wuerde die gemerkte Stelle ueberschreiben.
  useEffect(() => {
    if (spieltagsPaar && (disciplineId === d1Id || disciplineId === d2Id)) merkeArenaDisziplin(`${saveId}|${seasonId}|${matchdayId}`, disciplineId);
  }, [disciplineId, spieltagsPaar, saveId, seasonId, matchdayId]);

  /**
   * PERF: Feld-Chunk der NICHT aktiven Spieltags-Disziplin still im Hintergrund vorladen
   * (registry.ts lädt seit #Arena-Erstlade-Gewicht jede Disziplin einzeln nach). Ohne
   * diesen Vorgriff bekäme genau der "Weiter zu Disziplin 2"-Wechsel den Ladeframe zu
   * sehen, den wir eigentlich vermeiden wollen — die zweite Disziplin steht ja schon
   * fest, bevor sie drankommt (Spielplan), es gibt also keinen Grund, mit dem Laden bis
   * zum Wechsel selbst zu warten. Rein additiv/best effort, kein Einfluss auf die
   * aktuell gezeigte Disziplin.
   */
  useEffect(() => {
    const otherId = matchdaySides.d1?.disciplineId === disciplineId ? matchdaySides.d2?.disciplineId : matchdaySides.d1?.disciplineId;
    if (!otherId || otherId === disciplineId) return;
    const primitive = NATIVE_PRIMITIVE[otherId];
    if (!primitive) return;
    preloadDisciplineField(primitive, otherId);
  }, [matchdaySides, disciplineId]);

  // Auswählbar sind für normale Spieler NUR die zwei Disziplinen des aktuellen Spieltags (Diszi 1
  // vor Diszi 2), keine anderen — freies Einwählen in beliebige Disziplinen bleibt Admin-/Dev-Modus.
  const matchdayDisciplineOptions = useMemo<Array<{ id: string; name: string }>>(() => {
    const pairs = [matchdaySides.d1, matchdaySides.d2].filter(
      (entry): entry is { disciplineId: string; displayName: string } => Boolean(entry?.disciplineId),
    );
    const nameById = new Map(disciplines.map((d) => [d.id, d.name] as const));
    return pairs.map((entry) => ({ id: entry.disciplineId, name: nameById.get(entry.disciplineId) ?? entry.displayName }));
  }, [matchdaySides, disciplines]);
  const disciplineSelectOptions = useMemo<Array<{ id: string; name: string }>>(
    () => (devMode || matchdayDisciplineOptions.length === 0 ? disciplines : matchdayDisciplineOptions),
    [devMode, matchdayDisciplineOptions, disciplines],
  );
  // "Arena wird vorbereitet … Climbing 1/2" (18.11.): die Disziplin, die der Vorlauf gerade rechnet,
  // ihre Nummer unter allen geplanten und die bisherige Rechenzeit. Ohne Fortschritt (aelterer Server,
  // anderer Prozess) nur der Satz ohne Zahl.
  const arenaVorlaufText = useMemo(() => {
    const f = arenaVorlaufFortschritt;
    if (!f || f.geplant.length === 0) return "Arena wird vorbereitet …";
    const aktuell = f.geplant.find((d) => !f.fertig.includes(d)) ?? f.geplant[f.geplant.length - 1];
    const name = disciplines.find((d) => d.id === aktuell)?.name ?? aktuell;
    const nummer = Math.min(f.geplant.length, f.fertig.length + 1);
    const sekunden = Math.max(0, Math.round(f.laufendSeitMs / 1000));
    return `Arena wird vorbereitet … ${name} ${nummer}/${f.geplant.length} (${sekunden} s)`;
  }, [arenaVorlaufFortschritt, disciplines]);
  // Für die Duell-Aufstellung, die statt des Hinweiskastens steht (18.12.): Anteil der fertigen Disziplinen und ein kurzer Knopf-Text.
  const arenaVorlaufAnteil = useMemo(() => {
    const f = arenaVorlaufFortschritt;
    if (!f || f.geplant.length === 0) return null;
    // Innerhalb einer Disziplin läuft der Balken nach der Rechenzeit weiter (rund 5 s je Disziplin), nie über das Ende der laufenden hinaus.
    const nachZeit = 1 - Math.exp(-f.laufendSeitMs / (5_000 * f.geplant.length));
    return Math.min(1, Math.max(f.fertig.length / f.geplant.length, Math.min(nachZeit, (f.fertig.length + 0.9) / f.geplant.length)));
  }, [arenaVorlaufFortschritt]);
  const arenaVorlaufKurzText = useMemo(() => {
    const f = arenaVorlaufFortschritt;
    if (!f || f.geplant.length === 0) return null;
    const aktuell = f.geplant.find((d) => !f.fertig.includes(d)) ?? f.geplant[f.geplant.length - 1];
    const name = disciplines.find((d) => d.id === aktuell)?.name ?? aktuell;
    return `${name} ${Math.min(f.geplant.length, f.fertig.length + 1)}/${f.geplant.length}`;
  }, [arenaVorlaufFortschritt, disciplines]);

  // Die 2 aktiven Mutatoren dieser Disziplin (disziplin-weit gleich) — für die
  // Anzeige „welche beiden es sind". Aus den mutatorSlots eines beliebigen Teams.
  const disciplineMutators = useMemo<string[]>(() => {
    const slots = engineDiscipline?.teamResults?.[0]?.mutatorSlots ?? [];
    return slots.map((s) => s.label).filter((l): l is string => Boolean(l && l.trim()));
  }, [engineDiscipline]);

  /**
   * Etappenzahl EINER Disziplinseite (d1 ODER d2), unabhängig davon, welche Seite
   * gerade angezeigt wird — Befund B3 (`docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md`):
   * der Arena-Gleichlauf sendete diese Zahl bisher hart als `0`, wodurch
   * `revealedSlotCount < maxSlotRevealCount` (`matchday-arena-reveal-sync.ts:139`)
   * nie wahr wurde und der Gast für immer vor Etappe 1 stehen blieb.
   *
   * Dieselbe Formel wie unten in `payload` (die dort NUR für die aktuell offene
   * Seite läuft): Echt-Modus nimmt die tatsächlich aufgestellte Spielerzahl
   * (Maximum über die Teams) aus Vorschau/gebuchtem Ergebnis, Test-/Random-Modus
   * die Slot-Zahl des Modells — je mit `discipline.playerCount` als Rückfall,
   * falls (noch) keine Teams vorliegen. EINE Funktion für beide Aufrufer, damit
   * hier keine zweite Quelle für dieselbe Größe entsteht.
   */
  const computeStageSlotCount = useCallback(
    (sideDisciplineId: string | null | undefined): number => {
      if (!sideDisciplineId) return 1;
      // Die Rechnung selbst steht in `resolveDisciplineStageSlotCount` (lib/…/discipline-stage-
      // slot-count.ts) — hier wird nur beschafft, WORAUF sie angewandt wird. Getrennt, weil die
      // Beschaffung React-Zustand braucht (Vorschau, Portraits) und die Rechnung nicht: so ist die
      // Eigenschaft ohne Rendering prüfbar, statt wie vorher nur als Textmuster im Bauteil.
      if (mode !== "real") {
        const sideModel = buildDisciplineStageModel(gameState, sideDisciplineId, ownTeamId);
        return resolveDisciplineStageSlotCount({
          playerCountsByTeam: sideModel.teams.map((t) => t.slots.length),
          fallbackSlotCount: sideModel.slotCount,
        });
      }
      const disc = preview?.disciplinePreviews.find((d) => d.disciplineId === sideDisciplineId);
      const previewTeams =
        disc && disc.teamResults.length > 0
          ? buildDisciplineStageTeamsFromPreview(disc, teamMetaById, portraitById)
          : null;
      const bookedTeams = buildDisciplineStageTeamsFromBookedResult(gameState, sideDisciplineId, teamMetaById, portraitById);
      const chosenTeams = chooseDisciplineStageTeams({ previewTeams, bookedTeams }).teams ?? [];
      const playerCountsByTeam = chosenTeams.map((t) => t.players.length);
      // A5 (Befund, docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md): `buildDisciplineStageModel` baut Kader +
      // Aufstellung komplett neu auf — teuer, und `resolveDisciplineStageSlotCount` wirft den
      // Rückfall-Wert ohnehin weg, sobald `playerCountsByTeam` echte Zahlen liefert
      // (`maxFielded || fallbackSlotCount`, siehe `discipline-stage-slot-count.ts`). Vorher stand
      // der Aufbau als PLAIN Funktionsargument da
      // (`fallbackSlotCount: buildDisciplineStageModel(...).slotCount`) — JS wertet
      // Funktionsargumente VOR dem Aufruf aus, das lief also bei JEDEM Aufruf, auch im Normalfall
      // (Aufstellung vorhanden), wo das Ergebnis nie benutzt wurde. Bei zwei Seiten (d1+d2) macht
      // das bis zu zwei unbenutzte Modell-Aufbauten je Berechnung von `maxSlotRevealCountByDiscipline`
      // — dazu kommt der tatsaechlich noetige dritte Aufbau in `model` (oben) für die gerade
      // angezeigte Disziplin. Jetzt: lazy (nur bauen, wenn `playerCountsByTeam` wirklich leer ist)
      // und, wenn die angefragte Seite die gerade angezeigte Disziplin ist, das dafür schon
      // vorhandene memoisierte `model` wiederverwenden statt es ein zweites Mal zu bauen.
      const hasAnyFieldedPlayer = playerCountsByTeam.some((count) => count > 0);
      const fallbackSlotCount = hasAnyFieldedPlayer
        ? 0 // wird von resolveDisciplineStageSlotCount ohnehin verworfen (maxFielded > 0)
        : sideDisciplineId === disciplineId
          ? model.slotCount
          : buildDisciplineStageModel(gameState, sideDisciplineId, ownTeamId).slotCount;
      return resolveDisciplineStageSlotCount({ playerCountsByTeam, fallbackSlotCount });
    },
    [mode, gameState, ownTeamId, preview, teamMetaById, portraitById, disciplineId, model],
  );
  // Die ECHTE Etappenzahl je Seite — ersetzt das früher hart auf { d1: 0, d2: 0 }
  // gesetzte Paar an beiden Sende-Stellen unten (Start + Host-Advance).
  const maxSlotRevealCountByDiscipline = useMemo(
    () => ({
      d1: computeStageSlotCount(matchdaySides.d1?.disciplineId),
      d2: computeStageSlotCount(matchdaySides.d2?.disciplineId),
    }),
    [computeStageSlotCount, matchdaySides],
  );

  // ---- Co-op-Room-Sync (Multiplayer): host-getriebener Lockstep-Reveal ----
  // Die Bühne ist eine Ein-Disziplin-Ansicht → wir tragen die aktuell gezeigte
  // Disziplin als „active phase" und den Reveal-Schritt (round) als slotRevealIndex.
  // Nur der Host advanced; der Guest folgt via onApplyRevealSync. Die Hover-/Space-
  // Pause des Hosts propagiert automatisch (Host sendet dann keinen nächsten Schritt).
  const [syncedRound, setSyncedRound] = useState(0);
  // Welche Spieltags-Seite die aktuell gewählte Disziplin ist (für den Room-State).
  const activeDisciplineSide: "d1" | "d2" | "overall" =
    matchdaySides.d1?.disciplineId === disciplineId ? "d1" : matchdaySides.d2?.disciplineId === disciplineId ? "d2" : "overall";
  // Das Spiel, das dieser Browser gerade zeigt und das noch nicht zu Ende ist (nur Battle Arena).
  const zuschauen = useZuschauen(roomContext?.roomCode);
  const schautDisziplinId = zuschauen && zuschauen.matchdayId === (matchdayId ?? "") ? zuschauen.disciplineId : null;
  const roomArenaSync = useArenaRoomSync({
    roomContext,
    saveId,
    seasonId,
    matchdayId,
    onApplyRevealSync: (normalized: RoomArenaState) => {
      // Diszi-Sync: die vom Host gewählte Seite auf die lokale Disziplin mappen.
      const phase = normalized.activeDisciplinePhase;
      const targetDiscId =
        phase === "d1" ? matchdayPanel?.d1?.disciplineId ?? null : phase === "d2" ? matchdayPanel?.d2?.disciplineId ?? null : null;
      if (targetDiscId && targetDiscId !== disciplineId && darfRaumDisziplinFolgen({ istHost: roomArenaSync.isRoomHost, schautDisziplinId, eigeneDisziplinId: disciplineId })) {
        setDisciplineId(targetDiscId);
      }
      // Reveal-Schritt: Host-slotRevealIndex → lokaler Zielround (Guest zieht nach).
      setSyncedRound(normalized.slotRevealIndex);
      // Audit-Punkt 1 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md), DER WICHTIGSTE Fund: ohne diese
      // Zeile schloss NUR ein lokaler Klick auf „Zur Bühne" die Vorspiel-Tafel
      // (`preMatchdayDismissed` oben) — ein Callback, den ein Gast nie selbst auslöst, wenn der
      // Host die Bühne längst betreten und „Bereit" gedrückt hat. Der Gast blieb dadurch für
      // immer auf „Vor dem Anpfiff" stehen, sah weder das Bereit-Tor noch den Hinweis, dass auf
      // ihn gewartet wird — obwohl `onApplyRevealSync` (dieser Callback) exakt in diesem Moment
      // feuert: sobald ein RoomArenaState fuer DIESE Arena eintrifft (Host hat gestartet). Solo
      // (kein `roomContext`) ruft `useArenaRoomSync` diesen Callback NIE auf (siehe Hook: ohne
      // `roomContext` werden gar keine Socket-Listener registriert) — die Zeile ist dort totes,
      // nie erreichtes Gewebe.
      setPreMatchdayDismissed(true);
    },
  });
  /**
   * Start-Gate: In die Arena darf der Host jederzeit wechseln — losgehen darf es aber erst,
   * wenn JEDES Team der Liga bereit ist (Aufstellung gespeichert + Formkarten geklärt).
   * KI-Teams erfüllen das automatisch, sobald ihre Aufstellung generiert ist; es braucht
   * dafür keinen Sonderweg, `getMatchdayLeagueLineupReadiness` prüft alle Teams gleich.
   */
  const leagueLineupReadiness = useMemo(() => getMatchdayLeagueLineupReadiness(gameState), [gameState]);
  const arenaStartBlockedByLineups = !leagueLineupReadiness.allReady;

  /** Nur Menschen halten den Spieltag auf; KI-Aufstellungen sind Ladezeit im Vorraum (`offene-menschen.ts`). */
  const offeneMenschen = useMemo(
    () => ermittleOffeneMenschen(gameState, leagueLineupReadiness.pendingTeams, ownTeamId),
    [gameState, leagueLineupReadiness, ownTeamId],
  );
  const wartetAufMenschen = offeneMenschen.eigeneTeams.length > 0 || offeneMenschen.mitspieler.length > 0;

  // Host meldet den Sync einmalig an, sobald die Preview steht (idle → running).
  useEffect(() => {
    if (!roomContext || !roomArenaSync.isRoomHost || !preview) return;
    if ((roomArenaSync.roomArenaSyncState?.status ?? "idle") !== "idle") return;
    // Solange noch Teams offen sind, wird der Reveal NICHT gestartet. Der Effekt läuft
    // erneut, sobald ein Team fertig meldet (gameState → leagueLineupReadiness ändert sich).
    if (arenaStartBlockedByLineups) return;
    roomArenaSync.emitStartRoomArena({
      seasonId: seasonId ?? null,
      matchdayId: matchdayId ?? null,
      disciplineSide: activeDisciplineSide,
      maxSlotRevealCountByDiscipline,
    });
  }, [
    roomContext,
    roomArenaSync,
    preview,
    seasonId,
    matchdayId,
    activeDisciplineSide,
    arenaStartBlockedByLineups,
    maxSlotRevealCountByDiscipline,
  ]);
  /**
   * Audit-Punkt 4: Disziplin-Auswahl und „Spieltag abschließen"/„Weiter zu Disziplin 2" sind
   * League-weite Aktionen — im Raum darf sie NUR steuern, wer den gemeinsamen Reveal steuert
   * (Host, oder solo-im-Room). Ein Gast, der die Disziplin frei wechselt, sieht sonst eine
   * Disziplin, die gerade niemand spielt — in einer bereits gewerteten sogar Spoiler. Dieselbe
   * Bedingung wie `canControlArenaReveal` selbst (die alte, gelöschte Vorgänger-Arena nannte das
   * sinngemäß "Guests never free-jump the discipline tab while the host controls the shared
   * reveal").
   */
  /**
   * DER HOST MELDET SEINEN DISZIPLIN-WECHSEL AN DEN RAUM.
   *
   * Bis hierher war der Klick auf "Weiter zu Disziplin 2" (und jede Wahl im Dropdown) rein lokal:
   * `setDisciplineId`, sonst nichts. Der Server erfuhr nur noch die Etappenschritte — und schob
   * mit ihnen die PHASENKETTE der alten Disziplin weiter, statt die Seite zu wechseln. Die
   * durchgezaehlte Messung dazu steht an `switchRoomArenaDisciplinePhase`
   * (`lib/room/arena-sync-state.ts`); kurz: der Gast blieb in Disziplin 1 auf dem Endstand kleben
   * und sah von Disziplin 2 nichts.
   *
   * Die Meldung haengt bewusst an `activeDisciplineSide` (dem ERGEBNIS des Wechsels) und nicht an
   * den einzelnen Knoepfen: `setDisciplineId` hat mehrere Aufrufer (Dropdown, "Weiter zu
   * Disziplin 2", die Vorauswahl beim Aufbau, und den Raum-Sync selbst). An jedem einzeln zu
   * melden hiesse, den naechsten Aufrufer wieder zu vergessen.
   *
   * GEMELDET WIRD NUR EIN WECHSEL in diesem Browser (`vorherigeSeiteRef`), nie ein blosser Unterschied zum Raum: nach dem Neuladen
   * stand der Host auf der ersten ungewerteten Disziplin, meldete sie und zog den Gast aus Disziplin 1, bevor er "Bereit" war (23.12.).
   * Einmal je Wechsel heisst auch: kein Nachfeuern (jede Wiederholung waere ein weiterer Raum-Schritt und beim Gast ein Sprung).
   */
  const raumSeiteJetzt = roomArenaSync.isRoomArenaCoop ? roomArenaSync.roomArenaActiveDisciplinePhase : null;
  const raumDisziplinId =
    raumSeiteJetzt === "d1" ? matchdaySides.d1?.disciplineId ?? null : raumSeiteJetzt === "d2" ? matchdaySides.d2?.disciplineId ?? null : null;
  // Zu zweit richtet jeder Raum-Schritt (auch der erste nach dem Neuladen) die Anzeige auf die Disziplin des Raums aus. Aus dem Spielplan,
  // nicht erst aus der Vorschau: sonst blieb ein neu geladener Gast auf Disziplin 2 stehen, waehrend der Host in 1 auf ihn wartete.
  useEffect(() => {
    if (raumDisziplinId && darfRaumDisziplinFolgen({ istHost: roomArenaSync.isRoomHost, schautDisziplinId, eigeneDisziplinId: disciplineId })) {
      setDisciplineId(raumDisziplinId);
    }
  }, [raumDisziplinId, roomArenaSync.roomArenaStepIndex]);
  const vorherigeSeiteRef = useRef(activeDisciplineSide);
  useEffect(() => {
    const gewechselt = vorherigeSeiteRef.current !== activeDisciplineSide;
    vorherigeSeiteRef.current = activeDisciplineSide;
    if (!gewechselt) return;
    if (!roomContext || !roomArenaSync.isRoomHost || !roomArenaSync.isRoomRevealSyncActive) return;
    const raumSeite = roomArenaSync.roomArenaActiveDisciplinePhase;
    // "overall" (die Gesamtwertung) und "total" sind keine Disziplinseite — dort gibt es nichts zu
    // wechseln, und der Raum soll auch nicht aus der Gesamtwertung zurueck auf d2 geworfen werden.
    if (activeDisciplineSide !== "d1" && activeDisciplineSide !== "d2") return;
    if (raumSeite === null || raumSeite === "total" || raumSeite === activeDisciplineSide) return;
    roomArenaSync.emitHostRoomArenaDisciplinePhase(activeDisciplineSide, maxSlotRevealCountByDiscipline);
  }, [
    roomContext,
    roomArenaSync,
    activeDisciplineSide,
    maxSlotRevealCountByDiscipline,
  ]);

  /**
   * Audit-Punkt 5, zweite Hälfte: „dass jemand getrennt ist, steht in der Arena nirgends" —
   * `roomSyncParticipants` trägt `connectionStatus` bereits (`use-arena-room-sync.ts`), wurde aber
   * bisher nie gelesen. Bewusst NICHT aus `arenaCoopGateParticipants` abgeleitet: die
   * Bereit-pflichtigen (`requiredParticipantIds`) lassen einen Getrennten inzwischen selbst fallen
   * (`getRoomArenaRequiredParticipantIds`, `arena-sync-state.ts`) — genau deshalb braucht es HIER
   * eine vom Bereit-Tor unabhängige Quelle, sonst verschwindet der Hinweis im selben Moment, in
   * dem er am wichtigsten wäre.
   */
  const disconnectedCoopNames = roomArenaSync.roomSyncParticipants
    .filter(
      (participant) =>
        participant.participantId !== roomArenaSync.selfArenaParticipantId &&
        participant.role !== "spectator" &&
        participant.controlledTeamIds.length > 0 &&
        participant.connectionStatus === "offline",
    )
    .map((participant) => participant.displayName);
  // Prop-Bündel für die NativeArena (nur im Room aktiv; solo bleibt alles inert).
  const nativeRoomSync = roomContext
    ? {
        active: roomArenaSync.isRoomRevealSyncActive,
        isHost: roomArenaSync.isRoomHost,
        canControl: roomArenaSync.canControlArenaReveal,
        waitingForHost: roomArenaSync.roomRevealWaitingForHost,
        followsHost: roomArenaSync.roomRevealFollowsHost,
        syncedRound,
        onHostAdvanced: () => roomArenaSync.emitHostRoomArenaAdvance(maxSlotRevealCountByDiscipline),
        coopGate: {
          active: roomArenaSync.arenaCoopReadyGateActive,
          isSelfReady: roomArenaSync.isSelfArenaReady,
          waitingNames: roomArenaSync.arenaCoopWaitingNames,
          onToggleReady: roomArenaSync.emitArenaCoopReadyToggle,
          // Der Notausgang: nur gesetzt, wenn AUSSCHLIESSLICH Getrennte blockieren. Sonst bliebe
          // ein Knopf stehen, den der Server jedes Mal ablehnt.
          canSkipDisconnected: roomArenaSync.canSkipDisconnectedInArena,
          disconnectedBlockerNames: roomArenaSync.arenaOfflineBlockerNames,
          onSkipDisconnected: () =>
            roomArenaSync.emitHostRoomArenaAdvanceSkippingDisconnected(maxSlotRevealCountByDiscipline),
        },
        disconnectedNames: disconnectedCoopNames,
        // Gemeinsame Zeitbasis + Pause/Reset/Quick-Sim als Raum-Aktion (Stufe 3.6) — die Felder
        // heissen hier genau so, wie `NativeArenaRoomSync` (DisciplineStageNativeArena.tsx) sie
        // erwartet.
        stepIndex: roomArenaSync.roomArenaStepIndex ?? undefined,
        stepStartedAtMs: roomArenaSync.roomArenaStepStartedAtMs ?? undefined,
        stepDurationMs: roomArenaSync.roomArenaStepDurationMs ?? undefined,
        clockOffsetMs: roomArenaSync.roomArenaClockOffsetMs,
        hostPaused: roomArenaSync.roomArenaPaused,
        hostPausedBy: roomArenaSync.roomArenaPausedBy,
        onHostPauseToggle: roomArenaSync.emitHostRoomArenaPauseToggle,
        onHostReset: roomArenaSync.emitHostRoomArenaReset,
        onHostQuickSim: () => roomArenaSync.emitHostRoomArenaQuickSim(maxSlotRevealCountByDiscipline),
      }
    : null;

  // Engine-Teams für die gewählte Disziplin (nur wenn sie an diesem Spieltag läuft).
  /**
   * Bahnen aus ECHTEN Daten — Vorschau bevorzugt, sonst das gebuchte Ergebnis.
   *
   * GEMELDET VON CHRIS: Die Bühne zeigte für S-C in der Staffel Tahra (+40,7) und Chad (+40,2),
   * Rang 28 mit 80,9 Pkt. Gebucht waren Spineshard (29,3) und Myrth (9,9), Rang 31 mit 47,8 —
   * Tahra stand an dem Spieltag nicht einmal in der Aufstellung, Chad lief in Takeshi. Dasselbe
   * bei V-D, wo die Bühne Queen Butterfly an die Spitze stellte und das Team in Wahrheit Vierter
   * wurde.
   *
   * Ursache war der stille Rückfall auf `buildDisciplineStageModel`: das Modell liest die
   * Aufstellung nicht, es sucht sich pro Team selbst die stärksten Spieler. Am gemeldeten
   * Spielstand nachgerechnet wählt es für S-C in der Staffel genau Tahra (41,7) und Chad (41,2).
   * Als Vorschau ist das richtig — als Ergebnis-Anzeige erfindet es Tatsachen.
   *
   * Deshalb gibt es jetzt eine zweite echte Quelle: ist die Disziplin gewertet, kommen die Bahnen
   * aus `disciplineResults` + `playerDisciplinePerformances`. Das Modell bleibt dem Test-/
   * Random-Modus vorbehalten.
   *
   * NACHTRAG (gemessen, nicht vermutet): „Vorschau bevorzugt" war zu weit gefasst. Die Vorschau
   * kann aus einem verfallenen Resolve-Snapshot stammen — am Spielstand
   * `new-game-1785823388048-1hf25q` (S2, Spieltag 10) zeigte sie in 20 von 32 d1-Zeilen einen
   * anderen Score als gebucht (max 0,70). Deshalb entscheidet jetzt
   * `chooseDisciplineStageTeams`: die Vorschau gilt, solange sie das gebuchte Ergebnis TRIFFT
   * (Score < 0,05, Rang exakt) — sonst gewinnt das Gebuchte. Lieber die karge Wahrheit als eine
   * huebschere Zahl, die nie im Saisonstand stand.
   */
  const engineTeams = useMemo(() => {
    const disc = preview?.disciplinePreviews.find((d) => d.disciplineId === disciplineId);
    const previewTeams =
      disc && disc.teamResults.length > 0
        ? buildDisciplineStageTeamsFromPreview(disc, teamMetaById, portraitById)
        : null;
    const bookedTeams = buildDisciplineStageTeamsFromBookedResult(
      gameState,
      disciplineId,
      teamMetaById,
      portraitById,
    );
    return chooseDisciplineStageTeams({ previewTeams, bookedTeams }).teams;
  }, [preview, disciplineId, teamMetaById, portraitById, gameState]);

  // Echt-Modus nutzt IMMER echte Daten. Fehlen sie, wird nichts erfunden — siehe
  // `realDataMissing` unten, das statt der Bühne eine ehrliche Meldung zeigt.
  const useEngine = mode === "real" && engineTeams !== null;
  /**
   * Echt-Modus ohne echte Daten. Vorher lief die Bühne hier mit dem Modell weiter und sah aus wie
   * ein Ergebnis; jetzt ist der Zustand benannt und wird angezeigt statt kaschiert.
   */
  const realDataMissing = mode === "real" && engineTeams === null;

  // Random-Test: 2 Mutator-Traits werden für die Disziplin bestimmt.
  const mutatorTraits = useMemo(
    () => (mode === "random" ? pickMutatorTraits(seed + hashStr(disciplineId)) : []),
    [mode, seed, disciplineId],
  );

  // Anzuzeigende 2 Mutatoren dieser Disziplin: primär aus der echten Engine-
  // Preview, sonst die Test-/Random-Traits — damit die Mutatoren in JEDER
  // Disziplin sichtbar sind und nicht fehlen.
  const shownMutators = disciplineMutators.length > 0 ? disciplineMutators : mutatorTraits;

  // Top-Spieler (links): aus der Engine-Preview oder — im Test/Modell-Modus —
  // die besten Netto-Werte über alle Teams.
  const topPlayers = useMemo(() => {
    // Gebaut als (Zeile + playerId)-Paare, damit die IDs beim Umsortieren
    // ausgerichtet bleiben. Sortierung: erhaltene Player-Points (PP) absteigend,
    // Tiebreak beigetragener Score absteigend (Wunsch: "sortiert nach den PPs …
    // in Klammern dahinter ihr Score").
    const entries: { row: DisciplineStageTopPlayer; id: string | null }[] = [];
    if (useEngine && engineDiscipline) {
      engineDiscipline.topPlayers.forEach((pp) => {
        const meta = teamMetaById.get(pp.teamId);
        entries.push({
          id: pp.playerId,
          row: {
            rank: 0,
            name: pp.playerName,
            teamCode: meta?.code ?? pp.teamId,
            logoUrl: meta?.logoUrl ?? null,
            portraitUrl: portraitById.get(pp.playerId) ?? null,
            score: pp.finalPlayerScore,
            // Gutgeschriebene PP = Team-Anteil + Mutator-Aufschlag (die Zahl, die der
            // Saison-Ledger bucht). `pointsAwarded` allein unterschlaegt den Aufschlag.
            points: resolveAwardedPlayerPoints({
              pointsAwarded: pp.pointsAwarded,
              mutatorPpsBonus: pp.mutatorPpsBonus,
            }),
            mutatorPoints: pp.mutatorPpsBonus ?? null,
            isMvp: Boolean(pp.isMvpCandidate),
            isOwn: pp.teamId === ownTeamId,
            ovrRank: ratingByPlayerId.get(pp.playerId)?.ovrRank ?? null,
          },
        });
      });
    } else {
      model.teams.forEach((t) => {
        t.slots.forEach((s) => {
          entries.push({
            id: s.playerId,
            row: {
              rank: 0,
              name: s.playerName,
              teamCode: t.shortCode,
              logoUrl: t.logoUrl,
              portraitUrl: s.portraitUrl,
              score: s.net,
              points: null,
              mutatorPoints: null,
              isMvp: s.base >= 80,
              isOwn: t.isOwn,
              ovrRank: s.playerId ? ratingByPlayerId.get(s.playerId)?.ovrRank ?? null : null,
              awards: s.playerId ? buildPlayerSeasonAwards(gameState, s.playerId) : null,
            },
          });
        });
      });
    }
    entries.sort((a, b) => (b.row.points ?? -1) - (a.row.points ?? -1) || b.row.score - a.row.score);
    // Dieselbe Zahl wie die summierte Spieltags-Liste — sonst zeigte die eine Ansicht mehr
    // Spieler als die andere. Chris: „nicht nur die top 12 sondern Top 24".
    const top = entries.slice(0, SPIELTAGS_TOPSPIELER_LIMIT);
    top.forEach((e, i) => {
      e.row.rank = i + 1;
    });
    return { rows: top.map((e) => e.row), ids: top.map((e) => e.id) };
  }, [useEngine, engineDiscipline, model, teamMetaById, portraitById, ownTeamId, ratingByPlayerId]);

  // Player-Points je Spieler für die Hover-Karte. Bewusst aus der VOLLEN Engine-Liste
  // (nicht aus der auf 12 gekürzten Top-Spieler-Tabelle), damit der Hover auch für
  // Spieler außerhalb der Top-12 die PP zeigt — im Hover steht sonst nur der Score,
  // und die eigentliche Währung der Disziplin (PP) fehlte genau dort.
  const ppByPlayerId = useMemo(() => {
    // `mutatorPp` kommt mit: ohne ihn steht in der Karte eine PP-Zahl, deren Zustandekommen
    // niemand nachvollziehen kann — zwei Spieler mit aehnlichem Score koennen sehr
    // unterschiedliche PP haben, wenn einer die Disziplin-Mutatoren traf und der andere nicht.
    const map = new Map<string, { pp: number | null; score: number; mutatorPp: number | null }>();
    if (!useEngine || !engineDiscipline) return map;
    for (const entry of engineDiscipline.topPlayers) {
      if (!entry.playerId) continue;
      map.set(entry.playerId, {
        pp: entry.pointsAwarded ?? null,
        score: entry.finalPlayerScore,
        mutatorPp: entry.mutatorPpsBonus ?? null,
      });
    }
    return map;
  }, [useEngine, engineDiscipline]);

  const ownShortCode = useMemo(() => {
    const own = (gameState?.teams ?? []).find((t) => t.teamId === ownTeamId);
    return own?.shortCode ?? model.teams.find((t) => t.isOwn)?.shortCode ?? null;
  }, [gameState?.teams, ownTeamId, model.teams]);

  // Freund/Feind-Kodierung (mine/ally/rival) — einmal memoisiert, O(1)-Lookup je
  // Team-Token/Ladder-Zeile in der nativen Arena. Rein presentational (Rahmenfarbe).
  const teamRelationshipMap = useMemo(
    () =>
      buildTeamRelationshipMap(
        { teams: gameState?.teams ?? [], teamControlSettings: gameState.seasonState?.teamControlSettings ?? {} },
        ownTeamId,
      ),
    [gameState?.teams, gameState.seasonState?.teamControlSettings, ownTeamId],
  );

  // A3: welche Disziplinen dieses Spieltags bereits einmal zu Ende gelaufen sind —
  // ANDERS als `arenaEnded` (das bei jedem Disziplin-Wechsel zurückgesetzt wird)
  // bleibt dieser Satz beim Hin- und Herwechseln zwischen Disziplinen erhalten, damit
  // eine bereits abgeschlossene Disziplin nicht wieder hinter dem 🔒 verschwindet.
  // Nur ein Spieltagswechsel setzt ihn zurück.
  const [endedDisciplineIds, setEndedDisciplineIds] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    setEndedDisciplineIds(new Set());
  }, [matchdayId]);

  /**
   * Aufdeck-Stand der Spieltags-Wertung — als benannte Konstanten, weil daran jetzt
   * auch hängt, OB die Wertung überhaupt als Tabelle rendert (S3/Muster 3): vor dem
   * ersten gewerteten Ergebnis gibt es keine Zeilen, keine Rangzahlen und keine
   * Medaillen-Optik, sondern den erklärenden Platzhalter (VeloPendingRanking).
   */
  // Eine im SAVE gebuchte Seite ist aufgedeckt — unabhängig vom Session-Zustand.
  // Das ist kein Spoiler: die Wertung steht bereits im Saisonstand. Ohne diese
  // Klausel zeigte die Arena nach einem Reload mitten im Spieltag („D1 gebucht,
  // D2 offen") wieder „Wertung folgt", als wäre nichts gelaufen.
  const panelD1Revealed = Boolean(
    matchdayPanel &&
      (scoringProgress?.d1.scored ||
        Boolean(matchdayPanel.d1?.disciplineId && endedDisciplineIds.has(matchdayPanel.d1.disciplineId)) ||
        (matchdayPanel.d2?.disciplineId === disciplineId &&
          matchdayPanel.teamResults.some((row) => row.d1Points != null))),
  );
  /**
   * D2 SPIEGELT D1 — die Zusatzbedingung `d2.disciplineId === disciplineId` ist WEG.
   *
   * Sie machte den Aufdeck-Stand davon abhängig, welche Disziplin gerade im Dropdown steht: wer
   * D2 zu Ende gespielt und danach zu D1 zurückgeschaltet hat, sah D2 wieder verdeckt — und die
   * Topspieler-Liste darunter fiel damit auf die EINE Disziplin zurück, genau das von Chris
   * gemeldete Bild. Ein Spoiler war die Klausel nie: `endedDisciplineIds` enthält D2 erst,
   * NACHDEM D2 in dieser Sitzung durchgelaufen ist. Was gelaufen ist, bleibt gelaufen — dieselbe
   * Zusage, die `panelD1Revealed` schon immer gab.
   */
  const panelD2Revealed = Boolean(
    matchdayPanel &&
      (scoringProgress?.d2.scored ||
        Boolean(matchdayPanel.d2?.disciplineId && endedDisciplineIds.has(matchdayPanel.d2.disciplineId))),
  );
  // Team-Hover: gewerteter Einsatz je Team aus denselben Zeilen wie die Spieltagswertung (21.11.).
  const gewerteterEinsatzByTeam = useMemo(
    () =>
      baueGewertetenEinsatz({
        playersByTeam: matchdayPanel?.playersByTeam,
        d1: matchdayPanel?.d1,
        d2: matchdayPanel?.d2,
        d1Revealed: panelD1Revealed,
        d2Revealed: panelD2Revealed,
      }),
    [matchdayPanel, panelD1Revealed, panelD2Revealed],
  );

  /**
   * TOP-SPIELER DES GANZEN SPIELTAGS — beide Disziplinen zusammengerechnet.
   *
   * GEMELDET VON CHRIS: „die top player unten unter der spieltagstabelle sollen die für den gesamten
   * spieltag sein! also beides zusammen."
   *
   * URSACHE: `topPlayers` weiter oben liest `engineDiscipline.topPlayers` — und `engineDiscipline`
   * ist die EINE gerade laufende Disziplin (`preview.disciplinePreviews.find(d => d.disciplineId ===
   * disciplineId)`). Unter der Spieltags-Wertung, die beide Disziplinen zusammenfasst, stand damit
   * eine Spielerliste aus nur einer Hälfte. Wer in D1 überragend war und in D2 nicht mitmachte,
   * verschwand nach dem Wechsel spurlos.
   *
   * AUFGEDECKT WIRD NUR, WAS AUFGEDECKT IST: die Liste zieht ausschliesslich die Disziplinen heran,
   * die `panelD1Revealed`/`panelD2Revealed` freigeben — dieselbe Regel, gegen die auch die
   * Spieltags-Wertung darüber rechnet. Während D1 läuft, stehen hier nur D1-Spieler; D2 kommt dazu,
   * sobald D2 gewertet ist. Eine Liste, die D2 vorwegnimmt, wäre ein Spoiler.
   *
   * SUMMIERT, nicht aneinandergehängt: ein Spieler, der in beiden Disziplinen antrat, steht EINMAL
   * da, mit der Summe seiner Player-Points und Scores. Der Mutator-Aufschlag summiert sich mit.
   *
   * GERECHNET WIRD NICHT HIER, sondern in `discipline-stage-matchday-top-players.ts` — und zwar
   * an EINER Stelle für beide Quellen. Das ist der Unterschied zu vorher: die Liste hing an der
   * Resolve-Vorschau, und die wird für einen fertig gebuchten Spieltag NEU gerechnet (der
   * Snapshot gilt dann bewusst nicht mehr, `readMatchdayResolveSnapshot`). Am Live-Abbild
   * gemessen (Saison 2, Spieltag 10) wichen dadurch 285 von 286 Spieler-Scores und 227 von 286
   * Player-Points vom Gebuchten ab, und 4 der 12 angezeigten Namen standen dort zu Unrecht.
   * Jetzt gilt je Disziplin das Gebuchte, sobald es gebucht ist; die laufende Disziplin kommt
   * weiterhin aus der Vorschau.
   */
  /**
   * Der Saison-Ledger — die Stelle, die die gebuchten Player-Points ableitet. Eigenes Memo, weil
   * er sonst bei jedem Aufdeck-Wechsel neu über alle Leistungszeilen der Saison liefe.
   */
  const seasonPointsLedger = useMemo(() => {
    if (!seasonId) return null;
    try {
      return buildSeasonPointsLedger(gameState, seasonId);
    } catch {
      // Lässt sich zu einer Leistungszeile kein Punktwert ableiten, wirft der Ledger. Dann bleibt
      // es bei der Vorschau — eine kargere Liste ist besser als eine leere Bühne.
      return null;
    }
  }, [gameState, seasonId]);

  /**
   * VERLETZUNGS-MARKEN DER SPIELTAGS-WERTUNG (Wunsch von Chris).
   *
   * Kein Spoiler und deshalb NICHT an `panelD1Revealed`/`panelD2Revealed` gehängt: die Marke sagt
   * nichts über Punkte oder Reihenfolge, sondern nur, dass es dieses Team an diesem Spieltag
   * erwischt hat. Die Buchung dazu steht ohnehin schon im Spielstand.
   */
  const matchdayInjuryMarks = useMemo(
    () => (seasonId && matchdayId ? buildMatchdayInjuryMarks(gameState, { seasonId, matchdayId }) : null),
    [gameState, seasonId, matchdayId],
  );

  const matchdayTopPlayers = useMemo(() => {
    if (!useEngine) return null;
    const revealedIds = new Set<string>();
    // Die NAMEN der aufgedeckten Seiten wandern mit — sie stehen in der Ueberschrift der Liste,
    // damit der summierten PP-Zahl anzusehen ist, worueber summiert wurde.
    const revealedNames: string[] = [];
    if (panelD1Revealed && matchdayPanel?.d1?.disciplineId) {
      revealedIds.add(matchdayPanel.d1.disciplineId);
      revealedNames.push(matchdayPanel.d1.displayName || matchdayPanel.d1.disciplineId);
    }
    if (panelD2Revealed && matchdayPanel?.d2?.disciplineId) {
      revealedIds.add(matchdayPanel.d2.disciplineId);
      revealedNames.push(matchdayPanel.d2.displayName || matchdayPanel.d2.disciplineId);
    }
    if (revealedIds.size === 0) return null;

    const buchungsZeilen =
      seasonId && matchdayId
        ? spieltagsTopSpielerAusBuchung({ gameState, seasonId, matchdayId, ledger: seasonPointsLedger })
        : [];
    const { zeilen } = waehleSpieltagsTopSpielerZeilen({
      vorschauZeilen: spieltagsTopSpielerAusVorschau(preview?.disciplinePreviews),
      buchungsZeilen,
    });
    if (zeilen.length === 0) return null;

    const summiert = summiereSpieltagsTopSpieler(zeilen, revealedIds);
    if (summiert.length === 0) return null;

    return {
      rows: summiert.map((eintrag, index): DisciplineStageTopPlayer => {
        const meta = teamMetaById.get(eintrag.teamId);
        return {
          rank: index + 1,
          name: eintrag.playerName,
          teamCode: meta?.code ?? eintrag.teamId,
          logoUrl: meta?.logoUrl ?? null,
          portraitUrl: portraitById.get(eintrag.playerId) ?? null,
          score: eintrag.score,
          points: eintrag.points,
          mutatorPoints: eintrag.mutatorPoints,
          isMvp: eintrag.isMvp,
          isOwn: eintrag.teamId === ownTeamId,
          ovrRank: ratingByPlayerId.get(eintrag.playerId)?.ovrRank ?? null,
          // Ticket #41 (Chris): „auch in den drawern der arena sollen die awards dann
          // auftauchen". Nur die Zeichen — eine ganze Marke wuerde die Zeile sprengen.
          awards: buildPlayerSeasonAwards(gameState, eintrag.playerId),
        };
      }),
      ids: summiert.map((eintrag) => eintrag.playerId as string | null),
      disciplineNames: revealedNames,
    };
  }, [
    useEngine,
    preview,
    panelD1Revealed,
    panelD2Revealed,
    matchdayPanel,
    teamMetaById,
    portraitById,
    ownTeamId,
    ratingByPlayerId,
    gameState,
    seasonId,
    matchdayId,
    seasonPointsLedger,
  ]);

  /**
   * S3 · Expliziter Pre-Matchday-Zustand („vor dem Anpfiff").
   *
   * Erkennung aus ECHTEN Daten, nicht aus UI-Zustand geraten:
   * - `arenaStartBlockedByLineups`: mindestens ein Team der Liga ist nicht bereit
   *   (Aufstellung fehlt/unvollständig/nicht abgeschickt oder Formkarten offen) —
   *   die Bühne DARF also noch gar nicht loslaufen.
   * - `hasCurrentMatchdayResult`: für diesen Spieltag ist noch nichts gebucht
   *   (auch kein halber Spieltag nach Disziplin 1).
   * - `endedDisciplineIds` leer: in dieser Sitzung ist noch keine Disziplin gelaufen.
   *
   * Nur wenn ALLE drei zutreffen, ersetzt der Pre-Matchday-Screen die Bühne. Der
   * Dev-/Test-Modus behält die rohe Bühne (Admin will die Disziplinen frei sehen).
   */
  const matchdayHasBookedResult = useMemo(() => hasCurrentMatchdayResult(gameState), [gameState]);
  /**
   * GEMELDET VON CHRIS: „diese infotafel vor dem spieltag kommt glaub ich nur beim ersten spieltag
   * danach nie wieder gesehen."
   *
   * Stimmte. In der Bedingung stand `arenaStartBlockedByLineups` — also „mindestens ein Team der
   * Liga ist noch nicht bereit". Damit war die Tafel kein Vorspiel-Bildschirm, sondern ein
   * BLOCKADE-Bildschirm: sie erschien nur, solange jemand trödelte. Am ersten Spieltag fehlten
   * noch Aufstellungen, ab dem zweiten hatten alle 32 Teams ihre fertig — und die Tafel war weg,
   * obwohl ihre Überschrift „Vor dem Anpfiff" lautet und der Kommentar sie als „expliziten
   * Pre-Matchday-Zustand" beschreibt. Bedingung und Absicht liefen auseinander.
   *
   * Jetzt zählt nur noch, ob der Spieltag WIRKLICH noch nicht begonnen hat: nichts gebucht, keine
   * Disziplin gelaufen. Weil die Tafel damit auch dann kommt, wenn alle bereit sind, hat sie einen
   * Weg nach vorn bekommen (`onStartStage` unten) — vorher war sie eine Sackgasse mit dem einzigen
   * Ausgang „Einsatzliste öffnen", was genügte, solange sie nur bei Blockaden erschien.
   */
  // „VOR DEM ANPFIFF“ NUR NOCH BEIM WARTEN AUF MENSCHEN (Chris 25.12.: „wofür soll der screen noch sein? wenn danach eh noch laden kommt“):
  // allein mit abgegebener Einsatzliste geht „Arena starten“ direkt in den Vorraum. Stehen nur noch KI-Aufstellungen aus, ist das
  // Ladezeit im Vorraum (`kiStelltNochAuf`), kein eigener Schirm. Die Transferfenster-Ansage steht in der Abgabe-Rückfrage der
  // Einsatzliste und als Marke im Vorraum (`kaufphasenAnsage`).
  const vorDemAnpfiff =
    mode === "real" && !devMode && !preMatchdayDismissed && !matchdayHasBookedResult && endedDisciplineIds.size === 0;
  // Punkte-Spielstände spielen auf der alten Bühne ohne Vorraum: dort bleibt die Tafel, bis auch die KI aufgestellt hat.
  const preMatchdayNoetig = wartetAufMenschen || (arenaStartBlockedByLineups && !isBattleModeSave(gameState));
  const showPreMatchday = vorDemAnpfiff && preMatchdayNoetig;
  // Der Browser kennt die KI-Aufstellungen noch nicht (sie kommen mit dem Nachladen): so lange bleibt der Vorraum im Ladezustand,
  // die Arena startet nicht mit halbem Feld.
  const kiStelltNochAuf = vorDemAnpfiff && !preMatchdayNoetig && arenaStartBlockedByLineups;

  // Eigene Startbereitschaft (nur fürs eigene Team — Fog of War bleibt gewahrt,
  // von fremden Teams ist nur der Bereit-Status sichtbar, keine Aufstellung).
  const ownArenaReadiness = useMemo(
    () => (ownTeamId ? getMatchdayArenaReadiness(gameState, ownTeamId) : null),
    [gameState, ownTeamId],
  );
  const ownLineupSideCounts = useMemo(
    () => getLineupDraftSideCounts(ownTeamId ? getTeamMatchdayLineupDraft(gameState, ownTeamId)?.entries ?? [] : []),
    [gameState, ownTeamId],
  );
  const ownRosterCount = useMemo(
    () => (ownTeamId ? getTeamRosterPlayerIds(gameState, ownTeamId).length : 0),
    [gameState, ownTeamId],
  );

  // „Dein Umfeld": Saisonrang + Punkte aus der EINEN kanonischen Quelle
  // (seasonState.standings — dieselbe wie Home-KPI, Saisonstand und Bahn-Reihenfolge).
  // Vor dem ersten gewerteten Spieltag sind die Ränge die Startplätze der Vorsaison —
  // das steht als Erklärung dran, statt eine frische Wertung zu suggerieren.
  /**
   * Die eigenen Athleten je Spieltags-Seite.
   *
   * GEMELDET (Chris): „Diszi 1 und 2 sind ja nichts sagend". Die beiden Karten wiederholten nur
   * den Namen der Disziplin. Wer dort antritt, ist die Information, die vor dem Anpfiff zaehlt.
   *
   * Die Nummer ist der ECHTE Slot aus dem Einsatzlisten-Entwurf und kein Laufindex: Positionen
   * sind verbindlich, eine Luecke davor verschiebt sie nicht.
   */
  const ownLineupBySide = useMemo(() => {
    const entries = ownTeamId ? getTeamMatchdayLineupDraft(gameState, ownTeamId)?.entries ?? [] : [];
    const proSeite = (seite: "d1" | "d2") =>
      entries
        .filter((eintrag) => eintrag.disciplineSide === seite)
        .sort((links, rechts) => links.slotIndex - rechts.slotIndex)
        .flatMap((eintrag) => {
          const name = playerNameById.get(eintrag.playerId);
          return name
            ? [{ playerId: eintrag.playerId, name, slotIndex: eintrag.slotIndex, isCaptain: eintrag.isCaptain === true }]
            : [];
        });
    return { d1: proSeite("d1"), d2: proSeite("d2") };
  }, [gameState, ownTeamId, playerNameById]);

  /**
   * „Beobachtete Teams" — menschlich gefuehrte PLUS gemerkte.
   *
   * GEMELDET (Chris): „dann die Tabelle unten die nur verbündet und rivale zeigt irgendwie
   * useless · man sollte sich aussuchen können welche teams getrackt werden · in der Arena dann
   * die angezeigt werden die ich gewishlistet habe zusätzlich zu den menschlichen teams".
   *
   * Die frueheren Zeilen kamen aus einer automatisch vergebenen Rivalitaet und halfen bei keiner
   * Entscheidung — sie sagten nie, WARUM ein Team dort stand. Jetzt steht genau das in der letzten
   * Spalte, und wer dort steht, bestimmt der Mensch.
   *
   * Der Besitzer laeuft durch `normalisiereMerklistenBesitzer`: die Arena kennt ihn nur ueber den
   * Raum (solo `null`), die Teamansicht ueber `activeOwnerId` (solo der Standardbesitzer). Ohne
   * die Zusammenfuehrung waeren das zwei getrennte Listen, und ein in der Teamansicht gesetztes
   * Lesezeichen tauchte hier nie auf.
   */
  const preMatchContext = useMemo(() => {
    const standings = gameState.seasonState?.standings ?? {};
    const anyPoints = Object.values(standings).some((row) => ((row as { points?: number | null })?.points ?? 0) > 0);
    const merklisteOwnerId = normalisiereMerklistenBesitzer(roomContext?.ownerId ?? null);
    // DIE ARENA MUSS AUCH AUF EINEM HALBFERTIGEN SPIELSTAND RENDERN — dafuer gibt es eine eigene
    // Robustheits-Suite (tests/discipline-stage-host.test.ts: „bootstrap/partial state (empty
    // object) does NOT throw"). `getManualControlTeamIds` und `getTeamControlSettings` greifen
    // ungeschuetzt auf `gameState.seasonState.teamControlSettings` zu und werfen dort. Der ganze
    // Rest dieser Datei fasst den Spielstand deshalb nur mit `?.` und `?? []` an; diese beiden
    // Aufrufe brauchen die Wache davor.
    const hatSeasonState = Boolean(gameState?.seasonState);
    const menschlicheTeamIds = hatSeasonState ? getManualControlTeamIds(gameState) : new Set<string>();
    const auswahl = leseArenaTeamAuswahl({
      gameState,
      ownerId: merklisteOwnerId,
      menschlicheTeamIds: [...menschlicheTeamIds],
    });
    const gemerkteTeamIds = leseGemerkteIds(gameState, merklisteOwnerId, "team");
    const rows = (gameState.teams ?? [])
      .filter((team) => auswahl.has(team.teamId))
      .map((team) => {
        const entry = standings[team.teamId] as { rank?: number | null; points?: number | null } | undefined;
        const menschlich = menschlicheTeamIds.has(team.teamId);
        return {
          teamId: team.teamId,
          name: team.name,
          code: team.shortCode,
          rank: typeof entry?.rank === "number" && Number.isFinite(entry.rank) ? entry.rank : null,
          points: entry?.points ?? null,
          istEigen: team.teamId === ownTeamId,
          menschlich,
          ownerLabel:
            menschlich && hatSeasonState
              ? resolveOwnerDisplayLabel(getTeamOwner(getTeamControlSettings(gameState, team.teamId)))
              : null,
          gemerkt: gemerkteTeamIds.has(team.teamId),
        };
      })
      .sort((left, right) => (left.rank ?? 999) - (right.rank ?? 999) || left.name.localeCompare(right.name, "de-DE"));
    return { anyPoints, rows, merklisteLeer: gemerkteTeamIds.size === 0 };
  }, [gameState, roomContext?.ownerId, ownTeamId]);

  // Mutatoren je Spieltags-Seite (aus der Resolve-Preview; fehlt sie, bleibt die
  // Zeile weg — keine erfundenen Chips).
  const preMatchMutatorsBySide = useMemo(() => {
    const mutatorsFor = (disciplineIdForSide: string | null | undefined): string[] => {
      if (!disciplineIdForSide || !preview) return [];
      const dp = preview.disciplinePreviews.find((entry) => entry.disciplineId === disciplineIdForSide);
      const slots = dp?.teamResults?.[0]?.mutatorSlots ?? [];
      return slots.map((slot) => slot.label).filter((label): label is string => Boolean(label && label.trim()));
    };
    return {
      d1: mutatorsFor(matchdaySides.d1?.disciplineId),
      d2: mutatorsFor(matchdaySides.d2?.disciplineId),
    };
  }, [preview, matchdaySides]);

  // Spieltags-Label ohne rohe IDs (F5): „Spieltag N" aus der Saisonzählung,
  // notfalls aus der Slug-Nummer — nie der nackte Bezeichner.
  const matchdayNumberLabel = useMemo(() => {
    const current = (gameState.season as { currentMatchday?: number | null } | undefined)?.currentMatchday;
    if (typeof current === "number" && Number.isFinite(current)) return `Spieltag ${current}`;
    const nr = spieltagNummer(String(matchdayId ?? gameState.matchdayState?.matchdayId ?? ""));
    return nr != null ? `Spieltag ${nr}` : "Spieltag";
  }, [gameState.season, gameState.matchdayState?.matchdayId, matchdayId]);

  const payload = useMemo(() => {
    // Echter Season-Tabellenrang je Team → Bahn-/Turm-Reihenfolge in der Arena
    // (bester Saisonstand = Slot 1 oben, schlechtester = Slot 32 unten).
    // ROBUST: StandingRecord.rank ist optional (kann null sein, während points steht).
    // War rank null, fiel seasonRank auf undefined → die Arena nutzte dann die Team-
    // Array-Reihenfolge (nach Stärke/Ergebnis) → perfekte Diagonale („Sieger immer oben").
    // Deshalb den Rang notfalls aus den points ableiten, damit die Bahn IMMER dem
    // Saisonstand folgt (und das Disziplin-Ergebnis quer über die Bahnen streut).
    const standings = gameState.seasonState?.standings;
    const seasonRankByTeam = new Map<string, number>();
    if (standings) {
      const rows = Object.entries(standings);
      const missingRank = rows.some(([, r]) => r.rank == null);
      if (missingRank) {
        rows
          .slice()
          .sort((a, b) => (b[1].points ?? 0) - (a[1].points ?? 0) || a[0].localeCompare(b[0]))
          .forEach(([tid], i) => seasonRankByTeam.set(tid, i + 1));
      } else {
        rows.forEach(([tid, r]) => seasonRankByTeam.set(tid, r.rank as number));
      }
    }
    // Nach Disziplin 1 startet Disziplin 2 in der AKTUALISIERTEN Reihenfolge: Bahn 1
    // gehört dem Team, das an diesem Spieltag bisher am meisten geholt hat. Der
    // Saisonstand allein reicht dafür nicht — Punkte landen erst beim Spieltags-
    // abschluss in `standings`, an Spieltag 1 stünden also alle auf 0 und Disziplin 2
    // liefe in derselben Reihenfolge wie Disziplin 1. Die bereits gelaufenen d1-Punkte
    // stehen in der Preview (`matchdayPanel.teamResults`) und werden hier auf den
    // Saisonstand addiert. Greift nur, wenn d1 wirklich durchgelaufen ist (sonst wäre
    // es ein Spoiler) und die offene Disziplin nicht mehr d1 selbst ist.
    const d1Id = matchdayPanel?.d1?.disciplineId ?? null;
    const d1Done = Boolean(d1Id && endedDisciplineIds.has(d1Id) && disciplineId !== d1Id);
    if (d1Done && matchdayPanel) {
      const livePoints = new Map<string, number>();
      for (const row of matchdayPanel.teamResults) {
        const seasonPoints = standings?.[row.teamId]?.points ?? 0;
        livePoints.set(row.teamId, seasonPoints + (row.d1Points ?? 0));
      }
      if (livePoints.size > 0) {
        [...livePoints.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .forEach(([teamId], index) => seasonRankByTeam.set(teamId, index + 1));
      }
    }
    const seasonRankOf = (teamId?: string | null): number | undefined =>
      teamId != null ? seasonRankByTeam.get(teamId) : undefined;
    const teams = useEngine
      ? engineTeams!.map((t) => ({
          code: t.code,
          name: t.name,
          logoUrl: t.logoUrl,
          teamId: t.teamId,
          seasonRank: seasonRankOf(t.teamId),
          // A2: Engine-Flag „keine Aufstellung eingereicht" 1:1 durchreichen, sonst
          // erscheint das Team als normales 0-Punkte-Ergebnis (falscher Eindruck).
          missingLineup: t.missingLineup,
          // Kapitän dieser Einsatzliste (falls gesetzt) → Stern am Wappen in der Arena.
          captainName: t.captainName,
          // Tasks #116/#118/#119/#126/#127 (Fechten/Showcase/Eiskunstlauf/Tennis/Schach
          // sequenziell+Reveal): Gegner-Team-ID aus dem Arena-Duell, sonst null -- treibt die
          // paarweise Board-Sequenz + Matchup-Reveal in DisciplineStageNativeArena.tsx
          // (`prim === "lamps"`/`"klassen"`/`"stage"`).
          opponentTeamId: t.opponentTeamId,
          // Engine-Modus: Netto = val + Σmods trägt bereits die volle Engine-Zerlegung.
          //
          // POSITIONSGETREU, NICHT DICHT — Ticket #35 (Chris): „wenn ich in 5 + 6 Slot die spieler
          // einsetze, sollen sie auch dann starten auch wenn davor dann alle slots leer sind!"
          //
          // Bisher lief hier ein einfaches `map`, und die Buehne liest ueber den Array-Index. Zwei
          // Spieler auf Slot 5 und 6 landeten damit auf Etappe 1 und 2 — unter den Rollen-Labels
          // von Slot 1 und 2, waehrend die Engine sie als Slot 5 und 6 GEWERTET hat (die
          // Slot-Rolle traegt eine eigene Attribut-Gewichtung, bis zu +-8,5 je Spieler). Die
          // Anzeige widersprach also der Rechnung darunter.
          players: verteileAufSlots(t.players, (p) => ({
            playerId: p.playerId,
            val: p.val,
            name: p.name,
            portraitUrl: p.portraitUrl,
            traits: [] as string[],
            mods: p.mods,
            pointsAwarded: p.pointsAwarded,
            // Task #102: Mutator-Aufschlag 1:1 durchreichen, damit die Detail-Ergebnistabelle
            // die VOLLE gutgeschriebene PP-Summe zeigen kann (resolveAwardedPlayerPoints),
            // nicht nur den Team-Anteil.
            mutatorPpsBonus: p.mutatorPpsBonus,
            // MUTATOR = FORM (22.11.): Treffer nur im Battle-Modus zeigen; im Manager-Modus bleibt der Punkte-Aufschlag.
            mutatorHits: mode === "real" && isBattleModeSave(gameState) && isMutatorAlsFormAktiv() ? p.mutatorHits ?? null : null,
            ovrRank: p.playerId ? ratingByPlayerId.get(p.playerId)?.ovrRank ?? null : null,
            // Tasks #21/#24a (Basketball-Sprungball/Eishockey-Bully): Körpergröße für die
            // "2 größten Spieler/Centers"-Auswahl in DisciplineStageNativeArena.tsx.
            height: p.playerId ? playerHeightById.get(p.playerId) ?? null : null,
          })),
        }))
      : model.teams.map((t) => ({
          code: t.shortCode,
          name: t.name,
          logoUrl: t.logoUrl,
          teamId: t.teamId,
          seasonRank: seasonRankOf(t.teamId),
          // Modell-/Random-Modus rechnet ohne Engine-Preview → kein missingLineup-Konzept.
          missingLineup: false,
          // Ohne Engine-Preview gibt es auch keine Einsatzliste → kein Kapitän.
          captainName: null as string | null,
          // Modell-/Random-Modus kennt kein Arena-Duell → keine Gegner-Paarung (Tasks
          // #116/#118/#119/#126/#127).
          opponentTeamId: null as string | null,
          players: t.slots.map((s) => ({
            playerId: s.playerId,
            val: s.base,
            name: s.playerName,
            portraitUrl: s.portraitUrl,
            traits: s.traits,
            // Real-Modus: echte Fatigue/Form-Mods. Random-Test: dieselben echten
            // Mods PLUS die Trait-Mutatoren (+6 je passendem Trait), damit
            // Fatigue/Form + Mutatoren als sichtbare Deltas im Feld landen —
            // nativeTeams liest ausschließlich p.mods (SHOULD-1, Variante a).
            mods: mode === "real" ? realMods(s) : [...realMods(s), ...traitMutatorMods(s.traits, mutatorTraits)],
            pointsAwarded: null as number | null,
            // Modell-/Random-Modus kennt keine gebuchte PP-Zuteilung (kein Engine-Preview) —
            // bleibt konsequent null, wie pointsAwarded direkt darüber.
            mutatorPpsBonus: null as number | null,
            mutatorHits: null as number | null,
            ovrRank: s.playerId ? ratingByPlayerId.get(s.playerId)?.ovrRank ?? null : null,
            // Tasks #21/#24a (Basketball-Sprungball/Eishockey-Bully): s. Engine-Zweig oben.
            height: s.playerId ? playerHeightById.get(s.playerId) ?? null : null,
          })),
        }));
    /**
     * Etappenzahl = die tatsaechlich aufgestellte Spielerzahl (Maximum ueber die
     * Teams), NICHT die von der Disziplin geforderte.
     *
     * Vorher stand hier im Modell-Modus schlicht `model.slotCount`, und das ist
     * `discipline.playerCount` — also die ANFORDERUNG. Stellt ein Spieltag in
     * dieser Disziplin weniger Spieler als gefordert (kommt bei Staffel und
     * Takeshi vor), liefen trotzdem so viele Etappen wie gefordert: in den
     * ueberzaehligen Etappen ist `players[r]` schlicht `undefined`, es wird
     * nichts addiert und im Feld bewegt sich nichts. Gleichzeitig ist die
     * Ziellinie der Endstand des besten Teams ueber DESSEN Spieler — der war
     * nach der letzten echten Etappe erreicht. Ergebnis: "Ziel nach 3 von 5
     * Etappen erreicht, danach passiert nichts mehr".
     *
     * Das Maximum (statt Minimum) ist richtig, weil Teams unterschiedlich viele
     * Spieler haben duerfen — ein Team mit mehr Spielern muss seine auch alle
     * zeigen duerfen. Der Fallback greift nur, wenn gar keine Spieler vorliegen.
     *
     * `computeStageSlotCount` (oben, Co-op-Room-Sync) rechnet EXAKT dieselbe
     * Formel für eine beliebige Disziplinseite — hier bleibt derselbe Aufruf,
     * damit es nur EINE Quelle für "Etappenzahl einer Disziplin" gibt.
     */
    // `players.length` ist die POSITIONS-Laenge (hoechster besetzter Slot + 1), nicht die Anzahl
    // der Aufgestellten — genau die Zahl, die die Etappen der Disziplin abbildet. Diese Praezisierung
    // kommt aus `main`; sie gilt hier unveraendert, weil `computeStageSlotCount` im echten Modus auf
    // DENSELBEN `players`-Arrays rechnet (`chosenTeams.map((t) => t.players.length)`, oben) und die
    // Semantik damit automatisch mittraegt.
    //
    // MERGE-ENTSCHEIDUNG: `main` hatte die Formel an dieser Stelle wieder ausgeschrieben
    // (`teams.reduce(...) || model.slotCount`). Uebernommen wird der Helferaufruf, nicht die
    // ausgeschriebene Fassung — sonst gaebe es die Etappenzahl wieder an zwei Stellen, und genau
    // diese Doppelung war der Grund fuer Befund B3 (beide Sende-Stellen schickten hart
    // `{ d1: 0, d2: 0 }`, der Ticker des Gasts blieb dadurch fuer immer auf Etappe 0).
    const slotCount = computeStageSlotCount(disciplineId);
    return {
      slots: Array.from({ length: slotCount }, (_, i) => slotLabel(disciplineId, i, slotCount)),
      mineCode: ownShortCode,
      // ANTI-SPOILER: beide Quellen oben liefern nach ERGEBNIS sortiert (Engine:
      // rankDescendingSharedTies nach score, Modell: b.total - a.total). Ohne diese
      // Umsortierung stünde der Sieger oben, bevor die erste Etappe läuft — Begründung
      // und Randfälle stehen im Helfer.
      teams: orderStageTeamsBySeasonRank(teams),
    };
  }, [
    useEngine,
    engineTeams,
    model,
    mode,
    disciplineId,
    mutatorTraits,
    ownShortCode,
    gameState.seasonState?.standings,
    // Neuordnung der Bahnen nach Disziplin 1 — ohne diese Deps bliebe die
    // Reihenfolge auf dem Stand von vor dem d1-Abschluss stehen.
    matchdayPanel,
    endedDisciplineIds,
    ratingByPlayerId,
    computeStageSlotCount,
    playerHeightById,
  ]);

  // Betroffene Spieler (≥1 Trait-Treffer) für die Player-Points-Anzeige (+0,3 PP je).
  const mutatorImpact = useMemo(() => {
    if (mode !== "random" || mutatorTraits.length === 0) {
      return { affected: 0, entries: [] as { name: string; code: string; hits: number }[] };
    }
    const entries: { name: string; code: string; hits: number }[] = [];
    for (const t of model.teams) {
      for (const s of t.slots) {
        const hits = traitMutatorMods(s.traits, mutatorTraits).length;
        if (hits > 0) {
          entries.push({ name: s.playerName, code: t.shortCode, hits });
        }
      }
    }
    return { affected: entries.length, entries };
  }, [model, mode, mutatorTraits]);

  // Stabile teams-Identität für die native Arena. WICHTIG (B1): früher wurde das
  // Array inline im JSX gemappt → bei jedem Parent-Render (Drawer/Hover) eine neue
  // Identität → der `[teams]`-Reset-Effekt der Arena feuerte und warf die laufende
  // Sim auf Runde 0 zurück. payload ist memoisiert, also ändert sich nativeTeams nur,
  // wenn sich die echten Daten ändern (Disziplin/Modus/Seed) — nicht bei UI-State.
  const nativeTeams = useMemo(
    () =>
      payload.teams.map((t) => ({
        code: t.code,
        name: t.name,
        logoUrl: t.logoUrl,
        isOwn: t.code === payload.mineCode,
        teamId: t.teamId,
        rel: t.teamId ? teamRelationshipMap.get(t.teamId) ?? null : null,
        seasonRank: t.seasonRank,
        missingLineup: t.missingLineup,
        captainName: t.captainName,
        // Tasks #126/#127 (Tennis/Schach sequenziell+Reveal): 1:1 durchgereicht aus der oben
        // gebauten `teams`-Zwischenstufe → NativeStageTeam.opponentTeamId.
        opponentTeamId: t.opponentTeamId,
        // Luecken bleiben Luecken (Ticket #35) — `null` heisst „diese Etappe ist unbesetzt".
        players: t.players.map((p) =>
          p == null
            ? null
            : {
                playerId: p.playerId,
                val: p.val,
                name: p.name,
                portraitUrl: p.portraitUrl,
                mods: p.mods,
                pointsAwarded: p.pointsAwarded,
                // Tasks #21/#24a (Basketball-Sprungball/Eishockey-Bully): 1:1 durchgereicht aus
                // der oben gebauten `teams`-Zwischenstufe → NativeStagePlayer.height.
                height: p.height ?? null,
              },
        ),
      })),
    [payload, teamRelationshipMap],
  );

  // Gefeldete Spieler je Team (aus dem Arena-Payload) — treibt im Drawer die
  // Team-Sektion „In dieser Disziplin", auch im Test/Vorschau-Modus, wo keine
  // lineupDrafts existieren. teamId kann null sein → überspringen.
  const fieldedByTeam = useMemo(
    () =>
      Object.fromEntries(
        payload.teams
          .filter((t) => Boolean(t.teamId))
          .map((t) => [
            t.teamId as string,
            t.players.map((p) => p?.playerId ?? null).filter((id): id is string => Boolean(id)),
          ]),
      ),
    [payload],
  );

  /**
   * Gefeldete Spieler „kleben" bis zum Disziplinwechsel.
   *
   * Am Ende einer Disziplin lief die Quelle oben leer (der Spieltags-Draft wird beim
   * Anwenden des Ergebnisses konsumiert, und die Preview liefert für die abgeschlossene
   * Disziplin keine Aufstellung mehr). Ergebnis: die Team-Karte zeigte die gerade
   * angetretenen Spieler NICHT mehr unter „In dieser Disziplin", sondern warf den
   * kompletten Kader auf die Ersatzbank — genau in dem Moment, in dem man nachschauen
   * will, wer da eigentlich gelaufen ist.
   *
   * Deshalb merken wir uns je Disziplin die zuletzt bekannte, nicht-leere Besetzung und
   * liefern sie weiter aus. Der Cache wird beim Wechsel auf eine andere Disziplin
   * verworfen, sodass nie die Aufstellung der Vor-Disziplin durchschlägt.
   */
  const stickyFieldedRef = useRef<{ disciplineId: string; byTeam: Record<string, string[]> }>({
    disciplineId,
    byTeam: {},
  });
  const stickyFieldedByTeam = useMemo(() => {
    const previous = stickyFieldedRef.current.disciplineId === disciplineId ? stickyFieldedRef.current.byTeam : {};
    const merged: Record<string, string[]> = { ...previous };
    for (const [entryTeamId, ids] of Object.entries(fieldedByTeam)) {
      // Nur nicht-leere Besetzungen überschreiben den Merkzettel — eine leer gewordene
      // Quelle darf den gemerkten Stand nicht loeschen.
      if (ids.length > 0) {
        merged[entryTeamId] = ids;
      }
    }
    stickyFieldedRef.current = { disciplineId, byTeam: merged };
    return merged;
  }, [fieldedByTeam, disciplineId]);

  // Spoiler-Gate (A1): der Real-Modus-Endscreen darf erst erscheinen, wenn die
  // native Arena das Podest erreicht hat. Bei Remount (Disziplin/Modus/Seed) zurück.
  const [arenaEnded, setArenaEnded] = useState(false);
  // Live-Ergebnisse aufgedeckter Spieler (aus der Arena gemeldet) → Team-Drawer
  // zeigt „geholt + Boni/Abzüge" für Spieler, die schon dran waren.
  const [liveResultsByTeam, setLiveResultsByTeam] = useState<StageLiveResultsByTeam>({});
  // Ein laufendes Replay blendet den erinnerten Endscreen aus, bis der Lauf erneut
  // endet — sonst stuende das Ergebnis schon waehrend der Wiederholung da.
  const [replayingDisciplineId, setReplayingDisciplineId] = useState<string | null>(null);
  useEffect(() => {
    setArenaEnded(false);
    setReplayingDisciplineId(null);
  }, [disciplineId, mode, seed]);

  // Eine laut SAVE bereits gebuchte Seite gilt auch ohne Session-Commit als gebucht — nach einem
  // Reload mitten im Spieltag zeigt der Status sonst nichts, und ein Replay der Disziplin wuerde
  // erneut buchen wollen. Steht bewusst VOR `disciplineEnded`, das diese Quelle jetzt braucht.
  // Dieselbe Quelle wie die Buchung unten (`matchdaySides`, also Panel mit Spielplan-Rueckfall).
  // Mit `matchdayPanel` allein galt bei ausgefallener Preview jede Seite als UNgewertet — der
  // Endscreen verschwand, und ein Replay haette erneut buchen wollen.
  const activeSideScoredInSave =
    matchdaySides.d1?.disciplineId === disciplineId
      ? scoringProgress?.d1.scored ?? false
      : matchdaySides.d2?.disciplineId === disciplineId
        ? scoringProgress?.d2.scored ?? false
        : false;

  /**
   * Endscreen-Sichtbarkeit. `arenaEnded` allein reichte nicht: es wird bei JEDEM
   * Disziplin-Wechsel zurueckgesetzt, also verschwanden Topspieler, Highlights und
   * der Weiter-Block, sobald man zu einer bereits gelaufenen Disziplin zurueckkam.
   * `endedDisciplineIds` haelt den Abschluss ueber den Wechsel hinweg (dieselbe
   * Quelle, aus der das Spieltags-Panel seine Reveals speist) — damit bleibt eine
   * abgeschlossene Disziplin abgeschlossen.
   *
   * GEMELDET VON CHRIS: „der spieltag abschliessen button in der arena ist weg, jetzt kann man
   * wieder den 2. diszi nicht abschliessen."
   *
   * Beide bisherigen Quellen sind SITZUNGSZUSTAND: `arenaEnded` und `endedDisciplineIds` starten
   * nach jedem Neuladen leer. Wer den Spieltag verlaesst und zurueckkommt — auf Chris' Save mit
   * gewerteter Staffel und offenem Takeshi —, sah die Buehne auf einer laengst gewerteten Disziplin
   * („Disziplin gewertet"), aber der Block darunter fehlte komplett. In dem Block stecken BEIDE
   * Auswege: „Weiter zu Disziplin 2 →" und „Spieltag abschliessen". Ohne ihn gibt es keinen
   * gefuehrten Weg zur zweiten Disziplin, und der Spieltag haengt.
   *
   * Der Spielstand weiss es die ganze Zeit besser: `scoringProgress` sagt je Seite, ob gewertet
   * wurde. Diese Quelle ueberlebt den Reload — deshalb zaehlt sie jetzt mit.
   */
  const disciplineEnded =
    arenaEnded ||
    (endedDisciplineIds.has(disciplineId) && replayingDisciplineId !== disciplineId) ||
    (activeSideScoredInSave && replayingDisciplineId !== disciplineId);

  /**
   * Buchungszustand je Disziplin. Der Zieleinlauf loest die Wertung aus; bis sie durch
   * ist, steht im Endscreen „wird gewertet", danach „im Saisonstand". Ein Replay derselben
   * Disziplin bucht NICHT erneut — gebucht wird der erste, verbindliche Durchlauf.
   */
  const [commitStateByDiscipline, setCommitStateByDiscipline] = useState<
    // `unknown`: die Antwort war nicht lesbar — ob gebucht wurde, weiss der Browser nicht (`lwlrwd`).
    Record<string, "pending" | "booked" | "failed" | "unknown">
  >({});
  /** Warum die Buchung abgelehnt wurde — je Disziplin. `null`, solange es keinen Grund gibt. */
  const [commitFailureReason, setCommitFailureReason] = useState<Record<string, string | null>>({});
  const commitInFlightRef = useRef<Set<string>>(new Set());
  // Solange eine Buchung laeuft, fragt der Browser vor Neuladen/Schliessen nach: der Client wartet
  // auf den Arena-Vorlauf und schickt die Buchung erneut, ein Neuladen dazwischen verwirft sie
  // (Spieltest 22.12.: Disziplin 2 stand danach wieder als nicht gespielt da).
  const buchungLaeuft = Object.values(commitStateByDiscipline).includes("pending");
  useEffect(() => {
    if (!buchungLaeuft) return;
    const nachfragen = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", nachfragen);
    return () => window.removeEventListener("beforeunload", nachfragen);
  }, [buchungLaeuft]);
  /**
   * QUICK-SIM (27.10., Chris: "wir wollen ja nicht nach dem man auf Quick Sim drueckt 2 Minuten auf
   * ein Ergebnis warten!"): Disziplinen, die per "⏩ Quick-Sim" endeten. Ihre Buchung geht mit
   * `quickSim: true` raus -- der Server rechnet den Arena-Vorlauf dann per Node statt Chromium.
   * Ein Ref, kein State: `onQuickSim` feuert synchron unmittelbar vor `onEnded`, ein State-Update
   * waere im `onEnded`-Closure noch nicht sichtbar.
   */
  const quickSimDisziplinenRef = useRef<Set<string>>(new Set());
  const commitState = commitStateByDiscipline[disciplineId] ?? (activeSideScoredInSave ? "booked" : null);

  const commitFinishedDiscipline = useCallback(
    (finishedDisciplineId: string) => {
      if (!onCommitDiscipline) return;
      /**
       * HOST-VORBEHALT (Stufe 3.5): erst mit Befund B3 behoben (siehe `computeStageSlotCount`
       * oben) erreicht der Gast ueberhaupt den Zieleinlauf und damit `onEnded` — vorher stand
       * er dauerhaft vor Etappe 1 und rief diesen Pfad nie auf. Ohne die Sperre wuerden ab
       * jetzt BEIDE Browser dieselbe Disziplin buchen wollen (zwei `onCommitDiscipline`-Aufrufe
       * fuer denselben Spielstand). Solo (kein `roomContext`) bleibt unveraendert: dort ist
       * `isRoomHost` per Definition irrelevant, der Aufrufer selbst ist immer "der Host".
       */
      if (roomContext && !roomArenaSync.isRoomHost) return;
      /**
       * SEITE AUS `matchdaySides`, NICHT AUS `matchdayPanel` — DAS WAR DER STILLE BUCHUNGSVERLUST.
       *
       * GEMELDET VON CHRIS: „MD4 hat nicht gescored und blocked auch so dass ich nicht weiter komme."
       * Am Spielstand (Saison 1, Spieltag 4): Mini-DM gelaufen, aber NULL Ergebniszeilen, waehrend
       * alle 32 Aufstellungen dafuer vorlagen.
       *
       * `matchdayPanel` haengt an der Engine-Preview (`if (!preview) return null`). Faellt die aus —
       * Netzfehler, leeres Ergebnis, Timeout —, war `side` hier `null`, und die Buchung kehrte
       * KOMMENTARLOS zurueck: Disziplin laeuft durch, nichts landet im Save, keine Fehlermeldung,
       * nicht einmal ein `failed`-Zustand. Der Spieltag haengt danach an einer Sperre, deren Grund
       * nirgends steht.
       *
       * Fuer die ANZEIGE gibt es den Rueckfall auf den Spielplan laengst (`matchdaySides` =
       * Panel, sonst `scheduleSides`) — er wurde damals eingefuehrt, weil bei ausgefallener Preview
       * der gefuehrte Weg zur zweiten Disziplin verschwand. Die BUCHUNG blieb auf der alten,
       * preview-gebundenen Quelle stehen. Sie zieht jetzt dieselbe: der Spielplan steht lokal im
       * gameState und braucht die Engine gar nicht.
       */
      const side =
        matchdaySides.d1?.disciplineId === finishedDisciplineId
          ? "d1"
          : matchdaySides.d2?.disciplineId === finishedDisciplineId
            ? "d2"
            : null;
      // Nur die beiden Spieltags-Disziplinen werden gewertet. Ein freies Nachspielen
      // ausserhalb des Spieltags-Paars bleibt folgenlos.
      //
      // Laesst sich die Seite AUCH ueber den Spielplan nicht bestimmen, ist das kein freies
      // Nachspielen mehr, sondern ein echter Ausfall — er wird als `failed` vermerkt, damit die
      // Arena ihn zeigen kann, statt still nichts zu tun.
      if (!side) {
        if (matchdaySides.d1 == null && matchdaySides.d2 == null) {
          setCommitStateByDiscipline((prev) => ({ ...prev, [finishedDisciplineId]: "failed" }));
        }
        return;
      }
      // Bereits im Save gebucht (z. B. D1 nach einem Reload erneut abgespielt):
      // NICHT noch einmal buchen — gebucht wird der erste, verbindliche Durchlauf.
      if (scoringProgress && scoringProgress[side].scored) return;
      if (commitInFlightRef.current.has(finishedDisciplineId)) return;
      if (commitStateByDiscipline[finishedDisciplineId] === "booked") return;
      commitInFlightRef.current.add(finishedDisciplineId);
      setCommitStateByDiscipline((prev) => ({ ...prev, [finishedDisciplineId]: "pending" }));
      // Die gerade abgespielte Preview geht MIT — sie wird gebucht, statt dass der Server ein
      // zweites Mal aufloest. Ohne sie rechnete der Commit ueber den Zustand, den er im Moment des
      // Buchens vorfindet; bewegte sich dazwischen etwas an den Aufstellungen, landete im
      // Saisonstand etwas anderes als das, was ueber den Schirm gelaufen war.
      // Das Quick-Sim-Merkmal faellt erst nach gelungener Buchung, damit „Nochmal“ denselben schnellen Weg nimmt.
      const perQuickSim = quickSimDisziplinenRef.current.has(finishedDisciplineId);
      void onCommitDiscipline(side, preview, perQuickSim ? { quickSim: true } : undefined)
        .then((ergebnis) => {
          /**
           * „NICHT GEWORFEN" HEISST NICHT „GEBUCHT".
           *
           * Zwei Wege fuehren hier vorbei, und beide muessen zu. `commitArenaDiscipline` WIRFT
           * inzwischen bei einer blockierten Wertung und traegt den Grund im Fehler mit (siehe
           * `DisciplineCommitBlockedError`) — aber es gibt Faelle ohne Wurf: im Lesemodus und
           * ohne Lauf-Handler gibt es schlicht `null` zurueck. Landete das im `then`, wurde es
           * als „booked" vermerkt: der Endscreen sagte „im Saisonstand", im Save stand nichts.
           *
           * Gewertet wird deshalb das ERGEBNIS, nicht das Ausbleiben eines Fehlers.
           */
          const gebucht =
            ergebnis != null &&
            (ergebnis as { summary?: { standingsApplyAllowed?: boolean } }).summary?.standingsApplyAllowed === true;
          if (gebucht) quickSimDisziplinenRef.current.delete(finishedDisciplineId);
          setCommitStateByDiscipline((prev) => ({
            ...prev,
            [finishedDisciplineId]: gebucht ? "booked" : "failed",
          }));
          setCommitFailureReason((prev) => ({ ...prev, [finishedDisciplineId]: null }));
        })
        .catch((error: unknown) => {
          // Der Grund wurde hier bislang verschluckt: „Die Wertung ist fehlgeschlagen" stand
          // ohne jede Angabe da, und niemand — auch nicht der Entwickler — konnte sehen, WARUM.
          const reason = error instanceof Error && error.message ? error.message : null;
          // Ein Fehler BEIM LESEN der Antwort sagt nichts darueber, ob der Server gebucht hat —
          // genau daran ist `lwlrwd` entstanden. Nur ein fachlicher Fehler heisst "nicht gebucht".
          const zustand = istZustandUnbekannt(error) ? "unknown" : "failed";
          setCommitStateByDiscipline((prev) => ({ ...prev, [finishedDisciplineId]: zustand }));
          setCommitFailureReason((prev) => ({ ...prev, [finishedDisciplineId]: reason }));
          console.error("[Arena] Buchung der Disziplin fehlgeschlagen", finishedDisciplineId, error);
        })
        .finally(() => {
          commitInFlightRef.current.delete(finishedDisciplineId);
        });
    },
    [commitStateByDiscipline, matchdaySides, onCommitDiscipline, preview, scoringProgress, roomContext, roomArenaSync.isRoomHost],
  );

  /**
   * BATTLE MODE: DIE ARENA IST DIE BATTLE ARENA (02.11., Chris: "du sollst die battle Arena anbinden
   * und die normale Arena in dem Modus deaktivieren").
   *
   * Weiche am Spielmodus (`isBattleModeSave`), nicht am Code: in einem Battle-Save zeigt die Arena
   * des Spieltags NIE mehr die alte Disziplin-Buehne (Demo-Pixel-Szene + Reveal-Buehne). Manager-
   * Saves, der Admin-Testmodus (`devMode`) und der Zufallsmodus bleiben bei der bisherigen Buehne.
   *
   *  - Steht fuer die offene Disziplin ein MOTOR-SPIEL im Snapshot (`bestimmeArenaSpieltagAnsicht`:
   *    Arena-Duell aus dem Hintergrund-Vorlauf oder Motor-Pod), zeigt die Arena genau dieses Spiel
   *    mit den PixelLab-Figuren; sein Ende (zugeschaut oder per Quick-Sim) bucht die Disziplin ueber
   *    denselben Weg wie frueher der Zieleinlauf der Buehne (`commitFinishedDiscipline` mit dem
   *    Snapshot, der hier angezeigt wird).
   *  - Steht KEIN Motor-Spiel im Snapshot -- die Disziplin ist in Battle Mode noch nicht arena-
   *    gewertet (PPS-Duell-Bruecke: TDM, Hockey, Football, Battlefield ohne Pod; PPS-Pods), oder der
   *    Vorlauf rechnet noch --, zeigt die Arena KEIN erfundenes Spiel, sondern sagt das und zeigt die
   *    gebuchte Wertung; gewertet wird per Knopf ueber denselben Buchungsweg. Offener Punkt, s.
   *    docs/design/battle-arena-spieltag-anbindung-02-11.md.
   *
   * An der Wertung aendert nichts davon etwas: gebucht wird in jedem Fall der Snapshot.
   */
  // KEINE DEMOS MEHR (11.11.): das gebuchte Motor-Spiel wird in einem Battle-Save AUCH im
  // Admin-Testmodus gesucht und gezeigt -- s. `waehleArenaFlaeche()` (arena-spieltag-ansicht.ts).
  const battleSaveEcht = mode === "real" && isBattleModeSave(gameState);
  const battleArenaSpieltag = useMemo(
    () =>
      battleSaveEcht
        ? bestimmeArenaSpieltagAnsicht({ gameState, matchdayId, disciplineId, ownTeamId, preview })
        : null,
    [battleSaveEcht, gameState, matchdayId, disciplineId, ownTeamId, preview],
  );
  // Kein Motor-Spiel zu erwarten (nur Wertung bzw. alte Bühne): nicht auf ein Arena-Bild warten.
  useEffect(() => {
    if (previewState === "unavailable" || (previewState === "ready" && arenaVorlaufStatus !== "in_progress" && !battleArenaSpieltag)) arenaBildSteht();
  }, [previewState, arenaVorlaufStatus, battleArenaSpieltag]);
  // ARENA-HUD „SPIELERLEBNIS“ (28.11.): Spieltag, Tabelle und gebuchte PP fuer das HUD ueber dem Motor.
  const battleArenaHudKontext = useMemo(() => {
    if (!battleArenaSpieltag) return null;
    const nr = matchdaySides.d1?.disciplineId === disciplineId ? 1 : matchdaySides.d2?.disciplineId === disciplineId ? 2 : 1;
    const danachId = nr === 1 ? matchdaySides.d2?.disciplineId ?? null : null;
    const davorId = nr === 2 ? matchdaySides.d1?.disciplineId ?? null : null;
    const gewertet =
      scoringProgress?.d1.disciplineId === disciplineId
        ? scoringProgress.d1.scored
        : scoringProgress?.d2.disciplineId === disciplineId
          ? scoringProgress.d2.scored
          : false;
    const spieltagKomplett = !!danachId && ((scoringProgress?.d2.disciplineId === danachId && scoringProgress.d2.scored) ?? false);
    return baueArenaHudKontext({
      gameState,
      preview,
      matchdayId,
      disciplineId: battleArenaSpieltag.disciplineId,
      heimTeamId: battleArenaSpieltag.heimTeamId,
      gastTeamId: battleArenaSpieltag.gastTeamId,
      disziplinNr: nr,
      disziplinAnzahl: matchdayDisciplineOptions.length || 1,
      danachName: danachId && !spieltagKomplett ? matchdayDisciplineOptions.find((o) => o.id === danachId)?.name ?? null : null,
      spieltagKomplett,
      davorId,
      davorName: davorId ? matchdayDisciplineOptions.find((o) => o.id === davorId)?.name ?? null : null,
      bereitsGewertet: !!gewertet,
      ownTeamId,
    });
  }, [battleArenaSpieltag, matchdaySides, disciplineId, scoringProgress, gameState, preview, matchdayId, matchdayDisciplineOptions, ownTeamId]);
  /**
   * REPLAY EINER GEBUCHTEN SEITE (06.12., docs/design/replay-gebucht-06-12.md): ist die gezeigte Seite schon gebucht, holt die
   * Arena die beim Buchen abgelegten Team-Eingaben ihres Spiels (Arena-Basis-Route, nur lesend). Der Host speist den Motor dann
   * damit statt mit dem heutigen Spielstand; fehlt die Ablage, sagt die Endtafel das ehrlich. Vor der Buchung `null`: der
   * Live-Lauf IST die Buchung.
   */
  const battleArenaGewertet = battleArenaHudKontext?.bereitsGewertet ?? false;
  const replaySchluessel =
    battleArenaSpieltag && battleArenaGewertet && saveId && seasonId && matchdayId && ownTeamId
      ? `${saveId}|${seasonId}|${matchdayId}|${battleArenaSpieltag.disciplineId}|${ownTeamId}`
      : null;
  const [replayAblage, setReplayAblage] = useState<{ schluessel: string; zustand: ArenaReplayZustand } | null>(null);
  useEffect(() => {
    if (!replaySchluessel || !battleArenaSpieltag || !saveId || !seasonId || !matchdayId || !ownTeamId) return;
    const controller = new AbortController();
    // Bewusst bei jedem Schluesselwechsel neu (kein Sitzungs-Cache): die Ablage entsteht erst mit der Buchung.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReplayAblage({ schluessel: replaySchluessel, zustand: { status: "laedt", disziplin: null } });
    const query = new URLSearchParams({
      saveId,
      seasonId,
      matchdayId,
      teamId: ownTeamId,
      source: "sqlite",
      replayDisciplineId: battleArenaSpieltag.disciplineId,
    });
    fetch(`/api/matchday/arena-base?${query.toString()}`, { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { arenaReplay?: ArenaReplayAntwort } | null) => {
        if (controller.signal.aborted) return;
        const antwort = json?.arenaReplay;
        setReplayAblage({
          schluessel: replaySchluessel,
          zustand: antwort?.status === "da" && antwort.disziplin ? antwort : { status: "fehlt", disziplin: null },
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setReplayAblage({ schluessel: replaySchluessel, zustand: { status: "fehlt", disziplin: null } });
      });
    return () => controller.abort();
    // battleArenaSpieltag steckt im Schluessel (Disziplin); seine Objektidentitaet allein soll nicht neu laden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replaySchluessel]);
  const battleArenaGebucht: ArenaReplayZustand | null = !replaySchluessel
    ? null
    : replayAblage?.schluessel === replaySchluessel
      ? replayAblage.zustand
      : { status: "laedt", disziplin: null };
  // Einmal gewählt bleibt es derselbe Host (ein Tausch bei laufendem Spiel würde den Motor neu aufbauen).
  const hostWahlRef = useRef<BattleArenaHostBauteil | typeof FoundationBattleArenaHostNachgeladen | null>(null);
  if (battleArenaSpieltag && !hostWahlRef.current) hostWahlRef.current = geladenerHost ?? FoundationBattleArenaHostNachgeladen;
  const BattleArenaHost = hostWahlRef.current ?? FoundationBattleArenaHostNachgeladen;
  const ladeVorraumNeu = useCallback(() => {
    ladeWiederholungen.current.anzahl = 0;
    setPreviewReloadNonce((nonce) => nonce + 1);
  }, []);
  const arenaFlaeche = waehleArenaFlaeche({
    istBattleSave: isBattleModeSave(gameState),
    echteWerte: mode === "real",
    adminTestmodus: devMode,
    hatMotorSpiel: battleArenaSpieltag != null,
  });
  // true = die alte Buehne (samt Pixel-Arena-Kasten) wird NICHT gezeigt.
  const battleModusArena = arenaFlaeche !== "buehne";
  const arenaGuestLocked = arenaSteuerungGesperrt({
    imRaum: Boolean(roomContext),
    istHost: roomArenaSync.isRoomHost,
    battleArena: battleModusArena,
    bereitTorAktiv: roomArenaSync.arenaCoopReadyGateActive,
  });

  // Bug bug-2026-08-04T15-59-37-826Z-2tlf67: "Bilder in Hovers/Team-Karte sollen
  // schon geladen sein, waehrend die Diszi laeuft, damit der Drawer beim Oeffnen
  // nicht nachlaedt". nativeTeams traegt exakt die Portraits/Logos der Teams, die
  // in DIESER Disziplin antreten (≤32 Teams × Disziplin-Slotzahl) — dieselben URLs,
  // die Drawer/Hover ohnehin ueber getPlayerPortraitBrowserUrl/getTeamLogoBrowserUrl
  // anfordern wuerden. Kein zusaetzliches Datenvolumen, nur ein frueherer Zeitpunkt
  // (Idle-Slot statt Klick-Zeitpunkt) — siehe prefetchDisciplineStageMedia.
  useEffect(() => {
    // ARENA-START (19.12., Chris: „vor der Disziplin hängt es“): in der Battle Arena rendert die alte Bühne gar nicht
    // (`DisciplineStageNativeArena` nur ohne `battleModusArena`); die Aufstellung zeigt nur die zwei Teams des Spiels. Der
    // Vorab-Download aller Teams (bei 40 Teams ~190 Porträts + 40 Logos, ~7 MB) lief trotzdem gleichzeitig mit den
    // Arena-Dateien und verlängerte das Laden (Messung mit 3 MB/s: Aufstellung 10,3 s statt ~5 s). Dort entfällt er.
    if (battleModusArena || !saveId || !seasonId || !matchdayId || nativeTeams.length === 0) {
      return;
    }
    const urls: (string | null | undefined)[] = [];
    for (const team of nativeTeams) {
      urls.push(team.logoUrl);
      for (const player of team.players) {
        urls.push(player?.portraitUrl);
      }
    }
    prefetchDisciplineStageMedia({
      sessionKey: `${saveId}:${matchdayId}:${disciplineId}`,
      urls,
    });
  }, [saveId, seasonId, matchdayId, disciplineId, nativeTeams, battleModusArena]);
  const battleWertungsZeilen = useMemo(
    () => (battleModusArena && !battleArenaSpieltag ? findeEigeneWertungsZeilen({ preview, disciplineId, ownTeamId }) : null),
    [battleModusArena, battleArenaSpieltag, preview, disciplineId, ownTeamId],
  );
  const ohneMotorGrundRoh = battleModusArena && !battleArenaSpieltag
    ? grundOhneMotorSpiel({ zeilen: battleWertungsZeilen, vorlaufLaeuft: arenaVorlaufStatus === "in_progress" })
    : null;
  const istSpieltagsDisziplin =
    matchdaySides.d1?.disciplineId === disciplineId || matchdaySides.d2?.disciplineId === disciplineId;
  // DAS ARENA-SPIEL FEHLT (02.01.): erst still nachladen, statt gleich „Disziplin werten“ anzubieten (s. arena-lade-zustand.ts).
  const arenaSpielFehlt =
    ohneMotorGrundRoh === "bruecke" && wirdAusMotorGebucht(disciplineId) && istSpieltagsDisziplin && !activeSideScoredInSave && !disciplineEnded;
  const bildSchluessel = `${saveId ?? ""}|${matchdayId ?? ""}|${disciplineId}`;
  const [bildVersuche, setBildVersuche] = useState({ fuer: bildSchluessel, anzahl: 0 });
  const bildVersucheHier = bildVersuche.fuer === bildSchluessel ? bildVersuche.anzahl : 0;
  const arenaSpielWirdGeholt = arenaBildWirdNachgeladen({ spielFehlt: arenaSpielFehlt, laedtGerade: previewState === "loading", wiederholungen: bildVersucheHier });
  const bildPauseMs = arenaSpielFehlt && previewState === "ready" ? naechsteArenaBildWiederholungMs(bildVersucheHier) : null;
  useEffect(() => {
    if (bildPauseMs == null) return undefined;
    const timer = window.setTimeout(() => {
      setBildVersuche({ fuer: bildSchluessel, anzahl: bildVersucheHier + 1 });
      setPreviewReloadNonce((nonce) => nonce + 1);
    }, bildPauseMs);
    return () => window.clearTimeout(timer);
  }, [bildPauseMs, bildSchluessel, bildVersucheHier]);
  const holeArenaSpielNeu = useCallback(() => {
    arenaErneutRef.current = true;
    setPreviewReloadNonce((nonce) => nonce + 1);
  }, []);
  const battleOhneMotorGrund = arenaSpielWirdGeholt ? "vorlauf" : ohneMotorGrundRoh;
  // Wertung (noch) nicht da: dann steht nur die Meldung mit „Erneut laden“, keine Vorschau-Marke und kein zweiter Knopf.
  const nurLadeHinweis = battleOhneMotorGrund === "offen";
  // Solange die Wertung der Disziplin geladen wird, sagt es auch der goldene Knopf im Kopf („Arena starten“ führte hierher zurück).
  const wertungLaedt = (nurLadeHinweis && (previewState === "idle" || previewState === "loading")) || (kiStelltNochAuf && battleModusArena);
  useEffect(() => {
    if (!wertungLaedt) return undefined;
    setArenaTakt({ phase: "laden", label: "Arena lädt", title: "Die Arena wird geladen", statusClass: "is-ready", busy: true, onClick: () => {} });
    return () => loescheArenaTakt("laden");
  }, [wertungLaedt]);
  // Fehlt einem eigenen Team die Taktik, führte „Arena starten“ hierher zurück und tat nichts (31.12.): der Knopf führt jetzt hin.
  const offenesEigenesTeam =
    offeneMenschen.eigeneTeams.find((team) => team.teamId === ownTeamId) ?? offeneMenschen.eigeneTeams[0] ?? null;
  const offenesTeamId = showPreMatchday && !wertungLaedt ? (offenesEigenesTeam?.teamId ?? null) : null;
  const offenesTeamName = offenesEigenesTeam?.teamName ?? "";
  // Die Rückrufe des Routers sind bei jedem Rendern neu: über eine Ref, sonst meldet der Effekt sich endlos neu an.
  const taktikOeffnenRef = useRef<() => void>(() => {});
  useEffect(() => {
    taktikOeffnenRef.current = () => {
      if (offenesTeamId === ownTeamId) onOpenLineup?.();
      else if (offenesTeamId) onOpenLineupForTeam?.(offenesTeamId);
    };
  });
  useEffect(() => {
    if (!offenesTeamId) return undefined;
    setArenaTakt({
      phase: "vorspiel",
      label: `Taktik für ${offenesTeamName}`,
      title: `${offenesTeamName}: Die Taktik fehlt noch`,
      statusClass: "is-warning",
      onClick: () => taktikOeffnenRef.current(),
    });
    return () => loescheArenaTakt("vorspiel");
  }, [offenesTeamId, offenesTeamName]);
  // Die Disziplin hat ein Arena-Spiel, es liegt aber keines vor: technisch gescheitert, nicht "gibt es noch nicht".
  const arenaBildFehlt = battleOhneMotorGrund === "bruecke" && wirdAusMotorGebucht(disciplineId);
  // DER VORRAUM STEHT SOFORT (25.12., Chris: „nach 30-60 sekunden kommt nun der screen mit den teams -> der sollte eigentlich vorher da
  // sein“): schon während die Wertung geladen wird, nicht erst mit ihrer Antwort. Vorher stand dort eine Zeile Text auf leerer Fläche.
  const vorraumLaedt =
    (kiStelltNochAuf && battleModusArena) ||
    battleOhneMotorGrund === "vorlauf" ||
    (battleOhneMotorGrund === "offen" && previewState !== "ready" && wirdAusMotorGebucht(disciplineId));
  const vorraumFehler =
    battleOhneMotorGrund === "offen" && previewState === "unavailable" && !wiederholungGeplant
      ? "Die Arena konnte nicht geladen werden. Dein Spielstand ist unverändert."
      : null;
  const vorraumIstPod = battleWertungsZeilen ? battleWertungsZeilen.art !== "duell" : isViererPodDiscipline(disciplineId);
  // Duell-Gegner aus dem Spielplan (nur Duelle; bei Vierergruppen steht die gebuchte Gruppe erst mit dem Vorlauf fest).
  const vorlaufDuellGegnerId = useMemo(() => {
    if (!vorraumLaedt || !istSpieltagsDisziplin || !ownTeamId || !matchdayId) return null;
    if (vorraumIstPod) return null;
    const fixture = baueFixtureIndex(findeSpieltagsFixtures(gameState, matchdayId)).get(ownTeamId) ?? null;
    if (!fixture) return null;
    return fixture.homeTeamId === ownTeamId ? fixture.awayTeamId : fixture.homeTeamId;
  }, [vorraumLaedt, istSpieltagsDisziplin, ownTeamId, matchdayId, vorraumIstPod, gameState]);
  // Vierergruppe: Ladebild mit dem eigenen Team in derselben Vollfläche.
  const vorraumPodTeams = useMemo(
    () => (vorraumLaedt && vorraumIstPod && istSpieltagsDisziplin && ownTeamId && gameState ? baueVorraumTeams({ gameState, teamIds: [ownTeamId], ownTeamId, disciplineId }) : null),
    [vorraumLaedt, vorraumIstPod, istSpieltagsDisziplin, ownTeamId, gameState, disciplineId],
  );
  const vorraumText = kiStelltNochAuf ? "Die Gegner stellen auf" : battleOhneMotorGrund === "vorlauf" ? arenaVorlaufKurzText : "Wertung der Liga";
  // Ein Balken für den ganzen Weg: Wertung holen, Duelle rechnen, Arena aufbauen (Rest im Host).
  // Er läuft nur vorwärts: zwischen zwei Abfragen fehlt der Fortschritt kurz.
  const vorraumAnteilRoh = battleOhneMotorGrund === "vorlauf" ? 0.12 + 0.68 * (arenaVorlaufAnteil ?? 0) : 0.06;
  const vorraumAnteilFuer = `${matchdayId ?? ""}|${disciplineId}|${previewReloadNonce}`;
  const [vorraumBalken, setVorraumBalken] = useState({ fuer: vorraumAnteilFuer, anteil: vorraumAnteilRoh });
  if (vorraumBalken.fuer !== vorraumAnteilFuer || vorraumAnteilRoh > vorraumBalken.anteil) {
    setVorraumBalken({ fuer: vorraumAnteilFuer, anteil: vorraumAnteilRoh });
  }
  const vorraumAnteil = vorraumBalken.anteil;
  const brueckenZeilen = useMemo(
    () => preview?.disciplinePreviews.find((eintrag) => eintrag.disciplineId === disciplineId)?.teamResults ?? null,
    [preview, disciplineId],
  );
  const [battleArenaSieger, setBattleArenaSieger] = useState<{ disziplin: string; sieger: 0 | 1 | null } | null>(null);
  useEffect(() => {
    setBattleArenaSieger(null);
  }, [disciplineId]);
  const gebuchtesBattleErgebnis = useMemo(() => {
    // Der Server rechnet das angesehene Spiel gerade nach: bis dahin keine alten Zahlen als „Gewertet“ zeigen.
    if (gehalteneDisziplinen.includes(disciplineId)) return null;
    const zeilen = battleArenaSpieltag ?? battleWertungsZeilen;
    return zeilen
      ? beschreibeGebuchtesArenaErgebnis(
          zeilen,
          (teamId) => gameState?.teams?.find((team) => team.teamId === teamId)?.name ?? teamId,
        )
      : null;
  }, [battleArenaSpieltag, battleWertungsZeilen, gameState?.teams, gehalteneDisziplinen, disciplineId]);
  const brueckeEnde = disciplineEnded || battleArenaSieger?.disziplin === disciplineId;
  const battleArenaPasst =
    battleArenaSpieltag && gebuchtesBattleErgebnis && battleArenaSieger?.disziplin === disciplineId
      ? zeigtArenaDenGebuchtenSieger(battleArenaSpieltag, gebuchtesBattleErgebnis, battleArenaSieger.sieger)
      : null;
  // REGIELEISTE (18.11., Mockup arena-spieltag-modern-18-11): Ort, drei Schritte (gebucht, nicht "Arena lief
  // durch"), Mitspieler im Raum und "Du steuerst". Nur Anzeige-Daten aus dem Save.
  const arenaRegie = useMemo<ArenaRegie | null>(() => {
    if (!gameState?.teams) return null;
    const teamName = (teamId: string | null | undefined) =>
      gameState.teams.find((team) => team.teamId === teamId)?.name ?? null;
    const seite = (side: { disciplineId: string | null } | null, fortschritt: { scored: boolean; required: boolean } | undefined) =>
      side?.disciplineId
        ? {
            disciplineId: side.disciplineId,
            name: matchdayDisciplineOptions.find((option) => option.id === side.disciplineId)?.name ?? null,
            gewertet: fortschritt?.scored ?? false,
            geplant: fortschritt?.required ?? true,
          }
        : null;
    const schritte = baueRegieSchritte({
      d1: seite(matchdaySides.d1, scoringProgress?.d1),
      d2: seite(matchdaySides.d2, scoringProgress?.d2),
      aktiveSeite: activeDisciplineSide,
    });
    const menschlich = isBattleModeSave(gameState) ? getManualControlTeamIds(gameState) : new Set<string>();
    const mitspieler = ordneRegieMitspieler(
      [...menschlich].map((teamId) => ({
        teamId,
        teamName: teamName(teamId) ?? teamId,
        spielerName: resolveOwnerDisplayLabel(getTeamOwner(getTeamControlSettings(gameState, teamId))) || null,
        istEigen: teamId === ownTeamId,
      })),
    );
    const nummer = (gameState.season as { currentMatchday?: number | null } | undefined)?.currentMatchday;
    return {
      spieltagText: nummer ? `Spieltag ${nummer}` : "Spieltag",
      ligaText: null,
      schritte,
      mitspieler,
      eigenesTeamName: teamName(ownTeamId),
    };
  }, [gameState, matchdaySides, matchdayDisciplineOptions, scoringProgress, activeDisciplineSide, ownTeamId]);
  // WECHSEL D1 -> D2: das Spiel des gesteuerten Teams in Disziplin 2 (nie ein fremdes) und die uebrigen
  // Spiele der Disziplin nur zur Orientierung.
  const wechselZiel = useMemo(() => {
    const zweite = matchdaySides.d2?.disciplineId ?? null;
    if (!zweite || !preview) return null;
    const liste = baueWechselSpielliste({ preview, disciplineId: zweite, ownTeamId });
    const eigenes = waehleWechselStandard(liste);
    return {
      art: eigenes?.art ?? null,
      eigenesSpiel: eigenes
        ? baueVorraumTeams({ gameState, teamIds: eigenes.teamIds, ownTeamId, disciplineId: zweite })
        : [],
      andereSpiele: liste
        .filter((spiel) => !spiel.eigenes)
        .map((spiel) => ({
          id: spiel.id,
          teamNamen: spiel.teamIds.map((id) => gameState.teams.find((team) => team.teamId === id)?.name ?? id),
        })),
    };
  }, [matchdaySides.d2?.disciplineId, preview, ownTeamId, gameState]);
  // WEITER ZU DISZIPLIN 2 IN DER ARENA (07.12., Chris: „basketball plötzlich mit altem HUD?“): derselbe Weg wie der
  // Wechsel-Screen unten (`guideToSecondDiscipline`), aber als Knopf in der Kopfleiste der Vollflaeche -- man muss die Arena
  // fuer Disziplin 2 nicht mehr verlassen. Der Host zeigt ihn erst nach dem Ende des gezeigten Spiels.
  const zweiteDisziplinId = matchdaySides.d2?.disciplineId ?? null;
  const andereSeiteGewertetOben =
    activeDisciplineSide === "d1" ? (scoringProgress?.d2.scored ?? false) : (scoringProgress?.d1.scored ?? false);
  const andereSeiteGeplantOben =
    activeDisciplineSide === "d1" ? (scoringProgress?.d2.required ?? false) : (scoringProgress?.d1.required ?? false);
  const weiterMitspieler = roomContext ? roomArenaSync.weiterMitspieler : null;
  const weiterAlleBereit = roomArenaSync.alleWeiterBereit;
  const emitWeiterBereit = roomArenaSync.emitArenaWeiterBereitToggle;
  const istRaumHost = roomArenaSync.isRoomHost;
  const selbstWeiterBereit = roomArenaSync.isSelfWeiterBereit;
  // Die gezeigte Spieltags-Disziplin steht noch nicht im Spielstand, die Buchung ist aber nicht gescheitert: sie kommt noch. Gilt
  // auch schon vor dem ersten „pending“ (Spielende, Buchung startet einen Takt spaeter) und bis zum Nachladen nach „booked“.
  const gezeigteSeiteWirdGebucht =
    Boolean(onCommitDiscipline) &&
    istSpieltagsDisziplin &&
    !activeSideScoredInSave &&
    commitStateByDiscipline[disciplineId] !== "failed" &&
    commitStateByDiscipline[disciplineId] !== "unknown";
  // VORRECHNEN (23.12.): laeuft die Spieltags-Disziplin ein paar Sekunden, rechnet der Server die Buchung schon einmal im Speicher. Am Ende ist
  // „Weiter“ dann fast sofort da. Geschrieben und gezeigt wird weiter erst beim Zieleinlauf. Die Wartezeit laesst die Buehne erst in Ruhe laden.
  const vorrechnenRef = useRef<(() => void) | null>(null);
  const vorrechenSeite =
    // Solange der Vorlauf rechnet, ist die Vorschau noch nicht die gebuchte Rechnung: ein Vorrechnen wäre verworfen und hielte die Arena auf.
    !onPrepareDiscipline || devMode || !preview || arenaVorlaufStatus === "in_progress" || !istSpieltagsDisziplin || activeSideScoredInSave || (roomContext && !istRaumHost)
      ? null
      : matchdaySides.d1?.disciplineId === disciplineId
        ? "d1"
        : matchdaySides.d2?.disciplineId === disciplineId && scoringProgress?.d1.scored
          ? "d2"
          : null;
  vorrechnenRef.current = vorrechenSeite ? () => onPrepareDiscipline?.(vorrechenSeite, preview) : null;
  useEffect(() => {
    if (!vorrechenSeite) return;
    const timer = window.setTimeout(() => vorrechnenRef.current?.(), VORRECHNEN_NACH_MS);
    return () => window.clearTimeout(timer);
  }, [vorrechenSeite, preview, disciplineId]);
  // Quick-Sim wartet nicht auf den Zeitgeber: der Server rechnet die Buchung, waehrend der Motor noch rechnet (24.12.).
  const beimQuickSimStart = useCallback(() => vorrechnenRef.current?.(), []);
  const weiterZuZweiter = useMemo(() => {
    if (devMode || !zweiteDisziplinId || zweiteDisziplinId === disciplineId) return null;
    // Erst wenn die gezeigte Seite im Spielstand gewertet ist (sonst meldet die Seite unten die fehlende Buchung). Waehrend der
    // Buchung wartet der Knopf, sonst fuehrte er mitten im Spieltag zur „Spieltagswertung“ (Testspiel 23.12.).
    if ((!activeSideScoredInSave && !gezeigteSeiteWirdGebucht) || !andereSeiteGeplantOben || andereSeiteGewertetOben) return null;
    const name = matchdayDisciplineOptions.find((option) => option.id === zweiteDisziplinId)?.name ?? "Disziplin 2";
    return {
      label: `Disziplin 2 · ${name}`,
      gesperrt: weiterKnopfGesperrt({ wirdGebucht: gezeigteSeiteWirdGebucht, steuerungGesperrt: arenaGuestLocked, mitspieler: weiterMitspieler != null }),
      wartet: gezeigteSeiteWirdGebucht,
      // Mehrspieler (mehrere Menschen anwesend): erst weiter, wenn alle bereit sind; Solo und ein
      // einzelner Mensch im Raum: wie bisher sofort. Gaeste warten, ihr Knopf ist "Bereit".
      mitspieler: weiterMitspieler,
      onBereit: weiterMitspieler ? emitWeiterBereit : null,
      onWeiter: () => {
        if (arenaGuestLocked || gezeigteSeiteWirdGebucht) return;
        setDisciplineId(zweiteDisziplinId);
      },
    };
  }, [devMode, zweiteDisziplinId, disciplineId, activeSideScoredInSave, gezeigteSeiteWirdGebucht, andereSeiteGeplantOben, andereSeiteGewertetOben, matchdayDisciplineOptions, arenaGuestLocked, weiterMitspieler, emitWeiterBereit]);
  // Sind alle Anwesenden bereit, schaltet der Host-Client genau einmal selbst weiter. Die Ref haelt
  // die Kennung des Spiels, fuer das schon weitergeschaltet wurde (kein Doppelausloesen bei
  // erneutem Rendern); sie wird frei, sobald das Weiter-Angebot oder die Bereitschaft wegfaellt.
  const weiterAutoAusgeloestRef = useRef<string | null>(null);
  useEffect(() => {
    if (!weiterZuZweiter || weiterZuZweiter.wartet || !weiterMitspieler || !istRaumHost || !weiterAlleBereit) {
      weiterAutoAusgeloestRef.current = null;
      return;
    }
    const kennung = `${zweiteDisziplinId ?? ""}|${disciplineId}`;
    if (weiterAutoAusgeloestRef.current === kennung) return;
    weiterAutoAusgeloestRef.current = kennung;
    weiterZuZweiter.onWeiter();
  }, [weiterZuZweiter, weiterMitspieler, istRaumHost, weiterAlleBereit, zweiteDisziplinId, disciplineId]);
  // Der Weiter-Knopf oben heisst nach Disziplin 1 „Disziplin 2 spielen“ und zeigt auf die Arena. Steht man schon dort,
  // passierte beim Klick nichts (Testspiel 23.12.): deshalb schaltet die Arena auf sein Ereignis selbst um.
  useEffect(() => {
    if (!weiterZuZweiter) return;
    const wechseln = () => {
      // Zu zweit heisst der Kopf-Knopf "Bereit", solange noch jemand fehlt: er uebergeht den Mitspieler nicht.
      if (weiterMitspieler && !weiterAlleBereit) {
        if (!weiterZuZweiter.wartet && !selbstWeiterBereit) emitWeiterBereit();
      } else weiterZuZweiter.onWeiter();
      scrollArenaIntoView();
    };
    window.addEventListener(ARENA_ZWEITE_DISZIPLIN_EREIGNIS, wechseln);
    return () => window.removeEventListener(ARENA_ZWEITE_DISZIPLIN_EREIGNIS, wechseln);
  }, [weiterZuZweiter, weiterMitspieler, weiterAlleBereit, selbstWeiterBereit, emitWeiterBereit]);
  // NOTAUSGANG: der Host ist bereit, ein anwesender Mitspieler reagiert nicht. Nach einer Wartezeit darf der Host ohne ihn weiter
  // (ein getrennter zaehlt ohnehin nicht mit, s. getRoomArenaWeiterAnsicht).
  const hostWartetAufMitspieler =
    istRaumHost && !!weiterZuZweiter && !weiterZuZweiter.wartet && weiterMitspieler != null && selbstWeiterBereit && !weiterAlleBereit;
  const [ohneWartenErlaubt, setOhneWartenErlaubt] = useState(false);
  useEffect(() => {
    setOhneWartenErlaubt(false);
    if (!hostWartetAufMitspieler) return undefined;
    const timer = window.setTimeout(() => setOhneWartenErlaubt(true), ARENA_OHNE_WARTEN_NACH_MS);
    return () => window.clearTimeout(timer);
  }, [hostWartetAufMitspieler, disciplineId]);
  // Der Host ist schon in der anderen Disziplin, der Gast hat sein Spiel erst jetzt zu Ende gesehen: dann fuehrt der Knopf direkt dorthin.
  const nachholen = useMemo(() => {
    if (!roomContext || istRaumHost || !raumDisziplinId || raumDisziplinId === disciplineId || schautDisziplinId === disciplineId) return null;
    const name = matchdayDisciplineOptions.find((option) => option.id === raumDisziplinId)?.name ?? "Disziplin";
    return { label: `Weiter zu ${name}`, gesperrt: false, wartet: false, mitspieler: null, onBereit: null, onWeiter: () => setDisciplineId(raumDisziplinId) };
  }, [roomContext, istRaumHost, raumDisziplinId, disciplineId, matchdayDisciplineOptions, schautDisziplinId]);

  // Neu geladen mitten im Spiel: zurueck auf genau dieses Spiel. Ein Eintrag von einem frueheren Spieltag verfaellt.
  useEffect(() => {
    if (!zuschauen) return;
    if (matchdayId && zuschauen.matchdayId !== matchdayId) setzeZuschauen(null);
    else if (zuschauen.disciplineId !== disciplineId) setDisciplineId(zuschauen.disciplineId);
  }, [zuschauen, matchdayId]);
  // Nur nach einem Neuladen steht das Ergebnis schon im Spielstand, waehrend das Spiel noch laeuft: dann ohne Tabelle und Wertung.
  const ergebnisVerdeckt = schautDisziplinId === disciplineId && activeSideScoredInSave;
  const arenaAnzeigeStand = useMemo(
    () => (ergebnisVerdeckt && matchdayId ? standVorSpieltag(gameState, matchdayId) : gameState),
    [ergebnisVerdeckt, gameState, matchdayId],
  );

  const nochmalBuchen = useMemo(
    () =>
      nochmalBuchenEingabe({
        // Steht die Wertung inzwischen doch im Spielstand, bucht nichts mehr: dann gilt wieder der normale Knopf.
        commitState: activeSideScoredInSave ? "booked" : commitStateByDiscipline[disciplineId],
        nurZuschauer: Boolean(roomContext) && !istRaumHost,
        onNochmal: () => commitFinishedDiscipline(disciplineId),
      }),
    [activeSideScoredInSave, commitStateByDiscipline, disciplineId, roomContext, istRaumHost, commitFinishedDiscipline],
  );
  const weiterNachAbschluss = useMemo(
    () =>
      zuschauen?.spieltagWeiter && endedDisciplineIds.has(disciplineId)
        ? { label: "Weiter zum nächsten Spieltag", gesperrt: false, wartet: false, mitspieler: null, onBereit: null, onWeiter: () => setzeZuschauen(null) }
        : null,
    [zuschauen, endedDisciplineIds, disciplineId],
  );
  const weiterKnopfEingabe = useMemo(
    () =>
      weiterNachAbschluss ??
      nochmalBuchen ??
      nachholen ??
      (weiterZuZweiter && hostWartetAufMitspieler && ohneWartenErlaubt ? { ...weiterZuZweiter, onOhneWarten: weiterZuZweiter.onWeiter } : weiterZuZweiter),
    [weiterNachAbschluss, nochmalBuchen, nachholen, weiterZuZweiter, hostWartetAufMitspieler, ohneWartenErlaubt],
  );
  const beimBattleArenaEnde = useCallback(
    (info: { disziplin: string; sieger: 0 | 1 | null; quickSim?: boolean }) => {
      if (info.disziplin !== disciplineId) return;
      // Hat der Host inzwischen abgeschlossen, bleibt das Spielende stehen, bis der Gast selbst weiter drueckt.
      if (!leseZuschauen()?.spieltagWeiter) setzeZuschauen(null);
      merkeAngeschaut(info.disziplin);
      setBattleArenaSieger(info);
      // Dasselbe wie `onEnded` der klassischen Buehne unten -- ein Ende, ein Buchungsweg.
      setArenaEnded(true);
      setReplayingDisciplineId(null);
      setEndedDisciplineIds((prev) => (prev.has(disciplineId) ? prev : new Set(prev).add(disciplineId)));
      commitFinishedDiscipline(disciplineId);
    },
    [disciplineId, commitFinishedDiscipline, merkeAngeschaut],
  );

  // S2: Doppel-Klick-Schutz für „Spieltag auswerten & weiter".
  // Der State allein reicht dafür nicht: zwei Klicks im selben React-Batch lesen beide das
  // `advancing` aus derselben Render-Closure (also `false`), und `disabled` wirkt erst nach dem
  // Re-Render — der Spieltag würde doppelt ausgewertet. Das Ref sperrt synchron beim ersten Klick;
  // der State steuert weiterhin nur die Optik (gleiches Muster wie `busyRef` in der NativeArena).
  const [advancing, setAdvancing] = useState(false);
  const advancingRef = useRef(false);

  // SPIELTAGSWERTUNG (22.12.): EINE Seite nach der zweiten Disziplin. Geschlossen/geoeffnet gilt je Spieltag.
  // DAS ERGEBNIS DER ZWEITEN DISZIPLIN BLEIBT STEHEN (Chris 25.12.: „der end screen von diszi 2 bleibt nicht und geht weg“):
  // wer in dieser Sitzung gespielt hat (auch per Quick-Sim), kommt erst ueber den Knopf im Spielende zur Wertung. Von selbst
  // geht sie nur auf, wenn der Spieltag beim Oeffnen der Arena schon fertig gebucht war („Spieltagsergebnis anschauen“).
  const [wertungWahl, setWertungWahl] = useState<{ matchdayId: string | null; offen: boolean } | null>(null);
  const wertungVerfuegbar = Boolean(mode === "real" && preview && matchdayPanel && panelD1Revealed && (panelD2Revealed || !matchdayPanel.d2));
  const spieltagFertigGebucht = scoringProgress?.completion === "complete";
  const [beimOeffnen, setBeimOeffnen] = useState(() => ({ matchdayId: matchdayId ?? null, fertig: spieltagFertigGebucht }));
  if (beimOeffnen.matchdayId !== (matchdayId ?? null)) setBeimOeffnen({ matchdayId: matchdayId ?? null, fertig: spieltagFertigGebucht });
  const nurAngeschaut = beimOeffnen.fertig && endedDisciplineIds.size === 0;
  const wertungOffen =
    wertungVerfuegbar &&
    !ergebnisVerdeckt &&
    (wertungWahl && wertungWahl.matchdayId === (matchdayId ?? null) ? wertungWahl.offen : battleModusArena && !devMode && nurAngeschaut);
  const [ergebnisWunsch, setErgebnisWunsch] = useState<{ disziplin: string; nummer: number } | null>(null);
  // Die Arena-Vollflaeche liegt UEBER der Spieltagswertung: beim blossen Anschauen wird sie deshalb gar nicht erst aufgebaut
  // (sonst stand der Vorraum von Disziplin 1 davor).
  const nurWertung = wertungOffen && nurAngeschaut;
  const spieltagWeiter = useCallback(async (optionen?: { ohneWarten?: boolean }) => {
    if (arenaGuestLocked || advancingRef.current || !onAdvanceMatchday) return;
    advancingRef.current = true;
    setAdvancing(true);
    try {
      await onAdvanceMatchday(optionen);
    } finally {
      advancingRef.current = false;
      setAdvancing(false);
    }
  }, [arenaGuestLocked, onAdvanceMatchday]);

  // SPIELTAG ABSCHLIESSEN ZU ZWEIT/DRITT (28.12.): erst wenn alle Anwesenden „Bereit“ sind, wie beim Wechsel zu Disziplin 2.
  // Der Host drueckt, ist damit selbst bereit und wartet; nach 30 s darf er ohne die anderen weiter.
  const abschlussZuMehreren = weiterMitspieler != null;
  const fehlende = (weiterMitspieler ?? []).filter((eintrag) => !eintrag.selbst && !eintrag.bereit).map((eintrag) => eintrag.name);
  const hostWartetBeimAbschluss = abschlussZuMehreren && istRaumHost && selbstWeiterBereit && fehlende.length > 0;
  const [abschlussOhneErlaubt, setAbschlussOhneErlaubt] = useState(false);
  useEffect(() => {
    setAbschlussOhneErlaubt(false);
    if (!hostWartetBeimAbschluss) return undefined;
    const timer = window.setTimeout(() => setAbschlussOhneErlaubt(true), ARENA_OHNE_WARTEN_NACH_MS);
    return () => window.clearTimeout(timer);
  }, [hostWartetBeimAbschluss, matchdayId]);
  const abschlussLabel = !abschlussZuMehreren
    ? null
    : istRaumHost
      ? hostWartetBeimAbschluss
        ? abschlussOhneErlaubt
          ? `Ohne ${fehlende.join(" und ")} weiter`
          : `Bereit ✓ · wartet auf ${fehlende.join(" und ")}`
        : null
      : selbstWeiterBereit
        ? "Bereit ✓ · der Host schaltet weiter"
        : "Bereit";
  const abschlussGesperrt = abschlussZuMehreren ? istRaumHost && hostWartetBeimAbschluss && !abschlussOhneErlaubt : arenaGuestLocked;
  // Hat der Host gedrueckt und sind danach alle bereit, schaltet es von selbst weiter (wie bei Disziplin 2).
  const abschlussGedruecktRef = useRef<string | null>(null);
  useEffect(() => {
    if (!istRaumHost || !abschlussZuMehreren || fehlende.length > 0 || abschlussGedruecktRef.current !== (matchdayId ?? "")) return;
    abschlussGedruecktRef.current = null;
    void spieltagWeiter();
  }, [istRaumHost, abschlussZuMehreren, fehlende.length, matchdayId, spieltagWeiter]);
  const abschlussKlick = () => {
    if (!abschlussZuMehreren) return void spieltagWeiter();
    if (!istRaumHost) return emitWeiterBereit();
    if (fehlende.length === 0) return void spieltagWeiter();
    if (abschlussOhneErlaubt) return void spieltagWeiter({ ohneWarten: true });
    abschlussGedruecktRef.current = matchdayId ?? "";
    if (!selbstWeiterBereit) emitWeiterBereit();
  };

  const ownTeam = model.teams.find((t) => t.isOwn);
  const ownRank = ownTeam ? model.teams.indexOf(ownTeam) + 1 : null;

  if (disciplines.length === 0) {
    return (
      <div style={{ maxWidth: 1080, margin: "0 auto", padding: 40, textAlign: "center", opacity: 0.75 }}>
        <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>Arena</div>
        <div style={{ fontSize: 14 }}>
          Daten werden geladen … Falls dieser Hinweis bleibt, ist noch keine Saison mit Disziplinen aktiv.
        </div>
      </div>
    );
  }

  /**
   * S3 · Vor dem Anpfiff: eigener Zustand statt leer durchlaufendem Live-Gerüst.
   *
   * Kein 32-Zeilen-Rundenstand, keine 32 Schloss-Zeilen, keine 32× „keine
   * Aufstellung" — und vor allem: keine Rangliste, wo es noch nichts zu reihen
   * gibt. Der Held ist die einzig handlungsrelevante Information (deine
   * Einsatzliste), daneben der Gegner-/Disziplin-Kontext und „Dein Umfeld" aus
   * dem kanonischen Saisonstand. `data-testid="arena-stage"` bleibt am Container:
   * die Browser-Smokes warten darauf, dass die Arena gerendert hat — das gilt
   * auch für ihren Pre-Matchday-Zustand.
   */
  if (showPreMatchday) {
    const sideRequirements = ownArenaReadiness?.sideRequirements ?? null;
    const totalRequired = sideRequirements?.totalRequired ?? 0;
    const filledTotal = Math.min(ownLineupSideCounts.total, totalRequired > 0 ? totalRequired : ownLineupSideCounts.total);
    const ownLineupComplete = Boolean(ownArenaReadiness?.isReady);
    const missingRosterSlots = totalRequired > 0 ? Math.max(totalRequired - ownRosterCount, 0) : 0;
    // Worauf gewartet wird: auf Mitspieler (mit Namen) oder auf ein weiteres eigenes Team. Keine Liga-Zählung.
    const mitspielerText = namenListe(offeneMenschen.mitspieler);
    const eigeneOffenText = namenListe(offeneMenschen.eigeneTeams.map((team) => team.teamName));
    const eigeneKlubs = zaehleEigeneKlubs(gameState, ownTeamId);
    const eigeneKlubsOffen = eigeneKlubs > 1 && offeneMenschen.eigeneTeams.length > 0;
    const d1Meta = matchdaySides.d1;
    const d2Meta = matchdaySides.d2;
    const disciplineSubtitle = [d1Meta?.displayName, d2Meta?.displayName].filter(Boolean).join(" & ");
    const slotCells = totalRequired > 0
      ? Array.from({ length: totalRequired }, (_, index) => {
          if (index < filledTotal) return "is-filled";
          if (index >= ownRosterCount) return "is-void";
          return "";
        })
      : [];
    const formCardsBlocked =
      ownArenaReadiness?.blocker === "missing_formcard_pool" ||
      (ownArenaReadiness?.formCardsRequired === true && ownArenaReadiness?.isReady === false && ownArenaReadiness?.lineupSubmitted === true);
    return (
      <div className="arena-prematch" data-testid="arena-stage" data-arena-prematch="true">
        <div className="arena-prematch-kopf">
          <span className="arena-prematch-eyebrow">Arena · {matchdayNumberLabel}</span>
          <h2 className="arena-prematch-title">Vor dem Anpfiff</h2>
          {disciplineSubtitle ? <p className="arena-prematch-sub">{disciplineSubtitle}</p> : null}
        </div>

        <div className="arena-prematch-hero">
          <div className="arena-prematch-hero-state">
            <span className={`arena-prematch-statuspill${ownLineupComplete && !eigeneKlubsOffen ? " is-ready" : ""}`}>
              <span className="arena-prematch-statusdot" aria-hidden="true" />
              {eigeneKlubsOffen
                ? `${eigeneKlubs - offeneMenschen.eigeneTeams.length} von ${eigeneKlubs} Klubs bereit`
                : ownLineupComplete
                  ? "Deine Taktik steht"
                  : "Noch nicht startklar"}
            </span>
            <h2 className="nl-tnum">
              {!wartetAufMenschen
                ? "Die Gegner stellen auf"
                : ownLineupComplete
                ? mitspielerText
                  ? `Warten auf ${mitspielerText}`
                  : `${eigeneOffenText}: Taktik fehlt noch`
                : totalRequired > 0
                  ? `Deine Taktik: ${filledTotal} von ${totalRequired} Plätzen besetzt`
                  : "Deine Taktik ist noch offen"}
            </h2>
            <p>
              {ownLineupComplete && mitspielerText
                ? `Es geht weiter, sobald ${mitspielerText} die Taktik abgegeben ${offeneMenschen.mitspieler.length === 1 ? "hat" : "haben"}.`
                : wartetAufMenschen
                  ? "Nach der Abgabe geht es direkt in die Arena."
                  : "Es geht weiter, sobald alle Aufstellungen stehen."}
              {missingRosterSlots > 0
                ? ` Dein Kader hat ${ownRosterCount} Spieler für ${totalRequired} Plätze — ${missingRosterSlots === 1 ? "ein Platz bleibt" : `${missingRosterSlots} Plätze bleiben`} leer und ${missingRosterSlots === 1 ? "bringt" : "bringen"} keine Punkte.`
                : ""}
              {formCardsBlocked ? " Deine Formkarten sind noch offen — sie werden im Taktik-Editor geklärt." : ""}
            </p>
            {slotCells.length > 0 ? (
              <div
                className="arena-prematch-slotbar"
                role="img"
                aria-label={`${filledTotal} von ${totalRequired} Plätzen besetzt`}
              >
                {slotCells.map((cellClass, index) => (
                  <span key={index} className={`arena-prematch-slot ${cellClass}`.trim()} />
                ))}
              </div>
            ) : null}
          </div>
          <div className="arena-prematch-hero-actions">
            {onOpenLineup ? (
              ownLineupComplete ? (
                <>
                  {onOpenLineupForTeam
                    ? offeneMenschen.eigeneTeams
                        .filter((team) => team.teamId !== ownTeamId)
                        .map((team) => (
                          <button key={team.teamId} type="button" className="arena-prematch-cta" onClick={() => onOpenLineupForTeam(team.teamId)} data-testid="arena-taktik-anderer-klub">
                            Taktik: {team.teamName} →
                          </button>
                        ))
                    : null}
                  <button type="button" className="arena-prematch-ghost" onClick={() => onOpenLineup()}>
                    Taktik prüfen
                  </button>
                </>
              ) : (
                <button type="button" className="arena-prematch-cta" onClick={() => onOpenLineup()} data-testid="arena-prematch-lineup-cta">
                  Taktik öffnen →
                  {totalRequired > 0 ? <small className="nl-tnum">{totalRequired - filledTotal} von {totalRequired} Plätzen offen</small> : null}
                </button>
              )
            ) : null}
          </div>
        </div>

        {/* Die Disziplin-Karten tragen jetzt die eigene Aufstellung. Chris' Ruege („Diszi 1 und 2
            sind ja nichts sagend") traf Kaesten, die nur den Namen der Disziplin wiederholten —
            wer dort antritt, ist die Information, die vor dem Anpfiff zaehlt. */}
        <div className="arena-prematch-disc-grid">
          {([
            {
              side: "d1" as const,
              meta: d1Meta,
              required: sideRequirements?.d1Required ?? null,
              filled: ownLineupSideCounts.d1,
              athleten: ownLineupBySide.d1,
            },
            {
              side: "d2" as const,
              meta: d2Meta,
              required: sideRequirements?.d2Required ?? null,
              filled: ownLineupSideCounts.d2,
              athleten: ownLineupBySide.d2,
            },
          ]).map(({ side, meta, required, filled, athleten }) =>
            meta ? (
              <section key={side} className={`arena-prematch-disc is-${side}`}>
                <div className="arena-prematch-disc-head">
                  <h3>
                    Disziplin {side === "d1" ? 1 : 2} · {meta.displayName}
                  </h3>
                  {required != null && required > 0 ? (
                    <span className={`arena-prematch-disc-badge nl-tnum${filled >= required ? " is-full" : ""}`}>
                      {Math.min(filled, required)}/{required} besetzt
                    </span>
                  ) : null}
                </div>
                {/* Battle Mode: keine Demo-Szene im Vorlauf-Kasten -- die echte Arena kommt nach dem Anpfiff. */}
                {battleModusArena ? null : (
                  <DisciplinePixelScene compact disciplineId={meta.disciplineId} ownPlayers={athleten} />
                )}
                {athleten.length > 0 ? (
                  <ul className="arena-prematch-athletes" aria-label={`Deine Aufstellung für ${meta.displayName}`}>
                    {athleten.map((athlet) => (
                      <li key={athlet.playerId} className="arena-prematch-athlete" title={athlet.name}>
                        <span className="arena-prematch-athlete-slot nl-tnum">{athlet.slotIndex + 1}</span>
                        <span className="arena-prematch-athlete-name">
                          <SpielerLink id={athlet.playerId} als="span">{athlet.name}</SpielerLink>
                        </span>
                        {athlet.isCaptain ? (
                          <span className="arena-prematch-athlete-captain" title="Kapitän" aria-label="Kapitän">
                            ★
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="arena-prematch-disc-empty">
                    Für diese Disziplin ist noch niemand aufgestellt.
                    {onOpenLineup ? (
                      <>
                        {" "}
                        <button type="button" className="arena-prematch-inlinelink" onClick={() => onOpenLineup()}>
                          Taktik öffnen
                        </button>
                      </>
                    ) : null}
                  </p>
                )}
                {preMatchMutatorsBySide[side].length > 0 ? (
                  <div className="arena-prematch-mutrow">
                    <span className="arena-prematch-mutlabel">Mutatoren</span>
                    {preMatchMutatorsBySide[side].map((mutator) => (
                      <span key={mutator} className="arena-prematch-mutchip">
                        {traitAnzeige(mutator)}
                      </span>
                    ))}
                    <span className="arena-prematch-mutnote">
                      {mutatorTexte(isBattleModeSave(gameState)).hinweis}
                    </span>
                  </div>
                ) : null}
                {side === "d2" ? (
                  <div className="arena-prematch-locknote">
                    <span aria-hidden="true">🔒</span>
                    <span>Ergebnis bleibt verdeckt, bis Disziplin 1 komplett gewertet ist — kein Spoiler.</span>
                  </div>
                ) : null}
              </section>
            ) : null,
          )}
        </div>

        {/* „Beobachtete Teams" statt „Dein Umfeld": menschlich gefuehrte plus gemerkte Teams.
            Die frueheren Verbuendet/Rivale-Etiketten kamen aus einer automatisch vergebenen
            Rivalitaet und halfen bei keiner Entscheidung — sie sagten nie, WARUM ein Team dort
            stand. Genau das steht jetzt in der letzten Spalte, und wer dort steht, bestimmt der
            Mensch ueber die Merkliste. */}
        {preMatchContext.rows.length > 0 ? (
          <section className="arena-prematch-ctx" data-testid="arena-prematch-ctx">
            <div className="arena-prematch-ctx-head">
              <h3>Beobachtete Teams</h3>
              <span className="arena-prematch-ctx-count nl-tnum">
                {preMatchContext.rows.length} von {(gameState.teams ?? []).length} Teams
              </span>
            </div>
            <p className="arena-prematch-ctx-note">
              {preMatchContext.anyPoints
                ? "Saisonstand vor diesem Spieltag — dieselbe Quelle wie die Saisontabelle."
                : "Noch kein Spieltag gewertet — die Reihenfolge sind die Startplätze aus dem Endstand der Vorsaison."}{" "}
              Gezeigt werden die menschlich geführten Teams und alles von deiner Merkliste.
            </p>
            <div style={{ overflowX: "auto" }}>
              <table className="nl-tnum">
                <thead>
                  <tr>
                    <th className="is-num">Saisonrang</th>
                    <th>Team</th>
                    <th className="is-num">Punkte</th>
                    <th aria-label="Grund der Beobachtung" />
                  </tr>
                </thead>
                <tbody>
                  {preMatchContext.rows.map((row) => (
                    <tr
                      key={row.teamId}
                      className={row.istEigen ? "is-own" : undefined}
                      onClick={onOpenTeam ? () => onOpenTeam(row.teamId) : undefined}
                      style={onOpenTeam ? { cursor: "pointer" } : undefined}
                      title={onOpenTeam ? `${row.name} öffnen` : undefined}
                    >
                      <td className="is-num">{row.rank != null ? row.rank : "—"}</td>
                      <td>
                        {row.name} · {row.code}
                      </td>
                      <td className="is-num">{fmt1(row.points ?? 0)}</td>
                      <td>
                        <span className="arena-prematch-tagrow">
                          {row.istEigen ? (
                            <span className="arena-prematch-own-tag">Dein Team</span>
                          ) : row.menschlich ? (
                            <span className="arena-prematch-mensch-tag">
                              {row.ownerLabel ? `Mensch · ${row.ownerLabel}` : "Mensch"}
                            </span>
                          ) : null}
                          {/* Am eigenen Team waere „Gemerkt" nur Rauschen — es steht ohnehin immer hier. */}
                          {row.gemerkt && !row.istEigen ? (
                            <span className="arena-prematch-merk-tag">Gemerkt</span>
                          ) : null}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preMatchContext.merklisteLeer ? (
              <p className="arena-prematch-ctx-hint">
                Deine Merkliste ist leer. Der Stern auf einer Team- oder Spielerseite legt einen
                Eintrag an — gemerkte Teams erscheinen dann vor jedem Spieltag hier.
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    );
  }

  return (
    <>
    {/* Stabiler Anker fuer die Browser-Smokes: belegt, dass die Buehne wirklich gerendert
        hat. Vorher zeigten die Smokes auf die "Spieltagsergebnis"-Sektion, die es nicht mehr
        gibt. Der Abschluss-Knopf taugt NICHT als Ersatz — er erscheint erst bei fertigem
        Spieltag, im Smoke also nie. */}
    <div data-testid="arena-stage" style={{ width: "100%", margin: "0 auto", padding: "20px 24px", color: "inherit" }}>
      {/*
        Warte-Banner des Start-Gates. In der Arena zu stehen ist erlaubt, losgehen erst,
        wenn alle Teams ihre Einsatzliste gespeichert haben. Das Banner nennt nur die offenen
        Menschen; die KI-Aufstellungen sind Ladezeit, keine Ansage.
      */}
      {arenaStartBlockedByLineups && wartetAufMenschen ? (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "baseline",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 14,
            padding: "10px 14px",
            borderRadius: 12,
            background: "color-mix(in srgb, var(--nl-warn) 12%, var(--nl-panel))",
            border: "1px solid color-mix(in srgb, var(--nl-warn) 45%, var(--nl-line))",
          }}
        >
          <strong style={{ fontSize: 13, fontWeight: 800, color: "var(--nl-warn)" }}>Noch nicht startklar</strong>
          <span style={{ fontSize: 12, color: "var(--nl-mut)" }}>
            {offeneMenschen.mitspieler.length > 0
              ? `Warten auf ${namenListe(offeneMenschen.mitspieler)}.`
              : `Taktik fehlt noch: ${namenListe(offeneMenschen.eigeneTeams.map((team) => team.teamName))}.`}
          </span>
        </div>
      ) : null}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--nl-mut)", fontWeight: 800 }}>
            {devMode ? "Arena · Test-Modus · echte Save-Werte" : "Arena"}
          </div>
          <h2 style={{ margin: "4px 0 0", fontSize: 30, fontWeight: 800 }}>{model.disciplineName}</h2>
          {/* Die 2 aktiven Mutatoren dieser Disziplin — sichtbar direkt an der
              Disziplin, in JEDER Disziplin (darf nicht fehlen). */}
          {shownMutators.length > 0 ? (
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              <span style={{ fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--nl-mut)", fontWeight: 800 }}>Mutatoren</span>
              {shownMutators.map((m, i) => (
                <span
                  key={i}
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: "var(--nl-accent)",
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: "color-mix(in srgb, var(--nl-accent) 12%, var(--nl-panel))",
                    border: "1px solid color-mix(in srgb, var(--nl-accent) 45%, var(--nl-line))",
                  }}
                >
                  {traitAnzeige(m)}
                </span>
              ))}
            </div>
          ) : null}
          {devMode ? (
            <div style={{ fontSize: 13, color: "var(--nl-mut)", marginTop: 4, maxWidth: 720 }}>
              Alle {model.teams.length} Teams mit ihren echten Top-{model.slotCount}-Spielern aus dem Save.
              Netto = Grundwert − Fatigue + Form. „🎲 Random" verteilt zusätzlich zufällig Fatigue/Pushes und
              die 2 Mutator-Traits, damit sichtbar wird, ob das additive Modell korrekt rechnet (Position = Punkte).
            </div>
          ) : null}
        </div>
        <label style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ color: "var(--nl-mut)", fontWeight: 700 }}>
            {devMode ? "Disziplin (Admin: frei)" : "Disziplin (Spieltag)"}
          </span>
          {/* Audit-Punkt 4: im Room darf nur steuern, wer den gemeinsamen Reveal steuert — sonst
              sieht der Gast eine Disziplin, die niemand spielt (Spoiler bei bereits gewerteten).
              Dev-Modus bleibt frei (Admin-Werkzeug, kein Spielzustand). */}
          <select
            value={disciplineId}
            onChange={(event) => {
              if (arenaGuestLocked && !devMode) return;
              setDisciplineId(event.target.value);
            }}
            disabled={arenaGuestLocked && !devMode}
            title={arenaGuestLocked && !devMode ? "Der Host steuert die gemeinsame Anzeige" : undefined}
            data-testid="arena-discipline-select"
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: "1px solid var(--nl-line)",
              background: "var(--nl-panel)",
              color: "inherit",
              fontSize: 14,
              fontWeight: 700,
              opacity: arenaGuestLocked && !devMode ? 0.55 : 1,
              cursor: arenaGuestLocked && !devMode ? "not-allowed" : "pointer",
            }}
          >
            {disciplineSelectOptions.map((discipline, index) => {
              // Buchungszustand aus dem Save direkt am Auswahl-Eintrag: nach einem
              // Reload mitten im Spieltag sieht man so sofort, dass Disziplin 1
              // bereits gewertet ist und nur Disziplin 2 noch aussteht.
              const scored =
                scoringProgress?.d1.disciplineId === discipline.id
                  ? scoringProgress.d1.scored
                  : scoringProgress?.d2.disciplineId === discipline.id
                    ? scoringProgress.d2.scored
                    : false;
              const scoredSuffix = scored ? " · ✓ gewertet" : "";
              return (
                <option key={discipline.id} value={discipline.id}>
                  {devMode || matchdayDisciplineOptions.length === 0
                    ? `${discipline.name}${scoredSuffix}`
                    : `${index + 1}. ${discipline.name}${scoredSuffix}`}
                </option>
              );
            })}
          </select>
          {arenaGuestLocked && !devMode ? (
            <span className="nl-arena-coop-note" data-testid="arena-discipline-locked-hint">
              Der Host steuert die Anzeige
            </span>
          ) : null}
        </label>
      </div>

      {nurWertung ? null : battleArenaSpieltag && !kiStelltNochAuf ? (
        <div data-testid="arena-battle-spieltag" data-art={battleArenaSpieltag.art} style={{ marginBottom: 14 }}>
          <BattleArenaHost
            gameState={gameState}
            anzeigeStand={arenaAnzeigeStand}
            activeManagerTeamId={ownTeamId}
            saveId={saveId}
            spieltag={{
              disciplineId: battleArenaSpieltag.disciplineId,
              heimTeamId: battleArenaSpieltag.heimTeamId,
              gastTeamId: battleArenaSpieltag.gastTeamId,
              podTeamId: battleArenaSpieltag.podTeamId,
              disziplinName: model.disciplineName,
              podTeamIds: battleArenaSpieltag.podTeamIds,
              regie: arenaRegie,
              disziplinNr: matchdaySides.d1?.disciplineId === disciplineId ? 1 : matchdaySides.d2?.disciplineId === disciplineId ? 2 : 1,
              disziplinAnzahl: matchdayDisciplineOptions.length || 1,
              ausblick:
                matchdaySides.d2?.disciplineId && matchdaySides.d2.disciplineId !== disciplineId && wechselZiel?.art
                  ? {
                      disziplinName:
                        matchdayDisciplineOptions.find((option) => option.id === matchdaySides.d2?.disciplineId)?.name ??
                        matchdaySides.d2.displayName,
                      art: wechselZiel.art,
                      teams: wechselZiel.eigenesSpiel,
                    }
                  : null,
              onEnde: beimBattleArenaEnde,
              hud: ergebnisVerdeckt ? null : battleArenaHudKontext,
              gebucht: battleArenaGebucht,
              weiter: weiterKnopfEingabe,
              onQuickSimStart: beimQuickSimStart,
              onSchaut: (id: string) => {
                merkeAngeschaut(id);
                // Nur ein Gast, der nicht allein ist: der Host bucht selbst erst am Ende seines Spiels.
                if (roomContext && !roomArenaSync.isRoomHost && roomArenaSync.isRoomArenaCoop) {
                  setzeZuschauen({ roomCode: roomContext.roomCode, matchdayId: matchdayId ?? "", disciplineId: id });
                }
              },
              direktZumErgebnis: ergebnisWunsch?.disziplin === disciplineId ? ergebnisWunsch.nummer : null,
              zurWertung: () => setWertungWahl({ matchdayId: matchdayId ?? null, offen: true }),
            }}
          />
          {gebuchtesBattleErgebnis && (disciplineEnded || battleArenaSieger) ? (
            <div
              role="status"
              data-testid="arena-battle-gebucht"
              data-passt={battleArenaPasst == null ? "" : String(battleArenaPasst)}
              data-ausgang={gebuchtesBattleErgebnis.ausgang ?? ""}
              style={{
                marginTop: 10,
                padding: "9px 12px",
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 700,
                border: `1px solid ${battleArenaPasst === false ? "var(--nl-risk)" : "var(--nl-line)"}`,
                background: "var(--nl-panel)",
              }}
            >
              Gewertet: {gebuchtesBattleErgebnis.text}
              {battleArenaPasst === false ? (
                <span style={{ display: "block", marginTop: 4, color: "var(--nl-risk)", fontWeight: 600 }}>
                  Die Wiedergabe endete mit einem anderen Sieger als die gebuchte Wertung — gezählt wird die
                  gebuchte. (Bekannte Lücke der Bahn-Wiedergabe, s. arena-spieltag-ansicht.ts.)
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : battleModusArena && ownTeamId && gameState && (vorlaufDuellGegnerId || vorraumPodTeams) ? (
        /* DUELL-AUFSTELLUNG STATT HINWEISKASTEN (18.12., Chris: „der Screen ist überflüssig“): während die Wertung geladen wird und der
           Vorlauf rechnet, steht schon die Aufstellung Slot gegen Slot; „Zur Arena“ ist ein Fortschrittsbalken, bis alles da ist. */
        <div data-testid="arena-vorlauf-vorstellung" data-grund={battleOhneMotorGrund ?? ""} style={{ marginBottom: 14 }}>
          <ArenaVollflaecheBuehne
            ohneMotor
            istSpieltag={istSpieltagsDisziplin}
            spielKennung={`${matchdayId ?? ""}|${disciplineId}`}
            titel={arenaRegie ? <ArenaRegieleiste regie={arenaRegie} aktuellerTitel={model.disciplineName} /> : <>Battle Arena · {model.disciplineName}</>}
            paarung={
              vorlaufDuellGegnerId
                ? `${ownTeam?.name ?? ownTeamId} gegen ${gameState.teams.find((team) => team.teamId === vorlaufDuellGegnerId)?.name ?? vorlaufDuellGegnerId}`
                : undefined
            }
          >
            {vorraumPodTeams ? (
              <ArenaLadebild
                disziplinName={model.disciplineName}
                disziplinNr={matchdaySides.d1?.disciplineId === disciplineId ? 1 : matchdaySides.d2?.disciplineId === disciplineId ? 2 : 1}
                disziplinAnzahl={matchdayDisciplineOptions.length || 1}
                art="pod"
                teams={vorraumPodTeams}
                schritte={[
                  { label: "Wertung der Liga", status: battleOhneMotorGrund === "vorlauf" ? "fertig" : "laeuft" },
                  {
                    label: arenaVorlaufKurzText ? `Spiele der Liga · ${arenaVorlaufKurzText}` : "Spiele der Liga",
                    status: battleOhneMotorGrund === "vorlauf" ? "laeuft" : "offen",
                  },
                  { label: "Arena wird aufgebaut", status: "offen" },
                ]}
                ausblick={null}
                stoerung={vorraumFehler ? { text: vorraumFehler, fehler: true, onErneut: ladeVorraumNeu } : null}
              />
            ) : (
            <ArenaVorlaufVorstellung
              gameState={gameState}
              saveId={saveId}
              ownTeamId={ownTeamId}
              disciplineId={disciplineId}
              disziplinName={model.disciplineName}
              disziplinNr={matchdaySides.d1?.disciplineId === disciplineId ? 1 : matchdaySides.d2?.disciplineId === disciplineId ? 2 : 1}
              disziplinAnzahl={matchdayDisciplineOptions.length || 1}
              ladeAnteil={vorraumAnteil}
              ladeText={vorraumText}
              fehler={vorraumFehler}
              onErneut={ladeVorraumNeu}
            />
            )}
          </ArenaVollflaecheBuehne>
        </div>
      ) : battleModusArena && battleOhneMotorGrund === "bruecke" && ownTeamId && brueckenZeilen ? (
        /* OHNE MOTOR-SPIEL IM NEUEN HUD-RAHMEN (16.12.): dieselbe Vollflaeche, Regieleiste und Anzeigetafel wie bei den Spielen mit
           Motor; die PPS-Duell-Bruecke zeichnet kein Spiel, zeigt aber die gebuchten Spieler. Reine Anzeige. */
        <div data-testid="arena-battle-ohne-motor" data-grund="bruecke" style={{ marginBottom: 14 }}>
          <ArenaVollflaecheBuehne
            ohneMotor
            istSpieltag={istSpieltagsDisziplin}
            spielKennung={`${matchdayId ?? ""}|${disciplineId}`}
            titel={arenaRegie ? <ArenaRegieleiste regie={arenaRegie} aktuellerTitel={model.disciplineName} /> : <>Battle Arena · {model.disciplineName}</>}
            seiteHervorheben={brueckeEnde && !weiterZuZweiter}
            seiteKnopf={!brueckeEnde || !weiterZuZweiter}
            zusatz={({ zurSeite }) =>
              brueckeEnde ? (
                <SpielendeWeiterKnopf
                  weiter={weiterKnopfEingabe}
                  onZurSeite={() => {
                    zurSeite();
                    setWertungWahl({ matchdayId: matchdayId ?? null, offen: true });
                  }}
                />
              ) : istSpieltagsDisziplin && !arenaGuestLocked ? (
                <>
                {arenaBildFehlt ? (
                  <button
                    type="button"
                    className="ist-akzent"
                    data-testid="arena-battle-spiel-neu-laden"
                    onClick={holeArenaSpielNeu}
                    title="Rechnet das Spiel dieser Disziplin noch einmal und zeigt es in der Arena."
                  >
                    Arena erneut laden
                  </button>
                ) : null}
                <button
                  type="button"
                  className={arenaBildFehlt ? undefined : "ist-akzent"}
                  data-testid="arena-battle-ohne-motor-werten"
                  onClick={() => beimBattleArenaEnde({ disziplin: disciplineId, sieger: null })}
                  title={arenaBildFehlt ? "Bucht das Ergebnis dieser Disziplin. Das Spiel im Bild ließ sich gerade nicht laden." : "Bucht das Ergebnis dieser Disziplin; ein Spiel im Bild gibt es hier noch nicht."}
                >
                  {arenaBildFehlt ? "Ohne Spiel werten" : "Disziplin werten"}
                </button>
                </>
              ) : null
            }
          >
            <ArenaBrueckeAnsicht
              disciplineId={disciplineId}
              disziplinName={model.disciplineName}
              bildNichtGeladen={arenaBildFehlt}
              zeilen={brueckenZeilen}
              eigenesTeamId={ownTeamId}
              teamName={(teamId) => gameState?.teams?.find((team) => team.teamId === teamId)?.name ?? teamId}
              ergebnisText={gebuchtesBattleErgebnis?.text ?? null}
              gewertet={brueckeEnde}
              nummerText={
                istSpieltagsDisziplin
                  ? `Disziplin ${matchdaySides.d1?.disciplineId === disciplineId ? 1 : 2} von ${matchdayDisciplineOptions.length || 1}`
                  : null
              }
            />
          </ArenaVollflaecheBuehne>
        </div>
      ) : battleModusArena ? (
        /* BATTLE MODE OHNE MOTOR-SPIEL: keine alte Buehne, kein erfundenes Spiel -- s. `battleModusArena`. */
        <div
          role="status"
          data-testid="arena-battle-ohne-motor"
          data-grund={battleOhneMotorGrund ?? ""}
          style={{
            marginBottom: 14,
            padding: "14px 16px",
            borderRadius: 14,
            border: "1px solid var(--nl-line)",
            background: "var(--nl-panel)",
            fontSize: 13.5,
            lineHeight: 1.5,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>Battle Arena · {model.disciplineName}</div>
          {battleOhneMotorGrund === "vorlauf" ? (
            <span data-testid="arena-vorlauf-fortschritt">
              <strong style={{ display: "block", marginBottom: 2 }}>⏳ {arenaVorlaufText}</strong>
              Die Arena-Duelle dieses Spieltags werden im Hintergrund berechnet. Sobald das gebuchte Spiel feststeht,
              erscheint es hier in der Battle Arena.
              <ArenaErneutLadenKnopf nachMs={60_000} onErneut={() => setPreviewReloadNonce((nonce) => nonce + 1)} />
            </span>
          ) : arenaBildFehlt ? (
            <span>Das Spiel im Bild zu {model.disciplineName} ließ sich gerade nicht laden. Gezählt wird das berechnete Ergebnis der Spieler. <ArenaErneutLadenKnopf nachMs={0} onErneut={holeArenaSpielNeu} /></span>
          ) : battleOhneMotorGrund === "bruecke" ? (
            <span>
              {model.disciplineName} wird im Battle Mode noch nicht über die Battle Arena gewertet, sondern über die
              PPS-Duell-Brücke (die Disziplin hat die Arena-Abnahme noch nicht bestanden). Ein Arena-Spiel, das zählt, gibt
              es deshalb nicht — die Arena zeigt hier keins, statt ein beliebiges vorzuspielen.
            </span>
          ) : (
            <ArenaLadeHinweis
              zustand={arenaLadeZustand(previewState)}
              onErneut={() => setPreviewReloadNonce((nonce) => nonce + 1)}
            />
          )}
          {gebuchtesBattleErgebnis && battleOhneMotorGrund === "bruecke" && disciplineEnded ? (
            <div data-testid="arena-battle-gebucht" data-passt="" data-ausgang={gebuchtesBattleErgebnis.ausgang ?? ""} style={{ marginTop: 8, fontWeight: 700 }}>
              Gewertet: {gebuchtesBattleErgebnis.text}
            </div>
          ) : null}
          {istSpieltagsDisziplin && battleOhneMotorGrund === "bruecke" && !disciplineEnded && !arenaGuestLocked ? (
            <button
              type="button"
              data-testid="arena-battle-ohne-motor-werten"
              onClick={() => beimBattleArenaEnde({ disziplin: disciplineId, sieger: null })}
              style={{
                marginTop: 10,
                padding: "8px 16px",
                fontWeight: 800,
                fontSize: 13,
                borderRadius: 10,
                border: "1px solid var(--nl-accent)",
                background: "color-mix(in srgb, var(--nl-accent) 16%, transparent)",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              {arenaBildFehlt ? "Ohne Spiel werten" : "Disziplin werten"}
            </button>
          ) : null}
        </div>
      ) : (
      /* PIXEL-ARENA (02.11.): die neue Pixel-Art-Szene dieser Disziplin + die eigene
          Aufstellung als PixelLab-Figuren. Reine Anzeige über der Bühne; Score/Reveal/Wertung
          bleiben unverändert unten. Konfiguration: lib/foundation/discipline-scenes.ts. */
      <DisciplinePixelScene
        disciplineId={disciplineId}
        ownTeamName={ownTeam?.name ?? null}
        ownPlayers={
          matchdaySides.d1?.disciplineId === disciplineId && ownLineupBySide.d1.length > 0
            ? ownLineupBySide.d1
            : matchdaySides.d2?.disciplineId === disciplineId && ownLineupBySide.d2.length > 0
              ? ownLineupBySide.d2
              : (ownTeam?.slots ?? []).map((slot) => ({ playerId: slot.playerId, name: slot.playerName }))
        }
      />
      )}

      {/* P1-17: Engine-Status auch AUSSERHALB des Dev-Modus sichtbar. Ohne diese Zeile bekamen
          normale Spieler bei „loading"/„unavailable" keinerlei Rückmeldung und saßen still fest.
          Nur eingeblendet, solange NICHT engine-echt gerendert wird (sonst wäre es Rauschen). */}
      {!devMode && mode === "real" && !useEngine && !nurLadeHinweis ? (
        <div
          role="status"
          aria-live="polite"
          style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12, fontSize: 12.5 }}
        >
          <span
            style={{
              fontWeight: 800,
              padding: "4px 10px",
              borderRadius: 99,
              color: "var(--nl-mut)",
              border: "1px solid var(--nl-line)",
            }}
          >
            {/* Der frühere Text „Vereinfachte Ansicht (keine Engine-Aufstellung)" verschwieg das
                Entscheidende: die gezeigten Spieler sind dann NICHT die aufgestellten, sondern eine
                Schätzung des Modells. Chris las die Bühne deshalb als Ergebnis — mit Namen, die gar
                nicht gespielt hatten. Jetzt steht dran, was es ist. */}
            {previewState === "loading"
              ? "Engine lädt …"
              : realDataMissing
                ? "Vorschau mit GESCHÄTZTER Aufstellung — nicht das Ergebnis"
                : "Vereinfachte Ansicht (keine Engine-Aufstellung)"}
          </span>
          {previewState === "unavailable" ? (
            <button
              type="button"
              onClick={() => setPreviewReloadNonce((nonce) => nonce + 1)}
              style={{
                padding: "5px 12px",
                fontWeight: 700,
                fontSize: 12.5,
                border: "1px solid var(--nl-line)",
                background: "transparent",
                color: "inherit",
                borderRadius: 8,
                cursor: "pointer",
              }}
            >
              Engine erneut laden
            </button>
          ) : null}
        </div>
      ) : null}

      {/* LATENZ-FIX 18.10.: nicht-blockierender Hinweis, solange der Arena-Vorlauf im Hintergrund
          rechnet (`arenaVorlaufStatus`, Poll-Effekt oben). Die Buehne zeigt bis dahin die
          PPS-Duell-Bruecke. OPUS-REVIEW PR #1290: das ist NICHT die endgueltige Wertung -- laeuft der
          Vorlauf durch, bucht der Resolve fuer diese Disziplin das ARENA-Ergebnis
          (`arenaTeamPointsByDisciplineId`, legacy-matchday-resolve-engine.ts), das andere Sieger
          haben kann; nur bei einem Arena-Ausfall bleibt die Bruecke stehen. Der Text sagt deshalb
          "vorlaeufig" statt (vorher) "die Wertung oben steht schon fest". Verschwindet von selbst,
          sobald der Poll "ready"/"failed" meldet. */}
      {!devMode && !battleModusArena && arenaVorlaufStatus === "in_progress" ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="arena-vorlauf-hintergrund-hinweis"
          style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, fontSize: 12.5 }}
        >
          <span
            style={{
              fontWeight: 800,
              padding: "4px 10px",
              borderRadius: 99,
              color: "var(--nl-accent)",
              border: "1px solid var(--nl-accent)",
              background: "color-mix(in srgb, var(--nl-accent) 12%, transparent)",
            }}
          >
            ⏳ {arenaVorlaufText} — bis dahin zeigt die Bühne die vorläufige PPS-Duell-Wertung
          </span>
        </div>
      ) : null}

      {devMode && (
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <div style={{ display: "inline-flex", borderRadius: 10, overflow: "hidden", border: "1px solid var(--nl-line)" }}>
          <button
            type="button"
            onClick={() => setMode("real")}
            style={{ padding: "8px 14px", fontWeight: 800, fontSize: 13, border: 0, cursor: "pointer", color: "var(--nl-ink)", background: mode === "real" ? "var(--nl-accent)" : "transparent" }}
          >
            Echte Werte
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("random");
              setSeed((s) => s + 1);
            }}
            style={{ padding: "8px 14px", fontWeight: 800, fontSize: 13, border: 0, cursor: "pointer", color: "var(--nl-ink)", background: mode === "random" ? "var(--nl-warn)" : "transparent" }}
          >
            🎲 Random-Test
          </button>
        </div>
        {mode === "real" ? (
          <span
            title={useEngine ? "Werte kommen 1:1 aus der Matchday-Resolve-Engine (arena-identisch)" : "Vereinfachte Ansicht: für diese Disziplin/diesen Spieltag liegt keine Engine-Aufstellung vor"}
            style={{
              fontSize: 12,
              fontWeight: 800,
              padding: "4px 10px",
              borderRadius: 99,
              color: useEngine ? "var(--nl-good)" : "var(--nl-mut)",
              background: useEngine ? "color-mix(in srgb, var(--nl-good) 15%, transparent)" : "transparent",
              border: `1px solid ${useEngine ? "var(--nl-good)" : "var(--nl-line)"}`,
            }}
          >
            {useEngine
              ? "✓ Engine-echt"
              : previewState === "loading"
                ? "Engine lädt …"
                : "Vereinfacht (keine Taktik)"}
          </span>
        ) : null}
        {mode === "random" ? (
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            style={{ padding: "8px 12px", fontWeight: 700, fontSize: 13, border: "1px solid var(--nl-line)", background: "transparent", color: "inherit", borderRadius: 10, cursor: "pointer" }}
          >
            ↻ Neu würfeln
          </button>
        ) : null}
        {mode === "random" && mutatorTraits.length > 0 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, flexWrap: "wrap" }}>
            <span style={{ opacity: 0.65, fontWeight: 700 }}>Mutator-Wesenszüge (+{MUTATOR_TRAIT_BONUS}):</span>
            {mutatorTraits.map((trait) => {
              const tone = POSITIVE_TRAIT_SET.has(trait.toLowerCase()) ? "var(--nl-good)" : "var(--nl-risk)";
              return (
                <span
                  key={trait}
                  title={`+${MUTATOR_TRAIT_BONUS} Score je Spieler mit diesem Wesenszug`}
                  style={{
                    padding: "3px 9px",
                    borderRadius: 99,
                    fontWeight: 800,
                    fontSize: 12,
                    color: tone,
                    background: `color-mix(in srgb, ${tone} 16%, transparent)`,
                    border: `1px solid ${tone}`,
                  }}
                >
                  {traitAnzeige(trait)}
                </span>
              );
            })}
            <span style={{ color: "var(--nl-mut)" }}>
              · {mutatorImpact.affected} Spieler betroffen (+{fmt1(MUTATOR_PP_BONUS)} PP je)
            </span>
          </div>
        ) : null}
        {ownRank ? (
          <div style={{ marginLeft: "auto", fontSize: 13, fontWeight: 800 }}>
            Dein Team: <span style={{ color: "var(--nl-accent)" }}>Rang {ownRank}</span> / {model.teams.length}
          </div>
        ) : null}
      </div>
      )}

      <div
        data-oly-debug="arena"
        data-mode={mode}
        data-discipline-id={disciplineId}
        data-discipline-ended={String(disciplineEnded)}
        data-engine-discipline={String(Boolean(engineDiscipline))}
        data-active-side-scored={String(activeSideScoredInSave)}
        data-sides={`${matchdaySides.d1?.disciplineId ?? "-"}|${matchdaySides.d2?.disciplineId ?? "-"}`}
        data-progress={`${scoringProgress?.d1.disciplineId ?? "-"}:${String(scoringProgress?.d1.scored)}|${scoringProgress?.d2.disciplineId ?? "-"}:${String(scoringProgress?.d2.scored)}`}
        data-panel-reveal={`${String(panelD1Revealed)}|${String(panelD2Revealed)}`}
        data-md-top={String(Boolean(matchdayTopPlayers))}
        hidden
      />
      {battleModusArena ? null : (
      <DisciplineStageNativeArena
        key={`${disciplineId}-${mode}-${seed}`}
        slots={payload.slots}
        teams={nativeTeams}
        onOpenPlayer={(pid) => openDrawerPinned({ kind: "player", playerId: pid })}
        onOpenTeam={(teamId) => openDrawerPinned({ kind: "team", teamId })}
        onHoverTeam={previewTeam}
        onPreviewPlayer={previewPlayer}
        onEnded={() => {
          setArenaEnded(true);
          setReplayingDisciplineId(null);
          // A3: Disziplin dauerhaft als „schon gelaufen" merken (siehe endedDisciplineIds oben).
          setEndedDisciplineIds((prev) => (prev.has(disciplineId) ? prev : new Set(prev).add(disciplineId)));
          // Zieleinlauf = Wertung. Was die Buehne gezeigt hat, wandert jetzt in den
          // Saisonstand; nach D2 wird der Spieltag zusaetzlich abgeschlossen.
          commitFinishedDiscipline(disciplineId);
        }}
        onQuickSim={() => {
          quickSimDisziplinenRef.current.add(disciplineId);
        }}
        onReset={(anlass) => {
          setArenaEnded(false);
          quickSimDisziplinenRef.current.delete(disciplineId);
          // NUR „↻ Neu" ist ein Nachspielen. Vorher galt auch der Mount als Replay — und weil
          // `disciplineEnded` ein Replay bewusst nicht als abgeschlossen zaehlt, blieb der ganze
          // Endscreen (Top-Spieler, Highlights, Weiter-Block) beim Oeffnen einer bereits
          // gewerteten Disziplin unsichtbar. Siehe `discipline-stage-replay-gate.ts`.
          setReplayingDisciplineId(replayNachArenaReset(anlass, disciplineId));
        }}
        onResults={setLiveResultsByTeam}
        topPlayers={topPlayers}
        primitive={NATIVE_PRIMITIVE[disciplineId] ?? "track"}
        disciplineId={disciplineId}
        matchdayId={matchdayId ?? null}
        disciplineName={model.disciplineName}
        accent={DISCIPLINE_SKIN[disciplineId]?.accent}
        motif={DISCIPLINE_SKIN[disciplineId]?.motif}
        env={DISCIPLINE_SKIN[disciplineId]?.env}
        roomSync={nativeRoomSync}
        /* B2: Der Host wusste das laengst — die Buehne erfaehrt es jetzt auch. */
        alreadyScored={activeSideScoredInSave}
      />
      )}

      {/* Team-Matchday-PP-Panel (Ticket 205 · Pflicht-Feature Ticket 219): unter der Arena, IMMER
          sichtbar sobald echte Spieltags-Daten vorliegen — in JEDER Disziplin, nicht nur den
          zwei geplanten. Ist die offene Disziplin eine der beiden Spieltags-Disziplinen, wird
          schrittweise enthüllt (d1 nach Disziplin-1-Ende, d2 + finaler Saison-Rang nach
          Disziplin-2-Ende); sonst zeigt es den Spieltags-Fahrplan + Saisonstand (PP gesperrt,
          kein Spoiler). Beide Disziplinen des Spieltags werden zusammengefasst. */}
      {/* Wertungsstatus der gerade beendeten Disziplin. Ersetzt den frueheren Abschluss-Knopf:
          der Spieler klickt nichts mehr, er sieht nur, dass die Punkte stehen. */}
      {/* WOCHE OFFEN (02.01.): gewertet wird erst, wenn die laufende Woche fertig ist — das steht schon vor dem Spiel da, nicht erst danach. */}
      {mode === "real" && !roomContext && !commitState && kalenderSperrtSpieltag(gameState) ? (
        <div role="status" data-testid="arena-woche-offen" style={{ marginTop: 14, fontSize: 13, fontWeight: 700, padding: "9px 12px", borderRadius: 12, border: "1px solid var(--nl-gold)", background: "var(--nl-panel)" }}>
          {formatCockpitReason(KALENDER_WOCHE_OFFEN)} Vorher wird dieses Spiel nicht gewertet.
        </div>
      ) : null}
      {mode === "real" && disciplineEnded && commitState ? (
        <div
          role="status"
          data-testid="arena-discipline-commit-status"
          data-commit-state={commitState}
          style={{
            marginTop: 14,
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 13,
            fontWeight: 700,
            padding: "9px 12px",
            borderRadius: 12,
            border: `1px solid ${commitState === "failed" ? "var(--nl-risk)" : "var(--nl-line)"}`,
            color: commitState === "failed" ? "var(--nl-risk)" : "var(--nl-good)",
            background: "var(--nl-panel)",
            // Gescheitert muss man sehen, auch ueber der Arena-Vollflaeche und der Spieltagswertung.
            ...(commitState === "failed" ? { position: "fixed", left: "50%", bottom: 16, transform: "translateX(-50%)", zIndex: "var(--z-hover)", maxWidth: "min(90vw, 760px)" } : null),
          }}
        >
          {commitState === "pending"
            ? "Wertung läuft — die Platzierungspunkte werden gebucht …"
            : commitState === "booked"
              ? matchdayPanel?.d2?.disciplineId === disciplineId
                ? "In den Saisonstand geschrieben — beide Disziplinen sind gebucht."
                : "Gewertet — die Platzierungspunkte stehen im Saisonstand."
              : commitState === "unknown"
                ? /**
                   * GEMELDET (`lwlrwd`): „Die Punkte wurden nicht gebucht — Failed to execute
                   * 'json' on 'Response': Unexpected end of JSON input"
                   *
                   * Nachgemessen war diese Meldung FALSCH: am Live-Abbild trugen alle sieben
                   * gewerteten Spieltage einen Standings-Apply-Eintrag, Spieltag 4 eingeschlossen.
                   * Gebucht wurde sehr wohl — nur die Antwort kam nicht beim Browser an.
                   *
                   * Wer „nicht gebucht" liest, bucht nochmal. Deshalb sagt die Buehne bei einem
                   * Fehler BEIM LESEN der Antwort jetzt, was sie wirklich weiss: naemlich nichts.
                   */
                  `Die Antwort kam nicht an — ob gebucht wurde, ist unklar. ${commitFailureReason[disciplineId] ?? ""} Bitte den Saisonstand prüfen, bevor du erneut wertest.`.trim()
                : `Die Punkte wurden noch nicht gebucht.${commitFailureReason[disciplineId] ? ` ${commitFailureReason[disciplineId]}` : ""}`}
          {commitState === "failed" ? (
            <button
              type="button"
              data-testid="arena-discipline-commit-retry"
              onClick={() => commitFinishedDiscipline(disciplineId)}
              style={{ flex: "none", padding: "7px 16px", fontWeight: 800, border: 0, borderRadius: 9, cursor: "pointer", color: "#1c1404", background: "var(--nl-gold)" }}
            >
              Nochmal
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Spieltagswertung erst, wenn BEIDE Disziplinen aufgedeckt sind (Chris, 22.12.): eine Seite, keine Zwischenfassung. */}
      {wertungOffen && preview && matchdayPanel ? (
        <SpieltagswertungKurz
          gameState={gameState}
          preview={preview}
          matchdayId={matchdayId ?? ""}
          eingabe={{
            teamResults: matchdayPanel.teamResults,
            standings: matchdayPanel.standings,
            d1: matchdayPanel.d1,
            d2: matchdayPanel.d2,
            d1Revealed: panelD1Revealed,
            d2Revealed: panelD2Revealed,
            rangOffen: saisonRangOffen({
              teilweiseGebucht: Object.values(gameState.seasonState?.standings ?? {}).some((row) => matchdayId != null && row?.matchdayBaselineId === matchdayId),
              seiten: (["d1", "d2"] as const).map((seite) => ({
                aufgedeckt: seite === "d1" ? panelD1Revealed : panelD2Revealed,
                gewertet: scoringProgress?.[seite].scored ?? false,
                buchung: commitStateByDiscipline[matchdayPanel[seite]?.disciplineId ?? ""] ?? null,
              })),
            }),
            teamMetaById,
            ownTeamId,
            mutatorByTeam: matchdayPanel.mutatorByTeam,
            playersByTeam: matchdayPanel.playersByTeam,
            modifiersByTeam: matchdayPanel.modifiersByTeam,
            leagueByTeam: wertungsTeamInfo.leagueByTeam,
            humanLabelByTeam: wertungsTeamInfo.humanLabelByTeam,
          }}
          weiter={onAdvanceMatchday ? { onWeiter: abschlussKlick, gesperrt: abschlussGesperrt, laeuft: advancing, label: abschlussLabel } : null}
          onErgebnis={(id) => {
            setWertungWahl({ matchdayId: matchdayId ?? null, offen: false });
            setDisciplineId(id);
            setErgebnisWunsch((alt) => ({ disziplin: id, nummer: (alt?.nummer ?? 0) + 1 }));
            scrollArenaIntoView();
          }}
          onSchliessen={() => setWertungWahl({ matchdayId: matchdayId ?? null, offen: false })}
          onTeam={(teamId) => openDrawerPinned({ kind: "team", teamId })}
          tastaturGesperrt={drawerTarget != null}
        />
      ) : mode === "real" && !wertungVerfuegbar && !nurLadeHinweis ? (
        <div style={{ marginTop: 14 }}>
          <VeloPendingRanking
            eyebrow="Spieltags-Wertung"
            title="Wertung folgt"
            note="Die Wertung aller Teams erscheint, sobald beide Disziplinen gewertet sind. Bis dahin steht hier bewusst keine Reihenfolge."
            meta={`${leagueLineupReadiness.totalCount} Teams gemeldet · ${leagueLineupReadiness.readyCount} Taktiken bereit`}
            data-testid="arena-stage-pending-ranking"
          />
        </div>
      ) : null}

      {devMode ? (
        <div style={{ marginTop: 8, fontSize: 11.5, color: "var(--nl-mut)", lineHeight: 1.5 }}>
          Lesehilfe: <b>Sortierung</b> = Saison-Rang (MD1 links) · <b>Farbe/Bewegung</b> = aktueller Rundenstand · <b>Podest</b> = Endrang der Disziplin.
        </div>
      ) : null}

      {devMode && ownTeam ? (
        <div style={{ marginTop: 14, background: "var(--nl-panel)", border: "1px solid var(--nl-line)", borderRadius: 14, padding: 14 }}>
          <div style={{ fontSize: 11, letterSpacing: "0.13em", textTransform: "uppercase", color: "var(--nl-mut)", fontWeight: 800, marginBottom: 8 }}>
            Modell-Check · {ownTeam.shortCode} · {ownTeam.name} — echte Save-Werte (Grundwert − Fatigue + Form = Netto)
          </div>
          {ownTeam.slots.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--nl-mut)", fontStyle: "italic" }}>Keine aufstellbaren Spieler für diese Disziplin.</div>
          ) : (
            <>
              {ownTeam.slots.map((slot) => (
                <div
                  key={slot.playerId}
                  onClick={() => openDrawerPinned({ kind: "player", playerId: slot.playerId })}
                  onMouseEnter={() => previewPlayer(slot.playerId)}
                  onMouseLeave={() => previewPlayer(null)}
                  title="Spieler-Karte öffnen"
                  style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: "1px solid var(--nl-line)", fontVariantNumeric: "tabular-nums", fontSize: 13, cursor: "pointer", borderRadius: 6 }}
                >
                  <span style={{ width: 20, fontWeight: 800, color: "var(--nl-mut)" }}>{slot.slotIndex + 1}</span>
                  {slot.portraitUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={slot.portraitUrl}
                      alt=""
                      width={22}
                      height={22}
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                      style={{ width: 22, height: 22, borderRadius: "50%", objectFit: "cover", flex: "none", border: "1px solid var(--nl-line)" }}
                    />
                  ) : (
                    <span aria-hidden style={{ width: 22, height: 22, borderRadius: "50%", flex: "none", background: "var(--nl-bg)", border: "1px solid var(--nl-line)" }} />
                  )}
                  <span style={{ fontWeight: 700, flex: "0 0 140px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{slot.playerName}</span>
                  <span style={{ color: "var(--nl-ink)" }}>
                    <b>{fmt1(slot.base)}</b>
                    {slot.fatiguePenalty > 0 ? <span style={{ color: "var(--nl-risk)" }}> − {fmt1(slot.fatiguePenalty)} Fatigue</span> : null}
                    {slot.formSwing !== 0 ? (
                      <span style={{ color: slot.formSwing > 0 ? "var(--nl-good)" : "var(--nl-risk)" }}>
                        {" "}
                        {slot.formSwing > 0 ? "+" : "−"} {fmt1(Math.abs(slot.formSwing))} Form
                      </span>
                    ) : null}
                    {" = "}
                    <b style={{ color: "var(--nl-accent)" }}>+{fmt1(slot.net)}</b>
                  </span>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8, fontWeight: 800 }}>
                <span style={{ color: "var(--nl-mut)" }}>Team-Summe (echt):</span>
                <span style={{ color: "var(--nl-accent)" }}>{fmt1(ownTeam.total)}</span>
              </div>
            </>
          )}
          <div style={{ marginTop: 8, fontSize: 11.5, color: "var(--nl-mut)" }}>
            Im Random-Test rechnet die Arena mit denselben Grundwerten, aber gewürfelten Mods — die Netto-Werte
            dort weichen daher bewusst von dieser echten Referenz ab.
          </div>
        </div>
      ) : null}

      {mode === "real" && engineDiscipline && disciplineEnded ? (
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Konsolidiert: die Team-Wertung steht komplett in der Spieltags-Wertung oben
              (Rang vor→nach inkl. Δ, D1/D2, Mutator, Gesamt). Statt der früheren vier
              Einzeltabellen (Disziplin-Ergebnis, Spieltag-Gesamt, Standings-Delta) bleibt
              hier nur die Topspieler-Tabelle + die Highlights. */}
          {/* Unter der Spieltags-Wertung gehoert die Liste des GANZEN Spieltags hin (beide
              Disziplinen zusammen) — siehe `matchdayTopPlayers`. `topPlayers` (nur die laufende
              Disziplin) bleibt der Rueckfall, solange die Engine noch keine aufgedeckte Seite
              liefert. */}
          <DisciplineStageTopPlayers
            players={(matchdayTopPlayers ?? topPlayers).rows}
            playerIdByRow={(matchdayTopPlayers ?? topPlayers).ids}
            // Ohne Spieltags-Liste steht nur die laufende Disziplin drin — dann sagt die
            // Ueberschrift auch genau die, statt eine Summe zu behaupten.
            disciplineNames={matchdayTopPlayers?.disciplineNames ?? (model.disciplineName ? [model.disciplineName] : null)}
            onOpenPlayer={(pid) => openDrawerPinned({ kind: "player", playerId: pid })}
          />
          <DisciplineStageHighlights
            candidates={engineDiscipline.highlightCandidates}
            teamMetaById={teamMetaById}
            playerNameById={playerNameById}
            ownTeamId={ownTeamId}
          />
        </div>
      ) : null}

      {/* Weiterführung NICHT an `engineDiscipline` koppeln: Topspieler/Highlights brauchen die
          Engine-Preview, der nächste Schritt nicht. Vorher verschwand bei ausgefallener Preview der
          komplette Block — der Spieler stand nach dem Disziplin-Ende ohne jeden Hinweis da und hätte
          über den separaten Abschluss-Button unbeabsichtigt Disziplin 2 übersprungen. */}
      {mode === "real" && disciplineEnded ? (
        <div style={{ marginTop: 16 }}>
          {(() => {
            // P1-16: Nach Disziplin 1 den Spieler AKTIV zur zweiten Disziplin des Spieltags führen,
            // statt ihn den Spieltag vorzeitig auswerten zu lassen oder das Dropdown selbst umstellen
            // zu müssen. `setDisciplineId` setzt `arenaEnded` (Effect auf [disciplineId]) automatisch
            // zurück → Diszi 2 startet frisch. Der Matchday-Advance erscheint erst auf der letzten
            // Disziplin (d2 bzw. Ein-Disziplin-Spieltag / Dev-Modus).
            const secondDisciplineId = matchdaySides.d2?.disciplineId ?? null;

            /**
             * GEMELDET VON CHRIS: „aber MD4 hat nicht gescored und blocked auch so dass ich nicht
             * weiter komme und abschliessen kann das ist mein problem, nicht dass dort keine punkte
             * sind."
             *
             * BEFUND am Spielstand (Saison 1, Spieltag 4): D1 (Wettessen) mit 32 Ergebniszeilen
             * gebucht, D2 (Mini-DM) mit NULL — obwohl alle 32 Aufstellungen fuer D2 vorlagen
             * (64 Eintraege). Die Arena war fuer D2 gelaufen (`arenaEnded`), die BUCHUNG aber nicht
             * durchgekommen.
             *
             * DIE ALTE BEDINGUNG FRAGTE NUR, WELCHE SEITE ANGEZEIGT WIRD (`activeDisciplineSide ===
             * "d1"`), nie ob sie GEWERTET ist. Stand man auf D2 und war D2 ungewertet, fiel die
             * Ansicht deshalb in den Zweig darunter und behauptete „Beide Disziplinen sind gewertet"
             * samt Abschluss-Knopf — der dann blockte, weil der Save es besser wusste. Genau die
             * Sackgasse, die Chris beschreibt: die Arena sagt fertig, der Spieltagswechsel sagt nein,
             * und einen Weg zurueck zur Wertung bot die Seite nicht an.
             *
             * MASSGEBLICH IST JETZT DER SAVE (`scoringProgress`), nicht die angezeigte Seite:
             *   - die eigene Seite ist ungewertet  → sagen, dass die Buchung fehlt (kein Abschluss)
             *   - die ANDERE Seite ist ungewertet  → dorthin fuehren, egal auf welcher man steht
             *   - beide gewertet                   → erst dann der Abschluss-Knopf
             */
            const eigeneSeiteGewertet = activeSideScoredInSave;
            const andereSeiteGewertet =
              activeDisciplineSide === "d1" ? (scoringProgress?.d2.scored ?? false) : (scoringProgress?.d1.scored ?? false);
            const andereSeiteGeplant =
              activeDisciplineSide === "d1" ? (scoringProgress?.d2.required ?? false) : (scoringProgress?.d1.required ?? false);

            // Die eigene Seite ist durchgelaufen, aber NICHT im Save gelandet. Das ist der Fall, in
            // dem die Seite bisher „beide gewertet" behauptete. Statt eines Knopfes, der blockt,
            // steht hier, was wirklich fehlt.
            if (!devMode && !eigeneSeiteGewertet) {
              // Der Gast bucht nie selbst: bis der Host gewertet hat, ist das kein Fehler.
              if (roomContext && !roomArenaSync.isRoomHost) {
                return (
                  <div role="status" data-testid="arena-wertung-beim-host" style={{ textAlign: "right", fontSize: 12, color: "var(--nl-mut)" }}>
                    Der Host wertet diese Disziplin, sobald sein Spiel zu Ende ist.
                  </div>
                );
              }
              return (
                <div
                  role="alert"
                  data-testid="arena-side-not-booked"
                  style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12, flexWrap: "wrap" }}
                >
                  <span style={{ fontSize: 12, color: "var(--nl-warn, var(--nl-mut))" }}>
                    Diese Disziplin ist gelaufen, aber noch <strong>nicht gewertet</strong> — der Spieltag lässt sich
                    deshalb nicht abschliessen. Disziplin neu starten, um die Wertung nachzuholen.
                  </span>
                </div>
              );
            }

            const guideToSecondDiscipline =
              !devMode &&
              secondDisciplineId != null &&
              secondDisciplineId !== disciplineId &&
              andereSeiteGeplant &&
              !andereSeiteGewertet;
            if (guideToSecondDiscipline) {
              const secondName =
                matchdayDisciplineOptions.find((option) => option.id === secondDisciplineId)?.name ?? "Disziplin 2";
              // Audit-Punkt 4: derselbe League-weite-Aktion-Gedanke wie an der Disziplin-Auswahl
              // oben — nur wer den Reveal steuert, darf den Spieltag weiterschalten.
              const locked = arenaGuestLocked;
              // ZU ZWEIT (Battle Arena): derselbe Bereit-Knopf wie oben in der Arena, damit auch nach dem Neuladen niemand ohne Knopf dasteht.
              const zuZweit =
                battleModusArena && weiterKnopfEingabe?.mitspieler ? (
                  <SpielendeWeiterKnopf weiter={weiterKnopfEingabe} onZurSeite={scrollArenaIntoView} unten />
                ) : null;
              const weiter = () => {
                if (locked) return;
                setDisciplineId(secondDisciplineId);
                // Nach oben scrollen: der Knopf sitzt UNTER der Buehne, nach dem
                // Wechsel stand man also mitten in der Spieltags-Wertung und musste
                // sich die neue Disziplin erst wieder hochsuchen.
                scrollArenaIntoView();
              };
              // Battle-Save mit Motor-Spiel: der Wechsel-Screen (Mockup Screen 6) -- links D1 gebucht, rechts
              // das EIGENE Spiel in D2. Sonst der schlichte Knopf wie bisher.
              if (battleArenaSpieltag && wechselZiel) {
                return (
                  <div className={locked ? "nl-arena-phase-controls is-locked" : undefined}>
                    <ArenaWechsel
                      d1Name={matchdayDisciplineOptions.find((option) => option.id === disciplineId)?.name ?? "Disziplin 1"}
                      d1Ergebnis={gebuchtesBattleErgebnis?.text ?? null}
                      d2Name={secondName}
                      d2Art={wechselZiel.art}
                      eigenesSpiel={wechselZiel.eigenesSpiel}
                      andereSpiele={wechselZiel.andereSpiele}
                      eigenesTeamName={gameState.teams.find((team) => team.teamId === ownTeamId)?.name ?? null}
                      gesperrt={locked}
                      onWeiter={weiter}
                      fuss={zuZweit}
                    />
                  </div>
                );
              }
              if (zuZweit) {
                return (
                  <div data-testid="arena-weiter-zu-zweit" style={{ display: "flex", justifyContent: "flex-end" }}>
                    {zuZweit}
                  </div>
                );
              }
              return (
                <div
                  className={locked ? "nl-arena-phase-controls is-locked" : undefined}
                  style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12, flexWrap: "wrap" }}
                >
                  <span style={{ fontSize: 12, color: "var(--nl-mut)" }}>
                    {locked
                      ? "Disziplin 1 abgeschlossen — der Host schaltet zur zweiten Disziplin weiter."
                      : "Disziplin 1 abgeschlossen — weiter zur zweiten Disziplin dieses Spieltags."}
                  </span>
                  <button
                    type="button"
                    disabled={locked}
                    title={locked ? "Der Host steuert die gemeinsame Anzeige" : undefined}
                    onClick={weiter}
                    style={{
                      padding: "11px 22px",
                      fontWeight: 800,
                      fontSize: 14,
                      border: 0,
                      borderRadius: 10,
                      cursor: locked ? "not-allowed" : "pointer",
                      color: "var(--nl-ink)",
                      background: "var(--nl-accent)",
                      opacity: locked ? 0.45 : 1,
                    }}
                  >
                    Weiter zu Disziplin 2: {secondName} →
                  </button>
                </div>
              );
            }
            // Audit-Punkt 4: gleiche Sperre fuer den Spieltags-Abschluss.
            const finishLocked = abschlussGesperrt;
            // Mit Spieltagswertung sitzt der EINE Weiter-Knopf oben auf ihr; hier fuehrt nur der Weg dorthin zurueck.
            if (wertungVerfuegbar) {
              return wertungOffen || ergebnisVerdeckt ? null : (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    data-testid="spieltagswertung-oeffnen"
                    onClick={() => setWertungWahl({ matchdayId: matchdayId ?? null, offen: true })}
                    style={{ padding: "11px 22px", fontWeight: 800, fontSize: 14, border: 0, borderRadius: 10, cursor: "pointer", color: "var(--nl-ink)", background: "var(--nl-accent)" }}
                  >
                    Zur Spieltagswertung →
                  </button>
                </div>
              );
            }
            return onAdvanceMatchday ? (
              <div
                className={finishLocked ? "nl-arena-phase-controls is-locked" : undefined}
                style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12, flexWrap: "wrap" }}
              >
                <span style={{ fontSize: 12, color: "var(--nl-mut)" }}>
                  {finishLocked
                    ? "Beide Disziplinen sind im Saisonstand — der Host schaltet auf den nächsten Spieltag weiter."
                    : "Beide Disziplinen sind im Saisonstand — der Knopf schaltet weiter und öffnet den Saisonstand."}
                </span>
                <button
                  type="button"
                  // Anker fuer Tests und die Browser-Smokes. Lag vorher am Knopf in der
                  // entfernten "Spieltagsergebnis"-Sektion und wandert mit ihm hierher.
                  data-testid="arena-finish-matchday"
                  disabled={advancing || finishLocked}
                  title={finishLocked ? "Der Host steuert die gemeinsame Anzeige" : undefined}
                  onClick={() => {
                    if (finishLocked) return;
                    abschlussKlick();
                  }}
                  style={{
                    padding: "11px 22px",
                    fontWeight: 800,
                    fontSize: 14,
                    border: 0,
                    borderRadius: 10,
                    cursor: advancing || finishLocked ? "default" : "pointer",
                    color: "var(--nl-ink)",
                    background: "var(--nl-accent)",
                    opacity: advancing ? 0.6 : finishLocked ? 0.45 : 1,
                  }}
                >
                  {advancing ? "schaltet weiter…" : abschlussLabel ?? "Spieltag abschließen"}
                </button>
              </div>
            ) : null;
          })()}
        </div>
      ) : null}
    </div>

    {/* Drawer-Overlay — Geschwister NACH der Arena, damit die Arena gemountet bleibt
        und weiterläuft (kein Remount/Reset durch drawerTarget). */}
    <DisciplineStageDrawer
      target={drawerTarget}
      gameState={gameState}
      disciplineId={disciplineId}
      fieldedPlayerIdsByTeam={stickyFieldedByTeam}
      liveResultsByTeam={liveResultsByTeam}
      disciplineMutators={shownMutators}
      ratingByPlayerId={ratingByPlayerId}
      onClose={() => {
        setDrawerTarget(null);
      }}
      onOpenFull={(target) => {
        if (target.kind === "player") onOpenPlayer?.(target.playerId);
        else onOpenTeam?.(target.teamId);
      }}
      onSelectPlayer={(pid) => openDrawerPinned({ kind: "player", playerId: pid })}
    />

    {/* Hover-Vorschau — am Cursor verankert, geklammert, pointer-events:none. Als
        Geschwister NACH der Arena (kein Remount/Reset der laufenden Sim). Öffnet
        NIE den vollen Drawer; der öffnet nur per Klick. */}
    <DisciplineStageHoverPreview
      target={hoverPreview}
      gameState={gameState}
      ratingByPlayerId={ratingByPlayerId}
      fieldedPlayerIdsByTeam={stickyFieldedByTeam}
      // Anti-Spoiler: dieselbe Reveal-Quelle wie der Team-Drawer — die Hovercard darf
      // nur Werte von Spielern zeigen, die die Arena schon aufgedeckt hat.
      liveResultsByTeam={liveResultsByTeam}
      // PP zusätzlich erst nach Abschluss der Disziplin — vorher wäre die Vergabe ein Spoiler.
      ppByPlayerId={arenaEnded ? ppByPlayerId : null}
      // Gewertete Seiten des Spieltags je Team (21.11.): Score/PP je Spieler statt „noch offen" für
      // jedes Team, das nicht gerade in der Arena läuft. Nur aufgedeckte Seiten (kein Spoiler).
      gewerteterEinsatzByTeam={gewerteterEinsatzByTeam}
      aktuelleDisziplinId={disciplineId}
    />
    </>
  );
}
