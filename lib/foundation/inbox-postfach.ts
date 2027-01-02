/**
 * POSTFACH-MODELL (Chris, 21.11.): macht aus den Meldungen des Spiels (`buildGameInboxItems`) die Anordnung des Mockups
 * `public/mockups/inbox-modern-21-11.html`: zwei Bahnen (Handeln | Info), Absender, Gelesen je Manager, Ordner, Sortierung.
 *
 * Reine Funktionen ohne React. Die Zuordnung zu den Bahnen bleibt in `inbox-lanes.ts` („Handeln ≠ Wissen“); hier steht nur,
 * wie die drei Räume auf zwei Bahnen fallen (Info = „Im Blick behalten“ + „Berichte“) und was den Spieltag aufhält.
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { DelegationBereich, GameInboxItem, GameState, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { istZielMeldung } from "@/lib/foundation/game-inbox-service";
import { istMeldungUngelesen } from "@/lib/foundation/inbox-gelesen";
import { INFO_SAMMEL_AB, infoSammelBrief, infoSammelSchluessel, istSammelbarerInfoBrief, zaehleNachInfoSammel } from "@/lib/foundation/inbox-info-sammel";
import { resolveInboxLane } from "@/lib/foundation/inbox-lanes";
import { DELEGATION_STUFE_LABEL, isBereichDelegiert, resolveTeamDelegation } from "@/lib/foundation/team-delegation";
import { getTrainingModeDemandTerms } from "@/lib/training/training-mode-demand-service";
import { FATIGUE_LOAD_BY_MODE, getTrainingSetpointsJeSpieltag } from "@/lib/training/training-mode-presentation";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";

export type PostfachAbsenderId =
  | "kabine"
  | "teamarzt"
  | "vorstand"
  | "sponsor"
  | "markt"
  | "vertrag"
  | "spieltag"
  | "gebaeude"
  | "fanblock"
  | "liga_zeitung";

export const POSTFACH_ABSENDER: ReadonlyArray<{ id: PostfachAbsenderId; label: string; kurz: string }> = [
  { id: "kabine", label: "Kabine", kurz: "Kabine" },
  { id: "teamarzt", label: "Teamarzt", kurz: "Teamarzt" },
  { id: "vorstand", label: "Vorstand", kurz: "Vorstand" },
  { id: "sponsor", label: "Sponsor", kurz: "Sponsor" },
  { id: "markt", label: "Markt & Scouting", kurz: "Markt & Scouting" },
  { id: "vertrag", label: "Verträge", kurz: "Verträge" },
  { id: "spieltag", label: "Liga & Spieltag", kurz: "Liga & Spieltag" },
  { id: "gebaeude", label: "Gebäude", kurz: "Gebäude" },
  { id: "fanblock", label: "Fanblock", kurz: "Fanblock" },
  { id: "liga_zeitung", label: "Liga-Zeitung", kurz: "Liga-Zeitung" },
];

/**
 * TRAININGSWUENSCHE GEBUENDELT (22.12., Rundgang 4, Fund N13): ab zwei offenen Wuenschen eines Teams zeigt das Postfach EINE Meldung. Nur die
 * Anzeige buendelt: die Meldungen je Spieler bleiben (mit ihren Kennungen und Antworten) erhalten und stecken in `mitglieder`.
 */
export const TRAININGSWUNSCH_SAMMEL_QUELLE = "player_training_wish_sammel";

const KABINE_QUELLEN = new Set([TRAININGSWUNSCH_SAMMEL_QUELLE, "player_training_wish", "player_training_mode", "moral_gekippt", "player_leiden", "player_verletzungsschaden", "klassen_wechsel", "contract_dissolution_offer", "team_captain_missing", "team_captain_upgrade"]);
const VORSTAND_QUELLEN = new Set(["team_season_objectives", "vorstand_freigabe", "baufreigabe", "facility_finance_forecast", "transfer_bilanz"]);
const VERTRAG_QUELLEN = new Set(["roster_contracts", "roster_value_contract_cash"]);
const MARKT_QUELLEN = new Set(["scout_intel_pipeline", "roster_cash_transfer_window", "transfer_history", "ki_interesse", "ki_kredit_anfrage", "auslands_angebot", "selbst_angebot", "scout_fertig", "abschluss_bestaetigung"]);

