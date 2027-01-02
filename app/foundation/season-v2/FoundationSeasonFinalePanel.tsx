"use client";

/**
 * SAISONABSCHLUSS — die Bühne für das Ende einer Saison.
 *
 * "Ich habe jetzt die 10 Spieltage durch, was passiert nun? Der Button Saison vorbereiten
 * bringt gar nichts und bringt mich auch nicht weiter … was mich dann aber auf diesen
 * Debug-Screen bringt wo ich gar nicht hin will."
 *
 * Die Mechanik war komplett vorhanden — Endstand, Auszeichnungen, Board-Abrechnung,
 * Preisgeld, Entwicklung, Saisonwechsel. Nur lag sie im Cockpit, einem Werkzeugkasten mit
 * Vokabeln wie "Preview laden", "Blocker prüfen" und "salary_explosion". Der Flow schickte
 * den Spieler am Saisonende genau dorthin.
 *
 * Diese Ansicht erfindet nichts nach: Daten kommen aus `buildSeasonReview(gameState)`
 * (Meister, Endtabelle, Auszeichnungen, Board-Abrechnung), die Aktionen sind dieselben
 * Handler, die auch das Cockpit aufruft. Neu ist ausschließlich die REIHENFOLGE und die
 * Sprache: was ist passiert → was steht an → ein Knopf je Schritt.
 */
import { kaderUeberhangText } from "@/lib/market/fenster-ueberhang-lage";
import { useEffect, useMemo, useRef, useState } from "react";

import { Rueckfrage } from "@/app/foundation/shared/Rueckfrage";
import { BcPanel } from "@/components/foundation/broadcast/BcPanel";
import { laeuftMitDieserSaisonAus } from "@/lib/contracts/vertragslaufzeit";
import { saisonzielAnzeige, type SaisonzielAnzeige } from "@/lib/board/saisonziel-anzeige";
import { entscheidetMenschUeberVertraege, offeneVertragsentscheidungen, vertragsSperrText } from "@/lib/contracts/vertragsentscheidung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { istTransferfensterGemeinsam } from "@/lib/market/transferfenster-gemeinsam";
import { WECHSEL_SCHRITTE, WECHSEL_SPEICHER_KNAPP_TEXT } from "@/lib/season/wechsel-fortschritt";
import { istWechselFensterOffen, transferWechselAktiv, wechselFensterNochZuOeffnen } from "@/lib/market/transfer-wechsel-fenster";
import { abgaengeDerSaison, kaderLage, kaderMinimumSatz } from "@/lib/market/vorvertrag-abgaenge";
import { buildSeasonReview, sichtbareAwards } from "@/lib/season/season-review-service";
import { formkartenAbzugFuer, formkartenAbzugSatz } from "@/lib/season/formkarten-abzug-hinweis";
import type { SeasonEndPayoutStatus } from "@/lib/season/season-end-sponsor-payout-status";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { formatLocalePoints } from "@/lib/foundation/tabs/home-v2-ui-helpers";

import "./season-finale.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

export type SeasonFinaleStepState = "done" | "ready" | "blocked" | "busy";

