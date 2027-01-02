/**
 * GEHALTS-POKER (02.01., `docs/regeln/gehalts-poker.md`). Chris: ein Spieler fordert ueber seinen Wert; der Klub zahlt, bietet 1 Saison zum
 * Wert oder steigt aus. Wer pokert, entscheidet sein Charakter; je Spieler und Saison fest (kein Wuerfeln bei jedem Blick).
 * Alle Zahlen sind ungemessene Vorschlaege.
 */
import { istAufstrebendesTalent } from "@/lib/contracts/leistungs-gehalt-spielstand";
import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { ligaDraftDieserSaison } from "@/lib/draft/liga-draft-modell";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { hatEgoAnspruch } from "@/lib/market/kaderrolle";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { vertragsCharakterVon, type VertragsCharakter } from "@/lib/persoenlichkeit/vertrags-charakter";
import { gehaltsPokerFuer } from "@/lib/resolve/gehalts-poker";

export const GEHALTS_POKER = {
  /** Chance je Saison nach Charakter. Treue Seelen viel seltener (Chris 02.01.). */
  chance: { soeldner: 0.32, titeljaeger: 0.28, weltenbummler: 0.15, profi: 0.06, treu: 0.015 } satisfies Record<VertragsCharakter, number>,
  ehrgeizAb: 65,
  ehrgeizPlus: 0.06,
  egoPlus: 0.06,
  /** Darunter lohnt sich kein Poker. */
  mindestMarktwert: 5,
  starAbMarktwert: 45,
  /** [von, Spanne] des Aufschlags ueber seinen Wert. */
  aufschlag: { talent: [1.18, 0.16], star: [1.12, 0.12], sonst: [1.08, 0.1], treu: [1.06, 0.06] },
  /** Anteil der Pokerer, die nur bluffen (sie schlagen auch knapp ueber Wert ein). */
  bluffAnteil: 0.35,
  /** Bis hierhin nimmt er ein Angebot an, wenn er blufft (Vielfaches seines Werts). */
  bluffBis: 1.02,
  /** Ab diesem Aufschlag steigt die KI aus. */
  kiAusstiegAb: 1.15,
  /** Nach dem Ausstieg: so viel nimmt er bei einem Klub, der nicht reich ist. */
  nachAusstieg: 0.9,
  /** Reich = unter diesem oberen Anteil der Kassen. */
  reichAnteil: 0.25,
} as const;

export type GehaltsPokerHaltung = {
  aufschlag: number;
  /** Geheim: wird nie angezeigt. */
  bluff: boolean;
  /** Kurzer Grund fuer den Tisch. */
  grund: string;
  /** Bausteine fuer den Hover. */
  bausteine: string[];
  charakter: VertragsCharakter;
};

/** Fester Zufallswert 0..1 aus Schluessel (FNV-1a), kein Zufall in der Wertung. */
export function pokerWurf(schluessel: string): number {
  let h = 2166136261;
  for (let i = 0; i < schluessel.length; i += 1) h = Math.imul(h ^ schluessel.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

const CHARAKTER_WORT: Record<VertragsCharakter, string> = { soeldner: "Söldner", titeljaeger: "Titeljäger", weltenbummler: "Weltenbummler", treu: "Treue Seele", profi: "Profi" };

/** Pokert er in dieser Saison? `null` = nein oder Regel aus. */
export function gehaltsPokerHaltung(gameState: GameState, player: Player | null | undefined, seasonId: string = gameState.season.id): GehaltsPokerHaltung | null {
  if (!player || gehaltsPokerFuer(gameState) !== "neu") return null;
  const draft = ligaDraftDieserSaison(gameState);
  if (draft && draft.status !== "fertig") return null;
  const marktwert = resolvePlayerEconomyContract({ player }).marketValue ?? 0;
  if (marktwert < GEHALTS_POKER.mindestMarktwert) return null;

  const charakter = vertragsCharakterVon(player);
  const werte = berechnePersoenlichkeitsWerte(player);
  const ego = hatEgoAnspruch(player);
  const treu = charakter === "treu";
  let chance: number = GEHALTS_POKER.chance[charakter];
  if (!treu && werte.EHR >= GEHALTS_POKER.ehrgeizAb) chance += GEHALTS_POKER.ehrgeizPlus;
  if (!treu && ego) chance += GEHALTS_POKER.egoPlus;

  const saat = (gameState.seasonState.spannenSaat as { saat?: number } | null | undefined)?.saat ?? 0;
  const basis = `poker:${saat}:${seasonId}:${player.id}`;
  if (pokerWurf(basis) >= chance) return null;

  const talent = istAufstrebendesTalent(gameState, player);
  const star = marktwert >= GEHALTS_POKER.starAbMarktwert;
  const [von, spanne] = GEHALTS_POKER.aufschlag[treu ? "treu" : talent ? "talent" : star ? "star" : "sonst"];
  const aufschlag = Math.round((von + spanne * pokerWurf(`${basis}:hoehe`)) * 100) / 100;

  const bausteine = [`${CHARAKTER_WORT[charakter]} (Loyalität ${Math.round(werte.LOY)}, Ehrgeiz ${Math.round(werte.EHR)})`];
  if (ego) bausteine.push("Will eine Sonderrolle");
  if (talent) bausteine.push("Junges Talent, setzt auf sich selbst");
  else if (star) bausteine.push("Star, weiß um seinen Namen");
  const grund = treu
    ? "Treue Seele, testet dieses Mal seinen Wert"
    : talent
      ? "Junges Talent, setzt auf sich selbst"
      : charakter === "soeldner"
        ? "Söldner, hat ein Angebot im Kopf"
        : charakter === "titeljaeger"
          ? "Titeljäger, hat ein Angebot im Kopf"
          : charakter === "weltenbummler"
            ? "Weltenbummler, schaut sich um"
            : ego
              ? "Selbstbewusst, sieht sich über Wert"
              : "Sieht sich über seinem Wert";

  return { aufschlag, bluff: !treu && pokerWurf(`${basis}:bluff`) < GEHALTS_POKER.bluffAnteil, grund, bausteine, charakter };
}

/** Ist er nach einem geplatzten Poker vertragslos? Dann der Klub, von dem er kam, und seine damalige Haltung. */
export function pokerAusstiegVon(gameState: GameState, player: Player | null | undefined): { vonTeamId: string; haltung: GehaltsPokerHaltung } | null {
  if (!player || gehaltsPokerFuer(gameState) !== "neu") return null;
  const verlauf = gameState.transferHistory ?? [];
  for (let i = verlauf.length - 1; i >= 0; i -= 1) {
    const eintrag = verlauf[i]!;
    if (eintrag.playerId !== player.id) continue;
    if (eintrag.transferType !== "contract_exit" || !eintrag.fromTeamId) return null;
    const nummer = (id: string) => Number(id.replace(/\D+/g, "")) || 0;
    if (nummer(gameState.season.id) - nummer(eintrag.seasonId) > 1) return null;
    const haltung = gehaltsPokerHaltung(gameState, player, eintrag.seasonId);
    return haltung ? { vonTeamId: eintrag.fromTeamId, haltung } : null;
  }
  return null;
}

/** Gehoert der Klub zum oberen Viertel der Kassen? */
export function istReicherKlub(teams: readonly Team[], teamId: string): boolean {
  const kassen = teams.map((t) => t.cash ?? 0).sort((a, b) => b - a);
  const eigene = teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const grenze = kassen[Math.max(0, Math.ceil(kassen.length * GEHALTS_POKER.reichAnteil) - 1)] ?? 0;
  return kassen.length > 0 && eigene >= grenze;
}