/** Wer „schreibt“ diese Meldung. Rein aus Quelle und Kategorie, kein neues Datum. */
export function absenderFuerMeldung(item: GameInboxItem): PostfachAbsenderId {
  const quelle = item.source;
  if (quelle === "marketing_aktion") return "fanblock";
  if (quelle === "ereignis") {
    const absender = item.targetParams?.absender;
    return POSTFACH_ABSENDER.some((a) => a.id === absender) ? (absender as PostfachAbsenderId) : "spieltag";
  }
  if (quelle.startsWith("player_health_") || quelle === "player_return") return "teamarzt";
  // Pflicht-Meldungen (16.12.): Verletzung schreibt der Teamarzt, die Sperre kommt vom Spieltag (Liga).
  if (quelle === "ausfall_pflicht") return item.targetParams?.art === "verletzung" ? "teamarzt" : "spieltag";
  if (KABINE_QUELLEN.has(quelle) || quelle.startsWith("story:player_")) return "kabine";
  if (VORSTAND_QUELLEN.has(quelle) || item.itemId.startsWith("board_objective")) return "vorstand";
  if (quelle.startsWith("sponsor")) return "sponsor";
  if (VERTRAG_QUELLEN.has(quelle)) return "vertrag";
  if (MARKT_QUELLEN.has(quelle)) return "markt";
  if (quelle.startsWith("facility")) return "gebaeude";
  switch (item.category) {
    case "finance":
      return "vorstand";
    case "facility":
      return "gebaeude";
    case "contract":
      return "vertrag";
    case "sponsor":
      return "sponsor";
    case "transfer":
      return "markt";
    case "training":
      return "kabine";
    default:
      return "spieltag";
  }
}

export type PostfachBahn = "handeln" | "info";
export type PostfachAbschnitt = "haelt" | "vorher" | "blick" | "bericht";

/** Hält diese Meldung den Spieltag auf? Nur offene, kritische Handeln-Meldungen; Trainingswünsche (Entscheidung 5) und Ziele nie. */
export function haeltSpieltagAuf(item: GameInboxItem): boolean {
  if (item.status !== "open") return false;
  if (item.source === "player_training_wish" || istZielMeldung(item)) return false;
  return (item.targetParams.rot === true || resolveInboxLane(item) === "act") && item.severity === "critical";
}

/**
 * Welcher Bereich der Delegation steht hinter dieser Meldung? Nur Bereiche, die die KI wirklich selbst erledigt (Einsatzliste,
 * Training, Sponsor). Käufe/Verträge bleiben beim Menschen auch in der Halbautomatik und kommen hier nicht vor.
 */
export function delegierterBereichFuerMeldung(item: GameInboxItem): DelegationBereich | null {
  const id = item.itemId;
  if (id.startsWith("lineup_missing:") || id.startsWith("lineup_not_submitted:") || id.startsWith("formcards_open:") || id.startsWith("formcards_negative_open:")) {
    return "einsatzliste";
  }
  if (id.startsWith("ausfall_verletzung:") || id.startsWith("ausfall_sperre:") || id.startsWith("player_injured:")) return "einsatzliste";
  if (id.startsWith("sponsor_choice_missing:")) return "sponsor";
  if (id.startsWith("training_missing:") || item.source === "player_training_wish" || item.source === "player_training_mode") return "training";
  return null;
}

/** Erledigt die KI diese Meldung für das Team? (Mensch überschreibt: ein selbst trainierter Spieler bleibt Sache des Menschen.) */
export function istVonKiUebernommen(item: GameInboxItem, settings: TeamControlSettings | null | undefined): boolean {
  if (item.status !== "open" || !item.teamId) return false;
  const bereich = delegierterBereichFuerMeldung(item);
  if (!bereich || !isBereichDelegiert(settings, bereich)) return false;
  if (bereich === "training" && item.playerId && resolveTeamDelegation(settings).trainingSelbstSpielerIds.includes(item.playerId)) {
    return false;
  }
  return true;
}

