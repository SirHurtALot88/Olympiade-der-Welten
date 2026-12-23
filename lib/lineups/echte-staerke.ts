/**
 * ECHTE STÄRKE: die EINE Zahl der Einsatzliste (Chris 22.12.: „sollte dort dann nicht auch der gleiche Wert stehen wie auf der Karte
 * mit allen Boni/Mali?“).
 *
 * Wert eines Spielers auf einem Platz = was die Arena für ihn einsetzt: Stärke × (Form + Moral), halbiert bei Verletzung, plus
 * Formkarte, Kapitän, Binde, Ausrüstung, Einsatzstufe, Mutator und der Rollenaufschlag des Platzes. Erschöpfung zählt nicht (die
 * Arena zieht sie nicht ab, sie wirkt nur auf Ausdauer und Verletzungsrisiko).
 *
 * Gerechnet wird nichts Eigenes: die aktuelle (auch ungespeicherte) Auswahl wird als Aufstellungsentwurf gelesen, mit dem Spieler auf
 * dem gefragten Platz, und geht durch `baueArenaWertJeSpieler` / `buildArenaAufstellung`, dieselben Funktionen wie für die Arena.
 * Wer noch auf der Bank sitzt, zählt so, als stünde er auf dem Platz (mit den gelegten Karten); eine nicht gelegte Karte zählt nicht.
 * Reine Anzeige, schreibt nichts.
 */
import type { GameState, LineupDraft, LineupDraftEntry, PlayerAttributeSheetStats } from "@/lib/data/olyDataTypes";
import { INJURY_PERFORMANCE_MULTIPLIER } from "@/lib/fatigue/fatigue-calibration";
import { baueArenaWertJeSpieler } from "@/lib/foundation/battle-arena/arena-wert-aufschluesselung";
import type { ArenaFormMoralEingang, ArenaWertAufschluesselung } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { VORSTELLUNG_FOOTBALL_SLOT_SKALA } from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { setzeMitTausch } from "@/lib/lineups/einsatzliste-modern-logik";
import { resolveEffectiveLineupModifiers } from "@/lib/lineups/legacy-lineup-modifiers";
import { berechneSlotAufschlag, type MatchdaySlotRoleDefinition } from "@/lib/lineups/matchday-slot-roles";
import { rollenName } from "@/lib/lineups/rollen-anzeige";
import { scaleArenaPlayerByMultiplier } from "@/lib/morale/form-moral-modifikator";

export type EchteStaerkeSeite = "d1" | "d2";

export type EchteStaerkeEingabe = {
  gameState: GameState;
  teamId: string;
  seasonId: string;
  matchdayId: string;
  /** Nur gebraucht, wenn noch kein Entwurf gespeichert ist. */
  lineupId?: string | null;
  slots: ReadonlyArray<{ key: string; disciplineId: string; disciplineSide: EchteStaerkeSeite; slotIndex: number }>;
  /** Aktuelle Auswahl: Platz -> Kaderzeile (`activePlayerId`). */
  auswahl: Readonly<Record<string, string>>;
  kapitaene: Partial<Record<EchteStaerkeSeite, string | null | undefined>>;
  /** Gelegte Karten je Seite; `null`: der gespeicherte Stand gilt. */
  karten: Partial<Record<EchteStaerkeSeite, { primaer: string | null; sekundaer: string | null } | null>>;
  intensitaet: Record<EchteStaerkeSeite, "conserve" | "normal" | "push">;
  mutatoren?: Partial<Record<EchteStaerkeSeite, readonly string[] | null>> | null;
  formMoral: ReadonlyMap<string, ArenaFormMoralEingang> | null;
  /** Spieler-Ids, deren Verletzung an diesem Spieltag GEBUCHT ist (vorher hängt der Wurf an der Aufstellung und bleibt verdeckt). */
  heuteVerletzt: ReadonlySet<string>;
  spielerIdVon: (activePlayerId: string) => string | null | undefined;
  attributeVon: (activePlayerId: string) => PlayerAttributeSheetStats | null | undefined;
  rolleVon: (slotKey: string) => MatchdaySlotRoleDefinition | null | undefined;
};

export type EchteStaerke = (activePlayerId: string, slotKey: string) => ArenaWertAufschluesselung | null;

const SEITEN: readonly EchteStaerkeSeite[] = ["d1", "d2"];
const VORSCHAU_LINEUP_ID = "vorschau:einsatzliste";

/** Attribute wie im Motor (`p.a`): nach Form + Moral und Verletzung, aus ihnen kommt der Rollenaufschlag. */
export function attributeImMotor(roh: PlayerAttributeSheetStats, multiplikator: number, verletzt: boolean): PlayerAttributeSheetStats {
  const a: Record<string, number> = {};
  for (const [k, v] of Object.entries(roh)) if (typeof v === "number" && Number.isFinite(v)) a[k] = v;
  let spieler = scaleArenaPlayerByMultiplier({ d: {}, a }, multiplikator);
  if (verletzt) spieler = scaleArenaPlayerByMultiplier(spieler, INJURY_PERFORMANCE_MULTIPLIER);
  return spieler.a as PlayerAttributeSheetStats;
}

