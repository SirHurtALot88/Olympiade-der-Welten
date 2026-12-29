/**
 * RICHTPREIS IM MARKTWERT-NEBEL (22.12., haengt am Stempel `marktwertNebel`): der Wunsch des Verkaeufers darf den Marktwert eines fremden,
 * nicht ausgescouteten Spielers nicht verraten. Gerechnet wie bei der Forderung in der Marktliste (`forderungAnzeige`): Marktwert-Spanne dieses
 * Teams mal Verhaeltnis Richtpreis zu Marktwert. Die Spanne wird mit jeder Wissensstufe enger
 * (±45/30/18/11/7/4 %); voll gescoutet (100 % oder hoechste Stufe) steht die genaue Zahl da (Chris 22.12.). Sonst nennt sie erst die Gegenforderung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verhandlungsWunsch, type VerhandlungsWunsch } from "@/lib/market/angebot-verhandlung";
import { marktwertAnzeigeFuerTeam } from "@/lib/marktwert/marktwert-sicht";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { scoutFundWissensStufe } from "@/lib/scouting/scout-auftraege";
import { getEffectiveRevealConfidence } from "@/lib/scouting/scouting-reveal-state";
import { gueltigerWunschpreis, listenEintragFuer } from "@/lib/market/transferliste";
import { kartenPreis } from "@/lib/market/karten-preis";
import { sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";

const runde = (wert: number) => Math.round(wert * 10) / 10;

export function verschleiereWunsch(gameState: GameState, kaeuferTeamId: string, playerId: string, wunsch: VerhandlungsWunsch): VerhandlungsWunsch {
  if (!wunsch.ok) return wunsch;
  const spieler = gameState.players.find((eintrag) => eintrag.id === playerId);
  if (!spieler) return wunsch;
  // KARTENPREIS: wer ausgeschrieben ist, dessen Preis steht offen auf der Karte; Angebotsfenster und Tisch nennen nie mehr.
  const verkaeufer = gameState.rosters ? sichtFuerSpieler(gameState, playerId).rosters.find((r) => r.playerId === playerId)?.teamId : null;
  const schild = verkaeufer ? kartenPreis(gameState, verkaeufer, playerId) : null;
  if (schild != null) {
    // Nicht der kleinere von beiden: läge der gerechnete Richtpreis darunter, stünde er unverschleiert da.
    return { ...wunsch, richtpreis: schild, wunsch: { betrag: schild, sofort: schild, raten: 0 } };
  }
  // Ein genannter Wunschpreis ist oeffentlich und verraet den Marktwert nicht.
  const gelistet = gameState.seasonState?.transferliste?.find((eintrag) => eintrag.playerId === playerId);
  if (gelistet && gueltigerWunschpreis(listenEintragFuer(gameState, gelistet.teamId, playerId)?.wunschpreis) != null) return wunsch;
  const anzeige = marktwertAnzeigeFuerTeam(gameState, kaeuferTeamId, spieler);
  if (!anzeige || anzeige.exakt) return wunsch;
  if (scoutFundWissensStufe(gameState, kaeuferTeamId, playerId) >= 5 || getEffectiveRevealConfidence(gameState, kaeuferTeamId, playerId) >= 100) return wunsch;
  const marktwert = marktwertFuer(gameState, spieler);
  if (!(marktwert > 0)) return wunsch;
  const faktor = wunsch.richtpreis / marktwert;
  const spanne = { von: runde(anzeige.von * faktor), bis: runde(anzeige.bis * faktor) };
  // Mitte der Spanne: daraus stellen sich die Regler und die Warnung ein, die wahre Zahl geht nicht an den Browser.
  const mitte = runde((spanne.von + spanne.bis) / 2);
  return { ...wunsch, richtpreis: mitte, wunsch: verhandlungsWunsch(mitte), richtpreisSpanne: spanne };
}
