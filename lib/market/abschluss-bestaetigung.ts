/**
 * ABSCHLUSS-BESTÄTIGUNG (Chris 22.12.): Sind sich Klub und Spieler einig, ist der Transfer noch nicht fest. Der Mensch sieht den Spieler noch einmal
 * und drückt „Akzeptieren“ oder „Abbrechen“. KI- und delegierte Teams bestätigen selbst. Unbestätigt verfällt es am nächsten Fensterende; bis dahin ist
 * das Geld reserviert. Stempel `abschlussBestaetigung` (nur neue Spiele), Doku `docs/regeln/abschluss-bestaetigung.md`.
 *
 * Drei Arten: Angebot zwischen Teams (`seasonState.angebote`), Einigung mit einem Vertragslosen (`kaufVormerkungen` mit `zusage`) und Vorvertrag.
 * Nur Lesen und reine Änderungen am Stand, nichts wird gebucht. Browser-tauglich (kein Import mit Server-Code).
 */
import type { AngebotVorgangRecord, GameLogEntry, GameState, VorvertragRecord } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { abschlussBestaetigungAktivFuer } from "@/lib/resolve/abschluss-bestaetigung";
import { verhandlungSpielerAktivFuer } from "@/lib/resolve/verhandlung-spieler";

export type KaufVormerkungEintrag = NonNullable<GameState["seasonState"]["kaufVormerkungen"]>[number];
export type AbschlussArt = "angebot" | "zusage" | "vorvertrag";

export const NICHT_BESTAETIGT_GRUND = "nicht_bestaetigt";
export const ABGEBROCHEN_GRUND = "abgebrochen";

export function abschlussAktiv(gameState: GameState): boolean {
  return abschlussBestaetigungAktivFuer(gameState, gameState.matchdayState?.matchdayId ?? null);
}

/** Entscheidet hier ein Mensch? Auslandsklubs, KI-Teams und Teams mit Transfers = KI nicht (wie `kiAntwortetFuer`, hier ohne Server-Abhängigkeiten). */
export function menschEntscheidet(gameState: GameState, teamId: string): boolean {
  if (istAuslandKlubId(teamId)) return false;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return false;
  const settings = getTeamControlSettings(gameState, teamId);
  if ((settings?.controlMode ?? (team.humanControlled ? "manual" : "ai")) === "ai") return false;
  return !isBereichDelegiert(settings, "transfers");
}

/** Wartet bei einem angenommenen Angebot noch ein Mensch auf das Gespräch mit dem Spieler? Dann ist der Wechsel noch nicht einmal einig. */
export function gespraechOffen(gameState: GameState, angebot: AngebotVorgangRecord): boolean {
  if (!verhandlungSpielerAktivFuer(gameState, gameState.matchdayState?.matchdayId ?? null)) return false;
  if (!menschEntscheidet(gameState, angebot.kaeuferTeamId)) return false;
  return (angebot.spieler?.phase ?? "offen") === "offen";
}

/** Welche Teams müssen dieses Angebot noch bestätigen? Leer = fest (oder noch nicht einig). */
export function angebotBestaetigungFehlt(gameState: GameState, angebot: AngebotVorgangRecord): string[] {
  if (angebot.status !== "angenommen" || angebot.seasonId !== gameState.season.id) return [];
  if (!abschlussAktiv(gameState) || gespraechOffen(gameState, angebot)) return [];
  const fehlt: string[] = [];
  // Der Käufer bestätigt immer. Der Verkäufer nur, wenn der Käufer seine Gegenforderung angenommen hat (sonst war sein „Annehmen“ schon das letzte Wort).
  const seiten = angebot.gegenAngenommen ? [angebot.kaeuferTeamId, angebot.verkaeuferTeamId] : [angebot.kaeuferTeamId];
  for (const teamId of seiten) {
    if (menschEntscheidet(gameState, teamId) && !(angebot.bestaetigtVon ?? []).includes(teamId)) fehlt.push(teamId);
  }
  return fehlt;
}

export function angebotWartetAufBestaetigung(gameState: GameState, angebot: AngebotVorgangRecord): boolean {
  return angebotBestaetigungFehlt(gameState, angebot).length > 0;
}

/** Hat der Käufer dieses angenommene Angebot schon bestätigt? Dann ist es fest und lässt sich nicht mehr zurücknehmen. */
export function angebotVomKaeuferBestaetigt(gameState: GameState, angebot: AngebotVorgangRecord): boolean {
  return angebot.status === "angenommen" && abschlussAktiv(gameState) && (angebot.bestaetigtVon ?? []).includes(angebot.kaeuferTeamId);
}

export function zusageWartet(eintrag: KaufVormerkungEintrag): boolean {
  return Boolean(eintrag.zusage) && eintrag.bestaetigung === "offen";
}

