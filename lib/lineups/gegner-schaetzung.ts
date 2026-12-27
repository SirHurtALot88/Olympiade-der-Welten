/**
 * GEGNER-AUFSTELLUNG ALS SCHÄTZUNG — Einsatzliste-Revamp, ITERATION 1.
 *
 * Chris 08.11. (Antwort auf die offenen Gegner-Fragen in
 * `docs/design/einsatzliste-revamp-architektur-08-11.md` Abschnitt 4a):
 *   - Die gegnerische Aufstellung wird NIE exakt gezeigt, immer nur geschätzt. Wie genau, hängt
 *     an der Scouting-Qualität — dasselbe Prinzip wie der Nebel über fremdem Potenzial
 *     (`getScoutingUncertainty` in `lib/progression/player-potential-service.ts`, ±16 ungescoutet
 *     bis ±3 voll gescoutet).
 *   - Gegen KI-Teams darf die Schätzung bei guter Scouting-Stufe sehr treffsicher sein (die KI
 *     setzt nach festen Mustern ein), bleibt aber eine Schätzung.
 *   - Gegen menschliche Gegner gibt es auch bei bester Stufe nur eine Prognose der „wahrscheinlich
 *     besten Aufstellung" — berechnet mit derselben optimalen Zuteilung wie das Gold
 *     (`optimaleZuteilung`). Der Mensch darf davon abweichen; das ist gewollt.
 *
 * ZWISCHENSCHRITT (es gibt keine Scouting-Stufe pro GEGNERTEAM im Code, nur pro Spieler):
 *   Die Team-Stufe ist der gerundete Mittelwert von `getEffectiveScoutingLevel` (Scouting-Büro +
 *   Gewissheit je Spieler, 0–5) über den gegnerischen Kader. Jede Slot-Spanne nutzt die Stufe
 *   ihres eigenen Spielers. Keine neue Wirtschaft, keine neuen Spielstand-Felder.
 *
 * Was je Stufe sichtbar ist:
 *   - Stufe 0: Gegner und Disziplin-Schnitt als grobe Spanne, keine Namen, keine Slots. Ausnahme Spannen-Spiel (Chris 27.12.:
 *     „dann sollte man auch zumindest mal die Spielernamen da irgendwo reinpacken, selbst wenn die Slots falsch sind“): dort sind
 *     Kader und Spannen ohnehin sichtbar, also gibt es auch ohne Scouting die Prognose mit Namen.
 *   - Verletzte des Gegners stehen für den laufenden Spieltag nicht in der Prognose.
 *   - Stufe 1–2: Namen und Spannen je Slot, aufgestellt nach der PROGNOSE (optimale Zuteilung des
 *     bekannten Kaders). Den echten KI-Entwurf sieht man hier noch nicht.
 *   - Stufe ≥ 3, KI-Gegner: die Slots kommen aus dem bereits geschriebenen KI-Entwurf
 *     (`ai-batch-prewarm` schreibt ihn vor der eigenen Aufstellung), Werte weiter als Spanne.
 *   - Menschlicher Gegner: nie der Entwurf, immer die Prognose; Treffsicherheit gedeckelt.
 *
 * Die Spannen sind nicht um den wahren Wert zentriert (sonst wäre die Mitte die Wahrheit),
 * sondern um einen festen, je Betrachter/Spieler/Disziplin gestreuten Versatz von höchstens der
 * halben Unschärfe. Der wahre Wert liegt immer in der Spanne.
 *
 * Werte sind `player.disciplineRatings` (die rohe Disziplin-Eignung), NICHT die Slot-Projektion
 * mit Rolle/Intensität, die die eigene Seite zeigt. Die Anzeige sagt das dazu.
 *
 * SPANNEN-SPIEL (23.12., Stempel `scoutSpannen`): Werte und Spannen kommen aus dem Scouting (`scout-fremd.ts`), dieselbe Spanne
 * wie im Profil. Die Prognose stellt nach der Mitte dieser Spannen auf, nie nach dem wahren Wert. Die Stufe steuert dort nur noch,
 * ob Namen und Entwurf erkennbar sind.
 *
 * NUR ANZEIGE. Nichts hier fließt in Resolve, KI-Vorschlag oder Arena.
 */
