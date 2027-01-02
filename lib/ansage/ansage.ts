/**
 * ANSAGE VOR DEM SPIELTAG (27.12., Saison-Mockup Ansicht 3, Bauplan P8; Teil „ansage“ der Regel `menschenRegel`).
 *
 * Höchstens eine je Spieltag und Klub, freiwillig. Drei Vorschläge: eine der beiden Disziplinen „holen“ oder der Spieler, der
 * heute der Beste im Team ist. Klappt sie, steigt die Laune von Fans (`seasonState.arena[team].stimmung`) und Team (Moral),
 * sonst sinkt sie und der Arenabote berichtet. NIE Punkte oder Wertung.
 *
 * NICHT AUSNUTZBAR: wie mutig eine Ansage ist, sagt die Papierform aus dem Kaderstärke-Rang (öffentlich, dieselbe Regel wie
 * „Favorit / Außenseiter“ im Spielplan). Eine Favoriten-Ansage bringt fast nichts. Die Wahl ist zu, sobald der Manager die Arena
 * öffnet oder ein Ergebnis steht. Rein, ohne Zufall (die KI würfelt nicht, sie rechnet aus Saison, Spieltag und Klub).
 */
import { istReinerKiKlub } from "@/lib/ai/ki-delegierte-transfers";
import type { AnsageEintrag, AnsageMut, GameState } from "@/lib/data/olyDataTypes";
import { bucheMoral } from "@/lib/ereignisse/anwenden";
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { gebuchteSiegPunkte } from "@/lib/foundation/siegpunkte-je-einsatz";
import { erwartungDuell, erwartungPod } from "@/lib/foundation/spielplan-prognose";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { mitGmBericht } from "@/lib/foundation/gm-bericht";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { staffelGrossAktivFuer } from "@/lib/resolve/staffel-format";
import { getSpieltagsGegnerFuerTeam, type SpieltagsGegnerSlot } from "@/lib/season/mini-dm-pod-schedule";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { getLeagueOf } from "@/lib/season/league-split";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

export type AnsageErgebnis = "geklappt" | "schief" | "ohne";

/**
 * Was eine Ansage bringt und kostet. `fans` = Punkte auf die Fan-Stimmung (0 bis 100, ein Sieg am Spieltag sind bis 4),
 * `team` = Moral je Spieler (ein Derby sind 2). Gemessen am 27.12. am laufenden Spiel (Ränge gegen gebuchte Ergebnisse):
 * Favorit holt 79 %, knapp 45 %, Außenseiter 16 %; der stärkste eigene Spieler ist in 44 % der Beste.
 */
export const ANSAGE_EINSATZ: Record<AnsageMut, { fans: number; team: number; fansSchief: number; teamSchief: number }> = {
  sicher: { fans: 1, team: 0, fansSchief: -3, teamSchief: -1 },
  offen: { fans: 3, team: 1, fansSchief: -3, teamSchief: -1 },
  mutig: { fans: 6, team: 3, fansSchief: -4, teamSchief: -2 },
};

export const ANSAGE_MUT_WORT: Record<AnsageMut, string> = { sicher: "Favorit", offen: "offen", mutig: "Außenseiter" };

const STAFFEL = "staffel";

export type AnsageVorschlag = {
  schluessel: string;
  art: "disziplin" | "spieler";
  disciplineId?: string;
  playerId?: string;
  titel: string;
  unter: string;
  mut: AnsageMut;
  /** Wort unter dem Vorschlag: „Favorit“, „offen“, „Außenseiter“, beim Spieler „gewagt“. */
  mutWort: string;
};

export function ansageTeilAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return menschenTeilAktiv(gameState, "ansage", matchdayId) && kalenderFuer(gameState) != null;
}

/** Steht an diesem Spieltag schon ein Ergebnis? Dann ist es für jede Ansage zu spät. */
export function ergebnisseStehen(gameState: GameState, matchdayId: string): boolean {
  const seasonId = gameState.season.id;
  const ids = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === seasonId && r.matchdayId === matchdayId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  return ids.size > 0 && (gameState.seasonState.disciplineResults ?? []).some((r) => ids.has(r.matchdayResultId));
}

export function ansageEintraege(gameState: GameState): AnsageEintrag[] {
  return (gameState.seasonState.ansagen ?? []).filter((e) => e.seasonId === gameState.season.id);
}

