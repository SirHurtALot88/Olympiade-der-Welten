/**
 * ABSCHLUSS-BESTÄTIGUNG: das kleine Spielerprofil der Karten (Zustimmung, Verkaufsangebot). Fremde Spieler nur mit den erlaubten Spannen.
 * Browser-tauglich (kein Import mit Server-Code).
 */
import { alterAnzeigeFuerSpieler } from "@/lib/alter/alter-anzeige";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ersteRateSaisonFuerAngebot, ratenAnteilDerSaison } from "@/lib/finance/abloese-raten";
import { achsenWert, type AchsenKey } from "@/lib/foundation/achsen-schnitt";
import { bereichSkalaFuer } from "@/lib/foundation/bereich-relativ";
import { eignungVon, gruppenWert, NETZ_GRUPPEN, type NetzGruppeId } from "@/lib/foundation/disziplin-netz-modell";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { sichtFuerSpieler, vereinsName } from "@/lib/market/ausland-direktkauf";
import { buildExpectedSellValueForRosterEntry } from "@/lib/market/transfermarkt-expected-sell-value";
import { scoutNurSpannen, scoutSichtFuer, scoutWissenProzentFuer } from "@/lib/scouting/scout-sicht";

export type AbschlussSpanne = { von: number; bis: number };

export type AbschlussProfil = {
  playerId: string;
  name: string;
  portraitUrl: string | null;
  klasse: string | null;
  rasse: string | null;
  alter: number | null;
  /** Stärke, POW/SPE/MEN/SOC und Netz; bei fremden Spielern als Spanne (von < bis). */
  staerke: AbschlussSpanne | null;
  achsen: Array<{ id: AchsenKey; wert: AbschlussSpanne | null }>;
  netz: AbschlussEcke[];
  /** Fremder, nicht voll gescouteter Spieler: der OVR wird nicht gezeigt, wie im Profil. */
  ovrVerdeckt: boolean;
};

/** Eine Ecke des Disziplin-Netzes (dieselben acht Gruppen wie im Spielerprofil). `achsen`: Bereich je Disziplin, für den farbigen Rand. */
export type AbschlussEcke = { id: NetzGruppeId; name: string; wert: AbschlussSpanne | null; achsen: AchsenKey[] };

const ACHSEN: readonly AchsenKey[] = ["pow", "spe", "men", "soc"];
const ACHSE_DER_KATEGORIE: Record<string, AchsenKey> = { power: "pow", speed: "spe", mental: "men", social: "soc" };
const gerundet = (s: AbschlussSpanne) => ({ von: Math.round(s.von), bis: Math.round(s.bis) });

export const r2 = (wert: number) => Math.round(wert * 100) / 100;
export const kaderVon = (gameState: GameState, teamId: string) => gameState.rosters.filter((r) => r.teamId === teamId).length;
export const kasseVon = (gameState: GameState, teamId: string) => gameState.teams.find((t) => t.teamId === teamId)?.cash ?? null;