export type PostfachEintrag = {
  item: GameInboxItem;
  absender: PostfachAbsenderId;
  bahn: PostfachBahn;
  abschnitt: PostfachAbschnitt;
  ungelesen: boolean;
  haelt: boolean;
  /** Aus einem an die KI delegierten Bereich: erscheint als Bericht „KI hat erledigt“ (Entscheidung 7). */
  kiErledigt: boolean;
  /** Sammelmeldung: die einzelnen Eintraege dahinter. */
  mitglieder?: PostfachEintrag[];
};

/** Alle Kennungen hinter einem Eintrag (Sammelmeldung: die der einzelnen Meldungen). */
export function kennungenVon(eintrag: PostfachEintrag): string[] {
  return (eintrag.mitglieder ?? [eintrag]).map((m) => m.item.itemId);
}

export type PostfachOrdner = "post" | "erledigt";
export type PostfachSortierung = "dring" | "neu" | "absender";

export type PostfachZaehler = {
  /** Ungelesen im Posteingang dieses Teams. */
  ungelesen: number;
  handeln: number;
  haelt: number;
  info: number;
  posteingang: number;
  erledigt: number;
};

export type PostfachModell = {
  haelt: PostfachEintrag[];
  vorher: PostfachEintrag[];
  blick: PostfachEintrag[];
  bericht: PostfachEintrag[];
  zaehler: PostfachZaehler;
  /** Zahl je Absender im gewählten Ordner (vor dem Absender-Filter). */
  jeAbsender: Record<PostfachAbsenderId, number>;
  alle: PostfachEintrag[];
};

export type PostfachEingabe = {
  items: GameInboxItem[];
  gelesen: ReadonlySet<string>;
  settings?: TeamControlSettings | null;
  ordner: PostfachOrdner;
  absender: PostfachAbsenderId | "alle";
  sortierung: PostfachSortierung;
  nurUngelesen: boolean;
  /** Klick auf eine Kennzahl oben (Chris, 02.01.): genau die Briefe, die beim Klick gezählt waren. */
  nurIds?: ReadonlySet<string> | null;
  /** Name je Spieler fuer die Sammelmeldung. */
  spielerName?: (playerId: string) => string | undefined;
};

const WUNSCH_UEBERSCHRIFT = { hart: "Hartes Training", mittel: "Mittleres Training", leicht: "Leichtes Training" } as const;

function sammelEintrag(mitglieder: PostfachEintrag[], spielerName: PostfachEingabe["spielerName"]): PostfachEintrag {
  const erster = mitglieder[0]!;
  const namen = (wunsch: string) =>
    mitglieder
      .filter((m) => m.item.targetParams.wunsch === wunsch)
      .map((m) => (m.item.playerId ? spielerName?.(m.item.playerId) ?? m.item.description.split(" wünscht ")[0]! : m.item.title));
  const zeilen = (["hart", "mittel", "leicht"] as const)
    .map((wunsch) => ({ wunsch, wer: namen(wunsch) }))
    .filter((z) => z.wer.length > 0)
    .map((z) => `${WUNSCH_UEBERSCHRIFT[z.wunsch]}: ${z.wer.join(", ")}.`);
  return {
    ...erster,
    item: {
      ...erster.item,
      itemId: `${TRAININGSWUNSCH_SAMMEL_QUELLE}:${erster.item.teamId ?? "team"}:${erster.abschnitt}`,
      source: TRAININGSWUNSCH_SAMMEL_QUELLE,
      playerId: null,
      title: `Trainingswünsche: ${mitglieder.length} Spieler`,
      description: zeilen.join(" "),
      targetView: "trainingCompact",
      targetParams: { team: erster.item.teamId ?? null },
      ctaLabel: "Zum Training",
    },
    ungelesen: mitglieder.some((m) => m.ungelesen),
    mitglieder,
  };
}

/**
 * VERFEHLTE VORSTANDSZIELE GEBÜNDELT (29.12.): am Saisonende stand je Ziel ein roter Brief. Ab zwei wird es EINER je Team; jedes Ziel
 * bleibt darin mit Ergebnis, Folge und eigenem Knopf. Sponsor-Ziele und „gefährdet“ bleiben einzeln.
 */
