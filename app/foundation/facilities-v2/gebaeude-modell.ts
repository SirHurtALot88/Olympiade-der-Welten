/**
 * GEBAEUDE-SEITE (30.11.), reiner Rechenteil ohne React. Vorlage: public/mockups/gebaeude-modern-30-11.html,
 * Erklaerung docs/design/gebaeude-modern-30-11.md, Bau docs/design/gebaeude-modern-bau-30-11.md.
 *
 * Gezeigt = gebucht: Kosten, Unterhalt und Einnahmen kommen aus denselben Rechenstellen wie die Buchung
 * (`FacilityRowView` aus `berechneAusbauKosten`, `pruefeGebaeudeGegenStand`, `lib/arena/*`). Was das Mockup erfunden hatte
 * (Kasse, Topf-Betraege, Zustand, Wartungskosten, Erstattung), kommt hier aus dem Spielstand.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { einnahmeBeliebtheitSkaliert, fanartikelBetragFuerStufe, fanartikelWirkungText } from "@/lib/resolve/gebaeude-arten";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { getFacilityLevelDefinition, type FacilityId, type SpecialistWingVariant, SPECIALIST_WING_VARIANTS } from "@/lib/facilities/facility-catalog";
import { facilityLevelDefinitionFuer } from "@/lib/facilities/facility-effects";
import { geldGebaeudeEinnahme } from "@/lib/resolve/gebaeude-werte";
import { berechneVorstandBudgetStand, pruefeGebaeudeGegenStand, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { vorschauNaechsterKassensturz, type KassensturzVorschau } from "@/lib/finance/vorstand-baufreigabe-kassensturz";
import { baufreigabeWirktFuer } from "@/lib/resolve/vorstand-baufreigabe";
import { rehaWirkungText } from "@/lib/verletzung/verletzungs-reha";
import { DEVELOPMENT_ROUTE_BONUS_BASE_PCT } from "@/lib/training/development-route-bonus";

import type { FacilityRowView } from "@/app/foundation/facilities-v2/facilities-v2-types";

export const MAX_STUFE = 5;

/** Erstattung beim Rueckbau: ein Viertel der Baukosten der Stufe (`previewFacilityUpgrade`, Aktion "downgrade"). */
export const RUECKBAU_ERSTATTUNG_ANTEIL = 0.25;

const zahl = (v: number, st = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: st, maximumFractionDigits: st });
export const C = (v: number | null | undefined, st = 1) => (v == null || !Number.isFinite(v) ? "–" : `${zahl(Math.abs(v) < 0.05 ? 0 : v, st)} C`);
export const ganz = (v: number) => Math.round(v).toLocaleString("de-DE");

/** "+3.25 Cash/Saison" -> "+3,25 Cash/Saison": der Katalog liefert Roh-Strings mit Dezimalpunkt. */
export function effektText(text: string): string {
  return text.replace(/(\d)\.(\d)/g, "$1,$2");
}

/** Bau, Ausbau, Rueckbau und Wartung laufen nur im Management-Fenster (`evaluateGamePhaseAction(..., "facility_apply")`, Server-Sperre in `/api/facilities/*`). */
export const PHASE_TEXT = "Gebäude werden nur im Management-Fenster gebaut und gewartet: zwischen den Saisons und bis zum ersten Spieltag-Ergebnis. Die Kosten kannst du schon prüfen, bestätigen geht dann erst im Fenster.";

/**
 * VORSTAND_BAUFREIGABE (13.12.): Bau und Ausbau gehen mit der Regel auch zwischen den Spieltagen; Wartung und Rueckbau bleiben im Management-Fenster.
 * Dieser Text gilt dann fuer die Reiter Wartung und Rueckbau (der Server meldet dafuer weiter `phase_blocked:facility_apply:`).
 */
