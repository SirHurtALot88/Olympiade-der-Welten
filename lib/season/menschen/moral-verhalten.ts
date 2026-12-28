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
import { moralGrundText } from "@/lib/morale/moral-grund-text";
import { MORAL_VERHALTEN_TEIL, MORAL_VERHALTEN_ZAHLEN, wunschSchwelle } from "@/lib/morale/moral-verhalten";
import { wunschErholung } from "@/lib/morale/wechsel-pflege";
import { getContractIntent } from "@/lib/morale/player-morale-service";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import type { MenschenKontext, MenschenSchritt } from "@/lib/season/menschen/kontext";

/** Katalognummer der beiden Postfach-Meldungen (will weg, bleibt doch). */
export const WECHSELWUNSCH_NR = "WW1";

export { wunschSchwelle };

/** Rat zum Wechselwunsch aus dem Grund, der am meisten nagt (W5): „mehr Einsaetze“ nur, wenn es wirklich daran liegt. */
export function wechselRat(reasonId: string | null | undefined): string {
  const id = reasonId ?? "";
  const tut = (satz: string) => `${satz} Sonst bleibt der Wunsch, auch beim nächsten Vertragsgespräch.`;
  if (/_(appearances|discipline_start|role)\b|_(appearances|discipline_start|role)_|^(depth_not_used|star_not_used)$/.test(id)) return tut("Mehr Einsätze können den Wunsch noch drehen.");
  if (/training/.test(id) || id === "team_stimmung_wuensche") return tut("Ein anderes Training, das seinem Wunsch näherkommt, kann den Wunsch noch drehen.");
  if (/captain/.test(id)) return tut("Es geht um die Kapitänsbinde.");
  if (/facility/.test(id)) return tut("Das gewünschte Gebäude kann den Wunsch noch drehen.");
  if (id === "underpaid_vs_expectation") return tut("Es geht ums Geld: ein besseres Angebot kann den Wunsch noch drehen.");
  if (id === "wortbruch") return tut("Nur gehaltene Zusagen bringen das Vertrauen zurück.");
  if (/^team_(underperforming|success)|^ambition/.test(id)) return tut("Bessere Ergebnisse des Teams können den Wunsch noch drehen.");
  if (id === "poor_personal_performance") return tut("Eine bessere eigene Saison kann den Wunsch noch drehen.");
  return tut("Eine Ansprache kann helfen.");
}

export function meldung(input: {
  gameState: GameState;
  kontext: MenschenKontext;
  teamId: string;
  player: Player;
  will: boolean;
  grund: string | null;
  grundId: string | null;
  /** Eigener Wortlaut (Wunsch aus dem Gespraech). */
  eigenerText?: string[];
}): EreignisEintrag {
  const { gameState, kontext, teamId, player, will, grund, grundId, eigenerText } = input;
  const seasonId = aktuelleSaisonId(gameState);
  const spieltag = kontext.naechster ?? kontext.gewertet;
  const text = eigenerText
    ? eigenerText
    : will
    ? [
        `${player.name} denkt an einen Wechsel. Die Stimmung ist seit Wochen am Boden.`,
        ...(grund ? [`Am meisten nagt: ${grund}.`] : []),
        wechselRat(grundId),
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
  const { spieltage } = MORAL_VERHALTEN_ZAHLEN.wunsch;
  const erholung = wunschErholung(gameState, kontext.matchdayId);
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
    // GESPRAECH_ZWEI: Wuensche aus dem Gespraech gehoeren lib/morale/beschwerde.ts, auch das Zuruecknehmen.
    if (alt?.beschwerde) {
      neu.push(alt);
      continue;
    }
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
      meldungen.push(meldung({ gameState, kontext, teamId, player, will: wechsel === "will", grund: schlimmster ? moralGrundText(schlimmster.reasonId, schlimmster.label) : null, grundId: schlimmster?.reasonId ?? null }));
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