export function ansageVon(gameState: GameState, teamId: string, matchdayId: string): AnsageEintrag | null {
  return ansageEintraege(gameState).find((e) => e.teamId === teamId && e.matchdayId === matchdayId) ?? null;
}

/** Darf für den laufenden Spieltag noch (um)entschieden werden? */
export function ansageOffen(gameState: GameState, teamId: string, matchdayId = gameState.matchdayState?.matchdayId): boolean {
  if (!matchdayId || !ansageTeilAktiv(gameState, matchdayId)) return false;
  if (matchdayId !== gameState.matchdayState?.matchdayId || !gameState.season.matchdayIds.includes(matchdayId)) return false;
  if (gameState.seasonState.menschenGebucht?.includes(`${gameState.seasonState.seasonId}:${matchdayId}`)) return false;
  return !ergebnisseStehen(gameState, matchdayId) && !ansageVon(gameState, teamId, matchdayId)?.zu;
}

/* ------------------------------------------------------------------ Papierform */

const RANG_MEMO = new WeakMap<object, Map<string, number>>();

/** Kaderstärke-Rang je Disziplin in der eigenen Liga (`disciplineId|teamId`), wie „Favorit / Außenseiter“ im Spielplan. */
function staerkeRaenge(gameState: GameState): Map<string, number> {
  const gemerkt = RANG_MEMO.get(gameState.rosters);
  if (gemerkt) return gemerkt;
  const zeilen = new Map(
    buildTeamDisciplineRankRowsFromGameState(gameState, gameState.disciplines, "combined").map((z) => [z.teamId, z.scorePack.disciplines] as const),
  );
  const ligen = new Map<string, string[]>();
  for (const t of gameState.teams) {
    const liga = String(getLeagueOf(gameState, t.teamId) ?? "");
    (ligen.get(liga) ?? ligen.set(liga, []).get(liga)!).push(t.teamId);
  }
  const aus = new Map<string, number>();
  for (const teams of ligen.values()) {
    for (const d of gameState.disciplines) {
      const sortiert = teams.map((id) => ({ id, wert: zeilen.get(id)?.[d.id] ?? 0 })).sort((a, b) => b.wert - a.wert || a.id.localeCompare(b.id));
      sortiert.forEach((e, i) => aus.set(`${d.id}|${e.id}`, i + 1));
    }
  }
  RANG_MEMO.set(gameState.rosters, aus);
  return aus;
}

function mutFuer(gameState: GameState, teamId: string, matchdayId: string, slot: SpieltagsGegnerSlot): AnsageMut {
  if (slot.disciplineId === STAFFEL && staffelGrossAktivFuer(gameState, matchdayId)) return "mutig";
  const raenge = staerkeRaenge(gameState);
  const rang = (id: string) => raenge.get(`${slot.disciplineId}|${id}`);
  if (slot.art === "pod") return erwartungPod(rang(teamId), slot.gegnerTeamIds.map(rang)).platz === 1 ? "offen" : "mutig";
  const gegner = slot.gegnerTeamIds[0];
  const urteil = erwartungDuell(rang(teamId), gegner ? rang(gegner) : undefined, 2).urteil;
  return urteil === "sieg" ? "sicher" : urteil === "nieder" ? "mutig" : "offen";
}

/* ------------------------------------------------------------------ Vorschläge */

const verletzteIds = (gameState: GameState) =>
  new Set((gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId));

/** Der stärkste gesunde eigene Spieler in einer der beiden Disziplinen des Tages (nur eigenes Wissen). */
function held(gameState: GameState, teamId: string, disziplinIds: string[]): string | null {
  const verletzt = verletzteIds(gameState);
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  let beste: { id: string; wert: number } | null = null;
  for (const r of gameState.rosters) {
    if (r.teamId !== teamId || verletzt.has(r.playerId)) continue;
    const p = spieler.get(r.playerId);
    if (!p) continue;
    const wert = Math.max(...disziplinIds.map((d) => p.disciplineRatings?.[d] ?? 0));
    if (!beste || wert > beste.wert || (wert === beste.wert && p.id < beste.id)) beste = { id: p.id, wert };
  }
  return beste?.id ?? null;
}

