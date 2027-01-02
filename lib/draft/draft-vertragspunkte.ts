/**
 * VERTRAGSPUNKTE BEIM DRAFT-PICK (Stempel `vertragsPunkte`, Doku `docs/regeln/vertrags-punkte.md`): was der Draft zur gemeinsamen
 * Rechnung beisteuert — die Rolle, die der Spieler erwartet, was er von sich aus verlangt und wie lange eine Klausel gilt.
 *
 * Es gibt keinen abgebenden Verein: eine Ausstiegsklausel verlangt deshalb keiner (beim Kauf nur, wer aus staerkerem Umfeld kommt),
 * anbieten kann man sie. Die Einsatzpraemie verlangt er wie beim Kauf.
 */
import type { GameState, KaderRolle, Player } from "@/lib/data/olyDataTypes";
import { rechneVertragsPunkte } from "@/lib/contracts/vertrags-punkte-rechnung";
import type { VertragsPunkteAnsicht, VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { ligaDraftDieserSaison } from "@/lib/draft/liga-draft-modell";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { hatEgoAnspruch, nimmtTieferRolleGelassen, rolleMitEgo, rolleNachRang } from "@/lib/market/kaderrolle";
import { ausstiegBasisFuer, ausstiegWunschFuer, spielerForderungFuer } from "@/lib/market/spieler-klauseln";
import type { DraftLaufzeitStempel } from "@/lib/resolve/draft-laufzeit";
import { vertragsPunkteAktivFuer } from "@/lib/resolve/vertrags-punkte";
import { verhandlungKlauselnAktivFuer } from "@/lib/resolve/verhandlung-klauseln";
import { verhandlungSpielerAktivFuer } from "@/lib/resolve/verhandlung-spieler";
import { verhandlungSpielraumAktivFuer } from "@/lib/resolve/verhandlung-spielraum";

/** Kadergroesse, auf die die Rolle bezogen wird: das Bezugsmass von `rolleNachRang` (14 Spieler: 1 Star, 2 Schluessel, 3 Stamm, ...). */
const ROLLEN_BEZUGSKADER = 14;
/** So viele Spieler aehnlichen Preises bestimmen, welche Staerke man fuer diesen Preis typisch bekommt. */
const NACHBARN = 10;

/** Am Draft-Tisch nur in Spielen mit Vertragslaenge im Draft: aeltere Drafts aendern sich nicht. */
const draftPunkteAktivFuer = (gameState: GameState) => vertragsPunkteAktivFuer(gameState) && (gameState.seasonState.draftLaufzeit as DraftLaufzeitStempel | null | undefined)?.ursprung === "neu";

/** Alle Spieler nach Marktwert, je Spielstand-Objekt einmal (die Vorschau rechnet bei jedem Klick). */
const nachPreisCache = new WeakMap<GameState["players"], Array<{ preis: number; ovr: number }>>();

function typischeStaerke(gameState: GameState, preis: number): number {
  let liste = nachPreisCache.get(gameState.players);
  if (!liste) {
    liste = gameState.players.map((p) => ({ preis: p.marketValue ?? 0, ovr: p.ovr ?? 0 })).sort((a, b) => a.preis - b.preis);
    nachPreisCache.set(gameState.players, liste);
  }
  let unten = 0;
  let oben = liste.length;
  while (unten < oben) {
    const mitte = (unten + oben) >> 1;
    if (liste[mitte]!.preis < preis) unten = mitte + 1;
    else oben = mitte;
  }
  const nah = liste.slice(Math.max(0, unten - NACHBARN), unten + NACHBARN).map((e) => e.ovr).sort((a, b) => a - b);
  return nah[Math.floor(nah.length / 2)] ?? 0;
}

/**
 * Der erwartete volle Kader dieses Teams: die schon Verpflichteten, dazu je freiem Platz bis 14 das, was die Kasse erwarten laesst
 * (lineare Preisleiter vom teuersten zum guenstigsten Platz, im Schnitt Kasse je Platz). Ohne diesen Massstab waere in einem leeren
 * Kader jeder „Star“ (Chris 24.12.).
 */
export function draftErwarteterKader(gameState: GameState, teamId: string, ohnePlayerId: string): Array<{ preis: number; ovr: number }> {
  const kader: Array<{ preis: number; ovr: number }> = [];
  for (const eintrag of gameState.rosters) {
    if (eintrag.teamId !== teamId || eintrag.playerId === ohnePlayerId) continue;
    const spieler = gameState.players.find((p) => p.id === eintrag.playerId);
    if (spieler) kader.push({ preis: eintrag.purchasePrice ?? spieler.marketValue ?? 0, ovr: spieler.ovr ?? 0 });
  }
  const frei = ROLLEN_BEZUGSKADER - kader.length;
  const jePlatz = Math.max(0, gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) / Math.max(1, frei);
  for (let platz = 1; platz <= frei; platz += 1) {
    const preis = (jePlatz * 2 * (frei + 1 - platz)) / (frei + 1);
    kader.push({ preis, ovr: typischeStaerke(gameState, preis) });
  }
  return kader;
}

/**
 * Die Rolle, die er erwartet: sein Rang nach Preis im erwarteten vollen Kader. Egomanen und Ehrgeizige eine Stufe hoeher, wie beim
 * Kauf.
 */
export function erwarteteRolleImDraft(gameState: GameState, teamId: string, player: Player, preis: number | null): KaderRolle {
  const wert = preis ?? player.marketValue ?? 0;
  const kader = draftErwarteterKader(gameState, teamId, player.id);
  const rang = 1 + kader.filter((e) => e.preis > wert).length;
  return rolleMitEgo(rolleNachRang(rang, Math.max(ROLLEN_BEZUGSKADER, kader.length + 1)), hatEgoAnspruch(player));
}

/**
 * Fuer „waere Stammspieler“ (Gehaltsnachlass): die Staerken des erwarteten vollen Kaders, solange der Pflichtkader nicht steht.
 * `undefined` = der eigene Kader reicht als Massstab (oder die Regel ist aus).
 */
export function draftStammMassstab(gameState: GameState, teamId: string, ohnePlayerId: string): number[] | undefined {
  if (!draftPunkteAktivFuer(gameState)) return undefined;
  const draft = ligaDraftDieserSaison(gameState);
  if (!draft || draft.status === "fertig") return undefined;
  const eigene = gameState.rosters.filter((e) => e.teamId === teamId && e.playerId !== ohnePlayerId).length;
  if (eigene >= draft.regeln.minKader) return undefined;
  return draftErwarteterKader(gameState, teamId, ohnePlayerId).map((e) => e.ovr);
}

/** Letzte Saison (Laufnummer), bis zu der eine beim Draft vereinbarte Klausel gilt: der Vertrag beginnt in dieser Saison. */
export function draftKlauselBis(gameState: GameState, laufzeit: number): number {
  return abloeseSaisonNr(gameState.season.id) + Math.max(1, Math.min(5, Math.round(laufzeit))) - 1;
}

/** `null`: an diesem Tisch gibt es die Punkte nicht (Regel aus oder kein laufender Draft). `wahl` `null` = seine Forderung. */
export function draftVertragsPunkte(
  gameState: GameState,
  teamId: string,
  player: Player,
  preis: number | null,
  wahl: VertragsPunkteWahl | null,
  laufzeit?: number | null,
): VertragsPunkteAnsicht | null {
  if (!draftPunkteAktivFuer(gameState)) return null;
  const draft = ligaDraftDieserSaison(gameState);
  if (!draft || draft.status === "fertig") return null;
  const rollen = verhandlungSpielerAktivFuer(gameState);
  const klauseln = verhandlungSpielraumAktivFuer(gameState) && verhandlungKlauselnAktivFuer(gameState);
  if (!rollen && !klauseln) return null;
  return rechneVertragsPunkte(gameState, {
    playerId: player.id,
    teamId,
    erwartet: rollen ? erwarteteRolleImDraft(gameState, teamId, player, preis) : null,
    bescheiden: nimmtTieferRolleGelassen(player),
    // Ohne abgebenden Verein (""): wie beim Kauf verlangt er hoechstens eine Praemie.
    forderung: klauseln ? spielerForderungFuer(gameState, player.id, teamId, "", preis) : null,
    // Ohne Kaderbezug (""): seine Wunschhoehe haengt nur an ihm und bleibt ueber den Draft gleich.
    klauseln: klauseln ? { basis: ausstiegBasisFuer(gameState, player, preis), wunsch: ausstiegWunschFuer(gameState, player, "") } : null,
    wahl,
    laufzeit,
  });
}