/** Der Spielstand, wie er nach „diesen Spieler auf diesen Platz“ (auch ungespeichert) aussähe. */
export function standMitSpielerAufPlatz(e: EchteStaerkeEingabe, activePlayerId: string, slotKey: string): GameState {
  const auswahl = e.auswahl[slotKey] === activePlayerId ? e.auswahl : setzeMitTausch(e.auswahl, slotKey, activePlayerId);
  const entries: LineupDraftEntry[] = e.slots.flatMap((slot) => {
    const aid = auswahl[slot.key];
    const playerId = aid ? e.spielerIdVon(aid) : null;
    if (!aid || !playerId) return [];
    return [{ disciplineId: slot.disciplineId, disciplineSide: slot.disciplineSide, slotIndex: slot.slotIndex, playerId, activePlayerId: aid, isCaptain: e.kapitaene[slot.disciplineSide] === aid }];
  });
  const saison = e.gameState.seasonState;
  const entwuerfe = saison.lineupDrafts ?? [];
  const alt = entwuerfe.find((d) => d.teamId === e.teamId && d.matchdayId === e.matchdayId) ?? null;
  const plaene = saison.formCardPlans ?? [];
  const eigenerPlan = (p: (typeof plaene)[number]) => p.teamId === e.teamId && p.matchdayId === e.matchdayId && p.seasonId === e.seasonId;
  const modifiers = resolveEffectiveLineupModifiers({ modifiers: alt?.modifiers, formCardPlans: plaene.filter(eigenerPlan), seasonId: e.seasonId, teamId: e.teamId, matchdayId: e.matchdayId });
  for (const seite of SEITEN) {
    const k = e.karten[seite];
    modifiers[seite] = {
      ...modifiers[seite],
      intensity: e.intensitaet[seite],
      ...(k ? { primaryFormCardId: k.primaer, secondaryFormCardId: k.sekundaer } : {}),
    };
  }
  const entwurf: LineupDraft = {
    // Nie leer: die Kartenpruefung schliesst den eigenen Entwurf ueber diese Id aus. Mit "" galt die eben gelegte
    // Karte vor der ersten Speicherung als "schon gespielt", und die Kachel zeigte "Karten 0,0".
    lineupId: alt?.lineupId || e.lineupId || VORSCHAU_LINEUP_ID,
    saveId: alt?.saveId ?? "",
    seasonId: e.seasonId,
    matchdayId: e.matchdayId,
    teamId: e.teamId,
    status: alt?.status ?? "draft",
    createdAt: alt?.createdAt ?? "",
    updatedAt: alt?.updatedAt ?? "",
    entries,
    modifiers,
  };
  return {
    ...e.gameState,
    seasonState: {
      ...saison,
      lineupDrafts: [entwurf, ...entwuerfe.filter((d) => d !== alt)],
      formCardPlans: plaene.filter((p) => !eigenerPlan(p)),
    },
  };
}

/** Rechner für die aktuelle Auswahl; jedes Paar (Spieler, Platz) wird höchstens einmal gerechnet. */
export function baueEchteStaerke(e: EchteStaerkeEingabe): EchteStaerke {
  const gemerkt = new Map<string, ArenaWertAufschluesselung | null>();
  const verletzungsstand = { gesperrt: new Set<`${string}::${string}`>(), heuteVerletzt: new Set([...e.heuteVerletzt].map((id) => `${e.teamId}::${id}` as const)) };
  const rechne = (activePlayerId: string, slotKey: string): ArenaWertAufschluesselung | null => {
    const slot = e.slots.find((s) => s.key === slotKey);
    const playerId = e.spielerIdVon(activePlayerId);
    if (!slot || !playerId) return null;
    const werte = baueArenaWertJeSpieler({
      gameState: standMitSpielerAufPlatz(e, activePlayerId, slotKey),
      teamId: e.teamId,
      disciplineId: slot.disciplineId,
      matchdayId: e.matchdayId,
      verletzungsstand,
      mutatoren: e.mutatoren?.[slot.disciplineSide] ?? null,
      formMoral: e.formMoral,
      nurSpielerIds: new Set([playerId]),
      rolleFuer: () => {
        const rolle = e.rolleVon(slotKey);
        if (!rolle) return null;
        const skala = slot.disciplineId === "football" ? VORSTELLUNG_FOOTBALL_SLOT_SKALA : 1;
        const roh = e.attributeVon(activePlayerId);
        const attribute = roh ? attributeImMotor(roh, e.formMoral?.get(playerId)?.multiplier ?? 1, e.heuteVerletzt.has(playerId)) : null;
        return { label: rollenName(rolle.label), aufschlag: berechneSlotAufschlag(rolle, attribute, skala), skala };
      },
    });
    return werte.get(playerId) ?? null;
  };
  return (activePlayerId, slotKey) => {
    const schluessel = `${activePlayerId}|${slotKey}`;
    let wert = gemerkt.get(schluessel);
    if (wert === undefined) {
      try {
        wert = rechne(activePlayerId, slotKey);
      } catch {
        // Anzeige darf an einem unvollstaendigen Spielstand nie scheitern: dann ohne Zahl.
        wert = null;
      }
      gemerkt.set(schluessel, wert);
    }
    return wert;
  };
}
