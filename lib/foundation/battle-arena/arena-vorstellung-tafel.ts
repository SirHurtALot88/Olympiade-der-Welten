import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { leidenAnsichtFuer } from "@/lib/leiden/leiden-ansicht";
import type { LeidenId } from "@/lib/leiden/leiden-icons";
import type { GameState, LineupDraft, Player, PlayerAttributeSheetStats } from "@/lib/data/olyDataTypes";
import { baueVorraumTeams, type VorraumTeam } from "@/lib/foundation/battle-arena/arena-vorraum";
import { getManualControlTeamIds, getTeamControlSettings, resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import { ermittleVerletzungsgesperrteAmSpieltag, type ArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { baueArenaWertJeSpieler, heuteVerletztSichtbar } from "@/lib/foundation/battle-arena/arena-wert-aufschluesselung";
import type { ArenaWertAufschluesselung } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { kapitaenBonusText } from "@/lib/resolve/kapitaen-regel";
import { eignungImSlot, rundeEignung, VORSTELLUNG_FOOTBALL_SLOT_SKALA } from "@/lib/lineups/slot-eignung";
import { duellPaarungGilt, duelleNachLeistung, duellReihenfolge } from "@/lib/lineups/duell-paarung";
import { duellStand, type DuellStand } from "@/lib/lineups/einsatzliste-gegner-vergleich";
import { formationFuerSeite, type FeldArt, type Verbindlichkeit } from "@/lib/lineups/formation";
import { baueFormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import { berechneKartenWirkung, wertungsPfad } from "@/lib/lineups/formkarten-wirkung";
import {
  getModifierSelectionForSide,
  getTeamFormCardOptions,
  mutatorTraitLage,
  resolveEffectiveLineupModifiers,
} from "@/lib/lineups/legacy-lineup-modifiers";
import {
  berechneSlotAufschlag,
  resolveSlotRoleShortId,
  resolveSlotRolesForDiscipline,
  hasSlotCountSpecificRoles,
  type MatchdaySlotRoleDefinition,
} from "@/lib/lineups/matchday-slot-roles";
import { rollenName } from "@/lib/lineups/rollen-anzeige";
import { getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import KULISSEN_NAMEN from "@/data/generated/arena-kulissen-namen.json";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { kapitaensFormSeite, kapitaensMomentFuer, type KapitaensMoment } from "@/lib/morale/kapitaens-form";
import { kapitaensMomentText, type KapitaensMomentText } from "@/lib/morale/kapitaens-moment-text";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { scoutFremdSichtFuer } from "@/lib/scouting/scout-fremd";
import { istPlayoffSpieltagId } from "@/lib/season/playoff-spielstand";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

/**
 * TAFEL DER ARENA-VORSTELLUNG (Rework 22.11., Mockup `public/mockups/arena-vorstellung-rework-22-11.html`,
 * Doku `docs/design/arena-vorstellung-rework-22-11.md`) -- reine Logik, kein React.
 *
 * EINE ZEILE = EIN SLOT. Die Zeilen sind die Slots der Disziplin in der Reihenfolge der Einsatzliste
 * (`resolveSlotRolesForDiscipline`, Kopfzahl k des Spieltags); wer denselben Slot besetzt, steht in allen
 * Teams in derselben Zeile (Index = `slotIndex` des Aufstellungsentwurfs). Ein unbesetzter Slot ergibt
 * `null` -- nichts rutscht nach.
 *
 * GEZEIGT = GEBUCHT. Die Zellen kommen aus demselben Aufstellungsentwurf (`seasonState.lineupDrafts`) wie
 * `buildArenaAufstellung` (Arena-Adapter): gleiche Aufloesung `activePlayerId` -> Kader-Zeile -> Spieler,
 * gleiche Verletzungssperre (`ermittleVerletzungsgesperrteAmSpieltag`), gleiche Rollenkennung
 * (`resolveSlotRoleShortId`, Battlefield mit Kadergroesse). Es wird nichts neu abgeleitet.
 *
 * EIGNUNG IM SLOT = ROH + SLOT-BONUS, FUER ALLE TEAMS GLEICH (Chris, 22.11.): rohe Disziplin-Eignung
 * (`player.disciplineRatings[disziplin]`, dieselbe Zahl, mit der der Arena-Adapter `d` fuettert) plus
 * Slot-Bonus aus `berechneSlotAufschlag` (`lib/lineups/matchday-slot-roles.ts`, dieselbe Formel wie
 * `slotAufschlag()` im Motor: Slotprofil gegen Grundprofil, x 2,2, geklemmt +-8,5; Football x 0,35).
 * Gegner zeigen die Zahl EXAKT (kein Scouting-Nebel in der Vorstellung), aber OHNE Tagesmodifikatoren:
 * keine Form, keine Moral, keine Formkarte, keine Intensitaet, keine Muedigkeit. Das eigene Team zeigt
 * dieselbe Zahl und daneben Form, Moral und Kartenwirkung als eigene Marken.
 * Die gegnerische Formkarte bleibt bis zum Anpfiff verdeckt (nie in dieser Struktur).
 *
 * NUR ANZEIGE. Nichts davon fliesst in Resolve, KI oder Motor.
 */


/** Feldarten, fuer die die Vorstellung einen kleinen Feldplan je Slot zeichnet (Feldspiele). */
export const VORSTELLUNG_FELDPLAN_ARTEN: readonly FeldArt[] = ["halbfeld", "eis", "football"];

export { eignungImSlot, VORSTELLUNG_FOOTBALL_SLOT_SKALA };

export type VorstellungFeldplan = {
  feld: FeldArt;
  /** Platz des Slots im Feld, Anteile 0..1 der Feldbreite/-hoehe (Formations-Registry, Quelle: Arena-Motor). */
  x: number;
  y: number;
  /** Gegner-Platz derselben Position, `null`, wenn der Gegner dort nicht auf dem Feld steht. */
  gegner: { x: number; y: number } | null;
  /** "motor" = der Motor haelt den Platz; sonst nur Darstellung (Marke wird hohl gezeichnet). */
  verbindlichkeit: Verbindlichkeit;
  /** Etikett des Platzes ("Netfront", "Top of Key"). */
  label: string | null;
  beleg: string;
};

export type VorstellungSlot = {
  /** 1-basiert, so wie die Zeile heisst. */
  nr: number;
  slotIndex: number;
  roleId: string | null;
  label: string;
  text: string;
  /** Die zwei Schluesselattribute (Klartext, z. B. "Power"). */
  schluesselAttribute: string[];
  feldplan: VorstellungFeldplan | null;
};

export type VorstellungFormMarke = { stufe: number; wort: string };

export type VorstellungZelle = {
  playerId: string;
  name: string;
  className: string | null;
  race: string | null;
  /** Slug der PixelLab-Figur, `null` = Portraet-Marke. */
  figurSlug: string | null;
  portraitUrl: string | null;
  /** Rohe Disziplin-Eignung (ungerundet) und Slot-Bonus; `null` ohne Wert. */
  roh: number | null;
  slotBonus: number | null;
  /** Gerundete Anzeige: roh + Slot-Bonus. */
  eignung: number | null;
  /** Gegner im Spannen-Spiel: statt `eignung`/`roh`/`slotBonus` nur die Scouting-Spanne der Disziplin (wie im Profil). */
  eignungSpanne?: { von: number; bis: number } | null;
  /** Nur in den Einzelduellen "Bester gegen Besten": die eigene Rolle des Spielers, weil die Zeile nicht mehr der Slot ist. */
  rolle?: string | null;
  /** Nur eigenes Team: */
  captain: boolean;
  /** Der Kapitäns-Bonus als Text („+30 %“, `kapitaenBonusText`); `null` ohne Captain oder ohne feste Regel. Nie der Rechenwert je Disziplin. */
  captainBonus: string | null;
  form: VorstellungFormMarke | null;
  moral: number | null;
  /** Gebuchter Kartenwert dieses Spielers (flach, ohne Tagesform), `null` = keine Karte / nicht gebucht. Fremde Teams: erst wenn ihre Einsatzliste steht. */
  karte: { wert: number; farbbonus: boolean } | null;
  /**
   * VERLETZUNG (29.11., docs/design/verletzung-transparenz-28-11.md): verletzt sich an diesem Spieltag und tritt mit 50 % seiner
   * Eignung an (derselbe Stand wie der Kader-Adapter). Fuer alle Teams, sobald die Einsatzliste des Teams gesperrt ist oder der Wurf
   * gebucht ist; vorher `false` (der Wurf haengt an der Aufstellung und wird nicht vorab verraten).
   */
  verletzt: boolean;
  /** Nur eigenes Team: Basis -> Form -> Moral -> Formkarte -> Captain -> Verletzung -> Mutator -> Arena-Wert (`rechneArenaWert`). */
  aufschluesselung: ArenaWertAufschluesselung | null;
  /** Nur fremde Teams: Basis und Rolle ohne Tagesmodifikatoren (siehe `VorstellungGegnerAufschluesselung`). */
  gegnerAufschluesselung: VorstellungGegnerAufschluesselung | null;
  /** Nur eigenes Team: Namen der Mutatoren des Spieltags, die dieser Spieler als Trait traegt. */
  mutatorTreffer: string[];
  /** Leiden des eigenen Spielers (nur gesetzt, wenn es welche gibt). */
  leiden?: Array<{ id: LeidenId; name: string; hover: string }>;
};

/**
 * AUFSCHLUESSELUNG DES GEGNERS (13.12., Backlog O11): nur das, was die Vorstellung auch zeigt -- rohe Eignung und Slot-Rolle, dieselben
 * Zahlen wie `roh`/`slotBonus`/`eignung` der Zelle. Form, Moral, Intensitaet und Mutator der Gegenseite bleiben bis zum Anpfiff
 * verdeckt (Chris 22.11.), deshalb steht hier keine Zeile dafuer. Die gelegte Karte zeigt die Zelle (`karte`), sobald die Einsatzliste des Gegners steht (Chris 19.12.).
 */
export type VorstellungGegnerAufschluesselung = {
  basis: number;
  slotBonus: number | null;
  /** Name der Rolle im Slot (Zeile der Tafel), `null` ohne Rollenprofil. */
  rolle: string | null;
  eignung: number;
};

/** Ein Mutator des Spieltags als Chip: Name, Lage der Liste (nur Farbe) und ob ein eigener Spieler getroffen ist. */
export type VorstellungMutatorChip = { name: string; lage: "pos" | "neg" | null; treffer: number };

export type VorstellungNichtAufgestellt = { playerId: string; name: string; grund: "verletzt" | "bank"; portraitUrl: string | null; verletzung?: string | null };

export type VorstellungEigenInfo = {
  /** Gelegte Karten der Seite, z. B. "Rot +2". */
  karten: Array<{ id: string; farbe: string; wert: number; name: string }>;
  /** `false` = in dieser Disziplin zaehlt die gespielte Karte nicht (Ersatzkarte); dann keine Kartenpunkte zeigen. */
  kartenGebucht: boolean;
  kartenHinweis: string | null;
  einsatz: "schonen" | "normal" | "push";
  nichtAufgestellt: VorstellungNichtAufgestellt[];
};

/** Gelegte Karten eines GEGNERS, sichtbar erst wenn seine Einsatzliste steht (Chris 19.12.); sonst `null` = verdeckt bis zum Anpfiff. */
export type VorstellungGegnerKarten = {
  karten: Array<{ id: string; farbe: string; wert: number; name: string }>;
  /** `false` = in dieser Disziplin zaehlt die gespielte Karte nicht. */
  kartenGebucht: boolean;
};

export type VorstellungManager = { art: "mensch" | "ki"; name: string | null };

export type VorstellungTeam = VorraumTeam & {
  manager: VorstellungManager;
  /** Eine Zelle je Zeile; `null` = Slot unbesetzt. */
  zellen: Array<VorstellungZelle | null>;
  /** `true`, wenn fuer dieses Team kein Aufstellungsentwurf dieser Disziplin vorliegt (Motor nimmt dann Reihum). */
  ohneAufstellung: boolean;
  /** Nur das eigene Team. */
  eigenInfo: VorstellungEigenInfo | null;
  /** Nur fremde Teams: ihre Karten, sobald ihre Einsatzliste gesperrt oder gewertet ist; sonst `null` (verdeckt). */
  gegnerKarten: VorstellungGegnerKarten | null;
};

export type VorstellungVergleich =
  | { art: "duell"; stand: DuellStand; abstand: number | null }
  | { art: "pod"; vorn: number; von: number };

export type VorstellungTafel = {
  art: "duell" | "pod";
  disciplineId: string;
  /** Kopfzahl des Spieltags = Zeilenzahl. */
  k: number;
  /** Siegpunkte dieser Disziplin heute (`siegPunkteFuer`: 3 bei 5 oder 6 Slots und aktiver Regel, sonst 2). */
  siegPunkte: number;
  /** Playoff-Spiel: keine Tabellenpunkte, zwei Siege gewinnen das Duell. */
  playoff?: boolean;
  /** "Slot", "Gefecht", "Läufer" ... */
  zeilenName: string;
  /** Hinweis fuer den Fuss, wenn die Zeile mehr als "Slot" bedeutet (Slot i gegen Slot i). */
  zeilenHinweis: string | null;
  /** `true`: die Zeilen sind nach Staerke gepaart ("Bester gegen Besten"), nicht nach Slot. */
  nachStaerke: boolean;
  slots: VorstellungSlot[];
  /** Eigenes Team zuerst (Reihenfolge von `baueVorraumTeams`). */
  teams: VorstellungTeam[];
  /** `true`, wenn jeder gefundene Aufstellungsentwurf gesperrt oder gewertet ist (Marke "Einsatzlisten gesperrt"). */
  listenGesperrt: boolean;
  /** Ein Eintrag je Zeile, vom ERSTEN Team (= eigenes, sonst erstes) aus gesehen. */
  vergleich: Array<VorstellungVergleich | null>;
  /**
   * KAPITAENS-MOMENT (07.12., lib/morale/kapitaens-form.ts): Bauchbinde des eigenen Teams, wenn die Binde in dieser Disziplin eine Form-Wirkung
   * bucht (Rivalen-Duell oder Kapitaens-Karte). Nur das eigene Team (die Kartenfarbe des Gegners bleibt verdeckt). Sonst null.
   */
  kapitaensMoment?: VorstellungKapitaensMoment | null;
  /** Mutator-Wurf dieser Disziplin am Spieltag (Mutator = Form, keine Punkte); leer, wenn der Host keinen liefert. */
  mutatoren: VorstellungMutatorChip[];
};

export type VorstellungKapitaensMoment = {
  moment: KapitaensMoment;
  text: KapitaensMomentText;
  traegerId: string;
  /** Porträt des Trägers, auch wenn er in dieser Disziplin nicht aufgestellt ist. */
  traegerPortraitUrl: string | null;
  /** Kapitaens-Form je Aufgestelltem dieser Seite (gebucht, nach Deckel). */
  jeSpieler: Array<{ playerId: string; name: string; plan: number; nerven: number; summe: number }>;
};

/** Name der anderen Disziplin des Spieltags, in der der Spieler laut Einsatzliste des Teams steht, sonst `null`. */
function andereDisziplinVon(gameState: GameState, teamId: string, matchdayId: string, side: "d1" | "d2", playerId: string): string | null {
  const kaderzeile = new Map(gameState.rosters.map((r) => [r.id, r.playerId] as const));
  const eintrag = (gameState.seasonState?.lineupDrafts ?? [])
    .filter((d) => d.teamId === teamId && d.matchdayId === matchdayId)
    .flatMap((d) => d.entries)
    .find((e) => e.disciplineSide !== side && (e.activePlayerId ? kaderzeile.get(e.activePlayerId) ?? e.playerId : e.playerId) === playerId);
  if (!eintrag) return null;
  return gameState.disciplines.find((d) => d.id === eintrag.disciplineId)?.name ?? eintrag.disciplineId;
}

function kapitaensMomentDerTafel(
  gameState: GameState,
  ownTeamId: string | null | undefined,
  matchdayId: string | null | undefined,
  disciplineId: string,
  teams: ReadonlyArray<{ teamId: string; name?: string }>,
): VorstellungKapitaensMoment | null {
  if (!ownTeamId || !matchdayId) return null;
  let side: "d1" | "d2" | null = null;
  try {
    const plan = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
    side = plan?.discipline1?.disciplineId === disciplineId ? "d1" : plan?.discipline2?.disciplineId === disciplineId ? "d2" : null;
  } catch {
    side = null;
  }
  if (!side) return null;
  const moment = kapitaensMomentFuer(gameState, ownTeamId, matchdayId, disciplineId, side);
  if (!moment) return null;
  const seite = kapitaensFormSeite(gameState, ownTeamId, matchdayId, disciplineId, side);
  const traeger = gameState.players.find((p) => p.id === moment.traegerId);
  if (!seite || !traeger) return null;
  const gegnerName = moment.gegnerTeamIds.length === 1 ? teams.find((t) => t.teamId === moment.gegnerTeamIds[0])?.name ?? gameState.teams.find((t) => t.teamId === moment.gegnerTeamIds[0])?.name ?? null : null;
  const nameVon = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  return {
    moment,
    text: kapitaensMomentText(moment, traeger, gegnerName, moment.kapitaenAufgestellt ? null : andereDisziplinVon(gameState, ownTeamId, matchdayId, side, traeger.id)),
    traegerId: traeger.id,
    traegerPortraitUrl: portraitVon(traeger),
    jeSpieler: [...seite.jeSpieler.entries()].map(([playerId, e]) => ({ playerId, name: nameVon.get(playerId) ?? playerId, plan: e.plan, nerven: e.nerven, summe: e.summe })),
  };
}

const ATTRIBUT_NAMEN: Record<string, string> = {
  power: "Power",
  health: "Health",
  stamina: "Stamina",
  intelligence: "Intelligence",
  awareness: "Awareness",
  determination: "Determination",
  speed: "Speed",
  dexterity: "Dexterity",
  charisma: "Charisma",
  will: "Will",
  spirit: "Spirit",
  torment: "Torment",
};

const FARB_NAMEN: Record<string, string> = { red: "Rot", green: "Grün", blue: "Blau", yellow: "Gelb" };

/** Wie die Zeile heisst: bei Buehnen mit Slot-Paarung "Gefecht", bei Bahnen "Läufer", sonst "Slot". */
export function vorstellungZeilenName(disciplineId: string): { name: string; hinweis: string | null } {
  switch (disciplineId) {
    case "fechten":
    case "tennis":
    case "speed-schach":
      return { name: "Gefecht", hinweis: "Gleiche Zeile = gleiches Gefecht: Slot 1 tritt gegen Slot 1 an." };
    case "gewichtheben":
      return { name: "Duell", hinweis: "Gleiche Zeile = gleiches Duell: Slot 1 tritt gegen Slot 1 an." };
    case "staffel":
      return { name: "Läufer", hinweis: "Die Zeile ist zugleich die Laufreihenfolge der Staffel." };
    case "spurt":
    case "time-trial":
    case "takeshis-castle":
      return { name: "Läufer", hinweis: null };
    case "climbing":
      return { name: "Kletterer", hinweis: null };
    default:
      return { name: "Slot", hinweis: null };
  }
}

function kopfzahlFuer(gameState: GameState, matchdayId: string | null | undefined, disciplineId: string, entwuerfe: LineupDraft[]): number {
  if (matchdayId) {
    try {
      const eintrag = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
      for (const slot of [eintrag?.discipline1, eintrag?.discipline2]) {
        const anzahl = slot?.playerCount;
        if (slot?.disciplineId === disciplineId && anzahl != null && Number.isInteger(anzahl) && anzahl >= 1) return anzahl;
      }
    } catch {
      // unvollstaendiger Spielstand: Rueckfall auf die Entwuerfe
    }
  }
  let hoechster = 0;
  for (const entwurf of entwuerfe) {
    for (const eintrag of entwurf.entries) {
      if (eintrag.disciplineId === disciplineId) hoechster = Math.max(hoechster, eintrag.slotIndex + 1);
    }
  }
  return hoechster;
}

function portraitVon(player: Player | undefined): string | null {
  if (!player) return null;
  const url = (player as { portraitUrl?: string | null }).portraitUrl;
  if (typeof url === "string" && url.startsWith("/")) return url;
  const slug = player.id.toLowerCase().match(/^player-\d+-(.+)$/)?.[1];
  return slug ? `/portraits/${slug}.jpg` : null;
}

function managerVon(gameState: GameState, teamId: string): VorstellungManager {
  if (!getManualControlTeamIds(gameState).has(teamId)) return { art: "ki", name: null };
  const einstellung = getTeamControlSettings(gameState, teamId);
  const name = einstellung?.displayLabel ?? resolveOwnerDisplayLabel(einstellung?.ownerId) ?? null;
  return { art: "mensch", name };
}

export function baueVorstellungsTafel(input: {
  gameState: GameState;
  /** Teams der Begegnung bzw. Vierergruppe (Reihenfolge der Buchung); das eigene wird nach vorn gezogen. */
  teamIds: readonly string[];
  /** Aktives Team des Managers (`activeManagerTeamId`), nie hart ein Name. */
  ownTeamId: string | null | undefined;
  disciplineId: string;
  matchdayId: string | null | undefined;
  art: "duell" | "pod";
  /** Nachgeladene Attributboegen fremder Teams (Host: `sheetsByPlayerId`); der Spielstand traegt sie nur fuer das eigene Team. */
  attributeSheets?: ReadonlyMap<string, PlayerAttributeSheetStats | null | undefined> | null;
  /** Bögen der Gegner noch nicht geladen: ihr Slot-Wert bleibt `null` statt ohne Bogen falsch gerechnet. */
  gegnerOffen?: boolean;
  /** Verletzungsstand des Spieltags (`ermittleArenaVerletzungsstand`, derselbe wie im Kader-Adapter). Ohne: niemand gilt als heute verletzt. */
  verletzungsstand?: ArenaVerletzungsstand | null;
  /** Mutator-Wurf dieser Disziplin am Spieltag (Host: `mutatorenByDisciplineId`). */
  mutatoren?: readonly string[] | null;
}): VorstellungTafel {
  const { gameState, ownTeamId, disciplineId, matchdayId, art } = input;
  const vorraumTeams = baueVorraumTeams({ gameState, teamIds: input.teamIds, ownTeamId, disciplineId });
  const entwuerfe = (gameState.seasonState?.lineupDrafts ?? []).filter((d) => matchdayId != null && d.matchdayId === matchdayId);
  const entwurfVon = new Map<string, LineupDraft>();
  for (const teamId of vorraumTeams.map((t) => t.teamId)) {
    const treffer = entwuerfe.find((d) => d.teamId === teamId);
    if (treffer) entwurfVon.set(teamId, treffer);
  }
  const k = kopfzahlFuer(gameState, matchdayId, disciplineId, [...entwurfVon.values()]);
  const kopfSlotZahl = hasSlotCountSpecificRoles(disciplineId, null) ? k : undefined;
  const rollen = resolveSlotRolesForDiscipline(disciplineId, null, k, matrixStandFuer(input.gameState));
  const formation = formationFuerSeite(disciplineId, k);
  const feldplanErlaubt = VORSTELLUNG_FELDPLAN_ARTEN.includes(formation.definition.feld) && !formation.rueckfall;
  const zeilenName = vorstellungZeilenName(disciplineId);

  const slots: VorstellungSlot[] = Array.from({ length: k }, (_, slotIndex) => {
    const rolle = rollen[slotIndex] ?? null;
    const platz = formation.plaetze.find((p) => p.slotIndex === slotIndex) ?? null;
    return {
      nr: slotIndex + 1,
      slotIndex,
      roleId: resolveSlotRoleShortId(disciplineId, null, slotIndex, kopfSlotZahl),
      label: rolle ? rollenName(rolle.label) : `Slot ${slotIndex + 1}`,
      text: rolle?.description ?? "",
      schluesselAttribute: (rolle?.keyAttributes ?? [])
        .slice(0, 2)
        .map((a) => ATTRIBUT_NAMEN[a.attribute] ?? a.attribute),
      feldplan:
        feldplanErlaubt && platz
          ? {
              feld: formation.definition.feld,
              x: platz.x,
              y: platz.y,
              gegner: platz.gegner,
              verbindlichkeit: platz.verbindlichkeit,
              label: platz.gruppenLabel,
              beleg: platz.beleg,
            }
          : null,
    };
  });

  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kaderzeileZuSpieler = new Map(gameState.rosters.map((z) => [z.id, z.playerId] as const));
  const gesperrt = ermittleVerletzungsgesperrteAmSpieltag(gameState, matchdayId);
  const pfad = wertungsPfad(gameState, disciplineId);
  const kategorie = (gameState.disciplines ?? []).find((d) => d.id === disciplineId)?.category;

  // Mutator-Wurf des Spieltags (Host: `mutatorenByDisciplineId`), je Name einmal; dieselbe Quelle wie `arenaMutatorTreffer`.
  const mutatorNamen = [...new Set((input.mutatoren ?? []).map((m) => String(m ?? "").trim()).filter(Boolean))];
  const mutatorTreffer = (spieler: Player, namen: readonly string[]): string[] => {
    const eigene = new Set([...(spieler.traitsPositive ?? []), ...(spieler.traitsNegative ?? [])].map((t) => String(t ?? "").trim().toLowerCase()));
    return namen.filter((n) => eigene.has(n.toLowerCase()));
  };

  const staerkeJeTeam = new Map<string, Map<string, number | null>>();
  const teams: VorstellungTeam[] = vorraumTeams.map((team) => {
    const entwurf = entwurfVon.get(team.teamId) ?? null;
    const eintraege = (entwurf?.entries ?? []).filter((e) => e.disciplineId === disciplineId);
    const zellen: Array<VorstellungZelle | null> = Array.from({ length: k }, () => null);
    const aufgestellt = new Set<string>();
    const eigen = team.eigen;

    // Einsatzliste steht (gesperrt/gewertet): ab dann kann die Aufstellung nicht mehr geaendert werden.
    const listeSteht = entwurf != null && (entwurf.status === "locked" || entwurf.status === "resolved");
    // Kartenwirkung: eigenes Team immer, GEGNER erst wenn seine Einsatzliste steht (Chris 19.12.: die eingesetzten Karten der Gegner zeigen;
    // vorher bleibt die gegnerische Karte verdeckt, Chris 22.11., sonst liesse sich die eigene Karte gegen sie ausspielen). Nur wenn die Karte gebucht wird.
    const kartenSichtbar = eigen || listeSteht;
    let wirkung: ReturnType<typeof berechneKartenWirkung> | null = null;
    let kartenFarben: string[] = [];
    let einsatz: "schonen" | "normal" | "push" = "normal";
    const seite = eintraege[0]?.disciplineSide;
    const spielerIdVon = (eintrag: (typeof eintraege)[number]) =>
      eintrag.activePlayerId ? kaderzeileZuSpieler.get(eintrag.activePlayerId) ?? eintrag.playerId : eintrag.playerId;
    if (kartenSichtbar && entwurf && (seite === "d1" || seite === "d2")) {
      try {
        const modifiers = resolveEffectiveLineupModifiers({
          modifiers: entwurf.modifiers,
          formCardPlans: (gameState.seasonState?.formCardPlans ?? []).filter((p) => p.seasonId === entwurf.seasonId && p.teamId === team.teamId),
          seasonId: entwurf.seasonId,
          teamId: team.teamId,
          matchdayId,
        });
        const auswahl = getModifierSelectionForSide(modifiers, seite);
        const stufe = auswahl.intensity;
        einsatz = stufe === "conserve" ? "schonen" : stufe === "push" ? "push" : "normal";
        const formCards = getTeamFormCardOptions({ gameState, seasonId: entwurf.seasonId, teamId: team.teamId, lineupId: entwurf.lineupId });
        wirkung = berechneKartenWirkung({
          gameState,
          side: seite,
          disciplineId,
          disciplineCategory: kategorie,
          formCards,
          primaryCardId: auswahl.primaryFormCardId ?? null,
          secondaryCardId: auswahl.secondaryFormCardId ?? null,
          playerIds: eintraege.map(spielerIdVon),
          matchdayId,
        });
        kartenFarben = wirkung.karten.map((c) => c.farbe);
      } catch {
        wirkung = null;
      }
    }
    const kartenGebucht = wirkung?.buchung.gebucht ?? false;

    // VERLETZUNG SICHTBAR erst, wenn die Einsatzliste steht (gesperrt/gewertet) oder der Wurf gebucht ist: vorher haengt er noch an der
    // Aufstellung, und die Tafel darf ihn nicht vorab verraten (sonst liesse sich der Spieler herausnehmen).
    const heuteVerletzt = (spielerId: string) => heuteVerletztSichtbar(gameState, input.verletzungsstand, team.teamId, spielerId, matchdayId);
    const wurfGebucht = (gameState.seasonState?.injuryEvents ?? []).some((e) => e.matchdayId === matchdayId && e.teamId === team.teamId && e.result === "injured");
    const staerke = new Map<string, number | null>();
    staerkeJeTeam.set(team.teamId, staerke);
    const arenaWerte = eigen
      ? baueArenaWertJeSpieler({
          gameState,
          teamId: team.teamId,
          disciplineId,
          matchdayId,
          verletzungsstand: input.verletzungsstand ?? null,
          mutatoren: input.mutatoren ?? null,
          verletzungZeigen: listeSteht || wurfGebucht,
        })
      : null;

    for (const eintrag of eintraege) {
      const spielerId = spielerIdVon(eintrag);
      if (gesperrt.size > 0 && gesperrt.has(`${team.teamId}::${spielerId}`)) continue;
      const spieler = spielerVon.get(spielerId);
      if (!spieler) continue;
      const slotIndex = eintrag.slotIndex;
      if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= k || zellen[slotIndex]) continue;
      if (!slots[slotIndex]?.roleId) continue;
      const stats = input.attributeSheets?.get(spielerId) ?? spieler.attributeSheetStats ?? null;
      const rolle = rollen[slotIndex] ?? null;
      const wert = !eigen && input.gegnerOffen ? { roh: null, slotBonus: null, eignung: null } : eignungImSlot({ disciplineId, player: spieler, stats, role: rolle });
      staerke.set(spielerId, wert.eignung);
      // Spannen-Spiel: vom Gegner kennt man nur die Scouting-Spanne; der Slot-Wert verriete ihn genau.
      const scoutSpanne = eigen ? null : scoutFremdSichtFuer(gameState, ownTeamId, spieler)?.disziplinen[disciplineId] ?? null;
      let form: VorstellungFormMarke | null = null;
      let moral: number | null = null;
      let karte: VorstellungZelle["karte"] = null;
      if (eigen) {
        try {
          const anzeige = baueFormMoralAnzeige(gameState, spielerId, { pfad });
          form = anzeige.formVerfuegbar ? { stufe: anzeige.formStufe, wort: anzeige.formWort } : null;
          moral = anzeige.moral != null ? Math.round(anzeige.moral) : null;
        } catch {
          // Anzeige darf an einem unvollstaendigen Spielstand nie scheitern: dann ohne Form/Moral.
        }
      }
      if (kartenSichtbar) {
        const z = kartenGebucht ? wirkung?.spieler.find((s) => s.playerId === spielerId) : undefined;
        if (z && kartenFarben.length > 0 && z.zerlegung.summe !== 0) {
          karte = { wert: Number(z.zerlegung.summe.toFixed(1)), farbbonus: z.zerlegung.istTraeger };
        }
      }
      zellen[slotIndex] = {
        playerId: spielerId,
        name: spieler.name,
        className: spieler.className ?? null,
        race: spieler.race ?? null,
        figurSlug: getFigurSpriteForPlayer(spielerId)?.slug ?? null,
        portraitUrl: portraitVon(spieler),
        roh: scoutSpanne ? null : wert.roh,
        slotBonus: scoutSpanne ? null : wert.slotBonus,
        eignung: scoutSpanne ? null : wert.eignung,
        eignungSpanne: scoutSpanne ? { von: scoutSpanne.von, bis: scoutSpanne.bis } : null,
        captain: eigen && Boolean(eintrag.isCaptain),
        captainBonus: eigen && eintrag.isCaptain ? kapitaenBonusText(gameState, matchdayId) : null,
        form,
        moral,
        karte,
        verletzt: heuteVerletzt(spielerId),
        aufschluesselung: arenaWerte?.get(spielerId) ?? null,
        gegnerAufschluesselung:
          !eigen && !scoutSpanne && wert.eignung != null && wert.roh != null
            ? { basis: wert.roh, slotBonus: wert.slotBonus, rolle: rolle ? rollenName(rolle.label) : null, eignung: wert.eignung }
            : null,
        mutatorTreffer: eigen ? mutatorTreffer(spieler, mutatorNamen) : [],
      };
      const leiden = eigen ? leidenAnsichtFuer(gameState, spielerId, team.teamId) : null;
      if (leiden?.art === "bekannt") zellen[slotIndex]!.leiden = leiden.eintraege.map((e) => ({ id: e.id, name: e.name, hover: e.hover }));
      aufgestellt.add(spielerId);
    }

    let eigenInfo: VorstellungEigenInfo | null = null;
    if (eigen) {
      const bank: VorstellungNichtAufgestellt[] = gameState.rosters
        .filter((z) => z.teamId === team.teamId && !aufgestellt.has(z.playerId))
        .map((z) => {
          const spieler = spielerVon.get(z.playerId);
          return {
            playerId: z.playerId,
            name: spieler?.name ?? z.playerId,
            grund: gesperrt.has(`${team.teamId}::${z.playerId}`) ? ("verletzt" as const) : ("bank" as const),
            verletzung: gesperrt.has(`${team.teamId}::${z.playerId}`) ? (verletzungsAngabeFuer(gameState, z.playerId)?.kurz ?? null) : null,
            portraitUrl: portraitVon(spieler),
          };
        })
        .sort((a, b) => (a.grund === b.grund ? a.name.localeCompare(b.name, "de") : a.grund === "verletzt" ? -1 : 1));
      eigenInfo = {
        karten: (wirkung?.karten ?? []).map((c) => ({
          id: c.id,
          farbe: c.farbe,
          wert: c.wert,
          name: `${FARB_NAMEN[c.farbe] ?? c.farbe} ${c.wert > 0 ? "+" : ""}${c.wert}`,
        })),
        kartenGebucht,
        kartenHinweis: wirkung && !wirkung.buchung.gebucht ? wirkung.buchung.grund : null,
        einsatz,
        nichtAufgestellt: bank,
      };
    }

    // Gegner mit stehender Einsatzliste: seine gelegten Karten (nur Karten, nichts von Form, Moral, Mutator, Intensitaet).
    const gegnerKarten: VorstellungGegnerKarten | null =
      !eigen && listeSteht
        ? {
            karten: (wirkung?.karten ?? []).map((c) => ({
              id: c.id,
              farbe: c.farbe,
              wert: c.wert,
              name: `${FARB_NAMEN[c.farbe] ?? c.farbe} ${c.wert > 0 ? "+" : ""}${c.wert}`,
            })),
            kartenGebucht,
          }
        : null;

    return {
      ...team,
      manager: managerVon(gameState, team.teamId),
      zellen,
      ohneAufstellung: eintraege.length === 0,
      eigenInfo,
      gegnerKarten,
    };
  });

  // BESTER GEGEN BESTEN (29.12.): in den Einzelduell-Disziplinen stehen die Zeilen in Paarungs-Reihenfolge, je Team der Staerkste zuerst --
  // dieselbe Funktion und dieselbe Zahl wie der Adapter, der den Motor fuettert (auch unter Scouting-Nebel, sonst zeigte die Tafel andere Paare als das Feld).
  if (art === "duell" && duellPaarungGilt(gameState, disciplineId, matchdayId)) {
    const torwartSlot = disciplineId === "hockey" ? slots.find((s) => s.roleId === "goaltender")?.slotIndex : undefined;
    teams.forEach((team) => {
      const staerke = staerkeJeTeam.get(team.teamId) ?? new Map<string, number | null>();
      const besetzt = team.zellen.flatMap((z, slotIndex) => (z && slotIndex !== torwartSlot ? [{ zelle: z, slotIndex }] : []));
      const reihe = duellReihenfolge(besetzt.map((b) => ({ id: b.zelle.playerId, slotIndex: b.slotIndex, staerke: staerke.get(b.zelle.playerId) ?? null })));
      const zelleVon = new Map(besetzt.map((b) => [b.zelle.playerId, { ...b.zelle, rolle: slots[b.slotIndex]?.label ?? null }] as const));
      const sortiert: Array<VorstellungZelle | null> = reihe.map((id) => zelleVon.get(id)!);
      while (sortiert.length < (torwartSlot == null ? k : k - 1)) sortiert.push(null);
      // Torwart gegen Torwart: er steht fuer sich in der letzten Zeile.
      if (torwartSlot != null) sortiert.push(team.zellen[torwartSlot] ? { ...team.zellen[torwartSlot]!, rolle: slots[torwartSlot]!.label } : null);
      team.zellen = sortiert;
    });
    slots.forEach((slot, i) => {
      const istTor = torwartSlot != null && i === k - 1;
      slots[i] = { ...slot, label: istTor ? "Torwart" : `Nr. ${i + 1} gegen Nr. ${i + 1}`, text: istTor ? "Torwart gegen Torwart." : `Die Nummer ${i + 1} beider Teams nach Stärke in dieser Disziplin treten gegeneinander an.`, schluesselAttribute: [], feldplan: null };
    });
  }

  // Vergleich je Zeile: aus Sicht des ersten Teams (eigenes). Beide Seiten exakt und ohne Tagesmodifikatoren,
  // verglichen wird die ANGEZEIGTE (gerundete) Zahl -- gleiche Zahl heisst "gleich", nicht "vorn".
  const vergleich: Array<VorstellungVergleich | null> = slots.map((_, zeile) => {
    const erste = teams[0]?.zellen[zeile]?.eignung ?? null;
    if (erste == null) return null;
    // Gegner als Spanne (Spannen-Spiel): das Duell vergleicht mit der Spanne, die Gruppe mit ihrer Mitte.
    const spanneDer = (z: VorstellungZelle | null | undefined) =>
      z?.eignungSpanne ? { min: z.eignungSpanne.von, max: z.eignungSpanne.bis } : z?.eignung != null ? { min: z.eignung, max: z.eignung } : null;
    if (art === "duell") {
      const gegner = spanneDer(teams[1]?.zellen[zeile]);
      if (gegner == null) return { art: "duell", stand: "offen", abstand: null };
      const { stand, abstand } = duellStand(erste, gegner);
      return { art: "duell", stand, abstand };
    }
    let vorn = 0;
    let von = 0;
    for (const team of teams.slice(1)) {
      const spanne = spanneDer(team.zellen[zeile]);
      if (spanne == null) continue;
      const wert = (spanne.min + spanne.max) / 2;
      von += 1;
      if (erste > wert) vorn += 1;
    }
    return { art: "pod", vorn, von };
  });

  const entwurfListe = [...entwurfVon.values()];
  return {
    art,
    disciplineId,
    k,
    siegPunkte: siegPunkteFuer(gameState, matchdayId, k),
    playoff: istPlayoffSpieltagId(matchdayId),
    kapitaensMoment: kapitaensMomentDerTafel(gameState, ownTeamId, matchdayId, disciplineId, teams),
    listenGesperrt: entwurfListe.length > 0 && entwurfListe.every((d) => d.status === "locked" || d.status === "resolved"),
    zeilenName: zeilenName.name,
    nachStaerke: art === "duell" && duellPaarungGilt(gameState, disciplineId, matchdayId),
    zeilenHinweis: art === "duell" && duellPaarungGilt(gameState, disciplineId, matchdayId) ? "Gleiche Zeile = gleiches Duell: Bester gegen Besten, Zweiter gegen Zweiten."
      : art === "duell" && duelleNachLeistung(gameState, disciplineId, matchdayId)
        ? "Gleiche Zeile = gleicher Platz. Die Duelle bildet erst die Leistung im Spiel: Bester gegen Besten."
        : zeilenName.hinweis,
    slots,
    teams,
    vergleich,
    mutatoren: mutatorNamen.map((name) => ({
      name,
      lage: mutatorTraitLage(name),
      treffer: teams.filter((t) => t.eigen).reduce((n, t) => n + t.zellen.filter((z) => z?.mutatorTreffer.includes(name)).length, 0),
    })),
  };
}

const KULISSEN = KULISSEN_NAMEN as Record<string, Array<{ id: string; label: string }>>;

/** Kulissenbild und -name der Disziplin fuer den Hintergrund der Vorstellung (gebuchte Variante, sonst die erste). */
export function kulisseFuerVorstellung(
  disciplineId: string | null | undefined,
  varianteId?: string | null,
): { bild: string; label: string } | null {
  const varianten = disciplineId ? KULISSEN[disciplineId] : undefined;
  if (!disciplineId || !varianten || varianten.length === 0) return null;
  const treffer = (varianteId ? varianten.find((v) => v.id === varianteId) : null) ?? varianten[0]!;
  return { bild: `/sprites/kulissen/${disciplineId}/${treffer.id}.jpg`, label: treffer.label };
}
