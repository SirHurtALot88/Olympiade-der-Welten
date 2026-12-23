/**
 * KI-SCOUTS VOR DEM DRAFT: DREI SUCHPROFILE AUS DEM EIGENEN BEDARF (23.12., Stempel `kiScoutZiel`, Doku `docs/regeln/scouting-kraft.md`).
 *
 * Chris 23.12.: „die Wizards in den Mental-Bereich scouten und vielleicht auch nochmal genauer ein zweites Scouting [...] nur auf die 5
 * Disziplinen. Und als drittes vielleicht nochmal ein etwas breiteres, aber schwächeres für den Social Part [...] in den günstigeren Preisklassen.“
 * Vorher (Messung 23.12.) sah der Scout ohne Profil die groessten Namen der Welt an; 96 % der KI-Picks waren ungescoutet.
 *
 * ES SIND ECHTE SUCHPROFILE (`ScoutProfilSuche`), wie ein Mensch sie anlegt: Bereich, Disziplinen, Klasse (= Kartenfarbe) und Marktwert von/bis.
 * Geprueft mit `passtInsProfil`, geordnet mit `profilZielwert` (erster Eindruck) plus Team-Geschichte aus oeffentlichen Merkmalen. Kein Zugriff auf
 * verdeckte Werte. Dieselben 8.000 Punkte wie beim Menschen (`laufeScoutKraft`).
 */
import { kernDeckel, kernPlus } from "@/lib/ai/organic-squad/team-kern-draft";
import { buildIdentityAxisWeights, computeThemeFit } from "@/lib/ai/organic-squad/team-passung";
import { CORE_AXES, type CoreAxis } from "@/lib/ai/organic-squad/types";
import { buildTeamThemeCompositionRuntimeContext } from "@/lib/ai/team-theme-composition-service";
import type { GameState, ScoutProfilSuche } from "@/lib/data/olyDataTypes";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { KLASSEN_FARBE } from "@/lib/marketing/marketing-daten";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { passtInsProfil, profilFokusAttribute, profilZielwert, scoutProfilFeld } from "@/lib/scouting/scout-profil";
import { teamKernAktivFuer } from "@/lib/resolve/team-kern";
import { SCOUT_ACHSEN_DISZIPLINEN } from "@/lib/scouting/scout-sicht";

/**
 * STELLSCHRAUBEN je Profil. Preis als Vielfaches des Geldes je offenem Kaderplatz (gemessen 23.12.: die KI zahlt je Pick im Mittel rund das Einfache,
 * der teuerste Pick rund das 1,7-Fache). `anteil` = Anteil an den Scout-Punkten, `breite` 0 = tief, 1 = breit, `ziel` = bis wohin aufgedeckt wird.
 * Vier Probedrafts 23.12. (gleiche Saat): dieser Stand 60 % gescoutete KI-Picks (vorher 4 %), die ersten drei Picks je Team rund 95 %.
 * @stellschraube
 */
export const KI_SCOUT_PROFILE = {
  haupt: { von: 1.1, bis: 2.2, anteil: 2, breite: 0.9, ziel: 100 },
  disziplinen: { von: 0.6, bis: 1.2, anteil: 2, breite: 0.9, ziel: 100 },
  breit: { von: 0.2, bis: 0.8, anteil: 4, breite: 1, ziel: 25 },
} as const;

/** Ab welchem Anteil der Hauptbereich eine klare Teamfarbe ist, und was ein Punkt Team-Geschichte in der Reihenfolge wert ist. @stellschraube */
export const KI_SCOUT_KLARE_FARBE = 0.4;
export const KI_SCOUT_GESCHICHTE = 2;

export type KiScoutZielProfil = {
  id: string;
  anteil: number;
  breite: number;
  ziel: number;
  suche: ScoutProfilSuche;
};

