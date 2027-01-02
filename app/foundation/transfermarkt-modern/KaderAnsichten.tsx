"use client";

import { zusageVerkaufHinweis } from "@/lib/morale/zusage-verkauf";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { verlaengernSperrText } from "@/lib/contracts/verlaengerung-in-saison";
import { TransferlisteMarke } from "@/app/foundation/transferliste/TransferlisteMarke";
import { LeidenMarken } from "@/components/foundation/leiden";
import { PassendText } from "@/components/foundation/PassendText";
import SpielerBildUndFigur from "@/app/foundation/shared/SpielerBildUndFigur";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  stammInDisziplinen,
  wirkungOhneSpieler,
  type LigaStaerken,
  type StaerkeSpieler,
} from "@/lib/market/transfermarkt-kaderstaerke";
import type { TransfermarktSellPreview } from "@/lib/market/transfermarkt-sell-service";
import { marktGrundText } from "@/lib/market/transfermarkt-gruende";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";

import { translateSellBlockingReason } from "@/app/foundation/transfermarkt-v2/transfer-sell-view-labels";
import { nameKlickAuswahlUndProfil } from "@/app/foundation/shared/klickregel";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { vormerkAnzeigeFuer, vormerkMarkerNachEintrag } from "@/lib/market/vormerk-anzeige";
import { pronomen } from "@/lib/text/pronomen";
import { kaderVerkaufsWarnung } from "@/lib/market/erwarteter-kader";
import { kaderWarnung, vormerkSatz } from "@/lib/market/vormerk-regel";
import { betragC, de, jeSpieltag } from "./tm-format";
import { postJson, schreibKontext } from "./tm-daten";
import type { TransfermarktV2RosterRow } from "./tm-typen";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { tastenBereich, tastenListe } from "@/lib/foundation/tastatur-fenster";
import VertragAufloesenDialog from "./VertragAufloesenDialog";
import { AbschiedZeile } from "./verkaufs-kontext";
import VerkaufsWege from "./VerkaufsWege";
import { useInteresse } from "./use-interesse";
import { useVermittler } from "./use-vermittler";
import { WerIhnWillFenster, WerIhnWillKasten } from "./WerIhnWill";
import { interesseStufenAktivFuer } from "@/lib/resolve/interesse-stufen";
import KaderraengeListe from "./KaderraengeListe";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { ersteGedeckteSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

/**
 * VERKAUF und VERTRÄGE im selben Fenster wie der Markt (Mockup 18.11.). Beide Ansichten zeigen die Saison-Leistung
 * je Spieler (PP mit Liga-Rang), damit man beurteilen kann, ob ein Verkauf bzw. eine Verlängerung sinnvoll ist
 * (Chris, 18.11.). Form und Moral folgen, sobald `claude/form-moral-bau-18-11` auf main ist (Spalte ist vorbereitet).
 */

type Props = {
  modus: "verkauf" | "vertrag";
  saveId: string;
  seasonId: string;
  teamId: string;
  teamKuerzel: string;
  source: "sqlite" | "prisma";
  controlMode: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  rosterRows: TransfermarktV2RosterRow[];
  spieler: StaerkeSpieler[];
  staerken: LigaStaerken;
  verletzt: ReadonlySet<string>;
  disziplinNamen: Record<string, string>;
  disziplinIds: string[];
  playerRatingsById?: Map<string, { ovrRank?: number | null; ppsSeasonRank?: number | null; mvsRank?: number | null; ppsSeason?: number | null }>;
  cash: number | null;
  teamGehalt: number | null;
  kaderMin: number;
  /** Quote der Vorstand-Freigabe (0..1); `null` = keine Daten. */
  freigabeQuote?: number | null;
  darfVerwalten: boolean;
  kannVerkaufen: boolean;
  verkaufSperre: string | null;
  onVerlaengern: (playerId: string) => void;
  /** Öffnet das Profil des Spielers (Klickregel 19.11.: Klick auf das Ausgewählte, Name, Enter). */
  onProfil: (playerId: string) => void;
  onFertig: (art: "verkauf" | "verlaengerung", text: string) => Promise<void> | void;
  /** Fenster „Transferliste“ (22.12.), dasselbe wie in Profil und Teamansicht. */
  openTransferliste?: (playerId: string) => void;
};

type SellAntwort = { success?: boolean; summary?: TransfermarktSellPreview | null; error?: string };

/** Antwort von `/api/transfermarkt/sell-vormerken` (Stempel `transferMitte`, Chris 18.12.). */
type VormerkAntwort = {
  success?: boolean;
  error?: string;
  regelAktiv?: boolean;
  fensterZurMitteOffen?: boolean;
  mittelSpieltag?: number | null;
  /** Fenster, das eine Vormerkung jetzt ausfuehren wuerde (erste Haelfte "mitte", danach "wechsel"). */
  naechstesFenster?: "mitte" | "wechsel";
  vormerkungen?: Array<{ activePlayerId: string; vermittler?: unknown }>;
};



function Laufzeit({ bis }: { bis: number | null }) {
  return <VertragsEnde saison={bis} className="lz-ende t" />;
}

/** Sortierbarer Spaltenkopf der Kader-Tabellen: Klick sortiert, nochmal klicken dreht die Richtung. */
function SK({ k, re, children }: { k: { aktiv: boolean; pfeil: string; ariaSort: "ascending" | "descending" | "none"; onKlick: () => void }; re?: boolean; children: string }) {
  return (
    <span
      className={`${re ? "re " : ""}${k.aktiv ? "so" : ""}`.trim() || undefined}
      style={{ cursor: "pointer" }}
      role="button"
      tabIndex={0}
      aria-sort={k.ariaSort}
      title="Klick sortiert · nochmal klicken dreht die Richtung"
      onClick={k.onKlick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          k.onKlick();
        }
      }}
    >
      {children}
      {k.pfeil}
    </span>
  );
}