export type FoundationSeasonFinalePanelProps = {
  gameState: GameState;
  activeTeamId: string | null;
  /**
   * Steht das Sponsorgeld dieser Saison auf dem Konto?
   *
   * Frueher hiess dieser Prop `prizeApplied` und beantwortete eine andere Frage: ob ein
   * Audit-Log existiert. Das ist nicht dasselbe — ein Spielstand, in dem der Schritt vor
   * der Buchungs-Reparatur lief, traegt ein Log OHNE Zahlung. Dort stand „erledigt · das
   * Geld steht auf dem Konto" ueber unveraendertem Cash, und der Knopf war weg.
   *
   * `pending_payout` ist genau dieser Fall: angestossen, aber nicht gebucht — nachholbar.
   */
  seasonEndPayoutStatus: SeasonEndPayoutStatus;
  /** Spielerentwicklung der Saison ist bereits angewendet. */
  developmentApplied: boolean;
  /** Vorschau des Saisonwechsels liegt vor und ist ohne Blocker. */
  nextSeasonReady: boolean;
  /** Irgendeine Saisonende-Aktion läuft gerade. */
  busy: boolean;
  /** Nur-Lesen (fremder Spielstand) — dann keine schreibenden Knöpfe. */
  readOnly: boolean;
  /** Gibt bei einem Fehlschlag den Satz für den Spieler zurück. */
  onApplyPrize: () => void | Promise<string | null>;
  /** `true`, wenn der Saisonwechsel geprüft ist und starten darf. */
  onLoadNextSeasonPreview: () => Promise<boolean>;
  onStartNextSeason: () => void;
  onOpenDevelopment: () => void;
  onOpenRoster: () => void;
  /**
   * Schaltet bis zur ersten Phase durch, in der verkauft und verlaengert werden darf.
   *
   * Der Name bleibt `onOpenTransferWindow`, weil die Route dahinter weiterhin
   * `open_transfer_window` heisst — die Beschriftung im Spiel sagt aber „Verkäufe & Verträge",
   * denn KAUFEN oeffnet dieser Schritt bewusst nicht (siehe `transfer-window-policy.ts`).
   *
   * GEMELDET: "wenn hier gesagt wird sponsoren + preisgeld dann training und dann kader,
   * wuerde ich erwarten dass wenn ich da drauf gehe auch meine vertraege verlaengern und
   * spieler verkaufen kann! sonst ist das n fehler im system"
   *
   * Genau das war es. Diese Liste nannte vier Schritte und schickte zum Kader — waehrend in
   * Phase `season_completed` `renew_contract`, `sell_players`, `buy_players` und `set_training`
   * allesamt gesperrt sind (`game-phase-action-policy`). Die Liste beschrieb einen Ablauf, den
   * die Phase nicht zuliess.
   */
  onOpenTransferWindow: () => void;
  /** Nach den Verträgen: öffnet das Fenster zum Saisonwechsel (Route-Aktion `open_wechsel_window`). */
  onOpenWechselFenster: () => void;
  onOpenTransfermarkt: () => void;
  /** Für die Statusfrage des Hintergrundlaufs (GET `/api/season/transition`). */
  saveId: string;
  onWechselLaufFertig: () => void;
  /**
   * Was der Server zuletzt abgelehnt hat — oder `null`.
   *
   * GEMELDET: „habe saisonwechsel prüfen gedrückt dann kam so ne meldung dass training etc
   * geschrieben wird ich hab ok gedrückt aber es passiert nix"
   *
   * Genau so sah es aus, und das war kein Missverstaendnis: `runPreSeasonNextSeasonSetup`
   * (`lib/foundation/tabs/cockpit-handlers.ts:305`) legt jede Ablehnung in
   * `preSeasonWorkflowError` ab. Der Router reicht das ans Cockpit weiter, wo es als roter Text
   * erscheint — an DIESE Ansicht bisher nicht. Wer den Saisonwechsel hier startete, bekam bei
   * einer Ablehnung nichts: kein Fehler, keine Bewegung, kein Hinweis. Nachgemessen am
   * Spielstand des Servers: der Klick hatte NICHTS geschrieben, der Stand war unveraendert.
   *
   * Ein Knopf, der stumm nichts tut, ist schlimmer als einer, der eine haessliche Meldung
   * zeigt — deshalb steht der Text jetzt hier, ohne Umweg ueber das Cockpit.
   */
  workflowError: string | null;
  /** Blocker aus der letzten Vorschau, in Klartext uebersetzt weiter unten. */
  workflowBlockingReasons: string[];
  /**
   * Wie viele Teams noch auf eine manuelle Sponsorenwahl warten.
   *
   * Der Schritt existierte im Workflow (`preseason-workflow-service.ts:1206`) und blockiert
   * mit `manual_sponsor_choice_pending` — nur fuehrte aus dieser Liste kein Weg dorthin.
   */
  sponsorChoicePending: number;
  /** Fuehrt zur Sponsorenseite (Finanzen), wo die Wahl getroffen wird. */
  onOpenSponsors: () => void;
  /**
   * Online-Raum, Mitspieler (23.12.): Abrechnung, Verträge öffnen, Transferfenster und Saisonstart darf nur der Gastgeber. Die
   * Knöpfe sind dann gesperrt und sagen warum, statt erst nach dem Klick abzulehnen. Eigene Entscheidungen bleiben frei.
   */
  nurHost?: boolean;
  /**
   * VERLÄNGERN ODER FREIGEBEN (Chris 19.11.): je auslaufendem Vertrag eine Entscheidung. Verlängern öffnet die normale
   * Gehaltsverhandlung, Freigeben verkauft zum aktuellen Verkaufspreis (Marktwert × Faktor, wie im Verkaufs-Popup).
   * Fehlt einer der beiden Rückrufe (ältere Aufrufer), führt die Zeile wie bisher nur zum Kader.
   */
  onRenewPlayer?: (input: { playerId: string; playerName: string; contractLength: number | null }) => void;
  onReleasePlayer?: (input: { playerId: string; playerName: string }) => void;
  /** Rückmeldung des Vertragswegs (Fehler/Quittung), damit ein Klick hier nicht stumm bleibt. */
  vertragsFehler?: string | null;
  vertragsMeldung?: string | null;
};

type WechselLaufAntwort = {
  lauf: { status: "laeuft" | "fertig" | "fehler"; gestartetAm: string; fortschritt: { schritt: number; fertig?: number; gesamt?: number }; fehler: string | null } | null;
};

/**
 * Fragt den Hintergrundlauf „Transferfenster öffnen“ ab, solange seine Marke im Spielstand steht. Ist er fertig, lädt die Seite den
 * Spielstand neu.
 */
function useWechselFensterLauf(gameState: GameState, saveId: string, onFertig: () => void) {
  const marke = gameState.seasonState.wechselFensterLauf;
  const offen = Boolean(marke && marke.seasonId === gameState.season.id && gameState.gamePhase === "season_end_management");
  const [stand, setStand] = useState<WechselLaufAntwort["lauf"]>(null);
  const [jetzt, setJetzt] = useState(() => Date.now());
  const [anlauf, setAnlauf] = useState(0);
  const fertigRef = useRef(onFertig);
  fertigRef.current = onFertig;

  useEffect(() => {
    if (!offen) return;
    let beendet = false;
    let uhr: ReturnType<typeof setTimeout> | null = null;
    const frage = async () => {
      try {
        const antwort = (await (await fetch(`/api/season/transition?saveId=${encodeURIComponent(saveId)}`, { cache: "no-store" })).json()) as WechselLaufAntwort;
        if (beendet) return;
        setStand(antwort.lauf);
        setJetzt(Date.now());
        if (antwort.lauf?.status === "fertig") fertigRef.current();
        if (antwort.lauf?.status !== "laeuft") return;
      } catch {
        // Server gerade nicht erreichbar (Neustart): weiter fragen.
      }
      if (!beendet) uhr = setTimeout(() => void frage(), 3000);
    };
    void frage();
    return () => {
      beendet = true;
      if (uhr) clearTimeout(uhr);
    };
  }, [offen, saveId, anlauf]);

  const abgebrochen = offen && stand?.status === "fehler";
  const laeuft = offen && !abgebrochen;
  const f = stand?.status === "laeuft" ? stand.fortschritt : null;
  const innerhalb = f?.gesamt ? (f.fertig ?? 0) / f.gesamt : 0;
  const minuten = stand ? Math.max(0, Math.floor((jetzt - Date.parse(stand.gestartetAm)) / 60000)) : 0;
  return {
    laeuft,
    abgebrochen,
    anteil: f ? (f.schritt - 1 + innerhalb) / WECHSEL_SCHRITTE.length : null,
    text: abgebrochen
      ? `Der Lauf wurde abgebrochen, es ist nichts gebucht: ${stand?.fehler ?? "unbekannter Fehler"}`
      : f
        ? `Die Klubs handeln. Schritt ${f.schritt} von ${WECHSEL_SCHRITTE.length}: ${WECHSEL_SCHRITTE[f.schritt - 1]}${f.gesamt ? ` (${f.fertig ?? 0} von ${f.gesamt})` : ""}. Läuft seit ${minuten} Min., das dauert einige Minuten. Du kannst die Seite offen lassen oder später wiederkommen.`
        : laeuft
          ? "Die Klubs handeln …"
          : null,
    neu: () => {
      setStand(null);
      setAnlauf((n) => n + 1);
    },
  };
}

