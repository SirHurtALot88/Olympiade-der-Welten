/**
 * Zerlegung für ein Spiel aus der Simulation: was jeder Spieler in den Motor mitbringt (`baueArenaWertJeSpieler`, dieselbe Rechnung wie
 * die „echte Stärke“ der Einsatzliste) plus der Rollenaufschlag seines Platzes. Muss auf dem Stand VOR dem Buchen laufen. Reine Nachlese.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER } from "@/lib/battle/battle-mutator-organisch";
import { baueArenaWertJeSpieler } from "@/lib/foundation/battle-arena/arena-wert-aufschluesselung";
import { VORSTELLUNG_FOOTBALL_SLOT_SKALA } from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { attributeImMotor } from "@/lib/lineups/echte-staerke";
import { berechneSlotAufschlag, resolveSlotRolesForDiscipline } from "@/lib/lineups/matchday-slot-roles";
import { buildFormMoralMultipliers, isFormMoralEnabled } from "@/lib/morale/form-moral-modifikator";
import type { EinsatzWertRoh } from "@/lib/resolve/einsatz-wert-teile";
import { schliesseErgebnisTeile, type ErgebnisTeile, type ErgebnisTeileSpieler } from "@/lib/resolve/ergebnis-teile";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export type ArenaTeileEintrag = { playerId: string; slotIndex: number; injuryApplied?: boolean; mutatorHits?: number | null };

/** `null`, wenn sich nichts rechnen lässt (kein Entwurf, unvollständiger Stand): dann gilt die Punkte-Zerlegung. */
export function baueErgebnisTeileArena(input: {
  gameState: GameState;
  teamId: string;
  disciplineId: string;
  matchdayId: string;
  plaetze: number;
  eintraege: readonly ArenaTeileEintrag[];
  mitSpielern: boolean;
  /** Füllt je Spieler die Werte für die Einsatzzeile (`einsatz-wert-teile.ts`). */
  jeSpieler?: Map<string, EinsatzWertRoh>;
}): ErgebnisTeile | null {
  const { gameState, teamId, disciplineId, matchdayId } = input;
  try {
    const formMoral = isFormMoralEnabled() ? buildFormMoralMultipliers(gameState, teamId) : null;
    const disziplinName = (gameState.disciplines ?? []).find((d) => d.id === disciplineId)?.name ?? null;
    const rollen = resolveSlotRolesForDiscipline(disciplineId, disziplinName, input.plaetze, matrixStandFuer(gameState));
    const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
    const eintragVon = new Map(input.eintraege.map((e) => [e.playerId, e] as const));
    const verletzt = input.eintraege.filter((e) => e.injuryApplied).map((e) => e.playerId);
    const skala = disciplineId === "football" ? VORSTELLUNG_FOOTBALL_SLOT_SKALA : 1;
    const werte = baueArenaWertJeSpieler({
      gameState,
      teamId,
      disciplineId,
      matchdayId,
      formMoral,
      verletzungsstand: { gesperrt: new Set(), heuteVerletzt: new Set(verletzt.map((id) => `${teamId}::${id}` as const)) },
      nurSpielerIds: new Set(eintragVon.keys()),
    });
    if (werte.size === 0) return null;
    let staerke = 0;
    let form = 0;
    let karte = 0;
    let moral = 0;
    let kapitaen = 0;
    let verletzung = 0;
    let rolle = 0;
    let gesamt = 0;
    const spieler: ErgebnisTeileSpieler[] = [];
    for (const [playerId, wert] of werte) {
      const eintrag = eintragVon.get(playerId)!;
      const schritt = (art: string) => wert.schritte.find((s) => s.art === art)?.delta ?? 0;
      const rolleDef = rollen[eintrag.slotIndex] ?? null;
      const roh = spielerVon.get(playerId)?.attributeSheetStats ?? null;
      const attribute = roh ? attributeImMotor(roh, formMoral?.get(playerId)?.multiplier ?? 1, Boolean(eintrag.injuryApplied)) : null;
      const aufschlag = rolleDef ? berechneSlotAufschlag(rolleDef, attribute, skala) ?? 0 : 0;
      const mutator = (eintrag.mutatorHits ?? 0) * BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER;
      const kap = schritt("kapitaen") + schritt("saisonKapitaen");
      staerke += wert.basis;
      form += schritt("form");
      karte += schritt("formkarte");
      moral += schritt("moral");
      kapitaen += kap;
      verletzung += schritt("verletzung");
      rolle += aufschlag;
      gesamt += wert.arenaWert + aufschlag + mutator;
      input.jeSpieler?.set(playerId, {
        quelle: "arena",
        eignung: wert.basis,
        wert: wert.arenaWert + aufschlag + mutator,
        form: schritt("form"),
        karte: schritt("formkarte"),
        kapitaen: kap,
        verletzung: schritt("verletzung"),
        rolle: aufschlag,
      });
      spieler.push({
        playerId,
        form: schritt("form"),
        karte: schritt("formkarte"),
        moral: schritt("moral"),
        rolle: aufschlag,
        kapitaen: kap,
        verletzung: schritt("verletzung"),
      });
    }
    return schliesseErgebnisTeile({
      quelle: "arena",
      staerke,
      form,
      karte,
      moral,
      kapitaen,
      verletzung,
      ermuedung: 0,
      rolle,
      gesamt,
      spieler: input.mitSpielern ? spieler : null,
    });
  } catch {
    // Reine Nachlese: an ihr darf das Auflösen eines Spieltags nie scheitern.
    return null;
  }
}

