/**
 * GEMEINSAME HALTE (26.12., Gesamtkonzept Etappe 1, Paket P3). Rein, ohne Bildschirm.
 *
 * Eine Woche ohne Spiel (`istHaltWoche`) geht erst weiter, wenn jeder Mensch „Fertig“ gemeldet oder die Bereiche dieser Woche
 * an die KI abgegeben hat. Allein genügt ein Klick. Ohne Klick geht nie etwas weiter.
 *
 * GEMERKT wird je TEAM (`seasonState.kalender.fertig`), nicht je Sitz: so übersteht „Fertig“ Neuladen, Wiederverbinden, einen
 * Server-Neustart und einen neuen Raum. Ein Mensch ist fertig, wenn alle seine nicht abgegebenen Teams gemeldet sind.
 *
 * WER IST EIN MENSCH: im Raum der Sitz, dem das Team laut Raum gehört. Teams, die laut Spielstand einem Menschen gehören, der
 * gerade nicht im Raum sitzt, zählen als eigener (abwesender) Mensch und halten ohne Delegation auf.
 */
import type { DelegationBereich, GameState } from "@/lib/data/olyDataTypes";
import { kaderZuVollText } from "@/lib/market/kader-zu-voll";
import { MARKT_RUNDEN, marktRundeVon } from "@/lib/season/markt-runden-stand";
import { ligaDraftLaeuft } from "@/lib/draft/liga-draft-modell";
import { startDraftOffen } from "@/lib/draft/draft-gehalt-anzeige";
import { DELEGATION_BEREICHE, isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { buildTeamControlSettingsMap, resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import { resolveRoomParticipantActiveOwnerId } from "@/lib/room/online-room-model";
import { istHaltWoche, kalenderFuer, schliesseKalenderWocheAb, type KalenderWoche } from "@/lib/season/saison-kalender";
import { merkeWinterDurchgang } from "@/lib/season/winter-durchgang";
import type { OlyRoomState } from "@/types/game";

export type KalenderHaltRaum = Pick<OlyRoomState, "roomParticipants" | "teamOwnership">;

export type KalenderHaltStatus = "fertig" | "offen" | "delegiert";

export type KalenderHaltMensch = {
  /** Im Raum die `participantId`, sonst die `ownerId` aus dem Spielstand. */
  id: string;
  name: string;
  teamIds: string[];
  status: KalenderHaltStatus;
  /** Nur im Raum: Sitz getrennt oder gar nicht da. */
  offline: boolean;
};

export type KalenderHaltStand = {
  woche: KalenderWoche;
  menschen: KalenderHaltMensch[];
  /** Namen der Menschen mit `status: "offen"`. */
  wartetAuf: string[];
  /** `draft`: solange der Startdraft offen ist, kann keine Woche enden. */
  gesperrt: "draft" | null;
  /** MARKTRUNDEN: die laufende Runde der Marktwoche (1 bis 3), sonst `null`. */
  marktRunde?: number | null;
};

/**
 * Die Bereiche, in denen in dieser Woche etwas zu entscheiden ist. Ein Team hält die Woche nicht auf, wenn ALLE davon an die
 * KI abgegeben sind. Wer die Inhalte einer Woche ändert (P4 bis P6), ändert hier mit.
 */
export function bereicheDerWoche(woche: Pick<KalenderWoche, "art" | "imBlock">): readonly DelegationBereich[] {
  if (woche.art === "preseason") {
    if (woche.imBlock === 1) return ["vorstand", "sponsor"];
    if (woche.imBlock === 2) return ["transfers"];
    return ["training", "gebaeude", "kapitaen"];
  }
  if (woche.art === "postseason") {
    if (woche.imBlock === 1) return ["einsatzliste"];
    // Der große Abend hat keine Entscheidung: nur wer alles der KI überlässt, wird nicht abgewartet.
    if (woche.imBlock === 2) return DELEGATION_BEREICHE;
    return ["transfers"];
  }
  return ["transfers"];
}

function fertigeTeams(gameState: GameState, wocheNr: number): Set<string> {
  const kalender = gameState.seasonState.kalender;
  const fertig = kalender && kalender.seasonId === gameState.season.id ? kalender.fertig : null;
  return new Set(fertig && fertig.wocheNr === wocheNr ? fertig.teamIds : []);
}

/** Unter dieser Kadergroesse laesst sich kein Spieltag spielen (wie `PRESEASON_BUY_MINIMUM_ROSTER` im Ablauf). */
const KADER_SPIELFAEHIG = 7;

/** Der Stand des gemeinsamen Halts, oder `null`, wenn gerade keiner ansteht (kein Kalender, Spieltag, Saison zu Ende). */
export function kalenderHaltStand(gameState: GameState, raum: KalenderHaltRaum | null = null): KalenderHaltStand | null {
  const kalender = kalenderFuer(gameState);
  if (!kalender || kalender.abgeschlossen || !istHaltWoche(kalender.aktuell)) return null;
  const woche = kalender.aktuell;

  const einstellungen = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const sitze = (raum?.roomParticipants ?? []).filter((person) => person.role !== "spectator");
  const menschen = new Map<string, Omit<KalenderHaltMensch, "status">>();

  for (const team of gameState.teams) {
    const einstellung = einstellungen[team.teamId];
    const raumBesitz = raum?.teamOwnership.find((entry) => entry.teamId === team.teamId && entry.controllerType === "human");
    let person = sitze.find((entry) => entry.participantId === raumBesitz?.participantId);
    if (!person) {
      if (einstellung?.controlMode !== "manual") continue;
      // Laut Spielstand ein Menschenteam: dem Sitz zuschlagen, der zu diesem Besitzer gehört, sonst ist er abwesend.
      person = sitze.find(
        (entry) => entry.userId === einstellung.ownerId || resolveRoomParticipantActiveOwnerId(entry) === einstellung.ownerId,
      );
    }
    const id = person?.participantId ?? einstellung?.ownerId ?? team.teamId;
    const mensch = menschen.get(id) ?? {
      id,
      name: person?.displayName ?? resolveOwnerDisplayLabel(einstellung?.ownerId) ?? id,
      teamIds: [],
      offline: raum ? !person || person.connectionStatus === "offline" : false,
    };
    mensch.teamIds.push(team.teamId);
    menschen.set(id, mensch);
  }

  const gemeldet = fertigeTeams(gameState, woche.nr);
  const bereiche = bereicheDerWoche(woche);
  const delegiert = (teamId: string) =>
    bereiche.every((bereich) => isBereichDelegiert({ ...einstellungen[teamId]!, controlMode: "manual" }, bereich));

  const liste: KalenderHaltMensch[] = Array.from(menschen.values()).map((mensch) => {
    const selbst = mensch.teamIds.filter((teamId) => !delegiert(teamId));
    const alleGemeldet = mensch.teamIds.every((teamId) => gemeldet.has(teamId));
    const status: KalenderHaltStatus = alleGemeldet
      ? "fertig"
      : selbst.length === 0
        ? "delegiert"
        : selbst.every((teamId) => gemeldet.has(teamId))
          ? "fertig"
          : "offen";
    return { ...mensch, status };
  });

  return {
    woche,
    menschen: liste,
    wartetAuf: liste.filter((mensch) => mensch.status === "offen").map((mensch) => mensch.name),
    gesperrt: ligaDraftLaeuft(gameState) || startDraftOffen(gameState) ? "draft" : null,
    marktRunde: marktRundeVon(gameState),
  };
}

export type KalenderFertigErgebnis =
  | {
      ok: true;
      gameState: GameState;
      /** `true`: mit diesem Klick ist die Woche `woche` zu Ende. */
      weiter: boolean;
      woche: KalenderWoche;
      wartetAuf: string[];
      /** MARKTRUNDEN: alle waren fertig, die Woche bleibt und die nächste Runde beginnt (2 oder 3). */
      neueRunde?: number;
    }
  | { ok: false; grund: "kein_halt" | "woche_vorbei" | "draft_laeuft" | "kein_mensch" | "kader_zu_klein" | "kader_zu_voll"; meldung: string };

/**
 * Meldet den Menschen, dem `teamId` gehört, für die Woche `wocheNr` fertig (oder nimmt das mit `fertig: false` zurück) und
 * schließt die Woche, wenn auf niemanden mehr gewartet wird. Schreibrechte prüft und speichert der Aufrufer.
 */
export function meldeKalenderFertig(
  gameState: GameState,
  input: { teamId: string; wocheNr: number; fertig?: boolean; runde?: number | null },
  raum: KalenderHaltRaum | null = null,
): KalenderFertigErgebnis {
  const stand = kalenderHaltStand(gameState, raum);
  if (!stand) {
    // War die gemeinte Woche die letzte vor einem Spieltag, war nur jemand schneller: das ist kein Fehler.
    const aktuell = kalenderFuer(gameState)?.aktuell.nr;
    if (aktuell != null && aktuell > input.wocheNr) return { ok: false, grund: "woche_vorbei", meldung: "Diese Woche ist schon vorbei." };
    return { ok: false, grund: "kein_halt", meldung: "Gerade steht keine Woche ohne Spiel an." };
  }
  // Die gemeinte Woche muss die laufende sein: ein alter Bildschirm darf nicht die nächste Woche abhaken.
  if (stand.woche.nr !== input.wocheNr) return { ok: false, grund: "woche_vorbei", meldung: "Diese Woche ist schon vorbei." };
  const runde = marktRundeVon(gameState);
  // Wie bei der Woche: ein alter Bildschirm (oder der zweite Mensch) darf nicht die nächste Runde abhaken.
  if (runde != null && input.runde != null && input.runde !== runde) return { ok: false, grund: "woche_vorbei", meldung: "Diese Runde ist schon vorbei." };
  if (stand.gesperrt) return { ok: false, grund: "draft_laeuft", meldung: "Erst wenn der Draft fertig ist." };
  const mensch = stand.menschen.find((entry) => entry.teamIds.includes(input.teamId));
  if (!mensch) return { ok: false, grund: "kein_mensch", meldung: "Dieses Team führt kein Mensch." };

  const setzen = input.fertig !== false;
  // Nach Preseason Woche 3 ist der Markt zu: wer selbst einkauft, braucht vorher einen spielfaehigen Kader.
  if (setzen && stand.woche.art === "preseason" && stand.woche.imBlock === 3) {
    const einstellungen = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
    for (const teamId of mensch.teamIds) {
      const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).length;
      if (kader >= KADER_SPIELFAEHIG || isBereichDelegiert({ ...einstellungen[teamId]!, controlMode: "manual" }, "transfers")) continue;
      return { ok: false, grund: "kader_zu_klein", meldung: `Dein Kader hat nur ${kader} Spieler. Hol dir erst mindestens ${KADER_SPIELFAEHIG}.` };
    }
  }
  // Nach Winterpause Woche 3 ist das Fenster zu: niemand geht mit zu vollem Kader hinaus (Chris, 02.01.).
  const schliesstWinter = stand.woche.art === "winterpause" && stand.woche.imBlock === 3;
  if (setzen && schliesstWinter) {
    const zuVoll = kaderZuVollText(gameState, mensch.teamIds);
    if (zuVoll) return { ok: false, grund: "kader_zu_voll", meldung: zuVoll };
  }
  const teamIds = fertigeTeams(gameState, stand.woche.nr);
  // Wer nach seinem „Fertig“ noch jemanden bekommen hat und nun zu voll ist, muss noch einmal ran.
  if (schliesstWinter) for (const teamId of [...teamIds]) if (kaderZuVollText(gameState, [teamId])) teamIds.delete(teamId);
  for (const teamId of mensch.teamIds) {
    if (setzen) teamIds.add(teamId);
    else teamIds.delete(teamId);
  }
  const bisher = gameState.seasonState.kalender;
  const gemeldet: GameState = {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      kalender: {
        seasonId: gameState.season.id,
        erledigtBis: bisher && bisher.seasonId === gameState.season.id ? bisher.erledigtBis : 0,
        fertig: { wocheNr: stand.woche.nr, teamIds: Array.from(teamIds).sort() },
        ...(runde != null ? { marktRunde: { wocheNr: stand.woche.nr, runde } } : {}),
      },
    },
  };

  const danach = kalenderHaltStand(gemeldet, raum)!;
  const alleFertig = setzen && danach.wartetAuf.length === 0;
  // MARKTRUNDEN (K4): die Marktwoche endet erst nach der letzten Runde; davor beginnt für alle die nächste.
  if (alleFertig && runde != null && runde < MARKT_RUNDEN) {
    const naechste = runde + 1;
    return {
      ok: true,
      gameState: { ...gemeldet, seasonState: { ...gemeldet.seasonState, kalender: { ...gemeldet.seasonState.kalender!, fertig: { wocheNr: stand.woche.nr, teamIds: [] }, marktRunde: { wocheNr: stand.woche.nr, runde: naechste } } } },
      weiter: false,
      woche: stand.woche,
      wartetAuf: kalenderHaltStand(gemeldet, raum)!.menschen.map((m) => m.name),
      neueRunde: naechste,
    };
  }
  const weiter = alleFertig;
  let neu = weiter ? schliesseKalenderWocheAb(gemeldet, stand.woche.nr) : gemeldet;
  // Im selben Schreibvorgang wie das Schließen: der Durchgang der Klubs ist noch offen (übersteht einen Neustart).
  if (weiter && stand.woche.art === "winterpause") neu = merkeWinterDurchgang(neu, stand.woche.imBlock as 1 | 2 | 3);
  return {
    ok: true,
    gameState: neu,
    weiter,
    woche: stand.woche,
    wartetAuf: danach.wartetAuf,
  };
}
