/**
 * DER GRUND AN DER LEIHE (S2, 02.01.): „Wäre ihr Bester in Fechten“. NUR ANZEIGE, und nur aus dem, was `ich` wirklich weiß:
 * fremde Spieler gehen mit der Mitte ihrer Scouting-Spanne ein, nie mit dem wahren Wert (Scouting-Nebel). Bei unsicherem Wissen
 * steht „wohl“ dabei, ohne brauchbares Wissen nur „Könnte helfen“. Ob die Zeile überhaupt angeboten wird, rechnet der Klub echt
 * (`leiheHilft` in `klub-gespraech.ts`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { scoutFremdSichtFuer } from "@/lib/scouting/scout-fremd";
import { scoutWissenProzentFuer } from "@/lib/scouting/scout-sicht";
import { SCOUT_STUFE_AB } from "@/lib/scouting/scout-spanne";

const RANG_WORT = ["Bester", "Zweitbester", "Drittbester"];

export function leiheGrund(gameState: GameState, ich: string, ausleiher: string, playerId: string, gebe: boolean): string | null {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  let unsicher = false;
  let fremde = 0;
  let unbekannte = 0;
  const werte = (id: string): Record<string, number> => {
    const p = spieler.get(id);
    if (!p) return {};
    const sicht = scoutFremdSichtFuer(gameState, ich, p);
    if (!sicht) return p.disciplineRatings ?? {};
    fremde++;
    if (scoutWissenProzentFuer(gameState, ich, id) < SCOUT_STUFE_AB[1]) unbekannte++;
    return Object.fromEntries(
      Object.entries(sicht.disziplinen).map(([d, s]) => {
        if (!s.exakt) unsicher = true;
        return [d, (s.von + s.bis) / 2];
      }),
    );
  };
  const eigen = Object.entries(werte(playerId));
  const kader = gameState.rosters.filter((r) => r.teamId === ausleiher && r.playerId !== playerId).map((r) => werte(r.playerId));
  const beste = eigen
    .map(([id, wert]) => ({ id, wert, rang: 1 + kader.filter((k) => (k[id] ?? 0) > wert).length }))
    .sort((a, b) => a.rang - b.rang || b.wert - a.wert)[0];
  if (!beste) return null;
  const disziplin = gameState.disciplines?.find((d) => d.id === beste.id)?.name ?? beste.id;
  const wem = gebe ? "ihnen" : "dir";
  if (unbekannte * 2 > fremde || beste.rang > RANG_WORT.length) return `Könnte ${wem} in ${disziplin} helfen.`;
  return `Wäre ${unsicher ? "wohl " : ""}${gebe ? "ihr" : "dein"} ${RANG_WORT[beste.rang - 1]} in ${disziplin}.`;
}
