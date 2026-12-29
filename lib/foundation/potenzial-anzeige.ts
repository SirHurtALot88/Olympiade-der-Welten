/**
 * POTENZIAL UND STÄRKE FÜR DIE ANZEIGE (Chris, 22.12.: „der ist ja genauso gestreckt wie der aktuelle Stärke wert“,
 * „ok sagen wir 78 ist im AVG die absolute grenze“). EINE Stelle für alle Seiten: Profil, Transfermarkt, Scouting,
 * Spielerliste, Training. Reine Anzeige, keine Wertung; nichts wird gespeichert.
 *
 * - Potenzial = was der Spieler nach seinem Potenzialwert aus den Obergrenzen der zwölf Attribute erreicht (echter Schnitt), auf
 *   derselben Skala wie die Stärke (`staerkeAufSkala`): 100 = echter Schnitt 78, mehr zeigt niemand. Nie unter der Stärke.
 * - Seiten, die eine Scout-Spanne auf der Fähigkeitsskala haben (Potenzialwert bzw. Stärke aus den vier Achsen), geben die beiden
 *   Enden hinein. Sie werden je Spieler um denselben Betrag verschoben wie der wahre Wert und dann gestreckt: der Nebel bleibt
 *   (gleiche Lage des wahren Werts in der Spanne), eine Spanne bleibt eine Spanne.
 * - Einzelne Attribute und ihre Obergrenzen bleiben echte Werte.
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { baueStaerkePotenzial, staerkeSkalaFuer, type DeckeZeile } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { gesamtwertAufAlteSkala, gesamtwertAufNeueSkala } from "@/lib/resolve/attribut-skala";
import { mittelDerZwoelfAttribute } from "@/lib/resolve/staerke-anker";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { getAttributeHeadroom } from "@/lib/scouting/player-attribute-ceiling-service";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import type { ScoutPotenzial } from "@/lib/scouting/scout-potenzial";

/** Eine angezeigte Zahl (`exakt`) oder Spanne, immer ganze Punkte der Anzeige-Skala. */
export type AnzeigeSpanne = { von: number; bis: number; exakt: boolean };

export type SpielerAnzeige = {
  /** Stärke, genau (ungerundet). */
  staerke: number;
  /** Potenzial, genau (ungerundet); `null` ohne Potenzialwert im Spielstand. */
  potenzial: number | null;
  /** Stärke aus einer Spanne der Fähigkeitsskala (Stärke aus den vier Achsen). */
  staerkeSpanne: (caVon: number, caBis: number) => AnzeigeSpanne;
  /** Potenzial aus einer Spanne der Potenzialwerte; `staerkeMin` = untere Grenze der gezeigten Stärke. `null` ohne Potenzialwert. */
  potenzialSpanne: (paVon: number, paBis: number, staerkeMin?: number) => AnzeigeSpanne | null;
};

type PotenzialEintrag = NonNullable<GameState["playerPotential"]>[number];
type Index = { spieler: Map<string, Player>; potenzial: Map<string, PotenzialEintrag>; fertig: Map<string, SpielerAnzeige | null> };

const INDEX = new WeakMap<object, Index>();

function indexFuer(gameState: GameState): Index {
  let index = INDEX.get(gameState);
  if (!index) {
    index = {
      spieler: new Map((gameState.players ?? []).map((p) => [p.id, p] as const)),
      potenzial: new Map((gameState.playerPotential ?? []).map((r) => [r.playerId, r] as const)),
      fertig: new Map(),
    };
    INDEX.set(gameState, index);
  }
  return index;
}

/** Ganze Punkte; eine Spanne (nicht genau) ist immer mindestens zwei Punkte breit, auch am oberen Ende bei 100. */
function spanne(von: number, bis: number, exakt: boolean): AnzeigeSpanne {
  const oben = Math.round(Math.max(von, bis));
  const unten = Math.round(von);
  if (exakt) return { von: unten, bis: unten, exakt: true };
  return { von: Math.min(unten, oben - 2), bis: oben, exakt: false };
}

/** Die zwei echten Schnitte, aus denen die Anzeige entsteht: heute und laut Potenzialwert erreichbar (`null` ohne Potenzialwert). */
export type AnzeigeRohwerte = [schnitt: number, erreichbar: number | null, wachstumsStaerke?: number | null];

/** Aus Attributbogen und Obergrenzen; `null`, wenn der Bogen fehlt (im Browser bei fremden Spielern, dann gilt die Projektion). */
function rohwerteAusBogen(gameState: GameState, player: Player, record: PotenzialEintrag | undefined): AnzeigeRohwerte | null {
  const schnitt = mittelDerZwoelfAttribute(player);
  if (schnitt == null) return null;
  // Stärke, wie sie die Wachstumsbremse misst (Skala des Potenzials); für „fast ausgereift“ (`talent-reife.ts`).
  const staerke = gesamtwertAufAlteSkala(gameState, gesamtwertAusAttributen(player.attributeSheetStats as never));
  const pa = record?.hiddenPotentialScore;
  if (typeof pa !== "number" || !Number.isFinite(pa) || pa <= 0) return [schnitt, null, staerke];
  const decken: DeckeZeile[] = playerGeneratorAttributeKeys.map((attribute: PlayerGeneratorAttributeName) => {
    const h = getAttributeHeadroom({ player, attribute, record });
    return { attribute, current: h.current, ceiling: h.ceiling, ceilingMin: h.ceiling, ceilingMax: h.ceiling, ceilingRevealed: true };
  });
  const paHier = gesamtwertAufNeueSkala(gameState, pa);
  return [schnitt, baueStaerkePotenzial(player.attributeSheetStats as never, decken, null, { von: paHier, bis: paHier }).potenzialRoh, staerke];
}