export function abschlussProfilFuer(gameState: GameState, teamId: string, playerId: string): AbschlussProfil | null {
  const sicht = sichtFuerSpieler(gameState, playerId);
  const spieler = sicht.players.find((p) => p.id === playerId) ?? gameState.players.find((p) => p.id === playerId);
  if (!spieler) return null;
  const nurSpannen = scoutNurSpannen(sicht, teamId, playerId);
  const skala = staerkeSkalaFuer(gameState);
  const staerkeWahr = skala?.jeSpieler.get(playerId) ?? null;
  const spannen = nurSpannen ? scoutSichtFuer(sicht, teamId, spieler, { staerke: staerkeWahr }) : null;
  // POW/SPE/MEN/SOC stehen wie im Profil auf derselben Skala wie die Stärke daneben. Verdeckt: nur die Spannen aus der Scouting-Sicht, nie ein
  // wahrer Wert; die Skala ist rangtreu, die Spanne bleibt also um den gestreckten Wert.
  const relativ = bereichSkalaFuer(gameState);
  const achsen = ACHSEN.map((id) => {
    const wahr = spannen ? null : achsenWert(spieler, id);
    const wert = spannen ? (spannen.attributAchsen[id] ?? null) : wahr == null ? null : { von: wahr, bis: wahr };
    return { id, wert: wert ? gerundet({ von: relativ(wert.von), bis: relativ(wert.bis) }) : null };
  });
  const netz = NETZ_GRUPPEN.map((gruppe) => {
    const von = gruppenWert(gruppe, (d) => (spannen ? spannen.disziplinen[d]?.von : eignungVon(spieler, d)));
    const bis = gruppenWert(gruppe, (d) => (spannen ? spannen.disziplinen[d]?.bis : eignungVon(spieler, d)));
    return {
      id: gruppe.id,
      name: gruppe.name,
      wert: von == null || bis == null ? null : gerundet({ von, bis }),
      achsen: gruppe.disziplinen.map((d) => ACHSE_DER_KATEGORIE[gameState.disciplines.find((x) => x.id === d)?.category ?? ""] ?? "pow"),
    };
  });
  const staerke = spannen ? spannen.staerke : staerkeWahr == null ? null : { von: staerkeWahr, bis: staerkeWahr };
  return {
    playerId,
    name: spieler.name,
    portraitUrl: getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl ?? null, spieler.portraitPath ?? null) ?? null,
    klasse: spieler.className ?? null,
    rasse: spieler.race ?? null,
    alter: alterAnzeigeFuerSpieler(sicht, playerId, !nurSpannen, scoutWissenProzentFuer(sicht, teamId, playerId)).alter,
    staerke: staerke ? gerundet(staerke) : null,
    achsen,
    netz,
    ovrVerdeckt: nurSpannen,
  };
}

/**
 * Verkauf eines eigenen Spielers: was hereinkommt und wie Kasse und Kader danach stehen. `betragJetzt` ist der Anteil dieser Saison
 * (bei Raten kleiner als der Gesamtpreis); die Ausstiegskosten gehen wie bei jedem Verkauf ab.
 */
export function verkaufsFolgen(gameState: GameState, teamId: string, playerId: string, klubId: string, betragJetzt: number) {
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  const spieler = gameState.players.find((p) => p.id === playerId);
  let ausstieg = 0;
  try {
    ausstieg = eintrag && spieler ? (buildExpectedSellValueForRosterEntry(gameState, spieler, eintrag)?.buyoutCost ?? 0) : 0;
  } catch {
    ausstieg = 0;
  }
  const kasse = kasseVon(gameState, teamId);
  return {
    klubVon: vereinsName(gameState, teamId),
    klubNach: vereinsName(gameState, klubId),
    gehalt: eintrag?.salary ?? null,
    kasseDanach: kasse == null ? null : r2(kasse + betragJetzt - ausstieg),
    kaderDanach: Math.max(0, kaderVon(gameState, teamId) - 1),
  };
}

export type VerkaufsVorschau = { profil: AbschlussProfil; klubVon: string; klubNach: string; kasseDanach: number | null; kaderDanach: number };

/**
 * Offenes Verkaufsangebot, bei dem „Annehmen“ das letzte Wort ist: Profil und Folgen, damit dieselbe Karte zugleich die Bestätigung ist.
 * `klub` ist eine Team- bzw. Klub-Kennung oder, bei Auslandsklubs, direkt der Name (`klubName`).
 */
export function verkaufsVorschauFuer(
  gameState: GameState,
  teamId: string,
  playerId: string,
  angebot: { klubId?: string; klubName?: string; betrag: number; raten?: number | null; sofort?: number | null },
): VerkaufsVorschau | null {
  const profil = abschlussProfilFuer(gameState, teamId, playerId);
  if (!profil) return null;
  const jetzt = ratenAnteilDerSaison(gameState, { betrag: angebot.betrag, raten: angebot.raten, sofort: angebot.sofort, ersteRateSaison: ersteRateSaisonFuerAngebot(gameState) }).dieseSaison;
  const folgen = verkaufsFolgen(gameState, teamId, playerId, angebot.klubId ?? "", jetzt);
  return { profil, klubVon: folgen.klubVon, klubNach: angebot.klubName ?? folgen.klubNach, kasseDanach: folgen.kasseDanach, kaderDanach: folgen.kaderDanach };
}
