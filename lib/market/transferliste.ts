/**
 * TRANSFERLISTE (Scheibe TL1, 19.12., Konzept `gesamtkonzept.md` Abschnitt 8b, Regel `docs/regeln/transferliste.md`).
 *
 * Jedes Team (Mensch und KI) kann JEDERZEIT eigene Spieler auf die Transferliste setzen und wieder herunternehmen, kostenlos.
 * Ohne Grenze (Chris 22.12.: „man kann doch theoretisch alle auf die liste setzen“); statt einer Grenze reagiert der Spieler
 * (`lib/morale/listen-stimmung.ts`). Die KI listet nur, wen sie wirklich abgeben will (`kiListenKandidaten`).
 * Die Liste heisst „zu verkaufen“: kein Sofort-Verkauf, verkauft wird weiter nach der festen Regel (vormerken, Ausfuehrung im Fenster;
 * Chris 18.12.). Ein freiwilliger WUNSCHPREIS (Chris 22.12.) sagt, was der Manager haben will: Bieter rechnen mit ihm (zu hoch schreckt
 * ab, niedrig lockt an), eine KI als Verkaeufer nimmt ein Gebot auf oder ueber dem ausgeschriebenen Preis an, ein Mensch entscheidet selbst.
 *
 * Die Regel gilt nur, wenn der Oberschalter `verhandlungNeuFuer` UND der eigene Stempel `transferlisteRegel` „neu“ sind (Unterstempel-Regel V0).
 * Standard heute: Oberschalter alt, also nirgends sichtbar.
 *
 * Mehrspieler: die Liste ist je Team getrennt (`teamId`); der Schreibweg (Route `transferliste`) geht ueber `authorizeServerRoomWrite`.
 * Die KI-Seite (`kiTransferlisteAbschluss`) fasst nur Teams an, die die KI steuert: ein Menschen-Team, auch mit delegiertem Bereich,
 * pflegt seine Liste selbst.
 */