import type { GameState, LineupDraftEntry } from "@/lib/data/olyDataTypes";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { verletzteIdsVon } from "@/lib/foundation/team-seite-modell";
import { optimaleZuteilung } from "@/lib/lineups/einsatzliste-anzeige";
import { getScoutingConfidencePct, getScoutingUncertainty } from "@/lib/progression/player-potential-service";
import { getEffectiveScoutingLevel } from "@/lib/scouting/facility-scout-pipeline-service";
import { scoutFremdSichtFuer } from "@/lib/scouting/scout-fremd";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import { getOpponentOf } from "@/lib/season/season-fixture-schedule";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";

export type GegnerSeite = "d1" | "d2";

export type GegnerSlotSchaetzung = {
  slotIndex: number;
  /** null = auf dieser Stufe nicht erkennbar. */
  spielerName: string | null;
  /** Nur zum Porträt-Nachschlagen; wie der Name `null`, wenn die Stufe den Spieler nicht verrät. */
  spielerId?: string | null;
  spanne: { min: number; max: number } | null;
};

export type GegnerSeitenSchaetzung = {
  disciplineId: string;
  slots: GegnerSlotSchaetzung[];
  /** Schnitt der Seite als Spanne (bei Stufe 0 das Einzige, was man sieht). */
  schnitt: { min: number; max: number } | null;
};

export type GegnerSchaetzung =
  | { status: "unbekannt"; grund: string }
  | {
      status: "geschaetzt";
      gegnerTeamId: string;
      gegnerName: string;
      gegnerKuerzel: string;
      steuerung: "ki" | "mensch";
      /** Team-Stufe 0–5 (gerundeter Kader-Mittelwert von `getEffectiveScoutingLevel`). */
      stufe: number;
      /** ± in Punkten auf Team-Stufe (Skala von `getScoutingUncertainty`). */
      unschaerfe: number;
      /** Grobe Treffsicherheit der Slot-Zuordnung, nie 100. */
      treffsicherheitPct: number;
      /** Woher die Slot-Zuordnung kommt. */
      quelle: "ki-muster" | "prognose" | "verdeckt";
      /** Spannen-Spiel: die Spannen stammen aus dem Scouting je Spieler, ein gemeinsames ± gibt es dann nicht. */
      spannen: boolean;
      seiten: Partial<Record<GegnerSeite, GegnerSeitenSchaetzung>>;
    };

/** Ab dieser Stufe erkennt das Scouting das feste Einsatzmuster der KI (= ihren Entwurf). */
export const GEGNER_STUFE_KI_MUSTER = 3;
/** Ein Mensch kann immer abweichen: Deckel für die Treffsicherheit der Prognose. */
export const GEGNER_MENSCH_TREFFSICHERHEIT_MAX = 60;
/** Selbst voll gescoutete KI bleibt eine Schätzung. */
export const GEGNER_KI_TREFFSICHERHEIT_MAX = 95;

function streuung(schluessel: string): number {
  // FNV-1a, auf [-0.5, 0.5]. Fest je Schlüssel, damit die Spanne zwischen Renders nicht springt.
  let h = 2166136261;
  for (let i = 0; i < schluessel.length; i += 1) {
    h ^= schluessel.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) / 4294967295) - 0.5;
}

/** „45“ bzw. „30–50“. */
export const minMaxText = (s: { min: number; max: number }): string => (s.min === s.max ? String(s.min) : `${s.min}–${s.max}`);

export function gegnerSpanne(input: {
  wahr: number;
  stufe: number;
  schluessel: string;
}): { min: number; max: number } {
  const u = getScoutingUncertainty(input.stufe);
  const mitte = input.wahr + streuung(input.schluessel) * u;
  return {
    min: Math.max(0, Math.floor(mitte - u)),
    max: Math.min(100, Math.ceil(mitte + u)),
  };
}