/**
 * PROJEKTION FÜR DEN BROWSER: der kompakte Spielstand streicht die Attributbögen fremder Spieler, also fahren die zwei Schnitte je Spieler
 * mit (`seasonState.foundationPotenzialAnzeige`, nie zurückgeschrieben). Fehlt der Bogen schon (Spielstand ist bereits kompakt), bleibt der
 * mitgebrachte Eintrag.
 */
export function projiziereAnzeigeRohwerte(gameState: GameState): Record<string, AnzeigeRohwerte> {
  const index = indexFuer(gameState);
  const bisher = gameState.seasonState?.foundationPotenzialAnzeige;
  const karte: Record<string, AnzeigeRohwerte> = {};
  for (const player of gameState.players ?? []) {
    const werte = rohwerteAusBogen(gameState, player, index.potenzial.get(player.id)) ?? bisher?.[player.id];
    if (werte) karte[player.id] = [Math.round(werte[0] * 1000) / 1000, werte[1] == null ? null : Math.round(werte[1] * 1000) / 1000, werte[2] == null ? null : Math.round(werte[2] * 1000) / 1000];
  }
  return karte;
}

function baue(gameState: GameState, player: Player, record: PotenzialEintrag | undefined): SpielerAnzeige | null {
  const skala = staerkeSkalaFuer(gameState);
  const werte = rohwerteAusBogen(gameState, player, record) ?? gameState.seasonState?.foundationPotenzialAnzeige?.[player.id] ?? null;
  if (!skala || !werte) return null;
  const [roh, erreichbar] = werte;
  const disp = skala.relativ;
  const staerke = disp(roh);
  const ca = computeCurrentAbilityScore(player.coreStats);
  const caAbstand = ca != null ? roh - ca : 0;

  const staerkeSpanne = (caVon: number, caBis: number): AnzeigeSpanne => {
    // Genaues Wissen: die Stärke selbst, nicht über die gerundete Achsen-Zahl (sonst weicht sie vom Profil ab).
    if (caBis - caVon < 0.5) return spanne(staerke, staerke, true);
    return spanne(disp(caVon + caAbstand), disp(caBis + caAbstand), false);
  };

  const pa = record?.hiddenPotentialScore;
  if (typeof pa !== "number" || erreichbar == null) return { staerke, potenzial: null, staerkeSpanne, potenzialSpanne: () => null };
  const auf = (wert: number) => gesamtwertAufNeueSkala(gameState, wert);
  const paHier = auf(pa);
  const paAbstand = erreichbar - paHier;
  const potenzial = Math.max(disp(erreichbar), staerke);

  const potenzialSpanne = (paVon: number, paBis: number, staerkeMin = 0): AnzeigeSpanne => {
    if (paBis - paVon < 0.5) return spanne(potenzial, potenzial, true);
    const unten = Math.max(disp(auf(paVon) + paAbstand), staerkeMin);
    const oben = Math.max(disp(auf(paBis) + paAbstand), unten);
    return spanne(unten, oben, false);
  };

  return { staerke, potenzial, staerkeSpanne, potenzialSpanne };
}

/** Die Anzeige eines Spielers; `null`, wenn der Spieler, seine Attribute oder der Maßstab der Welt fehlen. */
export function potenzialAnzeigeFuer(gameState: GameState, playerId: string): SpielerAnzeige | null {
  const index = indexFuer(gameState);
  const gemerkt = index.fertig.get(playerId);
  if (gemerkt !== undefined) return gemerkt;
  const player = index.spieler.get(playerId);
  const anzeige = player ? baue(gameState, player, index.potenzial.get(playerId)) : null;
  index.fertig.set(playerId, anzeige);
  return anzeige;
}

/** Stärke eines Spielers auf der Potenzial-Skala (aus dem Attributbogen bzw. im Browser aus der Projektion); `null` ohne beides. */
export function wachstumsStaerkeFuer(gameState: GameState, playerId: string): number | null {
  const player = indexFuer(gameState).spieler.get(playerId);
  if (player && mittelDerZwoelfAttribute(player) != null) return gesamtwertAufAlteSkala(gameState, gesamtwertAusAttributen(player.attributeSheetStats as never));
  return gameState.seasonState?.foundationPotenzialAnzeige?.[playerId]?.[2] ?? null;
}

/** „86“ bzw. „74–91“. */
export function anzeigeText(s: AnzeigeSpanne): string {
  return s.exakt ? String(s.von) : `${s.von}–${s.bis}`;
}

/**
 * Stärke heute und Potenzial eines Scout-Funds auf der gemeinsamen Skala (Aufträge-Seite). `talent` und `exakt` bleiben, wie der Scout sie
 * gerechnet hat; das untere Ende des Potenzials liegt wie dort nicht unter der oberen Grenze der gezeigten Stärke.
 */
export function scoutPotenzialAnzeige(gameState: GameState, playerId: string, roh: ScoutPotenzial | null): ScoutPotenzial | null {
  const anzeige = roh ? potenzialAnzeigeFuer(gameState, playerId) : null;
  if (!roh || !anzeige) return roh;
  const heute = anzeige.staerkeSpanne(roh.heuteVon, roh.heuteBis);
  const potenzial = anzeige.potenzialSpanne(roh.von, roh.bis, heute.bis);
  if (!potenzial) return roh;
  return { ...roh, von: potenzial.von, bis: potenzial.bis, heute: Math.round((heute.von + heute.bis) / 2), heuteVon: heute.von, heuteBis: heute.bis };
}
