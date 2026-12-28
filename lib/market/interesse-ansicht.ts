/**
 * „WER IHN WILL“ (27.12., Paket KM3): die fertigen Zahlen und Sätze für die Ansicht eines eigenen Spielers. NUR SERVER (liest den Klub-Plan).
 * Zurück kommen Klubs, Stufen, Sätze und die eigenen Beträge, nie Höchstpreise oder Kassen anderer.
 * Forderung = Verkaufswert heute × (1 + Aufschlag), dieselbe Rechnung, mit der eine KI verkauft (`interessePreisFuer`).
 */
import { begrenzeForderung } from "@/lib/market/forderungs-obergrenze";
import { kiEntscheidetAbgabe } from "@/lib/market/erwarteter-kader";
import type { GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { interessePreisFuer, interesseZahlen, verkaufswertHeute, type InteresseKlub, type InteresseLage } from "@/lib/market/interesse";
import { interesseAufschlag } from "@/lib/market/interesse-aufschlag";
import { vermittlerBieterZeilen } from "@/lib/market/vermittler-ansicht";
import { gueltigerWunschpreis, listenEintragFuer } from "@/lib/market/transferliste";
import { interesseStufenAktivFuer } from "@/lib/resolve/interesse-stufen";
import { pronomen } from "@/lib/text/pronomen";

export type InteresseZeile = { art: "marktwert" | "lage" | "ernste" | "zuschauer"; label: string; betrag: number | null; prozent: number | null };

export type InteresseAnsicht = {
  playerId: string;
  name: string;
  /** Akkusativ des Spielers: ihn, sie, es. */
  ihn: string;
  marktwert: number;
  /** `null` = der Vertrag läuft ab, es gibt keine Forderung. */
  forderung: number | null;
  zeilen: InteresseZeile[];
  wunschpreis: number | null;
  klubs: InteresseKlub[];
  weitereBieter: number;
};

const ZAHLWORT = ["Keiner", "Einer", "Zwei", "Drei", "Vier", "Fünf", "Sechs", "Sieben", "Acht", "Neun", "Zehn", "Elf", "Zwölf"];
const zahlwort = (n: number) => ZAHLWORT[n] ?? String(n);
const r1 = (wert: number) => Math.round(wert * 10) / 10;
const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Wer beim Vermittler bietet, steht auf der Seite unter „Bietet“ und zählt als ernster Klub: Mitte, Forderung und rechte Spalte sagen dasselbe. */
function mitVermittlerBietern(gameState: GameState, teamId: string, playerId: string, lage: InteresseLage): InteresseLage {
  const bieter = vermittlerBieterZeilen(gameState, teamId, playerId);
  if (bieter.length === 0) return lage;
  const neu: InteresseKlub[] = bieter.map((b) => ({ teamId: b.teamId, name: b.name, ausland: b.ausland, stufe: "bietet", grund: b.gewinnt ? "haben das höchste Angebot auf dem Tisch." : "haben beim Vermittler mitgeboten." }));
  return { ...lage, klubs: [...neu, ...lage.klubs.filter((k) => !bieter.some((b) => b.teamId === k.teamId))] };
}

export function interesseAnsichtFuer(gameState: GameState, teamId: string, playerId: string): InteresseAnsicht | null {
  if (!interesseStufenAktivFuer(gameState)) return null;
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  const spieler = gameState.players.find((p) => p.id === playerId);
  if (!eintrag || !spieler) return null;
  const marktwert = r2(marktwertFuer(gameState, spieler));
  const verkaufswert = verkaufswertHeute(gameState, playerId);
  const lage = mitVermittlerBietern(gameState, teamId, playerId, interessePreisFuer(gameState, { playerId, besitzerTeamId: teamId }, verkaufswert).lage);
  const zahlen = interesseZahlen(lage);
  const aufschlag = interesseAufschlag(zahlen);
  const wunschpreis = gueltigerWunschpreis(listenEintragFuer(gameState, teamId, playerId)?.wunschpreis);
  const zeilen: InteresseZeile[] = [{ art: "marktwert", label: `Marktwert (${pronomen(spieler).sein("e")} Leistung)`, betrag: marktwert, prozent: null }];
  if (verkaufswert != null && marktwert > 0 && Math.abs(verkaufswert / marktwert - 1) >= 0.005) {
    zeilen.push({ art: "lage", label: "Vertrag und Lage", betrag: null, prozent: r1((verkaufswert / marktwert - 1) * 100) });
  }
  const zu = zahlen.interessiert + zahlen.beobachtet;
  zeilen.push({
    art: "ernste",
    label: zahlen.ernste === 0 ? `Keiner will ${pronomen(spieler).ihn} ernsthaft` : `${zahlwort(zahlen.ernste)} ${zahlen.ernste === 1 ? "will" : "wollen"} ${pronomen(spieler).ihn} ernsthaft`,
    betrag: null,
    prozent: r1(aufschlag.ausErnsten * 100),
  });
  if (zu > 0) zeilen.push({ art: "zuschauer", label: `${zahlwort(zu)} ${zu === 1 ? "schaut" : "schauen"} zu`, betrag: null, prozent: r1(aufschlag.ausZuschauern * 100) });
  return {
    playerId,
    name: spieler.name,
    ihn: pronomen(spieler).ihn,
    marktwert,
    // FORDERUNGS_GRENZE (Chris 28.12.): gezeigt = gebucht, eine KI verlangt nie mehr als die Obergrenze.
    forderung: verkaufswert == null ? null : (wunschpreis ?? (kiEntscheidetAbgabe(gameState, teamId) ? begrenzeForderung(gameState, r2(verkaufswert * (1 + aufschlag.gesamt)), marktwert) : r2(verkaufswert * (1 + aufschlag.gesamt)))),
    zeilen,
    wunschpreis,
    klubs: lage.klubs,
    weitereBieter: lage.weitereBieter,
  };
}