export function schaetzeGegnerAufstellung(input: {
  gameState: GameState | null | undefined;
  eigenesTeamId: string;
  seasonId: string;
  matchdayId: string;
  /** Disziplin und Slotzahl je Seite — dieselben wie auf der eigenen Seite. */
  seiten: Array<{ seite: GegnerSeite; disciplineId: string; slotCount: number }>;
  /**
   * Optional: ein anderes Team als der Duell-Gegner (Vierergruppen: jeder der drei Mitspieler der
   * Gruppe). Ohne Angabe wie bisher der Spielplan-Gegner dieses Spieltags.
   */
  gegnerTeamId?: string;
}): GegnerSchaetzung {
  const gameState = input.gameState;
  if (!gameState) return { status: "unbekannt", grund: "Spielstand nicht geladen" };
  const gegnerTeamId = input.gegnerTeamId ?? getOpponentOf(gameState, input.eigenesTeamId, input.matchdayId);
  if (!gegnerTeamId) return { status: "unbekannt", grund: "Gegner noch nicht bekannt (kein Spielplan-Eintrag für diesen Spieltag)" };
  const team = gameState.teams.find((entry) => entry.teamId === gegnerTeamId);
  if (!team) return { status: "unbekannt", grund: "Gegner noch nicht bekannt" };

  const steuerung: "ki" | "mensch" = getManualControlTeamIds(gameState).has(gegnerTeamId) ? "mensch" : "ki";
  const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
  const kader = gameState.rosters
    .filter((entry) => entry.teamId === gegnerTeamId)
    .flatMap((entry) => {
      const player = playerById.get(entry.playerId);
      return player ? [{ activePlayerId: entry.id, player }] : [];
    });
  if (kader.length === 0) return { status: "unbekannt", grund: "Gegnerischer Kader leer" };

  const stufeVon = new Map(
    kader.map(({ player }) => [player.id, getEffectiveScoutingLevel(gameState, input.eigenesTeamId, player.id)] as const),
  );
  const stufe = Math.round([...stufeVon.values()].reduce((sum, value) => sum + value, 0) / kader.length);
  const unschaerfe = getScoutingUncertainty(stufe);
  const roheTreffsicherheit = getScoutingConfidencePct(stufe);
  const treffsicherheitPct =
    steuerung === "mensch"
      ? Math.min(GEGNER_MENSCH_TREFFSICHERHEIT_MAX, Math.round(roheTreffsicherheit * 0.7))
      : Math.min(GEGNER_KI_TREFFSICHERHEIT_MAX, roheTreffsicherheit);

  const kiEntwurf =
    steuerung === "ki" && stufe >= GEGNER_STUFE_KI_MUSTER
      ? (gameState.seasonState.lineupDrafts ?? []).find(
          (draft) => draft.teamId === gegnerTeamId && draft.seasonId === input.seasonId && draft.matchdayId === input.matchdayId,
        ) ?? null
      : null;
  const sichtVon = new Map(kader.map(({ player }) => [player.id, scoutFremdSichtFuer(gameState, input.eigenesTeamId, player)] as const));
  const spannenSpiel = [...sichtVon.values()].some((sicht) => sicht != null);
  // Ohne Scouting verrät nur das Spannen-Spiel Namen: die Prognose stützt sich dort allein auf die sichtbaren Spannen.
  const quelle: "ki-muster" | "prognose" | "verdeckt" = stufe <= 0 && !spannenSpiel ? "verdeckt" : kiEntwurf ? "ki-muster" : "prognose";
  const verletzt = input.matchdayId === gameState.matchdayState?.matchdayId ? verletzteIdsVon(gameState) : new Set<string>();
  // Was man von einem Spieler in einer Disziplin kennt: im Spannen-Spiel die Spanne (Mitte), sonst den Wert.
  const bekannt = (playerId: string, disciplineId: string): { wert: number; spanne: { min: number; max: number } | null } | null => {
    const sicht = sichtVon.get(playerId);
    if (sicht) {
      const d = sicht.disziplinen[disciplineId];
      return d ? { wert: spanneMitte(d), spanne: { min: d.von, max: d.bis } } : null;
    }
    const wert = playerById.get(playerId)?.disciplineRatings?.[disciplineId];
    return typeof wert === "number" && Number.isFinite(wert) ? { wert, spanne: null } : null;
  };

  // Prognose: dieselbe optimale Zuteilung wie das Gold, über beide Seiten gemeinsam (ein Spieler
  // spielt höchstens eine Disziplin), Wert = rohe Disziplin-Eignung.
  const prognoseSlots = input.seiten.flatMap(({ seite, slotCount }) =>
    Array.from({ length: slotCount }, (_, index) => `${seite}-${index}`),
  );
  const disciplineBySeite = new Map(input.seiten.map((entry) => [entry.seite, entry.disciplineId] as const));
  const prognose = optimaleZuteilung({
    slotKeys: prognoseSlots,
    slotWerteJeSpieler: kader.filter(({ player }) => !verletzt.has(player.id)).map(({ player }) => [
      player.id,
      prognoseSlots.map((slotKey) => {
        const disciplineId = disciplineBySeite.get(slotKey.slice(0, 2) as GegnerSeite) ?? "";
        return { slotKey, projectedScore: bekannt(player.id, disciplineId)?.wert ?? null };
      }),
    ] as const),
    nameVon: (playerId) => playerById.get(playerId)?.name ?? playerId,
  });

  const entwurfJeSlot = new Map<string, LineupDraftEntry>();
  for (const entry of kiEntwurf?.entries ?? []) entwurfJeSlot.set(`${entry.disciplineSide}-${entry.slotIndex}`, entry);

  const seiten: Partial<Record<GegnerSeite, GegnerSeitenSchaetzung>> = {};
  for (const { seite, disciplineId, slotCount } of input.seiten) {
    const werte: number[] = [];
    const spannenDerSeite: Array<{ min: number; max: number }> = [];
    const slots: GegnerSlotSchaetzung[] = [];
    for (let slotIndex = 0; slotIndex < slotCount; slotIndex += 1) {
      const slotKey = `${seite}-${slotIndex}`;
      const playerId = kiEntwurf ? entwurfJeSlot.get(slotKey)?.playerId ?? null : prognose.jeSlot.get(slotKey)?.id ?? null;
      const player = playerId ? playerById.get(playerId) ?? null : null;
      const wissen = player ? bekannt(player.id, disciplineId) : null;
      if (!player || !wissen) {
        slots.push({ slotIndex, spielerName: null, spanne: null });
        continue;
      }
      werte.push(wissen.wert);
      if (wissen.spanne) spannenDerSeite.push(wissen.spanne);
      slots.push({
        slotIndex,
        spielerName: quelle === "verdeckt" ? null : player.name,
        spielerId: quelle === "verdeckt" ? null : player.id,
        spanne:
          quelle === "verdeckt"
            ? null
            : wissen.spanne ?? gegnerSpanne({
                wahr: wissen.wert,
                stufe: stufeVon.get(player.id) ?? stufe,
                schluessel: mitSpannenSaat(gameState, `${input.eigenesTeamId}|${player.id}|${disciplineId}`),
              }),
      });
    }
    const mittel = (xs: number[]) => xs.reduce((sum, value) => sum + value, 0) / xs.length;
    const schnitt =
      spannenDerSeite.length > 0
        ? { min: Math.floor(mittel(spannenDerSeite.map((x) => x.min))), max: Math.ceil(mittel(spannenDerSeite.map((x) => x.max))) }
        : werte.length > 0
        ? gegnerSpanne({
            wahr: werte.reduce((sum, value) => sum + value, 0) / werte.length,
            stufe,
            schluessel: mitSpannenSaat(gameState, `${input.eigenesTeamId}|${gegnerTeamId}|${disciplineId}|schnitt`),
          })
        : null;
    seiten[seite] = { disciplineId, slots, schnitt };
  }

  return {
    status: "geschaetzt",
    gegnerTeamId,
    gegnerName: team.name,
    gegnerKuerzel: team.shortCode,
    steuerung,
    stufe,
    unschaerfe,
    treffsicherheitPct,
    quelle,
    spannen: spannenSpiel,
    seiten,
  };
}
