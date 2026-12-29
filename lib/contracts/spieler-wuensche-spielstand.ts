/**
 * Anschluss der Wünsche (`spieler-wuensche.ts`) an den Spielstand: gilt der Stempel, was weiß die Verhandlung über diesen Tisch.
 * Mensch und KI lesen dieselbe Funktion (gezeigt = gebucht).
 */
import type { ContractShape, GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { alterVerlaufFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { wunschWahlFuer } from "@/lib/contracts/spieler-wuensche";
import type { WunschKontext } from "@/lib/contracts/spieler-wuensche-typen";
import { erwarteteRolleImTeam } from "@/lib/contracts/tisch-vertragspunkte";
import type { VertragsPunkteAnsicht } from "@/lib/contracts/vertrags-punkte";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { spielerWuenscheFuer } from "@/lib/resolve/spieler-wuensche";
import { vertragsPunkteAktivFuer } from "@/lib/resolve/vertrags-punkte";

export function spielerWuenscheAktiv(gameState: GameState): boolean {
  return spielerWuenscheFuer(gameState) === "neu";
}

/** Unter dieser Moral gibt er nichts nach (dort will er auch nur noch kurz). */
const UNZUFRIEDEN_UNTER = 48;

/** Unzufrieden ohne Blick auf das Angebot (Spielzeit, Stimmung, Wechselwunsch). */
export function istUnzufrieden(gameState: GameState, teamId: string, playerId: string): boolean {
  const moral = assessPlayerMorale({ gameState, playerId, teamId, renewalSalaryPreview: null });
  if (!moral) return false;
  if (moral.contractIntent === "refuses_extension") return true;
  if (moral.contractIntent === "considering_exit" && !moral.nurWechselwunsch) return true;
  return moral.morale < UNZUFRIEDEN_UNTER;
}

const rabattAus = (prozent: number | null | undefined) => (prozent != null && prozent < 0 ? 1 + prozent / 100 : undefined);

/**
 * `null`, solange die Regel nicht gilt. `punkte`: die Zusagen dieses Angebots (Tisch); ohne sie gelten die heutigen Zusagen am Kadereintrag
 * (KI, Schnellweg: dort bleibt beim Verlängern alles, wie es ist).
 */
/** Vorzeitig verlängern heißt länger als die Restlaufzeit (`early_renewal_must_extend`). */
const kuerzesteLaufzeitFuer = (eintrag: RosterEntry) => ((eintrag.contractLength ?? 1) > 1 ? Math.min(5, (eintrag.contractLength ?? 1) + 1) : 1);

export function wunschKontextFuer(
  gameState: GameState,
  teamId: string,
  player: Player | null,
  eintrag: RosterEntry,
  punkte: VertragsPunkteAnsicht | null,
  unzufrieden?: boolean,
): WunschKontext | null {
  if (!player || !spielerWuenscheAktiv(gameState)) return null;
  const rolle = punkte?.rolle?.optionen.find((o) => o.key === punkte.wahl.rolle);
  return {
    alter: alterVonSpieler(gameState, player.id),
    erwartet: vertragsPunkteAktivFuer(gameState) ? erwarteteRolleImTeam(gameState, teamId, player) : null,
    unzufrieden: unzufrieden ?? istUnzufrieden(gameState, teamId, player.id),
    gehaltHeute: eintrag.salary ?? 0,
    laesstNach: alterVerlaufFuer(gameState, player)?.laesstNach ?? false,
    kuerzesteLaufzeit: kuerzesteLaufzeitFuer(eintrag),
    angebot: {
      rolle: punkte ? punkte.wahl.rolle : (eintrag.rollenVersprechen?.rolle ?? null),
      praemie: punkte?.wahl.einsatzPraemie ?? false,
      ausstieg: punkte ? punkte.wahl.ausstiegVielfaches != null : Boolean(eintrag.ausstiegsKlausel),
      tabellenPlatz: gameState.seasonState.standings?.[teamId]?.rank ?? null,
    },
    punkteRabatt: punkte
      ? {
          rolle: rabattAus(rolle?.prozent),
          praemie: punkte.wahl.einsatzPraemie ? rabattAus(punkte.praemie?.prozentMit) : undefined,
          ausstieg: punkte.wahl.ausstiegVielfaches != null ? rabattAus(punkte.ausstieg?.prozentMit) : undefined,
        }
      : {},
  };
}

/** Die Form, die die KI ihm anbietet, wenn er sich frühes Geld wünscht und die Kasse es trägt; sonst `null`. */
export function kiWunschForm(
  gameState: GameState,
  teamId: string,
  player: Player | null,
  eintrag: RosterEntry,
  input: { kasse: number | null; idealLength: number; shapePreference: ContractShape },
): ContractShape | null {
  if (!player || !spielerWuenscheAktiv(gameState)) return null;
  const wahl = wunschWahlFuer({
    playerId: player.id,
    traits: [...player.traitsPositive, ...player.traitsNegative],
    alter: alterVonSpieler(gameState, player.id),
    kuerzesteLaufzeit: kuerzesteLaufzeitFuer(eintrag),
    idealLength: input.idealLength,
    shapePreference: input.shapePreference,
    erwartet: vertragsPunkteAktivFuer(gameState) ? erwarteteRolleImTeam(gameState, teamId, player) : null,
  });
  if (!wahl.some((w) => w.key === "geld_vorne")) return null;
  // Front-loaded zahlt die erste Saison rund ein Viertel mehr: nur mit reichlich Kasse.
  const gehaltsSumme = gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0);
  return (input.kasse ?? 0) >= 1.5 * gehaltsSumme + (eintrag.salary ?? 0) ? "front_loaded" : null;
}
