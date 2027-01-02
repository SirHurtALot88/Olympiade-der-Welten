/**
 * KLUBGESPRÄCH, ANZEIGE (S1, Chris 02.01.): jeder Posten zeigt ganze Punkte (grob 1 Punkt = 1 C), eine Farbe und einen kurzen Grund.
 * Nie Nachkommastellen: sonst liesse sich aus dem Berichtswert der Marktwert zurückrechnen (Scouting-Nebel).
 * `gebe` = was es IHNEN bringt, `bekomme` = was es MIR bringt. 0 Punkte = bringt nichts, die Zeile wird eingeklappt.
 * Ohne Regel `klubNutzen` (laufende Spiele) gibt die KI auch für Spieler, die sie nicht will, noch etwas: dann `wenig` mit dem echten
 * Wert (auch eingeklappt), nie „0 / nichts“.
 */
import type { GameState, GespraechPosten } from "@/lib/data/olyDataTypes";
import { istKiTeam } from "@/lib/klub/klub-beziehung";
import { berichtWert, gefallenWert, klubGewichte, postenWert, visierte } from "@/lib/klub/klub-handel-bewertung";
import { interesseStufe, klubHandelVon, teamName } from "@/lib/klub/klub-handel-lesen";
import { klubPaketAktivFuer } from "@/lib/resolve/klub-paket";
import { gegnerSpitze, willSpieler } from "@/lib/klub/klub-wille";
import { klubNutzenAktivFuer } from "@/lib/resolve/klub-nutzen";
import { leiheAusPosten, leiheKosten } from "@/lib/leihe/leihe";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";

export type PostenPunkte = { punkte: number; farbe: "gruen" | "gelb"; grund: string; wenig?: boolean };

const NICHTS: PostenPunkte = { punkte: 0, farbe: "gelb", grund: "" };
const ganze = (wert: number) => Math.max(1, Math.round(wert));
const zeile = (wert: number, farbe: PostenPunkte["farbe"], grund: string): PostenPunkte => ({ punkte: ganze(wert), farbe, grund });