function istVerfehltesVorstandsziel(item: GameInboxItem): boolean {
  return item.status === "open" && item.source === "team_season_objectives" && item.itemId.startsWith("board_objective_failed:") && item.title.startsWith("Vorstandsziel verfehlt:");
}

function zielSammelEintrag(mitglieder: PostfachEintrag[]): PostfachEintrag {
  const erster = mitglieder[0]!;
  const summe = Math.round(mitglieder.reduce((s, m) => s + Math.min(0, Number(m.item.targetParams.vertrauen) || 0), 0) * 100) / 100;
  return {
    ...erster,
    item: {
      ...erster.item,
      itemId: `vorstandsziele_sammel:${erster.item.teamId ?? "team"}:${erster.item.seasonId}`,
      title: `${mitglieder.length} Vorstandsziele verfehlt`,
      description: `${mitglieder.map((m) => m.item.title.replace("Vorstandsziel verfehlt: ", "")).join(" · ")}.${
        summe < 0 ? ` Zusammen Vorstandsvertrauen ${String(summe).replace("-", "−").replace(".", ",")}.` : ""
      }`,
      ctaLabel: "Vorstandsziele ansehen",
    },
    ungelesen: mitglieder.some((m) => m.ungelesen),
    mitglieder,
  };
}

function buendleVerfehlteZiele(eintraege: PostfachEintrag[]): PostfachEintrag[] {
  const schluessel = (e: PostfachEintrag) => `${e.item.teamId ?? ""}|${e.abschnitt}`;
  const gruppen = new Map<string, PostfachEintrag[]>();
  for (const e of eintraege.filter((e) => istVerfehltesVorstandsziel(e.item))) gruppen.set(schluessel(e), [...(gruppen.get(schluessel(e)) ?? []), e]);
  return eintraege.flatMap((e) => {
    const gruppe = istVerfehltesVorstandsziel(e.item) ? gruppen.get(schluessel(e))! : null;
    if (!gruppe || gruppe.length < 2) return [e];
    return gruppe[0] === e ? [zielSammelEintrag(gruppe)] : [];
  });
}

/** Offene Trainingswuensche je Team und Abschnitt zu einer Meldung; sie steht dort, wo die erste stand. */
function buendleTrainingswuensche(eintraege: PostfachEintrag[], spielerName: PostfachEingabe["spielerName"]): PostfachEintrag[] {
  // Rote Pflicht-Meldungen bleiben immer einzeln.
  const gehoert = (e: PostfachEintrag) => e.item.source === "player_training_wish" && e.item.status === "open" && e.item.severity !== "critical";
  const schluessel = (e: PostfachEintrag) => `${e.item.teamId ?? ""}|${e.abschnitt}`;
  const gruppen = new Map<string, PostfachEintrag[]>();
  for (const e of eintraege.filter(gehoert)) gruppen.set(schluessel(e), [...(gruppen.get(schluessel(e)) ?? []), e]);
  return eintraege.flatMap((e) => {
    const gruppe = gehoert(e) ? gruppen.get(schluessel(e))! : null;
    if (!gruppe || gruppe.length < 2) return [e];
    return gruppe[0] === e ? [sammelEintrag(gruppe, spielerName)] : [];
  });
}

/** Gleichartige Info-Briefe eines Teams zu einer Meldung (`inbox-info-sammel.ts`); sie steht dort, wo die erste stand. */
function buendleInfoBriefe(eintraege: PostfachEintrag[], spielerName: PostfachEingabe["spielerName"]): PostfachEintrag[] {
  const gehoert = (e: PostfachEintrag) => e.bahn === "info" && !e.mitglieder && istSammelbarerInfoBrief(e.item);
  const gruppen = new Map<string, PostfachEintrag[]>();
  for (const e of eintraege.filter(gehoert)) {
    const schluessel = infoSammelSchluessel(e.item);
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), e]);
  }
  return eintraege.flatMap((e) => {
    const gruppe = gehoert(e) ? gruppen.get(infoSammelSchluessel(e.item))! : null;
    if (!gruppe || gruppe.length < INFO_SAMMEL_AB) return [e];
    if (gruppe[0] !== e) return [];
    const item = infoSammelBrief(
      gruppe.map((m) => m.item),
      spielerName,
    );
    return [{ ...e, item, ungelesen: gruppe.some((m) => m.ungelesen), mitglieder: gruppe }];
  });
}

