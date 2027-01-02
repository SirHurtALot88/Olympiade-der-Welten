/**
 * SCHÜTZENHILFE (Klubgespräch S2, Stempel `klubPaket`, Doku `docs/regeln/klub-gespraech.md`): ein Klub verspricht, an einem Spieltag seine beste
 * freie Formkarte gegen den Rivalen des anderen zu legen. Die KI hält das über die Formkarten-Wahl ein, ein Mensch legt sie selbst.
 * Wer nach dem gewerteten Spieltag keine Karte dieses Wertes auf der Seite hat, auf der der Rivale stand, hat sein Wort gebrochen. Rein.
 */
import type { GameState, GespraechPosten, KlubAbmachung } from "@/lib/data/olyDataTypes";
import { klubStufe, klubWert } from "@/lib/klub/klub-beziehung";
import { klubHandelVon } from "@/lib/klub/klub-handel-lesen";
import { getTeamFormCardOptions, resolveEffectiveLineupModifiers } from "@/lib/lineups/legacy-lineup-modifiers";
import type { LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import { buildTeamRivalryLedger, getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import { ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { getSpieltagsGegnerFuerTeam } from "@/lib/season/mini-dm-pod-schedule";

/** Wie viele Spieltage im Voraus man Schützenhilfe verabreden kann; höchstens so viele Ziele stehen zur Wahl. `@stellschraube` */
export const SCHUETZENHILFE = { vorausSpieltage: 6, ziele: 3 } as const;

export type SchuetzenhilfePosten = Extract<GespraechPosten, { art: "schuetzenhilfe" }>;

const SEITEN = ["d1", "d2"] as const;

/** Wen dieser Klub als Rivalen sieht: Rivalität, Feindschaft oder ein Tabellennachbar (höchstens zwei Plätze entfernt) in derselben Liga. */
export function rivalenVon(gameState: GameState, teamId: string): Set<string> {
  const rivalen = new Set<string>();
  for (const e of buildTeamRivalryLedger(gameState)) {
    if (e.teamAId === teamId) rivalen.add(e.teamBId);
    if (e.teamBId === teamId) rivalen.add(e.teamAId);
  }
  const ligen = ligaZuordnungDerSaison(gameState);
  const liga = ligen?.[teamId] ?? "alle";
  const ids = gameState.teams.map((t) => t.teamId).filter((id) => (ligen?.[id] ?? "alle") === liga);
  for (const id of ids) {
    const stufe = klubStufe(klubWert(gameState, teamId, id));
    if (id !== teamId && ((getTeamRelationship(teamId, id)?.value ?? 0) <= -4 || stufe === "verfeindet" || stufe === "angespannt")) rivalen.add(id);
  }
  const punkte = (id: string) => gameState.seasonState.standings?.[id]?.points ?? 0;
  if (ids.some((id) => punkte(id) > 0)) {
    const tabelle = [...ids].sort((a, b) => punkte(b) - punkte(a) || a.localeCompare(b));
    const platz = tabelle.indexOf(teamId);
    for (const id of tabelle.slice(Math.max(0, platz - 2), platz + 3)) if (id !== teamId) rivalen.add(id);
  }
  rivalen.delete(teamId);
  return rivalen;
}

export function istSpieltagGewertet(gameState: GameState, matchdayId: string): boolean {
  return (gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === gameState.season.id && r.matchdayId === matchdayId);
}

export function spieltagNummer(gameState: GameState, matchdayId: string): number {
  return (gameState.season.matchdayIds ?? []).indexOf(matchdayId) + 1;
}

/** Hat `geber` für diesen Spieltag schon ein Wort gegeben? Höchstens eines je Klub und Spieltag. */
export function versprechenAm(gameState: GameState, geber: string, matchdayId: string): KlubAbmachung | null {
  return (
    klubHandelVon(gameState).abmachungen.find((a) => a.art === "schuetzenhilfe" && a.status === "laeuft" && a.geberTeamId === geber && a.matchdayId === matchdayId && a.seasonNr === saisonZahl(gameState)) ?? null
  );
}

const saisonZahl = (gameState: GameState) => Number(/(\d+)$/.exec(gameState.season.id)?.[1] ?? 1) || 1;

/** Gegen wen und wann `geber` dem `nehmer` helfen kann: je Rivale der nächste Spieltag, an dem der Geber gegen ihn antritt. */
export function schuetzenhilfeZiele(gameState: GameState, geber: string, nehmer: string): SchuetzenhilfePosten[] {
  const rivalen = rivalenVon(gameState, nehmer);
  rivalen.delete(geber);
  const tage = gameState.season.matchdayIds ?? [];
  const ab = Math.max(0, tage.indexOf(gameState.matchdayState?.matchdayId ?? ""));
  const ziele: SchuetzenhilfePosten[] = [];
  for (const matchdayId of tage.slice(ab, ab + SCHUETZENHILFE.vorausSpieltage)) {
    if (ziele.length >= SCHUETZENHILFE.ziele) break;
    if (istSpieltagGewertet(gameState, matchdayId) || versprechenAm(gameState, geber, matchdayId)) continue;
    const gegner = getSpieltagsGegnerFuerTeam(gameState, geber, matchdayId).flatMap((s) => s.gegnerTeamIds);
    for (const id of gegner) {
      if (!rivalen.has(id) || ziele.length >= SCHUETZENHILFE.ziele) continue;
      rivalen.delete(id);
      ziele.push({ art: "schuetzenhilfe", matchdayId, rivaleTeamId: id });
      break;
    }
  }
  return ziele;
}

/** Auf welcher Seite des Spieltags steht `geber` gegen diesen Rivalen? */
function seiteGegen(gameState: GameState, geber: string, matchdayId: string, rivale: string): "d1" | "d2" | null {
  return getSpieltagsGegnerFuerTeam(gameState, geber, matchdayId).find((s) => s.gegnerTeamIds.includes(rivale))?.disciplineSide ?? null;
}

/** Die freien Pluskarten des Gebers an diesem Spieltag (frei = in keiner Aufstellung eines anderen Spieltags). */
function freiePluskarten(gameState: GameState, geber: string, matchdayId: string) {
  const eigene = (gameState.seasonState.lineupDrafts ?? []).find((d) => d.teamId === geber && d.matchdayId === matchdayId && d.seasonId === gameState.season.id);
  return getTeamFormCardOptions({ gameState, seasonId: gameState.season.id, teamId: geber, lineupId: eigene?.lineupId ?? null }).filter((k) => k.value > 0 && !k.isUsed);
}

/** `null` = noch nicht gewertet. Wahr auch, wenn der Geber gar keine Pluskarte mehr hatte. */
export function wortGehalten(gameState: GameState, a: KlubAbmachung): boolean | null {
  if (!a.matchdayId || !a.rivaleTeamId || !istSpieltagGewertet(gameState, a.matchdayId)) return null;
  const seite = seiteGegen(gameState, a.geberTeamId, a.matchdayId, a.rivaleTeamId);
  if (!seite) return true;
  const frei = freiePluskarten(gameState, a.geberTeamId, a.matchdayId);
  if (!frei.length) return true;
  const beste = Math.max(...frei.map((k) => k.value));
  const entwurf = (gameState.seasonState.lineupDrafts ?? []).find((d) => d.teamId === a.geberTeamId && d.matchdayId === a.matchdayId && d.seasonId === gameState.season.id);
  const m = resolveEffectiveLineupModifiers({
    modifiers: entwurf?.modifiers,
    formCardPlans: gameState.seasonState.formCardPlans,
    seasonId: gameState.season.id,
    teamId: a.geberTeamId,
    matchdayId: a.matchdayId,
  });
  const gelegt = [m[seite].primaryFormCardId, m[seite].secondaryFormCardId];
  return frei.some((k) => k.value === beste && gelegt.includes(k.id));
}

/** KI (und delegierte Aufstellung): die beste freie Pluskarte auf die Seite mit dem Rivalen. Ändert `modifiers` an Ort und Stelle. */
export function legeSchuetzenhilfeKarte(
  gameState: GameState,
  teamId: string,
  matchdayId: string,
  karten: ReadonlyArray<{ id: string; value: number; isUsed: boolean }>,
  modifiers: LineupDraftModifiers,
): void {
  const a = versprechenAm(gameState, teamId, matchdayId);
  if (!a?.rivaleTeamId) return;
  const seite = seiteGegen(gameState, teamId, matchdayId, a.rivaleTeamId);
  if (!seite) return;
  const beste = karten.filter((k) => !k.isUsed && k.value > 0).sort((x, y) => y.value - x.value || x.id.localeCompare(y.id))[0];
  if (!beste) return;
  const schon = [modifiers[seite].primaryFormCardId, modifiers[seite].secondaryFormCardId];
  if (schon.includes(beste.id)) return;
  // Lag sie auf der anderen Seite, dort wegnehmen; die bisherige Hauptkarte rückt auf den zweiten Platz.
  for (const s of SEITEN) {
    if (modifiers[s].primaryFormCardId === beste.id) modifiers[s].primaryFormCardId = null;
    if (modifiers[s].secondaryFormCardId === beste.id) modifiers[s].secondaryFormCardId = null;
  }
  modifiers[seite].secondaryFormCardId = modifiers[seite].primaryFormCardId ?? modifiers[seite].secondaryFormCardId;
  modifiers[seite].primaryFormCardId = beste.id;
}