/** Kredit und Stundung rechnen mit Zins und Raten, sie haben keine Punkte (`null`). */
export function postenPunkte(gameState: GameState, ich: string, gegen: string, p: GespraechPosten, spalte: "gebe" | "bekomme"): PostenPunkte | null {
  const gebe = spalte === "gebe";
  const empfaenger = gebe ? gegen : ich;
  const mensch = !istKiTeam(gameState, gegen);
  const wert = () => postenWert(gameState, ich, gegen, p, "gebe").nutzen;
  // Alte Regel: der KI-Klub zahlt auch für Uninteressantes ein wenig. Das zeigen wir so, wie es ist.
  const altWenig = gebe && !mensch && !klubNutzenAktivFuer(gameState);
  const wenig = (playerId: string): PostenPunkte | null => {
    if (!altWenig || willSpieler(gameState, gegen, playerId)) return null;
    const nutzen = wert();
    return nutzen > 0 ? { punkte: Math.round(nutzen), farbe: "gelb", grund: "Sie wollen ihn nicht.", wenig: true } : NICHTS;
  };
  const wunsch = (playerId: string) => (gebe ? (interesseStufe(gameState, gegen, playerId) >= 3 ? "Ihr Wunschziel." : "Sie wollen ihn.") : "Steht auf deiner Merkliste.");
  switch (p.art) {
    case "kredit":
    case "stundung":
      return null;
    case "geld":
      return zeile(gebe ? wert() : p.betrag, "gruen", "Bargeld, sofort.");
    case "bericht": {
      const alt = wenig(p.playerId);
      if (alt) return alt;
      const wirkt = gebe ? wert() : berichtWert(gameState, gegen, ich, p.playerId);
      if (willSpieler(gameState, empfaenger, p.playerId)) return wirkt > 0 ? zeile(wirkt, "gruen", wunsch(p.playerId)) : NICHTS;
      const gegner = gegnerSpitze(gameState, empfaenger, p.playerId);
      if (gegner) return zeile(wirkt, "gelb", `Spitze bei ${gegner}, ${gebe ? "ihrem" : "deinem"} nächsten Gegner.`);
      // Ein Mensch entscheidet selbst, was ihm Wissen wert ist.
      return mensch && wirkt > 0 ? zeile(wirkt, "gelb", "Mehr Wissen.") : NICHTS;
    }
    case "vorkaufsrecht": {
      const alt = wenig(p.playerId);
      if (alt) return alt;
      if (!willSpieler(gameState, empfaenger, p.playerId)) return NICHTS;
      return zeile(gebe ? wert() : marktwertFuerId(gameState, p.playerId) * 0.1, "gruen", wunsch(p.playerId));
    }
    case "nicht_bieten": {
      if (gebe) {
        const alt = wenig(p.playerId);
        if (alt) return alt;
        if (!willSpieler(gameState, gegen, p.playerId)) return NICHTS;
        const eigener = willSpieler(gameState, ich, p.playerId);
        return eigener ? zeile(wert(), "gelb", "Achtung: steht auf deiner Merkliste.") : zeile(wert(), "gruen", wunsch(p.playerId));
      }
      // Ihr Verzicht hilft nur, wenn sie ihn überhaupt wollen.
      if (!willSpieler(gameState, gegen, p.playerId) || !willSpieler(gameState, ich, p.playerId)) return NICHTS;
      return zeile(marktwertFuerId(gameState, p.playerId) * [0, 0.03, 0.06, 0.1][interesseStufe(gameState, gegen, p.playerId)]!, "gruen", "Sie wollen ihn auch.");
    }
    case "nicht_abwerben": {
      // Aus meiner Sicht: wen wollen sie bei mir?
      const ziele = visierte(gameState, gegen, ich).length;
      return zeile(0.5 + Math.min(4, ziele) * 0.9, ziele ? "gruen" : "gelb", ziele ? `Sie haben ${ziele} deiner Spieler im Blick.` : "Bisher will dort keiner deine Spieler.");
    }
    case "gefallen": {
      const punkte = gebe ? gefallenWert(gameState)[p.groesse] * klubGewichte(gameState, gegen).gefallen : gefallenWert(gameState)[p.groesse];
      return zeile(punkte, p.groesse === "gross" ? "gruen" : "gelb", gebe ? "Sie dürfen sich später etwas wünschen." : "Du darfst dir später etwas wünschen.");
    }
    case "einloesen": {
      const groesse = klubHandelVon(gameState).gefallen.find((g) => g.id === p.gefallenId)?.groesse ?? "klein";
      return zeile(gefallenWert(gameState)[groesse], "gruen", "Du löst ein, was sie dir schulden.");
    }
    case "leihe": {
      const kader = gameState.rosters.filter((r) => r.teamId === empfaenger).length;
      const knapp = kader <= 12;
      const gebuehr = leiheKosten(gameState, leiheAusPosten(gebe ? ich : gegen, gebe ? gegen : ich, p)).gebuehr;
      const wert = klubPaketAktivFuer(gameState) ? postenWert(gameState, ich, gegen, p, gebe ? "gebe" : "bekomme")[gebe ? "nutzen" : "kosten"] / klubGewichte(gameState, gegen).geld : gebuehr;
      return zeile(wert, knapp ? "gruen" : "gelb", knapp ? `${gebe ? "Sie haben" : "Du hast"} nur ${kader} Spieler.` : "Ein Spieler mehr im Kader.");
    }
    case "freundschaftsspiel":
      return zeile(1, "gelb", "Eintrittsgeld und Einsätze.");
    case "schuetzenhilfe": {
      const wert = gefallenWert(gameState).gross * (gebe ? klubGewichte(gameState, gegen).gefallen : 1);
      return zeile(wert, "gruen", `${teamName(gameState, p.rivaleTeamId)} sind ${gebe ? "ihr" : "dein"} Rivale.`);
    }
  }
}