export const PHASE_TEXT_WARTUNG = "Wartung und Rückbau gehen nur im Management-Fenster: zwischen den Saisons und bis zum ersten Spieltag-Ergebnis. Bau und Ausbau sind auch zwischen den Spieltagen möglich. Die Kosten kannst du schon prüfen, bestätigen geht dann erst im Fenster.";

/** Alle Hinweise, die den Phasen-Sperrgrund des Servers ersetzen (die Blaetter zeigen sie einmal oben, nicht noch einmal als Fehler). */
export const PHASE_TEXTE: ReadonlySet<string> = new Set([PHASE_TEXT, PHASE_TEXT_WARTUNG]);

/**
 * Ist das Management-Fenster fuer diese Aktion gerade zu? Dann steht der Hinweis im Blatt (die Sperre selbst setzt der Server).
 * Reiter Ausbau fragt `facility_build` (mit der Regel auch in der Saison offen), Wartung und Rueckbau `facility_apply`.
 */
export function phaseHinweis(gameState: GameState, aktion: "ausbau" | "wartung" | "rueck" = "ausbau"): string | null {
  const gate = evaluateGamePhaseAction(gameState, aktion === "ausbau" ? "facility_build" : "facility_apply");
  if (gate.allowed) return null;
  return aktion !== "ausbau" && baufreigabeWirktFuer(gameState) ? PHASE_TEXT_WARTUNG : PHASE_TEXT;
}

/** Klartext je Sperrgrund der Gebaeude-Aktionen (Server-Codes). */
export function formatFacilityActionReason(reason: string): string {
  const mapped: Record<string, string> = {
    insufficient_cash: "Nicht genug Kasse.",
    vorstand_transferbudget_nicht_freigegeben: "Der Vorstand gibt dafür nicht genug aus dem Investitionstopf frei.",
    vorstand_gebaeude_sparauflage: "Sparauflage: der Vorstand gibt keine Gebäude frei.",
    facility_max_level: "Höchste Stufe erreicht.",
    facility_bau_laeuft: "An diesem Gebäude läuft schon ein Ausbau. Erst wenn er fertig ist, geht der nächste.",
    facility_min_level: "Das Gebäude ist nicht gebaut.",
    facility_disabled: "Das Gebäude ist ausgefallen. Erst warten.",
    specialist_wing_variant_required: "Erst eine Variante wählen.",
    specialist_wing_variant_switch_not_supported: "Die Variante lässt sich nach dem Bau nicht wechseln.",
    arena_ersetzt_durch_platzarten: "Die Arena wird über Steh, Sitz und Loge ausgebaut.",
    marketing_zentrale_nur_neue_spiele: "Die Marketing-Zentrale gibt es nur in neuen Spielen.",
    team_not_found: "Team nicht gefunden.",
    save_not_active: "Spielstand nicht aktiv.",
    save_not_found: "Spielstand nicht gefunden.",
    local_team_not_owned_or_ai_controlled: "Nur eigene Teams.",
    confirm_token_required: "Erst prüfen, dann bestätigen.",
    facility_upgrade_preview_stale: "Die Vorschau ist veraltet. Bitte neu prüfen.",
    facility_maintenance_preview_stale: "Die Vorschau ist veraltet. Bitte neu prüfen.",
  };
  if (mapped[reason]) return mapped[reason];
  if (reason.startsWith("phase_blocked:facility_apply:")) return PHASE_TEXT;
  return reason.replaceAll("_", " ");
}

// ---------------------------------------------------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------------------------------------------------

export type ZustandsTon = "gut" | "acht" | "warn" | "ng";

/** Dieselben Schwellen wie die alte Seite: unter 60 % Zustand oder 70 % Effizienz kritisch, unter 85 % Wartung bald. */
export function zustandsTon(row: Pick<FacilityRowView, "level" | "conditionPct" | "efficiencyPct">): ZustandsTon {
  if (row.level <= 0) return "ng";
  if (row.conditionPct < 60 || row.efficiencyPct < 70) return "warn";
  if (row.conditionPct < 85) return "acht";
  return "gut";
}

