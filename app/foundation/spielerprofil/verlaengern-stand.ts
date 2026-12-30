import { istSportinvalide, SPORTINVALIDE_TEXT } from "@/lib/alter/karriere-aus-lesen";
import { fruehStatus } from "@/lib/contracts/frueh-verlaengern";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { IN_SAISON_MINDEST_LAUFZEIT, pruefeInSaisonVerlaengerung, verlaengernSperrText } from "@/lib/contracts/verlaengerung-in-saison";
import { darfVertragsentscheidungTrotzPhase } from "@/lib/contracts/vertragsentscheidung";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { vertragsZeit } from "@/lib/foundation/spielerprofil-vertrag-modell";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { verlaengernStatus } from "@/lib/foundation/team-seite-karten";
import { vorvertragOffeneAngebote, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import type { VertragsAktionen } from "./TabVertrag";

/**
 * Ob „Verlängern“ gerade geht, mit kurzem Grund für den gesperrten Knopf. Eine Stelle für den Profilkopf (alle Reiter) und den Reiter Vertrag,
 * damit beide nie etwas Verschiedenes sagen. Die Regeln selbst stehen in `verlaengernStatus` und `verlaengernSperrText` (wie der Server).
 */
export function verlaengernStand(
  gameState: GameState,
  eintrag: RosterEntry,
  aktionen: Pick<VertragsAktionen, "darfHandeln" | "grundGesperrt">,
  /** Verlängerungswille aus der Moral; wer ablehnt, den nimmt auch der Server nicht an. */
  absicht?: string | null,
) {
  const zeit = vertragsZeit(gameState, eintrag);
  const frei = istFreigegeben(gameState, eintrag);
  const zugesagt = Boolean(vorvertragZugesagt(gameState, eintrag.playerId));
  // Wie der Server: liegen fremde Angebote vor, darf auch ein Draft-Pick aus Saison 1 dagegen halten.
  const haeltDagegen =
    vorvertragOffeneAngebote(gameState, eintrag.playerId).length > 0 &&
    pruefeInSaisonVerlaengerung(gameState, eintrag, IN_SAISON_MINDEST_LAUFZEIT).every((grund) => grund === "in_season_renewal_draft_s1");
  const sperr = haeltDagegen ? null : verlaengernSperrText(gameState, eintrag);
  // Dieselben beiden Riegel wie in `/api/contracts/renewal`: Spielphase (mit Nachholen alter Entscheidungen) und Moral.
  const phaseZu = !evaluateGamePhaseAction(gameState, "renew_contract").allowed && !darfVertragsentscheidungTrotzPhase(eintrag, gameState);
  const willNicht = absicht === "refuses_extension";
  const frueh = fruehStatus(gameState, eintrag);
  const status = verlaengernStatus({
    frueh,
    vertragBis: zeit.endSaison,
    restSaisons: eintrag.contractLength,
    darfVerwalten: aktionen.darfHandeln,
    aktionenFrei: true,
    inSaisonOffen: true,
    beschaeftigt: false,
    phasenHinweis: aktionen.grundGesperrt,
    sperrText: sperr,
  });
  const geht = aktionen.darfHandeln && status.aktiv && !frei && !zugesagt && !phaseZu && !willNicht;
  const kurz = geht
    ? null
    : !aktionen.darfHandeln
      ? "nur ansehen"
      : frei
        ? "freigegeben"
        : zugesagt
          ? "Vorvertrag"
          : !zeit.letztesJahr && !frueh
            ? `ab Saison ${zeit.endSaison ?? "–"}`
            : frueh?.sperrText
              ? "geht nicht"
            : sperr === "erst am Saisonende möglich"
              ? "am Saisonende"
              : willNicht
                ? "will nicht"
                : "geht nicht";
  const titel = !aktionen.darfHandeln
    ? (aktionen.grundGesperrt ?? status.titel)
    : frei
      ? "Freigegeben: erst im Reiter Vertrag zurücknehmen."
      : zugesagt
        ? "Es gibt schon einen Vorvertrag."
        : status.aktiv && willNicht
          ? "Will nicht verlängern (Moral)."
          : status.aktiv && phaseZu
            ? "In dieser Spielphase nimmt das Büro keine Verlängerung an."
            : status.titel;
  if (istSportinvalide(gameState, eintrag.playerId)) return { geht: false, kurz: "Karriereende", titel: SPORTINVALIDE_TEXT, status };
  return { geht, kurz, titel, status };
}
