/**
 * NEID (Chris 31.12.: „ja neid und ggf. gehaltsforderungen!“, docs/regeln/menschen.md „Wann ein Gehalt zählt“).
 *
 * Verdient ein Schwaecherer weit mehr, als er selbst wert ist, sind Staerkere neidisch, die fair bezahlt sind: eine kleine Delle in der
 * Stimmung mit Grund, keine Forderung. Wer selbst unterbezahlt ist, kommt stattdessen mit dem Gehalt (Brief S91). Hoechstens zwei
 * Neidische je Ueberbezahltem und Saison. Alle Zahlen sind Vorschlaege und ungemessen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { eigeneForderungVon, GEHALT_WERT_TEIL, GEHALTS_BESCHWERDE } from "@/lib/morale/beschwerde-gehalt";
import { BESCHWERDE } from "@/lib/morale/beschwerde-vergleich";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const NEID = {
  punkte: -4,
  /** So viele Spieltage wirkt die Delle. */
  spieltage: 4,
  jeUeberbezahltem: 2,
  /** Jeder Klub wird alle so viele Spieltage geprueft, reihum (die Rechnung kostet je Spieler rund 15 ms). */
  reihum: 8,
} as const;

export type NeidEintrag = { seasonId: string; teamId: string; playerId: string; vergleichId: string; spieltag: number };

/** Die Moralzeilen eines Spielers (gezeigt = gebucht). Nach `NEID.spieltage` faellt die Zeile von selbst weg. */
export function neidZeilen(gameState: GameState, playerId: string, teamId: string) {
  const buch = gameState.seasonState.neidStimmungen;
  // Im Saisonende-Fenster (Verlaengerungen) wirkt kein Neid mehr.
  if (!buch?.length || gameState.gamePhase?.startsWith("season_end") || !menschenTeilAktiv(gameState, GEHALT_WERT_TEIL)) return [];
  const jetzt = (gameState.season.matchdayIds?.indexOf(gameState.matchdayState?.matchdayId ?? "") ?? -1) + 1;
  if (jetzt < 1) return [];
  const gehalt = (id: string) => gameState.rosters.find((r) => r.teamId === teamId && r.playerId === id && !r.leihe)?.salary;
  return buch
    .filter((e) => e.playerId === playerId && e.teamId === teamId && e.seasonId === gameState.season.id && jetzt - e.spieltag < NEID.spieltage)
    // Der Anlass muss noch da sein: der Mitspieler im Kader und weiter klar besser bezahlt.
    .filter((e) => (gehalt(e.vergleichId) ?? 0) >= (gehalt(e.playerId) ?? Infinity) * BESCHWERDE.gehaltFaktor)
    .map((e) => ({
      reasonId: "gehalt_neid",
      label: `Neidisch auf das Gehalt von ${gameState.players.find((p) => p.id === e.vergleichId)?.name ?? "einem Mitspieler"}`,
      wert: NEID.punkte,
    }));
}

/** Nach dem gewerteten Spieltag: die reihum faelligen Klubs pruefen. */
export function neidNachSpieltag(gameState: GameState, gewertet: number): GameState {
  if (!menschenTeilAktiv(gameState, GEHALT_WERT_TEIL) || gewertet < BESCHWERDE.abGewertet || gewertet >= (gameState.season.matchdayIds?.length ?? 0)) return gameState;
  const seasonId = gameState.season.id;
  const buch = (gameState.seasonState.neidStimmungen ?? []).filter((e) => e.seasonId === seasonId);
  const neu: NeidEintrag[] = [];
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  gameState.teams.forEach((team, index) => {
    if (index % NEID.reihum !== (gewertet - BESCHWERDE.abGewertet) % NEID.reihum) return;
    const kader = gameState.rosters
      .flatMap((r) => {
        const player = r.teamId === team.teamId && !r.leihe ? spieler.get(r.playerId) : undefined;
        return player ? [{ r, staerke: getPlayerRosterStrength(player, r) }] : [];
      })
      .sort((a, b) => b.staerke - a.staerke || a.r.playerId.localeCompare(b.r.playerId));
    for (const reich of kader) {
      const bisher = buch.filter((e) => e.teamId === team.teamId && e.vergleichId === reich.r.playerId);
      let frei = NEID.jeUeberbezahltem - bisher.length;
      // Nur Staerkere, die klar weniger bekommen; erst wenn es solche gibt, wird gerechnet.
      const kandidaten = kader.filter(
        (k) => k.staerke > reich.staerke && reich.r.salary >= k.r.salary * BESCHWERDE.gehaltFaktor && reich.r.salary - k.r.salary >= BESCHWERDE.gehaltBetrag && !bisher.some((e) => e.playerId === k.r.playerId) &&
          // Nie zwei Dellen zugleich.
          ![...buch, ...neu].some((e) => e.teamId === team.teamId && e.playerId === k.r.playerId && gewertet + 1 - e.spieltag < NEID.spieltage),
      );
      if (frei <= 0 || !kandidaten.length) continue;
      const wert = eigeneForderungVon(gameState, "neid", team.teamId, reich.r.playerId);
      if (wert == null || reich.r.salary <= wert * GEHALTS_BESCHWERDE.ueberbezahlt) continue;
      for (const k of kandidaten) {
        if (frei <= 0) break;
        const eigen = eigeneForderungVon(gameState, "neid", team.teamId, k.r.playerId);
        // Wer selbst unterbezahlt ist, fordert Geld statt nur neidisch zu sein.
        if (eigen == null || eigen >= Math.max(k.r.salary * (1 + GEHALTS_BESCHWERDE.mehrAnteil), k.r.salary + GEHALTS_BESCHWERDE.mehrBetrag)) continue;
        neu.push({ seasonId, teamId: team.teamId, playerId: k.r.playerId, vergleichId: reich.r.playerId, spieltag: gewertet + 1 });
        frei -= 1;
      }
    }
  });
  if (!neu.length) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, neidStimmungen: [...buch, ...neu] } };
}
