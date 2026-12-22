import type { InjuryEventRecord } from "@/lib/data/olyDataTypes";
import { halbiertAmSpieltag } from "@/lib/verletzung/verletzungs-anzeige";
import { INJURY_PERFORMANCE_MULTIPLIER } from "@/lib/fatigue/fatigue-calibration";
import { BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER } from "@/lib/battle/battle-mutator-organisch";
import { scaleArenaPlayerByMultiplier } from "@/lib/morale/form-moral-modifikator";
import {
  kapitaenArenaAktiv,
  kapitaenArenaFaktor,
  kapitaenGleichFuer,
  kapitaenAnzeigeZuschlag,
  KAPITAEN_ANZEIGE_FAKTOR,
  kapitaenVerletzungHalbiert,
  kapitaenZuschlag,
  type KapitaenQuelle,
} from "@/lib/resolve/kapitaen-regel";

/**
 * ARENA-WERT EINES SPIELERS IN EINER DISZIPLIN (29.11., docs/design/verletzung-transparenz-28-11.md).
 *
 * Chris: „verletzungen müssen sich ingame in der sim auch auswirken weil der spieler ja in der eignung 50% verliert und sichtbar sein
 * mit hinweis etc.“ – und: welche Boni und Mali wirken wie stark auf einen Spieler in dieser Disziplin.
 *
 * Der Motor bekommt einen Spieler aus ZWEI Adaptern:
 *   - Kader (`buildArenaTeam`, arena-kader-adapter.ts): Eignung `d` und Attribute `a`, skaliert mit Form + Moral
 *     (`scaleArenaPlayerByMultiplier`, ein gemeinsamer Multiplikator) und danach, wer sich an diesem Spieltag verletzt, mit
 *     INJURY_PERFORMANCE_MULTIPLIER (50 %).
 *   - Aufstellung (`buildArenaAufstellung`, arena-aufstellung-adapter.ts): der Formkanal `form` = Formkarte (Kartenwert je Spieler aus
 *     `calculateFormModifierForSide`) + Captain-Zuschlag (`kapitaenArenaZuschlagFuer`, unten).
 *   - Dazu wirkt im Motor der Mutator: je Treffer des Spieltagswurfs +3,5 auf jedes Attribut (`mitMutator`/`eigMutator` in
 *     battle-mode.engine.js), also +3,5 Eignung je Treffer.
 *
 * Diese Datei ist die EINE Rechnung dafuer. Der Aufstellungs-Adapter holt seinen Captain-Zuschlag hier, die Aufschluesselung der
 * Anzeige (Einsatzliste, Vorstellungs-Tafel) rechnet alle Schritte hier. Der Arena-Wert ist der EINGANG in den Motor in
 * Eignungspunkten (Eignung im Kader + Formkanal + Mutator), nicht das Ergebnis: was der Spieler daraus macht, entscheidet die
 * Simulation. Den Slot-Aufschlag der Rolle rechnet der Motor selbst dazu; er steht in der Vorstellungs-Tafel als eigene Zahl.
 *
 * NUR LESEN: nichts hier schreibt in den Spielstand oder in den Motor.
 */

export type ArenaWertSchrittArt = "form" | "moral" | "formkarte" | "kapitaen" | "verletzung" | "mutator" | "ausruestung" | "saisonKapitaen" | "einsatz";

export type ArenaEinsatzStufe = "schonen" | "normal" | "push";

/** Einsatzstufe in Eignungspunkten, Spiegel von `INTENSITAET` im Motor (arena-engine/20-03, `breitPunkteVon`); Test vergleicht beide. */
export const ARENA_EINSATZ_PUNKTE: Record<ArenaEinsatzStufe, number> = { schonen: -2.5, normal: 0, push: 4 };

export type ArenaWertSchritt = {
  art: ArenaWertSchrittArt;
  label: string;
  /** Beitrag in Eignungspunkten (ungerundet). Summe aller `delta` + `basis` = `arenaWert`. */
  delta: number;
  /** Ein Satz, woher die Zahl kommt. */
  text: string;
};

