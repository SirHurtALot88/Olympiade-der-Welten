/**
 * ERWARTETER KADER AM WECHSELTAG (Chris 22.12., Stempel `seasonState.kaderAmWechsel`, Doku `docs/regeln/kader-am-wechsel.md`).
 *
 * Chris: „du kannst an Spieltag 3 schon mal einen Spieler verkaufen, weil der wechselt ja eh erst nach dem 10. Spieltag. Kannst dann am 8. Spieltag einen kaufen ...
 * sobald der 10. Spieltag ist, der eine geht, der andere kommt, hättest du auch wieder 12.“ Mindestkader 12 und Höchstkader (16 plus 2 U23) gelten für den Tag,
 * an dem die Wechsel vollzogen werden, nicht für den Tag der Zusage.
 *
 * Erwarteter Kader = heutiger Kader - zugesagte Abgänge + zugesagte bzw. vorgemerkte Zugänge. EINE Stelle für Angebote, KI-Gebote, Vorvertrag, Auslandsangebote,
 * Vollzug und Anzeige. Rein, ohne node:-Importe (läuft auch im Browser).
 */
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { entwicklungsplaetzeAnzahl, istEntwicklungsAlter } from "@/lib/foundation/entwicklungsplaetze-kader";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { istAuslandKlubId, sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { istMittelFensterOffen, mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { kaderWarnung, naechstesVerkaufsFenster } from "@/lib/market/vormerk-regel";
import { vorvertraegeDerSaison } from "@/lib/market/vorvertrag-lesen";
import { kaderAmWechselFuer } from "@/lib/resolve/kader-am-wechsel";
import { kaderGrenzenFuer } from "@/lib/resolve/kader-regel";

/** So viele Plätze darf ein KI-Klub zwischen Zusage und Vollzug offen haben (Chris: erst verkaufen, später nachkaufen). Danach muss er erst auffüllen. */
export const KI_OFFENE_LUECKEN = 1;

export function kaderAmWechselAktiv(gameState: GameState): boolean {
  // Ansichten fragen auch mit einem noch leeren Spielstand (ohne Saison): dann gilt nichts Neues.
  return gameState.season != null && kaderAmWechselFuer(gameState) === "neu";
}

/** Entscheidet eine KI ueber Abgaben dieses Teams (Auslandsklub, KI-Team oder Mensch mit delegierten Transfers)? Wer selbst entscheidet, wird nie gesperrt, nur gewarnt. */
export function kiEntscheidetAbgabe(gameState: GameState, teamId: string): boolean {
  if (istAuslandKlubId(teamId)) return true;
  const einstellung = getTeamControlSettings(gameState, teamId);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const modus = einstellung?.controlMode ?? (team?.humanControlled ? "manual" : "ai");
  return modus === "ai" || isBereichDelegiert(einstellung, "transfers");
}

export type KaderBewegungen = {
  /** Spieler, die sicher gehen (Verkauf vorgemerkt, Angebot angenommen, Auslandsangebot angenommen, Vorvertrag unterschrieben). */
  abgaenge: string[];
  /** Spieler beim Vermittler: gehen nur, wenn er einen Käufer findet. */
  vielleicht: string[];
  /** Spieler, die kommen (Kauf vorgemerkt, Angebot angenommen, Vorvertrag unterschrieben). */
  zugaenge: string[];
};

/** Der heutige Kader. Auslandsklubs stehen nicht in `rosters`, ihre Sicht liefert sie. */
function kaderIdsVon(gameState: GameState, teamId: string): string[] {
  return sichtFuerVerein(gameState, teamId).rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
}

/** Die noch nicht vollzogenen Wechsel eines Teams. Wer schon gebucht ist (nicht mehr bzw. schon im Kader), zählt nicht doppelt. */
export function kaderBewegungenFuer(gameState: GameState, teamId: string): KaderBewegungen {
  // Im Rechen-Merker einmal je Stand und Klub: die Gebots-Rechnung fragt je Ziel erneut. Die Listen nicht verändern.
  return gemerktJe("kader-bewegungen", gameState, teamId, () => rechneBewegungen(gameState, teamId));
}

function rechneBewegungen(gameState: GameState, teamId: string): KaderBewegungen {
  const imKader = new Set(kaderIdsVon(gameState, teamId));
  const state = gameState.seasonState;
  const saison = gameState.season.id;
  const abgaenge = new Set<string>();
  const vielleicht = new Set<string>();
  const zugaenge = new Set<string>();
  const geht = (playerId: string) => {
    if (imKader.has(playerId)) abgaenge.add(playerId);
  };
  const kommt = (playerId: string) => {
    if (!imKader.has(playerId)) zugaenge.add(playerId);
  };

  for (const v of state.verkaufVormerkungen ?? []) {
    if (v.teamId !== teamId || v.seasonId !== saison) continue;
    if (!v.vermittler) geht(v.playerId);
    else if (imKader.has(v.playerId)) vielleicht.add(v.playerId);
  }
  for (const v of state.kaufVormerkungen ?? []) {
    if (v.teamId === teamId && v.seasonId === saison) kommt(v.playerId);
  }
  for (const a of angeboteDerSaison(gameState)) {
    if (a.status !== "angenommen") continue;
    if (a.verkaeuferTeamId === teamId) geht(a.playerId);
    if (a.kaeuferTeamId === teamId) {
      kommt(a.playerId);
      // Gekoppelter Abgang: wer kauft, gibt dafür zuerst diesen Spieler ab.
      if (a.tauschAbgangPlayerId) geht(a.tauschAbgangPlayerId);
    }
  }
  for (const a of state.auslandsAngebotListe ?? []) {
    if (a.seasonId === saison && a.status === "angenommen" && a.teamId === teamId) geht(a.playerId);
  }
  for (const v of vorvertraegeDerSaison(gameState)) {
    if (v.status !== "zugesagt") continue;
    if (v.vonTeamId === teamId) geht(v.playerId);
    if (v.zielTeamId === teamId) kommt(v.playerId);
  }
  for (const id of abgaenge) vielleicht.delete(id);
  return { abgaenge: [...abgaenge], vielleicht: [...vielleicht], zugaenge: [...zugaenge] };
}

/** Die Spieler, die das Team nach dem Fenster hat. `mitVielleicht`: Vermittler-Aufträge zählen als Abgang (schlechtester Fall). */
export function erwarteteKaderIds(gameState: GameState, teamId: string, opts: { mitVielleicht?: boolean } = {}): Set<string> {
  const b = kaderBewegungenFuer(gameState, teamId);
  const ids = new Set(kaderIdsVon(gameState, teamId));
  for (const id of b.abgaenge) ids.delete(id);
  if (opts.mitVielleicht) for (const id of b.vielleicht) ids.delete(id);
  for (const id of b.zugaenge) ids.add(id);
  return ids;
}

/** Hat das Team ein zugesagtes Auslandsangebot, das noch nicht gebucht ist? (Die Auslandswechsel laufen nach den Angeboten.) */
export function wartetAufAuslandsVerkauf(gameState: GameState, teamId: string): boolean {
  return (gameState.seasonState.auslandsAngebotListe ?? []).some(
    (a) => a.seasonId === gameState.season.id && a.status === "angenommen" && a.teamId === teamId && gameState.rosters.some((r) => r.teamId === teamId && r.playerId === a.playerId),
  );
}

export function mindestKaderVon(gameState: GameState): number {
  return kaderGrenzenFuer(gameState).pflichtkader;
}

/**
 * Darf ein KI-Klub diesen Spieler (noch) abgeben? Gerechnet auf den Kader am Wechseltag im schlechtesten Fall: nach diesem Abgang bleiben mindestens
 * Mindestkader minus `KI_OFFENE_LUECKEN`. Gilt bei der Zusage UND beim Vollzug (dort steht
 * dieser Abgang schon in den Abgängen und wird nicht doppelt gezählt).
 */
export function kiAbgabeErlaubt(gameState: GameState, teamId: string, playerId: string, minimum: number = mindestKaderVon(gameState)): boolean {
  const ids = erwarteteKaderIds(gameState, teamId, { mitVielleicht: true });
  ids.delete(playerId);
  return ids.size >= minimum - KI_OFFENE_LUECKEN;
}

/**
 * Ist am Wechseltag Platz für diesen Spieler? Normale Plätze (16), darüber nur junge Spieler auf den Entwicklungsplätzen (bis 18), gerechnet auf den
 * erwarteten Kader. Dieselbe Regel wie beim Kauf (`darfAufEntwicklungsplatz`), nur auf den Kader am Wechseltag.
 */
export function platzAmWechsel(gameState: GameState, teamId: string, playerId: string): boolean {
  const ids = erwarteteKaderIds(gameState, teamId);
  ids.delete(playerId);
  return passtInKader(gameState, teamId, playerId, [...ids]);
}

/** Passt `playerId` zusätzlich zu `kaderIds` (normal 16, darüber nur Spieler bis 23, höchstens +2)? */
export function passtInKader(gameState: GameState, teamId: string, playerId: string, kaderIds: readonly string[]): boolean {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const identitaet = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const normalMax = getTeamPlayerMax(team, identitaet);
  const danach = kaderIds.length + 1;
  if (danach <= normalMax) return true;
  const plaetze = entwicklungsplaetzeAnzahl(gameState);
  if (plaetze <= 0 || danach > normalMax + plaetze || !istEntwicklungsAlter(alterVonSpieler(gameState, playerId))) return false;
  const junge = kaderIds.filter((id) => istEntwicklungsAlter(alterVonSpieler(gameState, id))).length + 1;
  return danach - normalMax <= junge;
}

/**
 * Hinweis für den Menschen: nach dem Fenster wären zu wenige Spieler da, mit der Frist zum Auffüllen. `zusatzAbgang` rechnet einen Verkauf mit, den er
 * gerade erwägt. Im offenen Fenster wirkt der Verkauf sofort. `null`, wenn genug bleiben. Nichts wird für ihn gekauft, verkaufen bleibt erlaubt.
 */
export function kaderWechselHinweis(gameState: GameState, teamId: string, opts: { zusatzAbgang?: string | null } = {}): string | null {
  const ids = erwarteteKaderIds(gameState, teamId, { mitVielleicht: true });
  if (opts.zusatzAbgang) ids.delete(opts.zusatzAbgang);
  const min = mindestKaderVon(gameState);
  if (ids.size >= min) return null;
  const mitte = mittelSpieltagNummer(gameState);
  const rest = `Vertragslose kannst du jederzeit holen. Ohne Ersatz spielst du mit ${ids.size} Spielern.`;
  if (istMittelFensterOffen(gameState) || istWechselFensterOffen(gameState)) {
    return `Danach hast du nur noch ${ids.size} Spieler, Minimum sind ${min}. Hol noch in diesem Fenster Ersatz. ${rest}`;
  }
  const zurMitte = naechstesVerkaufsFenster(gameState) === "mitte" && mitte != null;
  const wann = zurMitte ? `Nach dem Fenster nach Spieltag ${mitte}` : "Nach dem Saisonwechsel";
  const bis = zurMitte ? "bis zu diesem Fenster" : "bis zum Saisonwechsel";
  return `${wann} hättest du nur ${ids.size} Spieler, Minimum sind ${min}. Hol ${bis} Ersatz. ${rest}`;
}

/** Die Warnung vor einem Verkauf (Verkaufstisch, Kaderansicht): mit der Regel auf den Kader am Wechseltag, sonst wie bisher auf den heutigen. */
export function kaderVerkaufsWarnung(gameState: GameState, teamId: string, playerId: string | null, kaderVorher: number | null | undefined, minimum: number): string | null {
  if (kaderAmWechselAktiv(gameState)) return playerId ? kaderWechselHinweis(gameState, teamId, { zusatzAbgang: playerId }) : null;
  return kaderWarnung(kaderVorher, minimum);
}