/**
 * Blocker-Codes in Alltagssprache.
 *
 * Der Server antwortet mit Kuerzeln wie `manual_sponsor_choice_pending`. Die roh anzuzeigen
 * waere derselbe Fehler wie der Debug-Screen, von dem diese Ansicht wegfuehren soll — aber
 * unuebersetzt durchzureichen ist immer noch besser, als sie zu verschlucken.
 */
const BLOCKER_TEXTE: Record<string, string> = {
  manual_sponsor_choice_pending: "Es fehlt noch eine Sponsorenwahl.",
  season_not_complete: "Die Saison ist noch nicht zu Ende gespielt.",
  transfer_window_open: "Das Transferfenster ist noch offen.",
  pending_payout: "Die Sponsorenzahlung dieser Saison ist noch nicht gebucht.",
  vertragsentscheidung_offen: "Über auslaufende Verträge ist noch nicht entschieden — je Spieler verlängern oder freigeben.",
  wechsel_fenster_nicht_geoeffnet: "Erst das Transferfenster zum Saisonwechsel öffnen.",
  server_speicher_knapp: WECHSEL_SPEICHER_KNAPP_TEXT,
};

function blockerText(code: string): string {
  const nackt = code.split(":")[0] ?? code;
  return BLOCKER_TEXTE[nackt] ?? code;
}

/** Der Server hat die Saisonabrechnung nicht gebucht (24.12.): vorher passierte beim Klick sichtbar nichts. */
export function abrechnungNichtGebuchtText(ergebnis: {
  duplicateDetected?: boolean;
  blockingReasons?: string[];
  summary?: { blockingReasons?: string[] };
  error?: string;
}): string {
  if (ergebnis.duplicateDetected) return "Die Abrechnung ist schon gebucht. Bitte die Seite neu laden.";
  const gruende = ergebnis.blockingReasons?.length ? ergebnis.blockingReasons : ergebnis.summary?.blockingReasons?.length ? ergebnis.summary.blockingReasons : ergebnis.error ? [ergebnis.error] : [];
  return `Die Abrechnung wurde nicht gebucht. ${gruende.length > 0 ? Array.from(new Set(gruende.map(blockerText))).join(" · ") : "Der Server hat keinen Grund genannt."}`;
}

function formatValue(value: number | string | null): string {
  if (value == null) return "—";
  if (typeof value === "string") return value;
  return formatLocalePoints(value, 1);
}

/**
 * Auslaufende Verträge des eigenen Teams — Endsaison = die gerade gespielte Saison.
 *
 * ABNAHME 19.11., Fehler F7 (docs/design/abnahme-saison-19-11.md): hier stand der Countdown (`contractLength === 0`). Der sinkt
 * aber erst mit der Alterung in der Saisonende-Kette („Verträge öffnen“). Direkt nach dem letzten Spieltag zeigte die Liste
 * deshalb „Verträge — nichts läuft aus · erledigt“, obwohl alle elf Verträge des Teams ausliefen (die Startseite zeigte zur
 * selben Zeit „11 Verträge laufen aus“). Jetzt dieselbe Wahrheit wie die Startseite: die Endsaison (`laeuftMitDieserSaisonAus`)
 * — vor und nach der Alterung gleich, und nach einer Verlängerung (Endsaison = nächste Saison) nicht mehr auslaufend.
 */
export function countExpiringContracts(gameState: GameState, teamId: string | null): number {
  if (!teamId) return 0;
  return gameState.rosters.filter((entry) => entry.teamId === teamId && laeuftMitDieserSaisonAus(entry, gameState)).length;
}

