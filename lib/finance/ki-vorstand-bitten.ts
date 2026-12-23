/**
 * REGEL KI_VORSTAND_VERHANDLUNG (14.12.): die KI-Teams bitten den Vorstand wie der Mensch.
 *
 * Statt „Alles auf eine Karte“ und „Ruecklage anzapfen“ direkt zu buchen (ohne Preis), geht die KI ueber dieselbe Pruefung
 * (`beurteileGespraech`) und dieselbe Buchung (`stelleGespraechAntrag`) wie der Mensch: gleiche Preise je Vorstands-Typ, gleiches
 * Gewicht aus dem Vertrauen, ein Gespraech verbraucht. Keine Sonderboni. Welche Bitte wann kommt, entscheidet
 * `entscheideKiVorstandMassnahmen` (`lib/finance/vorstand-budget-aktionen.ts`); hier steht nur, wie die KI verhandelt.
 *
 * Nachverhandeln, nur was haltbar ist:
 *  - Die KI stellt den Antrag nur, wenn die Pruefung VORAB ein Ja ergibt (kein Spielstand-Eintrag, kein verbrauchtes Gespraech).
 *  - Reicht das Gewicht nicht, BIETET sie von sich aus Gegenleistungen an, die sie halten kann: „Vertrauen einsetzen“ (kostet nur
 *    Vertrauen) immer, „Hoeheres Saisonziel“ nur aggressive Teams. Gebunden wird nur, was der Vorstand braucht (`benoetigteZusagen`),
 *    der Rest geht zurueck; der Mensch kann dasselbe anbieten. Alles andere (Lieblingsspieler verlaengern, Zweites Gespraech,
 *    Gehaltsbudget einfrieren, Freigabe tiefer, Ruecklage voll) bietet sie nie an: sie koennte es nicht einloesen oder es
 *    widerspraeche ihrem Verhalten (ihr Umschichten ins Gehalt).
 *  - Reicht auch das nicht, versucht sie bei Sonderbudget und Anzapfen den kleineren Betrag des Vorstands; geht auch das nicht,
 *    laesst sie es sein.
 *
 * Die Regel gilt nur, wenn `kiVorstandVerhandlungFuer` UND das neue Gespraech UND die neue Verhandlung im Spielstand stehen
 * (`kiVerhandeltFuer`); sonst gibt `kiBitten` nichts zurueck und die direkte Buchung gilt wie bisher.
 */
import type { GameState, VorstandZusageArt } from "@/lib/data/olyDataTypes";
import { beurteileGespraech, gespraecheFrei, stelleGespraechAntrag, type GespraechAntrag } from "@/lib/finance/vorstand-gespraech";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import type { KiBittenHaken } from "@/lib/finance/vorstand-budget-aktionen";
import { kiVorstandVerhandlungNeuFuer } from "@/lib/resolve/ki-vorstand-verhandlung";
import { vorstandGespraechNeuFuer } from "@/lib/resolve/vorstand-gespraech-regel";
import { vorstandVerhandlungNeuFuer } from "@/lib/resolve/vorstand-verhandlung";

/** Hoechstens so viele Nachbesserungen je Bitte (Zusage dazu, kleiner bitten). */
const MAX_SCHRITTE = 4;

/** Verhandelt die KI dieses Spielstands beim Vorstand? EINE Frage fuer Entscheidung und Buchung. */
export function kiVerhandeltFuer(gameState: GameState): boolean {
  return kiVorstandVerhandlungNeuFuer(gameState) && vorstandGespraechNeuFuer(gameState) && vorstandVerhandlungNeuFuer(gameState);
}

/** Welche Gegenleistungen die KI halten kann. */
export function kiZusagenErlaubt(charakter: "vorsichtig" | "normal" | "aggressiv"): VorstandZusageArt[] {
  return charakter === "aggressiv" ? ["vertrauen", "zielhoch"] : ["vertrauen"];
}

/**
 * Die Bitte der KI. `ok: true` nur, wenn der Vorstand zugestimmt und gebucht hat; sonst bleibt der Spielstand unveraendert.
 * `betrag` ist der gebuchte Betrag (bei Sonderbudget und Anzapfen, eventuell kleiner als gewuenscht).
 */
export const kiBitten: KiBittenHaken = (gameState, teamId, wunsch, charakter) => {
  const nein = { ok: false, gameState, meldung: "" };
  if (!kiVerhandeltFuer(gameState)) return nein;
  const z = lesVorstandGespraech(gameState, teamId);
  if (z.offen || gespraecheFrei(gameState, teamId) <= 0) return nein;
  const erlaubt = kiZusagenErlaubt(charakter);
  let antrag: GespraechAntrag = { bitte: wunsch.bitte, betrag: wunsch.betrag, zusagen: [] };
  const buche = (a: GespraechAntrag) => {
    const r = stelleGespraechAntrag(gameState, teamId, a, "ki");
    if (!r.ok || r.ausgang !== "zustimmung") return nein;
    return { ok: true, gameState: r.gameState, meldung: r.meldung, betrag: a.betrag };
  };
  for (let schritt = 0; schritt < MAX_SCHRITTE; schritt += 1) {
    const e = beurteileGespraech(gameState, teamId, antrag);
    if (e.sperre) return nein;
    if (e.urteil === "zustimmung") return buche(antrag);
    // Eigene, haltbare Gegenleistungen anbieten (der Vorstand bindet nur, was er braucht).
    const angebot = erlaubt.filter((a) => e.zusagenVerfuegbar[a] == null);
    if (angebot.length > 0 && antrag.zusagen.length === 0) {
      const mit: GespraechAntrag = { ...antrag, zusagen: angebot };
      if (beurteileGespraech(gameState, teamId, mit).urteil === "zustimmung") return buche(mit);
    }
    if (e.kleiner != null && antrag.betrag != null && e.kleiner < antrag.betrag) {
      antrag = { ...antrag, betrag: e.kleiner, zusagen: [] };
      continue;
    }
    return nein;
  }
  return nein;
};