function eintragFuer(item: GameInboxItem, gelesen: ReadonlySet<string>, settings: TeamControlSettings | null | undefined): PostfachEintrag {
  const kiErledigt = istVonKiUebernommen(item, settings);
  // Erledigtes verlangt nichts mehr: für die Bahn zählt, was es als offene Meldung gewesen wäre.
  // Rote Briefe wollen eine Entscheidung: sie stehen immer unter „Handeln“.
  const lane = item.targetParams.rot === true ? "act" : resolveInboxLane({ ...item, status: "open" });
  const haelt = !kiErledigt && haeltSpieltagAuf(item);
  let bahn: PostfachBahn = lane === "act" ? "handeln" : "info";
  let abschnitt: PostfachAbschnitt = lane === "act" ? (haelt ? "haelt" : "vorher") : lane === "report" ? "bericht" : "blick";
  if (kiErledigt) {
    bahn = "info";
    abschnitt = "bericht";
  }
  return {
    item,
    absender: absenderFuerMeldung(item),
    bahn,
    abschnitt,
    ungelesen: istMeldungUngelesen(item, gelesen),
    haelt,
    kiErledigt,
  };
}

function matchdayNummer(item: GameInboxItem): number {
  return spieltagNummer(String(item.matchday ?? "")) ?? 0;
}

function sortiere(liste: PostfachEintrag[], modus: PostfachSortierung): PostfachEintrag[] {
  const kopie = [...liste];
  if (modus === "neu") {
    return kopie.sort(
      (a, b) => matchdayNummer(b.item) - matchdayNummer(a.item) || Date.parse(b.item.createdAt) - Date.parse(a.item.createdAt),
    );
  }
  if (modus === "absender") {
    const reihenfolge = new Map(POSTFACH_ABSENDER.map((eintrag, index) => [eintrag.id, index] as const));
    return kopie.sort((a, b) => (reihenfolge.get(a.absender) ?? 99) - (reihenfolge.get(b.absender) ?? 99));
  }
  // „Dringend“: die Reihenfolge des Dienstes (Schwere, dann Zeit). Bewusst NICHT „Ungelesenes zuerst“: Lesen darf die Liste nicht
  // umsortieren, sonst springt die gewählte Meldung unter dem Zeiger weg.
  return kopie;
}

export type PostfachKachel = "ungelesen" | "handeln" | "haelt" | "info";

/** Dieselben Bedingungen wie die Zähler der Kacheln. */
export const passtZurKachel = (eintrag: PostfachEintrag, kachel: PostfachKachel) =>
  kachel === "ungelesen" ? eintrag.ungelesen : kachel === "haelt" ? eintrag.haelt : eintrag.bahn === kachel;

/** Das ganze Postfach eines Teams. `items` sind schon die Meldungen dieses Teams (Besitz prüft der Aufrufer). */
export function baueModell(eingabe: PostfachEingabe): PostfachModell {
  const alleEintraege = eingabe.items.map((item) => eintragFuer(item, eingabe.gelesen, eingabe.settings));
  const offen = buendleInfoBriefe(
    buendleTrainingswuensche(
      buendleVerfehlteZiele(alleEintraege.filter((eintrag) => eintrag.item.status === "open")),
      eingabe.spielerName,
    ),
    eingabe.spielerName,
  );
  const erledigt = alleEintraege.filter((eintrag) => eintrag.item.status !== "open");
  const imOrdner = eingabe.ordner === "post" ? offen : erledigt;

  const jeAbsender = Object.fromEntries(POSTFACH_ABSENDER.map((a) => [a.id, 0])) as Record<PostfachAbsenderId, number>;
  for (const eintrag of imOrdner) jeAbsender[eintrag.absender] += 1;

  const sichtbar = imOrdner.filter(
    (eintrag) =>
      (eingabe.absender === "alle" || eintrag.absender === eingabe.absender) && (!eingabe.nurUngelesen || eintrag.ungelesen) && (!eingabe.nurIds || eingabe.nurIds.has(eintrag.item.itemId)),
  );
  const sortiert = sortiere(sichtbar, eingabe.sortierung);
  const abschnitt = (name: PostfachAbschnitt) => sortiert.filter((eintrag) => eintrag.abschnitt === name);

  return {
    haelt: abschnitt("haelt"),
    vorher: abschnitt("vorher"),
    blick: abschnitt("blick"),
    bericht: abschnitt("bericht"),
    jeAbsender,
    alle: sortiert,
    zaehler: {
      ungelesen: offen.filter((eintrag) => eintrag.ungelesen).length,
      handeln: offen.filter((eintrag) => eintrag.bahn === "handeln").length,
      haelt: offen.filter((eintrag) => eintrag.haelt).length,
      info: offen.filter((eintrag) => eintrag.bahn === "info").length,
      posteingang: offen.length,
      erledigt: erledigt.length,
    },
  };
}