/** Die drei Vorschläge des Spieltags, für Anzeige und Buchung dieselben. */
export function ansageVorschlaege(gameState: GameState, teamId: string, matchdayId: string, saveId?: string | null): AnsageVorschlag[] {
  const slots = getSpieltagsGegnerFuerTeam(gameState, teamId, matchdayId, { saveId });
  const plan = getSeasonDisciplineScheduleEntry(gameState, matchdayId, { saveId });
  const aus: AnsageVorschlag[] = slots.map((slot) => {
    const eintrag = [plan?.discipline1, plan?.discipline2].find((d) => d?.disciplineId === slot.disciplineId);
    const plaetze = eintrag?.playerCount ?? null;
    // Derselbe Siegwert wie Startseite und Wertung (02.01.: Große Staffel zeigte hier „2 Punkte“, dort „Sieg zählt 5“).
    const punkte = gebuchteSiegPunkte(gameState, matchdayId, slot.disciplineId, plaetze);
    const mut = mutFuer(gameState, teamId, matchdayId, slot);
    return {
      schluessel: `disziplin:${slot.disciplineId}`,
      art: "disziplin",
      disciplineId: slot.disciplineId,
      titel: `Heute holen wir ${slot.displayName}`,
      unter: [plaetze != null ? `${plaetze} Plätze` : null, `${punkte} Punkte`].filter(Boolean).join(", "),
      mut,
      mutWort: ANSAGE_MUT_WORT[mut],
    };
  });
  const playerId = held(gameState, teamId, slots.map((s) => s.disciplineId));
  const spieler = playerId ? gameState.players.find((p) => p.id === playerId) : null;
  if (spieler && slots.length > 0) {
    aus.push({
      schluessel: `spieler:${spieler.id}`,
      art: "spieler",
      playerId: spieler.id,
      titel: `${spieler.name} ist heute der Beste im Team`,
      unter: "Zählt nur, wenn aufgestellt",
      mut: "offen",
      mutWort: "offen",
    });
  }
  return aus;
}

/* ------------------------------------------------------------------ Wählen */

export type AnsageWahl =
  | { art: "nichts" }
  | { art: "disziplin"; disciplineId: string; mut: AnsageMut }
  | { art: "spieler"; playerId: string; mut: AnsageMut };

export type AnsageSetzen = { ok: true; gameState: GameState } | { ok: false; fehler: "zu" | "kein_vorschlag" | "lage_geaendert" | "nicht_in_diesem_spiel"; meldung: string };

function schreibe(gameState: GameState, eintrag: AnsageEintrag): GameState {
  const andere = ansageEintraege(gameState).filter((e) => !(e.teamId === eintrag.teamId && e.matchdayId === eintrag.matchdayId));
  return { ...gameState, seasonState: { ...gameState.seasonState, ansagen: [...andere, eintrag] } };
}

/** Wahl eines Managers. `mut` ist, was er gesehen hat: weicht die Rechnung ab, wird nicht gebucht (gezeigt = gebucht). */
export function setzeAnsage(gameState: GameState, input: { teamId: string; matchdayId: string; wahl: AnsageWahl; saveId?: string | null }): AnsageSetzen {
  const { teamId, matchdayId, wahl } = input;
  if (!ansageTeilAktiv(gameState, matchdayId)) return { ok: false, fehler: "nicht_in_diesem_spiel", meldung: "Ansagen gibt es in diesem Spiel nicht." };
  if (!ansageOffen(gameState, teamId, matchdayId)) return { ok: false, fehler: "zu", meldung: "Für diesen Spieltag ist die Ansage zu." };
  const basis = { seasonId: gameState.season.id, matchdayId, teamId };
  if (wahl.art === "nichts") return { ok: true, gameState: schreibe(gameState, { ...basis, art: "nichts" }) };
  const id = wahl.art === "disziplin" ? wahl.disciplineId : wahl.playerId;
  const vorschlag = ansageVorschlaege(gameState, teamId, matchdayId, input.saveId).find((v) => v.schluessel === `${wahl.art}:${id}`);
  if (!vorschlag) return { ok: false, fehler: "kein_vorschlag", meldung: "Diese Ansage passt heute nicht mehr." };
  if (vorschlag.mut !== wahl.mut) return { ok: false, fehler: "lage_geaendert", meldung: "Die Lage hat sich geändert, schau noch einmal hin." };
  const eintrag: AnsageEintrag =
    wahl.art === "disziplin"
      ? { ...basis, art: "disziplin", disciplineId: wahl.disciplineId, mut: vorschlag.mut }
      : { ...basis, art: "spieler", playerId: wahl.playerId, mut: vorschlag.mut };
  return { ok: true, gameState: schreibe(gameState, eintrag) };
}