export type ArenaWertAufschluesselung = {
  disciplineId: string;
  /** Rohe Disziplin-Eignung (`player.disciplineRatings[disziplin]`), dieselbe Zahl, mit der der Kader-Adapter `d` fuettert. */
  basis: number;
  /** In der Reihenfolge der Anzeige: Form, Moral, Formkarte, Captain, Verletzung, Mutator. Alle sechs, auch mit 0. */
  schritte: ArenaWertSchritt[];
  /** Eingang in den Motor: `eignungImKader` + `formkanal` + `mutator` + Einsatzstufe. */
  arenaWert: number;
  /** Eignung `d` im Kader-Adapter (nach Form, Moral und Verletzung, gerundet wie dort). */
  eignungImKader: number;
  /** Formkanal `form` im Aufstellungs-Adapter (Formkarte + Captain). */
  formkanal: number;
  mutator: number;
  /** Verletzt sich an diesem Spieltag: tritt mit 50 % an. */
  verletzt: boolean;
  /**
   * Rollenpassung im Slot (07.12.): der Aufschlag, den der Motor SELBST auf die Eignung legt (`slotAufschlag()`, Slotprofil gegen Grundprofil der
   * Disziplin x 2,2, geklemmt +-8,5; Football x 0,35). Er ist NICHT in `arenaWert` (Eingang in den Motor) enthalten, sondern kommt danach dazu:
   * `eignungImSlot = arenaWert + aufschlag`. `null`, wenn die Rolle oder der Attributbogen fehlt.
   */
  rolle: { label: string; aufschlag: number; eignungImSlot: number; text: string } | null;
};

export type ArenaFormMoralEingang = { multiplier: number; formPct: number; moralePct: number };

const istZahl = (wert: unknown): wert is number => typeof wert === "number" && Number.isFinite(wert);

/** Genau die Skalierung des Kader-Adapters (Deckel 0..100, zwei Nachkommastellen; Faktor 1 laesst den Wert unberuehrt). */
function skaliereWieKaderAdapter(wert: number, faktor: number): number {
  return scaleArenaPlayerByMultiplier({ d: { x: wert }, a: {} }, faktor).d.x!;
}

/**
 * Captain-Zuschlag, wie ihn der Aufstellungs-Adapter in den Formkanal legt. Nur mit Saison-Regel `kapitaenRegel` "an". Verletzt sich
 * der Captain an diesem Spieltag und traegt der Stempel `verletzung: "halb"`, zaehlt seine halbe Eignung (die Eignung, mit der er
 * antritt) – wie in der Legacy-Wertung, wo der Captain-Bonus auf den schon halbierten Beitrag kommt.
 */
export function kapitaenArenaZuschlagFuer(input: {
  gameState: KapitaenQuelle;
  isCaptain: boolean | null | undefined;
  eignung: number | null | undefined;
  disciplineId: string;
  heuteVerletzt?: boolean;
  /** Spieltag fuer den Stempel `formkartenStaerke` (ohne: zuletzt gueltiger Wechsel). */
  matchdayId?: string | null;
}): number {
  if (!input.isCaptain || !kapitaenArenaAktiv(input.gameState)) return 0;
  const halb = Boolean(input.heuteVerletzt) && kapitaenVerletzungHalbiert(input.gameState);
  const eignung = halb && istZahl(input.eignung) ? input.eignung * INJURY_PERFORMANCE_MULTIPLIER : input.eignung;
  return kapitaenZuschlag(eignung, input.disciplineId, kapitaenGleichFuer(input.gameState, input.matchdayId));
}

/**
 * Anteil „Kapitän“ ohne Ausgleich: mit dem Stempel `formkartenStaerke` "neu" immer 30 % der Eignung; die Buchung
 * (`kapitaenArenaZuschlagFuer`) gleicht je Disziplin im Motor aus, damit es dort als +30 % wirkt. Nur noch fuer den Erklaersatz;
 * die gezeigte Zahl ist ueberall der gebuchte Wert.
 */
export function kapitaenArenaAnzeigeFuer(input: Parameters<typeof kapitaenArenaZuschlagFuer>[0]): number {
  if (!input.isCaptain || !kapitaenArenaAktiv(input.gameState)) return 0;
  const halb = Boolean(input.heuteVerletzt) && kapitaenVerletzungHalbiert(input.gameState);
  const eignung = halb && istZahl(input.eignung) ? input.eignung * INJURY_PERFORMANCE_MULTIPLIER : input.eignung;
  return kapitaenAnzeigeZuschlag(eignung, input.disciplineId, kapitaenGleichFuer(input.gameState, input.matchdayId));
}