/** Ungelesene Meldungen, wie sie im Postfach stehen. */
export function zaehleUngelesen(items: GameInboxItem[], gelesen: ReadonlySet<string>): number {
  // Sammelmeldungen zaehlen einmal (Trainingswuensche je Team, gleichartige Info-Briefe), damit die Zahl zur Liste passt.
  const ungelesen = items.filter((item) => istMeldungUngelesen(item, gelesen));
  const wuensche = ungelesen.filter((item) => item.source === "player_training_wish" && item.status === "open" && item.severity !== "critical");
  const nachInfo = zaehleNachInfoSammel(items, (item) => istMeldungUngelesen(item, gelesen));
  const ziele = new Map<string, { alle: number; ungelesen: number }>();
  for (const item of items.filter(istVerfehltesVorstandsziel)) {
    const zahl = ziele.get(item.teamId ?? "") ?? { alle: 0, ungelesen: 0 };
    ziele.set(item.teamId ?? "", { alle: zahl.alle + 1, ungelesen: zahl.ungelesen + (istMeldungUngelesen(item, gelesen) ? 1 : 0) });
  }
  const gespart = [...ziele.values()].reduce((s, z) => s + (z.alle >= 2 && z.ungelesen > 1 ? z.ungelesen - 1 : 0), 0);
  return nachInfo - gespart - wuensche.length + new Set(wuensche.map((item) => item.teamId ?? "")).size;
}

/** Zeitpunkt der Meldung als kurzer Text: „vor ST 18“ für Aufgaben, „ST 17“ für Berichte. */
export function meldungsZeit(item: GameInboxItem, gameState: GameState): string {
  const ids = gameState.season.matchdayIds ?? [];
  const index = ids.findIndex((id) => id === String(item.matchday ?? ""));
  if (item.itemId.startsWith("room_")) return "jetzt";
  if (index < 0) return "";
  const nummer = index + 1;
  return resolveInboxLane({ ...item, status: "open" }) === "report" ? `ST ${nummer}` : `vor ST ${nummer}`;
}

export type WunschFolgen = {
  /** Moral-Änderung dieser Wahl: erfüllt = Zuschlag, abgelehnt = Abzug (aus `getTrainingModeDemandTerms`). */
  moral: number;
  /** Belastung je Trainingstag gegenüber heute (Punkte). */
  belastung: number;
  /** Entwicklung je Spieltag gegenüber heute (XP). */
  entwicklung: number;
};

/** Die Folgen der beiden Antworten auf einen Trainingswunsch, aus denselben Funktionen, die buchen (gezeigt = gebucht). */
export function trainingsWunschFolgen(aktuell: PlayerTrainingMode, wunsch: PlayerTrainingMode): { erfuellen: WunschFolgen; ablehnen: WunschFolgen } {
  const bedingungen = getTrainingModeDemandTerms(aktuell, wunsch);
  return {
    erfuellen: {
      moral: bedingungen.moraleReward,
      belastung: FATIGUE_LOAD_BY_MODE[wunsch] - FATIGUE_LOAD_BY_MODE[aktuell],
      entwicklung: Math.round((getTrainingSetpointsJeSpieltag(wunsch) - getTrainingSetpointsJeSpieltag(aktuell)) * 1000) / 1000,
    },
    ablehnen: { moral: bedingungen.moralePenalty, belastung: 0, entwicklung: 0 },
  };
}

