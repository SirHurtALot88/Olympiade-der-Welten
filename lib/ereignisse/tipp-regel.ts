/**
 * SPIELER-TIPP „Ich kenne da jemanden“ (02.01., Teil „tipp“ der Regel `menschenRegel`, docs/regeln/menschen.md): die Frage, ob er gilt,
 * und die beiden Dinge, die auch KI-Merkliste und Auslandswertung brauchen. Blatt-Modul ohne Ereignis-Kataloge (kein Importkreis).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { familieAktiv, familieVon } from "@/lib/beziehungen/familie";
import { beziehungenVon, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const TIPP_TEIL = "tipp";

export const TIPP = {
  /** Verwandte zaehlen beim Tipp wie ein Bund, auch ohne Beziehungseintrag (Teil `familie`). */
  familienWert: 65,
  /** Wer tippt, muss zufrieden sein und den anderen mindestens als Bekannten moegen. */
  wunschMoral: 50,
  bekanntAb: 10,
  /** Platz in der eigenen Liga, ab dem eine Disziplin eine Luecke ist (bei kleineren Ligen: untere Haelfte). */
  lueckeAbPlatz: 11,
  /** So viel besser als der Sechstbeste muss der Freund sein. */
  mindestVorsprung: 8,
  jeSaison: 2,
  /** Fenster-Tipps und Tipps von Neuzugaengen zusammen (Teil `bekannte`). */
  jeSaisonGesamt: 3,
  wissen: 25,
  wissenScout: 50,
  abrechnungEinsaetze: 5,
  enttaeuschtUnter: 0.7,
  ausgangMoral: 3,
  ausgangBeziehung: 5,
  /** KI-Merkliste: Freunde eigener Spieler ruecken so weit nach oben. */
  kiAufschlag: 1.1,
} as const;

export function tippAktiv(gameState: GameState, spieltag?: number): boolean {
  const matchdayId = spieltag != null ? gameState.season.matchdayIds?.[spieltag - 1] : undefined;
  return menschenTeilAktiv(gameState, TIPP_TEIL, matchdayId) && spielerBeziehungenVon(gameState) != null;
}

/** Ueber wen ein Spieler reden wuerde: Bekannte ab `bekanntAb` und (mit Teil `familie`) Verwandte, die immer zuerst stehen. */
export function tippKontakte(gameState: GameState, spielerId: string): Array<{ zu: string; wert: number; familie: boolean }> {
  const stand = spielerBeziehungenVon(gameState);
  if (!stand) return [];
  const verwandte = familieAktiv(gameState) ? familieVon(spielerId) : new Map<string, unknown>();
  const freunde = beziehungenVon(stand, spielerId)
    .filter((b) => b.wert >= TIPP.bekanntAb && !verwandte.has(b.zu))
    .map((b) => ({ zu: b.zu, wert: b.wert, familie: false }));
  const familie = [...verwandte.keys()].map((zu) => ({ zu, wert: TIPP.familienWert as number, familie: true }));
  return [...familie, ...freunde].sort((a, b) => Number(b.familie) - Number(a.familie) || b.wert - a.wert || (a.zu < b.zu ? -1 : 1));
}

/** Fremde Spieler, ueber die ein zufriedener Spieler dieses Klubs mindestens „Bekannter“ sagen wuerde. */
export function tippFreundeVon(gameState: GameState, teamId: string): Set<string> {
  const aus = new Set<string>();
  if (!tippAktiv(gameState)) return aus;
  const eigene = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const moral = new Map((gameState.playerMoraleState ?? []).map((m) => [m.playerId, m.morale] as const));
  for (const id of eigene) {
    if ((moral.get(id) ?? 50) < TIPP.wunschMoral) continue;
    for (const b of tippKontakte(gameState, id)) if (!eigene.has(b.zu)) aus.add(b.zu);
  }
  return aus;
}
