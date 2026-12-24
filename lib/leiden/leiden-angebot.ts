/**
 * DAS ANGEBOT JE FALL (rein): Preis, Dauer und Wirkung, wie sie der Spieler VOR der Entscheidung sieht, und der Schreibschritt der Entscheidung.
 * Anzeige (Akte) und Schreibweg (`/api/leiden/behandlung`) fragen dieselbe Funktion, die Buchung rechnet mit denselben Bausteinen.
 */
import type { GameState, Player, PlayerLeidenRecord } from "@/lib/data/olyDataTypes";
import { leidenBehandlungAktivFuer } from "@/lib/resolve/leiden-behandlung";
import { spielerLeidenAktivFuer } from "@/lib/resolve/spieler-leiden";
import {
  behandlungsBelegung,
  behandlungsGebaeude,
  behandlungsPreis,
  behandlungsSchluessel,
  bezahlteBehandlung,
  geschaetzteSpieltage,
  istBehandelbar,
  istGewaehlt,
  moeglicheOrte,
  ortName,
} from "./leiden-behandlung";
import { PSYCHOLOGISCHER_DIENST_AB, SPEZ_BEHANDELT, SPEZ_BEHANDLUNG_AB, leidenArt } from "./leiden-tabelle";
import { SPECIALIST_WING_VARIANTS, type SpecialistWingVariant } from "@/lib/facilities/facility-catalog";

export type BehandlungsSperre = "kein_gebaeude" | "kein_platz" | "kasse";

export type BehandlungsAngebot = {
  gewaehlt: boolean;
  /** Läuft wirklich (Platz und Geld da). */
  laeuft: boolean;
  /** Warum sie nicht laufen kann; `null`, wenn nichts dagegen steht. */
  sperre: BehandlungsSperre | null;
  sperrText: string | null;
  ort: string | null;
  preisJeSpieltag: number | null;
  /** Spieltage bis zur Heilung mit Behandlung. */
  spieltageMit: number | null;
  /** Ohne Behandlung; `null` = heilt nur zur Hälfte. */
  spieltageOhne: number | null;
  kostenGesamt: number | null;
};

const kaderVon = (gameState: GameState, teamId: string): Player[] => {
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return gameState.players.filter((p) => ids.has(p.id) && p.leiden?.length);
};

/** Gilt für diesen Spielstand die Wahl mit Kosten? */
export const behandlungWaehlbar = (gameState: GameState) => spielerLeidenAktivFuer(gameState) && leidenBehandlungAktivFuer(gameState);

function fehlendesGebaeude(id: PlayerLeidenRecord["id"]): string {
  const trakt = (Object.keys(SPEZ_BEHANDELT) as SpecialistWingVariant[]).find((v) => SPEZ_BEHANDELT[v].includes(id));
  const reha = leidenArt(id) === "seele" ? `das Reha-Zentrum Stufe ${PSYCHOLOGISCHER_DIENST_AB} (Psychologischer Dienst)` : "das Reha-Zentrum";
  return `Braucht ${reha}${trakt ? ` oder den Spezialtrakt (${SPECIALIST_WING_VARIANTS[trakt].label}) Stufe ${SPEZ_BEHANDLUNG_AB}` : ""}.`;
}

export function behandlungsAngebot(gameState: GameState, teamId: string, player: Player, l: PlayerLeidenRecord): BehandlungsAngebot | null {
  if (!behandlungWaehlbar(gameState) || !istBehandelbar(l)) return null;
  const gebaeude = behandlungsGebaeude(gameState, teamId);
  const schont = player.trainingMode === "leicht";
  const gewaehlt = istGewaehlt(l, teamId);
  const schluessel = behandlungsSchluessel(player.id, l.id);
  // So, als wäre dieser Fall gewählt: welchen Platz bekäme er, und trägt ihn die Kasse?
  const kader = kaderVon(gameState, teamId).map((p) =>
    p.id !== player.id ? p : { ...p, leiden: p.leiden!.map((x) => (x.id === l.id ? { ...x, behandlung: { teamId, an: true, von: "mensch" as const } } : x)) },
  );
  const bezahlt = bezahlteBehandlung(gameState, teamId, kader);
  const platz = behandlungsBelegung(kader, teamId, gebaeude).get(schluessel) ?? null;
  const ort = platz ?? moeglicheOrte(l.id, gebaeude)[0] ?? null;
  const sperre: BehandlungsSperre | null = !ort ? "kein_gebaeude" : !platz ? "kein_platz" : bezahlt.pausiert.has(schluessel) ? "kasse" : null;
  const preis = ort ? behandlungsPreis(gameState, teamId, player, ort) : null;
  const spieltageMit = ort ? geschaetzteSpieltage(l, ort, schont) : null;
  return {
    gewaehlt,
    laeuft: gewaehlt && sperre === null,
    sperre,
    sperrText:
      sperre === "kein_gebaeude"
        ? fehlendesGebaeude(l.id)
        : sperre === "kein_platz"
          ? "Alle passenden Behandlungsplätze sind belegt."
          : sperre === "kasse"
            ? "Die Kasse reicht nicht: ein Spieltagsgehalt bleibt immer liegen."
            : null,
    ort: ort ? ortName(ort, gebaeude) : null,
    preisJeSpieltag: preis,
    spieltageMit,
    spieltageOhne: geschaetzteSpieltage(l, null, schont),
    kostenGesamt: preis != null && spieltageMit != null ? preis * spieltageMit : null,
  };
}

export type BehandlungsErgebnis = { ok: true; gameState: GameState } | { ok: false; grund: BehandlungsSperre | "regel_aus" | "nicht_im_kader" | "kein_fall" };

/** Die Entscheidung des Managers. Beenden geht immer, Beginnen nur mit Platz und Geld. */
export function setzeLeidenBehandlung(gameState: GameState, teamId: string, playerId: string, leidenId: string, an: boolean): BehandlungsErgebnis {
  if (!behandlungWaehlbar(gameState)) return { ok: false, grund: "regel_aus" };
  if (!gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId)) return { ok: false, grund: "nicht_im_kader" };
  const player = gameState.players.find((p) => p.id === playerId);
  const l = player?.leiden?.find((x) => x.id === leidenId);
  if (!player || !l || !istBehandelbar(l)) return { ok: false, grund: "kein_fall" };
  if (an) {
    const angebot = behandlungsAngebot(gameState, teamId, player, l);
    if (angebot?.sperre) return { ok: false, grund: angebot.sperre };
  }
  return {
    ok: true,
    gameState: {
      ...gameState,
      players: gameState.players.map((p) =>
        p.id !== playerId ? p : { ...p, leiden: p.leiden!.map((x) => (x.id === leidenId ? { ...x, behandlung: { teamId, an, von: "mensch" as const } } : x)) },
      ),
    },
  };
}
