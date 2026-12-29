/**
 * KARRIEREENDE DURCH SCHWERE VERLETZUNG, BESCHEID SAGEN (29.12., `karriere-aus.ts`; Regel docs/regeln/karriere-ende.md):
 * Brief an den eigenen Klub, offene Versprechen an den Spieler entfallen (kein Wortbruch), Freunde im Kader trifft es sofort.
 * Ton ernst und knapp. Rein und idempotent (`verletzung.gemeldet`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { karriereBericht } from "@/lib/alter/karriere-vorzeichen";
import { bucheMoral } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { antwortRechtVon } from "@/lib/ereignisse/takt";
import { freundeImKlub, freundschaftMoralAktiv } from "@/lib/morale/freundschaft-moral";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { diagnoseAusEreignis } from "@/lib/verletzung/verletzungs-anzeige";

/** Sofortiger Moral-Schlag fuer Freunde im Kader (der Abschied selbst wirkt wie gewohnt nach dem Saisonende). */
export const KARRIERE_AUS_FREUND_MORAL = { freund: -3, bund: -6 } as const;

export function meldeKarriereAus(gameState: GameState): GameState {
  const buch = gameState.seasonState.karriereBuch;
  if (!buch || buch.ausgefuehrt || buch.seasonId !== gameState.season.id || !ereignisseAktivFuer(gameState)) return gameState;
  const faelle = buch.entscheidungen.filter((e) => e.verletzung && !e.verletzung.gemeldet);
  if (faelle.length === 0) return gameState;
  const ids = new Set(faelle.map((f) => f.playerId));
  const seasonId = aktuelleSaisonId(gameState);
  let stand = gameState;

  // VERSPRECHEN: was ihm noch zugesagt war, entfaellt ohne Bruch.
  const eintraege = ereignisEintraege(stand);
  if (eintraege.some((e) => e.zusage?.status === "offen" && ids.has(e.zusage.spielerId))) {
    stand = mitEreignisBuch(
      stand,
      eintraege.map((e) => (e.zusage?.status === "offen" && ids.has(e.zusage.spielerId) ? { ...e, zusage: { ...e.zusage, status: "entfallen" as const } } : e)),
    );
  }

  for (const fall of faelle) {
    const teamId = gameState.rosters.find((r) => r.playerId === fall.playerId)?.teamId;
    const team = gameState.teams.find((t) => t.teamId === teamId);
    const name = gameState.players.find((p) => p.id === fall.playerId)?.name;
    if (!team || !name) continue;
    const id = `${seasonId}:${team.teamId}:karriere-aus:${fall.playerId}`;
    const freunde = freundschaftMoralAktiv(stand) ? freundeImKlub(stand, fall.playerId, team.teamId) : [];
    for (const f of freunde) stand = bucheMoral(stand, [f.playerId], KARRIERE_AUS_FREUND_MORAL[f.stufe]);
    if (antwortRechtVon(gameState, team) === "ki") continue;
    const event = (gameState.seasonState.injuryEvents ?? []).find((e) => e.karriereAus && e.playerId === fall.playerId && e.seasonId === gameState.season.id);
    const diagnose = event ? diagnoseAusEreignis(gameState, event)?.diagnose ?? fall.verletzung!.diagnose : fall.verletzung!.diagnose;
    const namen = freunde.map((f) => gameState.players.find((p) => p.id === f.playerId)?.name).filter(Boolean);
    const text = [
      `${diagnose ? `${diagnose}: ` : ""}Die Ärzte sind sich einig. ${name} wird nicht mehr antreten, die Karriere ist vorbei.`,
      `${name} bleibt bis zum Saisonende im Kader und bekommt weiter das Gehalt. Danach endet der Vertrag von selbst, ohne Kosten. Zur neuen Saison kommt ein Nachfolger.`,
      "Verkaufen, verleihen oder verlängern geht nicht mehr. Laufende Angebote und Zusagen sind erledigt, bereits gezahltes Geld geht zurück.",
      ...(namen.length ? [`Besonders trifft es ${namen.join(" und ")}.`] : []),
    ];
    stand = mitEreignisBuch(stand, [
      ...ereignisEintraege(stand),
      karriereBericht({
        id,
        teamId: team.teamId,
        spielerId: fall.playerId,
        seasonId,
        spieltag: Math.min(fall.verletzung!.spieltag + 1, gameState.season.matchdayIds?.length || fall.verletzung!.spieltag),
        matchdayId: fall.verletzung!.matchdayId,
        titel: `Karriereende: ${name}`,
        text,
        knopf: { label: "Nachfolger suchen", ansicht: "scoutingCenterV2" },
      }),
    ]);
  }
  return {
    ...stand,
    seasonState: {
      ...stand.seasonState,
      karriereBuch: { ...buch, entscheidungen: buch.entscheidungen.map((e) => (e.verletzung && ids.has(e.playerId) ? { ...e, verletzung: { ...e.verletzung, gemeldet: true as const } } : e)) },
    },
  };
}