/** Wer die Arena öffnet, hat gewählt: ab jetzt ändert sich nichts mehr. Ohne offene Wahl dieselbe Referenz. */
export function schliesseAnsage(gameState: GameState, teamId: string, matchdayId = gameState.matchdayState?.matchdayId): GameState {
  if (!matchdayId || !ansageTeilAktiv(gameState, matchdayId) || matchdayId !== gameState.matchdayState?.matchdayId) return gameState;
  const bisher = ansageVon(gameState, teamId, matchdayId);
  if (bisher?.zu) return gameState;
  return schreibe(gameState, { ...(bisher ?? { seasonId: gameState.season.id, matchdayId, teamId, art: "nichts" }), zu: true });
}

/* ------------------------------------------------------------------ KI */

function saat(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const MUT_STUFE: Record<AnsageMut, number> = { sicher: 0, offen: 1, mutig: 2 };

/**
 * KI-Manager machen auch Ansagen, sparsam (etwa jeder achte Spieltag) und nach Charakter: wer die Kurve sucht (Beliebtheit,
 * Ehrgeiz), sagt oft und groß an; wer auf Ruhe aus ist (Harmonie), selten und vorsichtig. Für Menschen nur, wenn sie den Bereich abgegeben haben.
 */
export function kiAnsagen(gameState: GameState, matchdayId: string, saveId?: string | null): GameState {
  if (!ansageTeilAktiv(gameState, matchdayId) || ergebnisseStehen(gameState, matchdayId)) return gameState;
  let stand = gameState;
  for (const { teamId } of gameState.teams) {
    // Seit 31.12. auch fuer Menschen, die „Kabine, Presse und Briefe“ abgegeben haben: dann sagt ihr eigener GM an.
    const abgegeben = !istReinerKiKlub(gameState, teamId) && isBereichDelegiert(getTeamControlSettings(gameState, teamId), "ereignisse");
    if ((!istReinerKiKlub(gameState, teamId) && !abgegeben) || ansageVon(stand, teamId, matchdayId)) continue;
    const gm = getTeamGeneralManager(gameState, teamId)?.profile;
    const laut = gm?.popularity ?? 5;
    const ehrgeiz = gm?.ambition ?? 5;
    const wurf = saat(`ansage|${gameState.season.id}|${matchdayId}|${teamId}`);
    if (wurf % 100 >= 2 + laut + Math.max(0, ehrgeiz - 5)) continue;
    const vorschlaege = ansageVorschlaege(stand, teamId, matchdayId, saveId);
    // Die Manager-Werte liegen meist zwischen 5 und 10: den großen Satz wagen nur die ganz Lauten.
    const ziel = laut >= 8.5 && ehrgeiz >= 8 ? 2 : (gm?.harmony ?? 5) >= 7 || laut < 6 ? 0 : 1;
    const wahl = [...vorschlaege].sort(
      (a, b) => Math.abs(MUT_STUFE[a.mut] - ziel) - Math.abs(MUT_STUFE[b.mut] - ziel) || (saat(`${wurf}|${a.schluessel}`) % 97) - (saat(`${wurf}|${b.schluessel}`) % 97),
    )[0];
    if (!wahl) continue;
    stand = schreibe(stand, {
      seasonId: gameState.season.id,
      matchdayId,
      teamId,
      art: wahl.art,
      ...(wahl.disciplineId ? { disciplineId: wahl.disciplineId } : {}),
      ...(wahl.playerId ? { playerId: wahl.playerId } : {}),
      mut: wahl.mut,
    });
    if (abgegeben) {
      stand = mitGmBericht(stand, { teamId, matchdayId, art: "ansage", schluessel: "ansage", playerId: wahl.playerId ?? null, titel: "Dein GM hat eine Ansage gemacht", text: `${wahl.titel} (${wahl.mutWort}).` });
    }
  }
  return stand;
}

/* ------------------------------------------------------------------ Auswerten */

/** Hat es geklappt? `null`, solange der Spieltag nicht gewertet ist oder nichts angesagt wurde. Zeitung und Buchung lesen dieselbe Funktion. */
export function ansageErgebnis(gameState: GameState, e: AnsageEintrag): AnsageErgebnis | null {
  if (e.art === "nichts") return null;
  if (e.ergebnis) return e.ergebnis;
  const wertungen = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === e.seasonId && r.matchdayId === e.matchdayId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  const zeilen = (gameState.seasonState.disciplineResults ?? []).filter((r) => wertungen.has(r.matchdayResultId));
  if (zeilen.length === 0) return null;

  if (e.art === "spieler") {
    if (!gameState.rosters.some((r) => r.teamId === e.teamId && r.playerId === e.playerId)) return "ohne";
    const pp = new Map<string, number>();
    for (const p of buildSeasonPointsLedger(gameState, e.seasonId).pointEntries) {
      if (p.teamId === e.teamId && p.matchdayId === e.matchdayId) pp.set(p.playerId, (pp.get(p.playerId) ?? 0) + p.points);
    }
    if (pp.size === 0) return "ohne";
    const eigene = pp.get(e.playerId!) ?? 0;
    return eigene > 0 && eigene >= Math.max(...pp.values()) - 1e-9 ? "geklappt" : "schief";
  }

  const eigene = zeilen.find((r) => r.teamId === e.teamId && r.disciplineId === e.disciplineId);
  if (!eigene) return "ohne";
  const meine = eigene.teamPoints ?? 0;
  if (e.disciplineId === STAFFEL && staffelGrossAktivFuer(gameState, e.matchdayId)) {
    const liga = getLeagueOf(gameState, e.teamId);
    const beste = Math.max(...zeilen.filter((r) => r.disciplineId === e.disciplineId && getLeagueOf(gameState, r.teamId) === liga).map((r) => r.teamPoints ?? 0));
    return meine >= beste ? "geklappt" : "schief";
  }
  const gegner = eigene.opponentTeamId ? zeilen.find((r) => r.teamId === eigene.opponentTeamId && r.disciplineId === e.disciplineId) : null;
  if (gegner) return meine > (gegner.teamPoints ?? 0) ? "geklappt" : meine < (gegner.teamPoints ?? 0) ? "schief" : "ohne";
  // Vierergruppe: gewonnen heißt Platz 1 (die Siegpunkte der Disziplin).
  const plan = getSeasonDisciplineScheduleEntry(gameState, e.matchdayId);
  const plaetze = [plan?.discipline1, plan?.discipline2].find((d) => d?.disciplineId === e.disciplineId)?.playerCount ?? null;
  return meine >= siegPunkteFuer(gameState, e.matchdayId, plaetze) ? "geklappt" : "schief";
}

/** Was ein Ausgang bringt bzw. kostet (vor dem Klick dieselbe Tabelle). */
export function ansageFolge(mut: AnsageMut, ergebnis: AnsageErgebnis): { fans: number; team: number } {
  const e = ANSAGE_EINSATZ[mut];
  return ergebnis === "geklappt" ? { fans: e.fans, team: e.team } : ergebnis === "schief" ? { fans: e.fansSchief, team: e.teamSchief } : { fans: 0, team: 0 };
}

/** Bucht die Ansagen eines gewerteten Spieltags (Fan-Stimmung und Moral des Kaders). Jede nur einmal. */
export function bucheAnsagen(gameState: GameState, matchdayId: string): GameState {
  let stand = gameState;
  for (const e of ansageEintraege(gameState)) {
    if (e.matchdayId !== matchdayId || e.art === "nichts" || e.ergebnis || !e.mut) continue;
    const ergebnis = ansageErgebnis(gameState, e);
    if (!ergebnis) continue;
    const folge = ansageFolge(e.mut, ergebnis);
    const arena = stand.seasonState.arena?.[e.teamId];
    let fans = 0;
    if (arena && folge.fans) {
      const neu = Math.min(100, Math.max(0, arena.stimmung + folge.fans));
      fans = Math.round((neu - arena.stimmung) * 10) / 10;
      stand = { ...stand, seasonState: { ...stand.seasonState, arena: { ...stand.seasonState.arena, [e.teamId]: { ...arena, stimmung: neu } } } };
    }
    if (folge.team) stand = bucheMoral(stand, stand.rosters.filter((r) => r.teamId === e.teamId).map((r) => r.playerId), folge.team);
    stand = schreibe(stand, { ...e, ergebnis, fans, team: folge.team });
  }
  return stand;
}
