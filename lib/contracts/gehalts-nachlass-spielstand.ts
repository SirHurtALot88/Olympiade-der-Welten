/**
 * Anbindung des Gehaltsnachlasses an den Spielstand (`gehalts-nachlass.ts`): gilt die Regel, wie ist der Ruf, und schliesst die KI für dieses Team ab?
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { GEHALTS_NACHLASS, gehaltsNachlass, type GehaltsNachlass } from "@/lib/contracts/gehalts-nachlass";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { gehaltsNachlassAktivFuer } from "@/lib/resolve/gehalts-nachlass";
import { rufFuer } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { alleTraitsVon } from "@/lib/marketing/marketing-klausel";
import { herzAktiv, herzVerzicht, type HerzVerzicht } from "@/lib/wechsel/herz";

export type GehaltsNachlassKontext = {
  /** Sponsor-Ruf des Klubs (0 bis 100) oder `null`. */
  ruf: number | null;
  /** KI-Abschluss: es gibt keine Verhandlung, der Nachlass steckt direkt in der Forderung. */
  alsForderung: boolean;
  verlaengerung: boolean;
  /** Startdraft: der erwartete volle Kader, gegen den der Stammplatz gemessen wird statt gegen die paar schon Gedrafteten. */
  erwarteterKader?: readonly number[];
  /** Teil `herz`: was er diesem Klub aus Verbundenheit nachgibt (Heimkehr, Treue Seele). Fehlt = Regel aus. */
  herz?: (player: Player) => HerzVerzicht | null;
};

/** Schliesst hier die KI ab (KI-Klub oder an die KI delegierte Verträge eines Menschen)? */
export function kiSchliesstAb(gameState: GameState, teamId: string): boolean {
  const settings = getTeamControlSettings(gameState, teamId);
  if (!settings) return false;
  return settings.controlMode === "ai" || isBereichDelegiert(settings, "transfers");
}

/** `null`, solange die Regel nicht gilt: dann rechnet die Verhandlung wie bisher. */
export function gehaltsNachlassKontext(gameState: GameState, teamId: string, opts: { verlaengerung?: boolean } = {}): GehaltsNachlassKontext | null {
  if (!gehaltsNachlassAktivFuer(gameState)) return null;
  let ruf: number | null = null;
  try {
    const wert = rufFuer(gameState)[teamId]?.wert;
    ruf = typeof wert === "number" && Number.isFinite(wert) ? wert : null;
  } catch {
    ruf = null;
  }
  const verlaengerung = Boolean(opts.verlaengerung);
  return {
    ruf,
    alsForderung: kiSchliesstAb(gameState, teamId),
    verlaengerung,
    ...(herzAktiv(gameState) ? { herz: (player: Player) => herzVerzicht(gameState, player, teamId, verlaengerung) } : {}),
  };
}

export type GehaltsNachlassSpieler = { teamFit: number | null | undefined; rosterPlayers: readonly Player[]; angefressen?: boolean };

/** Der Nachlass EINES Spielers beim Klub, aus Spielstand-Daten (gleiche Eingaben wie in der Verhandlung). */
export function gehaltsNachlassVon(kontext: GehaltsNachlassKontext, player: Player, daten: GehaltsNachlassSpieler): GehaltsNachlass {
  const nachlass = gehaltsNachlass({
    teamFit: daten.teamFit,
    spielerStaerke: player.ovr,
    mitspielerStaerken: kontext.erwarteterKader ?? daten.rosterPlayers.filter((p) => p.id !== player.id).map((p) => p.ovr ?? 0),
    ruf: kontext.ruf,
    traits: alleTraitsVon(player),
    angefressen: daten.angefressen,
    verlaengerung: kontext.verlaengerung,
  });
  // Herz und Passung doppeln sich nicht: es zählt der größere Nachlass. Wer angefressen ist, schenkt nichts.
  const herz = daten.angefressen ? null : (kontext.herz?.(player) ?? null);
  if (!herz || herz.anteil <= nachlass.anteil) return nachlass;
  const stufe = herz.anteil >= GEHALTS_NACHLASS.STUFE_UNBEDINGT ? "unbedingt" : herz.anteil >= GEHALTS_NACHLASS.STUFE_GERN ? "gern" : "etwas";
  return { anteil: herz.anteil, stufe, gruende: [{ key: "treue", text: herz.grund }, ...nachlass.gruende.filter((g) => g.key !== "treue" && g.key !== "gier")] };
}

/**
 * Faktor auf das Gehalt, wo die KI ohne Verhandlung abschliesst (KI-Schnellkauf, Draft zu Festkonditionen): 1 solange die Regel aus ist.
 */
export function gehaltsNachlassFaktorFuerAbschluss(
  gameState: GameState,
  teamId: string,
  player: Player | null | undefined,
  daten: GehaltsNachlassSpieler,
): number {
  if (!player) return 1;
  const kontext = gehaltsNachlassKontext(gameState, teamId);
  return kontext ? 1 - gehaltsNachlassVon(kontext, player, daten).anteil : 1;
}
