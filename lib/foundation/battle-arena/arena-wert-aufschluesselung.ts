import type { GameState } from "@/lib/data/olyDataTypes";
import { kapitaensFormFuer } from "@/lib/morale/kapitaens-form";
import type { ArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import {
  arenaMutatorTreffer,
  kapitaenArenaZuschlagFuer,
  kapitaenArenaAnzeigeFuer,
  rechneArenaWert,
  type ArenaFormMoralEingang,
  type ArenaWertAufschluesselung,
} from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { disziplinAnzeigeName } from "@/lib/lineups/einsatzliste-platzkarte";
import { buildFormMoralMultipliers, isFormMoralEnabled } from "@/lib/morale/form-moral-modifikator";
import { kapitaenGleichFuer, kapitaenVerletzungHalbiert } from "@/lib/resolve/kapitaen-regel";
import { ausruestungWirkung } from "@/lib/ausruestung/ausruestung-wirkung";

/**
 * Darf die Verletzung DIESES Spieltags schon gezeigt werden? Erst, wenn die Einsatzliste des Teams steht (gesperrt oder gewertet) oder
 * der Wurf gebucht ist. Vorher haengt der Wurf noch an der Aufstellung (Erschoepfung nach dem Einsatz), und eine Anzeige wuerde ihn
 * verraten. Der Motor rechnet unabhaengig davon mit dem vollen Stand (`buildArenaTeam`).
 */
export function heuteVerletztSichtbar(
  gameState: GameState,
  verletzungsstand: ArenaVerletzungsstand | null | undefined,
  teamId: string,
  playerId: string,
  matchdayId: string | null | undefined,
): boolean {
  if (!matchdayId || !verletzungsstand?.heuteVerletzt.has(`${teamId}::${playerId}`)) return false;
  const gebucht = (gameState.seasonState?.injuryEvents ?? []).some(
    (e) => e.matchdayId === matchdayId && e.teamId === teamId && e.playerId === playerId && e.result === "injured",
  );
  if (gebucht) return true;
  const entwurf = (gameState.seasonState?.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.matchdayId === matchdayId);
  return entwurf?.status === "locked" || entwurf?.status === "resolved";
}

/** Namen aller heute Verletzten, die schon gezeigt werden duerfen (`heuteVerletztSichtbar`), fuer die Figur-Marke im Motor. */
export function sichtbarVerletzteNamen(
  gameState: GameState,
  verletzungsstand: ArenaVerletzungsstand | null | undefined,
  matchdayId: string | null | undefined,
): string[] {
  if (!verletzungsstand || verletzungsstand.heuteVerletzt.size === 0) return [];
  const nameVon = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  const namen: string[] = [];
  for (const key of verletzungsstand.heuteVerletzt) {
    const trenner = key.indexOf("::");
    const teamId = key.slice(0, trenner);
    const playerId = key.slice(trenner + 2);
    const name = nameVon.get(playerId);
    if (name && heuteVerletztSichtbar(gameState, verletzungsstand, teamId, playerId, matchdayId)) namen.push(name);
  }
  return namen.sort((a, b) => a.localeCompare(b, "de"));
}

/**
 * ARENA-WERT JE SPIELER AUS DEM SPIELSTAND (29.11., docs/design/verletzung-transparenz-28-11.md).
 *
 * Liest genau die Eingaben, aus denen die Adapter den Motor fuettern: Form + Moral wie `buildArenaTeam` (`buildFormMoralMultipliers`,
 * nur mit `isFormMoralEnabled()`), den Formkanal aus `buildArenaAufstellung` (gespeicherter Entwurf, Formkarte + Captain), die
 * Verletzung aus `ermittleArenaVerletzungsstand` und den Mutator-Wurf der Disziplin. Die Rechnung selbst steht in
 * `rechneArenaWert` (arena-wert-rechnung.ts). Ergebnis je Spieler des Entwurfs in dieser Disziplin.
 *
 * `verletzungZeigen: false` rechnet ohne die Verletzung dieses Spieltags (fuer Anzeigen vor dem Sperren der Einsatzliste: der Wurf
 * haengt an der Aufstellung und darf vorher nicht verraten werden). Die Sperre aus einem Vorspieltag bleibt davon unberuehrt.
 */
export function baueArenaWertJeSpieler(input: {
  gameState: GameState;
  teamId: string;
  disciplineId: string;
  matchdayId: string | null | undefined;
  verletzungsstand?: ArenaVerletzungsstand | null;
  mutatoren?: readonly string[] | null;
  verletzungZeigen?: boolean;
  /** Form-/Moral-Signale, wenn der Aufrufer die Regeln schon aus dem Spielkontext kennt (Browser); fehlt das Feld, gilt der Server-Schalter. */
  formMoral?: ReadonlyMap<string, ArenaFormMoralEingang> | null;
  /** Nur diese Spieler rechnen (Einsatzliste: ein Spieler auf einem Platz). */
  nurSpielerIds?: ReadonlySet<string> | null;
  /** Rollenpassung des Spielers auf seinem Platz (nur fuer die Anzeige „echte Stärke“). */
  rolleFuer?: (spielerId: string) => { label: string; aufschlag: number | null; skala?: number | null } | null;
}): Map<string, ArenaWertAufschluesselung> {
  const { gameState, teamId, disciplineId, matchdayId } = input;
  const ergebnis = new Map<string, ArenaWertAufschluesselung>();
  if (!matchdayId) return ergebnis;
  const entwurf = (gameState.seasonState?.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.matchdayId === matchdayId);
  if (!entwurf) return ergebnis;
  const zeigen = input.verletzungZeigen !== false;
  const stand = zeigen ? input.verletzungsstand ?? null : null;
  const aufstellung = buildArenaAufstellung(gameState, teamId, matchdayId, stand);
  const formMoral = input.formMoral !== undefined ? input.formMoral : isFormMoralEnabled() ? buildFormMoralMultipliers(gameState, teamId) : null;
  const disziplinName = disziplinAnzeigeName(disciplineId, (gameState.disciplines ?? []).find((d) => d.id === disciplineId)?.name ?? disciplineId);
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kaderzeile = new Map(gameState.rosters.map((z) => [z.id, z.playerId] as const));
  for (const eintrag of entwurf.entries) {
    if (eintrag.disciplineId !== disciplineId) continue;
    const spielerId = eintrag.activePlayerId ? kaderzeile.get(eintrag.activePlayerId) ?? eintrag.playerId : eintrag.playerId;
    if (input.nurSpielerIds && !input.nurSpielerIds.has(spielerId)) continue;
    const spieler = spielerVon.get(spielerId);
    const basis = spieler?.disciplineRatings?.[disciplineId];
    if (!spieler || typeof basis !== "number" || !Number.isFinite(basis)) continue;
    const platz = aufstellung[spieler.name];
    // Gesperrt (Vorspieltag) oder ohne Platz: tritt nicht an, kein Arena-Wert.
    if (!platz || platz.d !== disciplineId) continue;
    const heuteVerletzt = stand?.heuteVerletzt.has(`${teamId}::${spielerId}`) ?? false;
    const kapitaen =
      platz.form != null
        ? kapitaenArenaZuschlagFuer({ gameState, isCaptain: eintrag.isCaptain, eignung: basis, disciplineId, heuteVerletzt, matchdayId })
        : 0;
    const kapitaenAnzeige =
      platz.form != null
        ? kapitaenArenaAnzeigeFuer({ gameState, isCaptain: eintrag.isCaptain, eignung: basis, disciplineId, heuteVerletzt, matchdayId })
        : 0;
    const signal = formMoral?.get(spielerId) ?? null;
    // Ausruestung (Phase 2): dieselbe Funktion, die der Aufstellungs-Adapter in den Formkanal legt (gezeigt = gebucht).
    const ausruestung = platz.form != null && gameState.ausruestung
      ? ausruestungWirkung(gameState, teamId, spielerId, disciplineId, matchdayId, { verletzt: heuteVerletzt }).eignungDelta
      : 0;
    // Saison-Kapitaen (07.12.): dieselbe Funktion wie der Adapter (gezeigt = gebucht).
    const saisonKapitaen = platz.form != null ? kapitaensFormFuer(gameState, teamId, matchdayId, disciplineId, eintrag.disciplineSide as "d1" | "d2", spielerId) : 0;
    ergebnis.set(
      spielerId,
      rechneArenaWert({
        disciplineId,
        basis,
        formMoral: signal,
        heuteVerletzt,
        formkarte: platz.form != null ? platz.form - kapitaen - ausruestung - saisonKapitaen : 0,
        ausruestung,
        saisonKapitaen,
        kapitaen,
        kapitaenAnzeige,
        kapitaenHalbiert: heuteVerletzt && kapitaenVerletzungHalbiert(gameState),
        kapitaenGleich: kapitaenGleichFuer(gameState, matchdayId),
        mutatorTreffer: arenaMutatorTreffer(spieler, input.mutatoren),
        einsatz: platz.intensitaet ?? null,
        disziplinName,
        rolle: input.rolleFuer?.(spielerId) ?? null,
      }),
    );
  }
  return ergebnis;
}