export default function FoundationSeasonFinalePanel(props: FoundationSeasonFinalePanelProps) {
  const {
    gameState,
    activeTeamId,
    seasonEndPayoutStatus,
    developmentApplied,
    nextSeasonReady,
    busy: busyVonAussen,
    readOnly,
    onApplyPrize,
    onLoadNextSeasonPreview,
    onStartNextSeason,
    onOpenDevelopment,
    onOpenRoster,
    onOpenTransferWindow,
    onOpenWechselFenster,
    onOpenTransfermarkt,
    saveId,
    onWechselLaufFertig,
    workflowError,
    workflowBlockingReasons,
    sponsorChoicePending,
    onOpenSponsors,
    nurHost = false,
    onRenewPlayer,
    onReleasePlayer,
    vertragsFehler,
    vertragsMeldung,
  } = props;
  const [startFrage, setStartFrage] = useState(false);
  const [abrechnungsFehler, setAbrechnungsFehler] = useState<string | null>(null);
  const bucheAbrechnung = async () => {
    setAbrechnungsFehler(null);
    const fehler = await onApplyPrize();
    if (fehler) setAbrechnungsFehler(fehler);
  };
  // Ein Klick genügt (24.12.): prüfen, was der Wechsel verändert, und gleich nachfragen.
  const starteNeueSaison = async () => {
    if (nextSeasonReady || (await onLoadNextSeasonPreview())) setStartFrage(true);
  };
  const entscheidungen = useMemo(() => {
    const offen = offeneVertragsentscheidungen(gameState, activeTeamId);
    const spielerNachId = new Map(gameState.players.map((player) => [player.id, player] as const));
    return offen.map((eintrag) => {
      const spieler = spielerNachId.get(eintrag.playerId);
      const roster = gameState.rosters.find((entry) => entry.id === eintrag.rosterId);
      return {
        ...eintrag,
        name: spieler?.name ?? eintrag.playerId,
        marktwert: spieler ? getPlayerDisplayMarketValue(spieler) : null,
        gehalt: roster?.salary ?? null,
        laufzeit: roster?.contractLength ?? null,
      };
    });
  }, [gameState, activeTeamId]);
  // PER VORVERTRAG WEG (23.12.): wer schon woanders unterschrieben hat, steht hier mit Klub, auch wenn er nicht (mehr) zur Entscheidung steht.
  const abgaenge = useMemo(() => (activeTeamId ? abgaengeDerSaison(gameState, activeTeamId) : []), [gameState, activeTeamId]);
  const abgangVon = new Map(abgaenge.map((a) => [a.playerId, a] as const));
  // Wer schon woanders unterschrieben hat, braucht keine Entscheidung mehr (der Saisonwechsel bucht den Abgang) und zählt nicht als offen.
  const gehtOhnehin = (playerId: string) => abgangVon.get(playerId)?.vollzogen === false;
  const offeneEntscheidungen = entscheidungen.filter((eintrag) => !gehtOhnehin(eintrag.playerId));
  const abgaengeOhneZeile = abgaenge.filter((a) => !entscheidungen.some((eintrag) => eintrag.playerId === a.playerId));
  const lage = useMemo(() => (activeTeamId ? kaderLage(gameState, activeTeamId) : null), [gameState, activeTeamId]);
  const kiEntscheidetVertraege = activeTeamId ? !entscheidetMenschUeberVertraege(gameState, activeTeamId) : false;

  /**
   * Ist das VERKAUFSFENSTER offen — dieselbe Frage, die auch der Server stellt, bevor er einen
   * Verkauf oder eine Verlaengerung durchlaesst. Bewusst `evaluateGamePhaseAction` und nicht
   * ein eigener Phasenvergleich: sonst gaebe es zwei Vorstellungen davon, was gerade erlaubt
   * ist, und die Liste koennte erneut etwas versprechen, das die Regel verbietet.
   *
   * Frueher hiess das hier `transferWindowOpen` und die Zeile versprach „verkaufen und kaufen
   * sind freigeschaltet". Kaufen gehoert aber nicht ans Saisonende (siehe
   * `transfer-window-policy.ts`) — der Name trug die Vermischung mit.
   */
  const sellWindowOpen = useMemo(
    () => evaluateGamePhaseAction(gameState, "renew_contract").allowed,
    [gameState],
  );
  // EIN GEMEINSAMES FENSTER (Chris 18.11.): am Saisonende wird nur noch verlaengert, verkauft wird zusammen
  // mit dem Kaufen im Transferfenster der neuen Saison. Die Texte unten sagen das, statt ein Verkaufsfenster
  // zu versprechen, das es hier nicht mehr gibt.
  const gemeinsamesFenster = istTransferfensterGemeinsam();
  // FENSTER ZUM SAISONWECHSEL (Chris 19.12., Stempel `transferWechsel`): gekauft wird schon nach den Verträgen, nicht erst in der neuen Saison.
  const kaufImWechselFenster = transferWechselAktiv(gameState);
  const fensterOffen = istWechselFensterOffen(gameState);
  const fensterFehlt = wechselFensterNochZuOeffnen(gameState);
  const wechselLauf = useWechselFensterLauf(gameState, saveId, onWechselLaufFertig);
  // Solange die Klubs handeln, schreibt der Server nichts: die anderen Knöpfe warten.
  const busy = busyVonAussen || wechselLauf.laeuft;
  // Nach dem Öffnen ist Verlängern wieder zu; der Schritt „Verträge öffnen“ bleibt trotzdem erledigt.
  const vertraegeGeoeffnet = sellWindowOpen || fensterOffen;
  const kaufHinweis = kaufImWechselFenster ? "Gekauft wird, sobald die Verträge entschieden sind." : "Gekauft wird in der neuen Saison, vor dem 1. Spieltag.";

  // Der Server öffnet die Verträge erst nach der gebuchten Saisonabrechnung (`season_end_cash_settlement_pending`). Vorher
  // bot die Liste den Knopf trotzdem an, und ein Klick tat sichtbar nichts.
  const abrechnungFehlt = !vertraegeGeoeffnet && seasonEndPayoutStatus !== "paid";

  // `buildSeasonReview` ist rein und liest nur den GameState — es gibt hier nichts zu
  // laden. Memoisiert, weil es die komplette Saison durchrechnet.
  const review = useMemo(() => buildSeasonReview(gameState), [gameState]);
  const expiringContracts = useMemo(
    () => countExpiringContracts(gameState, activeTeamId),
    [gameState, activeTeamId],
  );

  const ownRankIndex = activeTeamId ? review.finalTable.findIndex((row) => row.id === activeTeamId) : -1;
  const ownRow = ownRankIndex >= 0 ? review.finalTable[ownRankIndex] : null;
  // Mit zwei Ligen zählt der Platz in der eigenen Liga; die Tabelle stellt Liga 1 vor Liga 2, der Index wäre ein Platz unter allen.
  const ownLiga = ownRow && "leagueTier" in ownRow ? (ownRow.leagueTier as string | null) : null;
  const platzSatz =
    ownRow == null
      ? null
      : ownLiga
        ? `Platz ${ownRow.rank ?? "–"} in ${ownLiga === "liga2" ? "Liga 2" : "Liga 1"} zum Saisonende`
        : `Platz ${ownRankIndex + 1} zum Saisonende`;
  const abzug = useMemo(() => formkartenAbzugFuer(gameState, activeTeamId), [gameState, activeTeamId]);
  const ownObjectives = activeTeamId ? review.objectiveSettlement.byTeamId?.[activeTeamId] ?? null : null;
  const isChampion = Boolean(activeTeamId && review.championTeam?.id === activeTeamId);
  // Gezählt wird genau das, was in der Liste steht (auch „in Gefahr" heißt dort „offen").
  const eigeneZiele = review.objectiveSettlement.rows
    .filter((row) => row.teamId === activeTeamId)
    .map((row) => ({ row, anzeige: saisonzielAnzeige({ gameState, teamId: row.teamId, row, abgerechnet: seasonEndPayoutStatus === "paid" }) }));
  const anzahlZiele = (art: SaisonzielAnzeige["art"]) => eigeneZiele.filter((ziel) => ziel.anzeige.art === art).length;

  const steps: Array<{
    key: string;
    title: string;
    detail: string;
    state: SeasonFinaleStepState;
    action: { label: string; onClick: () => void } | null;
  }> = [
    /**
     * Drei Zustaende, nicht zwei. „Angestossen" und „bezahlt" sind verschiedene Dinge —
     * sie gleichzusetzen war der Fehler, an dem ein Spielstand mit unveraendertem Cash
     * als „erledigt" dastand und der Knopf nicht mehr anfassbar war.
     */
    /**
     * GEMELDET VON CHRIS: „Preisgeld soll nicht ausgezahlt werden hab ich auch nie gesagt."
     *
     * Der Schritt hiess „Sponsoren & Preisgeld buchen" und versprach damit eine Auszahlung, die es
     * nicht gibt: die Preisgeld-Tabelle ist ein Vergleichswert, kein Zahlungsvorgang
     * (`CASH_PRIZE_BENCHMARK_ONLY` — Team-Cash bleibt davon unberührt, und die Preisgeld-Seite
     * schreibt das auch schon so hin). Der Name nennt jetzt, was wirklich passiert.
     *
     * Und er nennt es VOLLSTÄNDIG. „Sponsoren buchen" war die zweite Untertreibung: seit der
     * GuV-Vereinheitlichung läuft an dieser Stelle die komplette Saisonabrechnung — Sponsorgeld,
     * Gehälter, Apron, Gebäude, Kreditraten, Vorstandsziele und zuletzt der Insolvenz-Backstop
     * (`season-end-tail-settlement.ts`). Wer nur „Sponsoren" liest, rechnet mit einer Buchung und
     * bekommt sieben.
     */
    {
      key: "prize",
      title: "Saisonabrechnung buchen",
      detail: (abzug && !abzug.gebucht ? `${formkartenAbzugSatz(abzug)} ` : "") + (
        seasonEndPayoutStatus === "paid"
          ? "Ist gebucht — Sponsorgeld abzüglich Gehälter, dazu Apron, Gebäude, Kreditraten und Vorstandsziele."
          : seasonEndPayoutStatus === "pending_payout"
            ? "Der Schritt lief, aber das Geld ist nie geflossen — das war ein Fehler und ist behoben. Jetzt nachbuchen."
            : "Sponsorgeld abzüglich Gehälter wird gutgeschrieben, dazu Apron, Gebäude, Kreditraten und Vorstandsziele. Das Preisgeld ist ein Vergleichswert und wird nicht ausgezahlt."),
      state:
        seasonEndPayoutStatus === "paid" ? "done" : busy ? "busy" : "ready",
      action:
        seasonEndPayoutStatus === "paid" || readOnly
          ? null
          : {
              label: seasonEndPayoutStatus === "pending_payout" ? "Jetzt nachbuchen" : "Abrechnung buchen",
              onClick: () => void bucheAbrechnung(),
            },
    },
    {
      key: "development",
      title: "Spielerentwicklung ansehen",
      detail: developmentApplied
        ? "Die Saison hat auf deine Spieler gewirkt — im Training siehst du, wer sich wie entwickelt hat."
        : "Wird beim Start der neuen Saison angewendet. Vorher kannst du dir ansehen, was ansteht.",
      state: developmentApplied ? "done" : "ready",
      action: { label: "Zum Training", onClick: onOpenDevelopment },
    },
    /**
     * Der Schritt, der vorher fehlte.
     *
     * Zwischen dem Saisonende und der ersten Phase, in der man verhandeln, verkaufen und
     * kaufen darf, liegen vier Stationen der Saisonende-Kette. Sie liefen bisher nur im
     * Cockpit-Assistenten — einer Ansicht, in die dieser Bildschirm bewusst NICHT schickt.
     * Also stand hier "Im Kader kannst du verhandeln", und im Kader ging nichts.
     */
    {
      key: "transfer-window",
      title: gemeinsamesFenster ? "Verträge öffnen" : "Verkäufe & Verträge öffnen",
      /*
       * BEFUND B3: hier stand „Offen — Verträge verlängern …" NEBEN dem Statuschip „erledigt".
       *
       * Beides stimmte, aber ueber verschiedene Dinge: „Offen" beschrieb das VERKAUFSFENSTER,
       * „erledigt" den SCHRITT, es zu oeffnen. In einer Zeile gelesen ergab das einen
       * Widerspruch — und der Spieler glaubt danach keiner der beiden Angaben mehr.
       *
       * Der Schritt ist erledigt; der Text sagt jetzt, was dadurch moeglich ist, statt den
       * Zustand des Fensters noch einmal zu benennen.
       */
      detail: abrechnungFehlt
        ? `Erst die Saisonabrechnung buchen (Schritt oben), dann lassen sich die Verträge öffnen. ${gemeinsamesFenster ? kaufHinweis : "Gekauft wird in der neuen Saison."}`
        : gemeinsamesFenster
        ? vertraegeGeoeffnet
          ? `Freigeschaltet — du kannst jetzt Verträge verlängern und Spieler verkaufen (Kader und Spielerprofil). ${kaufHinweis}`
          : `Verlängern ist bis dahin gesperrt, Verkaufen geht schon jetzt (Kader und Spielerprofil). Ein Klick schaltet den Saisonwechsel bis zum Verlängern durch. ${kaufHinweis}`
        : sellWindowOpen
          ? "Freigeschaltet — du kannst jetzt Verträge verlängern und Spieler verkaufen. Gekauft wird noch nicht: die Kaufphase kommt in der neuen Saison, vor dem 1. Spieltag."
          : "Verlängern und verkaufen sind bis dahin gesperrt. Ein Klick schaltet den Saisonwechsel bis dorthin durch. Kaufen bleibt zu — das ist ein eigener Schritt in der neuen Saison.",
      state: vertraegeGeoeffnet ? "done" : readOnly || abrechnungFehlt ? "blocked" : busy ? "busy" : "ready",
      action:
        vertraegeGeoeffnet || readOnly || abrechnungFehlt
          ? null
          : { label: gemeinsamesFenster ? "Verträge öffnen" : "Verkäufe & Verträge öffnen", onClick: onOpenTransferWindow },
    },
    {
      key: "contracts",
      title:
        offeneEntscheidungen.length > 0
          ? `Verlängern oder freigeben (${offeneEntscheidungen.length} offen)`
          : expiringContracts === 0
            ? "Verträge — nichts läuft aus"
            : kiEntscheidetVertraege
              ? `Auslaufende Verträge (${expiringContracts}) — die KI entscheidet`
              : `Auslaufende Verträge (${expiringContracts}) — entschieden`,
      detail:
        offeneEntscheidungen.length === 0
          ? expiringContracts === 0
            ? "Kein Vertrag läuft zum Saisonende aus."
            : kiEntscheidetVertraege
              ? "Verträge sind an die KI delegiert: sie verlängert oder gibt frei, sobald die Verträge offen sind."
              : "Über jeden auslaufenden Vertrag ist entschieden."
          : sellWindowOpen
                ? `Pflicht vor der neuen Saison: je Spieler verlängern (Gehaltsverhandlung) oder freigeben. Ob es beim Freigeben eine Ablöse gibt, sagt dir die Rückfrage vorher. Ohne Entscheidung startet keine neue Saison.`
                : "Pflicht vor der neuen Saison: erst „Verträge öffnen“, dann je Spieler verlängern oder freigeben.",
      state: offeneEntscheidungen.length === 0 ? "done" : sellWindowOpen ? "ready" : "blocked",
      // Kein Knopf ins Leere: solange gesperrt ist, was dort zu tun waere, schickt diese Zeile
      // auch niemanden hin. Der Schritt darueber ist dann der einzige, der weiterfuehrt.
      action:
        offeneEntscheidungen.length > 0 && sellWindowOpen && !(onRenewPlayer && onReleasePlayer)
          ? { label: "Zum Kader", onClick: onOpenRoster }
          : null,
    },
    /**
     * Der zweite Schritt, der vorher fehlte — jetzt aber nur noch, wenn wirklich etwas klemmt.
     *
     * Er kam herein, weil der Saisonwechsel an `manual_sponsor_choice_pending` scheiterte, ohne
     * dass diese Liste den Grund ueberhaupt nannte. Ausloeser war damals die offene Wahl selbst
     * (`sponsorChoicePending > 0`) — und die steht am Saisonende IMMER offen, weil die Angebote
     * fuer die neue Saison hier erst erzeugt und erst dort gewaehlt werden.
     *
     * CHRIS: „nimm die Warnung raus für Sponsoren, die werden in s2 sauber dann gepickt."
     *
     * Der Schritt haengt deshalb jetzt am echten Blocker statt an der offenen Wahl. Er
     * verschwindet damit im Normalfall — und erscheint weiterhin, wenn der Abschluss-Gate
     * (`season-completion-service.ts:234`) einen Vertrag fuer die LAUFENDE Saison vermisst. Das
     * ist der Fall, in dem es wirklich nicht weitergeht, und dann fuehrt die Zeile direkt zur
     * Sponsorenseite statt in den Cockpit-Assistenten.
     */
    ...(kaufImWechselFenster
      ? [
          {
            key: "wechsel-fenster",
            title: "Transferfenster zum Saisonwechsel",
            detail: wechselLauf.text
              ? wechselLauf.text
              : fensterOffen
              ? "Offen. Die Klubs haben gehandelt, du kannst kaufen und verkaufen, bis die neue Saison startet."
              : !sellWindowOpen
                ? "Öffnet nach den Verträgen."
                : offeneEntscheidungen.length > 0
                  ? "Erst über alle auslaufenden Verträge entscheiden, dann öffnet das Fenster."
                  : "Vorgemerkte Käufe laufen, die Klubs handeln, Angebote aus dem Ausland kommen. Danach kaufst und verkaufst du selbst. Der Klick kann einige Minuten dauern.",
            state: (fensterOffen
              ? "done"
              : wechselLauf.laeuft
                ? "busy"
                : readOnly || !sellWindowOpen || offeneEntscheidungen.length > 0
                ? "blocked"
                : busy
                  ? "busy"
                  : "ready") as SeasonFinaleStepState,
            action: fensterOffen
              ? { label: "Zum Transfermarkt", onClick: onOpenTransfermarkt }
              : readOnly || !sellWindowOpen || offeneEntscheidungen.length > 0
                ? null
                : wechselLauf.laeuft
                  ? null
                  : {
                      label: wechselLauf.abgebrochen ? "Erneut versuchen" : "Transferfenster öffnen",
                      onClick: () => {
                        wechselLauf.neu();
                        onOpenWechselFenster();
                      },
                    },
          },
        ]
      : []),
    ...(workflowBlockingReasons.includes("manual_sponsor_choice_pending")
      ? [
          {
            key: "sponsor-choice",
            title:
              sponsorChoicePending > 1 ? `Sponsor wählen (${sponsorChoicePending} Teams)` : "Sponsor wählen",
            detail:
              "Ohne Sponsorenvertrag geht der Saisonwechsel nicht weiter. Die Angebote liegen unter Finanzen.",
            state: (readOnly ? "blocked" : "ready") as SeasonFinaleStepState,
            action: readOnly ? null : { label: "Zu den Sponsoren", onClick: onOpenSponsors },
          },
        ]
      : []),
    {
      key: "next-season",
      title: "Neue Saison starten",
      // Sagt hier, wo das Kaufen geblieben ist. Ohne diesen Satz endet die Liste mit einem
      // gesperrten Transfermarkt und ohne Hinweis, wann er aufgeht.
      detail: fensterFehlt
        ? "Erst das Transferfenster zum Saisonwechsel öffnen (Schritt oben)."
        : gemeinsamesFenster
          ? "Schreibt Entwicklung, neuen Spielplan und Formkarten — danach öffnet das Transferfenster: kaufen und verkaufen, vor dem 1. Spieltag."
          : "Schreibt Entwicklung, neuen Spielplan und Formkarten — danach öffnet die Kaufphase, vor dem 1. Spieltag.",
      state: readOnly || entscheidungen.length > 0 || fensterFehlt ? "blocked" : busy ? "busy" : "ready",
      action: readOnly || entscheidungen.length > 0 || fensterFehlt
        ? null
        : { label: "Neue Saison starten", onClick: () => void starteNeueSaison() },
    },
  ];

  // Der erste offene Pflicht-Schritt mit Knopf ist der nächste; nur er bekommt den goldenen Hauptknopf.
  // „Spielerentwicklung ansehen" ist nur ein Blick ins Training und hält nichts auf.
  // Nur diese Aktionen laufen serverseitig unter dem Gastgeber (`HOST_LEVEL_ACTIONS`); „Zum Transfermarkt“ ist nur ein Weg dorthin.
  const nurGastgeber = (step: (typeof steps)[number]) =>
    nurHost &&
    (step.key === "prize" || step.key === "transfer-window" || step.key === "next-season" || (step.key === "wechsel-fenster" && !fensterOffen));
  // Mit Saisonkalender laufen diese Schritte in den drei Wochen der Postseason auf der Startseite; hier stehen sie nur zum Nachlesen.
  const kalender = kalenderFuer(gameState);
  const wochenFuehren = kalender != null && kalender.aktuell.art === "postseason" && !kalender.abgeschlossen;
  const gezeigteSchritte = wochenFuehren
    ? steps.map((step) => (["prize", "transfer-window", "wechsel-fenster", "next-season"].includes(step.key) ? { ...step, action: null } : step))
    : steps;
  const naechsterSchritt = gezeigteSchritte.find((step) => step.key !== "development" && step.action && step.state === "ready" && !nurGastgeber(step))?.key ?? null;

  return (
    <section className="bc nl-season-finale" id="season-finale" data-testid="season-finale">
      <header className="nl-season-finale-hero">
        <div>
          <span className="nl-season-finale-eyebrow">Saison abgeschlossen</span>
          <h2>
            {isChampion
              ? "Du bist Meister."
              : (platzSatz ?? "Die Saison ist durch")}
          </h2>
        </div>
        <p className="nl-season-finale-sub">
          {review.championTeam
            ? (
              <>
                Meister: <TeamLink id={review.championTeam.id}>{review.championTeam.name}</TeamLink>
                {review.championTeam.value != null ? ` · ${formatValue(review.championTeam.value)} Punkte` : ""}
              </>
            )
            : "Kein Meister ermittelt."}
          {ownRow?.value != null ? ` · Du: ${formatValue(ownRow.value)} Punkte` : ""}
        </p>
        {abzug ? (
          <p className="nl-season-finale-abzug" data-testid="season-finale-abzug">{formkartenAbzugSatz(abzug)}</p>
        ) : null}
      </header>

      {/* AUSZEICHNUNGEN. Die gab es schon lange (`buildSeasonReview`: Meister, Spieler der Saison, Kronen, Sterne, Transfer,
          Disziplin); sie standen nur im Cockpit und damit faktisch nirgends. */}
      {review.awards.length > 0 ? (
        <BcPanel titel="Auszeichnungen" className="nl-season-finale-awards" data-testid="season-finale-awards">
          <ul>
            {sichtbareAwards(review.awards).map((award) => (
              <li key={award.awardId} className={`nl-season-finale-award is-${award.category}`}>
                <span className="nl-season-finale-award-label">{award.label}</span>
                <strong>
                  {award.winnerType === "team" ? <TeamLink id={award.winnerId}>{award.winnerName}</TeamLink> : <SpielerLink id={award.winnerId}>{award.winnerName}</SpielerLink>}
                </strong>
                <small>{award.reason}</small>
              </li>
            ))}
          </ul>
        </BcPanel>
      ) : null}

      {/* BOARD-ABRECHNUNG. Ein verfehltes Ziel ist hier eine Bilanz, kein Hindernis —
          deshalb steht es als Ergebnis da und nicht als Warnung am Weiter-Knopf. */}
      {ownObjectives ? (
        <BcPanel
          titel="Deine Saisonziele"
          className="nl-season-finale-board"
          data-testid="season-finale-board"
          kopfInhalt={
            <p className="nl-season-finale-bilanz">
              <strong>{anzahlZiele("erfuellt")}</strong> erfüllt · <strong>{anzahlZiele("verfehlt")}</strong> verfehlt
              {anzahlZiele("offen") > 0 ? (
                <> · {anzahlZiele("offen")} offen{seasonEndPayoutStatus === "paid" ? "" : " bis zur Abrechnung"}</>
              ) : null}
              {anzahlZiele("bewertet") > 0 ? <> · {anzahlZiele("bewertet")} bewertet</> : null}
            </p>
          }
        >
          <ul>
            {eigeneZiele.map(({ row, anzeige }) => (
              <li key={row.objectiveId ?? row.label} className={`is-${anzeige.art === "erfuellt" ? "completed" : anzeige.art === "verfehlt" ? "failed" : "open"}`}>
                <span>{row.label}</span>
                <small>{anzeige.wort}</small>
              </li>
            ))}
          </ul>
        </BcPanel>
      ) : null}

      {/* WAS DER SERVER SAGT. Vorher landete das ausschliesslich im Cockpit — hier sah eine
          Ablehnung aus wie ein toter Knopf. Ein Fehler wiegt schwerer als ein Blocker, deshalb
          steht er zuerst und beides erscheint nie gleichzeitig doppelt. */}
      {workflowError ? (
        <p className="text-negative nl-season-finale-error" role="alert" data-testid="season-finale-error">
          {workflowError.split(" · ").map(blockerText).join(" · ")}
        </p>
      ) : workflowBlockingReasons.length > 0 ? (
        <div className="nl-season-finale-blockers" data-testid="season-finale-blockers">
          <strong>Das hält den Saisonwechsel noch auf:</strong>
          <ul>
            {workflowBlockingReasons.map((code) => (
              <li key={code}>{vertragsSperrText(gameState, code) ?? kaderUeberhangText(gameState, code) ?? blockerText(code)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <BcPanel titel="Das steht jetzt an" className="nl-season-finale-steps" data-testid="season-finale-steps">
        {wochenFuehren ? (
          <p className="nl-season-finale-wochen" data-testid="season-finale-wochen">
            Der Saisonwechsel läuft in diesem Spiel über die drei Wochen der Postseason auf der Startseite.
          </p>
        ) : null}
        <ol>
          {gezeigteSchritte.map((step) => (
            <li key={step.key} className={`nl-season-finale-step is-${step.state}`} data-step={step.key}>
              <div className="nl-season-finale-step-text">
                <strong>{step.title}</strong>
                <small>{step.detail}</small>
                {step.key === "wechsel-fenster" && wechselLauf.anteil != null ? (
                  <progress className="nl-season-finale-fortschritt" max={1} value={wechselLauf.anteil} data-testid="season-finale-wechsel-fortschritt" />
                ) : null}
              </div>
              {step.action && nurGastgeber(step) ? (
                <span className="nl-season-finale-step-host">
                  <button type="button" className="bc-btn" disabled title="Das geht nur vom Host-Platz aus" data-testid="season-finale-nur-host">
                    {step.action.label}
                  </button>
                  <small>nur Host</small>
                </span>
              ) : step.action ? (
                <button
                  type="button"
                  className={step.key === naechsterSchritt ? "bc-btn bc-btn--haupt" : "bc-btn"}
                  disabled={busy || readOnly}
                  onClick={step.action.onClick}
                >
                  {step.action.label}
                </button>
              ) : (
                <span className="nl-season-finale-step-done">{step.state === "done" ? "erledigt" : "—"}</span>
              )}
              {step.key === "prize" && abrechnungsFehler && seasonEndPayoutStatus !== "paid" ? (
                <p className="nl-season-finale-vertraege-hinweis is-error" role="alert" data-testid="season-finale-abrechnung-fehler">
                  {abrechnungsFehler}
                </p>
              ) : null}
              {step.key === "contracts" && entscheidungen.length > 0 && onRenewPlayer && onReleasePlayer ? (
                <ul className="nl-season-finale-vertraege" data-testid="season-finale-vertragsentscheidungen">
                  {[...entscheidungen].sort((x, y) => Number(gehtOhnehin(x.playerId)) - Number(gehtOhnehin(y.playerId))).map((eintrag) => (
                    <li key={eintrag.rosterId} data-player={eintrag.playerId}>
                      <span>
                        <strong><SpielerLink id={eintrag.playerId}>{eintrag.name}</SpielerLink></strong>
                        <small>
                          {abgangVon.has(eintrag.playerId) ? `Hat bei ${abgangVon.get(eintrag.playerId)!.klub} unterschrieben · ` : ""}
                          {eintrag.marktwert != null ? `MW ${formatValue(eintrag.marktwert)} C` : "MW —"}
                          {eintrag.gehalt != null ? ` · Gehalt ${formatValue(eintrag.gehalt)} C` : ""}
                          {eintrag.nachzuholen ? " · Vertrag schon ausgelaufen" : ""}
                        </small>
                      </span>
                      {gehtOhnehin(eintrag.playerId) ? (
                        <em className="nl-season-finale-geht" data-testid="season-finale-geht">geht zum Saisonende</em>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="bc-btn bc-btn--klein"
                            disabled={busy || readOnly || !(sellWindowOpen || eintrag.nachzuholen)}
                            onClick={() => onRenewPlayer({ playerId: eintrag.playerId, playerName: eintrag.name, contractLength: eintrag.laufzeit })}
                            data-testid="season-finale-verlaengern"
                          >
                            Verlängern
                          </button>
                          <button
                            type="button"
                            className="bc-btn bc-btn--klein"
                            disabled={busy || readOnly || !(sellWindowOpen || eintrag.nachzuholen)}
                            onClick={() => onReleasePlayer({ playerId: eintrag.playerId, playerName: eintrag.name })}
                            data-testid="season-finale-freigeben"
                          >
                            Freigeben
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
              {step.key === "contracts" && abgaengeOhneZeile.length > 0 ? (
                <div className="nl-season-finale-abgaenge" data-testid="season-finale-abgaenge">
                  <strong>Schon woanders unterschrieben (ablösefrei):</strong>
                  <ul>
                    {abgaengeOhneZeile.map((a) => (
                      <li key={a.playerId}>
                        <SpielerLink id={a.playerId}>{a.name}</SpielerLink> → {a.klub}
                        {a.vollzogen ? "" : " (geht zum Saisonende)"}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {step.key === "contracts" && lage && lage.kader > 0 && lage.sicher < lage.minimum ? (
                <p className="nl-season-finale-vertraege-hinweis is-error" role="alert" data-testid="season-finale-kader-minimum">
                  Kader unter dem Minimum. {kaderMinimumSatz(lage)}
                </p>
              ) : null}
              {step.key === "contracts" && (vertragsFehler || vertragsMeldung) ? (
                <p
                  className={vertragsFehler ? "nl-season-finale-vertraege-hinweis is-error" : "nl-season-finale-vertraege-hinweis"}
                  role={vertragsFehler ? "alert" : "status"}
                  data-testid="season-finale-vertragshinweis"
                >
                  {vertragsFehler ?? vertragsMeldung}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      </BcPanel>
      {startFrage ? (
        <Rueckfrage
          titel="Neue Saison starten?"
          text="Das schreibt Entwicklung, neuen Spielplan und Formkarten und lässt sich nicht zurücknehmen."
          jaText="Neue Saison starten"
          onNein={() => setStartFrage(false)}
          onJa={() => {
            setStartFrage(false);
            onStartNextSeason();
          }}
        />
      ) : null}
    </section>
  );
}