export const ZUSTANDS_LABEL: Record<ZustandsTon, string> = { gut: "in Schuss", acht: "Wartung bald", warn: "kritisch", ng: "nicht gebaut" };

// ---------------------------------------------------------------------------------------------------------------------
// Bauzeit (07.12.): die Zahlen kommen aus `lib/facilities/facility-bauzeit.ts` (Zeile `bau` / `nextBauzeit` der Gebaeude-Zeile)
// ---------------------------------------------------------------------------------------------------------------------

export { bauzeitText } from "@/lib/facilities/bauzeit-tabelle";

/** „1 → 2 im Bau“ fuer die Stufen-Spalte. */
export function bauStufenText(row: Pick<FacilityRowView, "level" | "bau">): string | null {
  return row.bau ? `${row.level} → ${row.bau.zielStufe} im Bau` : null;
}

/** „fertig nach Spieltag 7 (noch 3)“. */
export function bauRestText(bau: NonNullable<FacilityRowView["bau"]>): string {
  return `fertig nach ${bau.fertigAnText} (noch ${bau.noch})`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Einnahmen, Unterhalt
// ---------------------------------------------------------------------------------------------------------------------

type Beliebtheit = { value: number } | null | undefined;

/** Einnahme je Saison einer Stufe: nur das alte Gebaeude "Arena Upgrade" und die Marketing-Zentrale haengen an der Beliebtheit, alle anderen sind flach. */
export function einnahmeVon(facilityId: FacilityId, einnahme: number, beliebtheit: Beliebtheit, gebaeudeWerte?: FacilityRowView["gebaeudeWerte"]): number {
  return einnahmeBeliebtheitSkaliert(facilityId, gebaeudeWerte ? { gebaeudeWerte } : null) && beliebtheit ? einnahme * beliebtheit.value : einnahme;
}

export function einnahmeJetzt(row: FacilityRowView, beliebtheit: Beliebtheit): number {
  return einnahmeVon(row.id, row.currentIncome, beliebtheit, row.gebaeudeWerte);
}

export function einnahmeNachher(row: FacilityRowView, beliebtheit: Beliebtheit): number {
  return einnahmeVon(row.id, row.nextIncome, beliebtheit, row.gebaeudeWerte);
}

export type Portfolio = { einnahmen: number; unterhalt: number; netto: number; gebaut: number; summeStufen: number; maxStufen: number };

/**
 * Summen der angezeigten Gebaeude (Einnahmen mit Effizienz, wie die Buchung am Saisonende) plus Unterhalt der Arena-Schritte.
 * `arenaUnterhalt` ist 0, solange die Arena-Regel aus ist; dann steht das alte Gebaeude "Arena Upgrade" in der Liste.
 */
export function berechnePortfolio(rows: readonly FacilityRowView[], beliebtheit: Beliebtheit, arenaUnterhalt: number): Portfolio {
  let einnahmen = 0;
  let unterhalt = arenaUnterhalt;
  let gebaut = 0;
  let summeStufen = 0;
  for (const r of rows) {
    if (r.level > 0) gebaut += 1;
    summeStufen += r.level;
    if (r.currentUpkeep > 0) unterhalt += r.currentUpkeep;
    einnahmen += (einnahmeJetzt(r, beliebtheit) * r.efficiencyPct) / 100;
  }
  return { einnahmen, unterhalt, netto: einnahmen - unterhalt, gebaut, summeStufen, maxStufen: rows.length * MAX_STUFE };
}

/** Rueckbau: Erstattung = Viertel der Katalog-Baukosten der aktuellen Stufe (dieselbe Formel wie `previewFacilityUpgrade`). */
export function rueckbauErstattung(row: Pick<FacilityRowView, "id" | "level"> & Partial<Pick<FacilityRowView, "gebaeudeWerte">>): number {
  if (row.level <= 0) return 0;
  const definition = facilityLevelDefinitionFuer(row.gebaeudeWerte ? { gebaeudeWerte: row.gebaeudeWerte } : null, row.id, row.level);
  return definition ? Math.round(definition.upgradeCost * RUECKBAU_ERSTATTUNG_ANTEIL * 100) / 100 : 0;
}

/** Unterhalt, Einnahme und Wirkung einer Stufe 0..5 aus dem Katalog (Stufe 0 = nichts). */
export function stufenDaten(
  facilityId: FacilityId,
  stufe: number,
  fanartikelFaktor?: number | null,
  rehaAktiv = false,
  gebaeudeWerte?: FacilityRowView["gebaeudeWerte"],
): { wirkung: string; unterhalt: number; einnahme: number } {
  if (stufe <= 0) return { wirkung: "kein Effekt", unterhalt: 0, einnahme: 0 };
  const d = facilityLevelDefinitionFuer(gebaeudeWerte ? { gebaeudeWerte } : null, facilityId, stufe);
  // GELDGEBAEUDE (24.12.): Fanshop und Marketing-Zentrale rechnen mit den Faktoren des Klubs, dieselbe Funktion wie die Buchung.
  const geld = gebaeudeWerte?.geld ? geldGebaeudeEinnahme(gebaeudeWerte.geld, facilityId, stufe) : null;
  if (geld != null) return { wirkung: d ? effektText(d.effectDescription) : "–", unterhalt: d?.seasonUpkeep ?? 0, einnahme: geld };
  // GEBAEUDE_ARTEN (21.12.): im neuen Regelstand zahlt der Fanshop kleine Fanartikel-Betraege mal Fan-Faktor und bremst den Fan-Schwund.
  if (facilityId === "fan_shop" && typeof fanartikelFaktor === "number") {
    return { wirkung: effektText(fanartikelWirkungText(stufe)), unterhalt: d?.seasonUpkeep ?? 0, einnahme: fanartikelBetragFuerStufe(stufe, fanartikelFaktor) };
  }
  // REHA_VERLETZUNG: nur wo der Spielstand die Minderung auch rechnet (Zeile `row.rehaAktiv`), sonst wuerde die Karte etwas versprechen, das nicht gebucht wird.
  const reha = rehaAktiv && facilityId === "recovery_center" ? rehaWirkungText(stufe) : "";
  return { wirkung: d ? effektText(reha ? `${d.effectDescription} · ${reha}` : d.effectDescription) : "–", unterhalt: d?.seasonUpkeep ?? 0, einnahme: d?.seasonIncome ?? 0 };
}

// ---------------------------------------------------------------------------------------------------------------------
// Vorstands-Freigabe
// ---------------------------------------------------------------------------------------------------------------------

export type FreigabeAnsicht = {
  stand: VorstandBudgetStand;
  gedeckelt: boolean;
  kasse: number;
  /** Was der Investitionstopf noch frei hat (Infinity, solange nichts gedeckelt ist). */
  frei: number;
  ausgegeben: number;
  gesperrt: number;
  /**
   * BAUFREIGABE (13.12.): Geld des Kassensturzes nur fuer Gebaeude und Arena. `bauNutzbar` darf zusaetzlich zum Topf ausgegeben werden,
   * `freiGesamt` = Topf frei + nutzbare Baufreigabe (Infinity, solange nichts gedeckelt ist). `vorschau` = der naechste Kassensturz (null ohne Regel).
   */
  bauGesamt: number;
  bauOffen: number;
  bauNutzbar: number;
  freiGesamt: number;
  vorschau: KassensturzVorschau | null;
  /** Wirksame Quote in Prozent (100 in Saison 1). */
  quotePct: number;
  sparauflage: boolean;
  alleAufEineKarte: boolean;
  grund: string;
};

export function freigabeAnsicht(gameState: GameState, teamId: string): FreigabeAnsicht {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  return {
    stand,
    gedeckelt: stand.gedeckelt,
    kasse,
    frei: stand.gedeckelt ? stand.investition.freiGebaeude ?? stand.investition.frei : Number.POSITIVE_INFINITY,
    bauGesamt: stand.bau.gesamt,
    bauOffen: stand.bau.offen,
    bauNutzbar: stand.bau.nutzbar,
    freiGesamt: stand.gedeckelt ? (stand.investition.freiGebaeude ?? stand.investition.frei) + stand.bau.nutzbar : Number.POSITIVE_INFINITY,
    vorschau: stand.gedeckelt && !(stand.stufe === "sparauflage" && !stand.alleAufEineKarte.aktiv) ? vorschauNaechsterKassensturz(gameState, teamId) : null,
    ausgegeben: stand.investition.ausgegeben,
    gesperrt: stand.investition.gesperrt,
    quotePct: Math.round((stand.gedeckelt ? stand.wirksamerAnteil : 1) * 100),
    sparauflage: stand.stufe === "sparauflage" && !stand.alleAufEineKarte.aktiv,
    alleAufEineKarte: stand.alleAufEineKarte.aktiv,
    grund: stand.investition.grund,
  };
}

/**
 * Sperrgrund im Klartext fuer einen Ausbau, der `kosten` C kostet; `null`, wenn er geht. Vorstand zuerst (harte Sperre, dieselbe Funktion
 * wie im Schreibweg), danach die Kasse.
 */
export function sperrGrund(f: FreigabeAnsicht, kosten: number): string | null {
  if (!(kosten > 0)) return null;
  const pruefung = pruefeGebaeudeGegenStand(f.stand, f.stand.teamId, kosten);
  if (!pruefung.ok) {
    if (pruefung.reason === "vorstand_gebaeude_sparauflage") {
      return "Sparauflage: der Vorstand gibt keine Gebäude frei. Ausweg: „Alles auf eine Karte“ auf der Finanzseite (Budgets) beantragen.";
    }
    return `Der Vorstand gibt ${C(f.freiGesamt)} frei${f.bauNutzbar > 0 ? ` (davon ${C(f.bauNutzbar)} Baufreigabe)` : ""}, der Ausbau kostet ${C(kosten)}. Es fehlen ${C(kosten - f.freiGesamt)}.`;
  }
  if (kosten > f.kasse + 1e-9) return `Die Kasse reicht nicht: ${C(f.kasse)} da, ${C(kosten)} nötig.`;
  return null;
}

export type FreigabeBalken = {
  /** Anteile an der Kasse in Prozent: dieser Ausbau, frei danach, nicht freigegeben. */
  ausbauPct: number;
  freiPct: number;
  gesperrtPct: number;
  zu: boolean;
};

export function freigabeBalken(f: FreigabeAnsicht, kosten: number): FreigabeBalken {
  const kasse = Math.max(f.kasse, 0.0001);
  const frei = Number.isFinite(f.freiGesamt) ? Math.min(f.freiGesamt, f.kasse) : f.kasse;
  const gesperrt = Math.max(0, f.kasse - frei);
  const ausbau = Math.min(Math.max(0, kosten), Math.max(frei, 0));
  return {
    ausbauPct: (ausbau / kasse) * 100,
    freiPct: (Math.max(0, frei - ausbau) / kasse) * 100,
    gesperrtPct: (gesperrt / kasse) * 100,
    zu: kosten > 0 && sperrGrund(f, kosten) != null,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Investitions-Radar
// ---------------------------------------------------------------------------------------------------------------------

export type RadarEintrag = { row: FacilityRowView; kosten: number; wirkung: string; amortisation: number | null };

/**
 * Die besten naechsten Ausbauten, die der Vorstand freigibt: Einnahmen-Gebaeude nach Amortisation (Kosten / Netto-Zuwachs), alle
 * anderen nach den guenstigsten Kosten. Wie das alte "Investitions-Radar", jetzt nur noch mit freigegebenen Ausbauten.
 */
export function baueRadar(rows: readonly FacilityRowView[], f: FreigabeAnsicht, beliebtheit: Beliebtheit, max = 3): RadarEintrag[] {
  const eintraege: RadarEintrag[] = [];
  for (const row of rows) {
    if (row.upgradeCost == null || row.level >= MAX_STUFE) continue;
    if (sperrGrund(f, row.upgradeCost) != null) continue;
    const zuwachs = row.nextIncome > 0 || row.currentIncome > 0 ? einnahmeNachher(row, beliebtheit) - einnahmeJetzt(row, beliebtheit) : null;
    const netto = zuwachs != null ? zuwachs - (row.nextUpkeep - row.currentUpkeep) : null;
    eintraege.push({
      row,
      kosten: row.upgradeCost,
      wirkung: effektText(row.nextLevelEffect),
      amortisation: netto != null && netto > 0 && row.upgradeCost > 0 ? row.upgradeCost / netto : null,
    });
  }
  eintraege.sort((a, b) => {
    if (a.amortisation != null && b.amortisation != null) return a.amortisation - b.amortisation;
    if (a.amortisation != null) return -1;
    if (b.amortisation != null) return 1;
    return a.kosten - b.kosten;
  });
  return eintraege.slice(0, max);
}

// ---------------------------------------------------------------------------------------------------------------------
// Specialist Wing
// ---------------------------------------------------------------------------------------------------------------------

/** Welche Variante des Specialist Wing gilt: ab Stufe 1 die gebaute (Server lehnt einen Wechsel ab), sonst der Entwurf der Auswahl. */
export function wirksameVariante(row: Pick<FacilityRowView, "level" | "variant">, entwurf: SpecialistWingVariant): SpecialistWingVariant {
  return row.level > 0 && row.variant && row.variant in SPECIALIST_WING_VARIANTS ? (row.variant as SpecialistWingVariant) : entwurf;
}

const ACHSE_LABEL = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" } as const;

/**
 * Was die gewaehlte Variante des Specialist Wing real tut: sie setzt die Trainings-Fokusachse und hebt den Routenbonus passender Spieler.
 * Die Zahl kommt aus dem Katalog (`modifierPct`), gewichtet mit der Effizienz wie `getSpecialistWingFocusBonusPct`.
 */
export function beschreibeVariante(variante: SpecialistWingVariant, stufe: number, effizienzPct: number, gebaeudeWerte?: FacilityRowView["gebaeudeWerte"]): string {
  const eintrag = SPECIALIST_WING_VARIANTS[variante];
  if (gebaeudeWerte) {
    const pct = facilityLevelDefinitionFuer({ gebaeudeWerte }, "specialist_wing", Math.max(1, stufe))?.modifierPct ?? DEVELOPMENT_ROUTE_BONUS_BASE_PCT;
    const wirksam = DEVELOPMENT_ROUTE_BONUS_BASE_PCT + (Math.max(0, pct - DEVELOPMENT_ROUTE_BONUS_BASE_PCT) * effizienzPct) / 100;
    return `${eintrag.label}: Fokusachse ${ACHSE_LABEL[eintrag.focusAxis]} · +${zahl(wirksam, 0)} % Training für passende Trainingsziele`;
  }
  const katalog = getFacilityLevelDefinition("specialist_wing", Math.max(1, stufe))?.modifierPct ?? DEVELOPMENT_ROUTE_BONUS_BASE_PCT;
  const bonus = DEVELOPMENT_ROUTE_BONUS_BASE_PCT + (Math.max(0, katalog - DEVELOPMENT_ROUTE_BONUS_BASE_PCT) * Math.max(effizienzPct, 100)) / 100;
  return `${eintrag.label}: Fokusachse ${ACHSE_LABEL[eintrag.focusAxis]} · +${zahl(bonus, 1)} % für passende Wege`;
}
