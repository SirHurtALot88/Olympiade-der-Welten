/**
 * VERSPRECHEN, DIE ZAEHLEN (26.12., Spur Menschen M8; Teil „versprechen“ der Regel `menschenRegel`, docs/regeln/menschen.md).
 *
 * Die kleinen, abhaengigkeitsarmen Fragen: Gilt die Regel? Haelt ein KI-Klub Wort? Wie zieht ein offenes Versprechen an der
 * KI-Aufstellung? Eigene Datei, damit die Ereignis-Buchung und die Aufstellungs-KI sie ohne Import-Ring lesen. Geben und Pruefen
 * eines Versprechens steht in `lib/morale/versprechen.ts`; abgerechnet wird wie jede Zusage in `lib/ereignisse/takt.ts`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ereignisEintraege, aktuelleSaisonId } from "@/lib/ereignisse/buch";
import { saat } from "@/lib/ereignisse/helfer";
import type { EreignisZusage } from "@/lib/ereignisse/typen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const VERSPRECHEN_TEIL = "versprechen";

/** Ein Bruch kostet so viel Mal die Moral, die das Versprechen gebracht hat (Chris, 26.12.: „doppelt“). */
export const BRUCH_FAKTOR = 2;

/** Ein KI-Klub haelt Wort mit dieser Wahrscheinlichkeit (Prozent): Grundwert plus Harmonie-Wert des Sportchefs (0 bis 10). Vorschlag, ungemessen. */
export const KI_HAELT = { grund: 40, jeHarmonie: 5 } as const;

/** KI_VERTRAGS_MASS: ein zugesagtes Vertragsgespraech bricht nur selten (80 bis 100 %), es wird ohnehin nur noch mit Absicht zugesagt. */
export const KI_HAELT_GESPRAECH = { grund: 80, jeHarmonie: 2 } as const;

/** Zugabe in der KI-Aufstellung: offenes Versprechen, je knapper die Frist, desto mehr. Vorschlaege, ungemessen. */
export const AUFSTELLUNG_ZUG = { sockel: 10, dringlich: 20, schonen: -40 } as const;

/** Das Versprechen braucht das Ereignisbuch: dort stehen die Zusagen, dort werden sie abgerechnet. */
export function versprechenAktiv(gameState: GameState, matchdayId?: string): boolean {
  return menschenTeilAktiv(gameState, VERSPRECHEN_TEIL, matchdayId) && ereignisseAktivFuer(gameState);
}

/** Charakter des Sportchefs: haelt dieser KI-Klub das Wort an diesen Spieler? Fest je Saison, ohne Zufall. */
export function kiHaeltWort(gameState: GameState, teamId: string, playerId: string, art?: string): boolean {
  const satz = art === "vertrag" && kiVertragsMassFuer(gameState) === "neu" ? KI_HAELT_GESPRAECH : KI_HAELT;
  const harmonie = getTeamGeneralManager(gameState, teamId)?.profile.harmony ?? 5;
  return saat(`wort|${aktuelleSaisonId(gameState)}|${teamId}|${playerId}`) % 100 < satz.grund + satz.jeHarmonie * harmonie;
}

/**
 * Offene Vertragsgespraeche, die noch ein Angebot brauchen und die der Klub halten will (`teamId:playerId`). Die KI-Verlaengerung prueft
 * diese Spieler sofort, statt auf ihren ueblichen Spieltag zu warten; erst ihr Angebot haelt das Wort.
 */
export function faelligeGespraeche(gameState: GameState): Set<string> {
  const saison = aktuelleSaisonId(gameState);
  return new Set(
    ereignisEintraege(gameState).flatMap((e) => {
      const z = e.zusage;
      return e.seasonId === saison && z?.art === "vertrag" && z.status === "offen" && !z.gespraech && z.haelt !== false ? [`${e.teamId}:${z.spielerId}`] : [];
    }),
  );
}

/**
 * KABINEN-BRIEF „Getrennt aufstellen“ (M6): wer das Wort bekommen hat, rueckt von der zweiten Disziplin des Tages ab, der Streitgegner von der
 * ersten. So stehen die beiden nie in derselben. Nur mit offenem Versprechen aus dem Brief, das der Klub halten will.
 */
