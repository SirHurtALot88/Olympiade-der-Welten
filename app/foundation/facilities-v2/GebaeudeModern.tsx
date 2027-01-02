"use client";

/**
 * GEBAEUDE (30.11.). Vorlage: public/mockups/gebaeude-modern-30-11.html, Erklaerung docs/design/gebaeude-modern-30-11.md,
 * Bau und Abgleich docs/design/gebaeude-modern-bau-30-11.md. Eigene Seite im Broadcast-Stil (Chris, 18.11.: neu bauen, nicht einhaengen).
 *
 * Links die sortierbare Liste der Gebaeude und der Arena-Block (Steh, Sitz, Loge), rechts das Blatt fuer das Gewaehlte (Ausbau, Wartung,
 * Rueckbau). Alle Schreibwege laufen ueber die Shell (`/api/facilities/*`, `/api/arena`, hinter `authorizeServerRoomWrite`); die Seite liest
 * den Spielstand nur. Bau und Ausbau zahlen aus dem Investitionstopf des Vorstands (harte Freigabe), Wartung und Rueckbau nicht.
 */
import { useEffect, useMemo, useState } from "react";

import { BcHero, BcPanel, TeamLink } from "@/components/foundation/broadcast";
import { Delta } from "@/components/foundation/broadcast/Delta";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { gebaeudeArtenAktivFuer } from "@/lib/resolve/gebaeude-arten";
import { arenaUnterhaltDerSaison } from "@/lib/arena/arena-gebaeude";
import { computeFacilitySeasonCash } from "@/lib/finance/season-end-guv";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import { ARENA_BEREICHE, type ArenaBereich } from "@/lib/arena/arena-typen";
import type { FacilityId } from "@/lib/facilities/facility-catalog";
import { istTrainingsgebaeude } from "@/lib/facilities/gebaeude-wirkung";

import type { FacilitiesV2ClientProps, FacilityRowView } from "@/app/foundation/facilities-v2/facilities-v2-types";
import { ArenaBlatt, ArenaBlock, KiHinweis, useArenaModell } from "@/app/foundation/facilities-v2/GebaeudeArena";
import GebaeudeBlatt, { type BlattTab } from "@/app/foundation/facilities-v2/GebaeudeBlatt";
import GebaeudeStadt from "@/app/foundation/facilities-v2/GebaeudeStadt";
import { GebaeudeSymbol, Stufen, TON_FARBE } from "@/app/foundation/facilities-v2/gebaeude-bits";
import { GeldZeile, WirkungZeile, useGebaeudeWirkung } from "@/app/foundation/facilities-v2/GebaeudeWirkungBlock";
import {
  C,
  MAX_STUFE,
  ZUSTANDS_LABEL,
  bauRestText,
  bauStufenText,
  bauzeitText,
  baueRadar,
  berechnePortfolio,
  einnahmeJetzt,
  freigabeAnsicht,
  phaseHinweis,
  ganz,
  sperrGrund,
  zustandsTon,
  effektText,
  type ZustandsTon,
} from "@/app/foundation/facilities-v2/gebaeude-modell";

import "./gebaeude-modern.css";
import { spieltagKurz, spieltagStand } from "@/lib/season/spieltag-stand";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type SortKey = "name" | "stufe" | "kosten" | "unterhalt" | "einnahmen" | "zustand";

type FilterId = ZustandsTon | "alle" | "bau";

const FILTER: ReadonlyArray<{ id: FilterId; label: string }> = [
  { id: "alle", label: "Alle" },
  { id: "gut", label: ZUSTANDS_LABEL.gut },
  { id: "acht", label: ZUSTANDS_LABEL.acht },
  { id: "warn", label: ZUSTANDS_LABEL.warn },
  { id: "ng", label: ZUSTANDS_LABEL.ng },
  { id: "bau", label: "im Bau" },
];

const istArenaBereich = (id: string): id is ArenaBereich => (ARENA_BEREICHE as readonly string[]).includes(id);

