/**
 * KLUBGESPRÄCH, ANZEIGE (S1, Chris 02.01.): jeder Posten zeigt ganze Punkte (grob 1 Punkt = 1 C), eine Farbe und einen kurzen Grund.
 * Nie Nachkommastellen: sonst liesse sich aus dem Berichtswert der Marktwert zurückrechnen (Scouting-Nebel).
 * `gebe` = was es IHNEN bringt, `bekomme` = was es MIR bringt. Was 0 Punkte wäre, bietet `kandidaten` gar nicht erst an.
 */
import type { GameState, GespraechPosten } from "@/lib/data/olyDataTypes";
import { istKiTeam } from "@/lib/klub/klub-beziehung";
import { berichtNutzen, gefallenWert, klubGewichte, postenWert, visierte } from "@/lib/klub/klub-handel-bewertung";
import { interesseStufe, klubHandelVon, teamName } from "@/lib/klub/klub-handel-lesen";
import { klubPaketAktivFuer } from "@/lib/resolve/klub-paket";
import { gegnerSpitze, leiheHilft, willSpieler } from "@/lib/klub/klub-wille";
import { leiheAusPosten, leiheKosten } from "@/lib/leihe/leihe";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";

export type PostenPunkte = { punkte: number; farbe: "gruen" | "gelb"; grund: string };

const NICHTS: PostenPunkte = { punkte: 0, farbe: "gelb", grund: "" };
const ganze = (wert: number) => Math.max(1, Math.round(wert));
/** Eine Zuordnung für alle Posten: ab 2 Punkten grün („will sie“, „hilft dir“), 1 Punkt gelb („hilft etwas“). */
const zeile = (wert: number, grund: string): PostenPunkte => ({ punkte: ganze(wert), farbe: ganze(wert) >= 2 ? "gruen" : "gelb", grund });

const RANG_WORT = ["Bester", "Zweitbester", "Drittbester"];
function leiheGrund(gameState: GameState, ausleiher: string, playerId: string, gebe: boolean): string | null {
  const h = leiheHilft(gameState, ausleiher, playerId);
  if (!h) return null;
  const name = gameState.disciplines?.find((d) => d.id === h.disziplinId)?.name ?? h.disziplinId;
  return `Wäre ${gebe ? "ihr" : "dein"} ${RANG_WORT[h.rang - 1]} in ${name}.`;
}

/** Kredit und Stundung rechnen mit Zins und Raten, sie haben keine Punkte (`null`). */
export function postenPunkte(gameState: GameState, ich: string, gegen: string, p: GespraechPosten, spalte: "gebe" | "bekomme"): PostenPunkte | null {
  const gebe = spalte === "gebe";
  const empfaenger = gebe ? gegen : ich;
  const mensch = !istKiTeam(gameState, gegen);
  const wert = () => postenWert(gameState, ich, gegen, p, "gebe").nutzen;
  const wunsch = (playerId: string) => (gebe ? (interesseStufe(gameState, gegen, playerId) >= 3 ? "Ihr Wunschziel." : "Sie wollen ihn.") : "Steht auf deiner Merkliste.");
  switch (p.art) {
    case "kredit":
    case "stundung":
      return null;
    case "geld":
      return zeile(gebe ? wert() : p.betrag, "Bargeld, sofort.");
    case "bericht": {
      const wirkt = gebe ? wert() : berichtNutzen(gameState, gegen, ich, p.playerId);
      if (willSpieler(gameState, empfaenger, p.playerId)) return wirkt > 0 ? zeile(wirkt, wunsch(p.playerId)) : NICHTS;
      const gegner = gegnerSpitze(gameState, empfaenger, p.playerId);
      if (gegner) return zeile(wirkt, `Spitze bei ${gegner}, ${gebe ? "ihrem" : "deinem"} nächsten Gegner.`);
      // Ein Mensch entscheidet selbst, was ihm Wissen wert ist.
      return mensch && wirkt > 0 ? zeile(wirkt, "Mehr Wissen.") : NICHTS;
    }
    case "vorkaufsrecht": {
      if (!willSpieler(gameState, empfaenger, p.playerId)) return NICHTS;
      return zeile(gebe ? wert() : marktwertFuerId(gameState, p.playerId) * 0.1, wunsch(p.playerId));
    }
    case "nicht_bieten": {
      if (gebe) {
        if (!willSpieler(gameState, gegen, p.playerId)) return NICHTS;
        const eigener = willSpieler(gameState, ich, p.playerId);
        return eigener ? zeile(wert(), "Achtung: steht auf deiner Merkliste.") : zeile(wert(), wunsch(p.playerId));
      }
      // Ihr Verzicht hilft nur, wenn sie ihn überhaupt wollen.
      if (!willSpieler(gameState, gegen, p.playerId) || !willSpieler(gameState, ich, p.playerId)) return NICHTS;
      return zeile(marktwertFuerId(gameState, p.playerId) * [0, 0.03, 0.06, 0.1][interesseStufe(gameState, gegen, p.playerId)]!, "Sie wollen ihn auch.");
    }
    case "nicht_abwerben": {
      // Aus meiner Sicht: wen wollen sie bei mir?
      const ziele = visierte(gameState, gegen, ich).length;
      return zeile(0.5 + Math.min(4, ziele) * 0.9, ziele ? `Sie haben ${ziele} deiner Spieler im Blick.` : "Bisher will dort keiner deine Spieler.");
    }
    case "gefallen": {
      const punkte = gebe ? gefallenWert(gameState)[p.groesse] * klubGewichte(gameState, gegen).gefallen : gefallenWert(gameState)[p.groesse];
      return zeile(punkte, gebe ? "Sie dürfen sich später etwas wünschen." : "Du darfst dir später etwas wünschen.");
    }
    case "einloesen": {
      const groesse = klubHandelVon(gameState).gefallen.find((g) => g.id === p.gefallenId)?.groesse ?? "klein";
      return zeile(gefallenWert(gameState)[groesse], "Du löst ein, was sie dir schulden.");
    }
    case "leihe": {
      const kader = gameState.rosters.filter((r) => r.teamId === empfaenger).length;
      const knapp = kader <= 12;
      const gebuehr = leiheKosten(gameState, leiheAusPosten(gebe ? ich : gegen, gebe ? gegen : ich, p)).gebuehr;
      const wert = klubPaketAktivFuer(gameState) ? postenWert(gameState, ich, gegen, p, gebe ? "gebe" : "bekomme")[gebe ? "nutzen" : "kosten"] / klubGewichte(gameState, gegen).geld : gebuehr;
      return zeile(wert, leiheGrund(gameState, empfaenger, p.playerId, gebe) ?? (knapp ? `${gebe ? "Sie haben" : "Du hast"} nur ${kader} Spieler.` : "Ein Spieler mehr im Kader."));
    }
    case "freundschaftsspiel":
      return zeile(1, "Eintrittsgeld und Einsätze.");
    case "schuetzenhilfe": {
      const wert = gefallenWert(gameState).gross * (gebe ? klubGewichte(gameState, gegen).gefallen : 1);
      return zeile(wert, `${teamName(gameState, p.rivaleTeamId)} sind ${gebe ? "ihr" : "dein"} Rivale.`);
    }
  }
}
