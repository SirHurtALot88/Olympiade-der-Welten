/**
 * SPUR MENSCHEN, Schritt „moral-verhalten“ nach dem Spieltag (M9b): WECHSELWUNSCH. Wer mehrere Spieltage in Folge eine tiefe
 * Moral hat, will weg (`contractIntent` mindestens "considering_exit"), bis sie sich klar erholt. Eigene und delegierte Klubs
 * bekommen eine Nachricht ins Postfach (ohne Zahlen, keine Wahl); KI-Klubs erleben dasselbe und bieten ihn eher an
 * (lib/ai/ai-composite-sell-score.ts). Die Trainingswirkung liegt in lib/morale/moral-verhalten.ts.
 */
import type { GameState, Player, PlayerMoraleState, WechselwunschEintrag } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { antwortRechtVon } from "@/lib/ereignisse/takt";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { MORAL_VERHALTEN_TEIL, MORAL_VERHALTEN_ZAHLEN } from "@/lib/morale/moral-verhalten";
import { getContractIntent } from "@/lib/morale/player-morale-service";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import type { MenschenKontext, MenschenSchritt } from "@/lib/season/menschen/kontext";

/** Katalognummer der beiden Postfach-Meldungen (will weg, bleibt doch). */
export const WECHSELWUNSCH_NR = "WW1";

/** Ab welcher Moral es nach Wesen kritisch wird: Treue halten laenger aus, Ehrgeizige gehen frueher. */
export function wunschSchwelle(player: Player): number {
  const { schwelle, schwelleTreu, schwelleEhrgeizig } = MORAL_VERHALTEN_ZAHLEN.wunsch;
  const zuege = new Set([...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map((t) => t.toLowerCase().replace(/[^a-z]/g, "")));
  if (zuege.has("loyal")) return schwelleTreu;
  return ["ambitious", "mercenary", "egomaniac", "diva"].some((t) => zuege.has(t)) ? schwelleEhrgeizig : schwelle;
}

function meldung(input: {
  gameState: GameState;
  kontext: MenschenKontext;
  teamId: string;
  player: Player;
  will: boolean;
  grund: string | null;
}): EreignisEintrag {
  const { gameState, kontext, teamId, player, will, grund } = input;
  const seasonId = aktuelleSaisonId(gameState);
  const spieltag = kontext.naechster ?? kontext.gewertet;
  const text = will
    ? [
        `${player.name} denkt an einen Wechsel. Die Stimmung ist seit Wochen am Boden.`,
        ...(grund ? [`Am meisten nagt: ${grund}.`] : []),
        "Mehr Einsätze oder ein gutes Wort können den Wunsch noch drehen. Sonst bleibt er, auch beim nächsten Vertragsgespräch.",
      ]
    : [`${player.name} hat den Wechselwunsch zurückgezogen. Die Stimmung stimmt wieder.`];
  return {
    id: `${seasonId}:${teamId}:${WECHSELWUNSCH_NR}:${player.id}:${kontext.matchdayId}`,
    katalogNr: WECHSELWUNSCH_NR,
    ebene: "spieler",
    absender: "kabine",
    art: "bericht",
    pflicht: false,
    nachtrag: true,
    platz: "nachtrag",
    standardOptionId: null,
    fristSpieltage: null,
    teamId,
    spielerId: player.id,
    seasonId,
    spieltag,
    matchdayId: gameState.season.matchdayIds?.[spieltag - 1] ?? kontext.matchdayId,
    titel: will ? `${player.name} will weg` : `${player.name} bleibt doch`,
    text,
  };
}

export const menschenMoralVerhalten: MenschenSchritt = (gameState, kontext) => {
  if (!menschenTeilAktiv(gameState, MORAL_VERHALTEN_TEIL, kontext.matchdayId)) return gameState;
  const { spieltage, erholung } = MORAL_VERHALTEN_ZAHLEN.wunsch;
  const moral = new Map((gameState.playerMoraleState ?? []).map((z) => [z.playerId, z]));
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  const teams = new Map(gameState.teams.map((t) => [t.teamId, t]));
  const bisher = new Map((gameState.seasonState.wechselWuensche ?? []).map((w) => [`${w.teamId}|${w.playerId}`, w]));

  const neu: WechselwunschEintrag[] = [];
  const geaendert = new Map<string, PlayerMoraleState["contractIntent"]>();
  const meldungen: EreignisEintrag[] = [];
  // Wer den Klub verlassen hat, faellt hier von selbst heraus (nur Kaderzeilen werden uebernommen).
  for (const { playerId, teamId } of gameState.rosters) {
    const stand = moral.get(playerId);
    const alt = bisher.get(`${teamId}|${playerId}`);
    const player = spieler.get(playerId);
    if (!player || !stand || stand.teamId !== teamId) {
      if (alt) neu.push(alt);
      continue;
    }
    const schwelle = wunschSchwelle(player);
    let eintrag: WechselwunschEintrag | null = null;
    let wechsel: "will" | "bleibt" | null = null;
    if (alt?.seit) {
      if (stand.morale >= schwelle + erholung) wechsel = "bleibt";
      else eintrag = alt;
    } else if (stand.morale < schwelle) {
      const tief = (alt?.tief ?? 0) + 1;
      eintrag = { playerId, teamId, tief, seit: null };
      if (tief >= spieltage) {
        eintrag.seit = `${gameState.seasonState.seasonId}:${kontext.matchdayId}`;
        wechsel = "will";
      }
    }
    if (eintrag) neu.push(eintrag);
    if (!wechsel) continue;
    if (wechsel === "will") {
      if (stand.contractIntent !== "refuses_extension") geaendert.set(playerId, "considering_exit");
    } else {
      geaendert.set(playerId, getContractIntent(stand.morale, player));
    }
    const team = teams.get(teamId);
    if (team && ereignisseAktivFuer(gameState) && antwortRechtVon(gameState, team) !== "ki") {
      const schlimmster = [...stand.reasons].filter((r) => r.valueDelta < 0).sort((a, b) => a.valueDelta - b.valueDelta)[0];
      meldungen.push(meldung({ gameState, kontext, teamId, player, will: wechsel === "will", grund: schlimmster?.label ?? null }));
    }
  }

  let ergebnis: GameState = { ...gameState, seasonState: { ...gameState.seasonState, wechselWuensche: neu } };
  // Der gespeicherte Moralstand wurde vor diesem Schritt geschrieben: die Absicht gleich nachziehen.
  if (geaendert.size) {
    ergebnis = {
      ...ergebnis,
      playerMoraleState: (gameState.playerMoraleState ?? []).map((z) =>
        geaendert.has(z.playerId) ? { ...z, contractIntent: geaendert.get(z.playerId)! } : z,
      ),
    };
  }
  if (meldungen.length) ergebnis = mitEreignisBuch(ergebnis, [...ereignisEintraege(ergebnis), ...meldungen]);
  return ergebnis;
};