export default function GebaeudeModern(props: FacilitiesV2ClientProps) {
  const {
    gameState,
    source,
    managementLocked = false,
    managementLockedReason = null,
    selectedTeam,
    selectedTeamControlMode,
    seasonLabel,
    onCloseFacilityPanel,
    onOpenFinances,
    onArenaAktion,
    facilityPanelTarget = null,
    summary,
    beliebtheit = null,
    trainingFacilityEffectPreview = null,
    facilityRows,
    saveId = null,
  } = props;
  const teamId = selectedTeam.teamId;
  const readOnly = source === "prisma" || managementLocked;
  const arenaAn = arenaAktiv(gameState);
  // Mit der Arena-Regel ersetzen Steh, Sitz und Loge das alte Gebaeude "Arena Upgrade": es zahlt nichts und kostet nichts (`lib/arena/arena-gebaeude.ts`).
  // GEBAEUDE_ARTEN (21.12.): die Marketing-Zentrale gibt es nur in Spielen mit dem Stempel (nur neue Spiele).
  const artenAn = gebaeudeArtenAktivFuer(gameState);
  const rows = useMemo(() => facilityRows.filter((r) => !(arenaAn && r.id === "arena_upgrade") && !(r.id === "marketing_center" && !artenAn)), [facilityRows, arenaAn, artenAn]);

  const f = useMemo(() => freigabeAnsicht(gameState, teamId), [gameState, teamId]);
  const kasse = f.kasse;
  const delegiert = isBereichDelegiert(gameState.seasonState?.teamControlSettings?.[teamId], "gebaeude");

  const arena = useArenaModell(gameState, teamId, f, !readOnly, onArenaAktion);
  const portfolio = useMemo(() => berechnePortfolio(rows, beliebtheit, arenaAn ? arenaUnterhaltDerSaison(gameState, teamId) : 0), [rows, beliebtheit, arenaAn, gameState, teamId]);
  // Gezeigt = gebucht: was in DIESER Saison als Gebäude-Unterhalt fällig ist, kommt aus derselben Funktion wie die GuV in Finanzen (ohne Gebäude, die diese Saison schon beglichen sind).
  const faelligDieseSaison = useMemo(() => computeFacilitySeasonCash(gameState, teamId, null).paidUpkeep, [gameState, teamId]);
  const radar = useMemo(() => baueRadar(rows, f, beliebtheit), [rows, f, beliebtheit]);

  const [sel, setSel] = useSeitenStand<string>("gebaeude:auswahl", () => rows.find((r) => r.level > 0 && r.level < MAX_STUFE)?.id ?? rows[0]?.id ?? "steh");
  const [tab, setTab] = useSeitenStand<BlattTab>("gebaeude:reiter", "ausbau");
  const phase = useMemo(() => phaseHinweis(gameState, tab === "ausbau" ? "ausbau" : tab === "wartung" ? "wartung" : "rueck"), [gameState, tab]);
  const [ansicht, setAnsicht] = useSeitenStand<"liste" | "karten">("gebaeude:ansicht", "liste");
  // Unten links: die kleine Stadt (Standard) oder der Arena-Block mit Steh, Sitz und Loge.
  const [unten, setUnten] = useSeitenStand<"stadt" | "arena">("gebaeude:unten", "stadt");
  const [filter, setFilter] = useSeitenStand<FilterId>("gebaeude:filter", "alle");
  const [ziele, setZiele] = useState<Partial<Record<FacilityId, number>>>({});

  // Sprung von woanders her (Postfach, Startseite): Gebaeude waehlen und Reiter setzen. Das Ziel wird beim Rendern uebernommen (kein Effekt),
  // die Vorschau holt danach ein Effekt, wie es der alte Dialog tat.
  const zielSchluessel = facilityPanelTarget ? `${facilityPanelTarget.facilityId}:${facilityPanelTarget.action}` : null;
  const [letzterSprung, setLetzterSprung] = useState<string | null>(null);
  if (facilityPanelTarget && zielSchluessel !== letzterSprung) {
    setLetzterSprung(zielSchluessel);
    setSel(facilityPanelTarget.facilityId);
    setTab(facilityPanelTarget.action === "maintenance" ? "wartung" : facilityPanelTarget.action === "downgrade" ? "rueck" : "ausbau");
  }
  useEffect(() => {
    if (!facilityPanelTarget) return;
    if (facilityPanelTarget.action === "maintenance") props.onRunFacilityMaintenancePreview(facilityPanelTarget.facilityId);
    else props.onRunFacilityUpgradePreview(facilityPanelTarget.facilityId, facilityPanelTarget.action);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- die Vorschau-Funktionen sind je Render neu, der Sprung soll nur beim Wechsel des Ziels laufen
  }, [zielSchluessel]);

  // WIRKUNG AUF DEN KADER (24.12.): nur für das eigene Team; in der Kartenansicht für alle Trainingsgebäude, sonst für das gewählte.
  const wirkung = useGebaeudeWirkung(
    { saveId: readOnly ? null : (saveId ?? null), teamId, gameState, variante: props.specialistWingVariant },
    rows,
    ansicht === "karten" ? rows.map((r) => r.id) : rows.filter((r) => r.id === sel).map((r) => r.id),
  );

  const gefiltert = useMemo(
    () => (filter === "alle" ? rows : filter === "bau" ? rows.filter((r) => r.bau != null) : rows.filter((r) => zustandsTon(r) === filter)),
    [rows, filter],
  );
  const zaehler = useMemo(() => {
    const z: Record<FilterId, number> = { alle: rows.length, gut: 0, acht: 0, warn: 0, ng: 0, bau: 0 };
    for (const r of rows) {
      z[zustandsTon(r)] += 1;
      if (r.bau) z.bau += 1;
    }
    return z;
  }, [rows]);

  // Die Spalte „Zustand · Effizienz“ bleibt weg, solange noch kein Gebäude gebaut ist (sonst steht in jeder Zeile „–“).
  const zustandSichtbar = rows.some((r) => r.level > 0);

  const { sortiert, kopf } = useTabellenSortierung<FacilityRowView, SortKey>(
    gefiltert,
    {
      name: { wert: (r) => r.name, standard: "auf" },
      stufe: { wert: (r) => r.level },
      // Kosten: das Guenstigste zuerst (Rangregel, Chris 21.11.); ein ausgebautes Gebaeude hat keine naechste Stufe und steht am Ende.
      kosten: { wert: (r) => r.upgradeCost, standard: "auf" },
      unterhalt: { wert: (r) => r.currentUpkeep, standard: "auf" },
      einnahmen: { wert: (r) => einnahmeJetzt(r, beliebtheit) },
      zustand: { wert: (r) => (r.level > 0 ? r.conditionPct : null) },
    },
    null,
  );

  const waehle = (id: string, neuerTab: BlattTab = "ausbau") => {
    // Ein Sprung-Ziel aus der Adresse soll nach einem Wechsel der Auswahl nicht wieder zurueckspringen.
    if (facilityPanelTarget) onCloseFacilityPanel?.();
    if (istArenaBereich(id)) setUnten("arena");
    setSel(id);
    setTab(neuerTab);
  };
  const zielVon = (r: FacilityRowView) => Math.min(MAX_STUFE, Math.max(ziele[r.id] ?? r.level + 1, r.level + 1));

  if (rows.length === 0 && !arenaAn) {
    return (
      <div className="bc geb" data-testid="foundation-facilities-v2" id="foundation-facilities-v2" data-new-look="true">
        <div className="geb-leer">Für dieses Team liegen noch keine Gebäude vor.</div>
      </div>
    );
  }

  const selRow = rows.find((r) => r.id === sel) ?? null;
  const arenaSel = istArenaBereich(sel) ? sel : null;
  const wappen = getStaticTeamLogoUrl(teamId) ?? selectedTeam.logoPath ?? null;
  const tagStand = spieltagStand(gameState);
  const saisonNr = /(\d+)/.exec(gameState.season?.id ?? "")?.[1];
  const saisonText = saisonNr ? `Saison ${saisonNr}` : seasonLabel.replace(/^Season/i, "Saison");
  const training = trainingFacilityEffectPreview;
  const topfZu = f.sparauflage;

  return (
    <div className="bc geb" data-testid="foundation-facilities-v2" id="foundation-facilities-v2" data-new-look="true">
      <BcHero
        wappen={wappen}
        wappenAlt={selectedTeam.name}
        dachzeile={
          <>
            <TeamLink id={selectedTeam.teamId}>{selectedTeam.name}</TeamLink> · {saisonText}
            {` · ${spieltagKurz(tagStand)}`}
          </>
        }
        titel="Gebäude"
        untertitel={
          <>
            Steuerung: <b>{delegiert ? "an die KI delegiert" : "selbst gesteuert"}</b>
            {selectedTeamControlMode ? <> · {selectedTeamControlMode}</> : null}
            {training ? (
              <span className="geb-stufenchips">
                <span className="geb-tag" title="Scouting-Genauigkeit">Scouting Stufe {training.scouting.level}</span>
                <span className="geb-tag" title="Lagezentrum-Stufe">Lagezentrum-Stufe {training.analytics.level}</span>
              </span>
            ) : null}
            {managementLockedReason ? <span className="geb-hinweis"> · {managementLockedReason}</span> : null}
          </>
        }
        mitte={
          <div className="geb-kpis" role="group" aria-label="Kennzahlen">
            <div className="geb-kpi">
              <strong className="bc-t">{C(kasse)}</strong>
              <small>Kasse</small>
            </div>
            <div className={`geb-kpi is-topf${topfZu ? " is-zu" : ""}`} data-testid="gebaeude-kpi-topf" title={f.grund}>
              <strong className="bc-t">{topfZu ? "gesperrt" : f.gedeckelt ? C(f.frei) : "alles frei"}</strong>
              <small>Investitionstopf frei · Quote {f.quotePct} %</small>
            </div>
            {f.gedeckelt && (f.bauGesamt > 0 || f.vorschau) ? (
              <div className="geb-kpi" data-testid="gebaeude-kpi-baufreigabe" title="Kassensturz des Vorstands nach Spieltag 5, 10 und 15: Geld nur für Gebäude und Arena">
                <strong className="bc-t">{C(f.bauOffen)}</strong>
                <small>Baufreigabe offen{f.vorschau && f.vorschau.betrag > 0 ? ` · nach Spieltag ${f.vorschau.nachSpieltag} ca. +${C(f.vorschau.betrag)}` : ""}</small>
              </div>
            ) : null}
            <div className="geb-kpi">
              <strong className="bc-t"><Delta wert={portfolio.einnahmen} nk={1} suffix="C" /></strong>
              <small>Gebäude-Einnahmen je Saison</small>
            </div>
            <div
              className="geb-kpi"
              title={faelligDieseSaison < portfolio.unterhalt - 0.05
                ? `Laufender Unterhalt aller Gebäude${arenaAn ? " und Ausbau-Schritte" : ""} je Saison. In dieser Saison wird nur ${C(faelligDieseSaison)} gebucht (Finanzen, GuV): ein Gebäude, das in dieser Saison gebaut oder ausgebaut wurde, zahlt seinen Unterhalt erst ab der nächsten Saison.`
                : undefined}
            >
              <strong className="bc-t"><Delta wert={-portfolio.unterhalt} nk={1} suffix="C" /></strong>
              <small>Unterhalt je Saison{arenaAn ? " (inkl. Arena)" : ""}</small>
              {faelligDieseSaison < portfolio.unterhalt - 0.05 ? <small data-testid="gebaeude-kpi-unterhalt-heute">diese Saison gebucht {C(faelligDieseSaison)}</small> : null}
            </div>
            <div className="geb-kpi">
              <strong className="bc-t"><Delta wert={portfolio.netto} nk={1} suffix="C" /></strong>
              <small>Netto je Saison{arenaAn ? " (ohne Tickets)" : ""}</small>
            </div>
            {training ? (
              <div className="geb-kpi" title="Trainings-XP-Bonus durch das Trainingszentrum · Erholung des Teams je Spieltag nach der Trainingsplanung">
                <strong className="bc-t">
                  +{ganz(training.trainingXp.modifierPct)} % · {summary.recoveryAfterTraining.toLocaleString("de-DE", { maximumFractionDigits: 1 })}
                </strong>
                <small>Trainings-XP · Erholung je Spieltag</small>
              </div>
            ) : null}
          </div>
        }
      />

      <div className="geb-raster">
        <BcPanel
          className="geb-p-geb"
          bodyClassName="geb-p-geb__in"
          titel="Gebäude"
          kopfInhalt={
            <small className="geb-kl" data-testid="gebaeude-zaehler">
              {portfolio.gebaut} von {rows.length} gebaut · Ausbaustufen {portfolio.summeStufen} von {portfolio.maxStufen}{zaehler.bau > 0 ? ` · ${zaehler.bau} im Bau` : ""}
            </small>
          }
          aktionen={
            <>
              <span className="geb-chips" role="group" aria-label="Zustand filtern">
                {FILTER.filter((x) => x.id === "alle" || zaehler[x.id] > 0).map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    aria-pressed={filter === x.id}
                    className={filter === x.id ? "is-an" : undefined}
                    style={{ ["--fb" as string]: x.id === "alle" ? "transparent" : TON_FARBE[x.id] }}
                    onClick={() => setFilter(filter === x.id ? "alle" : x.id)}
                    data-testid={`gebaeude-filter-${x.id}`}
                  >
                    {x.id === "alle" ? null : <i aria-hidden="true" />}
                    {x.label} {zaehler[x.id]}
                  </button>
                ))}
              </span>
              <span className="bc-seg" role="group" aria-label="Ansicht">
                <button type="button" aria-pressed={ansicht === "liste"} onClick={() => setAnsicht("liste")}>
                  Liste
                </button>
                <button type="button" aria-pressed={ansicht === "karten"} onClick={() => setAnsicht("karten")}>
                  Karten
                </button>
              </span>
            </>
          }
        >
          {ansicht === "karten" ? (
            <div className="geb-karten" data-testid="gebaeude-karten">
              {sortiert.map((r) => {
                const t = zustandsTon(r);
                return (
                  <button key={r.id} type="button" className={`geb-karte${sel === r.id ? " is-wahl" : ""}`} onClick={() => waehle(r.id)} data-testid={`gebaeude-karte-${r.id}`}>
                    <span className="geb-gn">
                      <GebaeudeSymbol id={r.id} />
                      <span>
                        <strong>{r.name}</strong>
                        <br />
                        <Stufen stufe={r.level} ziel={r.level < MAX_STUFE ? zielVon(r) : r.level} />
                      </span>
                    </span>
                    <small>{r.level > 0 ? effektText(r.currentEffect) : "noch nicht gebaut"}</small>
                    {istTrainingsgebaeude(r.id) ? <WirkungZeile stand={wirkung[r.id]} /> : null}
                    {readOnly ? null : <GeldZeile row={r} gameState={gameState} teamId={teamId} />}
                    {r.bau ? (
                      <small data-testid={`gebaeude-karte-bau-${r.id}`}>
                        <b className="bc-t" style={{ color: TON_FARBE.bau }}>{bauStufenText(r)}</b> · {bauRestText(r.bau)}
                        <span className="geb-bauband" role="img" aria-label={`Baufortschritt ${Math.round(r.bau.fortschritt * 100)} %`}>
                          <b style={{ width: `${Math.round(r.bau.fortschritt * 100)}%` }} />
                        </span>
                      </small>
                    ) : null}
                    <small>
                      {r.bau ? (
                        "Stufe " + r.bau.zielStufe + " bezahlt"
                      ) : r.level < MAX_STUFE ? (
                        <>
                          Stufe {r.level + 1}: <b className="bc-t" style={{ color: "var(--bc-creme)" }}>{C(r.upgradeCost)}</b>
                          {r.nextBauzeit ? <> · {bauzeitText(r.nextBauzeit.spieltage)}</> : null}
                        </>
                      ) : (
                        "höchste Stufe"
                      )}
                      {r.level > 0 ? (
                        <>
                          {" "}· Zustand <b className="bc-t" style={{ color: TON_FARBE[t] }}>{Math.round(r.conditionPct)} %</b>
                        </>
                      ) : null}
                    </small>
                  </button>
                );
              })}
            </div>
          ) : (
            <table className="geb-tab" data-testid="gebaeude-liste">
              <thead>
                <tr>
                  <KopfZelle text="Gebäude" k={kopf("name")} />
                  <KopfZelle text="Stufe" k={kopf("stufe")} />
                  <th scope="col" className="is-fix">Wirkung jetzt</th>
                  <KopfZelle text="Nächste Stufe kostet" k={kopf("kosten")} re />
                  <KopfZelle text="Unterhalt / Saison" k={kopf("unterhalt")} re />
                  <KopfZelle text="Einnahmen / Saison" k={kopf("einnahmen")} re />
                  {zustandSichtbar ? <KopfZelle text="Zustand · Effizienz" k={kopf("zustand")} /> : null}
                  <th scope="col" className="is-fix">Plan</th>
                </tr>
              </thead>
              <tbody>
                {sortiert.length === 0 ? (
                  <tr>
                    <td colSpan={zustandSichtbar ? 8 : 7} className="geb-leise geb-leerzeile">
                      Keine Gebäude für diesen Filter.
                    </td>
                  </tr>
                ) : (
                  sortiert.map((r) => {
                    const t = zustandsTon(r);
                    const einn = einnahmeJetzt(r, beliebtheit);
                    const gesperrt = r.upgradeCost != null && sperrGrund(f, r.upgradeCost) != null;
                    const zielStufe = zielVon(r);
                    return (
                      <tr
                        key={r.id}
                        className={`${sel === r.id ? "is-wahl" : ""}${r.level > 0 ? "" : " is-ng"}`}
                        tabIndex={0}
                        aria-selected={sel === r.id}
                        onClick={() => waehle(r.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            waehle(r.id);
                          }
                        }}
                        data-testid={`gebaeude-zeile-${r.id}`}
                      >
                        <td>
                          <span className="geb-gn">
                            <GebaeudeSymbol id={r.id} />
                            <span className="geb-nm">{r.name}</span>
                          </span>
                        </td>
                        <td>
                          <Stufen stufe={r.level} ziel={r.bau ? r.bau.zielStufe : r.level < MAX_STUFE ? zielStufe : r.level} />{" "}
                          {r.bau ? (
                            <span className="bc-t geb-im-bau" data-testid={`gebaeude-bau-${r.id}`}>{bauStufenText(r)}</span>
                          ) : (
                            <span className="bc-t geb-leise">{r.level} / {MAX_STUFE}</span>
                          )}
                          {r.bau ? (
                            <small className="geb-bauzeile">
                              <span className="geb-bauband" role="img" aria-label={`Baufortschritt ${Math.round(r.bau.fortschritt * 100)} %`}>
                                <b style={{ width: `${Math.round(r.bau.fortschritt * 100)}%` }} />
                              </span>
                              {bauRestText(r.bau)}
                            </small>
                          ) : null}
                        </td>
                        <td>
                          {r.level > 0 ? effektText(r.currentEffect) : <span className="geb-leise">noch nicht gebaut</span>}
                          <small>{r.level < MAX_STUFE ? `danach: ${effektText(r.nextLevelEffect)}` : "höchste Stufe erreicht"}</small>
                        </td>
                        <td className="bc-r bc-t">
                          {r.bau ? (
                            <span className="geb-leise">Stufe {r.bau.zielStufe} bezahlt</span>
                          ) : r.upgradeCost != null ? (
                            <>
                              <b className={gesperrt ? "geb-rot" : "geb-creme"} title={gesperrt ? (sperrGrund(f, r.upgradeCost) ?? undefined) : undefined}>{C(r.upgradeCost)}</b>
                              {r.nextBauzeit ? <span className="geb-leise" data-testid={`gebaeude-bauzeit-${r.id}`}> · {bauzeitText(r.nextBauzeit.spieltage)}</span> : null}
                            </>
                          ) : (
                            "–"
                          )}
                        </td>
                        <td className="bc-r bc-t">{r.level > 0 ? C(r.currentUpkeep) : "–"}</td>
                        <td className={`bc-r bc-t ${einn > 0 ? "" : "geb-leise"}`}>{einn > 0 ? <Delta wert={einn} nk={1} suffix="C" /> : "–"}</td>
                        {zustandSichtbar ? <td>
                          {r.level > 0 ? (
                            <>
                              <span className="geb-zst" style={{ ["--zf" as string]: TON_FARBE[t] }}>
                                <u>
                                  <b style={{ width: `${Math.max(0, Math.min(100, r.conditionPct))}%` }} />
                                </u>
                                <span className="bc-t">{Math.round(r.conditionPct)} %</span>
                              </span>{" "}
                              <span className="bc-t geb-leise">· {Math.round(r.efficiencyPct)} %</span>
                            </>
                          ) : (
                            "–"
                          )}
                        </td> : null}
                        <td className="bc-t">{r.bau ? <span className="geb-im-bau">im Bau</span> : r.level >= MAX_STUFE ? <span className="geb-leise">fertig</span> : `bis Stufe ${zielStufe}`}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </BcPanel>

        <BcPanel
          className={unten === "stadt" ? "geb-p-stadt" : "geb-p-arena"}
          bodyClassName={unten === "stadt" ? "geb-p-stadt__in" : "geb-p-arena__in"}
          titel={unten === "stadt" ? "Stadt" : "Arena"}
          kopfInhalt={
            unten === "stadt" ? (
              <small className="geb-kl" data-testid="gebaeude-stadt-zaehler">
                Jedes Gebäude wächst mit seiner Stufe · Klick wählt es aus, das Stadion öffnet die Arena
              </small>
            ) : arenaAn ? (
              <small className="geb-kl" data-testid="gebaeude-arena-zaehler">
                {ganz(arena.gesamt)} Plätze · Tickets ca. {C(arena.ticketsSaison)} je Saison · Ausbau von Hand aus dem Investitionstopf
              </small>
            ) : null
          }
          aktionen={
            <>
              {unten === "arena" && arenaAn ? (
                <>
                  {arena.liga1 ? <span className="geb-tag is-go">Liga 1 · Ticketpreis × 4/3</span> : null}
                  <span className="geb-tag">{arena.heim} Heimspiele</span>
                </>
              ) : null}
              <span className="bc-seg" role="group" aria-label="Ansicht unten">
                <button type="button" aria-pressed={unten === "stadt"} onClick={() => setUnten("stadt")} data-testid="gebaeude-unten-stadt">
                  Stadt
                </button>
                <button type="button" aria-pressed={unten === "arena"} onClick={() => setUnten("arena")} data-testid="gebaeude-unten-arena">
                  Arena
                </button>
              </span>
            </>
          }
        >
          {unten === "stadt" ? (
            <GebaeudeStadt rows={rows} sel={sel} onWaehle={(id) => waehle(id)} onStadion={() => setUnten("arena")} plaetze={arenaAn ? arena.gesamt : null} />
          ) : (
            <ArenaBlock a={arena} sel={sel} onWaehle={(b) => waehle(b)} beliebtheit={beliebtheit?.value ?? null} onOpenFinances={onOpenFinances} />
          )}
        </BcPanel>

        <section className="bc-pan geb-blatt" data-testid="gebaeude-blatt" aria-label="Details und Aktionen">
          {arenaSel ? (
            <ArenaBlatt a={arena} sel={arenaSel} onWaehle={(b) => waehle(b)} delegiert={delegiert} kasse={kasse} />
          ) : selRow ? (
            <GebaeudeBlatt
              row={selRow}
              gameState={gameState}
              teamId={teamId}
              wirkung={istTrainingsgebaeude(selRow.id) ? wirkung[selRow.id] : undefined}
              tab={tab}
              onTab={setTab}
              ziel={zielVon(selRow)}
              onZiel={(s) => setZiele((z) => ({ ...z, [selRow.id]: s }))}
              f={f}
              kasse={kasse}
              beliebtheit={beliebtheit}
              readOnly={readOnly}
              delegiert={delegiert}
              phaseHinweis={phase}
              radar={radar}
              onWaehle={(id) => waehle(id)}
              variante={props.specialistWingVariant}
              varianten={props.specialistWingOptions}
              onVariante={props.onSetSpecialistWingVariant}
              upBusy={props.facilityUpgradeBusy}
              upPreview={props.facilityUpgradePreview}
              upError={props.facilityUpgradeError}
              upSuccess={props.facilityUpgradeSuccess}
              wartBusy={props.facilityMaintenanceBusy}
              wartPreview={props.facilityMaintenancePreview}
              wartError={props.facilityMaintenanceError}
              wartSuccess={props.facilityMaintenanceSuccess}
              onUpPruefen={props.onRunFacilityUpgradePreview}
              onUpBestaetigen={props.onConfirmFacilityUpgrade}
              onWartPruefen={props.onRunFacilityMaintenancePreview}
              onWartBestaetigen={props.onConfirmFacilityMaintenance}
            />
          ) : (
            <div className="geb-bi">
              {delegiert ? <KiHinweis /> : null}
              <p className="geb-leise">Wähle links ein Gebäude oder eine Platzart.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function KopfZelle({ text, k, re }: { text: string; k: { aktiv: boolean; pfeil: string; ariaSort: "ascending" | "descending" | "none"; onKlick: () => void }; re?: boolean }) {
  return (
    <th scope="col" aria-sort={k.ariaSort} className={`${k.aktiv ? "is-an" : ""}${re ? " bc-r" : ""}`}>
      <button type="button" onClick={k.onKlick}>
        {text}
        {k.pfeil}
      </button>
    </th>
  );
}