export function vorvertragWartet(eintrag: VorvertragRecord): boolean {
  return eintrag.status === "zugesagt" && eintrag.bestaetigungOffen === true;
}

export type OffeneBestaetigung =
  | { art: "angebot"; id: string; teamId: string; playerId: string; rolle: "kaeufer" | "verkaeufer"; angebot: AngebotVorgangRecord }
  | { art: "zusage"; id: string; teamId: string; playerId: string; rolle: "kaeufer"; zusage: KaufVormerkungEintrag }
  | { art: "vorvertrag"; id: string; teamId: string; playerId: string; rolle: "kaeufer"; vorvertrag: VorvertragRecord };

/** Alles, was dieses Team noch bestätigen muss. */
export function offeneBestaetigungenFuer(gameState: GameState, teamId: string): OffeneBestaetigung[] {
  const liste: OffeneBestaetigung[] = [];
  for (const a of gameState.seasonState.angebote ?? []) {
    if (!angebotBestaetigungFehlt(gameState, a).includes(teamId)) continue;
    liste.push({ art: "angebot", id: a.id, teamId, playerId: a.playerId, rolle: a.kaeuferTeamId === teamId ? "kaeufer" : "verkaeufer", angebot: a });
  }
  for (const v of gameState.seasonState.kaufVormerkungen ?? []) {
    if (v.teamId !== teamId || v.seasonId !== gameState.season.id || !zusageWartet(v)) continue;
    liste.push({ art: "zusage", id: v.id, teamId, playerId: v.playerId, rolle: "kaeufer", zusage: v });
  }
  for (const v of gameState.seasonState.vorvertraege ?? []) {
    if (v.zielTeamId !== teamId || v.seasonId !== gameState.season.id || !vorvertragWartet(v)) continue;
    liste.push({ art: "vorvertrag", id: v.id, teamId, playerId: v.playerId, rolle: "kaeufer", vorvertrag: v });
  }
  return liste;
}

function ersetzeAngebot(gameState: GameState, neu: AngebotVorgangRecord): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, angebote: (gameState.seasonState.angebote ?? []).map((a) => (a.id === neu.id ? neu : a)) } };
}

export type AbschlussErgebnis = { ok: true; gameState: GameState } | { ok: false; grund: "nicht_mehr_offen" };

/** „Akzeptieren“. Rein; gebucht wird danach wie bisher (im offenen Fenster sofort, sonst beim nächsten). */
export function bestaetigeAbschluss(gameState: GameState, teamId: string, art: AbschlussArt, id: string): AbschlussErgebnis {
  const offen = offeneBestaetigungenFuer(gameState, teamId).find((e) => e.art === art && e.id === id);
  if (!offen) return { ok: false, grund: "nicht_mehr_offen" };
  if (offen.art === "angebot") {
    return { ok: true, gameState: ersetzeAngebot(gameState, { ...offen.angebot, bestaetigtVon: [...(offen.angebot.bestaetigtVon ?? []), teamId] }) };
  }
  if (offen.art === "zusage") {
    const kaufVormerkungen = (gameState.seasonState.kaufVormerkungen ?? []).map((v) => (v.id === id ? { ...v, bestaetigung: undefined } : v));
    return { ok: true, gameState: { ...gameState, seasonState: { ...gameState.seasonState, kaufVormerkungen } } };
  }
  const vorvertraege = (gameState.seasonState.vorvertraege ?? []).map((v) => (v.id === id ? { ...v, bestaetigungOffen: false } : v));
  return { ok: true, gameState: { ...gameState, seasonState: { ...gameState.seasonState, vorvertraege } } };
}

/** „Abbrechen“: kostet nichts, nichts bleibt reserviert, keine Verstimmung. Rein. */
export function brecheAbschlussAb(gameState: GameState, teamId: string, art: AbschlussArt, id: string): AbschlussErgebnis {
  const offen = offeneBestaetigungenFuer(gameState, teamId).find((e) => e.art === art && e.id === id);
  if (!offen) return { ok: false, grund: "nicht_mehr_offen" };
  if (offen.art === "angebot") {
    const status = offen.rolle === "kaeufer" ? "zurueckgenommen" : "abgelehnt";
    const neu: AngebotVorgangRecord = { ...offen.angebot, status, reserviert: 0, grund: ABGEBROCHEN_GRUND, aktualisiertAm: gameState.matchdayState?.matchdayId ?? null };
    return { ok: true, gameState: ersetzeAngebot(gameState, neu) };
  }
  if (offen.art === "zusage") {
    const kaufVormerkungen = (gameState.seasonState.kaufVormerkungen ?? []).filter((v) => v.id !== id);
    return { ok: true, gameState: { ...gameState, seasonState: { ...gameState.seasonState, kaufVormerkungen } } };
  }
  const vorvertraege = (gameState.seasonState.vorvertraege ?? []).map((v) => (v.id === id ? { ...v, status: "zurueckgezogen" as const, grund: ABGEBROCHEN_GRUND, bestaetigungOffen: false } : v));
  return { ok: true, gameState: { ...gameState, seasonState: { ...gameState.seasonState, vorvertraege } } };
}

