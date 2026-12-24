/**
 * LIEBLINGSSPIELER-ZIEL „verlängern“ (Stempel `lieblingZiel`, Doku `docs/regeln/liebling-ziel.md`).
 *
 * Chris, 24.12.: „sollen spieler immer nur bis zum saisonende bleiben? gehts dabei nicht eher darum den vertrag zu verlängern? weil bis zum
 * saisonende bleibt er regulär ja sowieso“. Hier steht an EINER Stelle, ob verlängert werden kann, ob das Nicht-Verlängern am Saisonende
 * kostet und wie das Ziel das sagt. Nur Lesen und Rechnen (browser-tauglich).
 */
import { fruehSperrGrund } from "@/lib/contracts/frueh-verlaengern";
import { entscheidetMenschUeberVertraege } from "@/lib/contracts/vertragsentscheidung";
import { bisEinschlText, vertragsEndSaison } from "@/lib/contracts/vertragsende";
import { laeuftMitDieserSaisonAus } from "@/lib/contracts/vertragslaufzeit";
import { gespielteSpieltage, istDraftPickFestkonditionen, verlaengerungInSaisonAktiv } from "@/lib/contracts/verlaengerung-in-saison";
import type { GameState } from "@/lib/data/olyDataTypes";
import { fruehVerlaengernAktivFuer } from "@/lib/resolve/frueh-verlaengern";
import { lieblingZielFuer } from "@/lib/resolve/liebling-ziel";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";
import type { Pronomen } from "@/lib/text/pronomen";

export function lieblingZielNeuFuer(gameState: GameState): boolean {
  return lieblingZielFuer(gameState) === "neu";
}

export type LieblingVertragStand =
  | "verlaengert"
  /** Der Vertrag läuft aus und er verweigert die Verlängerung (Moral): der Verhandlungsweg ist zu. */
  | "will_nicht"
  /** Verhandeln geht heute. */
  | "jetzt"
  /** Draft-Vertrag aus Saison 1 ohne `verlaengerungPlan`: während der Saison zu. */
  | "erst_saisonende"
  /** Ohne vorzeitiges Verlängern: erst im letzten Vertragsjahr. */
  | "erst_letztes_jahr"
  | "volle_laufzeit"
  | "gerade_verlaengert";

export type LieblingVertrag = {
  stand: LieblingVertragStand;
  /** Letzte Saison, die der laufende Vertrag deckt. */
  endSaison: number | null;
  /** Der Vertrag endet mit dieser Saison. */
  laeuftAus: boolean;
  /** Nicht verlängert bis zum letzten Spieltag zählt wie ein Verkauf. Nie, wenn während der Saison nicht verlängert werden konnte oder er nicht will. */
  auslaufenKostet: boolean;
};

/** `null`, wenn der Spieler nicht (mehr) im Kader steht. `verlaengert` = in dieser Saison unterschrieben. */
export function lieblingVertrag(gameState: GameState, teamId: string, playerId: string, verlaengert: boolean): LieblingVertrag | null {
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  if (!eintrag) return null;
  const endSaison = vertragsEndSaison(gameState, eintrag);
  const laeuftAus = laeuftMitDieserSaisonAus(eintrag, gameState);
  const draftFest = !verlaengerungPlanAktivFuer(gameState) && istDraftPickFestkonditionen(gameState, eintrag);
  // Wer nicht will, sperrt auch den Verlängerungsweg (`morale_refuses_extension`). Gelesen wird die gespeicherte Moral vom letzten Spieltag (die der Akte):
  // hier neu rechnen würde in der Spieltagsbuchung den ganzen Moralweg mitziehen.
  const willNicht =
    !verlaengert && laeuftAus && (gameState.playerMoraleState ?? []).some((z) => z.playerId === playerId && z.teamId === teamId && z.contractIntent === "refuses_extension");
  const stand: LieblingVertragStand = (() => {
    if (verlaengert) return "verlaengert";
    if (willNicht) return "will_nicht";
    if (!laeuftAus) {
      if (!fruehVerlaengernAktivFuer(gameState)) return "erst_letztes_jahr";
      const sperre = fruehSperrGrund(gameState, eintrag);
      if (sperre === "early_renewal_max_length") return "volle_laufzeit";
      if (sperre === "early_renewal_already_done") return "gerade_verlaengert";
    }
    return draftFest && gespielteSpieltage(gameState) > 0 ? "erst_saisonende" : "jetzt";
  })();
  // Delegiert der Mensch die Verträge, entscheidet die KI erst beim Altern der Verträge: das kreidet der Vorstand ihm nicht an.
  const auslaufenKostet =
    !verlaengert && !willNicht && laeuftAus && !draftFest && verlaengerungInSaisonAktiv() && entscheidetMenschUeberVertraege(gameState, teamId);
  return { stand, endSaison, laeuftAus, auslaufenKostet };
}

/** Der Satz unter der Überschrift: `vor` + **`fett`** + `nach`. Anzeige und gespeicherter Zieltext lesen denselben. */
export function lieblingVertragSatz(v: LieblingVertrag, name: string, p: Pronomen): { vor: string; fett: string; nach: string } {
  const bis = bisEinschlText(v.endSaison);
  const laeuft = `${p.Sein()} Vertrag läuft ${bis}`;
  switch (v.stand) {
    case "verlaengert":
      return { vor: `${name} hat verlängert, der Vertrag läuft ${bis}.`, fett: "", nach: "" };
    case "jetzt":
      return v.auslaufenKostet
        ? { vor: `${p.Sein()} Vertrag läuft mit dieser Saison aus. Verlängere `, fett: "bis zum letzten Spieltag", nach: ", sonst zählt es wie ein Verkauf." }
        : v.laeuftAus
          ? { vor: `${p.Sein()} Vertrag läuft mit dieser Saison aus. `, fett: "Verlängere " + p.ihn, nach: "." }
          : { vor: `${laeuft}. `, fett: `Verlängere ${p.ihn} vorzeitig`, nach: ", das geht schon jetzt." };
    case "will_nicht":
      return { vor: `${p.Sein()} Vertrag läuft mit dieser Saison aus. `, fett: `${p.Er} will zurzeit nicht verlängern`, nach: ", bis dahin nicht verkaufen." };
    case "erst_saisonende":
      return { vor: `${laeuft}. Verlängern geht erst `, fett: "nach dem letzten Spieltag", nach: ", bis dahin nicht verkaufen." };
    case "erst_letztes_jahr":
      return { vor: `${laeuft}. Verlängern geht erst `, fett: `in Saison ${v.endSaison ?? "?"}`, nach: ", bis dahin nicht verkaufen." };
    case "volle_laufzeit":
      return { vor: `${laeuft}, länger geht kein Vertrag. Halte ${p.ihn} im Kader.`, fett: "", nach: "" };
    case "gerade_verlaengert":
      return { vor: `${laeuft} und wurde gerade erst verlängert. Halte ${p.ihn} im Kader.`, fett: "", nach: "" };
  }
}