/** Die Klassen, deren Kartenfarbe zu einem der Bereiche gehoert. */
function klassenDerFarben(achsen: readonly CoreAxis[]): string[] {
  return Object.entries(KLASSEN_FARBE)
    .filter(([, farbe]) => achsen.includes(CORE_AXES[farbe]!))
    .map(([klasse]) => klasse);
}

/** Die drei Suchprofile eines KI-Teams vor dem Draft; `null`, wenn es nichts zu suchen gibt (kein Geld, Kader voll). */
export function kiScoutZielProfile(gameState: GameState, teamId: string): KiScoutZielProfil[] | null {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return null;
  const eigene = (gameState.rosters ?? []).filter((r) => r.teamId === teamId).length;
  const offen = pflichtKaderFuer(gameState) - eigene;
  const jePlatz = offen > 0 ? (team.cash ?? 0) / offen : 0;
  if (!(jePlatz > 0)) return null;

  const gewicht = buildIdentityAxisWeights(gameState.teamIdentities?.find((i) => i.teamId === teamId));
  const [erste, zweite, dritte] = [...CORE_AXES].sort((a, b) => gewicht[b] - gewicht[a]);
  const klar = gewicht[erste!] >= KI_SCOUT_KLARE_FARBE;
  const kern = klar ? [erste!] : [erste!, zweite!];
  const disziplinen = gameState.disciplines.filter((d) => kern.some((a) => SCOUT_ACHSEN_DISZIPLINEN[a] === d.category)).map((d) => d.id);

  const preis = (p: { von: number; bis: number }) => ({ mwVon: Math.round(p.von * jePlatz), mwBis: Math.round(p.bis * jePlatz) });
  const { haupt, disziplinen: eng, breit } = KI_SCOUT_PROFILE;
  return [
    { id: "ki-ziel-haupt", ...haupt, suche: { bereiche: kern, klassen: klassenDerFarben(klar ? [erste!, zweite!] : [erste!, zweite!, dritte!]), ...preis(haupt) } },
    { id: "ki-ziel-disziplinen", ...eng, suche: { disziplinen, ...preis(eng) } },
    { id: "ki-ziel-breit", ...breit, suche: { bereiche: [erste!, zweite!], ...preis(breit) } },
  ];
}

export type KiScoutZielListe = { id: string; anteil: number; breite: number; ziel: number; kandidaten: string[]; zuerst: PlayerGeneratorAttributeKey[] };

/** Die Profile als Arbeitslisten fuer `verteileScoutKraft`, die vielversprechendsten zuerst. */
export function kiScoutZielListen(gameState: GameState, teamId: string): KiScoutZielListe[] | null {
  const profile = kiScoutZielProfile(gameState, teamId);
  if (!profile) return null;
  const team = gameState.teams.find((t) => t.teamId === teamId)!;
  const eigene = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const fremde = gameState.players.filter((p) => !eigene.has(p.id));
  const feld = scoutProfilFeld(gameState, teamId);
  const geschichte = buildTeamThemeCompositionRuntimeContext(gameState, team);
  // TEAM_KERN (23.12.): der Chefscout sucht den Kern des Teams mit, sonst kennt die KI ihn im Draft schlechter als den Rest.
  const mitKern = teamKernAktivFuer(gameState);
  const passung = (player: (typeof fremde)[number]) => {
    const wert = computeThemeFit(gameState, team, player, geschichte);
    return mitKern ? (kernDeckel(teamId, player, wert) ?? 0) + kernPlus(teamId, player, wert) : wert;
  };

  return profile.map(({ suche, ...lauf }) => ({
    ...lauf,
    zuerst: profilFokusAttribute(gameState, suche),
    kandidaten: fremde
      .filter((p) => passtInsProfil(feld, suche, p))
      .map((player) => ({ id: player.id, wert: profilZielwert(feld, suche, player) + KI_SCOUT_GESCHICHTE * (passung(player) ?? 0) }))
      .sort((a, b) => b.wert - a.wert || (a.id < b.id ? -1 : 1))
      .map((e) => e.id),
  }));
}