const verfallZeile = (gameState: GameState, teamId: string, playerId: string, jetzt: string): GameLogEntry => ({
  id: `abschluss-verfallen-${gameState.season.id}-${teamId}-${playerId}`,
  type: "transfer" as const,
  message: `Nicht bestätigt: Der Wechsel von ${gameState.players.find((p) => p.id === playerId)?.name ?? "Spieler"} (${gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId}) ist verfallen.`,
  createdAt: jetzt,
});

/** Vor den Verträgen zum Saisonende: ein unbestätigter Vorvertrag gilt nicht. Rein; dieselbe Referenz ohne Änderung. */
export function ohneUnbestaetigteVorvertraege(gameState: GameState, jetzt: string = new Date().toISOString()): GameState {
  const offene = (gameState.seasonState.vorvertraege ?? []).filter((v) => v.seasonId === gameState.season.id && vorvertragWartet(v));
  if (offene.length === 0) return gameState;
  const ids = new Set(offene.map((v) => v.id));
  return {
    ...gameState,
    logs: [...(gameState.logs ?? []), ...offene.map((v) => verfallZeile(gameState, v.zielTeamId, v.playerId, jetzt))],
    seasonState: {
      ...gameState.seasonState,
      vorvertraege: (gameState.seasonState.vorvertraege ?? []).map((v) => (ids.has(v.id) ? { ...v, status: "gescheitert" as const, grund: NICHT_BESTAETIGT_GRUND, bestaetigungOffen: false } : v)),
    },
  };
}

/** Ist mit dem gerade gebuchten Spieltag ein Transferfenster zu Ende gegangen? (Saisonmitte oder Saisonwechsel, also nach Spieltag 1.) */
function fensterGeradeZu(gameState: GameState): boolean {
  if ((gameState.gamePhase ?? "season_active") !== "season_active") return false;
  const naechster = gameState.season.currentMatchday ?? 1;
  const mitte = mittelSpieltagNummer(gameState);
  return naechster === 2 || (mitte != null && naechster === mitte + 2);
}

/** Am Fensterende: was nicht bestätigt ist, verfällt (mit einer Zeile im Verlauf). Rein; dieselbe Referenz, wenn nichts verfällt. */
export function verfalleUnbestaetigte(gameState: GameState, jetzt: string = new Date().toISOString()): GameState {
  if (!fensterGeradeZu(gameState) || !abschlussAktiv(gameState)) return gameState;
  const verfallen: Array<{ teamId: string; playerId: string }> = [];

  const angebote = (gameState.seasonState.angebote ?? []).map((a) => {
    const fehlt = angebotBestaetigungFehlt(gameState, a);
    if (fehlt.length === 0) return a;
    verfallen.push({ teamId: fehlt[0]!, playerId: a.playerId });
    return { ...a, status: "verfallen" as const, reserviert: 0, grund: NICHT_BESTAETIGT_GRUND, aktualisiertAm: gameState.matchdayState?.matchdayId ?? null };
  });
  const kaufVormerkungen = (gameState.seasonState.kaufVormerkungen ?? []).filter((v) => {
    if (!zusageWartet(v)) return true;
    if (v.seasonId === gameState.season.id) verfallen.push({ teamId: v.teamId, playerId: v.playerId });
    return false;
  });
  const vorvertraege = (gameState.seasonState.vorvertraege ?? []).map((v) => {
    if (!vorvertragWartet(v) || v.seasonId !== gameState.season.id) return v;
    verfallen.push({ teamId: v.zielTeamId, playerId: v.playerId });
    return { ...v, status: "gescheitert" as const, grund: NICHT_BESTAETIGT_GRUND, bestaetigungOffen: false };
  });
  if (verfallen.length === 0) return gameState;

  const zeilen = verfallen.map((e) => verfallZeile(gameState, e.teamId, e.playerId, jetzt));
  return {
    ...gameState,
    logs: [...(gameState.logs ?? []), ...zeilen],
    seasonState: {
      ...gameState.seasonState,
      ...(gameState.seasonState.angebote ? { angebote } : {}),
      ...(gameState.seasonState.kaufVormerkungen ? { kaufVormerkungen } : {}),
      ...(gameState.seasonState.vorvertraege ? { vorvertraege } : {}),
    },
  };
}
