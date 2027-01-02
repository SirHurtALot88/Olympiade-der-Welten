/**
 * VERTRAGSPUNKTE AUSSERHALB DES DRAFTS (Doku `docs/regeln/vertrags-punkte.md`): was Verlaengerung, Vertragslose und der Kauf vom Klub
 * zur gemeinsamen Rechnung (`vertrags-punkte-rechnung.ts`) beisteuern. Anbieten kann man in jedem Spielstand (Stempel `vertragsPunkte`);
 * von sich aus verlangt der Spieler Rolle und Klauseln nur, wo die Verhandlungs-Stempel der neuen Spiele das schon tun.
 */
import type { GameState, KaderRolle, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { offeneErfolgsBoni } from "@/lib/contracts/erfolgsgehalt-spielstand";
import { gesamtPunkteFaktor } from "@/lib/contracts/vertrags-punkte";
import { istOffenePraemie, rechneVertragsPunkte } from "@/lib/contracts/vertrags-punkte-rechnung";
import type { VertragsPunkteAnsicht, VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { hatEgoAnspruch, nimmtTieferRolleGelassen, rolleMitEgo, rolleNachRang, rollenIndex } from "@/lib/market/kaderrolle";
import { ausstiegVielfachesBegrenzen } from "@/lib/market/klauseln";
import { lesePraemienWahl } from "@/lib/contracts/einsatz-praemie";
import { ausstiegBasisFuer, ausstiegGilt, ausstiegWunschFuer, spielerForderungFuer, type SpielerForderung } from "@/lib/market/spieler-klauseln";
import { einsaetzeDieserSaison } from "@/lib/morale/einsaetze-saison";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { vertragsPunkteAktivFuer } from "@/lib/resolve/vertrags-punkte";
import { verhandlungKlauselnAktivFuer } from "@/lib/resolve/verhandlung-klauseln";
import { verhandlungSpielerAktivFuer } from "@/lib/resolve/verhandlung-spieler";
import { verhandlungSpielraumAktivFuer } from "@/lib/resolve/verhandlung-spielraum";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";

/** Unter diese Kadergroesse rechnet die erwartete Rolle nicht: im halbleeren Kader waere sonst jeder „Star“. */
export const MINDEST_BEZUGSKADER = 12;

/**
 * Die Zahl, die man als Staerke sieht (Akte, Tisch). Nie `ovr ?? rating`: `ovr` fehlt bei den meisten und liegt auf einer anderen Skala,
 * dadurch stand ein Star im eigenen Kader als „Reserve“ im Vertrag (01.01.).
 */
function sichtbareStaerken(gameState: GameState, spieler: readonly Player[]): number[] {
  const gezeigt = spieler.map((p) => potenzialAnzeigeFuer(gameState, p.id)?.staerke ?? null);
  // Ganzer Vergleich auf einer Skala: fehlt einem die Anzeige (ohne Attribute), zaehlt fuer alle `rating`.
  return gezeigt.every((w) => w != null) ? (gezeigt as number[]) : spieler.map((p) => p.rating ?? 0);
}

/** Regelmaessig heisst wie beim Grund „spielt hier regelmaessig“ (Zwei Ja): ab 5 gewerteten Spieltagen mindestens jeder zweite. */
function spieltRegelmaessig(gameState: GameState, playerId: string): boolean {
  const gewertet = gebuchteSpieltage(gameState);
  const einsaetze = einsaetzeDieserSaison((gameState.playerFormState ?? []).find((z) => z.playerId === playerId), gameState.season.id);
  return einsaetze != null && gewertet >= 5 && einsaetze / gewertet >= 0.5;
}

/**
 * Die Rolle, die er in diesem Kader erwartet: Rang nach Staerke, Egomanen und Ehrgeizige eine Stufe hoeher (wie beim Kauf).
 * Mit dem Spieler-Tisch (nur Spiele mit dem Teil, 28.12.) gilt fuer Tisch, Brief und Akte: Staerke ist die Zahl, die man sieht,
 * und wer regelmaessig spielt, erwartet mindestens Rotation.
 */
export function erwarteteRolleImTeam(gameState: GameState, teamId: string, player: Player): KaderRolle {
  if (spielerTischAktiv(gameState)) {
    const imKader = new Set(gameState.rosters.filter((e) => e.teamId === teamId && e.playerId !== player.id).map((e) => e.playerId));
    const andere = gameState.players.filter((p) => imKader.has(p.id));
    const [eigene, ...uebrige] = sichtbareStaerken(gameState, [player, ...andere]);
    const rang = uebrige.filter((w) => w > eigene!).length + 1;
    const nachRang = rolleMitEgo(rolleNachRang(rang, Math.max(MINDEST_BEZUGSKADER, andere.length + 1)), hatEgoAnspruch(player));
    return spieltRegelmaessig(gameState, player.id) && rollenIndex(nachRang) > rollenIndex("rotation") ? "rotation" : nachRang;
  }
  const eigener = gameState.rosters.find((e) => e.teamId === teamId && e.playerId === player.id) ?? null;
  const staerke = getPlayerRosterStrength(player, eigener);
  let besser = 0;
  let andere = 0;
  for (const eintrag of gameState.rosters) {
    if (eintrag.teamId !== teamId || eintrag.playerId === player.id) continue;
    const spieler = gameState.players.find((p) => p.id === eintrag.playerId);
    if (!spieler) continue;
    andere += 1;
    if (getPlayerRosterStrength(spieler, eintrag) > staerke) besser += 1;
  }
  return rolleMitEgo(rolleNachRang(besser + 1, Math.max(MINDEST_BEZUGSKADER, andere + 1)), hatEgoAnspruch(player));
}

const verlangtRolle = (gameState: GameState) => verhandlungSpielerAktivFuer(gameState);
const verlangtKlauseln = (gameState: GameState) => verhandlungSpielraumAktivFuer(gameState) && verhandlungKlauselnAktivFuer(gameState);

/** Seine Ausgangslage an diesem Tisch: bestehende Zusagen, sonst das, was er verlangt. */
function ausgangsWahl(
  gameState: GameState,
  teamId: string,
  player: Player,
  eintrag: RosterEntry | null,
  erwartet: KaderRolle,
  basis: number,
  praemieGefordert: boolean,
): VertragsPunkteWahl {
  const klausel = eintrag && ausstiegGilt(gameState, eintrag) ? eintrag.ausstiegsKlausel : null;
  const laufende = (gameState.seasonState.klauselVertraege ?? []).find((v) => istOffenePraemie(v, player.id, teamId));
  const laeuft = Boolean(laufende);
  // Eine frei gewählte Prämie bleibt vorgewählt, wie sie läuft (sonst ersetzte der neue Vertrag sie still durch den Standard).
  const praemie = laufende?.frei && laufende.betrag ? lesePraemienWahl({ art: laufende.einmalig ? "summe" : "einsatz", betrag: laufende.betrag, schwelle: laufende.einsaetze }) : null;
  return {
    rolle: eintrag?.rollenVersprechen?.rolle ?? (verlangtRolle(gameState) ? erwartet : null),
    ausstiegVielfaches: klausel ? ausstiegVielfachesBegrenzen(klausel.betrag / basis, klausel.betrag / basis) : null,
    einsatzPraemie: laeuft || praemieGefordert,
    ...(praemie ? { praemie } : {}),
  };
}

function tischPunkte(
  gameState: GameState,
  teamId: string,
  player: Player,
  eintrag: RosterEntry | null,
  preis: number | null,
  wahl: VertragsPunkteWahl | null,
  laufzeit?: number | null,
): VertragsPunkteAnsicht | null {
  if (!vertragsPunkteAktivFuer(gameState)) return null;
  const erwartet = erwarteteRolleImTeam(gameState, teamId, player);
  // Kein abgebender Verein (eigener Klub bzw. keiner): wie im Draft verlangt er hoechstens eine Einsatzpraemie.
  const forderung = verlangtKlauseln(gameState) ? spielerForderungFuer(gameState, player.id, teamId, eintrag ? teamId : "", preis) : null;
  const basis = ausstiegBasisFuer(gameState, player, preis);
  return rechneVertragsPunkte(gameState, {
    playerId: player.id,
    teamId,
    erwartet,
    rolleOffen: !verlangtRolle(gameState),
    bescheiden: nimmtTieferRolleGelassen(player),
    forderung,
    klauseln: { basis, wunsch: ausstiegWunschFuer(gameState, player, teamId) },
    laufzeit,
    wahl: wahl ?? { ...ausgangsWahl(gameState, teamId, player, eintrag, erwartet, basis, forderung?.art === "praemie"), erfolg: offeneErfolgsBoni(gameState, teamId, player.id) },
  });
}

/** Verlaengerung: Ausgangslage sind die heutigen Zusagen; die neue Vereinbarung ersetzt sie. `wahl` `null` = Ausgangslage. */
export function verlaengerungsPunkte(gameState: GameState, teamId: string, player: Player, eintrag: RosterEntry, wahl: VertragsPunkteWahl | null, laufzeit?: number | null): VertragsPunkteAnsicht | null {
  return tischPunkte(gameState, teamId, player, eintrag, eintrag.purchasePrice ?? null, wahl, laufzeit);
}

/** Vertragslose: kein bestehender Vertrag. */
export function vertragslosPunkte(gameState: GameState, teamId: string, player: Player, preis: number | null, wahl: VertragsPunkteWahl | null, laufzeit?: number | null): VertragsPunkteAnsicht | null {
  return tischPunkte(gameState, teamId, player, null, preis, wahl, laufzeit);
}

/**
 * Kauf vom Klub: Rolle und Verlangtes stehen schon im Spielergespraech. Hier nur, was man von sich aus zusaetzlich anbieten kann
 * (`verlangt` = die Art, die er selbst fordert und die darum nicht doppelt erscheint).
 */
export function freiwilligePunkte(
  gameState: GameState,
  teamId: string,
  player: Player,
  preis: number | null,
  verlangt: "ausstieg" | "praemie" | null,
  wahl: VertragsPunkteWahl | null,
  laufzeit?: number | null,
  /** Stempel `angebotsRegel`: seine Prämien-Forderung wird hier mit erfüllt (Art und Höhe frei), nicht im Forderungs-Schalter. */
  praemienForderung?: SpielerForderung | null,
): VertragsPunkteAnsicht | null {
  if (!vertragsPunkteAktivFuer(gameState)) return null;
  const ansicht = rechneVertragsPunkte(gameState, {
    playerId: player.id,
    teamId,
    erwartet: null,
    bescheiden: false,
    forderung: praemienForderung ?? null,
    klauseln: { basis: ausstiegBasisFuer(gameState, player, preis), wunsch: ausstiegWunschFuer(gameState, player, teamId) },
    laufzeit,
    wahl: {
      rolle: null,
      ausstiegVielfaches: verlangt === "ausstieg" ? null : (wahl?.ausstiegVielfaches ?? null),
      einsatzPraemie: verlangt === "praemie" && !praemienForderung ? false : (wahl?.einsatzPraemie ?? false),
      praemie: wahl?.praemie,
      erfolg: wahl?.erfolg,
    },
  });
  return { ...ansicht, ausstieg: verlangt === "ausstieg" ? null : ansicht.ausstieg, praemie: verlangt === "praemie" && !praemienForderung ? null : ansicht.praemie };
}

/** Der Faktor auf seine Forderung, in denselben Grenzen wie der Rollen-Faktor beim Kauf. */
export function punkteFaktorVon(ansicht: VertragsPunkteAnsicht | null | undefined): number {
  return gesamtPunkteFaktor(ansicht);
}