export default function KaderAnsichten(props: Props) {
  const { modus, teamId } = props;
  // Marker „geht“ / „bleibt“ (Stempel `transferImmer`): dieselbe Rechenstelle wie Chronik und Finanzen, nur das eigene Team.
  const vormerkGameState = useFoundationStateOptional()?.gameState ?? null;
  const vormerkMarker = useMemo(() => (vormerkGameState ? vormerkMarkerNachEintrag(vormerkAnzeigeFuer(vormerkGameState, teamId), vormerkGameState) : null), [vormerkGameState, teamId]);
  // Verlängern, das der Server ablehnen würde, steht gesperrt da statt ins Verhandlungsfenster zu führen (Saison-1-Draft-Picks).
  const verlaengernSperre = (playerId: string) =>
    vormerkGameState ? verlaengernSperrText(vormerkGameState, vormerkGameState.rosters?.find((r) => r.teamId === teamId && r.playerId === playerId)) : null;
  // Sofortige Anzeige (Auftrag 0c): ein verkaufter Spieler verschwindet aus der Liste, sobald der Server bestaetigt hat —
  // das Nachladen des ganzen Spielstands laeuft danach im Hintergrund und ersetzt diese Zeilen ohnehin.
  const [verkaufteIds, setVerkaufteIds] = useState<ReadonlySet<string>>(() => new Set());
  const rosterRows = useMemo(
    () => (verkaufteIds.size === 0 ? props.rosterRows : props.rosterRows.filter((r) => !verkaufteIds.has(r.activePlayerId))),
    [props.rosterRows, verkaufteIds],
  );
  // Die Kopfzeile folgt dem Verkauf sofort (23.12.): solange das Teamgehalt noch den Stand davor nennt, wird das Gehalt abgezogen.
  const [verkauftGehalt, setVerkauftGehalt] = useState<{ vorher: number | null; abzug: number }>({ vorher: null, abzug: 0 });
  const kopfGehalt = verkauftGehalt.vorher != null && props.teamGehalt === verkauftGehalt.vorher ? verkauftGehalt.vorher - verkauftGehalt.abzug : props.teamGehalt;
  const merkeVerkauftesGehalt = (gehalt: number | null | undefined) =>
    setVerkauftGehalt((alt) => ({ vorher: props.teamGehalt, abzug: (alt.vorher === props.teamGehalt ? alt.abzug : 0) + (gehalt ?? 0) }));
  const [wahl, setWahl] = useSeitenStand<string | null>("tm:verkaufWahl", null);
  const [vorschauRoh, setVorschau] = useState<TransfermarktSellPreview | null>(null);
  const [vorschauFehler, setVorschauFehler] = useState<string | null>(null);
  const [vorschauLaedt, setVorschauLaedt] = useState(false);
  const [bestaetigen, setBestaetigen] = useState(false);
  const [aufloesenOffen, setAufloesenOffen] = useState(false);
  const [busy, setBusy] = useState(false);
  const schluessel = useRef<string>("");
  // VERKAUF VORMERKEN (Stempel `transferMitte`): ausserhalb des Fensters geht ein Spieler erst zum naechsten Fenster (zum Wert dann).
  const [vormerk, setVormerk] = useState<VormerkAntwort | null>(null);
  // TRANSFERLISTE (TL1): eigene Liste des Teams, hoechstens 3, nur ein Signal; jederzeit setz- und entfernbar.
  // Spaltenköpfe sortieren (Designregel 21.11.): erster Klick Standardrichtung, zweiter dreht. Start: Marktwert absteigend.
  const { sortiert, kopf } = useTabellenSortierung(
    rosterRows,
    {
      name: { wert: (r) => r.name, standard: "auf" },
      stamm: { wert: (r) => stammInDisziplinen({ spieler: props.spieler, staerken: props.staerken, teamId, disziplinIds: props.disziplinIds, playerId: r.playerId, ausgeschlossen: props.verletzt }) },
      mw: { wert: (r) => r.marketValue ?? 0 },
      gehalt: { wert: (r) => r.salary ?? 0 },
      pp: { wert: (r) => props.playerRatingsById?.get(r.playerId)?.ppsSeason ?? r.pps ?? null },
      laufzeit: { wert: (r) => r.contractLength ?? 0 },
      status: { wert: (r) => ((r.contractLength ?? 0) <= 1 ? 0 : 1), standard: "auf" },
    },
    { key: "mw", richtung: "ab" },
  );
  const gewaehlt = sortiert.find((r) => r.playerId === wahl) ?? sortiert[0] ?? null;
  // Die Vorschau des vorigen Spielers gilt nie für den neu gewählten.
  const vorschau = vorschauRoh?.activePlayer?.id === gewaehlt?.activePlayerId ? vorschauRoh : null;
  const gewaehltPr = pronomen(vormerkGameState?.players?.find((p) => p.id === gewaehlt?.playerId));
  // Mindestkader aus der gemeinsamen Regel des Spielstands (nie eine feste Zahl).
  const kaderWarnText = vormerkGameState
    ? kaderVerkaufsWarnung(vormerkGameState, teamId, gewaehlt?.playerId ?? null, vorschau?.rosterBefore, pflichtKaderFuer(vormerkGameState))
    : kaderWarnung(vorschau?.rosterBefore, props.kaderMin);
  // SPIELERVERMITTLER (19.12.): Preisspanne des gewaehlten Spielers und die Vermittler-Auftraege des Teams.
  const vermittlung = useVermittler({
    aktiv: modus === "verkauf" && props.source === "sqlite" && Boolean(gewaehlt),
    saveId: props.saveId,
    teamId,
    activePlayerId: gewaehlt?.activePlayerId ?? null,
    source: props.source,
    controlMode: props.controlMode,
    roomContext: props.roomContext,
    onGeaendert: async (antwort) => {
      await ladeVormerkung("lesen");
      // Im offenen Fenster hat der Vermittler gerade verkauft: Spielstand, Kader und Kasse neu laden.
      if (antwort?.sofort === "verkauft" && gewaehlt) {
        const verkaufteId = gewaehlt.activePlayerId;
        setVerkaufteIds((alt) => new Set([...alt, verkaufteId]));
        merkeVerkauftesGehalt(gewaehlt.salary);
        setWahl(null);
        void Promise.resolve(props.onFertig("verkauf", `${gewaehlt.name} ist über den Spielervermittler verkauft.`)).catch(() => {});
      }
    },
  });
  const vermittler = vermittlung.daten;
  const vermittlerAuftrag = gewaehlt ? (vermittler?.auftraege ?? []).find((z) => z.activePlayerId === gewaehlt.activePlayerId) ?? null : null;
  /** Mit Spielervermittler gibt es keinen Sofortverkauf mehr in der Oberflaeche (Chris 22.12.); ohne ihn bliebe sonst kein Weg. */
  const ohneVermittler = props.source !== "sqlite" || vermittler?.regelAktiv === false;

  // „Wer ihn will“ (Stempel `interesseStufen`): nur eigene, selbst gefuehrte Teams fragen den Server.
  const [interesseOffen, setInteresseOffen] = useState(false);
  const interesse = useInteresse({
    aktiv: modus === "verkauf" && props.source === "sqlite" && props.darfVerwalten && props.controlMode !== "ai" && props.controlMode !== "passive" && Boolean(vormerkGameState && interesseStufenAktivFuer(vormerkGameState)),
    saveId: props.saveId,
    teamId,
    playerId: gewaehlt?.playerId ?? null,
    controlMode: props.controlMode,
    roomContext: props.roomContext,
    stand: `${(vormerkGameState?.seasonState.angebote ?? []).length}|${JSON.stringify(vermittler?.bieter?.ergebnis ?? null)}`,
  });

  useEffect(() => {
    setBestaetigen(false);
    setInteresseOffen(false);
  }, [gewaehlt?.playerId, modus]);

  async function ladeVormerkung(aktion: "lesen" | "vormerken" | "zuruecknehmen", activePlayerId?: string) {
    try {
      const { daten } = await postJson<VormerkAntwort>(
        "/api/transfermarkt/sell-vormerken",
        schreibKontext(
          { saveId: props.saveId, teamId, activePlayerId, aktion, source: props.source },
          { teamId, controlMode: props.controlMode, roomContext: props.roomContext },
        ),
      );
      setVormerk(daten);
      if (aktion !== "lesen" && daten.success === false) setVorschauFehler(marktGrundText(daten.error) ?? "Die Zusage hat nicht geklappt.");
    } catch {
      setVorschauFehler("Die Zusage hat nicht geklappt.");
    }
  }

  useEffect(() => {
    if (modus !== "verkauf" || props.source !== "sqlite") return;
    // Vormerkungen gibt der Server nur fuer selbst gefuehrte Teams heraus; fremde und KI-Teams gar nicht erst fragen (403).
    if (props.darfVerwalten && props.controlMode !== "ai" && props.controlMode !== "passive") void ladeVormerkung("lesen");
    else setVormerk(null);
  }, [modus, props.saveId, teamId, props.darfVerwalten, props.controlMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Verkaufs-Vorschau (Trockenlauf) für den gewählten Spieler.
  useEffect(() => {
    if (modus !== "verkauf" || !gewaehlt || props.source !== "sqlite") {
      setVorschau(null);
      return;
    }
    // Die Vorschau gibt der Server nur fuer selbst gefuehrte Teams heraus: bei "Nur Ansicht" nicht fragen (403 in der Konsole).
    if (!props.darfVerwalten || props.controlMode === "ai" || props.controlMode === "passive") {
      setVorschau(null);
      setVorschauLaedt(false);
      setVorschauFehler(null);
      return;
    }
    const abbruch = new AbortController();
    setVorschauLaedt(true);
    setVorschauFehler(null);
    void (async () => {
      try {
        const { daten } = await postJson<SellAntwort>(
          "/api/transfermarkt/sell",
          schreibKontext(
            { saveId: props.saveId, seasonId: props.seasonId, teamId, activePlayerId: gewaehlt.activePlayerId, dryRun: true, source: props.source },
            { teamId, controlMode: props.controlMode, roomContext: props.roomContext },
          ),
          abbruch.signal,
        );
        if (abbruch.signal.aborted) return;
        setVorschau(daten.summary ?? null);
        if (!daten.summary) setVorschauFehler(marktGrundText(daten.error) ?? "Vorschau konnte nicht geladen werden.");
      } catch {
        if (!abbruch.signal.aborted) setVorschauFehler("Vorschau konnte nicht geladen werden.");
      } finally {
        if (!abbruch.signal.aborted) setVorschauLaedt(false);
      }
    })();
    return () => abbruch.abort();
  }, [modus, gewaehlt?.activePlayerId, props.saveId, props.seasonId, props.source, teamId, props.darfVerwalten, props.controlMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const wirkungen = useMemo(() => {
    if (!gewaehlt) return [];
    return props.disziplinIds.map((d) =>
      wirkungOhneSpieler({ spieler: props.spieler, staerken: props.staerken, teamId, disziplinId: d, playerId: gewaehlt.playerId, ausgeschlossen: props.verletzt }),
    );
  }, [gewaehlt, props.disziplinIds, props.spieler, props.staerken, props.verletzt, teamId]);

  const stamm = useMemo(
    () => (gewaehlt ? stammInDisziplinen({ spieler: props.spieler, staerken: props.staerken, teamId, disziplinIds: props.disziplinIds, playerId: gewaehlt.playerId, ausgeschlossen: props.verletzt }) : 0),
    [gewaehlt, props.disziplinIds, props.spieler, props.staerken, props.verletzt, teamId],
  );

  // Stempel `vertragAufloesen`: der Knopf gilt immer, auch ohne offenes Fenster. Ist der Verkaufsweg selbst schon eine Aufloesung (kein Kaeufer), ersetzt er "Verkaufen".
  const vorschauPasst = vorschau != null;
  const aufloesung = vorschauPasst ? vorschau?.vertragAufloesung ?? null : null;
  const nurAufloesung = Boolean(aufloesung && vorschau?.aufloesung);
  // "Danach": ausserhalb der Fenster bucht der Verkauf nichts, die Aufloesung aber schon; dann zeigen die Zeilen ihre Folgen.
  const danach =
    nurAufloesung && vorschau && !vorschau.canSell
      ? {
          kasse: vorschau.cashBefore != null ? vorschau.cashBefore - (aufloesung?.sofort ?? 0) : null,
          gehalt: vorschau.teamSalaryBefore != null ? Math.max(0, vorschau.teamSalaryBefore - (vorschau.salaryReduction ?? 0)) : null,
          kader: vorschau.rosterBefore != null ? Math.max(0, vorschau.rosterBefore - 1) : null,
        }
      : { kasse: vorschau?.cashAfter ?? null, gehalt: vorschau?.teamSalaryAfter ?? null, kader: vorschau?.rosterAfter ?? null };

  const gehaltDanach = vorschau?.teamSalaryBefore != null ? Math.max(0, vorschau.teamSalaryBefore - (vorschau.salaryReduction ?? 0)) : null;
  /** „zur Saisonmitte (Spieltag 10)“; `null`, solange das Fenster offen ist oder die Regel keine Fenster kennt. */
  const wechselZeit = vormerk?.regelAktiv && !vormerk.fensterZurMitteOffen && !vorschau?.canSell
    ? vormerk.naechstesFenster === "wechsel" ? "zum Saisonwechsel" : `zur Saisonmitte${vormerk.mittelSpieltag ? ` (Spieltag ${vormerk.mittelSpieltag})` : ""}`
    : null;

  async function verkaufen(aufloesen?: boolean) {
    if (!gewaehlt || busy) return;
    setBusy(true);
    setVorschauFehler(null);
    try {
      const { ok, daten } = await postJson<SellAntwort>(
        "/api/transfermarkt/sell",
        schreibKontext(
          { saveId: props.saveId, seasonId: props.seasonId, teamId, activePlayerId: gewaehlt.activePlayerId, idempotencyKey: (schluessel.current ||= `verkauf-${gewaehlt.activePlayerId}-${Date.now().toString(36)}`), dryRun: false, source: props.source, ...(aufloesen ? { aufloesen: true } : {}) },
          { teamId, controlMode: props.controlMode, roomContext: props.roomContext },
        ),
      );
      if (!ok || daten.error || !daten.summary?.canSell) {
        setVorschauFehler(marktGrundText(daten.error) ?? (daten.summary?.blockingReasons?.[0] ? translateSellBlockingReason(daten.summary.blockingReasons[0]) : null) ?? "Verkauf konnte nicht bestätigt werden.");
        setBestaetigen(false);
        return;
      }
      schluessel.current = "";
      const verkaufteId = gewaehlt.activePlayerId;
      setVerkaufteIds((alt) => new Set([...alt, verkaufteId]));
      merkeVerkauftesGehalt(gewaehlt.salary);
      setWahl(null);
      setBestaetigen(false);
      setAufloesenOffen(false);
      // Nicht abwarten: der Knopf wird sofort wieder frei, der Nachlauf (Spielstand, Markt, Historie) laeuft im Hintergrund.
      void Promise.resolve(props.onFertig("verkauf", `${aufloesen ? `${gewaehlt.name} ist freigestellt` : daten.summary.aufloesung ? `Vertrag mit ${gewaehlt.name} aufgelöst` : `${gewaehlt.name} verkauft`}: Kasse ${betragC(daten.summary.cashBefore)} → ${betragC(daten.summary.cashAfter)}.`)).catch(() => {});
    } catch {
      setVorschauFehler("Verkauf konnte nicht bestätigt werden.");
    } finally {
      setBusy(false);
    }
  }

  function leistung(r: TransfermarktV2RosterRow) {
    const bewertung = props.playerRatingsById?.get(r.playerId);
    const pps = bewertung?.ppsSeason ?? r.pps;
    return { pps, rang: bewertung?.ppsSeasonRank ?? null };
  }

  // Gehaltslast je Saison: ein Vertrag mit Restlaufzeit n zählt in den nächsten n Saisons.
  const last = useMemo(() => {
    const jahre = [0, 1, 2, 3].map(() => 0);
    for (const r of rosterRows) {
      const n = Math.max(0, Math.min(4, r.contractLength ?? 0));
      for (let i = 0; i < n; i += 1) jahre[i] += r.salary ?? 0;
    }
    return jahre;
  }, [rosterRows]);
  const lastMax = Math.max(1, ...last);
  // Erste Saison der Säulen: nach der Saisonende-Alterung zählt der Countdown ab der kommenden Saison.
  const lastBasis = vormerkGameState ? (hasSeasonEndContractTickApplied(vormerkGameState) ? ersteGedeckteSaisonNummer(vormerkGameState) : getCurrentSeasonNumber(vormerkGameState)) : null;
  const auslaufend = sortiert.filter((r) => (r.contractLength ?? 0) <= 1);

  const kopfSpalten = modus === "verkauf";

  // Die Verkaufswege stehen in der rechten Spalte und, mit Stempel `interesseStufen`, auch in „Wer ihn will“.
  const wege = (gewaehlt: TransfermarktV2RosterRow, vorOeffnen?: () => void) => (
        <VerkaufsWege
          name={gewaehlt.name}
          gender={gewaehltPr.key}
          marktwert={vorschau?.abloese?.marktwert ?? gewaehlt.marketValue ?? null}
          kaufpreis={vorschauPasst ? vorschau?.activePlayer?.purchasePrice ?? null : null}
          abloese={vorschauPasst ? vorschau?.abloese : null}
          vertragBis={vertragsEndSaisonFuerSpieler(vormerkGameState, gewaehlt.playerId, teamId)}
          wechselZeit={wechselZeit}
          vermittler={vermittler ? {
            regelAktiv: Boolean(vermittler.regelAktiv),
            angebot: vermittler.angebot ?? null,
            wege: vermittler.wege ?? null,
            bieter: vermittler.bieter ?? null,
            auftrag: vermittlerAuftrag,
            anzahl: (vermittler.auftraege ?? []).length,
            max: vermittler.max ?? 3,
            sperre: vermittler?.sperre ?? null,
            busy: vermittlung.busy,
            meldung: vermittlung.meldung,
            beauftragen: vermittlung.beauftragen,
            zurueck: vermittlung.zurueck,
            mitZusage: vermittler.mitZusage,
            antworte: vermittlung.antworte,
          } : null}
          verletzt={props.verletzt.has(gewaehlt.playerId)}
          darfVerwalten={props.darfVerwalten}
          transferliste={vormerkGameState ? {
            gameState: vormerkGameState,
            playerId: gewaehlt.playerId,
            onOeffnen: props.darfVerwalten && props.openTransferliste ? () => { vorOeffnen?.(); props.openTransferliste?.(gewaehlt.playerId); } : undefined,
          } : null}
        />
  );

  return (
    <div className="vk" data-testid={modus === "verkauf" ? "tm-verkauf" : "tm-vertrag"}>
      <section className="pan" aria-label={modus === "verkauf" ? "Mein Kader" : "Meine Verträge"} {...tastenListe('[data-testid="tm-kaderzeile"]', { haupt: true })}>
        <div className="pk">
          <h2>{modus === "verkauf" ? "Mein Kader" : "Verträge"}</h2>
          <span className="sp" />
          <span className="gk">{sortiert.length} Spieler · Gehalt {betragC(kopfGehalt)} je Saison · {betragC(jeSpieltag(kopfGehalt), 2)} je Spieltag</span>
        </div>
        <div className={`kt${kopfSpalten ? "" : " vt"}`} style={{ ["--zeilen" as string]: Math.max(10, sortiert.length) }}>
          <div className="mz kopf">
            {kopfSpalten ? (
              <>
                <span /><SK k={kopf("name")}>Spieler</SK><SK k={kopf("stamm")}>Stamm in</SK><SK k={kopf("mw")} re>Marktwert</SK><SK k={kopf("gehalt")} re>je Saison</SK><SK k={kopf("gehalt")} re>je Spieltag</SK><SK k={kopf("pp")}>Saison-PP</SK><span /><SK k={kopf("laufzeit")}>Vertrag</SK>
              </>
            ) : (
              <>
                <span /><SK k={kopf("name")}>Spieler</SK><SK k={kopf("pp")}>Saison-PP</SK><SK k={kopf("gehalt")} re>je Saison</SK><SK k={kopf("gehalt")} re>je Spieltag</SK><span /><SK k={kopf("laufzeit")}>Vertrag</SK><SK k={kopf("status")}>Status</SK><span />
              </>
            )}
          </div>
          {sortiert.map((r) => {
            const l = leistung(r);
            const stammR = stammInDisziplinen({ spieler: props.spieler, staerken: props.staerken, teamId, disziplinIds: props.disziplinIds, playerId: r.playerId, ausgeschlossen: props.verletzt });
            const aus = (r.contractLength ?? 0) <= 1;
            const verletzt = props.verletzt.has(r.playerId);
            const name = (
              <span className="nm">
                <b><NamenLink als="span" onOpen={() => nameKlickAuswahlUndProfil(r.playerId, true, setWahl, props.onProfil)} titel={`${r.name} · Spielerprofil öffnen`} testId="tm-kader-profil-link">{r.name}</NamenLink></b>
                <small><KlassenFarbTag className={r.className} mitAchse={false} /><PassendText as="span" className="rs" mindest={0.75} title={r.race ?? ""}>· {r.race ?? ""}</PassendText>{verletzt && <span className="tag w">verletzt</span>}{(() => { const marke = vormerkMarker?.get(r.activePlayerId); return marke ? <span className={`tag ${marke.art === "verlaengert" ? "g" : marke.art === "offen" ? "go" : "a"}`} title={marke.titel} data-testid="tm-kader-vormerk-marke" data-art={marke.art}>{marke.text}</span> : null; })()}<TransferlisteMarke gameState={vormerkGameState} playerId={r.playerId} /><LeidenMarken gameState={vormerkGameState} playerId={r.playerId} viewerTeamId={teamId} groesse={14} /></small>
              </span>
            );
            const pp = (
              <span className="ppz t" title="Saison-PP des Spielers; die Zahl mit # dahinter ist sein Platz in der Liga nach Saison-PP (1 = bester)">
                {l.pps != null ? de(l.pps, 1) : "—"}{l.rang != null && <small style={{ color: "var(--stumm)", marginLeft: "calc(.3 * var(--u))" }}>#{l.rang}</small>}
              </span>
            );
            return (
              <div key={r.playerId} className={`mz${gewaehlt?.playerId === r.playerId ? " an" : ""}`} onClick={() => setWahl(r.playerId)} title={gewaehlt?.playerId === r.playerId ? "Ausgewählt · Enter oder Klick auf den Namen öffnet das Profil" : "Klick wählt aus, Klick auf den Namen öffnet das Profil"} aria-selected={gewaehlt?.playerId === r.playerId} data-testid="tm-kaderzeile" data-player-id={r.playerId}>
                {r.portraitUrl ? <NamenLink als="span" className="durch-link" onOpen={() => nameKlickAuswahlUndProfil(r.playerId, true, setWahl, props.onProfil)} titel="Spielerprofil öffnen"><img className="por" src={r.portraitUrl} alt="" loading="lazy" /></NamenLink> : <span className="por" />}
                {name}
                {kopfSpalten ? (
                  <>
                    <span className="t">{stammR} Disz.</span>
                    <span className="re"><b className="t">{de(r.marketValue ?? 0, 1)}</b></span>
                    <span className="re"><b className="t">{de(r.salary ?? 0, 1)}</b></span>
                    <span className="re klein">{de(jeSpieltag(r.salary) ?? 0, 2)}</span>
                    {pp}
                    <span />
                    <Laufzeit bis={vertragsEndSaisonFuerSpieler(vormerkGameState, r.playerId, teamId)} />
                  </>
                ) : (
                  <>
                    {pp}
                    <span className="re"><b className="t">{de(r.salary ?? 0, 1)}</b></span>
                    <span className="re klein">{de(jeSpieltag(r.salary) ?? 0, 2)}</span>
                    <span />
                    <Laufzeit bis={vertragsEndSaisonFuerSpieler(vormerkGameState, r.playerId, teamId)} />
                    <span><span className={`tag ${aus ? "a" : "g"}`}>{aus ? "läuft aus" : "läuft"}</span></span>
                    <span className="verl">
                      <button type="button" className="knopf klein" disabled={!props.darfVerwalten || Boolean(verlaengernSperre(r.playerId))} title={verlaengernSperre(r.playerId) ?? undefined} onClick={(e) => { e.stopPropagation(); props.onVerlaengern(r.playerId); }} data-testid="tm-verlaengern">Verlängern</button>
                      {verlaengernSperre(r.playerId) ? <small data-testid="tm-verlaengern-sperre">{verlaengernSperre(r.playerId)}</small> : null}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="pan" aria-label="Wirkung" {...tastenBereich()}>
        {gewaehlt ? (
          modus === "verkauf" ? (
            <>
              <div className="pk"><h2>{gewaehlt.name} verkaufen</h2><span className="sp" /><button type="button" className="knopf klein" onClick={() => props.onProfil(gewaehlt.playerId)} title="Profil öffnen (Enter oder nochmal klicken)" data-testid="tm-kader-profil">Profil ›</button><span className="gk">Stamm in {stamm} Disziplinen</span></div>
              <div className="vk-bildkopf" data-testid="tm-verkauf-bildkopf">
                <NamenLink als="span" className="durch-link" onOpen={() => props.onProfil(gewaehlt.playerId)} titel="Spielerprofil öffnen"><SpielerBildUndFigur playerId={gewaehlt.playerId} name={gewaehlt.name} portraitUrl={gewaehlt.portraitUrl ?? null} hoehe="calc(7 * var(--u))" /></NamenLink>
                <span><em><KlassenFarbTag className={gewaehlt.className} mitAchse={false} /> · {gewaehlt.race ?? ""}</em><b><NamenLink als="span" onOpen={() => props.onProfil(gewaehlt.playerId)} titel="Spielerprofil öffnen">{gewaehlt.name}</NamenLink></b></span>
              </div>
              <div className="fb" style={{ overflow: "auto" }}>
                {(() => { const z = vormerkGameState ? zusageVerkaufHinweis(vormerkGameState, teamId, gewaehlt.playerId) : null; return z ? <div className="hin w" data-testid="tm-verkauf-zusage">{z}</div> : null; })()}
                {kaderWarnText && <div className="vorst rot" data-testid="tm-verkauf-kader-warnung"><b>{kaderWarnText}</b></div>}
                {vorschauLaedt && !vorschau && <div className="hin">Vorschau lädt …</div>}
                {vorschau && !vorschau.canSell && (vorschau.blockingReasons ?? []).length > 0 && !vormerk?.regelAktiv && (
                  <div className="vorst rot" data-testid="tm-verkauf-fenster-zu">
                    <b>Verkaufsfenster zu.</b>
                    <small>{vorschau.blockingReasons.map((b) => translateSellBlockingReason(b)).join(" · ")} Preise und Erlös erscheinen, sobald das Fenster offen ist.</small>
                  </div>
                )}
                {vormerk?.regelAktiv && !vormerk.fensterZurMitteOffen && vorschau && !vorschau.canSell && !vermittlerAuftrag && (() => {
                  const vorgemerkt = (vormerk.vormerkungen ?? []).some((v) => v.activePlayerId === gewaehlt.activePlayerId);
                  if (!vorgemerkt && !ohneVermittler && !(vorschau.aufloesung && !aufloesung)) return null;
                  return (
                    <div className="vorst" data-testid="tm-verkauf-vormerken" title={`${gewaehlt.name} bleibt im Kader und spielt weiter. ${gewaehltPr.Er} geht erst zum nächsten Fenster (${vormerk.naechstesFenster === "wechsel" ? "Saisonwechsel" : `Saisonmitte${vormerk.mittelSpieltag ? ` nach Spieltag ${vormerk.mittelSpieltag}` : ""}`})${vorschau.aufloesung ? ". Dann wird der Vertrag aufgelöst, ohne Erlös." : ` und zu dem Wert, den ${gewaehltPr.er} DANN hat, nicht zum heutigen.`} Der Rest ${gewaehltPr.sein("es")} Vertrags läuft bis dahin weiter. Bis dahin lässt sich das zurücknehmen.`}>
                      <b>{vormerkSatz({ vorgemerkt, fenster: vormerk.naechstesFenster === "wechsel" ? "zum Saisonwechsel" : "zur Saisonmitte", aufloesung: Boolean(vorschau.aufloesung) })}</b>
                      <div className="akt">
                        {vorgemerkt
                          ? <button type="button" className="knopf" onClick={() => void ladeVormerkung("zuruecknehmen", gewaehlt.activePlayerId)} data-testid="tm-vormerken-zurueck">Zusage zurücknehmen</button>
                          : <button type="button" className="knopf haupt" disabled={!props.darfVerwalten} onClick={() => void ladeVormerkung("vormerken", gewaehlt.activePlayerId)} data-testid="tm-vormerken">{vorschau.aufloesung ? "Auflösung zum nächsten Fenster zusagen" : "Verkauf zum nächsten Fenster zusagen"}</button>}
                      </div>
                    </div>
                  );
                })()}
                {interesse ? <WerIhnWillKasten ansicht={interesse} onOeffnen={() => setInteresseOffen(true)} /> : null}
                {wege(gewaehlt)}
                {vermittlung.laedt ? (
                  <div className="vorst" data-testid="tm-vermittler-laedt">
                    <small>Ich rechne für {gewaehlt.name} …</small>
                    <div className="akt"><button type="button" className="knopf haupt" disabled>Losschicken</button></div>
                  </div>
                ) : null}
                {aufloesung && props.darfVerwalten && (
                  <div className="vorst" data-testid="tm-aufloesen-kasten">
                    <b title={`Ohne Käufer: Der Vertrag endet sofort, du zahlst die Abfindung und bekommst kein Geld.`}>Auflösen ohne Käufer: kostet {betragC(aufloesung.abfindung)}{aufloesung.verzicht?.betrag ? ` (${aufloesung.verzicht.er} verzichtet auf ${betragC(aufloesung.verzicht.betrag)})` : aufloesung.anteil != null ? ` (${Math.round(aufloesung.anteil * 100)} % vom Restgehalt)` : ""}.</b>
                    <div className="akt">
                      <button type="button" className="knopf rot" disabled={busy} onClick={() => { setVorschauFehler(null); setAufloesenOffen(true); }} data-testid="tm-aufloesen">Vertrag auflösen</button>
                    </div>
                  </div>
                )}
                {vorschau?.aufloesung && !aufloesung ? (
                  <div className="vorst" data-testid="tm-verkauf-aufloesung" title="Ohne Käufer gibt es kein Geld vom Markt: Du löst den Vertrag auf und zahlst eine Abfindung.">
                    <b>Auflösen ohne Käufer: kostet {betragC(vorschau.buyoutCost ?? 0)}{vorschau.aufloesung.anteil != null ? ` (${Math.round(vorschau.aufloesung.anteil * 100)} % vom Restgehalt)` : ""}.</b>
                  </div>
                ) : null}
                {props.freigabeQuote != null && props.freigabeQuote < 1 && (
                  <div className="hin" data-testid="tm-verkauf-freigabe" title="Den Rest gibt der Vorstand nicht zum Ausgeben frei; er bleibt auf deinem Konto.">Von einem Verkaufserlös werden {Math.round(props.freigabeQuote * 100)} % frei, der Rest bleibt gesperrt.</div>
                )}
                <h4>Danach</h4>
                <div className="fw">
                  {ohneVermittler && vorschau?.canSell ? <div className="z"><span>Kasse</span><b className="t">{betragC(vorschau.cashBefore ?? props.cash)} → {betragC(danach.kasse)}</b></div> : null}
                  <div className="z"><span>Gehalt je Saison</span><b className="t">{betragC(vorschau?.teamSalaryBefore ?? props.teamGehalt)} → {betragC(gehaltDanach)}</b></div>
                  <div className="z"><span>Gehalt je Spieltag</span><b className="t">{betragC(jeSpieltag(vorschau?.teamSalaryBefore ?? props.teamGehalt), 2)} → {betragC(jeSpieltag(gehaltDanach), 2)}</b></div>
                  <div className="z"><span>Kader (Minimum {props.kaderMin})</span><b className="t">{vorschau?.rosterBefore ?? "—"} → {vorschau?.rosterBefore != null ? Math.max(0, vorschau.rosterBefore - 1) : "—"}</b></div>
                </div>
                {vormerkGameState ? <AbschiedZeile gameState={vormerkGameState} teamId={teamId} playerId={gewaehlt.playerId} /> : null}
                <h4>Kaderränge, wenn der Spieler geht</h4>
                <KaderraengeListe gameState={vormerkGameState} wirkungen={wirkungen} namen={props.disziplinNamen} teams={Object.keys(props.staerken).length} />
                {vorschau?.coaching && "headline" in (vorschau.coaching as object) && (
                  <div className="hin">{String((vorschau.coaching as { headline?: string }).headline ?? "")}</div>
                )}
                {!props.darfVerwalten && props.verkaufSperre ? <div className="hin w">{props.verkaufSperre}</div> : null}
                {props.darfVerwalten && vorschau && !vorschau.canSell && wechselZeit ? <div className="hin" data-testid="tm-verkauf-wechselzeit">Gewechselt wird {wechselZeit}.</div> : null}
                {vorschauFehler && <div className="hin w">{vorschauFehler}</div>}
                <div className="akt">
                  {nurAufloesung || (!ohneVermittler && !vorschau?.aufloesung) || (!ohneVermittler && aufloesung) ? null : !bestaetigen ? (
                    <button type="button" className={`knopf rot${props.kannVerkaufen && vorschau?.canSell ? "" : " zu"}`} disabled={!props.kannVerkaufen || !vorschau?.canSell} title={vorschau && !vorschau.canSell ? (vorschau.aufloesung ? "Aufgelöst wird nur im Transferfenster. Davor lässt sich die Auflösung vormerken." : "Verkauft wird nur im Transferfenster. Davor lässt sich der Spieler vormerken.") : undefined} onClick={() => setBestaetigen(true)} data-testid="tm-verkaufen">{vorschau?.aufloesung ? "Vertrag auflösen" : "Verkaufen"}</button>
                  ) : (
                    <>
                      <button type="button" className="knopf rot" disabled={busy} onClick={() => void verkaufen()} data-testid="tm-verkauf-bestaetigen">{vorschau?.aufloesung ? "Ja, Vertrag auflösen" : `Ja, ${gewaehlt.name} verkaufen`}</button>
                      <button type="button" className="knopf" onClick={() => setBestaetigen(false)}>Zurück</button>
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="pk"><h2>Gehaltslast je Saison</h2></div>
              <div className="fb">
                <div className="last">
                  {last.map((summe, i) => (
                    <div key={i}>
                      <b className="t">{de(summe, 1)}</b>
                      <i style={{ height: `${(summe / lastMax) * 100}%` }} />
                      <span>{lastBasis != null ? `S${lastBasis + i}` : i === 0 ? "diese" : `+${i}`}</span>
                    </div>
                  ))}
                </div>
                <div className="hin">Gebunden aus laufenden Verträgen, in C je Saison.</div>
                <h4>Läuft nach dieser Saison aus</h4>
                <div className="rw" style={{ gridTemplateColumns: "1fr" }}>
                  {auslaufend.length === 0 && <div><span>Kein Vertrag läuft aus.</span></div>}
                  {auslaufend.map((r) => (
                    <div key={r.playerId}>
                      <span><NamenLink als="span" onOpen={() => props.onProfil(r.playerId)} titel={`${r.name} · Spielerprofil öffnen`}>{r.name}</NamenLink> <small style={{ color: "var(--leise)" }}>· Stamm in {stammInDisziplinen({ spieler: props.spieler, staerken: props.staerken, teamId, disziplinIds: props.disziplinIds, playerId: r.playerId, ausgeschlossen: props.verletzt })} Disziplinen</small></span>
                      <span className="verl">
                        <button type="button" className="knopf klein" disabled={!props.darfVerwalten || Boolean(verlaengernSperre(r.playerId))} title={verlaengernSperre(r.playerId) ?? undefined} onClick={() => props.onVerlaengern(r.playerId)}>Verlängern</button>
                        {verlaengernSperre(r.playerId) ? <small>{verlaengernSperre(r.playerId)}</small> : null}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="hin">Eine Verlängerung verhandelst du wie einen Kauf: Gehalt je Saison, Laufzeit, Vertragsform, dann Unterschrift.</div>
              </div>
            </>
          )
        ) : (
          <div className="tmk-leer">Kein Spieler im Kader.</div>
        )}
      </section>
      {modus === "verkauf" && aufloesenOffen && aufloesung && gewaehlt && gewaehltPr ? (
        <VertragAufloesenDialog
          name={gewaehlt.name}
          aufloesung={aufloesung}
          kasse={vorschau?.cashBefore ?? props.cash}
          gehaltVorher={vorschau?.teamSalaryBefore ?? props.teamGehalt}
          gehaltSpieler={vorschau?.activePlayer?.salary ?? gewaehlt.salary ?? null}
          kaderVorher={vorschau?.rosterBefore ?? null}
          busy={busy}
          fehler={vorschauFehler}
          zusatz={vormerkGameState ? <AbschiedZeile gameState={vormerkGameState} teamId={teamId} playerId={gewaehlt.playerId} /> : null}
          onBestaetigen={() => void verkaufen(true)}
          onAbbrechen={() => setAufloesenOffen(false)}
        />
      ) : null}
      {modus === "verkauf" && interesseOffen && interesse && gewaehlt && vormerkGameState ? (
        <WerIhnWillFenster ansicht={interesse} gameState={vormerkGameState} bildUrl={gewaehlt.portraitUrl ?? null} onSchliessen={() => setInteresseOffen(false)}>
          {wege(gewaehlt, () => setInteresseOffen(false))}
          {vorschauFehler ? <div className="hin w">{vorschauFehler}</div> : null}
        </WerIhnWillFenster>
      ) : null}
    </div>
  );
}