/**
 * Captain-Bonus FUER DIE ANZEIGE (Dropdown der Einsatzliste, Meldung nach der Wahl): derselbe GEBUCHTE Zuschlag (mit Ausgleich,
 * Chris 22.12.), den die Buchung und das C-Abzeichen auf der Karte lesen (`kapitaenArenaZuschlagFuer`), mit der Basis OHNE den eigenen Zuschlag (Eignung aus `disciplineRatings`, nie ein
 * Wert, der den Captain schon enthaelt). Unabhaengig davon, ob der Spieler schon gewaehlt ist. `null`, wenn die Regel nicht wirkt
 * (kein Stempel "an") oder die Eignung fehlt.
 */
export function kapitaenAnzeigeBonus(input: {
  gameState: (KapitaenQuelle & { players?: ReadonlyArray<{ id: string; disciplineRatings?: Record<string, number> | null }>; seasonState?: any }) | null | undefined;
  playerId: string | null | undefined;
  disciplineId: string | null | undefined;
  teamId: string | null | undefined;
  matchdayId: string | null | undefined;
}): number | null {
  const gs = input.gameState;
  if (!gs || !input.playerId || !input.disciplineId || !kapitaenArenaAktiv(gs)) return null;
  const spieler = gs.players?.find((p) => p.id === input.playerId);
  const basis = spieler?.disciplineRatings?.[input.disciplineId];
  if (typeof basis !== "number" || !Number.isFinite(basis)) return null;
  const heuteVerletzt = Boolean(
    input.matchdayId &&
      (gs.seasonState?.injuryEvents ?? []).some(
        (e: InjuryEventRecord) => e.matchdayId === input.matchdayId && e.teamId === input.teamId && e.playerId === input.playerId && halbiertAmSpieltag(e),
      ),
  );
  return kapitaenArenaZuschlagFuer({ gameState: gs, isCaptain: true, eignung: basis, disciplineId: input.disciplineId, heuteVerletzt, matchdayId: input.matchdayId });
}

/**
 * Trefferzahl eines Spielers gegen den Mutator-Wurf, Spiegel von `mutatorTreffer()` im Motor (und `countTraitHits` der Legacy-Wertung):
 * alle positiven und negativen Traits, getrimmt, klein geschrieben, ohne Doppel.
 */
