import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { verlaengernSperrText } from "@/lib/contracts/verlaengerung-in-saison";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { vertragsZeit } from "@/lib/foundation/spielerprofil-vertrag-modell";
import { verlaengernStatus } from "@/lib/foundation/team-seite-karten";
import { vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import type { VertragsAktionen } from "./TabVertrag";

/**
 * Ob „Verlängern“ gerade geht, mit kurzem Grund für den gesperrten Knopf. Eine Stelle für den Profilkopf (alle Reiter) und den Reiter Vertrag,
 * damit beide nie etwas Verschiedenes sagen. Die Regeln selbst stehen in `verlaengernStatus` und `verlaengernSperrText` (wie der Server).
 */
export function verlaengernStand(gameState: GameState, eintrag: RosterEntry, aktionen: Pick<VertragsAktionen, "darfHandeln" | "grundGesperrt">) {
  const zeit = vertragsZeit(gameState, eintrag);
  const frei = istFreigegeben(gameState, eintrag);
  const zugesagt = Boolean(vorvertragZugesagt(gameState, eintrag.playerId));
  const sperr = verlaengernSperrText(gameState, eintrag);
  const status = verlaengernStatus({
    restSaisons: eintrag.contractLength,
    darfVerwalten: aktionen.darfHandeln,
    aktionenFrei: true,
    inSaisonOffen: true,
    beschaeftigt: false,
    phasenHinweis: aktionen.grundGesperrt,
    sperrText: sperr,
  });
  const geht = aktionen.darfHandeln && status.aktiv && !frei && !zugesagt;
  const kurz = geht
    ? null
    : !aktionen.darfHandeln
      ? "nur ansehen"
      : frei
        ? "freigegeben"
        : zugesagt
          ? "Vorvertrag"
          : !zeit.letztesJahr
            ? `ab Saison ${zeit.endSaison ?? "–"}`
            : sperr === "erst am Saisonende möglich"
              ? "am Saisonende"
              : "geht nicht";
  const titel = !aktionen.darfHandeln
    ? (aktionen.grundGesperrt ?? status.titel)
    : frei
      ? "Freigegeben: erst im Reiter Vertrag zurücknehmen."
      : zugesagt
        ? "Es gibt schon einen Vorvertrag."
        : status.titel;
  return { geht, kurz, titel, status };
}