import { starVerkaeufe } from "@/lib/market/stars-halten";
import { gemerkt } from "@/lib/foundation/rechen-merker";
import { frischVerlaengertGrund, istFrischVerlaengert, type FrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { auslandDirektkaufMoeglich, istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { preisVertragFuer } from "@/lib/marktwert/marktwert-spielstand";
import { nachwuchsSchutzIds } from "@/lib/ai/ki-nachwuchs";
import { erwarteteKaderIds, kaderAmWechselAktiv, KI_OFFENE_LUECKEN } from "@/lib/market/erwarteter-kader";
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";
import { resolvePlannerRosterTargets } from "@/lib/foundation/roster-limits";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { restSaisonenMitBruchteil } from "@/lib/market/abloese-modell";
import { transferlisteRegelFuer } from "@/lib/resolve/transferliste-regel";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";

export type TransferlisteEintrag = NonNullable<SeasonState["transferliste"]>[number];
export type TransferlisteQuelle = TransferlisteEintrag["quelle"];
export type TransferlisteGrund = NonNullable<TransferlisteEintrag["grund"]>;

/** Die besten so vielen Spieler (nach Marktwert) zaehlen zum Kern und werden von der KI nie gelistet (Kaderstaerke zaehlt die besten 6). */
export const TRANSFERLISTE_KERN = 6;
/** Startwert: so viele Plaetze je Team darf der Grund „letztes Vertragsjahr“ belegen; der dritte bleibt fuer Ueberzaehlige frei. */
export const TRANSFERLISTE_MAX_LETZTES_JAHR = 2;

/** Gilt die Transferliste fuer diesen Spieltag? Oberschalter UND eigener Stempel. */
export function transferlisteAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungNeuFuer(gameState, matchdayId) && transferlisteRegelFuer(gameState, matchdayId) === "neu";
}

const auslandPlaetze = new WeakMap<SchattenWeltDaten, Set<string>>();

/** Die Kaderplaetze der Auslandsklubs, in derselben Form wie ihre Sicht (`ausland:Klub:Spieler`, `lib/market/ausland-direktkauf.ts`). */
function auslandKaderPlaetze(welt: SchattenWeltDaten): Set<string> {
  let plaetze = auslandPlaetze.get(welt);
  if (!plaetze) auslandPlaetze.set(welt, (plaetze = new Set(welt.teams.flatMap((klub) => klub.spieler.map((v) => `ausland:${klub.id}:${v.p}`)))));
  return plaetze;
}

/** Eintrag gilt nur, solange der Spieler noch auf diesem Kaderplatz dieses Teams steht (Verkauf oder Wechsel macht ihn still ungueltig). */
function istGueltig(gameState: GameState, eintrag: TransferlisteEintrag): boolean {
  if (istUnverkaeuflich(gameState, eintrag.playerId) || istFrischVerlaengert(gameState, eintrag.playerId)) return false;
  // AUSLAND (22.12.): Klubs im Ausland stehen nicht in `rosters`; ihre Eintraege gelten, solange man bei ihnen kaufen kann und der Vertrag laeuft.
  if (istAuslandKlubId(eintrag.teamId)) {
    return auslandDirektkaufMoeglich(gameState) && eintrag.activePlayerId === `ausland:${eintrag.teamId}:${eintrag.playerId}` && auslandKaderPlaetze(gameState.schattenWelt!).has(eintrag.activePlayerId);
  }
  return gameState.rosters.some((r) => r.id === eintrag.activePlayerId && r.teamId === eintrag.teamId && r.playerId === eintrag.playerId);
}

/** Alle gueltigen Eintraege aller Teams. */
export function alleTransferlisten(gameState: GameState): TransferlisteEintrag[] {
  // Im Rechen-Merker einmal je Stand: jede Preisfrage (`istGelistet`) prüfte sonst alle Einträge aller Klubs neu. Die Liste nicht verändern.
  return gemerkt("transferlisten", gameState, () => (gameState.seasonState.transferliste ?? []).filter((e) => istGueltig(gameState, e)));
}

/** Die Liste eines Teams (nur gueltige Eintraege). */
export function transferlisteFuer(gameState: GameState, teamId: string): TransferlisteEintrag[] {
  return alleTransferlisten(gameState).filter((e) => e.teamId === teamId);
}

export function istGelistet(gameState: GameState, teamId: string, activePlayerId: string): boolean {
  // Erst den passenden Eintrag, dann seine Gültigkeit: sonst prüfte jede Preisfrage alle Einträge aller Klubs (im Ausland je Spieler ein eigener Stand, also nie gemerkt).
  return (gameState.seasonState.transferliste ?? []).some((e) => e.teamId === teamId && e.activePlayerId === activePlayerId && istGueltig(gameState, e));
}

export type ListeSetzenAblehnung = "regel_aus" | "spieler_nicht_im_team" | "schon_gelistet" | "unverkaeuflich" | FrischVerlaengertGrund;

export type ListeSetzenErgebnis =
  | { ok: true; gameState: GameState; eintrag: TransferlisteEintrag }
  | { ok: false; grund: ListeSetzenAblehnung };

function mitListe(gameState: GameState, liste: TransferlisteEintrag[]): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, transferliste: liste } };
}