export function arenaMutatorTreffer(
  player: { traitsPositive?: readonly string[] | null; traitsNegative?: readonly string[] | null } | null | undefined,
  mutatoren: readonly (string | null | undefined)[] | null | undefined,
): number {
  if (!player || !mutatoren || mutatoren.length === 0) return 0;
  const schluessel = (t: unknown) => String(t ?? "").trim().toLowerCase();
  const gezogen = new Set(mutatoren.map(schluessel).filter(Boolean));
  if (gezogen.size === 0) return 0;
  const eigene = new Set([...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map(schluessel).filter(Boolean));
  let treffer = 0;
  for (const t of eigene) if (gezogen.has(t)) treffer += 1;
  return treffer;
}

const punkte = (wert: number) => wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const imFach = (name: string) => (name === "Staffel" ? `in der ${name}` : `im ${name}`);
const prozent = (wert: number) => `${wert > 0 ? "+" : ""}${(Math.round(wert * 10) / 10).toLocaleString("de-DE")} %`;

export function rechneArenaWert(input: {
  disciplineId: string;
  basis: number;
  /** Signal aus `buildFormMoralMultipliers` (nur mit aktivem Form + Moral), sonst `null`. */
  formMoral?: ArenaFormMoralEingang | null;
  heuteVerletzt?: boolean;
  /** Kartenwert dieses Spielers im Formkanal (ohne Captain). */
  formkarte?: number | null;
  /** Captain-Zuschlag aus `kapitaenArenaZuschlagFuer` (was der Motor bucht). */
  kapitaen?: number | null;
  /**
   * Anteil „Kapitän“ ohne Ausgleich aus `kapitaenArenaAnzeigeFuer` (30 % der Eignung). Die Zeile traegt immer den GEBUCHTEN Wert
   * (Chris 22.12.: ueberall dieselbe Zahl); weicht er ab, nennt ihr Text die Teilung „x Kapitän + y Ausgleich“.
   */
  kapitaenAnzeige?: number | null;
  /** Anzeigename der Disziplin fuer diesen Text. */
  disziplinName?: string | null;
  /** Einsatzstufe der Seite (wie sie im `place`-Eintrag an den Motor geht). */
  einsatz?: ArenaEinsatzStufe | null;
  mutatorTreffer?: number | null;
  /** Fuer den Text der Captain-Zeile: Faktor der Disziplin. */
  kapitaenHalbiert?: boolean;
  /** Stempel `formkartenStaerke` "neu": Captain je Disziplin gleich stark (etwa +30 %), Faktor aus `kapitaen-arena-faktoren-gleich.json`. */
  kapitaenGleich?: boolean;
  /** Ausruestungs-Aufschlag (Phase 2, `ausruestungWirkung`), im Formkanal. Nur als eigener Schritt, wenn er nicht 0 ist. */
  ausruestung?: number | null;
  /** Saison-Kapitaen (07.12., `kapitaensFormFuer`): Spielplan + Nervenstaerke im Formkanal. Nur als eigener Schritt, wenn er nicht 0 ist. */
  saisonKapitaen?: number | null;
  /** Rollenpassung aus `berechneSlotAufschlag` (Name der Rolle, Aufschlag in Punkten, Football-Skala schon enthalten). */
  rolle?: { label: string; aufschlag: number | null; skala?: number | null } | null;
}): ArenaWertAufschluesselung {
  const basis = input.basis;
  const fm = input.formMoral && istZahl(input.formMoral.multiplier) ? input.formMoral : null;
  const nachFormMoral = fm ? skaliereWieKaderAdapter(basis, fm.multiplier) : basis;
  const verletzt = Boolean(input.heuteVerletzt);
  const eignungImKader = verletzt ? skaliereWieKaderAdapter(nachFormMoral, INJURY_PERFORMANCE_MULTIPLIER) : nachFormMoral;

  // Form und Moral gehen als EIN Multiplikator in den Kader; die Anzeige teilt seinen Beitrag nach den Anteilen formPct : moralePct.
  const formMoralDelta = nachFormMoral - basis;
  const pctSumme = fm ? fm.formPct + fm.moralePct : 0;
  const formDelta = fm && pctSumme !== 0 ? formMoralDelta * (fm.formPct / pctSumme) : 0;
  const moralDelta = formMoralDelta - formDelta;
  const formkarte = istZahl(input.formkarte) ? input.formkarte : 0;
  const kapitaen = istZahl(input.kapitaen) ? input.kapitaen : 0;
  const kapitaenSichtbar = istZahl(input.kapitaenAnzeige) ? input.kapitaenAnzeige : kapitaen;
  const kapitaenAusgleich = kapitaen - kapitaenSichtbar;
  const treffer = istZahl(input.mutatorTreffer) && input.mutatorTreffer > 0 ? input.mutatorTreffer : 0;
  const mutator = treffer * BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER;
  const ausruestung = istZahl(input.ausruestung) ? input.ausruestung : 0;
  const saisonKapitaen = istZahl(input.saisonKapitaen) ? input.saisonKapitaen : 0;
  const formkanal = formkarte + kapitaen + ausruestung + saisonKapitaen;
  const einsatz = input.einsatz ? ARENA_EINSATZ_PUNKTE[input.einsatz] : 0;
  const faktor = input.kapitaenGleich ? KAPITAEN_ANZEIGE_FAKTOR : kapitaenArenaFaktor(input.disciplineId, input.kapitaenGleich);

  const schritte: ArenaWertSchritt[] = [
    { art: "form", label: "Form", delta: formDelta, text: fm ? `Form ${prozent(fm.formPct)} auf Eignung und Attribute` : "Form wirkt nicht (Form + Moral aus)" },
    { art: "moral", label: "Moral", delta: moralDelta, text: fm ? `Moral ${prozent(fm.moralePct)} auf Eignung und Attribute` : "Moral wirkt nicht (Form + Moral aus)" },
    { art: "formkarte", label: "Formkarte", delta: formkarte, text: formkarte !== 0 ? "Kartenwert dieses Spielers (Farbregel), im Formkanal" : "keine gebuchte Karte" },
    {
      art: "kapitaen",
      label: "Kapitän",
      delta: kapitaen,
      text:
        Math.abs(kapitaenAusgleich) >= 0.05
          ? `${punkte(kapitaenSichtbar)} Kapitän ${kapitaenAusgleich >= 0 ? "+" : "−"} ${punkte(Math.abs(kapitaenAusgleich))} Ausgleich${input.disziplinName ? ` ${imFach(input.disziplinName)}` : ""}`
          : kapitaen !== 0
          ? `Kapitäns-Zuschlag ${faktor.toLocaleString("de-DE")} × ${input.kapitaenHalbiert ? "halbe " : ""}Eignung (Beitrag etwa ${input.kapitaenGleich ? "+30 %" : "×1,5"})`
          : "kein Kapitäns-Zuschlag",
    },
    {
      art: "verletzung",
      label: "Verletzung",
      delta: eignungImKader - nachFormMoral,
      text: verletzt ? "verletzt sich an diesem Spieltag: ×50 % auf Eignung und Attribute" : "nicht verletzt",
    },
    { art: "mutator", label: "Mutator", delta: mutator, text: treffer > 0 ? `${treffer} Treffer × ${BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER.toLocaleString("de-DE")} auf jedes Attribut` : "kein Mutator-Treffer" },
  ];
  if (ausruestung !== 0) {
    schritte.push({ art: "ausruestung", label: "Ausrüstung", delta: ausruestung, text: `Eignungs-Aufschlag aus getragenen Teilen${verletzt ? " (verletzt: halb)" : ""}, flach im Formkanal` });
  }
  if (saisonKapitaen !== 0) {
    schritte.push({ art: "saisonKapitaen", label: "Binde", delta: saisonKapitaen, text: "Saison-Kapitän: Spielplan und Nervenstärke als Form (zusammen höchstens +3,0)" });
  }
  if (einsatz !== 0) {
    schritte.push({ art: "einsatz", label: "Einsatz", delta: einsatz, text: `${input.einsatz === "push" ? "Vollgas" : "Schonen"} in dieser Disziplin, für jeden Aufgestellten gleich` });
  }
  const arenaWert = eignungImKader + formkanal + mutator + einsatz;
  const rolleAufschlag = input.rolle && istZahl(input.rolle.aufschlag) ? input.rolle.aufschlag : null;
  const rolle =
    input.rolle && rolleAufschlag != null
      ? {
          label: input.rolle.label,
          aufschlag: rolleAufschlag,
          eignungImSlot: arenaWert + rolleAufschlag,
          text: `Attribut-Profil im Slot gegen das Grundprofil der Disziplin × 2,2, höchstens ±8,5${input.rolle.skala && input.rolle.skala !== 1 ? ` (hier × ${input.rolle.skala.toLocaleString("de-DE")})` : ""}. Die Simulation legt diesen Aufschlag selbst auf die Eignung.`,
        }
      : null;
  return {
    disciplineId: input.disciplineId,
    basis,
    schritte,
    arenaWert,
    eignungImKader,
    formkanal,
    mutator,
    verletzt,
    rolle,
  };
}

/** Kurzer Text fuer einen Tooltip: „Basis 72 · Form +1,4 · … = 63,0“. */
export function arenaWertKurztext(a: ArenaWertAufschluesselung): string {
  const z = (wert: number) => wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const teile = a.schritte.filter((s) => Math.abs(s.delta) >= 0.05).map((s) => `${s.label} ${s.delta > 0 ? "+" : "−"}${z(Math.abs(s.delta))}`);
  const rolle = a.rolle ? [`Rolle ${a.rolle.label} ${a.rolle.aufschlag >= 0 ? "+" : "−"}${z(Math.abs(a.rolle.aufschlag))}`] : [];
  return [`Stärke ${z(a.basis)}`, ...teile, ...rolle].join(" · ") + ` = echte Stärke ${z(a.rolle?.eignungImSlot ?? a.arenaWert)}`;
}
