"use client";

import { SpielerHintergrund } from "@/app/foundation/shared/SpielerHintergrund";
import { ZweiJaKasten } from "@/app/foundation/transfermarkt-modern/ZweiJaKasten";
import type { ZweiJaAnzeige } from "@/lib/wechsel/zwei-ja-spielstand";
import { abstiegsKlauselFuer } from "@/lib/resolve/abstiegs-klausel";
import { abstiegsKlauselSatz, bewegungSteht, gehaltBeiAbstieg } from "@/lib/contracts/abstiegs-klausel";
import { lageSatz, leistungsGehaltLageFuer } from "@/lib/contracts/leistungs-gehalt";
import type { AbschlussAnsicht } from "@/lib/market/abschluss-ansicht";
import { AbschlussKarteLaden, type AbschlussKontext } from "@/app/foundation/abschluss/AbschlussKarte";
import type { ZusageVertrag } from "@/lib/market/kauf-zusage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HandgeldExtra } from "./HandgeldExtra";
import { VertragsPunkteFeld } from "./VertragsPunkteFeld";
import type { VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";

import type { ContractShape, GameState } from "@/lib/data/olyDataTypes";
import { formatNegotiationSignalLabel } from "@/lib/foundation/tabs/foundation-format-render-helpers";
import { CONTRACT_SHAPE_LABELS } from "@/lib/foundation/contract-shape-label";
import type { ContractNegotiationPreview } from "@/lib/market/contract-negotiation-preview";
import type { ReactNode } from "react";
import type { DraftSteckbrief, TransfermarktBuyPreview } from "@/lib/market/transfermarkt-buy-service";
import type { RangWirkung } from "@/lib/market/transfermarkt-kaderstaerke";
import { istVorstandFreigabeGrund, marktGrundText } from "@/lib/market/transfermarkt-gruende";
import type { GeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { tischBudget, type TopfVorherNachher } from "@/lib/market/tisch-budget";
import { draftKasseHover, draftKasseSatz } from "@/lib/finance/draft-kassen-anzeige";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { formatMarketPreviewError, lookupRoomWriteErrorMessage } from "@/lib/room/parse-room-write-context";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";

import { betragC, begrenze, de, jeSpieltag, rangText } from "./tm-format";
import { postJson, schreibKontext } from "./tm-daten";
import { absageSignal, verhandlungsSchritt } from "./verhandlung-kern";
import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import type { KlauselZeile } from "@/lib/marketing/marketing-klausel";
import type { Werbeklausel } from "@/lib/marketing/marketing-modell";
import { TalentReifeHinweis } from "@/app/foundation/shared/TalentReifeHinweis";
import SpielerBildUndFigur from "@/app/foundation/shared/SpielerBildUndFigur";
import WerbeklauselBlock, { WerbesatzAnzeige } from "./WerbeklauselBlock";
import GehaltsVerlauf, { type VerlaufLinie } from "./GehaltsVerlauf";
import KaderraengeAlle from "./KaderraengeAlle";
import { ausstiegsKosten, gehaltsVerlauf } from "@/lib/market/tisch-gehaltsverlauf";
import { zusageFensterLage } from "@/lib/market/kauf-zusage";
import { apronPrognoseFuer } from "@/lib/market/apron-prognose";
import { gehaltsWunschFuer } from "@/lib/finance/liga-geld";
import LeistungsSpalte from "./LeistungsSpalte";
import type { VertragswertAnzeige } from "@/lib/contracts/vertragswert-spielstand";
import type { VerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";
import { APRON_ZONE_TEXT } from "@/lib/market/apron-anzeige";
import { handgeldHoverText } from "@/lib/contracts/handgeld";
import ApronHinweis from "@/app/foundation/shared/ApronHinweis";
import { bewerteLaufzeit, laufzeitForderungSatz, type LaufzeitBewertung } from "@/lib/contracts/laufzeit-forderung";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { pronomen } from "@/lib/text/pronomen";
import { kaestchenKlasseFuerStufe } from "@/lib/foundation/stufen-farbe";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { angebotAmTisch } from "./tisch-angebot";
import { bisEinschlText, laufzeitAuswahlText, laufzeitKlammerText, neuerVertragEndSaison } from "@/lib/contracts/vertragsende";
import { IN_SAISON_MINDEST_LAUFZEIT } from "@/lib/contracts/verlaengerung-in-saison";
import { standGrundlageKennung } from "@/lib/persistence/stand-delta/client";
import { SpielerLink } from "@/components/foundation/broadcast";

/**
 * VERHANDLUNGSTISCH (Mockup 18.11.): EIN Dialog für Kauf und Verlängerung. Drei Spalten — der Spieler und warum er so
 * reagiert, mein Angebot, was der Deal mit meinem Geld macht. Zwei Schritte wie bisher: verhandeln, dann abschließen.
 *
 * Die Verhandlung selbst ist NICHT neu: Vorschau und Abschluss laufen über `/api/transfermarkt/buy` (Kauf) bzw.
 * `/api/contracts/renewal` (Verlängerung), das Verdikt (Zusage / Gegenangebot / Absage) kommt serverseitig aus
 * `buildContractNegotiationPreview`; der Dialog liest es nur und schreibt das Verhandlungsgedächtnis wie die alte Seite.
 */

export type TischModus = "kauf" | "verl";

export type TischProps = {
  modus: TischModus;
  saveId: string;
  seasonId: string;
  teamId: string;
  teamName: string;
  source: "sqlite" | "prisma";
  controlMode: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  playerId: string;
  /** Team-Fit zum eigenen Kader (Zahl) und Mercenary-Ausnahme; wirkt auf Wechselwille und Forderung. */
  fit?: number | null;
  mercenary?: boolean;
  name: string;
  /** `player.gender` für sein/ihr, er/sie in den Texten. */
  geschlecht?: string | null;
  klasse: string;
  rasse: string;
  /** Porträt UND Figur stehen immer im Kopf (Chris 29.11.); die Figur kommt über `playerId`, fehlt sie, steht ein Platzhalter. */
  bildUrl: string | null;
  kulisseUrl: string | null;
  disziplinName: string;
  /** Zeile unter dem Namen, z. B. „Eignung ~72 in Hockey · ≈ 3,1 PP". */
  eignungText: ReactNode;
  /** POW/SPE/MEN/SOC als Spanne wie in der Liste (Chris, 02.01.), Farbklasse schon gerechnet. */
  achsen?: ReadonlyArray<{ label: string; anzeige: string | null; exakt: boolean; stufe?: string }> | null;
  wirkungen: RangWirkung[];
  /** Verlängerung: Kaderränge ohne ihn (Mockup „Kaderstärke: Rang, wenn er geht“), dieselbe Rechnung wie der Reiter „Verkauf“. */
  raengeWennErGeht?: RangWirkung[] | null;
  /** Verlängerung (Mockup): erwartete PP je Einsatz in seiner besten Disziplin, aus der Eignung (`erwartetePp`, Näherung „≈“). */
  erwartetePp?: { disziplinName: string; eignung: number; pp: number } | null;
  disziplinNamen: Record<string, string>;
  cash: number | null;
  teamGehalt: number | null;
  kader: number | null;
  kaderMin: number | null;
  /** Aktuelles Gehalt (nur Verlängerung). */
  aktuellesGehalt?: number | null;
  /**
   * Regel `vereinslosSofort` (nur Kauf, nur Vertragslose bei geschlossenem Fenster): Wahl „Sofort“ oder „zum nächsten Fenster“. `null` = keine Wahl.
   * `onVormerken` gibt bei Fehlschlag den Text zurück, sonst `null`.
   */
  sofort?: {
    abSpieltag: number | null;
    /** Spieltage, für die er diese Saison noch bezahlt wird, und wie viele die Saison hat. */
    spieltageRest: number;
    spieltageGesamt: number;
    vormerkFenster: string | null;
    onVormerken: () => Promise<string | null>;
  } | null;
  /**
   * KAUF_ZUSAGE (nur Kauf, nur Vertragslose bei geschlossenem Fenster): man verhandelt ganz normal, mit dem Abschluss steht die Einigung und er
   * kommt im nächsten Fenster. `onZusagen` gibt bei Fehlschlag den Text zurück, sonst `null`.
   */
  fenster?: {
    /** „Er kommt zur Saisonmitte, nach Spieltag 10.“ */
    satz: string;
    onZusagen: (vertrag: ZusageVertrag) => Promise<string | null>;
  } | null;
  /**
   * ABSCHLUSS_BESTAETIGUNG (nur Kauf): nach der Einigung kommt „X hat zugestimmt“ mit „Akzeptieren“ und „Abbrechen“; erst dann ist er fest.
   * `offen`: er hat schon zugestimmt und wartet. `onZugestimmt` gibt bei Fehlschlag den Text zurück, sonst `null`.
   */
  abschluss?: {
    kontext: AbschlussKontext;
    offen: boolean;
    onZugestimmt: (vertrag: ZusageVertrag, wann: "sofort" | "fenster") => Promise<string | null>;
    onFertig: (ergebnis: "akzeptiert" | "abgebrochen", ansicht: AbschlussAnsicht) => void;
  } | null;
  /**
   * DRAFT_VERHANDLUNG (nur Kauf): der Tisch ist der Draft-Pick. Nach einer Absage holt er die Vorschau neu (Sperre bis zum naechsten
   * eigenen Pick, hoehere Forderung), und die Beschriftungen sprechen vom Pick.
   */
  draftPick?: boolean;
  /** Im Draft statt der Vorsaisons (die es noch nicht gibt): Steckbrief mit Scout-Note und besten Disziplinen. */
  draftSpalte?: (steckbrief: DraftSteckbrief | null) => ReactNode;
  /** Freigabe-Text, solange die Vorstand-Freigabe nicht gebaut ist. */
  gesperrtGrund: string | null;
  /** Geld & Freigabe (28.11.): Transfer- und Gehaltstopf mit Kaufprüfung und Angleich-Plan; `null` = keine Daten, keine Sperre. */
  geld?: GeldFreigabe | null;
  /** Schreibweg Vorstand (Umschichten) für „Budget angleichen“; derselbe wie auf der Finanzseite. */
  onVorstandAktion?: VorstandAktionFn | null;
  darfVerwalten?: boolean;
  onErstVerkaufen?: () => void;
  /** Verlaengerung: „zum Verkaufswert ziehen lassen“ hat ihn freigegeben (ausgelaufener Vertrag, sofortiger Verkauf). */
  onFreigegeben?: () => Promise<void> | void;
  onSchliessen: () => void;
  onAbgeschlossen: (nachher: {
    gameStateAfter: GameState | null;
    /** Verlaengerung: was WIRKLICH unterschrieben wurde (Vertragsereignis des Servers), fuer die Quittung. */
    vertrag?: { laufzeit: number | null; gehalt: number | null } | null;
  }) => Promise<void> | void;
};

type Verdikt = "accept" | "counter_money" | "counter_conditions" | "reject_lowball" | "reject_not_about_money" | "reject_affront";

export type Stand = {
  /** Das eigene Angebot, mit dem diese Vorschau gerechnet wurde (`null`: ohne, seine Forderung). */
  gesendet?: number | null;
  neg: Partial<ContractNegotiationPreview> & Partial<TransfermarktBuyPreview>;
  canDo: boolean;
  blocking: string[];
  warnings: string[];
  purchasePrice: number | null;
  cashAfter: number | null;
  salaryBefore: number | null;
  salaryAfter: number | null;
  rosterBefore: number | null;
  rosterAfter: number | null;
  confirmToken: string | null;
  /** Werbeklausel (23.11.): Vorschau des Servers; `null`, solange die Regel nicht gilt. */
  klausel: { gewaehlt: Werbeklausel; teamSatz?: boolean; zeilen: KlauselZeile[]; ablehnung: string | null; loyal: boolean } | null;
  /** Gehalt, das unterschrieben wird (verhandeltes Gehalt mit Klausel-Faktor). */
  gehaltK: number | null;
  /** Vertragswert (Stempel `vertragsPlan`): Erwartung im Nebel gestuft, Formkarten-Beitrag — vom Server vergroebert. */
  anzeige: VertragswertAnzeige | null;
  /** Verhandlungsfenster (28.11.): Leistung, Entwicklung, Form/Moral, Verletzungen, Kaderrang — im Nebel vom Server vergroebert. */
  info: VerhandlungsInfo | null;
  /** ZWEI JA (28.12.): was Spieler und Klub sagen. */
  zweiJa?: ZweiJaAnzeige | null;
  /** Nur im Draft: der Steckbrief des Spielers (Server). */
  steckbrief?: DraftSteckbrief | null;
  /** Laufzeit-Forderung (28.11.): Fenster und Bewertung der angebotenen Laufzeit; `null` ohne Regel. */
  laufzeit: LaufzeitBewertung | null;
  /** Nur Verlaengerung: Abgang zum Verkaufswert, falls nicht verlaengert wird. */
  abgang: { verkaufswert: number | null; marktwert: number | null; freigabeMoeglich: boolean } | null;
  /** Nur Verlaengerung: W des Angebots gegen Abgang minus Ersatz (dieselbe Rechnung wie die KI). */
  vwUrteil: { wert: number; abgang: number; lohnt: boolean } | null;
  /** Nur Verlaengerung: hoechste Laufzeit, die die Moral zulaesst (`null` = keine Grenze). */
  moralLimit: number | null;
  /** Nur Verlaengerung: vorzeitig (der Vertrag laeuft noch laenger) — kuerzeste neue Laufzeit. */
  frueh: { mindestLaufzeit: number; endSaisonNummer: number | null } | null;
  /** Nur Verlaengerung mitten in der Saison: ab wann und mit welchem Gehalt je Spieltag. */
  inSaison: { abSpieltag: number; endSaisonNummer?: number | null; endSaisonLabel?: string | null; altesGehaltSaison: number; neuesGehaltSaison: number; altesGehaltProSpieltag: number; neuesGehaltProSpieltag: number } | null;
  /** WECHSELSPERRE (23.12.): Hinweis vor der Unterschrift; nur Verlaengerung. */
  sperreHinweis: string | null;
  wunschHinweis: string | null;
};

type Antwort = {
  art: "ja" | "gegen" | "nein";
  titel: string;
  text: string;
  /** Absage wegen der Laufzeit (28.11.): seine Mindestlaufzeit, die man stattdessen anbieten kann. */
  mindestLaufzeit?: number | null;
  gegenGehalt?: number | null;
  gegenBedingungen?: { contractLength: number; contractShape: ContractShape } | null;
};

/** Hinweise über den Stand unserer eigenen Rechnung oder den Ablauf — kein Deal-Risiko, also nie im Verhandlungsfenster. */
const SUPPRESSED_NEGOTIATION_WARNING_CODES = new Set([
  "market_bracket_factor_preview_pending",
  "preview_only_contract_negotiation",
  "trait_salary_factor_source_missing",
  "confirm_required_before_contract_write",
  "player_returns_to_free_agent_pool",
  "vertragsentscheidung_nachgeholt",
]);

/** EIN Weg vom Server-Code zum Satz: Schreibweg-Fehler (Raum, Phase) zuerst, dann die Verhandlungs-Signale (nie roher Code). */
export function hinweisText(code: string): string {
  return lookupRoomWriteErrorMessage(code) ?? BLOCK_TEXT[code] ?? formatNegotiationSignalLabel(code);
}

function sichtbareHinweise(codes: readonly string[] | null | undefined, max: number, text: (code: string) => string = hinweisText): string[] {
  return Array.from(
    new Set(
      (codes ?? [])
        .filter((code) => !SUPPRESSED_NEGOTIATION_WARNING_CODES.has(code))
        .map((code) => text(code)),
    ),
  ).slice(0, max);
}

const BLOCK_TEXT: Record<string, string> = {
  insufficient_cash: "Die Kasse reicht nicht für diese Ablöse.",
  zwei_ja_spieler_nein: "Er will nicht zu euch.",
  zwei_ja_nogo: "Kartensammler: kostet Zusammenhalt in der Kabine.",
  insufficient_cash_handgeld: "Die Kasse reicht nicht für Ablöse und Handgeld zusammen.",
  roster_full: "Der Kader ist voll.",
  roster_limit_reached: "Der Kader ist voll.",
  spieler_abgesagt: "Die Verhandlung ist geplatzt. Du bleibst am Zug und kannst einen anderen wählen; diesen erst bei deinem nächsten Pick wieder.",
  reserve_fuer_pflichtplaetze: "Das lässt zu wenig Geld für die Pflichtplätze.",
  nicht_am_zug: "Du bist im Draft gerade nicht am Zug.",
};

const FORMEN: ContractShape[] = ["balanced", "front_loaded", "back_loaded"];

/** Fit auf der Farbskala (wie `scoutFitFarbe` in PR #3225): ab +12 blau, ab +6 grün, über −6 gelb, über −12 orange, sonst rot. */
function fitKaestchen(fit: number): string {
  const f = Math.round(fit);
  return kaestchenKlasseFuerStufe(f >= 12 ? 1 : f >= 6 ? 3 : f > -6 ? 4 : f > -12 ? 5 : 7);
}

export function normalisiere(modus: TischModus, antwort: any): Stand | null {
  const summary = antwort?.summary;
  if (!summary) return null;
  if (modus === "kauf") {
    const s = summary as TransfermarktBuyPreview;
    return {
      neg: s,
      canDo: Boolean(s.canBuy),
      blocking: s.blockingReasons ?? [],
      warnings: s.warnings ?? [],
      purchasePrice: s.purchasePrice ?? null,
      cashAfter: s.cashAfter ?? null,
      salaryBefore: s.salaryBefore ?? null,
      salaryAfter: s.salaryAfter ?? null,
      rosterBefore: s.rosterBefore ?? null,
      rosterAfter: s.rosterAfter ?? null,
      confirmToken: null,
      klausel: s.klausel ?? null,
      gehaltK: s.gehaltMitKlausel ?? null,
      anzeige: s.vertragswertAnzeige ?? null,
      info: s.verhandlungsInfo ?? null,
      zweiJa: s.zweiJa ?? null,
      steckbrief: s.draftSteckbrief ?? null,
      laufzeit: s.laufzeitForderung ?? null,
      abgang: null,
      vwUrteil: null,
      moralLimit: null,
      frueh: null,
      inSaison: null,
      sperreHinweis: null,
      wunschHinweis: null,
    };
  }
  const neg = summary.negotiationPreview ?? null;
  if (!neg) return null;
  return {
    neg: { ...neg, vertragsPunkte: summary.vertragsPunkte ?? null },
    canDo: Boolean(summary.ok) && (summary.blockingReasons ?? []).length === 0,
    blocking: summary.blockingReasons ?? [],
    warnings: summary.warnings ?? [],
    purchasePrice: null,
    cashAfter: null,
    salaryBefore: null,
    salaryAfter: null,
    rosterBefore: null,
    rosterAfter: null,
    confirmToken: summary.confirmToken ?? null,
    klausel: summary.klausel ?? null,
    gehaltK: summary.klausel?.gehalt ?? null,
    anzeige: summary.vertragswertAnzeige ?? null,
    info: summary.verhandlungsInfo ?? null,
    zweiJa: summary.zweiJa ?? null,
    laufzeit: neg.laufzeitForderung ?? null,
    abgang: summary.abgang ?? null,
    vwUrteil: summary.vertragswertUrteil ?? null,
    moralLimit: typeof summary.morale?.contractLengthLimit === "number" ? summary.morale.contractLengthLimit : null,
    frueh: summary.fruehVerlaengerung ?? null,
    inSaison: summary.inSaison ?? null,
    sperreHinweis: summary.wechselSperreHinweis ?? null,
    wunschHinweis: summary.wechselWunschHinweis ?? null,
  };
}

const ERWARTUNG_TEXT: Record<"besser" | "gleich" | "schlechter", { zeichen: string; wort: string; farbe: string }> = {
  besser: { zeichen: "▲", wort: "eher besser", farbe: "var(--gut)" },
  gleich: { zeichen: "–", wort: "eher gleich", farbe: "var(--leise)" },
  schlechter: { zeichen: "▼", wort: "eher schlechter", farbe: "var(--warn)" },
};
const FARB_WORT: Record<string, string> = { red: "rot", green: "grün", blue: "blau", yellow: "gelb" };

/** Die Summenzeile eines Topfs: was danach frei ist, oder (wie die Sperre rechnet) was fehlt. */
function TopfSumme({ zeile, testId, darueber = "darüber" }: { zeile: TopfVorherNachher | null; testId: string; darueber?: string }) {
  if (zeile && zeile.fehlt > 0) {
    return <div className="z sum neg" data-testid={testId}><span>Es fehlen</span><b className="t">{betragC(zeile.fehlt)}</b></div>;
  }
  return (
    <div className={`z sum ${zeile && zeile.darueber > 0 ? "neg" : ""}`} data-testid={testId}>
      <span>Danach frei</span>
      <b className="t">{betragC(zeile?.nachher ?? null)}{zeile && zeile.darueber > 0 ? <small>{betragC(zeile.darueber)} {darueber}</small> : null}</b>
    </div>
  );
}

export default function VerhandlungsTisch(props: TischProps) {
  const { modus, saveId, seasonId, teamId, source, controlMode, roomContext, playerId, name } = props;
  const pr = pronomen(props.geschlecht);
  // VK entfaellt (Chris 21.12.): kein Verkaufswert in der Oberflaeche; "ablösefrei" nur, wo der Stempel `vkWeg` die Rechnung stellt.
  const gameState = useFoundationStateOptional()?.gameState ?? null;
  const vkWeg = vkWegAktivFuer(gameState);
  const lage = leistungsGehaltLageFuer(gameState, playerId);
  const [laenge, setLaenge] = useState<number | null>(null);
  const [form, setForm] = useState<ContractShape | null>(null);
  const [gehalt, setGehalt] = useState<number | null>(null);
  // EXTRA-HANDGELD (22.12.): nur beim Kauf; der Server sagt, ob es hier eins gibt (`handgeldAufschlagMoeglich`).
  const [extraHandgeld, setExtraHandgeld] = useState(0);
  // ROLLE & KLAUSELN: `null` = seine Forderung; der Server sagt, ob es hier welche gibt (`neg.vertragsPunkte`).
  const [punkte, setPunkte] = useState<VertragsPunkteWahl | null>(null);
  const [manuell, setManuell] = useState(false);
  // Werbeklausel (23.11.): `null` = noch nicht selbst gewählt (dann gilt Standard bzw. die KI-Wahl des delegierten Bereichs).
  const [klausel, setKlausel] = useState<Werbeklausel | null>(null);
  const [stand, setStand] = useState<Stand | null>(null);
  const [laedt, setLaedt] = useState(true);
  const [fehler, setFehler] = useState<string | null>(null);
  const [antwort, setAntwort] = useState<Antwort | null>(null);
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [nachlauf, setNachlauf] = useState(0);
  // Regel `vereinslosSofort`: beim Abschluss wählt man, ob er jetzt oder erst im nächsten Fenster kommt.
  const [wann, setWann] = useState<"sofort" | "fenster">("sofort");
  const sofort = modus === "kauf" ? (props.sofort ?? null) : null;
  const fenster = modus === "kauf" ? (props.fenster ?? null) : null;
  // Mit Einigung für das Fenster: entweder geht „Sofort“ gar nicht, oder man wählt das Fenster.
  const zusageAktiv = fenster != null && (sofort == null || wann === "fenster");
  const sofortAktiv = sofort != null && !zusageAktiv;
  const abschluss = modus === "kauf" ? (props.abschluss ?? null) : null;
  const [zugestimmt, setZugestimmt] = useState(Boolean(abschluss?.offen));
  const schreibRef = useRef<Promise<unknown> | null>(null);
  const versionRef = useRef(0);

  const kontext = useMemo(() => ({ teamId, controlMode, roomContext }), [teamId, controlMode, roomContext]);

  // 5-Jahres-Vertraege fuer jeden Spieler (Chris 25.11.), keine Sperre nach Rolle oder Rang.
  const maxLaenge = 5;

  // Vorschau (entprellt). Erst ein laufendes Verhandlungs-Schreiben abwarten, sonst fehlt der Vorschau das Gedächtnis.
  useEffect(() => {
    const version = ++versionRef.current;
    const abbruch = new AbortController();
    setLaedt(true);
    const timer = window.setTimeout(async () => {
      try {
        if (schreibRef.current) await schreibRef.current.catch(() => {});
        if (version !== versionRef.current) return;
        // Nur ein selbst gesetztes Angebot geht mit (22.12.): sonst blieb die Forderung einer anderen Laufzeit als „Mein Angebot“ stehen und wurde gebucht.
        const eigenes = manuell ? gehalt : null;
        const koerper =
          modus === "kauf"
            ? schreibKontext(
                {
                  saveId,
                  seasonId,
                  teamId,
                  playerId,
                  ...(laenge != null ? { contractLength: laenge } : {}),
                  ...(form != null ? { contractShape: form } : {}),
                  ...(eigenes != null ? { offeredSalary: eigenes } : {}),
                  ...(klausel != null ? { marketingKlausel: klausel } : {}),
                  ...(extraHandgeld > 0 ? { handgeldAufschlag: extraHandgeld } : {}),
                  vertragsPunkte: punkte,
                  ...(sofortAktiv ? { sofort: true } : {}),
                  ...(zusageAktiv ? { fuerFenster: true } : {}),
                  dryRun: true,
                  source,
                },
                kontext,
              )
            : schreibKontext(
                {
                  saveId,
                  teamId,
                  playerId,
                  action: "renew",
                  // Ohne eigene Wahl entscheidet der Dienst (vorzeitig: mindestens eine Saison mehr als der Rest).
                  ...(laenge != null ? { contractLength: laenge } : {}),
                  contractShape: form ?? "balanced",
                  ...(eigenes != null ? { offeredSalary: eigenes } : {}),
                  ...(klausel != null ? { marketingKlausel: klausel } : {}),
                  vertragsPunkte: punkte,
                  dryRun: true,
                  source,
                },
                kontext,
              );
        const { ok, daten } = await postJson<any>(modus === "kauf" ? "/api/transfermarkt/buy" : "/api/contracts/renewal", koerper, abbruch.signal);
        if (version !== versionRef.current) return;
        const neu = normalisiere(modus, daten);
        setStand(neu ? { ...neu, gesendet: eigenes } : neu);
        if (neu?.neg.contractPreference) {
          const wunsch = neu.neg.contractPreference;
          const ersteLaenge = neu.laufzeit?.wunsch ?? wunsch.idealLength;
          // Mitten in der Saison zählt die laufende mit: seine Wunschlaufzeit 1 wäre nicht unterschreibbar, also nie vorwählen.
          const mindest = neu.frueh?.mindestLaufzeit ?? (modus === "verl" && neu.inSaison ? IN_SAISON_MINDEST_LAUFZEIT : 1);
          if (laenge == null && typeof ersteLaenge === "number") setLaenge(Math.min(maxLaenge, Math.max(mindest, ersteLaenge)));
          if (form == null && wunsch.shapePreference) setForm(wunsch.shapePreference);
        }
        setFehler(!neu && (!ok || daten?.error) ? marktGrundText(daten?.error) ?? "Vorschau konnte nicht geladen werden." : null);
      } catch (e) {
        if (abbruch.signal.aborted) return;
        setFehler("Vorschau konnte nicht geladen werden.");
      } finally {
        if (version === versionRef.current) setLaedt(false);
      }
    }, manuell ? 90 : 40);
    return () => {
      window.clearTimeout(timer);
      abbruch.abort();
    };
    // gehalt bewusst nur nach manuellem Eingriff als Auslöser
  }, [modus, saveId, seasonId, teamId, playerId, laenge, form, klausel, extraHandgeld, punkte, manuell ? gehalt : null, nachlauf, zusageAktiv, source, kontext]); // eslint-disable-line react-hooks/exhaustive-deps

  const neg = stand?.neg ?? {};
  // Der Fit wirkt wirklich auf die Verhandlung (Wechselwille, Forderung): die Punkte stehen im Vorschau-Aufschlüssel `team_fit`.
  const fitPunkte = (neg.negotiationScoreBreakdown ?? []).find((e) => e.key === "team_fit")?.points ?? null;
  const forderung = neg.expectedSalary ?? null;
  const lageBegruendung = lage ? lageSatz(lage, pr, forderung) : null;
  const angebot = angebotAmTisch({ manuell, gehalt, angeboten: neg.offeredSalary ?? null, forderung });
  // Vorzeitig unterschreibt niemand unter dem heutigen Gehalt: steht die Forderung dort, gibt es keinen Laufzeit-Nachlass zu zeigen.
  const amBoden = Boolean(stand?.frueh) && forderung != null && props.aktuellesGehalt != null && Math.abs(forderung - props.aktuellesGehalt) <= 0.02;
  // Im Abstieg verzichtet er vorzeitig fuer die Sicherheit auf Gehalt.
  const verzicht = Boolean(stand?.frueh) && forderung != null && props.aktuellesGehalt != null && forderung < props.aktuellesGehalt - 0.02;
  // Anzeige = Regel (29.11., Fall Akali): „sein Wunsch“ ist die Wunschlaufzeit des Laufzeit-Fensters, nach dem auch „braucht mindestens X“
  // entscheidet — nie die rohe Vorliebe, die unter seiner Mindestlaufzeit liegen kann.
  const wunschLaenge = stand?.laufzeit?.wunsch ?? neg.contractPreference?.idealLength ?? null;
  const wunschForm = neg.contractPreference?.shapePreference ?? null;

  const schreibeErgebnis = useCallback(
    (status: "countered" | "accepted_pending_confirm" | "rejected_bad_experience", extra: string[] = []) => {
      if (modus !== "kauf" || source !== "sqlite" || !stand) return Promise.resolve();
      const schreibt = postJson(
        `/api/singleplayer-state?${new URLSearchParams({ source }).toString()}`,
        schreibKontext(
          { action: "contract-negotiation-outcome", saveId, teamId, summary: stand.neg, status, extraWarnings: extra },
          kontext,
        ),
      ).catch(() => {});
      schreibRef.current = schreibt;
      void schreibt.finally(() => {
        if (schreibRef.current === schreibt) schreibRef.current = null;
      });
      return schreibt;
    },
    [kontext, modus, saveId, source, stand, teamId],
  );

  function verhandeln() {
    if (!stand || beschaeftigt) return;
    // VERSPRECHEN (M8): dem eigenen Spieler liegt jetzt ein Angebot vor, egal wie es ausgeht.
    if (modus === "verl" && source === "sqlite") {
      const vermerk = postJson("/api/contracts/renewal", schreibKontext({ saveId, teamId, playerId, action: "renew", dryRun: true, angebotVorgelegt: true, source }, kontext)).catch(() => {});
      schreibRef.current = vermerk;
      void vermerk.finally(() => {
        if (schreibRef.current === vermerk) schreibRef.current = null;
      });
    }
    const verdikt = (neg.verdict ?? "accept") as Verdikt;
    const lz = stand.laufzeit;
    const schritt = verhandlungsSchritt(verdikt, Boolean(lz?.abgelehnt));
    if (schritt === "absage_laufzeit" && lz) {
      // LAUFZEIT-FORDERUNG (28.11.): mehr als eine Saison unter seiner Mindestlaufzeit — kein Betrag rettet das. Kein Vertrauensbruch:
      // er hat eine Bedingung genannt, keine Zahl abgelehnt.
      setAntwort({
        art: "nein",
        titel: "Absage: zu kurz",
        text: `${name} will mindestens ${laufzeitKlammerText(gameState, lz.mindest)} oder geht.${modus === "verl" && !stand.frueh ? ` Biete die Laufzeit an oder lass ${pr.ihn} ziehen.` : ""}`,
        mindestLaufzeit: lz.mindest,
      });
      return;
    }
    if (schritt === "absage") {
      void schreibeErgebnis("rejected_bad_experience", [absageSignal(verdikt)]).then(() => {
        if (props.draftPick) setNachlauf((n) => n + 1);
      });
      setAntwort({
        art: "nein",
        titel: verdikt === "reject_not_about_money" ? "Absage: am Geld liegt es nicht" : verdikt === "reject_affront" ? "Absage: Rückzieher" : "Angebot abgelehnt",
        text:
          verdikt === "reject_not_about_money"
            ? `${name} will einfach nicht zu ${props.teamName}. Mehr Geld ändert daran nichts.`
            : verdikt === "reject_affront"
              ? `${name} zieht sich zurück: Dein Angebot lag niedriger als zuletzt. Das zählt als Vertrauensbruch.`
              : `${name} lehnt ab. Hebe das Gehalt an oder passe den Vertrag an, dann verhandelt ${pr.er} neu.`,
      });
      return;
    }
    if (schritt === "gegen_gehalt") {
      void schreibeErgebnis("countered").then(() => setNachlauf((n) => n + 1));
      setAntwort({
        art: "gegen",
        titel: neg.concededFromLastCounter ? `${pr.Er} kommt dir entgegen` : "Gegenangebot",
        text: `${name} will eher ${betragC(neg.counterSalary ?? null)} je Saison (${betragC(jeSpieltag(neg.counterSalary ?? null), 2)} je Spieltag).`,
        gegenGehalt: neg.counterSalary ?? null,
      });
      return;
    }
    if (schritt === "gegen_vertrag") {
      void schreibeErgebnis("countered").then(() => setNachlauf((n) => n + 1));
      const b = neg.counterConditions ?? null;
      setAntwort({
        art: "gegen",
        titel: "Beim Gehalt einig, Vertrag noch nicht",
        text: b
          ? `${name} will ${laufzeitKlammerText(gameState, b.contractLength)} und die Form „${CONTRACT_SHAPE_LABELS[b.contractShape]}“.`
          : `${name} will eine andere Laufzeit oder Form.`,
        gegenBedingungen: b,
      });
      return;
    }
    void schreibeErgebnis("accepted_pending_confirm");
    setAntwort({ art: "ja", titel: "Zusage", text: `${name} akzeptiert den Rahmen. Du kannst jetzt abschließen.` });
  }

  function gegenangebotAnnehmen() {
    if (!antwort || antwort.art !== "gegen") return;
    if (antwort.gegenGehalt != null) {
      setGehalt(antwort.gegenGehalt);
      setManuell(true);
    }
    if (antwort.gegenBedingungen) {
      // „Beim Gehalt einig“: das Gehalt bleibt stehen, auch wenn sich mit der Laufzeit seine Forderung verschiebt.
      if (antwort.gegenGehalt == null && angebot != null) {
        setGehalt(angebot);
        setManuell(true);
      }
      setLaenge(antwort.gegenBedingungen.contractLength);
      setForm(antwort.gegenBedingungen.contractShape);
    }
    void schreibeErgebnis("accepted_pending_confirm");
    setAntwort({ art: "ja", titel: "Gegenangebot eingeschlagen", text: `${name} ist einverstanden. Du kannst jetzt abschließen.` });
  }

  /**
   * „ZUM VERKAUFSWERT ZIEHEN LASSEN“ (Chris 28.11.): ist der Vertrag schon ausgelaufen (Saisonende-Fenster), geht er jetzt ueber den
   * bestehenden Freigabe-Weg (`action: "release"`, Verkauf zum Verkaufswert). Laeuft er noch, endet der Vertrag zum Saisonende von selbst
   * (Verkauf am Vertragsende zum Verkaufswert) — dann schliesst das Fenster nur.
   */
  async function ziehenLassen() {
    if (beschaeftigt || modus !== "verl") return;
    if (!stand?.abgang?.freigabeMoeglich) {
      props.onSchliessen();
      return;
    }
    setBeschaeftigt(true);
    setFehler(null);
    try {
      const basis = { saveId, teamId, playerId, action: "release", source };
      const vorschau = await postJson<any>("/api/contracts/renewal", schreibKontext({ ...basis, dryRun: true }, kontext));
      const token = vorschau.daten?.summary?.confirmToken ?? null;
      if (!vorschau.ok || !token || vorschau.daten?.summary?.ok === false) {
        setFehler(hinweisText(vorschau.daten?.summary?.blockingReasons?.[0] ?? vorschau.daten?.error ?? "Freigabe nicht möglich."));
        return;
      }
      const { ok, daten } = await postJson<any>("/api/contracts/renewal", schreibKontext({ ...basis, dryRun: false, confirmToken: token }, kontext));
      if (!ok || !daten?.success) {
        setFehler(hinweisText(daten?.summary?.blockingReasons?.[0] ?? daten?.error ?? "Freigabe nicht möglich."));
        return;
      }
      await (props.onFreigegeben ?? props.onSchliessen)();
    } catch {
      setFehler("Freigabe fehlgeschlagen.");
    } finally {
      setBeschaeftigt(false);
    }
  }

  async function abschliessen() {
    if (!stand || beschaeftigt || antwort?.art !== "ja") return;
    setBeschaeftigt(true);
    setFehler(null);
    try {
      const vertrag: ZusageVertrag = {
        ...(laenge != null ? { contractLength: laenge } : {}),
        ...(form != null ? { contractShape: form } : {}),
        ...(angebot != null ? { offeredSalary: angebot } : {}),
        ...(klausel != null ? { marketingKlausel: klausel } : {}),
        ...(extraHandgeld > 0 ? { handgeldAufschlag: extraHandgeld } : {}),
        vertragsPunkte: punkte,
      };
      if (abschluss) {
        // Die Einigung wird gemerkt (Geld reserviert), gebucht wird erst mit „Akzeptieren“.
        const meldung = await abschluss.onZugestimmt(vertrag, zusageAktiv ? "fenster" : "sofort");
        if (meldung) setFehler(meldung);
        else setZugestimmt(true);
        return;
      }
      if (fenster && zusageAktiv) {
        const meldung = await fenster.onZusagen(vertrag);
        if (meldung) setFehler(meldung);
        else props.onSchliessen();
        return;
      }
      const koerper =
        modus === "kauf"
          ? schreibKontext(
              {
                saveId,
                seasonId,
                teamId,
                playerId,
                ...(laenge != null ? { contractLength: laenge } : {}),
                ...(form != null ? { contractShape: form } : {}),
                ...(angebot != null ? { offeredSalary: angebot } : {}),
                ...(klausel != null ? { marketingKlausel: klausel } : {}),
                ...(extraHandgeld > 0 ? { handgeldAufschlag: extraHandgeld } : {}),
                vertragsPunkte: punkte,
                ...(sofortAktiv ? { sofort: true } : {}),
                dryRun: false,
                source,
                ...(standGrundlageKennung() ? { standDelta: true } : {}),
              },
              kontext,
            )
          : schreibKontext(
              {
                saveId,
                teamId,
                playerId,
                action: "renew",
                contractLength: laenge ?? 2,
                contractShape: form ?? "balanced",
                // Der Bestätigungs-Code gilt für genau die Eingabe der Vorschau: ohne eigenes Angebot auch hier ohne (der Server bucht dann die Forderung).
                ...(stand.gesendet != null ? { offeredSalary: stand.gesendet } : {}),
                ...(klausel != null ? { marketingKlausel: klausel } : {}),
                vertragsPunkte: punkte,
                confirmToken: stand.confirmToken,
                dryRun: false,
                source,
              },
              kontext,
            );
      const { ok, daten } = await postJson<any>(modus === "kauf" ? "/api/transfermarkt/buy" : "/api/contracts/renewal", koerper);
      const ergebnis = normalisiere(modus, daten);
      const gelungen = modus === "kauf" ? Boolean(ergebnis?.canDo) : Boolean(daten?.success);
      if (!ok || daten?.error || !gelungen) {
        setFehler(
          marktGrundText(daten?.error) ??
            marktGrundText(ergebnis?.blocking?.[0]) ??
            (modus === "kauf" ? "Kauf konnte nicht bestätigt werden." : "Verlängerung konnte nicht bestätigt werden."),
        );
        return;
      }
      const ereignis = daten?.summary?.contractEvent ?? null;
      await props.onAbgeschlossen({
        gameStateAfter: (daten?.gameStateAfter as GameState | undefined) ?? null,
        vertrag: ereignis ? { laufzeit: ereignis.newLength ?? null, gehalt: ereignis.newSalary ?? null } : null,
      });
    } catch {
      setFehler("Abschluss fehlgeschlagen.");
    } finally {
      setBeschaeftigt(false);
    }
  }

  async function vormerken() {
    if (!sofort || beschaeftigt) return;
    setBeschaeftigt(true);
    setFehler(null);
    try {
      const meldung = await sofort.onVormerken();
      if (meldung) setFehler(meldung);
      else props.onSchliessen();
    } finally {
      setBeschaeftigt(false);
    }
  }

  // Verlängerung mitten in der Saison: kürzer als zwei Saisons lässt der Dienst nicht zu.
  const mindestLaengeJetzt = stand?.frueh?.mindestLaufzeit ?? (modus === "verl" && stand?.inSaison ? IN_SAISON_MINDEST_LAUFZEIT : 1);
  const chancen = [neg.acceptChance ?? 0, neg.counterChance ?? 0, neg.rejectChance ?? 0];
  const summe = Math.max(1, chancen[0] + chancen[1] + chancen[2]);
  // WERBEKLAUSEL bei der Verlängerung: die Vorschau plant ohne den Klausel-Faktor, gebucht wird mit ihm (die Kauf-Vorschau hat ihn schon drin).
  const standardGehalt = stand?.klausel?.zeilen.find((z) => z.klausel === 0)?.gehalt ?? null;
  const klauselFaktor = modus === "verl" && stand?.gehaltK != null && standardGehalt != null && standardGehalt > 0 ? stand.gehaltK / standardGehalt : 1;
  const rohPlan = neg.yearlySalarySchedule ?? [];
  const plan = klauselFaktor === 1 ? rohPlan : rohPlan.map((j) => ({ ...j, salary: Math.round((j.salary ?? 0) * klauselFaktor * 100) / 100 }));
  const planMax = Math.max(1, ...plan.map((j) => j.salary ?? 0));
  const planGehaelter = plan.map((j) => j.salary ?? 0);
  // Kommt er erst zum Saisonwechsel, beginnt der Vertrag eine Saison später.
  const kommtSpaeter = modus === "kauf" && (zusageAktiv || (sofort?.vormerkFenster != null && wann === "fenster"));
  const neuVersatz = kommtSpaeter && gameState && zusageFensterLage(gameState)?.fenster === "wechsel" ? 1 : 0;
  const ausstieg = gameState && plan.length > 0 ? ausstiegsKosten({ gameState, teamId, plan: planGehaelter, neuzugang: modus === "kauf", neuVersatz }) : null;
  const anzeige = stand?.anzeige ?? null;
  // Freigabe des Vorstands, nach Töpfen: Ablöse aus dem Transfertopf, Gehalt aus dem Gehaltstopf (dieselbe Rechnung wie der Kaufweg).
  // Bei der Verlängerung zählt nur die Gehaltserhöhung gegen den freien Gehaltstopf.
  // Beim Kauf zählt, was im ersten Jahr wirklich ins Kadergehalt geht (Jahresplan); die Verlängerung prüft wie ihr Server-Riegel das Jahresgehalt.
  const kaufGehalt = (modus === "kauf" ? plan[0]?.salary : null) ?? stand?.gehaltK ?? angebot ?? null;
  // ABSTIEGSKLAUSEL (29.12.): gerechnet wird mit dem Gehalt, das unterschrieben wird.
  const klauselSatz = gameState && kaufGehalt != null ? abstiegsKlauselSatz(gameState, { teamId, eintrag: null, gehalt: kaufGehalt, verlaengerung: modus === "verl" }) : null;
  // FESTE VERKÄUFE (22.12.): bei einer Einigung fürs Fenster kommt ihr Erlös vor dem Kauf in die Kasse (Werte aus der Server-Vorschau).
  const fest = modus === "kauf" ? ((stand?.neg as TransfermarktBuyPreview | undefined)?.festeVerkaeufe ?? null) : null;
  // Gehalt des Teams nach dem Kauf: mit dem Betrag des ersten Vertragsjahres (bei vorne oder hinten schwerer Form nicht der Schnitt).
  // Beim Kauf zeigt die Geld-Spalte auch bei gesperrtem Abschluss, was der Deal bewirken würde; die Sperre steht rot darunter.
  const zeigtWirkung = modus === "kauf" || stand?.canDo === true;
  // Verlängerung: die Vorschau liefert keine Teamsummen. Gebucht wird das Gehalt des ersten Vertragsjahres (mitten in der Saison nennt es die Vorschau selbst).
  const verlGehaltRoh = modus === "verl" && stand ? (stand.inSaison?.neuesGehaltSaison ?? plan[0]?.salary ?? kaufGehalt) : null;
  // LIGAKLAUSEL: steht Auf- oder Abstieg fest, zaehlt fuer Summe und Topf, was wirklich gezahlt wird.
  const bewegt = modus === "verl" && gameState ? bewegungSteht(gameState, teamId) : null;
  const verlGehaltNeu = verlGehaltRoh != null && bewegt && abstiegsKlauselFuer(gameState) === "neu" ? (bewegt === "ab" ? gehaltBeiAbstieg(verlGehaltRoh) : verlGehaltRoh) : verlGehaltRoh;
  const verlTeamGehalt = verlGehaltNeu != null && props.teamGehalt != null && props.aktuellesGehalt != null ? props.teamGehalt - props.aktuellesGehalt + verlGehaltNeu : null;
  const teamGehaltNachher = modus === "verl" ? verlTeamGehalt : zeigtWirkung && stand?.salaryBefore != null && plan[0]?.salary != null ? stand.salaryBefore + plan[0].salary - (fest?.gehalt ?? 0) : (stand?.salaryAfter ?? null);
  const kasseNachher =
    stand && (fest || !stand.canDo) && props.cash != null && stand.purchasePrice != null ? props.cash + (fest?.erloes ?? 0) - stand.purchasePrice - (stand.neg.handgeld?.betrag ?? 0) : (stand?.cashAfter ?? null);
  const kaderNachher = stand && (fest || !stand.canDo) && stand.rosterBefore != null ? stand.rosterBefore + 1 - (fest?.namen.length ?? 0) : (stand?.rosterAfter ?? null);
  const geldEingabe =
    modus === "kauf"
      ? { fee: stand?.purchasePrice ?? null, salary: kaufGehalt, playerId }
      : { fee: 0, salary: Math.max(0, (kaufGehalt ?? 0) - (props.aktuellesGehalt ?? 0)), playerId, verlaengerung: true };
  const geldPruefung = props.geld && stand && (modus === "verl" || stand.purchasePrice != null) ? props.geld.pruefe(geldEingabe) : null;
  // Der Hinweis „über dem Budget“ rechnet mit demselben Gehalt wie die Teamsumme daneben.
  const gehaltHinweis =
    modus === "verl" && geldPruefung?.hinweis && verlGehaltNeu != null ? (props.geld?.pruefe({ ...geldEingabe, salary: Math.max(0, verlGehaltNeu - (props.aktuellesGehalt ?? 0)) }).hinweis ?? null) : (geldPruefung?.hinweis ?? null);
  const verlGrund =
    modus === "verl" && geldPruefung && !geldPruefung.passt && geldPruefung.art === "gehalt"
      ? `Die Gehaltserhöhung von ${betragC(geldEingabe.salary)} passt nicht in den Gehaltstopf: frei sind ${betragC(Math.max(0, props.geld?.daten.gehalt.frei ?? 0))}.`
      : null;
  const freigabeGrund = modus === "kauf" && geldPruefung && !geldPruefung.passt && geldPruefung.art !== "kasse" ? geldPruefung.text : verlGrund;
  const angleichPlan = props.geld && freigabeGrund && geldPruefung && !geldPruefung.passt ? props.geld.plane(geldEingabe) : null;
  // BUDGET STATT KASSE (Chris, 24.12.): gezeigt werden die Töpfe aus der Kaufprüfung; die Kasse steht nur noch im Hover.
  const budget = props.geld && stand
    ? tischBudget(
        props.geld.daten,
        geldPruefung,
        modus === "kauf"
          ? { fee: stand?.purchasePrice ?? null, handgeld: Math.max(0, stand?.neg.handgeld?.betrag ?? 0), salary: kaufGehalt, verlaengerung: false }
          : { fee: 0, handgeld: 0, salary: verlGehaltNeu != null && props.aktuellesGehalt != null ? verlGehaltNeu - props.aktuellesGehalt : 0, verlaengerung: true },
      )
    : null;
  const kasseHover =
    modus === "kauf" && props.cash != null
      ? `Kasse heute ${betragC(props.cash)}${kasseNachher != null ? `, nach dem Kauf ${betragC(kasseNachher)}` : ""}.`
      : undefined;
  const draftKasse = props.geld?.daten.draft?.kasse ?? null;
  // KADER VOLL (23.12.): derselbe Satz im Sperrkasten, in der Zusage und am Knopf, mit dem Weg hinaus.
  const kaderVoll = modus === "kauf" && Boolean(stand?.blocking.some((b) => b === "roster_limit_reached" || b === "roster_full"));
  const kaderVollSatz = kaderVoll
    ? `Dein Kader ist voll${stand?.rosterBefore != null ? ` (${stand.rosterBefore} Spieler)` : ""}. Verkaufe zuerst einen Spieler, dann kannst du abschließen.`
    : null;
  const sperrGrund = kaderVollSatz ?? (modus === "kauf" ? props.gesperrtGrund : null) ?? freigabeGrund;
  const gesperrt = sperrGrund != null;
  // WARUM GEHT ES NICHT (Prüfrun 30.12.): der Grund stand nur ganz unten in der Geld-Spalte, außerhalb des Bildes; der Knopf war stumm grau.
  const ersterBlocker = stand && !stand.canDo ? (stand.blocking.find((b) => b !== "negotiation_verdict_rejected" && !(gesperrt && istVorstandFreigabeGrund(b))) ?? null) : null;
  // Aufgebrauchter Topf: sagen, wohin das Geld ging (nach dem Auto-Draft stand hier nur „0,0 C frei“ neben „100 % frei“).
  const topfTransfer = props.geld?.daten.gedeckelt ? props.geld.daten.transfer : null;
  const topfRest = topfTransfer ? topfTransfer.gesamt - topfTransfer.ausgegeben : 0;
  const topfLeerSatz =
    modus === "kauf" && !props.draftPick && topfTransfer && topfTransfer.frei <= 0.05 && topfTransfer.ausgegeben > 0.05
      ? topfRest > 0.05
        ? `Gerade ist kein Geld für Ablösen da: vom Transfertopf (${betragC(topfTransfer.gesamt)}) sind diese Saison schon ${betragC(topfTransfer.ausgegeben)} ausgegeben (Draft und Käufe), die restlichen ${betragC(topfRest)} sind anderweitig gebunden.`
        : "Gerade ist kein Geld für Ablösen da: der Transfertopf dieser Saison ist aufgebraucht (Draft und Käufe)."
      : null;
  async function budgetAngleichen() {
    if (!angleichPlan?.moeglich || !props.onVorstandAktion || beschaeftigt) return;
    setBeschaeftigt(true);
    try {
      const r = await props.onVorstandAktion({ aktion: "umschichten", betrag: angleichPlan.betrag });
      setFehler(r.ok ? null : r.meldung || "Das Verschieben hat nicht geklappt.");
      setNachlauf((n) => n + 1);
    } finally {
      setBeschaeftigt(false);
    }
  }
  // Verhandeln bleibt möglich; GESPERRT ist nur der Abschluss (Chris, 18.11.).
  useEscSchliesst(!beschaeftigt, props.onSchliessen);
  const hinweisMitFrei = (code: string) =>
    code === "vorstand_gehaltsbudget_nicht_freigegeben" && props.geld
      ? `${hinweisText(code)} Frei: ${betragC(Math.max(0, props.geld.daten.gehalt.frei))}.`
      : hinweisText(code);
  const warumGruende = (neg.negotiationScoreBreakdown ?? [])
    .filter((e) => e.tone !== "neutral")
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
    .slice(0, 5);
  const warumHinweise = sichtbareHinweise(neg.negotiationWarnings ?? stand?.warnings, 3, hinweisMitFrei);
  const warumZeilen = [...warumGruende, ...warumHinweise];
  // Team-Fit nur, wo es eine Quelle gibt (Kauf-Liste oder Aufschlüsselung der Vorschau) — kein „–“-Platzhalter.
  const fitZeigen = props.fit != null || fitPunkte != null || Boolean(props.mercenary);
  // Apron (Mockup „Verlängerung“): aus der Geld-Tafel des Teams, dieselben Linien wie die Abrechnung am Saisonende.
  const apron = props.geld?.daten.apron ?? null;
  // Apron-Warnung (Chris 22.12.): bemessen wird das verhandelte Jahresgehalt (nicht die Jahresrate im Plan), plus Handgeld je Jahr.
  const apronGehalt = stand?.gehaltK ?? angebot ?? null;
  const apronWarnung = props.geld && stand && apronGehalt != null ? props.geld.apronWarnung({ playerId, gehalt: apronGehalt, handgeldProJahr: stand.neg.handgeld?.proJahr ?? null }) : null;
  // GEHALTSSUMME JE SAISON (Chris, 24.12.): Verträge aus dem Spielstand plus Angebot, dazu die Linien von heute.
  const verlauf = gameState && stand ? gehaltsVerlauf({ gameState, teamId, playerId, plan: planGehaelter, neuVersatz }) : [];
  const verlaufLinien: VerlaufLinie[] = [];
  if (props.geld) {
    const wunsch = props.geld.daten.draft?.wunsch ?? null;
    const rahmen = wunsch ?? (props.geld.daten.gedeckelt && Number.isFinite(props.geld.daten.gehalt.gesamt) ? props.geld.daten.gehalt.gesamt : null);
    const weich = rahmen == null && gameState ? (gehaltsWunschFuer(gameState, teamId)?.wunsch ?? null) : wunsch;
    const linie = weich ?? rahmen;
    if (linie != null && linie > 0) {
      verlaufLinien.push({ art: "rahmen", wert: linie, name: weich != null ? "Wunsch Vorstand" : "Gehaltsrahmen", hinweis: weich != null ? "So viel Gehalt je Saison wünscht sich der Vorstand heute höchstens." : "Gehaltstopf des Vorstands heute; er rechnet jede Saison neu." });
    }
    // Im Draft gilt die laufende Prognose der Linien, sonst die Linien der Abrechnung.
    const prognose = props.geld.daten.draft && gameState ? apronPrognoseFuer(gameState, teamId) : null;
    const linie1 = prognose?.line1 ?? apron?.linie1 ?? null;
    const linie2 = prognose?.line2 ?? apron?.linie2 ?? null;
    const stehtBei = apron && !prognose ? ` Heute zählen ${betragC(apron.basis)}: ${APRON_ZONE_TEXT[apron.zone]}.` : "";
    const hinweis = `Apron-Linien von heute, am Median der Liga; darüber kostet es eine Abgabe. Sie wandern mit den Gehältern der Liga.${stehtBei}`;
    if (linie1 != null && linie1 > 0) verlaufLinien.push({ art: "apron1", wert: linie1, name: "1st Apron", hinweis });
    if (linie2 != null && linie2 > 0) verlaufLinien.push({ art: "apron2", wert: linie2, name: "2nd Apron", hinweis });
  }
  // Nach einem Abbruch beim Draft-Pick gibt es nichts mehr zu verhandeln.
  const abgebrochen = modus === "kauf" && Boolean(props.draftPick) && Boolean(stand?.blocking.includes("spieler_abgesagt"));
  const kannVerhandeln = Boolean(stand) && !laedt && !beschaeftigt && !abgebrochen;
  const kannAbschliessen = antwort?.art === "ja" && stand?.canDo === true && !gesperrt && !beschaeftigt;
  // Zusage ja, Abschluss nein: dann sagt die Antwort, was im Weg steht, statt „Du kannst jetzt abschließen“.
  const abschlussGrund =
    antwort?.art !== "ja" || !stand
      ? null
      : (sperrGrund ??
        (stand.canDo ? null : (stand.blocking.filter((b) => b !== "negotiation_verdict_rejected").map((b) => hinweisMitFrei(b))[0] ?? null)));
  const antwortText = abschlussGrund && antwort ? `${name} ist einverstanden. Abschließen geht noch nicht: ${abschlussGrund}` : abgebrochen && antwort?.art === "nein" ? `${name} lehnt ab und will jetzt nicht weiterreden.` : antwort?.text;
  const sliderMin = forderung != null ? forderung * 0.7 : 0;
  const sliderMax = forderung != null ? forderung * 1.25 : 1;

  if (abschluss && zugestimmt) {
    return (
      <div className="schleier" role="dialog" aria-modal="true" aria-label="Transfer bestätigen" data-testid="tm-tisch-abschluss">
        <div className="abk-fenster">
          <AbschlussKarteLaden
            kontext={abschluss.kontext}
            art="zusage"
            playerId={playerId}
            gesperrt={props.darfVerwalten === false}
            onFertig={abschluss.onFertig}
          />
          <button type="button" className="knopf" onClick={props.onSchliessen}>Später entscheiden</button>
        </div>
      </div>
    );
  }

  return (
    <div className="schleier" role="dialog" aria-modal="true" aria-label={modus === "kauf" ? "Verhandlungstisch Kauf" : "Verhandlungstisch Verlängerung"} data-testid="tm-tisch">
      <div className="dlg">
        <div className="dk">
          <em>{modus === "kauf" ? (props.draftPick ? "Draft-Pick" : "Kauf") : "Verlängerung"}</em>
          <h2><SpielerLink id={playerId} als="span">{name}</SpielerLink></h2>
          <span className="sp" />
          <div className="schritte">
            <span className={antwort?.art === "ja" ? "ok" : "an"}>1 Verhandeln</span>
            <span className={antwort?.art === "ja" ? "an" : ""}>2 Abschließen</span>
          </div>
          <button type="button" className="zu" onClick={props.onSchliessen} aria-label="Schließen" disabled={beschaeftigt}>×</button>
        </div>
        <div className="dg">
          {/* Spieler */}
          <div>
            <div className="buehne-f" style={props.kulisseUrl ? { backgroundImage: `url(${props.kulisseUrl})` } : undefined}>
              <SpielerBildUndFigur className="bf-paar" playerId={props.playerId} name={name} portraitUrl={props.bildUrl} hoehe="calc(9 * var(--u))" />
              <div className="txt">
                <em><KlassenFarbTag className={props.klasse} mitAchse={false} /> · {props.rasse}</em>
                <h3><SpielerLink id={playerId} als="span">{name}</SpielerLink></h3>
                <small>{props.eignungText}</small>
                {modus === "kauf" ? <TalentReifeHinweis gameState={gameState} teamId={teamId} playerId={props.playerId} /> : null}
              </div>
            </div>
            {props.achsen && props.achsen.length > 0 ? (
              <div className="tisch-achsen" data-testid="tisch-achsen" title="Kraft, Tempo, Kopf und Auftritt; verdeckt als Spanne, Scouten schärft das Bild">
                {props.achsen.map((a) => (
                  <div key={a.label}><span>{a.label}</span><b className={`t ${a.stufe ?? ""}`}>{a.anzeige ?? "?"}</b></div>
                ))}
              </div>
            ) : null}
            <SpielerHintergrund playerId={props.playerId} />
            <div className="dsp">
              {fitZeigen ? <h4>Team-Fit</h4> : null}
              {fitZeigen ? <div className="gz" data-testid="tisch-fit" title="Der Fit zu deinem Kader fließt in den Wechselwillen und bei negativem Fit in die Forderung ein.">
                <span>Fit zu {props.teamName || "deinem Team"}{props.mercenary ? " · käuflich" : ""}</span>
                {props.fit == null ? (
                  <b className="t">{props.mercenary ? "Käuflich" : fitPunkte != null ? `${fitPunkte > 0 ? "+" : ""}${de(fitPunkte, 1)}` : "—"}{fitPunkte != null && !props.mercenary ? <small>Wechselwille</small> : null}</b>
                ) : (
                  <b className="t" style={props.draftPick ? undefined : { color: props.fit > 0 ? "var(--gut)" : props.fit < 0 ? "var(--warn)" : undefined }}>
                    {props.draftPick ? <span className={`wk ${fitKaestchen(props.fit)}`}>{props.fit > 0 ? "+" : ""}{de(props.fit, 1)}</span> : <>{props.fit > 0 ? "+" : ""}{de(props.fit, 1)}</>}
                    {fitPunkte != null ? <small>{fitPunkte > 0 ? "+" : ""}{de(fitPunkte, 1)} Wechselwille</small> : null}
                  </b>
                )}
              </div> : null}
              {anzeige ? (
                <>
                  <div className="gz" data-testid="tisch-erwartung" title="Erwartung über die Vertragsjahre aus Potenzial, Trainingsgüte, Trainingsvorlieben, Leistung gegen Spieler ähnlichen Marktwerts und Form. Dieselbe Rechnung wie die KI; ohne Scouting verdeckt.">
                    <span>Erwartung</span>
                    {anzeige.erwartung ? (
                      <b className="t" style={{ color: ERWARTUNG_TEXT[anzeige.erwartung].farbe }}>
                        {ERWARTUNG_TEXT[anzeige.erwartung].zeichen} {ERWARTUNG_TEXT[anzeige.erwartung].wort}
                        {anzeige.anteile ? (
                          <small>
                            {Math.round(anzeige.anteile.besser * 100)} / {Math.round(anzeige.anteile.gleich * 100)} / {Math.round(anzeige.anteile.schlechter * 100)} %
                          </small>
                        ) : (
                          <small>beobachtet</small>
                        )}
                      </b>
                    ) : (
                      <b className="t">?<small>nicht gescoutet</small></b>
                    )}
                  </div>
                  <div className="gz" data-testid="tisch-formkarte" title={`Formkarten ${pr.sein("er")} Klassenfarbe, gemessen am Bedarf der Disziplinen und an den Spielern derselben Farbe im Kader.`}>
                    <span>Formkarte {anzeige.formkarteFarbe ? FARB_WORT[anzeige.formkarteFarbe] ?? "" : ""}</span>
                    <b className="t">+{de(anzeige.formkarte, 1)}<small>C je Saison</small></b>
                  </div>
                </>
              ) : null}
            </div>
            <div className="dsp">
              <h4>Forderung</h4>
              <div className="regler">
                <div className="o">
                  <strong className="t">{betragC(forderung).replace(" C", "")}</strong>
                  <small>C je Saison<br />{betragC(jeSpieltag(forderung), 2)} je Spieltag</small>
                </div>
              </div>
              {modus === "kauf" ? (
                <div className="gz"><span>{stand?.purchasePrice === 0 ? "Ablöse (vereinslos, nur Handgeld)" : "Ablöse = Marktwert"}</span><b className="t">{betragC(stand?.purchasePrice ?? null)}</b></div>
              ) : (
                <div className="gz"><span>Heutiges Gehalt</span><b className="t">{betragC(props.aktuellesGehalt ?? null)}<small>{betragC(jeSpieltag(props.aktuellesGehalt ?? null), 2)} je Spieltag</small></b></div>
              )}
              {/* GEHALTS_POKER (02.01.): warum er ueber Wert fordert; Bausteine im Hover, der Bluff bleibt geheim. */}
              {neg.gehaltsPoker ? (
                <div className="nachlass poker" data-testid="tisch-poker" title={neg.gehaltsPoker.bausteine.join("\n")}>
                  <b>{neg.gehaltsPoker.nachAusstieg ? "Nach dem Poker" : "Gehalts-Poker"}</b>
                  <span>{neg.gehaltsPoker.grund}</span>
                  <span>
                    {neg.gehaltsPoker.nachAusstieg
                      ? `Wert ${betragC(neg.gehaltsPoker.wert)}, verlangt ${betragC(neg.gehaltsPoker.forderung)}.`
                      : neg.gehaltsPoker.kurzZumWert
                        ? "1 Saison: Unterschrift zum Wert."
                        : `Wert ${betragC(neg.gehaltsPoker.wert)}, verlangt ${betragC(neg.gehaltsPoker.forderung)}. 1 Saison: ${betragC(neg.gehaltsPoker.wert)}.`}
                  </span>
                </div>
              ) : null}
              {/* GEHALTSNACHLASS (24.12.): warum er nachgibt, ohne die Grenze zu verraten. */}
              {neg.gehaltsNachlass && !stand?.wunschHinweis ? (
                <div className={`nachlass ${neg.gehaltsNachlass.stufe === "unbedingt" || neg.gehaltsNachlass.stufe === "gern" ? "gut" : ""}`} data-testid="tisch-nachlass">
                  <b>{neg.gehaltsNachlass.titel}</b>
                  <span>{neg.gehaltsNachlass.gruende.join(" · ")}</span>
                </div>
              ) : null}
              {/* AUFSCHLAEGE (V4/L2): jede Zeile mit Grund im Hover; das Talent nur als Wort, nie als Zahl. Nur sichtbar, wenn die Unterstempel gelten. */}
              {(neg.forderungAufschlaege?.zeilen ?? []).map((z) => (
                <div className="gz" key={z.key} data-testid={`tisch-aufschlag-${z.key}`} title={z.grund}>
                  <span>{z.label}</span>
                  <b className="t">{z.prozent == null ? "hoch" : `${z.prozent > 0 ? "+" : "−"}${Math.abs(z.prozent)} %`}</b>
                </div>
              ))}
              {neg.forderungAufschlaege?.gedeckelt ? (
                <div className="gz" data-testid="tisch-aufschlag-deckel" title={`Ohne echtes Gegenangebot fordert ${pr.er} höchstens 40 % Aufschlag auf ${pr.sein("e")} Grundforderung.`}>
                  <span>Aufschläge begrenzt</span><b className="t">max. +40 %</b>
                </div>
              ) : null}
              {neg.forderungAufschlaege?.gegenangebot != null ? (
                <div className="gz" data-testid="tisch-aufschlag-gegenangebot" title={`Ein anderer Verein bietet ${pr.ihm} schon so viel; mehr als dieses Gehalt fordert ${pr.er} nicht.`}>
                  <span>Gegenangebot</span><b className="t">{betragC(neg.forderungAufschlaege.gegenangebot)}</b>
                </div>
              ) : null}
              {warumZeilen.length > 0 || !stand ? <h4>Warum {pr.er} so reagiert</h4> : null}
              {warumZeilen.length > 0 || !stand ? <div className="mag">
                {warumGruende
                  .map((e) => (<div key={e.key} className={e.tone === "positive" ? "p" : "m"} title={e.reason}><i>{e.tone === "positive" ? "+" : "−"}</i><span>{e.label}</span></div>))}
                {warumHinweise.map((w) => (<div key={w} className="m"><i>−</i><span>{w}</span></div>))}
                {!stand && <div className="n"><i>·</i><span>Vorschau lädt …</span></div>}
              </div> : null}
            </div>
            {props.erwartetePp ? (
              <div className="dsp tisch-pp" data-testid="tisch-erwartete-pp">
                <h4>{props.erwartetePp.disziplinName} · erwartete PP je Einsatz</h4>
                <div className="regler">
                  <div className="o">
                    <strong className="t">{de(props.erwartetePp.pp, 1)}</strong>
                    <small>Eignung {Math.round(props.erwartetePp.eignung)}<br />Top ≈ 5 PP</small>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
          {/* Leistung (28.11.): was der Spieler gebracht hat und wie er drauf ist — gezeigt = gebucht, im Nebel vom Server vergroebert. */}
          {props.draftPick && props.draftSpalte ? props.draftSpalte(stand?.steckbrief ?? null) : <LeistungsSpalte info={stand?.info ?? null} modus={modus} laedt={!stand} />}
          {/* Angebot */}
          <div>
            <div className="dsp">
              <h4>Mein Angebot</h4>
              <div className="regler">
                <div className="o">
                  <strong className="t">{angebot != null ? de(angebot ?? 0, 1) : "—"}</strong>
                  <small>C je Saison<br />{betragC(jeSpieltag(angebot ?? null), 2)} je Spieltag{manuell && forderung != null && angebot != null && Math.abs(forderung - angebot) >= 0.05 ? <><br /><span data-testid="tisch-forderung-daneben">Forderung {betragC(forderung)}</span></> : null}</small>
                  {/* Keine „Zusage ab“-Zahl (Chris 19.11.: Spoiler) — die Schwelle bleibt verdeckt, sichtbar sind nur die Chancen. */}
                </div>
                <input
                  type="range"
                  aria-label="Gehalt je Saison"
                  min={sliderMin}
                  max={sliderMax}
                  step={0.05}
                  value={angebot != null ? begrenze(angebot, sliderMin, sliderMax) : sliderMin}
                  disabled={!forderung || beschaeftigt}
                  onChange={(e) => {
                    setManuell(true);
                    setAntwort((a) => (a?.art === "nein" ? null : a?.art === "ja" ? null : a));
                    setGehalt(Number(Number(e.target.value).toFixed(2)));
                  }}
                />
              </div>
              {modus === "kauf" && neg.handgeldAufschlagMoeglich ? (
                <HandgeldExtra
                  wert={extraHandgeld}
                  max={forderung ?? angebot ?? 1}
                  bonus={neg.handgeldBonus ?? 0}
                  gesperrt={beschaeftigt}
                  onAendern={(w) => {
                    setExtraHandgeld(w);
                    setAntwort(null);
                  }}
                />
              ) : null}
              {neg.vertragsPunkte ? (
                <VertragsPunkteFeld
                  schwebend
                  ansicht={neg.vertragsPunkte}
                  eigeneWahl={punkte}
                  gesperrt={beschaeftigt}
                  onWahl={(w) => {
                    setPunkte(w);
                    setAntwort(null);
                  }}
                />
              ) : null}
              <div className="zwei">
                <div>
                  <h4>Laufzeit</h4>
                  <div className="seg">
                    {Array.from({ length: maxLaenge }, (_, i) => i + 1).map((n) => {
                      // Laufzeit-Forderung (28.11.): seine Grenzen stehen am Knopf — „nein“ lehnt er ab, „+x %“ kostet Aufschlag.
                      const b = stand?.laufzeit ? bewerteLaufzeit(stand.laufzeit, n) : null;
                      // Ueber dem Moral-Limit ist eine Laufzeit nicht unterschreibbar: gesperrt, und dort steht auch kein „sein Wunsch“.
                      const ueberMoral = stand?.moralLimit != null && n > stand.moralLimit;
                      const zuKurz = n < mindestLaengeJetzt;
                      // Stempel `alterLaufzeitRegel`: am Knopf steht Aufschlag und Alters-Schnitt zusammen; ein Star unter seiner Forderung bleibt fuer 3 bis 5 Saisons ausgegraut.
                      const prozent = b ? Math.round(((1 + b.aufschlagPct) * b.alterFaktor - 1) * 100) : 0;
                      const nurVoll = Boolean(b?.star) && n > 2 && manuell && angebot != null && forderung != null && angebot < forderung - 0.02;
                      const marke = zuKurz ? "zu kurz" : ueberMoral ? "zu lang" : b?.abgelehnt ? "nein" : nurVoll ? "gesperrt" : prozent !== 0 && !(prozent < 0 && amBoden) ? `${prozent > 0 ? "+" : "−"}${Math.abs(prozent)} %` : null;
                      return (
                        <button
                          key={n}
                          type="button"
                          className={`${(laenge ?? wunschLaenge) === n ? "an" : ""} ${wunschLaenge === n && !ueberMoral && !zuKurz ? "wunsch" : ""} ${ueberMoral || zuKurz || nurVoll ? "gesp" : b?.abgelehnt ? "lz-nein" : marke ? "lz-auf" : ""}`}
                          onClick={() => { setLaenge(n); setAntwort(null); }}
                          disabled={beschaeftigt || ueberMoral || zuKurz}
                          title={nurVoll ? `Billiger bindet ${pr.er} sich nur 1 bis 2 Saisons. Für ${n} Saisons will ${pr.er} im Schnitt den vollen Preis, gern mit steigendem Gehalt.` : zuKurz && stand?.frueh ? `${pr.Er} hat noch Vertrag: die neue Laufzeit muss länger sein (mindestens ${stand.frueh.mindestLaufzeit} Saisons).` : zuKurz ? `Mitten in der Saison zählt die laufende mit: eine Verlängerung braucht mindestens ${IN_SAISON_MINDEST_LAUFZEIT} Saisons.` : ueberMoral ? `Wegen ${pr.sein("er")} Moral will ${pr.er} höchstens ${laufzeitKlammerText(gameState, stand?.moralLimit ?? 1)} unterschreiben — ${laufzeitKlammerText(gameState, n)} ist nicht unterschreibbar.` : `${laufzeitAuswahlText(gameState, n)}${b ? ` · ${laufzeitForderungSatz(b, gameState)}` : ""}`}
                          data-testid={`tisch-laufzeit-${n}`}
                        >
                          {n}<small>{marke ?? (n === 1 ? "Saison" : "Saisons")}</small>
                        </button>
                      );
                    })}
                  </div>
                  {(laenge ?? wunschLaenge) != null ? (
                    <div className="lz-wahl" data-testid="tisch-laufzeit-ende">{laufzeitAuswahlText(gameState, (laenge ?? wunschLaenge)!)}</div>
                  ) : null}
                  {stand?.laufzeit ? (
                    <div className={`lz-satz ${stand.laufzeit.abgelehnt ? "w" : stand.laufzeit.aufschlagPct > 0 ? "a" : ""}`} data-testid="tisch-laufzeit-forderung">
                      {/* Vorzeitig zählt das Wunschfenster nur, wenn es etwas kostet: sonst widerspräche es der Mindestlänge. */}
                      {stand.frueh && !stand.laufzeit.abgelehnt && stand.laufzeit.aufschlagPct <= 0 ? null : laufzeitForderungSatz(stand.laufzeit, gameState)}
                      {stand.frueh ? (
                        <> Vorzeitig geht nur länger als der heutige Vertrag: mindestens {mindestLaengeJetzt} Saisons.</>
                      ) : mindestLaengeJetzt > 1 ? (
                        <> Mitten in der Saison gehen mindestens {mindestLaengeJetzt} Saisons.</>
                      ) : null}
                      {amBoden && stand.laufzeit.alterFaktor < 1 ? <> Vorzeitig geht {pr.er} nicht unter {pr.sein("")} heutiges Gehalt.</> : null}
                      {verzicht && stand.laufzeit.alterFaktor < 1 ? <> Für die Sicherheit einer langen Laufzeit verzichtet {pr.er} auf Gehalt.</> : null}
                      {stand.laufzeit.star ? <> Länger als 2 Saisons nur bei voller Forderung.</> : null}
                      <small> {stand.laufzeit.haltung === "fest" ? `Besteht auf ${pr.sein("er")} Länge.` : stand.laufzeit.haltung === "flexibel" ? "Bei der Länge flexibel." : ""}</small>
                    </div>
                  ) : null}
                </div>
                <div>
                  <h4>Vertragsform</h4>
                  <div className="seg">
                    {FORMEN.map((f) => (
                      <button key={f} type="button" className={`${(form ?? wunschForm) === f ? "an" : ""} ${wunschForm === f ? "wunsch" : ""}`} onClick={() => { setForm(f); setAntwort(null); }} disabled={beschaeftigt}>
                        {CONTRACT_SHAPE_LABELS[f]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {/* Persoenliche Forderung (`leistungsGehaltRegel`): die staerksten Gruende als Satz, ohne Regel nichts. */}
              {lageBegruendung ? <div className="lz-satz" data-testid="tisch-lage-satz">{lageBegruendung}</div> : null}
              {klauselSatz ? <div className="lz-satz" data-testid="tisch-abstiegsklausel">{klauselSatz}</div> : null}
              {plan.length > 0 && (
                <>
                  <h4 data-testid="tisch-plan-summe">Gehalt je Saison der Laufzeit · Summe {de(planGehaelter.reduce((s, x) => s + x, 0), 1)}</h4>
                  <div className="treppe">
                    {plan.map((j, i) => (
                      <div key={i}>
                        <b className="t">{de(j.salary ?? 0, 1)}</b>
                        <i style={{ height: `${((j.salary ?? 0) / planMax) * 100}%` }} />
                      </div>
                    ))}
                  </div>
                  {ausstieg && ausstieg.art !== "frei" && (plan.length > 1 || ausstieg.spalten[0]?.marke) ? (
                    <>
                      <h4 className="ausstieg-kopf">{ausstieg.art === "aufloesen" ? `Vertrag auflösen kostet (${Math.round(ausstieg.anteil * 100)} % vom Rest)` : "Ausstieg kostet (Restgehalt vor dem Jahr)"}</h4>
                      <div className="ausstieg" data-testid="tisch-ausstieg" title={ausstieg.art === "aufloesen" ? "Was die Auflösung vor diesem Vertragsjahr kostet, im ersten Jahr nur für das noch nicht bezahlte Gehalt." : "Verkauf vor diesem Vertragsjahr: das Restgehalt laut Jahresplan zahlt der Verkäufer."}>
                        {ausstieg.spalten.map((spalte, i) => (
                          <b key={i} className="t" title={spalte.marke ? `${spalte.marke}: ${betragC(spalte.betrag)}. Für das ganze erste Jahr wären es ${betragC(spalte.ohneAbzug)}.` : undefined}>
                            {de(spalte.betrag, 1)}
                            {spalte.marke ? <small data-testid="tisch-ausstieg-marke">{spalte.marke}</small> : null}
                          </b>
                        ))}
                      </div>
                    </>
                  ) : null}
                  {ausstieg && ausstieg.art !== "restgehalt" && (ausstieg.art === "frei" || ausstieg.verkaufFrei) ? (
                    <div className="hin" data-testid="tisch-verkauf-frei">Verkauf an einen Klub: <b className="plus">kein Restgehalt</b>, der Käufer übernimmt den Vertrag.</div>
                  ) : null}
                </>
              )}
              {stand?.zweiJa ? <ZweiJaKasten zweiJa={stand.zweiJa} klub={modus === "kauf" && !props.draftPick} /> : null}
              {stand?.blocking.includes("early_renewal_player_unhappy") ? (
                // Keine Chancen zeigen, wenn er ohnehin nicht unterschreibt: „69 % Zusage“ neben „will nicht“ widerspricht sich.
                <div className="hin w" data-testid="tisch-keine-chancen">Zurzeit unterschreibt {pr.er} nicht vorzeitig.</div>
              ) : (
                <>
                <h4>Verhandlungschancen</h4>
                <div className="chance" aria-label="Verhandlungschancen">
                  <i className="ja" style={{ flexBasis: `${(chancen[0] / summe) * 100}%` }} />
                  <i className="nf" style={{ flexBasis: `${(chancen[1] / summe) * 100}%` }} />
                  <i className="no" style={{ flexBasis: `${(chancen[2] / summe) * 100}%` }} />
                </div>
                <div className="chance-legende" data-testid="tisch-chancen">
                  <span className="ja"><i />Zusage <b className="t">{Math.round(chancen[0])} %</b></span>
                  <span className="nf"><i />Nachforderung <b className="t">{Math.round(chancen[1])} %</b></span>
                  <span className="no"><i />Absage <b className="t">{Math.round(chancen[2])} %</b></span>
                </div>
                </>
              )}
            </div>
            {/* Antwort und Abschluss stehen unter der scrollenden Spalte (Generalprobe 23.12.: nach der Zusage rutschten die Knöpfe unten aus dem Fenster). */}
            <div className="dsp-fuss">
              {antwort && (
                <div className={`antw ${antwort.art === "ja" ? "g" : antwort.art === "nein" ? "w" : "a"}`} data-testid="tm-antwort">
                  {props.bildUrl ? <SpielerLink id={playerId} als="span" className="durch-link"><img className="por" src={props.bildUrl} alt="" /></SpielerLink> : <span />}
                  <span><b>{antwort.titel}</b><small>{antwortText}</small></span>
                  {antwort.art === "gegen" && <button type="button" className="knopf klein" onClick={gegenangebotAnnehmen}>Einschlagen</button>}
                  {antwort.mindestLaufzeit != null && (
                    <span className="antw-wahl">
                      <button type="button" className="knopf klein" onClick={() => { setLaenge(antwort.mindestLaufzeit ?? null); setAntwort(null); }} data-testid="tisch-mindest-anbieten">
                        {laufzeitKlammerText(gameState, antwort.mindestLaufzeit)} anbieten
                      </button>
                      {modus === "verl" && !stand?.frueh && (
                        <button type="button" className="knopf klein rot" onClick={() => void ziehenLassen()} disabled={beschaeftigt} data-testid="tisch-ziehen-lassen">
                          Ziehen lassen
                        </button>
                      )}
                    </span>
                  )}
                </div>
              )}
              {kaderVollSatz && !antwort ? <div className="hin w" data-testid="tisch-kader-voll">{kaderVollSatz}</div> : null}
              {ersterBlocker && !antwort && !kaderVoll && !abgebrochen ? <div className="hin w" data-testid="tisch-warum-nicht">Abschließen geht gerade nicht: {hinweisMitFrei(ersterBlocker)}</div> : null}
              {abgebrochen ? <div className="hin w" data-testid="tisch-abgebrochen">{BLOCK_TEXT.spieler_abgesagt}</div> : null}
              {fehler && <div className="hin w">{fehler}</div>}
              {sofort?.vormerkFenster ? (
                <div className="wann" role="group" aria-label={`Wann soll ${pr.er} kommen?`} data-testid="tm-wann">
                  <span>Wann soll {pr.er} kommen?</span>
                  <button type="button" className={`knopf klein ${wann === "sofort" ? "haupt" : ""}`} aria-pressed={wann === "sofort"} onClick={() => { setWann("sofort"); if (fenster) setAntwort(null); }} data-testid="tm-wann-sofort"
                    title={sofort.abSpieltag == null ? `${pr.Er} darf schon am laufenden Spieltag ran. Gehalt zahlst du nur für die restlichen Spieltage, dazu das Handgeld.` : `Der laufende Spieltag steht schon fest: einsetzbar ab Spieltag ${sofort.abSpieltag}. Gehalt ab dann, dazu das Handgeld.`}>
                    {sofort.abSpieltag == null ? "Sofort" : `Sofort · ab Spieltag ${sofort.abSpieltag}`}
                  </button>
                  <button type="button" className={`knopf klein ${wann === "fenster" ? "haupt" : ""}`} aria-pressed={wann === "fenster"} onClick={() => { setWann("fenster"); if (fenster) setAntwort(null); }} data-testid="tm-wann-fenster"
                    title={fenster ? `${fenster.satz} Ablöse und Gehalt stehen mit dem Abschluss fest, das Geld ist bis dahin reserviert.` : `Noch nicht zugesagt: bis zum Fenster kann ihn jeder andere Klub holen, auch sofort, dann entfällt der Plan. Gekauft wird erst im Fenster ${sofort.vormerkFenster}, zum Preis und Gehalt von dann, mit Standard-Konditionen.`}>
                    {sofort.vormerkFenster === "zum Saisonwechsel" ? "Zum Saisonwechsel" : "Zur Saisonmitte"}
                  </button>
                </div>
              ) : null}
              {zusageAktiv ? <div className="hin" data-testid="tm-zusage-tisch">{fenster.satz} Ablöse und Gehalt stehen mit dem Abschluss fest.</div> : null}
              <div className="dfuss">
                <button type="button" className="knopf" onClick={props.onSchliessen} disabled={beschaeftigt}>Abbrechen</button>
                <span className="sp" />
                {sofort?.vormerkFenster && wann === "fenster" && !fenster ? (
                  <button type="button" className="knopf haupt" disabled={beschaeftigt} onClick={() => void vormerken()} data-testid="tm-wann-vormerken">
                    {sofort.vormerkFenster === "zum Saisonwechsel" ? "Zum Saisonwechsel einplanen" : "Zur Saisonmitte einplanen"}
                  </button>
                ) : (
                  <>
                    <button type="button" className={`knopf ${antwort?.art === "ja" ? "" : "haupt"} ${kannVerhandeln ? "" : "zu"}`} disabled={!kannVerhandeln} onClick={verhandeln} data-testid="tm-verhandeln">Verhandeln</button>
                    <button type="button" className={`knopf ${kannAbschliessen ? "haupt" : "zu"}`} disabled={!kannAbschliessen} onClick={() => void abschliessen()} data-testid="tm-abschliessen" title={kannAbschliessen ? undefined : (abschlussGrund ?? kaderVollSatz ?? undefined)}>
                      {kaderVoll ? "Kader voll" : modus === "kauf" ? (abschluss ? "Einigen" : props.draftPick ? "Pick abschließen" : "Kauf abschließen") : `${laenge ?? wunschLaenge ?? 2} ${(laenge ?? wunschLaenge ?? 2) === 1 ? "Saison" : "Saisons"} unterschreiben`}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
          {/* Geld */}
          <div>
            <div className="dsp">
              <h4 title={kasseHover}>{modus === "kauf" ? "Was der Deal mit meinem Budget macht" : "Was die Verlängerung bedeutet"}</h4>
              {modus === "kauf" ? (
                <div className="fw" data-testid="tisch-budget">
                  <div className="z" title={kasseHover}><span>{draftKasse ? "Frei in der Draft-Kasse" : "Frei für Ablösen"}</span><b className="t">{betragC(budget?.abloese?.vorher ?? null)}</b></div>
                  <div className="z"><span>Ablöse</span><b className={(stand?.purchasePrice ?? 0) > 0 ? "t minus" : "t"}>{(stand?.purchasePrice ?? 0) > 0 ? "−" : ""}{betragC(stand?.purchasePrice ?? null).replace("−", "")}</b></div>
                  {stand?.neg.handgeld && stand.neg.handgeld.betrag > 0 ? (
                    <div className="z" data-testid="tisch-handgeld" title={handgeldHoverText(stand.neg.handgeld, gameState ? neuerVertragEndSaison(gameState, stand.neg.handgeld.laufzeit) : null)}>
                      <span>Handgeld bei Unterschrift</span>
                      <b className="t minus">−{betragC(stand.neg.handgeld.betrag).replace("−", "")}</b>
                    </div>
                  ) : null}
                  {budget && budget.gehaltAusKasse > 0.004 ? (
                    <div className="z" data-testid="tisch-gehalt-aus-kasse"><span>Hohes Gehalt, selbe Kasse</span><b className="t minus">−{betragC(budget.gehaltAusKasse)}</b></div>
                  ) : null}
                  <TopfSumme zeile={budget?.abloese ?? null} testId="tisch-abloese-danach" />
                  {topfLeerSatz ? <div className="hin a" data-testid="tisch-topf-leer">{topfLeerSatz}</div> : null}
                  {fest ? (
                    <div className="hin" data-testid="tisch-feste-verkaeufe">Fest verkauft: {fest.namen.join(", ")} (+{betragC(fest.erloes)}), schon eingerechnet.</div>
                  ) : null}
                  {budget?.gehalt ? (
                    <>
                      {budget.gehaltsWunsch != null ? (
                        <div className="z" data-testid="tisch-gehalt-wunsch" title={`Der Vorstand wünscht sich höchstens ${betragC(budget.gehaltsWunsch)} Gehalt je Saison. In Saison 1 ist das keine harte Grenze.`}>
                          <span>Gehalt frei bis zum Wunsch</span><b className={`t ${budget.gehalt.vorher < 0 ? "minus" : ""}`}>{betragC(budget.gehalt.vorher)}</b>
                        </div>
                      ) : (
                        <div className="z"><span>Gehaltstopf frei</span><b className="t">{betragC(budget.gehalt.vorher)}</b></div>
                      )}
                      <div className="z"><span>Gehalt im 1. Jahr</span><b className="t minus">{(kaufGehalt ?? 0) > 0 ? "−" : ""}{betragC(kaufGehalt)}</b></div>
                      <TopfSumme zeile={budget.gehalt} testId="tisch-gehalt-danach" darueber={budget.gehaltsWunsch != null ? "über dem Wunsch" : undefined} />
                    </>
                  ) : budget ? (
                    <div className="z"><span>Gehaltstopf</span><b className="t">kein Deckel</b></div>
                  ) : null}
                  {draftKasse ? <div className="hin kurz" data-testid="tisch-draft-kasse" title={`${draftKasseSatz(draftKasse, (v) => betragC(v))} ${draftKasseHover(draftKasse, (v) => betragC(v))}`}>Ablöse und hohe Gehälter aus einer Kasse</div> : null}
                  {fest?.noetig && !gesperrt ? (
                    <div className="hin a" data-testid="tisch-haengt-am-verkauf">Dieser Kauf hängt am Verkauf von {fest.namen.join(" und ")}. Kommt der Verkauf nicht zustande und fehlt dann das Geld, platzt auch der Kauf.</div>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="fw" data-testid="tisch-abgang">
                    <div className="z"><span>Marktwert</span><b className="t">{betragC(stand?.abgang?.marktwert ?? stand?.info?.marktwert ?? null)}</b></div>
                    {stand?.vwUrteil ? (
                      <div className={`z sum ${stand.vwUrteil.lohnt ? "" : "neg"}`} data-testid="tisch-vertragswert" title="Vertragswert W dieses Angebots (Nutzen minus Gehalt nach Jahresplan, gewichtet nach der Erwartung) gegen den Abgang zum Verkaufswert minus die Kosten eines gleichwertigen Ersatzes. Dieselbe Rechnung wie die KI.">
                        <span>Vertragswert dieses Angebots</span>
                        <b className="t">{de(stand.vwUrteil.wert, 1)} C<small>{stand.vwUrteil.lohnt ? "lohnt" : "lohnt nicht"} · Abgang {de(stand.vwUrteil.abgang, 1)}</small></b>
                      </div>
                    ) : null}
                  </div>
                  {stand?.inSaison ? (
                    <div className="hin a" data-testid="tisch-in-saison" title="Das neue Gehalt zählt nur ab diesem Spieltag. Die Jahre danach stehen unter „Gehalt je Saison der Laufzeit“.">
                      <div>Gilt ab Spieltag {stand.inSaison.abSpieltag}{stand.inSaison.endSaisonNummer != null ? `, Vertrag ${bisEinschlText(stand.inSaison.endSaisonNummer)}` : ""}.</div>
                      <div>Bisher je Saison: {betragC(stand.inSaison.altesGehaltSaison)} ({betragC(stand.inSaison.altesGehaltProSpieltag, 2)} je Spieltag)</div>
                      <div>Neu in dieser Saison: {betragC(stand.inSaison.neuesGehaltSaison)} ({betragC(stand.inSaison.neuesGehaltProSpieltag, 2)} je Spieltag)</div>
                    </div>
                  ) : (
                    <div className="hin">{stand?.frueh ? `Ohne Verlängerung läuft ${pr.sein()} Vertrag einfach weiter${stand.frueh.endSaisonNummer != null ? ` (${bisEinschlText(stand.frueh.endSaisonNummer)})` : ""}.` : `Ohne Verlängerung endet der Vertrag nach dieser Saison; ${name} geht dann${vkWeg ? " ablösefrei" : ""}.`}</div>
                  )}
                  {stand?.wunschHinweis ? <div className="hin w" data-testid="tisch-wechselwunsch">{stand.wunschHinweis}</div> : null}
                  {stand?.sperreHinweis ? <div className="hin w" data-testid="tisch-wechselsperre">{stand.sperreHinweis}</div> : null}
                  {budget?.gehalt ? (
                    <div className="fw" data-testid="tisch-budget">
                      <div className="z"><span>Gehaltstopf frei</span><b className="t">{betragC(budget.gehalt.vorher)}</b></div>
                      <TopfSumme zeile={budget.gehalt} testId="tisch-gehalt-danach" />
                    </div>
                  ) : null}
                </>
              )}
              {!gesperrt && gehaltHinweis ? <div className="hin w" data-testid="tisch-gehalt-hinweis">{gehaltHinweis}</div> : null}
              {gesperrt && (
                <div className="vorst rot">
                  <b>Abschluss gesperrt.</b>
                  <small>{sperrGrund}</small>
                  {angleichPlan ? <small data-testid="tisch-angleich-text">{angleichPlan.text}</small> : null}
                  {angleichPlan?.moeglich && props.onVorstandAktion ? (
                    <button type="button" className="knopf klein haupt" disabled={beschaeftigt || props.darfVerwalten === false} onClick={() => void budgetAngleichen()} data-testid="tisch-budget-angleichen">Budget angleichen</button>
                  ) : null}
                  {props.onErstVerkaufen && <button type="button" className="knopf klein" onClick={props.onErstVerkaufen}>Erst verkaufen</button>}
                </div>
              )}
              <div className="fw">
                <div className="z"><span>Teamgehalt je Saison</span>
                  <b className="t">
                    {betragC(stand?.salaryBefore ?? props.teamGehalt)}
                    {teamGehaltNachher != null && <> → {betragC(teamGehaltNachher)}</>}
                    <small>{betragC(jeSpieltag(teamGehaltNachher ?? stand?.salaryBefore ?? props.teamGehalt), 2)} je ST</small>
                  </b>
                </div>
                {sofort && wann === "sofort" && stand?.salaryBefore != null && stand.salaryAfter != null ? (
                  <div className="z" data-testid="tisch-gehalt-rest" title={`Gehalt wird je Spieltag gezahlt. Diese Saison fallen nur die restlichen ${sofort.spieltageRest} von ${sofort.spieltageGesamt} Spieltagen an.`}>
                    <span>Gehalt bis Saisonende</span>
                    <b className="t">{betragC(((stand.salaryAfter - stand.salaryBefore) * sofort.spieltageRest) / Math.max(1, sofort.spieltageGesamt))}<small>{sofort.spieltageRest} von {sofort.spieltageGesamt} Spieltagen</small></b>
                  </div>
                ) : null}
                {modus === "kauf" && (
                  <div className="z"><span>Kader</span><b className="t">{stand?.rosterBefore ?? props.kader ?? "—"}{kaderNachher != null && <> → {kaderNachher}</>}<small>min. {props.kaderMin ?? 8}</small></b></div>
                )}
              </div>
              <GehaltsVerlauf saisons={verlauf} linien={verlaufLinien} apronTestId="tisch-apron" />
              <ApronHinweis warnung={apronWarnung} kurz />
              {stand?.klausel ? (
                stand.klausel.teamSatz ? <WerbesatzAnzeige geschlecht={props.geschlecht} zeile={stand.klausel.zeilen[0]!} /> :
                <WerbeklauselBlock
                  geschlecht={props.geschlecht}
                  zeilen={stand.klausel.zeilen}
                  gewaehlt={klausel ?? stand.klausel.gewaehlt}
                  vonKi={klausel == null && stand.klausel.gewaehlt !== 0}
                  onWahl={(k) => {
                    setKlausel(k);
                    setAntwort(null);
                  }}
                  gesperrt={beschaeftigt}
                  ablehnungTrait={stand.klausel.ablehnung}
                  loyal={stand.klausel.loyal}
                  laufzeit={laenge ?? wunschLaenge ?? 2}
                />
              ) : null}
              {modus === "verl" && props.raengeWennErGeht && props.raengeWennErGeht.length > 0 && (<>
              <h4>Kaderränge, wenn der Spieler geht</h4>
              <KaderraengeAlle wirkungen={props.raengeWennErGeht} namen={props.disziplinNamen} testId="tisch-raenge-abgang" />
              </>)}
              {modus === "kauf" && props.wirkungen.length > 0 && (<>
              <h4>Kaderränge, wenn {pr.er} kommt</h4>
              <KaderraengeAlle wirkungen={props.wirkungen} namen={props.disziplinNamen} testId="tisch-raenge" />
              </>)}
              {stand && stand.blocking.filter((b) => b !== "negotiation_verdict_rejected" && !(gesperrt && istVorstandFreigabeGrund(b)) && !(kaderVoll && (b === "roster_limit_reached" || b === "roster_full")) && !(abgebrochen && b === "spieler_abgesagt")).length > 0 && (
                <div className="hin w" data-testid="tisch-blocker">{Array.from(new Set(stand.blocking.filter((b) => b !== "negotiation_verdict_rejected" && !(gesperrt && istVorstandFreigabeGrund(b)) && !(kaderVoll && (b === "roster_limit_reached" || b === "roster_full")) && !(abgebrochen && b === "spieler_abgesagt")).map((b) => hinweisMitFrei(b)))).join(" · ")}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * DIREKTE ZUSAGE ZUR FORDERUNG (Winterpause, „X C zusagen“): dieselben Schritte wie im Fenster und dieselbe Schreibstelle. Ausser dieser Datei
 * schreibt kein Client eine Verlängerung (Wächter `verhandlungsfenster-ueberall`).
 */
export type DirektZusageZiel = { saveId: string; teamId: string; playerId: string; source: string; contractLength: number; kontext: Parameters<typeof schreibKontext>[1] };

type DirektAntwort = {
  success?: boolean;
  summary?: {
    ok?: boolean;
    confirmToken?: string | null;
    moraleAdjustedExpectedSalary?: number | null;
    blockingReasons?: string[];
    negotiationPreview?: { verdict?: string | null } | null;
  } | null;
};

const direkt = (ziel: DirektZusageZiel, extra: Record<string, unknown>) =>
  postJson<DirektAntwort>(
    "/api/contracts/renewal",
    schreibKontext({ saveId: ziel.saveId, teamId: ziel.teamId, playerId: ziel.playerId, source: ziel.source, contractLength: ziel.contractLength, action: "renew", ...extra }, ziel.kontext),
  );

/** Die Forderung aus derselben Vorschau wie im Fenster. `ok` nur, wenn er zu genau dieser Zahl sofort Ja sagt. */
export async function holeVerlaengerungsForderung(ziel: DirektZusageZiel): Promise<{ gehalt: number | null; token: string | null; ok: boolean }> {
  const { daten } = await direkt(ziel, { dryRun: true });
  const s = daten.summary;
  return {
    gehalt: s?.moraleAdjustedExpectedSalary ?? null,
    token: s?.confirmToken ?? null,
    ok: Boolean(s?.ok) && !(s?.blockingReasons ?? []).length && (s?.negotiationPreview?.verdict ?? "accept") === "accept",
  };
}

export async function sageVerlaengerungZu(ziel: DirektZusageZiel, confirmToken: string): Promise<boolean> {
  // „Vorgelegt“ zählt für ein zugesagtes Vertragsgespräch, genau wie im Fenster.
  await direkt(ziel, { dryRun: true, angebotVorgelegt: true });
  const { ok, daten } = await direkt(ziel, { dryRun: false, confirmToken });
  return ok && daten.success !== false;
}

/**
 * „ZIEHEN LASSEN“ vom Spieler-Tisch aus: derselbe Freigabe-Weg wie im Fenster (`action: "release"`, Verkauf zum Verkaufswert). Verlaengert
 * wird darueber nichts.
 */
export async function gebeFrei(ziel: Omit<DirektZusageZiel, "contractLength" | "kontext"> & { controlMode: string | null; roomContext: FoundationRoomContext | null | undefined }): Promise<boolean> {
  const basis = { saveId: ziel.saveId, teamId: ziel.teamId, playerId: ziel.playerId, source: ziel.source, action: "release" };
  const kontext = { teamId: ziel.teamId, controlMode: ziel.controlMode, roomContext: ziel.roomContext };
  const vorschau = await postJson<DirektAntwort>("/api/contracts/renewal", schreibKontext({ ...basis, dryRun: true }, kontext));
  const token = vorschau.daten.summary?.confirmToken ?? null;
  if (!vorschau.ok || !token || vorschau.daten.summary?.ok === false) return false;
  const { ok, daten } = await postJson<DirektAntwort>("/api/contracts/renewal", schreibKontext({ ...basis, dryRun: false, confirmToken: token }, kontext));
  return ok && Boolean(daten.success);
}
