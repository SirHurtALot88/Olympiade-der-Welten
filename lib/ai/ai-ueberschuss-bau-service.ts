import type { GameState } from "@/lib/data/olyDataTypes";
import { buildAiTeamManagementPreview } from "@/lib/ai/ai-team-management-preview-service";
import { kiBaugeldFuerTeam } from "@/lib/ai/ki-gebaeude-luxus";
import { geldBauLohnt } from "@/lib/ai/ki-geld-bau";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { chooseSpecialistWingVariantForTeam } from "@/lib/facilities/specialist-wing-variant-choice";
import { ausbauErlaubt, bauArenaAus, ausbauKosten } from "@/lib/arena/arena-ausbau";
import { KI_MAX_SCHRITTE_JE_BEREICH_UND_SAISON, freiesGeldNachRuecklage } from "@/lib/arena/arena-ki-bewertung";
import { maxSchritte, schritteGebaut } from "@/lib/arena/arena-modell";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand, letzteDreiSchnitt } from "@/lib/arena/arena-stand";
import type { ArenaBereich } from "@/lib/arena/arena-typen";
import { bauzeitAktiv, bauzeitFuerStufe, bauzeitPasstInSaison, leseGebaeudeBau } from "@/lib/facilities/facility-bauzeit";
import type { FacilityId } from "@/lib/facilities/facility-catalog";
import { applyFacilityUpgrade, previewFacilityUpgrade } from "@/lib/facilities/facility-upgrade-service";
import { planbareEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { createCaptureBatchPersistence } from "@/lib/persistence/capture-batch-persistence";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import {
  GEBAEUDE_UEBERSCHUSS,
  gebaeudeUeberschussAktivFuer,
  gebaeudeUeberschussBetrag,
  gebaeudeUeberschussRest,
  ueberschussArtenReihenfolge,
  type UeberschussArt,
} from "@/lib/resolve/gebaeude-ueberschuss";
import { gebaeudeArtenAktivFuer } from "@/lib/resolve/gebaeude-arten";
import { kassensturzNachSpieltag } from "@/lib/finance/vorstand-baufreigabe-kassensturz";
import { GELDVERLEIHER, istGeldverleiher, verleihPufferFuer } from "@/lib/finance/geldverleiher";

/**
 * KI BAUT GEBAEUDE AUS DEM UEBERSCHUSS (21.12., Stempel `gebaeudeUeberschuss`, Regel `docs/regeln/gebaeude-ueberschuss.md`, Konzept G5, Endmodell V7).
 *
 * Direkt nach jedem Kassensturz (Spieltag 5, 10, 15) prueft jedes KI-Team (und jedes Menschen-Team mit delegiertem Bereich „Gebaeude“) seinen UEBERSCHUSS
 * (Kasse − 2,5 × Ruecklage nach Finanzwert − 5 % der Einnahmen) und baut hoechstens zwei Stufen aus dem Rest seines Jahresbudgets (50 % des Ueberschusses).
 * Die Wahl folgt vier Arten (Fanshop, Marketing und Sponsoren, Stadion und BEDARF fuer alle uebrigen Gebaeude, Chris 21.12.): gebaut wird die Art, in die diese Saison bisher (nach Anteil) am wenigsten
 * floss. Bezahlt wird aus dem Ueberschuss, nicht aus Baufreigabe oder Investitionstopf (Marke `ausUeberschuss` am Ereignis); Kasse, Bauzeit, Obergrenzen und die
 * Sparauflage des Vorstands gelten weiter. Menschen ohne Delegation bleiben unberuehrt; Ausland hat keine Gebaeude.
 */

export type UeberschussBauWahl =
  | { art: "fanshop" | "marketing" | "bedarf"; kind: "facility"; facilityId: FacilityId; kosten: number; confirmToken: string; variant: string | null }
  | { art: "stadion"; kind: "arena"; bereich: ArenaBereich; schritte: number; kosten: number };

export type KiUeberschussBauErgebnis = {
  teamsGeprueft: number;
  gebaut: Array<{ teamId: string; art: UeberschussArt; was: string; kosten: number }>;
  uebersprungenMensch: number;
};

/** Bisher aus dem Ueberschuss verbautes Geld dieser Saison, gesamt und je Art (aus den Gebaeude-Ereignissen, kein eigener Speicher). */
export function ueberschussVerbaut(gameState: GameState, teamId: string): { gesamt: number; jeArt: Partial<Record<UeberschussArt, number>> } {
  const jeArt: Partial<Record<UeberschussArt, number>> = {};
  let gesamt = 0;
  for (const ev of gameState.seasonState?.facilityEvents ?? []) {
    if (ev.seasonId !== gameState.season.id || ev.teamId !== teamId || !ev.ausUeberschuss || !Number.isFinite(ev.cost) || !(ev.cost > 0)) continue;
    gesamt += ev.cost;
    jeArt[ev.ausUeberschuss] = (jeArt[ev.ausUeberschuss] ?? 0) + ev.cost;
  }
  return { gesamt, jeArt };
}

/** Der heutige Ueberschuss eines Teams (C). EINE Rechnung fuer KI-Lauf und Messung. */
export function ueberschussFuerTeam(gameState: GameState, teamId: string): number {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return 0;
  const kasse = team.cash ?? 0;
  // Der Verleih-Puffer des Geldverleihers ist kein Baugeld (in der Rechnung zaehlt die Ruecklage mehrfach, darum geteilt).
  const ruecklage = Math.max(0, kasse - freiesGeldNachRuecklage(gameState, teamId)) + verleihPufferFuer(gameState, teamId) / GEBAEUDE_UEBERSCHUSS.ruecklageVielfaches;
  return gebaeudeUeberschussBetrag({ kasse, ruecklage, einnahmen: planbareEinnahmenFuer(gameState, teamId) });
}

function fanshopKandidat(save: PersistedSaveGame, teamId: string, rest: number): UeberschussBauWahl | null {
  const stufe = save.gameState.seasonState?.teamFacilities?.[teamId]?.facilities?.fan_shop?.level ?? 0;
  const bisStufe = istGeldverleiher(save.gameState, teamId) ? GELDVERLEIHER.fanshopMaxStufe : GEBAEUDE_UEBERSCHUSS.einnahmeGebaeudeMaxStufe;
  if (stufe >= bisStufe) return null;
  if (getTeamFacilityState(save.gameState, teamId).gebaeudeWerte?.geld && !geldBauLohnt(save.gameState, teamId, "fan_shop", stufe + 1).lohnt) return null;
  return facilityKandidat(save, teamId, "fan_shop", "fanshop", rest);
}

function facilityKandidat(save: PersistedSaveGame, teamId: string, facilityId: FacilityId, art: "fanshop" | "marketing" | "bedarf", rest: number): UeberschussBauWahl | null {
  const gs = save.gameState;
  if (leseGebaeudeBau(gs, teamId, facilityId) != null) return null;
  const variant = facilityId === "specialist_wing" ? chooseSpecialistWingVariantForTeam(gs, teamId) : null;
  const vorschau = previewFacilityUpgrade(save, teamId, facilityId, variant, "upgrade", { ausUeberschuss: art });
  if (!vorschau.ok || !vorschau.confirmToken || vorschau.upgradeCost == null || !(vorschau.upgradeCost > 0)) return null;
  if (vorschau.upgradeCost > rest + 1e-9) return null;
  if (bauzeitAktiv(gs) && !bauzeitPasstInSaison(gs, bauzeitFuerStufe((vorschau.nextLevel ?? 1)))) return null;
  return { art, kind: "facility", facilityId, kosten: vorschau.upgradeCost, confirmToken: vorschau.confirmToken, variant };
}

/** Gebaeude, die nie ueber die Art Bedarf laufen: die Ertrags-Gebaeude haben eigene Arten (Fanshop, Stadion bzw. alte Arena, Marketing-Zentrale). */
const KEIN_BEDARF: ReadonlySet<string> = new Set(["fan_shop", "arena_upgrade", "marketing_center"]);

/**
 * Marketing und Sponsoren: im Regelstand `gebaeudeArten` NUR die Marketing-Zentrale (G4, bis Stufe 5; ist sie fertig oder passt die naechste Stufe nicht, geht das Geld an die naechste Art).
 * Ohne den Stempel gibt es die Zentrale nicht, dann traegt das Gebaeude mit dem besten Bedarfs-Wert im KI-Plan die Sponsor-Achse (alter Weg, unveraendert).
 */
function marketingKandidat(save: PersistedSaveGame, teamId: string, rest: number): UeberschussBauWahl | null {
  if (gebaeudeArtenAktivFuer(save.gameState)) {
    const stufe = save.gameState.seasonState?.teamFacilities?.[teamId]?.facilities?.marketing_center?.level ?? 0;
    if (stufe >= 5) return null;
    if (getTeamFacilityState(save.gameState, teamId).gebaeudeWerte?.geld && !geldBauLohnt(save.gameState, teamId, "marketing_center", stufe + 1).lohnt) return null;
    return facilityKandidat(save, teamId, "marketing_center", "marketing", rest);
  }
  const plan = buildAiTeamManagementPreview(save.gameState, teamId)?.buildingPlan ?? [];
  const zeilen = plan
    .filter((z) => !KEIN_BEDARF.has(z.buildingType) && (z.score ?? 0) >= 45 && z.action !== "downgrade_or_ignore_if_no_cash")
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  for (const z of zeilen) {
    if (z.currentLevel >= 5) continue;
    const k = facilityKandidat(save, teamId, z.buildingType, "marketing", rest);
    if (k) return k;
  }
  return null;
}

/**
 * Bedarf (Chris 21.12.: „die sollen alle Gebaeude benutzen und nicht nur 3“): jedes lebende Bedarfs-Gebaeude (Reha, Trainingszentrum, Akademie, Scouting-Buero, Lagezentrum, Spezialtrakt) kommt in Frage,
 * wenn sein Wert im KI-Plan die Schwelle erreicht (40, die Reha ab 28). Der Plan-Wert IST das Teamprofil: viele Verletzte und Ermuedung heben die Reha, junge Spieler und Entwickler-Praegung Training und Akademie,
 * Kaderluecken und Vertragswellen das Scouting, Zieldruck das Lagezentrum, eine klare Staerkenachse den Spezialtrakt. Gereiht wird nach Wert minus 8 je schon gebaute Stufe: zuerst entstehen die
 * gebrauchten Gebaeude, erst dann geht eines tiefer. Was keinen Bedarf hat (unter der Schwelle), wird nie gebaut.
 */
export function bedarfsRangfolge(plan: ReadonlyArray<{ buildingType: FacilityId; score?: number; currentLevel: number; action?: string; gesperrt?: boolean }>): Array<{ buildingType: FacilityId; rang: number }> {
  const z = GEBAEUDE_UEBERSCHUSS;
  return plan
    .filter((r) => !KEIN_BEDARF.has(r.buildingType) && r.currentLevel < 5 && !r.gesperrt && r.action !== "downgrade_or_ignore_if_no_cash")
    .filter((r) => (r.score ?? 0) >= (r.buildingType === "recovery_center" ? z.bedarfSchwelleReha : z.bedarfSchwelle))
    .map((r) => ({ buildingType: r.buildingType, rang: (r.score ?? 0) - z.bedarfStufenAbzug * r.currentLevel }))
    .sort((a, b) => b.rang - a.rang);
}

function bedarfKandidat(save: PersistedSaveGame, teamId: string, rest: number): UeberschussBauWahl | null {
  const plan = buildAiTeamManagementPreview(save.gameState, teamId)?.buildingPlan ?? [];
  for (const z of bedarfsRangfolge(plan)) {
    const k = facilityKandidat(save, teamId, z.buildingType, "bedarf", rest);
    if (k) return k;
  }
  return null;
}

/** Stadion: ein Ausbau-Schritt der Arena (Steh oder Sitz), dort wo der Schnitt der letzten Heimspiele voll war. Die Kapazitaets-Saettigung des Modells ist die Auslastung. */
function stadionKandidat(gs: GameState, teamId: string, rest: number): UeberschussBauWahl | null {
  if (!arenaAktiv(gs) || !ausbauErlaubt(gs)) return null;
  const stand = holeArenaStand(gs, teamId);
  const schnitt = letzteDreiSchnitt(stand);
  if (!schnitt || schnitt.n < 2) return null;
  const bereiche: ArenaBereich[] = ["sitz", "steh"];
  // Ein Bau sind so viele kleine Schritte, wie ein Grundschritt gross ist (Massstab 2,5: drei).
  const massstab = stand.massstab ?? 1;
  const jeBau = Math.round(massstab);
  const kandidaten = bereiche
    .filter((b) => schnitt.auslastung[b] >= GEBAEUDE_UEBERSCHUSS.stadionAuslastungAb)
    .filter((b) => stand.ausbauSaison[b] < Math.round(KI_MAX_SCHRITTE_JE_BEREICH_UND_SAISON * massstab) && schritteGebaut(b, stand.plaetze[b], massstab) < maxSchritte(b, massstab))
    .sort((a, b) => schnitt.auslastung[b] - schnitt.auslastung[a]);
  for (const b of kandidaten) {
    for (let schritte = jeBau; schritte >= 1; schritte -= 1) {
      const kosten = ausbauKosten(gs, teamId, { [b]: schritte });
      if (kosten > 0 && kosten <= rest + 1e-9) return { art: "stadion", kind: "arena", bereich: b, schritte, kosten };
    }
  }
  return null;
}

/**
 * Welche Stufe baut das Team als Naechstes aus seinem Ueberschuss? Rein, schreibt nichts; `null`, wenn nichts passt (kein Ueberschuss, Budget aufgebraucht, nichts Bauwuerdiges).
 * Fuer Tests und Messskripte exportiert.
 */
export function waehleUeberschussBau(save: PersistedSaveGame, teamId: string): UeberschussBauWahl | null {
  const gs = save.gameState;
  if (!gebaeudeUeberschussAktivFuer(gs)) return null;
  const ueber = ueberschussFuerTeam(gs, teamId);
  const verbaut = ueberschussVerbaut(gs, teamId);
  // Gebaeude als Luxus (Stempel `geldVerteilung`): zusaetzlich zum Ueberschuss gilt das Baugeld nach Kader und Puffer.
  const rest = Math.min(gebaeudeUeberschussRest(ueber, verbaut.gesamt), kiBaugeldFuerTeam(gs, teamId) ?? Number.POSITIVE_INFINITY);
  if (rest < 0.1) return null;
  // Die Cash Creators stecken zuerst und mehr in den Fanshop.
  const anteile = istGeldverleiher(gs, teamId) ? { ...GEBAEUDE_UEBERSCHUSS.artAnteil, fanshop: GELDVERLEIHER.fanshopAnteil } : undefined;
  for (const art of ueberschussArtenReihenfolge(verbaut.jeArt, anteile)) {
    const wahl =
      art === "fanshop" ? fanshopKandidat(save, teamId, rest) : art === "marketing" ? marketingKandidat(save, teamId, rest) : art === "bedarf" ? bedarfKandidat(save, teamId, rest) : stadionKandidat(gs, teamId, rest);
    if (wahl) return wahl;
  }
  return null;
}

/** Beim Kassensturz (Spieltag 5, 10, 15): jedes KI-Team (und jedes Menschen-Team mit delegiertem Bereich Gebaeude) baut aus dem Ueberschuss; sonst ein No-Op. */
export function bauKiAusUeberschussBeiKassensturz(input: { saveId: string; matchdayId: string; persistence?: PersistenceService }): KiUeberschussBauErgebnis {
  const basePersistence = input.persistence ?? createPersistenceService();
  const ergebnis: KiUeberschussBauErgebnis = { teamsGeprueft: 0, gebaut: [], uebersprungenMensch: 0 };
  const seed = basePersistence.getSaveById(input.saveId);
  if (!seed || !gebaeudeUeberschussAktivFuer(seed.gameState, input.matchdayId)) return ergebnis;
  if (kassensturzNachSpieltag(seed.gameState, input.matchdayId) == null) return ergebnis;
  const deferred = createCaptureBatchPersistence({ delegate: basePersistence, saveId: input.saveId, seed });
  const persistence = deferred.persistence;
  let save: PersistedSaveGame = seed;
  const kontrolle = buildTeamControlSettingsMap(save.gameState.teams, save.gameState.seasonState.teamControlSettings);

  for (const team of save.gameState.teams) {
    const einstellung = kontrolle[team.teamId];
    const modus = einstellung?.controlMode ?? "manual";
    const delegiert = modus === "manual" && isBereichDelegiert(einstellung, "gebaeude");
    if (modus !== "ai" && !delegiert) {
      ergebnis.uebersprungenMensch += 1;
      continue;
    }
    ergebnis.teamsGeprueft += 1;
    for (let i = 0; i < GEBAEUDE_UEBERSCHUSS.maxBautenJeKassensturz; i += 1) {
      const wahl = waehleUeberschussBau(save, team.teamId);
      if (!wahl) break;
      if (wahl.kind === "facility") {
        const angewendet = applyFacilityUpgrade(save, team.teamId, wahl.facilityId, wahl.confirmToken, wahl.variant, persistence, undefined, { ausUeberschuss: wahl.art });
        if (!angewendet.applied) break;
        save = angewendet.save ?? persistence.getSaveById(save.saveId) ?? save;
        ergebnis.gebaut.push({ teamId: team.teamId, art: wahl.art, was: `${wahl.facilityId} auf Stufe ${angewendet.nextLevel ?? "?"}`, kosten: wahl.kosten });
      } else {
        const r = bauArenaAus(save.gameState, team.teamId, { [wahl.bereich]: wahl.schritte }, { von: "ki", ausUeberschuss: true });
        if (!r.ok) break;
        save = persistence.saveSingleplayerState(save.saveId, r.gameState);
        ergebnis.gebaut.push({ teamId: team.teamId, art: "stadion", was: `Arena: 1 Schritt ${wahl.bereich}`, kosten: r.kosten });
      }
    }
  }

  deferred.flush();
  return ergebnis;
}
