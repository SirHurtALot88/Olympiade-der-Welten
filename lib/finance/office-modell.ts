/**
 * Office 21.11: das Modell der Seite „Office" (Vorstand und Ziele, Gespraech, Praemien).
 *
 * Nichts wird hier neu gerechnet: Freigabe und Toepfe kommen aus `berechneVorstandBudgetStand`, Ziele und Vertrauen aus
 * `buildTeamObjectiveOverview`, Gespraech aus `vorstand-gespraech`, Praemien aus `vorstand-praemien`. Dieses Modell sortiert
 * sie nur fuer die Oberflaeche und rechnet Raenge (Rang 1 ist immer der beste; bei Kosten das guenstigste Team).
 */

import { marktwertUeberschreibung } from "@/lib/marktwert/marktwert-spielstand";
import { lieblingVertrag, lieblingZielNeuFuer, type LieblingVertrag } from "@/lib/board/liebling-ziel";
import { berechneZielKurs, kursZuStatus } from "@/lib/board/ziel-kurs";
import { istTransferBilanzZiel } from "@/lib/board/transfer-bilanz-ziel";
import { neuzugaengeVon } from "@/lib/board/transfer-bilanz";
import { buildTeamObjectiveOverview, istZielTauschbar, zaehltInsLaufendeVertrauen, zielTauschZeitfenster } from "@/lib/board/team-season-objectives-service";
import { erwartungsVertrauen, zielVertrauen } from "@/lib/board/ziel-vertrauen";
import {
  bereichDesZiels,
  GESPRAECH_VERTRAUEN_ID,
  GESPRAECH_ZUSATZ_ID,
  ZUSATZZIEL_VERFEHLT_VERTRAUEN,
  zusatzZielLohn,
  kaderUnterSoll,
  LIEBLING_VERKAUF_VERTRAUEN,
  LIEBLING_VERLAENGERUNG_VERTRAUEN,
  LIEBLING_ZIEL_ID,
  verlaengertDieseSaison,
  VERTRAGSLAUFZEIT_ZIEL_ID,
  lieblingFuerSaison,
  pruefeZielSatz,
  saisonNr,
  vertragslaufzeitGrenze,
  zaehleVertraegeProEndsaison,
  type WiderspruchsErgebnis,
  type ZielBereich,
  type ZielEntwurf,
} from "@/lib/board/vorstand-ziele-erweitert";
import { SPONSOR_ZIEL_OHNE_STAND, zielPoolGruppenText, zielPoolKeyVon } from "@/lib/board/ziel-pool";
import { vorstandZielPoolAktivFuer } from "@/lib/resolve/vorstand-ziel-pool";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { restlaufzeit } from "@/lib/contracts/vertragslaufzeit";
import { vertragsEndSaison } from "@/lib/contracts/vertragsende";
import type { GameState, TeamSeasonObjectiveRecord, VorstandGespraechZustand, VorstandPraemienPlan } from "@/lib/data/olyDataTypes";
import { berechneAnzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import { vorstandStufenFuer, type VorstandBudgetStand, type VorstandStufe } from "@/lib/finance/vorstand-budgetfreigabe";
import { gespraechCharakter, gespraecheFrei, lesVorstandGespraech, type GespraechCharakter } from "@/lib/finance/vorstand-gespraech";
import { lesPraemienPlan, SIEG_STUFEN, TREUE_STUFEN, vorschauPraemien, type PraemienVorschau } from "@/lib/finance/vorstand-praemien";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

export type OfficeZiel = {
  /** VORSTAND_ZIEL_POOL: „Das kannst du tun“. */
  tipp: string | null;
  id: string;
  bereich: ZielBereich;
  /** Gruppenname eines Pool-Ziels (Entwicklung, Verein, …), feiner als `bereich`. */
  bereichText: string | null;
  label: string;
  detail: string | null;
  hinweis: string | null;
  status: TeamSeasonObjectiveRecord["status"];
  /**
   * Anzeige-Status (Review 22.11.): mitten in der Saison hochgerechnet, "failed" erst wenn rechnerisch nicht mehr
   * erreichbar (`lib/board/ziel-kurs.ts`). `status` bleibt der gespeicherte, abrechnungsrelevante Wert.
   */
  anzeigeStatus: TeamSeasonObjectiveRecord["status"];
  kursGrund: string;
  /** Eigener Chip-Text und rote Farbe eines Pool-Ziels („Offen“, „Eng“, „In Gefahr“); sonst `null`. */
  lageText: string | null;
  lageSchlecht: boolean;
  /** Verlängern-Ziel ohne Unterschrift: „Offen“, zählt nicht als „auf Kurs“. */
  unterschriftFehlt: boolean;
  /** Sponsorziel ohne Ziel im Vertrag: bringt und kostet nichts, zählt nirgends mit. */
  ohneWirkung: boolean;
  ist: string;
  soll: string;
  plus: number;
  minus: number;
  rewardCash: number;
  laufzeitText: string;
  mehrjaehrig: boolean;
  neu: boolean;
  ersetzt: { label: string; weil: string } | null;
  tauschbar: boolean;
  quelle: string;
  /** Freiwilliges Zusatzziel (herabgestuftes Rang-Ziel): verfehlen kostet nichts. */
  freiwillig: boolean;
  /** Was die Spalte „Was noch fehlt“ zeigt. */
  art: "rang" | "zaehler" | "halten" | "laufzeit" | "sonst";
  /** Rang-Ziele (Rang 1 ist der beste): heutiger Platz (null = noch keiner), Zielplatz, Zahl der Plätze. */
  rang: { ist: number | null; soll: number; von: number } | null;
  zaehler: { ist: number; soll: number } | null;
  /** Vertrauen nach Fall statt „erfüllt / verfehlt“ (Saisonziel nach Platz, Lieblingsspieler nach Halten). */
  stufen: Array<{ wort: string; delta: number }> | null;
  /** Gebuchte Wirkung je Ausgang am Saisonende: alles verfehlt, alles wie heute, alles erfüllt. */
  szenario: { verfehlt: number; heute: number; erfuellt: number };
  /** Was davon heute schon im Vertrauen steckt. */
  gebucht: number;
};

export type OfficeRang = { rang: number; von: number };

export type OfficeSpielerZeile = {
  playerId: string;
  name: string;
  portrait: string | null;
  className: string;
  farbe: "red" | "green" | "blue" | "yellow" | null;
  gesamt: number | null;
  moral: number | null;
  gehaltSaison: number;
  gehaltSpieltag: number;
  vertragBisSaison: number | null;
  auslaufend: boolean;
  liebling: boolean;
  treueKosten: number;
  treueMoral: number;
};

export type OfficeModell = {
  /** Neuzugänge dieser Saison (wie die Transfer-Bilanz sie zählt). */
  neuzugaenge: number;
  teamId: string;
  teamName: string;
  saisonNummer: number;
  spieltag: number;
  spieltageGesamt: number;
  kasse: number;
  vertrauen: number | null;
  stand: VorstandBudgetStand;
  imFenster: boolean;
  charakter: GespraechCharakter;
  sparneigung: number;
  stufen: Array<{ ab: string; anteil: number; aktiv: boolean }>;
  /** Rohe Stufentabelle (Stempel `notReserve`: neue Quoten). */
  stufenTabelle: ReadonlyArray<{ stufe: VorstandStufe; abVertrauen: number; anteil: number }>;
  ziele: OfficeZiel[];
  widerspruch: WiderspruchsErgebnis;
  verworfen: Array<{ ersetztDurch: string; label: string; weil: string }>;
  liebling: null | {
    playerId: string;
    name: string;
    pp: number;
    quelle: "vorsaison" | "aktuell" | "marktwert";
    imKader: boolean;
    freigegeben: boolean;
    /** Für Anrede und Fürwörter (`lib/text/pronomen`). */
    geschlecht: string | null;
    portrait: string | null;
    className: string | null;
    vertragBisSaison: number | null;
    /** Regel „neu“ (Lieblingsspieler-Karte): Rasse, Gehalt je Saison und Spieltag, Marktwert. */
    rasse: string | null;
    gehaltSaison: number | null;
    gehaltSpieltag: number | null;
    marktwert: number | null;
    /** Verlängern-Ziel (Stempel `lieblingZiel`): Vertragslage; `null` in der alten Regel oder wenn der Spieler weg ist. */
    vertrag: LieblingVertrag | null;
  };
  vertraege: { grenze: number; kader: number; balken: Array<{ saison: number; n: number; ueber: boolean }> } | null;
  /** Wo das Vertrauen am Saisonende landet, je nach Ausgang der Ziele (gleiche Summe wie das laufende Vertrauen, `calculateBoardConfidence`). */
  hochrechnung: { verfehlt: number; heute: number; erfuellt: number; zielGeld: number; erfuelltZahl: number; gesamt: number };
  raenge: { vertrauen: OfficeRang | null; gehaltskosten: OfficeRang | null; kasse: OfficeRang | null };
  gespraech: VorstandGespraechZustand & { frei: number };
  praemien: { plan: VorstandPraemienPlan; vorschau: PraemienVorschau; spieler: OfficeSpielerZeile[] };
};

const FARBE_NACH_KLASSE: Record<string, OfficeSpielerZeile["farbe"]> = {
  berserker: "red",
  warlord: "red",
  tank: "red",
  sprinter: "green",
  rogue: "green",
  charger: "green",
  mage: "blue",
  overseer: "blue",
  templar: "blue",
  bard: "yellow",
  hero: "yellow",
  badass: "yellow",
  tactician: "yellow",
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

function wert(v: unknown): string {
  if (v == null) return "—";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(r1(v)).replace(".", ",");
  if (typeof v === "boolean") return v ? "ja" : "nein";
  return String(v);
}

function alsEntwurf(z: TeamSeasonObjectiveRecord): ZielEntwurf {
  return {
    objectiveId: z.objectiveId,
    category: z.category,
    label: z.label,
    targetValue: z.targetValue,
    currentValue: z.currentValue,
    status: z.status,
    source: z.source,
  };
}

function rangVon(werte: Array<{ teamId: string; v: number }>, teamId: string, kleinerIstBesser: boolean): OfficeRang | null {
  const eigene = werte.find((w) => w.teamId === teamId);
  if (!eigene) return null;
  const besser = werte.filter((w) => w.teamId !== teamId && (kleinerIstBesser ? w.v < eigene.v : w.v > eigene.v)).length;
  return { rang: besser + 1, von: werte.length };
}

/** Aus den Ziel-Feldern des Spiels die Form der Anzeige lesen. */
function zielForm(o: TeamSeasonObjectiveRecord, ligaGroesse: number): Pick<OfficeZiel, "art" | "rang" | "zaehler"> {
  const zahlAus = (v: unknown) => {
    const m = /\d+/.exec(String(v ?? ""));
    return m ? Number(m[0]) : null;
  };
  if (o.objectiveId === LIEBLING_ZIEL_ID) return { art: "halten", rang: null, zaehler: null };
  if (o.objectiveId === VERTRAGSLAUFZEIT_ZIEL_ID) return { art: "laufzeit", rang: null, zaehler: null };
  if (/^(expectation-rank|sport-rank-\d+|sport-axis-rank-|finance-salary-ratio|roster-form-color-cover)/.test(o.objectiveId)) {
    const soll = zahlAus(o.targetValue);
    const ist = typeof o.currentValue === "number" ? o.currentValue : null;
    const von = Number(/#\d+\/(\d+)/.exec(o.detail ?? "")?.[1] ?? NaN) || ligaGroesse;
    if (soll != null && (o.currentValue == null || ist != null || o.currentValue === "offen")) return { art: "rang", rang: { ist, soll, von }, zaehler: null };
  }
  const zaehler = /^(\d+)\/(\d+)/.exec(String(o.currentValue ?? ""));
  // Pool-Ziele zeigen auch groessere Zaehler (Balken statt Kaestchen).
  if (zaehler && (Number(zaehler[2]) <= 10 || o.objectiveId.startsWith("pool-"))) return { art: "zaehler", rang: null, zaehler: { ist: Number(zaehler[1]), soll: Number(zaehler[2]) } };
  return { art: "sonst", rang: null, zaehler: null };
}

export function buildOfficeModell(gameState: GameState, teamId: string): OfficeModell | null {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return null;
  const stand = berechneAnzeigeBudgetStand(gameState, teamId);
  const { charakter, sparneigung } = gespraechCharakter(gameState, teamId);
  const nr = saisonNr(gameState) ?? 1;
  const overview = buildTeamObjectiveOverview(gameState);
  const alle = overview.objectives.filter((o) => o.teamId === teamId && o.seasonId === gameState.season.id);
  // Die Transfer-Bilanz (07.12.) ist kein Ziel der Liste, sondern hat ihren eigenen Reiter; ihre gebuchte Wirkung zaehlt unten in die Hochrechnung.
  const sichtbar = alle.filter((o) => !/sponsor_v2/.test(o.source ?? "") && !o.objectiveId.startsWith("sponsor-") && !istTransferBilanzZiel(o.objectiveId));
  const neuIds = new Set(["board-lieblingsspieler", "board-vertragslaufzeiten", "vorstand-gespraech-zielhoch", "vorstand-gespraech-binden", "vorstand-gespraech-vertrauen", "vorstand-gespraech-einfrieren", "vorstand-gespraech-zusatz"]);
  const tauschFenster = zielTauschZeitfenster(gameState);
  const ligaGroesse = (() => {
    const split = isLeagueSplitActive(gameState);
    const tier = split ? getLeagueOf(gameState, teamId) : null;
    return gameState.teams.filter((t) => !tier || getLeagueOf(gameState, t.teamId) === tier).length;
  })();
  const zusatzZielId = lesVorstandGespraech(gameState, teamId).zusagen.find((z) => z.art === "zusatz")?.zielId;
  // Der volle Lohn haengt am uebernommenen Ziel; solange es offen ist, steht er nicht im Eintrag.
  const zusatzBasis = zusatzZielId ? alle.find((o) => o.objectiveId === zusatzZielId) : undefined;
  const zusatzLohn = zusatzZielId ? zusatzZielLohn(zusatzBasis ?? { objectiveId: zusatzZielId, status: "open" }) : null;
  const ziele: OfficeZiel[] = sichtbar.map((o) => {
    const laufzeit = o.laufzeit;
    const mehrjaehrig = Boolean(laufzeit && laufzeit.bisSaisonNr > laufzeit.vonSaisonNr);
    const delta = o.boardConfidenceDelta ?? 0;
    const kurs = berechneZielKurs(gameState, o);
    // Plus/Minus: was bei Erfuellung bzw. Verfehlen gebucht wuerde. Ist der Status entschieden, steht dort der Beleg.
    // Endgültig verfehlt erst, wenn es rechnerisch nicht mehr erreichbar ist: „verfehlt“ mitten in der Saison ist nur der heutige Stand.
    const anzeigeStatus = kursZuStatus(kurs.kurs);
    // Das Verlängern-Ziel ist erst mit der Unterschrift auf Kurs.
    const unterschriftFehlt = o.objectiveId === LIEBLING_ZIEL_ID && anzeigeStatus === "open" && lieblingZielNeuFuer(gameState);
    const aufKurs = (anzeigeStatus === "completed" || anzeigeStatus === "open") && !unterschriftFehlt;
    const gebucht = zaehltInsLaufendeVertrauen(o.objectiveId) ? delta : 0;
    const tabelle = zielVertrauen(o.objectiveId);
    const form = zielForm(o, ligaGroesse);
    const freiwillig = Boolean(o.optional);
    // Gehaltsbudget einfrieren bucht beim Halten nichts, nur der Bruch kostet.
    const erfuelltWert = o.objectiveId === "vorstand-gespraech-einfrieren" ? 0 : o.objectiveId === GESPRAECH_ZUSATZ_ID && zusatzLohn != null ? zusatzLohn : tabelle ? tabelle.erfuellt : delta > 0 ? delta : 0.3;
    // Eine gehaltene Ruecklage kann man nicht brechen: verfehlt kostet nichts.
    const verfehltWert = freiwillig || o.objectiveId === "vorstand-budget-ruecklage-voll" ? 0 : o.objectiveId === GESPRAECH_ZUSATZ_ID ? ZUSATZZIEL_VERFEHLT_VERTRAUEN : tabelle ? tabelle.verfehlt : Math.min(0, delta) || -0.3;
    const ohneWirkung = zielPoolKeyVon(o) === "sponsor" && o.currentValue === SPONSOR_ZIEL_OHNE_STAND;
    let szenario = {
      verfehlt: verfehltWert,
      // „Bleibt es wie heute“: was auf Kurs ist, zählt als erfüllt; sonst, was der heutige Stand bucht.
      heute: aufKurs ? erfuelltWert : gebucht,
      erfuellt: erfuelltWert,
    };
    let stufen: OfficeZiel["stufen"] = null;
    if (o.objectiveId === "expectation-rank" && form.rang) {
      const erwartet = Number(/#(\d+)\//.exec(o.detail ?? "")?.[1] ?? NaN);
      if (Number.isFinite(erwartet)) {
        const { ist, soll, von } = form.rang;
        const bei = (platz: number) => erwartungsVertrauen(erwartet, platz);
        szenario = { verfehlt: bei(von), heute: ist == null ? gebucht : bei(ist), erfuellt: bei(soll) };
        // Ziel, heutiger Platz, letzter Platz: die drei Werte aus derselben Rechnung wie die Buchung.
        const plaetze = [soll, ...(ist != null && ist !== soll && ist !== von ? [ist] : []), von];
        stufen = plaetze.map((p) => ({ wort: `Platz ${p}`, delta: bei(p) }));
      }
    } else if (o.objectiveId === LIEBLING_ZIEL_ID) {
      // Halten allein bucht nichts: nur Verlängern und Verkaufen bewegen das Vertrauen.
      szenario = { verfehlt: LIEBLING_VERKAUF_VERTRAUEN, heute: gebucht, erfuellt: Math.max(gebucht, LIEBLING_VERLAENGERUNG_VERTRAUEN) };
      const id = typeof o.targetValue === "string" ? o.targetValue : null;
      const vertrag = id && lieblingZielNeuFuer(gameState) ? lieblingVertrag(gameState, teamId, id, verlaengertDieseSaison(gameState, teamId, id)) : null;
      stufen = [
        { wort: "Verlängern", delta: LIEBLING_VERLAENGERUNG_VERTRAUEN },
        vertrag?.auslaufenKostet ? { wort: "Auslaufen", delta: LIEBLING_VERKAUF_VERTRAUEN } : { wort: lieblingZielNeuFuer(gameState) ? "Offen" : "Halten", delta: 0 },
        { wort: "Verkaufen", delta: LIEBLING_VERKAUF_VERTRAUEN },
      ];
    } else if (o.objectiveId === GESPRAECH_VERTRAUEN_ID) {
      szenario = { verfehlt: delta, heute: delta, erfuellt: delta };
    }
    if (ohneWirkung) szenario = { verfehlt: 0, heute: 0, erfuellt: 0 };
    return {
      id: o.objectiveId,
      ohneWirkung,
      bereich: bereichDesZiels(o),
      bereichText: zielPoolGruppenText(o),
      label: o.label,
      detail: o.detail ?? null,
      hinweis: o.actionHint ?? null,
      tipp: o.poolTipp ?? null,
      status: o.status,
      anzeigeStatus,
      unterschriftFehlt,
      kursGrund: kurs.begruendung,
      lageText: o.objectiveId.startsWith("pool-") && anzeigeStatus !== "completed" && anzeigeStatus !== "failed" ? kurs.label : null,
      lageSchlecht: Boolean(kurs.schlecht),
      ist: wert(o.currentValue),
      // Ohne Liga-Werte (vor dem Draft hat niemand Gehalt) ist der Zielrang der Gehaltsquote nur ein Platzhalter "1".
      soll: wert(o.objectiveId === "finance-salary-ratio" && o.currentValue == null ? null : o.targetValue),
      plus: ohneWirkung ? 0 : r2(anzeigeStatus === "failed" || o.objectiveId === GESPRAECH_VERTRAUEN_ID ? 0 : erfuelltWert),
      minus: ohneWirkung ? 0 : r2(Math.abs(verfehltWert)),
      freiwillig,
      art: form.art,
      rang: form.rang,
      zaehler: form.zaehler,
      stufen,
      szenario,
      gebucht,
      rewardCash: o.rewardCash ?? 0,
      laufzeitText: laufzeit
        ? laufzeit.bisSaisonNr > laufzeit.vonSaisonNr
          ? `bis Ende Saison ${laufzeit.bisSaisonNr}`
          : "diese Saison"
        : "diese Saison",
      mehrjaehrig,
      neu: neuIds.has(o.objectiveId),
      ersetzt: o.ersetzt ?? null,
      tauschbar: tauschFenster.erlaubt && istZielTauschbar(o),
      quelle: o.source ?? "",
    };
  });
  // VORSTAND_ZIEL_POOL: „Alle erfüllt“ rechnet je Ziel mindestens mit dem heutigen Stand (wer das Saisonziel übertrifft, sieht das dort).
  if (vorstandZielPoolAktivFuer(gameState)) for (const z of ziele) z.szenario = { ...z.szenario, erfuellt: Math.max(z.szenario.erfuellt, z.szenario.heute) };
  // Reihenfolge: verbindlich zuerst (Sport), dann Finanzen, Kader, Kabine; Zusagen/Vorstand zuletzt.
  const reihenfolge: Record<ZielBereich, number> = { sport: 0, finanzen: 1, kader: 2, kabine: 3 };
  ziele.sort((a, b) => reihenfolge[a.bereich] - reihenfolge[b.bereich]);

  const entwuerfe = sichtbar.map(alsEntwurf);
  const widerspruch = pruefeZielSatz(entwuerfe, { kaderUnterSoll: kaderUnterSoll(gameState, teamId) });
  const verworfen = sichtbar.filter((o) => o.ersetzt).map((o) => ({ ersetztDurch: o.label, label: o.ersetzt!.label, weil: o.ersetzt!.weil }));

  // Lieblingsspieler.
  const l = lieblingFuerSaison(gameState, teamId);
  const byId = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
  const gespr = lesVorstandGespraech(gameState, teamId);
  let liebling: OfficeModell["liebling"] = null;
  if (l) {
    const roster = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === l.playerId);
    const p = byId.get(l.playerId);
    liebling = {
      playerId: l.playerId,
      name: l.playerName,
      pp: l.pp,
      quelle: l.quelle,
      imKader: Boolean(roster),
      freigegeben: gespr.lieblingFreigegeben,
      geschlecht: p?.gender ?? null,
      portrait: p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null,
      className: p?.className ?? null,
      vertragBisSaison: roster ? vertragsEndSaison(gameState, roster) : null,
      rasse: p?.race ?? null,
      gehaltSaison: roster ? r2(roster.salary ?? 0) : null,
      gehaltSpieltag: roster ? r2((roster.salary ?? 0) / Math.max(1, gameState.season.matchdayIds?.length ?? 20)) : null,
      marktwert: p ? (marktwertUeberschreibung(gameState, p) ?? p.marketValue ?? p.displayMarketValue ?? null) : null,
      vertrag: lieblingZielNeuFuer(gameState) ? lieblingVertrag(gameState, teamId, l.playerId, verlaengertDieseSaison(gameState, teamId, l.playerId)) : null,
    };
  }

  // Vertragsenden.
  let vertraege: OfficeModell["vertraege"] = null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).length;
  if (kader > 0) {
    const proEnde = zaehleVertraegeProEndsaison(gameState, teamId);
    const grenze = vertragslaufzeitGrenze(kader);
    const balken = [nr, nr + 1, nr + 2].map((s) => ({ saison: s, n: proEnde.get(s) ?? 0, ueber: (proEnde.get(s) ?? 0) > grenze }));
    vertraege = { grenze, kader, balken };
  }

  // Hochrechnung der Abrechnung am Saisonende. Das laufende Vertrauen ist „Grundwert + heutige Wirkungen der Ziele“
  // (`calculateBoardConfidence`); am Saisonende stehen statt der heutigen die endgültigen Wirkungen darin.
  const vertrauenLaufend = overview.boardConfidence[teamId]?.value ?? stand.vertrauen ?? 5;
  const grundwert = vertrauenLaufend - ziele.reduce((a, z) => a + z.gebucht, 0);
  const amEnde = (wahl: "verfehlt" | "heute" | "erfuellt") =>
    Math.min(10, Math.max(1, Math.round((grundwert + ziele.reduce((a, z) => a + z.szenario[wahl], 0)) * 10) / 10));
  const geschafft = sichtbar.filter((o) => {
    const z = ziele.find((x) => x.id === o.objectiveId);
    return !z?.ohneWirkung && (z?.anzeigeStatus === "completed" || z?.anzeigeStatus === "open");
  });
  const hochrechnung: OfficeModell["hochrechnung"] = {
    verfehlt: amEnde("verfehlt"),
    heute: amEnde("heute"),
    erfuellt: amEnde("erfuellt"),
    zielGeld: r2(geschafft.reduce((a, o) => a + (o.rewardCash ?? 0), 0)),
    erfuelltZahl: geschafft.length,
    gesamt: ziele.filter((z) => !z.ohneWirkung).length,
  };

  // Raenge in der eigenen Liga (Rang 1 ist immer der beste; Kosten: das guenstigste Team).
  const split = isLeagueSplitActive(gameState);
  const tier = split ? getLeagueOf(gameState, teamId) : null;
  const liga = gameState.teams.filter((t) => !tier || getLeagueOf(gameState, t.teamId) === tier);
  const gehaltByTeam = new Map<string, number>();
  for (const r of gameState.rosters) gehaltByTeam.set(r.teamId, (gehaltByTeam.get(r.teamId) ?? 0) + (r.salary ?? 0));
  // Im Browser sind fremde Kassen nur Stufen: Der Kassenrang kommt dann vom Server, und fremdes Vertrauen ist der gespeicherte
  // Serverstand (der Browser würde es aus den Stufen anders rechnen).
  const exakt = gameState.nebelKasse?.raenge?.[teamId];
  const raenge: OfficeModell["raenge"] = {
    vertrauen: rangVon(
      liga.map((t) => ({
        teamId: t.teamId,
        v: (t.teamId !== teamId && exakt ? gameState.seasonState.boardConfidence?.[t.teamId]?.value : null) ?? overview.boardConfidence[t.teamId]?.value ?? 5,
      })),
      teamId,
      false,
    ),
    gehaltskosten: rangVon(liga.map((t) => ({ teamId: t.teamId, v: gehaltByTeam.get(t.teamId) ?? 0 })), teamId, true),
    kasse: rangVon(liga.map((t) => ({ teamId: t.teamId, v: t.cash ?? 0 })), teamId, false),
  };
  if (exakt && raenge.kasse) raenge.kasse.rang = exakt.kasse;

  // Praemien.
  const plan = lesPraemienPlan(gameState, teamId);
  const vorschau = vorschauPraemien(gameState, teamId, plan);
  const moralByPlayer = new Map((gameState.playerMoraleState ?? []).filter((m) => m.teamId === teamId).map((m) => [m.playerId, m.morale] as const));
  const treue = TREUE_STUFEN[plan.treueStufe]!;
  const spieler: OfficeSpielerZeile[] = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => {
      const p = byId.get(r.playerId);
      const klasse = (p?.className ?? "").toLowerCase();
      const rest = restlaufzeit(r, gameState);
      return {
        playerId: r.playerId,
        name: p?.name ?? r.playerId,
        portrait: p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null,
        className: p?.className ?? "",
        farbe: FARBE_NACH_KLASSE[klasse] ?? null,
        gesamt: p?.ovr ?? p?.rating ?? null,
        moral: moralByPlayer.get(r.playerId) ?? null,
        gehaltSaison: r2(r.salary ?? 0),
        gehaltSpieltag: r2((r.salary ?? 0) / Math.max(1, gameState.season.matchdayIds?.length ?? 20)),
        vertragBisSaison: vertragsEndSaison(gameState, r),
        auslaufend: rest <= 1,
        liebling: liebling?.playerId === r.playerId,
        treueKosten: r2((r.salary ?? 0) * treue.anteil),
        treueMoral: treue.moral,
      };
    })
    .sort((a, b) => (b.gesamt ?? 0) - (a.gesamt ?? 0));

  const spieltag = (gameState.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === gameState.season.id).length;
  return {
    teamId,
    teamName: team.name,
    neuzugaenge: neuzugaengeVon(gameState, teamId).length,
    saisonNummer: nr,
    spieltag,
    spieltageGesamt: gameState.season.matchdayIds?.length ?? 0,
    kasse: team.cash ?? 0,
    vertrauen: stand.vertrauen ?? overview.boardConfidence[teamId]?.value ?? null,
    stand,
    imFenster: evaluateGamePhaseAction(gameState, "credit_borrow").allowed,
    charakter,
    sparneigung,
    stufenTabelle: vorstandStufenFuer(gameState),
    stufen: vorstandStufenFuer(gameState).map((s) => ({
      // Unterste Stufe hat keine Untergrenze (-Infinity): „darunter“ statt leerem Text (Sichtung 20.12.).
      ab: Number.isFinite(s.abVertrauen) ? String(s.abVertrauen).replace(".", ",") : "darunter",
      anteil: s.anteil,
      aktiv: Math.abs(s.anteil - stand.anteil) < 1e-9,
    })),
    ziele,
    widerspruch,
    verworfen,
    liebling,
    vertraege,
    hochrechnung,
    raenge,
    gespraech: { ...gespr, frei: gespraecheFrei(gameState, teamId) },
    praemien: { plan, vorschau, spieler },
  };
}

export { SIEG_STUFEN, TREUE_STUFEN };