/** Setzt einen eigenen Spieler auf die Liste. Rein; nichts passiert beim Klick ausser dieser einen Zeile im Spielstand. */
export function setzeAufTransferliste(
  gameState: GameState,
  input: { teamId: string; activePlayerId: string; quelle: TransferlisteQuelle; grund?: TransferlisteGrund | null; wunschpreis?: number | null },
): ListeSetzenErgebnis {
  if (!transferlisteAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  const kader = gameState.rosters.find((r) => r.id === input.activePlayerId);
  if (!kader || kader.teamId !== input.teamId) return { ok: false, grund: "spieler_nicht_im_team" };
  if (istUnverkaeuflich(gameState, kader.playerId)) return { ok: false, grund: "unverkaeuflich" };
  const frisch = frischVerlaengertGrund(gameState, kader.playerId);
  if (frisch) return { ok: false, grund: frisch };
  if (istGelistet(gameState, input.teamId, input.activePlayerId)) return { ok: false, grund: "schon_gelistet" };
  const eintrag: TransferlisteEintrag = {
    id: `transferliste-${input.teamId}-${input.activePlayerId}`,
    teamId: input.teamId,
    activePlayerId: input.activePlayerId,
    playerId: kader.playerId,
    seasonId: gameState.season.id,
    seit: gameState.matchdayState.matchdayId ?? null,
    quelle: input.quelle,
    grund: input.quelle === "ki" ? (input.grund ?? null) : null,
    ...(input.quelle === "mensch" && gueltigerWunschpreis(input.wunschpreis) != null ? { wunschpreis: gueltigerWunschpreis(input.wunschpreis) } : {}),
  };
  return { ok: true, eintrag, gameState: mitListe(gameState, [...alleTransferlisten(gameState), eintrag]) };
}

/** Nimmt einen Spieler von der Liste. Rein; dieselbe Referenz, wenn er nicht draufstand. */
export function nimmVonTransferliste(gameState: GameState, teamId: string, activePlayerId: string): GameState {
  if (!istGelistet(gameState, teamId, activePlayerId)) return gameState;
  return mitListe(
    gameState,
    alleTransferlisten(gameState).filter((e) => !(e.teamId === teamId && e.activePlayerId === activePlayerId)),
  );
}

/** Ein Wunschpreis, wie er gespeichert wird: groesser null, auf 0,1 C gerundet; sonst `null` („Preis offen“). */
export function gueltigerWunschpreis(wert: unknown): number | null {
  const zahl = typeof wert === "number" ? wert : NaN;
  if (!Number.isFinite(zahl)) return null;
  const gerundet = Math.round(zahl * 10) / 10;
  return gerundet > 0 ? gerundet : null;
}

/** Aendert den Wunschpreis eines gelisteten Spielers (`null` = Preis offen). Dieselbe Referenz, wenn er nicht draufsteht. */
export function setzeWunschpreis(gameState: GameState, teamId: string, activePlayerId: string, wunschpreis: number | null): GameState {
  if (!transferlisteAktiv(gameState) || !istGelistet(gameState, teamId, activePlayerId)) return gameState;
  const preis = gueltigerWunschpreis(wunschpreis);
  return mitListe(
    gameState,
    alleTransferlisten(gameState).map((e) => (e.teamId === teamId && e.activePlayerId === activePlayerId ? { ...e, wunschpreis: preis } : e)),
  );
}

/** Der Listeneintrag eines Spielers bei seinem jetzigen Team (nur wenn die Liste gilt), sonst `null`. */
export function listenEintragFuer(gameState: GameState, teamId: string, playerId: string): TransferlisteEintrag | null {
  if (!(gameState.seasonState.transferliste?.length) || !transferlisteAktiv(gameState)) return null;
  // Erst passend suchen, dann pruefen: mit den Listen aller 200 Klubs ist die Liste lang, gefragt wird sie oft.
  return (gameState.seasonState.transferliste ?? []).find((e) => e.teamId === teamId && e.playerId === playerId && istGueltig(gameState, e)) ?? null;
}

// ------------------------------------------------------------------------------------------------------------------------------
// KI-Seite: „Ueberzaehlige“ eintragen (Spieltagsabschluss, nie beim Klick)
// ------------------------------------------------------------------------------------------------------------------------------

/** Steuert die KI dieses Team? Menschen-Teams (auch mit delegiertem Bereich) pflegen ihre Liste selbst. */
export function steuertKiTeam(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return false;
  const einstellung = getTeamControlSettings(gameState, teamId);
  return (einstellung?.controlMode ?? (team.humanControlled ? "manual" : "ai")) === "ai";
}

export type KiListenKandidat = { activePlayerId: string; playerId: string; grund: TransferlisteGrund };

/**
 * Wen die KI dieses Teams auf die Liste setzen will (keine feste Grenze, nur die beiden Gruende unten). Gerechnet, nie gewuerfelt (Konzept 8b Punkt 5, Abschnitt 11):
 *   1. Ueberzaehlige ueber dem Wunschkader (`playerOpt`): die schwaechsten (niedrigster Marktwert) ausserhalb des Kerns (beste 6 nach Marktwert).
 *   2. Spieler mit nur noch einer Saison Vertrag ausserhalb des Kerns, die wertvollsten zuerst, hoechstens `TRANSFERLISTE_MAX_LETZTES_JAHR`.
 * Im Abbild (Spieltag 9) steht fast jedes KI-Team genau auf dem Wunschkader; deshalb traegt in der Praxis Grund 2 die Liste.
 * Nie so viele, dass der Kader unter den Mindestkader (`playerMin`) fiele. Offen (spaetere Scheiben): knappe Kasse, Wechselwunsch.
 */
export function kiListenKandidaten(gameState: GameState, teamId: string): KiListenKandidat[] {
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const ziele = resolvePlannerRosterTargets(gameState, teamId);
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const zeilen = kader
    .map((eintrag) => {
      const spieler = spielerNachId.get(eintrag.playerId);
      if (!spieler) return null;
      const wirtschaft = preisVertragFuer(gameState, spieler, eintrag);
      return { eintrag, mw: wirtschaft.marketValue ?? 0, rest: restSaisonenMitBruchteil(gameState, eintrag) };
    })
    .filter((z): z is NonNullable<typeof z> => z != null);
  const nachMwAbsteigend = [...zeilen].sort((a, b) => b.mw - a.mw || a.eintrag.id.localeCompare(b.eintrag.id));
  const kern = new Set(nachMwAbsteigend.slice(0, TRANSFERLISTE_KERN).map((z) => z.eintrag.id));
  const ausserhalb = nachMwAbsteigend.filter((z) => !kern.has(z.eintrag.id) && !istUnverkaeuflich(gameState, z.eintrag.playerId) && !istFrischVerlaengert(gameState, z.eintrag.playerId));

  // KADER_AM_WECHSEL (22.12.): gerechnet auf den Kader am Wechseltag, ein Platz darf bis dahin offen sein.
  const ueberMinimum = kaderAmWechselAktiv(gameState)
    ? erwarteteKaderIds(gameState, teamId, { mitVielleicht: true }).size - (ziele.playerMin - KI_OFFENE_LUECKEN)
    : zeilen.length - ziele.playerMin;
  const maxAbgabe = Math.max(0, ueberMinimum);
  const ergebnis: KiListenKandidat[] = [];
  const nimm = (z: (typeof zeilen)[number], grund: TransferlisteGrund) => {
    if (ergebnis.length >= maxAbgabe || ergebnis.some((e) => e.activePlayerId === z.eintrag.id)) return;
    ergebnis.push({ activePlayerId: z.eintrag.id, playerId: z.eintrag.playerId, grund });
  };
  // KI_FEHLKAUF (lib/ai/ki-fehlkauf.ts): wer in dieser Saison als Fehlkauf abgegeben wird, bleibt bis zum Wechsel oben auf der Liste.
  const buch = gameState.seasonState.kiFehlkaufBuch;
  const fehlkauf = new Set(buch && buch.seasonId === gameState.season.id ? buch.liste.filter((e) => e.teamId === teamId).map((e) => e.playerId) : []);
  // Er ist schon zugesagt oder angeboten, deshalb zaehlt er nicht gegen die Grenze nach dem Mindestkader.
  zeilen.filter((z) => fehlkauf.has(z.eintrag.playerId)).forEach((z) => ergebnis.push({ activePlayerId: z.eintrag.id, playerId: z.eintrag.playerId, grund: "fehlkauf" }));
  // STARS_HALTEN: nicht verlaengerte Stars im vorletzten Vertragsjahr gehen jetzt, nicht im letzten.
  starVerkaeufe(gameState, teamId).forEach((s) => ergebnis.push({ ...s, grund: "star-verkauf" }));
  // ENTWICKLUNGSPLAETZE (20.12.): wer auf einem Entwicklungsplatz steht, zaehlt nicht zum Wunschkader und ist nie „ueberzaehlig“.
  const entwicklung = nachwuchsSchutzIds(gameState, teamId); // dazu, mit Regel `kiNachwuchs`, die Talente eines KI-Klubs
  const ueberzaehlig = Math.max(0, zeilen.length - entwicklung.size - ziele.playerOpt);
  [...ausserhalb].filter((z) => !entwicklung.has(z.eintrag.playerId)).reverse().slice(0, ueberzaehlig).forEach((z) => nimm(z, "ueberzaehlig"));
  let letzteJahre = 0;
  for (const z of ausserhalb.filter((x) => x.rest != null && x.rest <= 1)) {
    if (letzteJahre >= TRANSFERLISTE_MAX_LETZTES_JAHR) break;
    const vorher = ergebnis.length;
    nimm(z, "letztes-jahr");
    if (ergebnis.length > vorher) letzteJahre += 1;
  }
  return ergebnis;
}

/**
 * SPIELTAGSABSCHLUSS der KI-Seite. Rein. Fuer jedes KI-Team ersetzt die gerechnete Wunschliste die alten KI-Eintraege (wer schon draufstand,
 * behaelt sein Datum); Eintraege von Menschen bleiben unberuehrt; ungueltige Eintraege fallen weg. Ohne aktive Regel dieselbe Referenz.
 */
export function kiTransferlisteAbschluss(gameState: GameState, matchdayId?: string | null): GameState {
  if (!transferlisteAktiv(gameState, matchdayId)) return gameState;
  const bisher = alleTransferlisten(gameState);
  const seit = gameState.matchdayState.matchdayId ?? null;
  const behalten = bisher.filter((e) => e.quelle === "mensch" || !steuertKiTeam(gameState, e.teamId));
  const neu: TransferlisteEintrag[] = [];
  for (const team of gameState.teams) {
    if (!steuertKiTeam(gameState, team.teamId)) continue;
    for (const kandidat of kiListenKandidaten(gameState, team.teamId)) {
      const alt = bisher.find((e) => e.teamId === team.teamId && e.activePlayerId === kandidat.activePlayerId);
      neu.push({
        id: `transferliste-${team.teamId}-${kandidat.activePlayerId}`,
        teamId: team.teamId,
        activePlayerId: kandidat.activePlayerId,
        playerId: kandidat.playerId,
        seasonId: gameState.season.id,
        seit: alt?.seit ?? seit,
        quelle: "ki",
        grund: kandidat.grund,
      });
    }
  }
  const alle = [...behalten, ...neu];
  const gleich =
    alle.length === bisher.length &&
    alle.every((e) => bisher.some((b) => b.id === e.id && b.quelle === e.quelle && b.grund === e.grund)) &&
    (gameState.seasonState.transferliste?.length ?? 0) === bisher.length;
  return gleich ? gameState : mitListe(gameState, alle);
}

export const TRANSFERLISTE_GRUND_TEXT: Record<TransferlisteGrund, string> = {
  ueberzaehlig: "Kader über dem Wunschkader, der Spieler gehört nicht zum Kern.",
  "letztes-jahr": "Nur noch eine Saison Vertrag, der Klub plant nicht fest mit ihm.",
  "star-verkauf": "Er verlängert nicht: Jetzt, mit zwei Saisons Vertrag, bringt er den vollen Preis.",
  fehlkauf: "Fehlkauf: er sitzt draußen oder kostet mehr, als er leistet.",
  leistung: "Der Klub ist mit der Leistung nicht zufrieden.",
  gehalt: "Dem Klub ist er für das, was er bringt, zu teuer.",
  geld: "Der Klub braucht Geld.",
  notbremse: "Der Klub ist zu teuer und zieht die Notbremse.",
  "hoch-im-kurs": "Der Spieler steht gerade hoch im Kurs, der Klub verlangt entsprechend.",
  ersatz: "Der Klub will Platz für einen Zugang schaffen.",
};
