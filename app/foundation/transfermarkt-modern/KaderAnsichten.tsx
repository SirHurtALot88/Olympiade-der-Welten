"use client";

import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { verlaengernSperrText } from "@/lib/contracts/verlaengerung-in-saison";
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

import { erloesFreigabe } from "@/lib/market/transfermarkt-freigabe";
import { translateSellBlockingReason } from "@/app/foundation/transfermarkt-v2/transfer-sell-view-labels";
import { nameKlickAuswahlUndProfil } from "@/app/foundation/shared/klickregel";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { vormerkAnzeigeFuer, vormerkMarkerNachEintrag } from "@/lib/market/vormerk-anzeige";
import { pronomen } from "@/lib/text/pronomen";
import { kaderWarnung, vormerkSatz } from "@/lib/market/vormerk-regel";
import { betragC, de, jeSpieltag, rangText } from "./tm-format";
import { postJson, schreibKontext } from "./tm-daten";
import type { TransfermarktV2RosterRow } from "./tm-typen";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { tastenBereich, tastenListe } from "@/lib/foundation/tastatur-fenster";
import VertragAufloesenDialog from "./VertragAufloesenDialog";
import VermittlerKasten, { VERMITTLER_GRUND, type VermittlerAngebotAnzeige, type VermittlerAuftragAnzeige } from "./VermittlerKasten";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { ersteGedeckteSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";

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

/** Antwort von `/api/transfermarkt/sell-vermittler` (Stempel `spielervermittler`, Chris 19.12.). */
type VermittlerAntwort = {
  success?: boolean;
  error?: string;
  regelAktiv?: boolean;
  max?: number;
  auftraege?: VermittlerAuftragAnzeige[];
  angebot?: VermittlerAngebotAnzeige | null;
};

/** Antwort von `/api/transfermarkt/transferliste` (Stempel `transferlisteRegel`, TL1). */
type ListeAntwort = {
  success?: boolean;
  error?: string;
  aktiv?: boolean;
  max?: number;
  eintraege?: Array<{ activePlayerId: string; playerId: string; seit: string | null; quelle: "mensch" | "ki" }>;
};

const LISTE_GRUND: Record<string, string> = {
  regel_aus: "Die Transferliste ist in diesem Spielstand nicht eingeschaltet.",
  liste_voll: "Die Liste ist voll: höchstens 3 Spieler gleichzeitig.",
  schon_gelistet: "Der Spieler steht schon auf der Liste.",
  spieler_nicht_im_team: "Der Spieler gehört nicht zu diesem Team.",
  unverkaeuflich: "Unverkäuflich: Project Suicide gibt Nula nie her.",
};

function Laufzeit({ n, bis }: { n: number | null; bis: number | null }) {
  return <VertragsEnde saison={bis} className={`lz-ende t${(n ?? 0) <= 1 ? " kurz" : ""}`} />;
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
  const [wahl, setWahl] = useState<string | null>(null);
  const [vorschau, setVorschau] = useState<TransfermarktSellPreview | null>(null);
  const [vorschauFehler, setVorschauFehler] = useState<string | null>(null);
  const [vorschauLaedt, setVorschauLaedt] = useState(false);
  const [bestaetigen, setBestaetigen] = useState(false);
  const [aufloesenOffen, setAufloesenOffen] = useState(false);
  const [busy, setBusy] = useState(false);
  const schluessel = useRef<string>("");
  // VERKAUF VORMERKEN (Stempel `transferMitte`): ausserhalb des Fensters geht ein Spieler erst zum naechsten Fenster (zum Wert dann).
  const [vormerk, setVormerk] = useState<VormerkAntwort | null>(null);
  // TRANSFERLISTE (TL1): eigene Liste des Teams, hoechstens 3, nur ein Signal; jederzeit setz- und entfernbar.
  const [liste, setListe] = useState<ListeAntwort | null>(null);
  // SPIELERVERMITTLER (19.12.): Preisspanne des gewaehlten Spielers und die Vermittler-Auftraege des Teams.
  const [vermittler, setVermittler] = useState<VermittlerAntwort | null>(null);
  const [vermittlerBusy, setVermittlerBusy] = useState(false);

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
  const gewaehltPr = pronomen(vormerkGameState?.players?.find((p) => p.id === gewaehlt?.playerId));
  /** Bei geschlossenem Fenster gilt der Preis erst im Fenster; die Zahlen sind eine Schätzung von heute. */
  const heuteGeschaetzt = Boolean(vormerk?.regelAktiv && !vormerk.fensterZurMitteOffen && vorschau && !vorschau.canSell);
  // Mindestkader aus der gemeinsamen Regel des Spielstands (nie eine feste Zahl).
  const kaderWarnText = kaderWarnung(vorschau?.rosterBefore, vormerkGameState ? pflichtKaderFuer(vormerkGameState) : props.kaderMin);
  const vermittlerAuftrag = gewaehlt ? (vermittler?.auftraege ?? []).find((z) => z.activePlayerId === gewaehlt.activePlayerId) ?? null : null;

  useEffect(() => {
    setBestaetigen(false);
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
      if (aktion !== "lesen" && daten.success === false) setVorschauFehler(marktGrundText(daten.error) ?? "Vormerken hat nicht geklappt.");
    } catch {
      setVorschauFehler("Vormerken hat nicht geklappt.");
    }
  }

  async function ladeVermittler(aktion: "lesen" | "buchen", activePlayerId?: string) {
    try {
      if (aktion === "buchen") setVermittlerBusy(true);
      const { daten } = await postJson<VermittlerAntwort>(
        "/api/transfermarkt/sell-vermittler",
        schreibKontext(
          { saveId: props.saveId, teamId, activePlayerId, aktion, source: props.source },
          { teamId, controlMode: props.controlMode, roomContext: props.roomContext },
        ),
      );
      setVermittler(daten);
      if (aktion === "buchen") {
        if (daten.success === false) setVorschauFehler(VERMITTLER_GRUND[daten.error ?? ""] ?? marktGrundText(daten.error) ?? "Der Spielervermittler hat nicht geklappt.");
        else await ladeVormerkung("lesen");
      }
    } catch {
      setVorschauFehler("Der Spielervermittler hat nicht geklappt.");
    } finally {
      setVermittlerBusy(false);
    }
  }

  async function ladeListe(aktion: "lesen" | "setzen" | "entfernen", activePlayerId?: string) {
    try {
      const { daten } = await postJson<ListeAntwort>(
        "/api/transfermarkt/transferliste",
        schreibKontext(
          { saveId: props.saveId, teamId, activePlayerId, aktion, source: props.source },
          { teamId, controlMode: props.controlMode, roomContext: props.roomContext },
        ),
      );
      setListe(daten);
      if (aktion !== "lesen" && daten.success === false) setVorschauFehler(LISTE_GRUND[daten.error ?? ""] ?? "Die Transferliste hat nicht geklappt.");
    } catch {
      setVorschauFehler("Die Transferliste hat nicht geklappt.");
    }
  }

  useEffect(() => {
    if (modus !== "verkauf" || props.source !== "sqlite") return;
    // Vormerkungen gibt der Server nur fuer selbst gefuehrte Teams heraus; fremde und KI-Teams gar nicht erst fragen (403).
    if (props.darfVerwalten && props.controlMode !== "ai" && props.controlMode !== "passive") void ladeVormerkung("lesen");
    else setVormerk(null);
    void ladeListe("lesen");
  }, [modus, props.saveId, teamId, props.darfVerwalten, props.controlMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Preisspanne des Vermittlers fuer den gewaehlten Spieler (nur Lesen).
  useEffect(() => {
    if (modus !== "verkauf" || props.source !== "sqlite" || !gewaehlt) return;
    void ladeVermittler("lesen", gewaehlt.activePlayerId);
  }, [modus, props.saveId, teamId, gewaehlt?.activePlayerId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Verkaufs-Vorschau (Trockenlauf) für den gewählten Spieler.
  useEffect(() => {
    if (modus !== "verkauf" || !gewaehlt || props.source !== "sqlite") {
      setVorschau(null);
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
  }, [modus, gewaehlt?.activePlayerId, props.saveId, props.seasonId, props.source, teamId]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const vorschauPasst = vorschau?.activePlayer?.id === gewaehlt?.activePlayerId;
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

  return (
    <div className="vk" data-testid={modus === "verkauf" ? "tm-verkauf" : "tm-vertrag"}>
      <section className="pan" aria-label={modus === "verkauf" ? "Mein Kader" : "Meine Verträge"} {...tastenListe('[data-testid="tm-kaderzeile"]', { haupt: true })}>
        <div className="pk">
          <h2>{modus === "verkauf" ? "Mein Kader" : "Verträge"}</h2>
          <span className="sp" />
          <span className="gk">{sortiert.length} Spieler · Gehalt {betragC(props.teamGehalt)} je Saison · {betragC(jeSpieltag(props.teamGehalt), 2)} je Spieltag</span>
        </div>
        <div className={`kt${kopfSpalten ? "" : " vt"}`} style={{ ["--zeilen" as string]: Math.max(10, Math.min(14, sortiert.length)) }}>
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
                <small><KlassenFarbTag className={r.className} mitAchse={false} /><PassendText as="span" className="rs" mindest={0.75} title={r.race ?? ""}>· {r.race ?? ""}</PassendText>{verletzt && <span className="tag w">verletzt</span>}{(() => { const marke = vormerkMarker?.get(r.activePlayerId); return marke ? <span className={`tag ${marke.art === "geht" ? "a" : "g"}`} title={marke.titel} data-testid="tm-kader-vormerk-marke" data-art={marke.art}>{marke.text}</span> : null; })()}{(liste?.eintraege ?? []).some((e) => e.activePlayerId === r.activePlayerId) && <span className="tag go" title="Steht auf deiner Transferliste: andere Teams sehen, dass du den Spieler abgeben willst." data-testid="tm-kader-gelistet">Liste</span>}</small>
              </span>
            );
            const pp = (
              <span className="ppz t" title="Saison-PP des Spielers; die Zahl mit # dahinter ist sein Platz in der Liga nach Saison-PP (1 = bester)">
                {l.pps != null ? de(l.pps, 1) : "—"}{l.rang != null && <small style={{ color: "var(--stumm)", marginLeft: "calc(.3 * var(--u))" }}>#{l.rang}</small>}
              </span>
            );
            return (
              <div key={r.playerId} className={`mz${gewaehlt?.playerId === r.playerId ? " an" : ""}`} onClick={() => setWahl(r.playerId)} title={gewaehlt?.playerId === r.playerId ? "Ausgewählt · Enter oder Klick auf den Namen öffnet das Profil" : "Klick wählt aus, Klick auf den Namen öffnet das Profil"} aria-selected={gewaehlt?.playerId === r.playerId} data-testid="tm-kaderzeile" data-player-id={r.playerId}>
                {r.portraitUrl ? <img className="por" src={r.portraitUrl} alt="" loading="lazy" /> : <span className="por" />}
                {name}
                {kopfSpalten ? (
                  <>
                    <span className="t">{stammR} Disz.</span>
                    <span className="re"><b className="t">{de(r.marketValue ?? 0, 1)}</b></span>
                    <span className="re"><b className="t">{de(r.salary ?? 0, 1)}</b></span>
                    <span className="re klein">{de(jeSpieltag(r.salary) ?? 0, 2)}</span>
                    {pp}
                    <span />
                    <Laufzeit n={r.contractLength} bis={vertragsEndSaisonFuerSpieler(vormerkGameState, r.playerId, teamId)} />
                  </>
                ) : (
                  <>
                    {pp}
                    <span className="re"><b className="t">{de(r.salary ?? 0, 1)}</b></span>
                    <span className="re klein">{de(jeSpieltag(r.salary) ?? 0, 2)}</span>
                    <span />
                    <Laufzeit n={r.contractLength} bis={vertragsEndSaisonFuerSpieler(vormerkGameState, r.playerId, teamId)} />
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
                <SpielerBildUndFigur playerId={gewaehlt.playerId} name={gewaehlt.name} portraitUrl={gewaehlt.portraitUrl ?? null} hoehe="calc(7 * var(--u))" />
                <span><em><KlassenFarbTag className={gewaehlt.className} mitAchse={false} /> · {gewaehlt.race ?? ""}</em><b>{gewaehlt.name}</b></span>
              </div>
              <div className="fb" style={{ overflow: "auto" }}>
                {liste?.aktiv && (() => {
                  const gelistet = (liste.eintraege ?? []).some((e) => e.activePlayerId === gewaehlt.activePlayerId);
                  const voll = (liste.eintraege ?? []).length >= (liste.max ?? 3);
                  return (
                    <div className="vorst" data-testid="tm-transferliste" title={`Die Transferliste ist ein Signal an die anderen Teams: ${gewaehlt.name} ist zu haben. Es verkauft nichts und kostet nichts; verkauft wird weiter im Fenster. Höchstens ${liste.max ?? 3} Spieler gleichzeitig, jederzeit zurücknehmbar.`}>
                      <b>{gelistet ? "Auf der Transferliste" : "Nicht auf der Transferliste"} · {(liste.eintraege ?? []).length} von {liste.max ?? 3}</b>
                      <div className="akt">
                        {gelistet
                          ? <button type="button" className="knopf" onClick={() => void ladeListe("entfernen", gewaehlt.activePlayerId)} data-testid="tm-liste-entfernen">Von der Liste nehmen</button>
                          : <button type="button" className={`knopf haupt${voll ? " zu" : ""}`} disabled={!props.darfVerwalten || voll} title={voll ? LISTE_GRUND.liste_voll : undefined} onClick={() => void ladeListe("setzen", gewaehlt.activePlayerId)} data-testid="tm-liste-setzen">Auf die Transferliste</button>}
                      </div>
                    </div>
                  );
                })()}
                <h4>Erlös</h4>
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
                  return (
                    <div className="vorst" data-testid="tm-verkauf-vormerken" title={`${gewaehlt.name} bleibt im Kader und spielt weiter. ${gewaehltPr.Er} geht erst zum nächsten Fenster (${vormerk.naechstesFenster === "wechsel" ? "Saisonwechsel" : `Saisonmitte${vormerk.mittelSpieltag ? ` nach Spieltag ${vormerk.mittelSpieltag}` : ""}`})${vorschau.aufloesung ? ". Dann wird der Vertrag aufgelöst, ohne Erlös." : ` und zu dem Wert, den ${gewaehltPr.er} DANN hat, nicht zum heutigen.`} Der Rest ${gewaehltPr.sein("es")} Vertrags läuft bis dahin weiter. Bis dahin lässt sich das zurücknehmen.`}>
                      <b>{vormerkSatz({ vorgemerkt, fenster: vormerk.naechstesFenster === "wechsel" ? "zum Saisonwechsel" : "zur Saisonmitte", aufloesung: Boolean(vorschau.aufloesung) })}</b>
                      <div className="akt">
                        {vorgemerkt
                          ? <button type="button" className="knopf" onClick={() => void ladeVormerkung("zuruecknehmen", gewaehlt.activePlayerId)} data-testid="tm-vormerken-zurueck">Vormerkung zurücknehmen</button>
                          : <button type="button" className="knopf haupt" disabled={!props.darfVerwalten} onClick={() => void ladeVormerkung("vormerken", gewaehlt.activePlayerId)} data-testid="tm-vormerken">{vorschau.aufloesung ? "Auflösung vormerken" : "Zum nächsten Fenster vormerken"}</button>}
                      </div>
                    </div>
                  );
                })()}
                {vermittler?.regelAktiv && vormerk?.regelAktiv && !vormerk.fensterZurMitteOffen && vorschau && !vorschau.canSell && (
                  <VermittlerKasten
                    name={gewaehlt.name}
                    gender={gewaehltPr.key}
                    angebot={vermittler.angebot ?? null}
                    vertragBis={vertragsEndSaisonFuerSpieler(vormerkGameState, gewaehlt.playerId, teamId)}
                    auftrag={vermittlerAuftrag}
                    anzahl={(vermittler.auftraege ?? []).length}
                    max={vermittler.max ?? 3}
                    verletzt={props.verletzt.has(gewaehlt.playerId)}
                    darfVerwalten={props.darfVerwalten}
                    busy={vermittlerBusy}
                    onBeauftragen={() => void ladeVermittler("buchen", gewaehlt.activePlayerId)}
                    onZurueck={() => void (async () => { await ladeVormerkung("zuruecknehmen", gewaehlt.activePlayerId); await ladeVermittler("lesen", gewaehlt.activePlayerId); })()}
                  />
                )}
                {aufloesung && props.darfVerwalten && (
                  <div className="vorst" data-testid="tm-aufloesen-kasten">
                    <b>Sofort freistellen: {betragC(aufloesung.abfindung)} Abfindung, ohne Erlös.</b>
                    <div className="akt">
                      <button type="button" className="knopf rot" disabled={busy} onClick={() => { setVorschauFehler(null); setAufloesenOffen(true); }} data-testid="tm-aufloesen">Vertrag auflösen</button>
                    </div>
                  </div>
                )}
                <div className="fw" data-testid="tm-verkauf-erloes">
                  <div className="z"><span>Marktwert</span><b className="t">{betragC(vorschau?.marketValueReference ?? gewaehlt.marketValue)}</b></div>
                  {vorschau?.aufloesung ? (
                    <div className="z" data-testid="tm-verkauf-aufloesung"><span title="Ohne Käufer gibt es kein Geld vom Markt: Du löst den Vertrag auf und zahlst eine Abfindung. Ein Verkauf an einen anderen Klub bleibt normal (Spielervermittler, Angebot).">Kein Käufer: Vertrag auflösen</span><b className="t">kein Erlös</b></div>
                  ) : (
                    <>
                                            <div className="z"><span>{heuteGeschaetzt ? "Preis · heute geschätzt" : "Preis"}</span><b className="t">{betragC(vorschau?.salePrice ?? null)}</b></div>
                    </>
                  )}
                  {vorschau?.buyoutCost != null && vorschau.buyoutCost > 0 && (
                    <div className="z"><span title={vorschau.aufloesung ? "Geht an niemanden; der Spieler ist danach sofort frei" : "Gehalt der restlichen Vertragszeit, das beim Verkauf noch abgezogen wird"}>{vorschau.aufloesung ? `Abfindung (${vorschau.aufloesung.anteil != null ? `${Math.round(vorschau.aufloesung.anteil * 100)} % Restgehalt` : "halbes Restgehalt"})` : "Ausstiegsklausel"}</span><b className="t minus">−{betragC(vorschau.buyoutCost).replace("−", "")}</b></div>
                  )}
                  <div className="z sum"><span>{vorschau?.aufloesung ? "Kosten der Auflösung" : heuteGeschaetzt ? "Erlös · heute geschätzt" : "Erlös"}</span><b className="t">{betragC(vorschau?.netProceeds ?? vorschau?.salePrice ?? null)}</b></div>
                  <div className="z"><span>gegen Kaufpreis</span><b className={`t ${(vorschau?.profit ?? 0) < 0 ? "minus" : "plus"}`}>{vorschau?.profit != null ? `${vorschau.profit >= 0 ? "+" : "−"}${de(Math.abs(vorschau.profit), 1)} C` : "—"}</b></div>
                  {vorschau?.abloese ? (
                    <div className="z richtpreis" title={vorschau.abloese.hover} data-testid="tm-verkauf-richtpreis">
                      <span>Richtpreis Ablöse<small>Anzeige</small></span>
                      <b className="t">{vorschau.abloese.abloesefrei ? "ablösefrei" : betragC(vorschau.abloese.richtpreis)}</b>
                    </div>
                  ) : null}
                </div>
                {props.freigabeQuote != null && (vorschau?.netProceeds ?? vorschau?.salePrice) != null && (vorschau?.netProceeds ?? vorschau?.salePrice ?? 0) > 0 && (() => {
                  const f = erloesFreigabe(vorschau?.netProceeds ?? vorschau?.salePrice ?? 0, props.freigabeQuote!);
                  return <div className="vorst" data-testid="tm-verkauf-freigabe"><b>Davon werden {betragC(f.frei)} frei.</b><small>{betragC(f.gesperrt)} bleiben gesperrt auf dem Konto (Freigabe {Math.round(props.freigabeQuote! * 100)} %).</small></div>;
                })()}
                {/* Außerhalb des Fensters ändert sich noch nichts: keine „Danach“-Zahlen (sonst 29,5 → 29,5), außer die Auflösung geht sofort. */}
                {!vorschau || vorschau.canSell || nurAufloesung ? (
                  <>
                    <h4>Danach</h4>
                    <div className="fw">
                      <div className="z"><span>Kasse</span><b className="t">{betragC(vorschau?.cashBefore ?? props.cash)} → {betragC(danach.kasse)}</b></div>
                      <div className="z"><span>Gehalt je Saison</span><b className="t">{betragC(vorschau?.teamSalaryBefore ?? props.teamGehalt)} → {betragC(danach.gehalt)}</b></div>
                      <div className="z"><span>Gehalt je Spieltag</span><b className="t">{betragC(jeSpieltag(vorschau?.teamSalaryBefore ?? props.teamGehalt), 2)} → {betragC(jeSpieltag(danach.gehalt), 2)}</b></div>
                      <div className="z"><span>Kader (Minimum {props.kaderMin})</span><b className="t">{vorschau?.rosterBefore ?? "—"} → {danach.kader ?? "—"}</b></div>
                    </div>
                  </>
                ) : null}
                <h4>Kaderränge, wenn {gewaehltPr.er} geht</h4>
                <div className="rw">
                  {wirkungen.filter((w) => w.nachherBest !== w.vorher).slice(0, 8).map((w) => (
                    <div key={w.disziplinId}><span>{props.disziplinNamen[w.disziplinId]}</span><b className="t">{w.vorher}. → <span className="minus">{rangText(w.nachherBest, w.nachherSchlecht)}</span></b></div>
                  ))}
                  {wirkungen.every((w) => w.nachherBest === w.vorher) && <div style={{ gridColumn: "1 / -1" }}><span>Kein Rang ändert sich.</span></div>}
                </div>
                {vorschau?.coaching && "headline" in (vorschau.coaching as object) && (
                  <div className="hin">{String((vorschau.coaching as { headline?: string }).headline ?? "")}</div>
                )}
                                {props.verkaufSperre && <div className="hin w">{props.verkaufSperre}</div>}
                {vorschauFehler && <div className="hin w">{vorschauFehler}</div>}
                <div className="akt">
                  {nurAufloesung ? null : !bestaetigen ? (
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
          onBestaetigen={() => void verkaufen(true)}
          onAbbrechen={() => setAufloesenOffen(false)}
        />
      ) : null}
    </div>
  );
}