function getrenntZug(gameState: GameState, teamId: string, playerId: string, disziplinId: string, spieltag: number): number {
  const saison = aktuelleSaisonId(gameState);
  const meideSeite = new Set<"d1" | "d2">();
  for (const e of ereignisEintraege(gameState)) {
    const z = e.zusage;
    if (e.teamId !== teamId || e.seasonId !== saison || z?.kabine?.art !== "getrennt" || z.status !== "offen" || z.haelt === false) continue;
    if (spieltag < z.abSpieltag || spieltag > z.bisSpieltag) continue;
    if (z.spielerId === playerId) meideSeite.add("d2");
    if (z.kabine.partnerId === playerId) meideSeite.add("d1");
  }
  if (!meideSeite.size) return 0;
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  const plan = (gameState.seasonState.disciplineSchedule ?? []).find((p) => p.seasonId === gameState.season.id && p.matchdayId === matchdayId);
  const seite = plan?.discipline1?.disciplineId === disziplinId ? "d1" : plan?.discipline2?.disciplineId === disziplinId ? "d2" : null;
  return seite && meideSeite.has(seite) ? AUFSTELLUNG_ZUG.schonen : 0;
}

/**
 * KABINEN-BRIEF „Gemeinsam auflaufen“ (M6 b): beide ziehen in dieselbe Disziplin des Tages, die mit den meisten Plaetzen.
 */
function zusammenZug(gameState: GameState, teamId: string, playerId: string, disziplinId: string, spieltag: number): number {
  const saison = aktuelleSaisonId(gameState);
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  const plan = (gameState.seasonState.disciplineSchedule ?? []).find((p) => p.seasonId === gameState.season.id && p.matchdayId === matchdayId);
  const [d1, d2] = [plan?.discipline1, plan?.discipline2];
  const ziel = (d2?.playerCount ?? 0) > (d1?.playerCount ?? 0) ? d2 : d1;
  if (ziel?.disciplineId !== disziplinId) return 0;
  let zug = 0;
  for (const e of ereignisEintraege(gameState)) {
    const z = e.zusage;
    if (e.teamId !== teamId || e.seasonId !== saison || z?.kabine?.art !== "zusammen" || z.status !== "offen" || z.haelt === false) continue;
    if (spieltag < z.abSpieltag || spieltag > z.bisSpieltag || (z.spielerId !== playerId && z.kabine.partnerId !== playerId)) continue;
    const offen = z.einsaetze - z.stand;
    if (offen > 0) zug += AUFSTELLUNG_ZUG.sockel + AUFSTELLUNG_ZUG.dringlich * Math.min(1, offen / (z.bisSpieltag - spieltag + 1));
  }
  return zug;
}

/** Was die KI-Aufstellung (auch die delegierte eines Menschen) an diesem Spieltag fuer offene Versprechen zugibt. */
export function versprechenAufstellungsZug(gameState: GameState, teamId: string, playerId: string, disziplinId: string, matchdayId: string | null | undefined): number {
  const id = matchdayId ?? gameState.matchdayState.matchdayId;
  const spieltag = (gameState.season.matchdayIds?.indexOf(id) ?? -1) + 1;
  if (spieltag < 1) return 0;
  const kabine = getrenntZug(gameState, teamId, playerId, disziplinId, spieltag) + zusammenZug(gameState, teamId, playerId, disziplinId, spieltag);
  if (!versprechenAktiv(gameState, id)) return kabine;
  const saison = aktuelleSaisonId(gameState);
  let zug = kabine;
  for (const eintrag of ereignisEintraege(gameState)) {
    const z: EreignisZusage | null | undefined = eintrag.zusage;
    if (!z || z.status !== "offen" || z.spielerId !== playerId || eintrag.teamId !== teamId || eintrag.seasonId !== saison) continue;
    if (z.haelt === false || z.kabine || z.art === "vertrag" || z.art === "gebaeude" || spieltag < z.abSpieltag || spieltag > z.bisSpieltag) continue;
    if (z.bedingung === "pause") {
      zug = Math.min(zug, AUFSTELLUNG_ZUG.schonen);
      continue;
    }
    const offen = z.einsaetze - z.stand;
    if (offen <= 0 || (z.disziplinId && z.disziplinId !== disziplinId)) continue;
    zug += AUFSTELLUNG_ZUG.sockel + AUFSTELLUNG_ZUG.dringlich * Math.min(1, offen / (z.bisSpieltag - spieltag + 1));
  }
  return zug;
}
