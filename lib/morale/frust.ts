/**
 * STREIT IM EIGENEN TEAM, DIE FOLGEN NACH DEM SPIEL (27.12., Menschen-Teil "frust"; Motor `arena-engine/20-09`, Doku `docs/regeln/dirty-sport.md`).
 *
 * Chris: „wenn jemand gut spielt, aber der Rest vom Team nicht gut spielt … oder dass man deswegen sogar Beef mit den eigenen Teamkollegen hat.“
 *
 * Die Arena zeigt den Ausraster und meldet ihn als Begegnung (`lib/beziehungen/begegnungen.ts`). Die Beziehung bucht die vorhandene Stelle
 * (`bucheBeziehungenNachSpieltag`); hier entsteht nur das Buch `seasonState.frustBuch`, aus dem die Moral (verblassend, wie beim Derby),
 * der Kabinen-Brief T32 und die Zeitung lesen. Ohne die Regel bleibt der Spielstand dieselbe Referenz.
 */
import type { FrustEintrag, GameState } from "@/lib/data/olyDataTypes";
import { istEchteNaehe, leseBegegnungen } from "@/lib/beziehungen/begegnungen";
import { aktuellerSpieltag } from "@/lib/ereignisse/buch";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

/** STARTWERTE. Punkte auf den Moralwert (0..100). */
export const FRUST_MORAL = Object.freeze({
  angeschrien: -2,
  gerempelt: -3,
  /** Wer losgeht, weil er alles allein machen muss, traegt den Aerger mit nach Hause. */
  alleinMachen: -2,
  aufgerichtet: 1,
  /** So viele Spieltage klingt es nach (linear verblassend). */
  dauer: 4,
});

type Quelle = {
  disciplinePreviews: ReadonlyArray<{ disciplineSide: "d1" | "d2"; disciplineId: string; begegnungen?: unknown }>;
};

function moralVon(art: FrustEintrag["art"], grund: string | undefined): { moralAkteur: number; moralZiel: number } {
  if (art === "aufgerichtet") return { moralAkteur: 0, moralZiel: FRUST_MORAL.aufgerichtet };
  return {
    moralAkteur: grund === "allein" ? FRUST_MORAL.alleinMachen : 0,
    moralZiel: art === "eigenrempler" ? FRUST_MORAL.gerempelt : FRUST_MORAL.angeschrien,
  };
}

/** Haengt die Streits dieses Spieltags an das Buch. Idempotent je Spieltag und Disziplin; das Buch haelt nur die laufende Saison. */
export function bucheFrustNachSpieltag(
  gameState: GameState,
  quelle: Quelle,
  matchdayId: string,
  seiten: ReadonlyArray<"d1" | "d2">,
): GameState {
  const zeilen = quelle.disciplinePreviews.filter((d) => seiten.includes(d.disciplineSide) && leseBegegnungen(d.begegnungen).length > 0);
  if (zeilen.length === 0 || !menschenTeilAktiv(gameState, "frust", matchdayId)) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  const buch = (gameState.seasonState.frustBuch ?? []).filter((e) => e.seasonId === seasonId);
  const gebucht = new Set(buch.map((e) => `${e.matchdayId}|${e.disciplineId}`));
  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId]));
  const neu: FrustEintrag[] = [];
  for (const zeile of zeilen) {
    if (gebucht.has(`${matchdayId}|${zeile.disciplineId}`)) continue;
    for (const b of leseBegegnungen(zeile.begegnungen)) {
      if (b.art !== "angebruellt" && b.art !== "eigenrempler" && b.art !== "aufgerichtet") continue;
      const teamId = b.akteurTeamId ?? teamVon.get(b.akteurId);
      if (!teamId || !istEchteNaehe(b, zeile.disciplineId)) continue;
      neu.push({
        seasonId,
        matchdayId,
        disciplineId: zeile.disciplineId,
        teamId,
        akteurId: b.akteurId,
        zielId: b.zielId,
        art: b.art,
        ...(b.grund ? { grund: b.grund } : {}),
        ...moralVon(b.art, b.grund ?? undefined),
      });
    }
  }
  if (neu.length === 0) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, frustBuch: [...buch, ...neu] } };
}

/** Aktueller Moral-Nachhall der Streits eines Spielers in dieser Saison (linear verblassend), getrennt nach dem, was er zu hoeren bekam und was er selbst anfing. */
export function frustMoralPunkte(gameState: GameState, playerId: string): { punkte: number; allein: number } {
  const leer = { punkte: 0, allein: 0 };
  const buch = gameState.seasonState.frustBuch;
  if (!buch?.length || !menschenTeilAktiv(gameState, "frust")) return leer;
  const seasonId = gameState.seasonState.seasonId;
  const ids = gameState.season?.matchdayIds ?? [];
  const heute = aktuellerSpieltag(gameState);
  let punkte = 0;
  let allein = 0;
  for (const e of buch) {
    if (e.seasonId !== seasonId || (e.akteurId !== playerId && e.zielId !== playerId)) continue;
    const alter = Math.max(0, heute - (ids.indexOf(e.matchdayId) + 2));
    if (alter >= FRUST_MORAL.dauer) continue;
    const anteil = 1 - alter / FRUST_MORAL.dauer;
    if (e.zielId === playerId) punkte += e.moralZiel * anteil;
    else allein += e.moralAkteur * anteil;
  }
  return { punkte: Math.round(punkte * 10) / 10, allein: Math.round(allein * 10) / 10 };
}