export function istTrainingsModus(wert: unknown): wert is PlayerTrainingMode {
  return wert === "leicht" || wert === "mittel" || wert === "hart";
}

export type PostfachChecklisteZeile = { id: string; label: string; ok: boolean };

const CHECKLISTE: ReadonlyArray<{ praefix: string; label: string }> = [
  { praefix: "lineup_missing:", label: "Aufstellung gesetzt" },
  { praefix: "lineup_not_submitted:", label: "Aufstellung bestätigt" },
  { praefix: "formcards_open:", label: "Formkarten-Pool erstellt" },
  { praefix: "training_missing:", label: "Training gesetzt" },
  { praefix: "captain_missing:", label: "Teamkapitän gewählt" },
  { praefix: "sponsor_choice_missing:", label: "Sponsor gewählt" },
];

/**
 * Checkliste des Spieltags aus den Bedingungs-Meldungen (sie lösen sich selbst auf, siehe `isAutoResolvingInboxItemId`):
 * „erledigt“ heißt, die Bedingung ist laut Spielstand erfüllt. Es stehen nur Zeilen da, die das Spiel für dieses Team führt.
 */
export function baueChecklisteFuerTeam(items: GameInboxItem[], teamId: string): PostfachChecklisteZeile[] {
  const zeilen: PostfachChecklisteZeile[] = [];
  for (const eintrag of CHECKLISTE) {
    const treffer = items.find((item) => item.itemId.startsWith(eintrag.praefix) && item.teamId === teamId);
    if (treffer) zeilen.push({ id: eintrag.praefix, label: eintrag.label, ok: treffer.status === "done" });
  }
  return zeilen;
}

export type PostfachTischGast = {
  ownerId: string;
  name: string;
  teamName: string;
  stufe: string;
};

/** Die anderen Menschen am Tisch (Franky, Ramona): nur Name, Team und Delegations-Stufe, nie ihre Meldungen. */
export function baueTischGaeste(
  gameState: GameState,
  meinBesitzer: string | null,
  settingsMap: Record<string, TeamControlSettings>,
): PostfachTischGast[] {
  const gaeste = new Map<string, PostfachTischGast>();
  for (const team of gameState.teams) {
    const settings = settingsMap[team.teamId];
    if (!settings || settings.controlMode !== "manual") continue;
    const ownerId = settings.ownerId;
    if (!ownerId || ownerId === meinBesitzer || gaeste.has(ownerId)) continue;
    gaeste.set(ownerId, {
      ownerId,
      name: settings.displayLabel ?? ownerId,
      teamName: team.name,
      stufe: DELEGATION_STUFE_LABEL[resolveTeamDelegation(settings).stufe],
    });
  }
  return Array.from(gaeste.values());
}

/** Gehört die Meldung zum Postfach dieses Teams? (Eigene Team-Kennung oder Ziel-Team der Meldung.) */
export function meldungGehoertZuTeam(item: GameInboxItem, teamId: string): boolean {
  if (item.teamId === teamId) return true;
  const ziel =
    typeof item.targetParams.team === "string"
      ? item.targetParams.team
      : typeof item.targetParams.teamId === "string"
        ? item.targetParams.teamId
        : null;
  return ziel === teamId;
}

/** Zahl an der Icon-Schiene: ungelesene Meldungen über alle eigenen Teams des Managers (Entscheidung 6). */
export function zaehleUngelesenFuerTeams(items: GameInboxItem[], teamIds: readonly string[], gelesen: ReadonlySet<string>): number {
  // Dieselbe Zaehlweise wie im Postfach (Sammelmeldung Trainingswuensche), sonst widersprechen sich Schiene und Liste.
  return zaehleUngelesen(items.filter((item) => teamIds.some((teamId) => meldungGehoertZuTeam(item, teamId))), gelesen);
}
