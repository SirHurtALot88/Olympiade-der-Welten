"use client";

import { useSeitenName, zurueckText } from "@/lib/foundation/zurueck-ziel";
import { TalentReifeHinweis } from "@/app/foundation/shared/TalentReifeHinweis";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { useEffect, useMemo, useRef, useState } from "react";

import { springe, useSprungZiel } from "@/lib/foundation/sprung";
import { useSprungStelle } from "./use-sprung-stelle";

import { BcIcon, BcReiter, BcReiterZeile, type BcIconName } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { persoenlichkeitsRegelFuer } from "@/lib/resolve/persoenlichkeits-regel";
import { tastenReiter } from "@/lib/foundation/tastatur-fenster";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { FoundationBandSlot } from "@/app/foundation/shell/foundation-band-slot";
import { sichtbareProfilReiter, type PlayerProfileTabId } from "@/lib/foundation/player-profile-service";
import { TabDisziplinen } from "./TabDisziplinen";
import { TabEntwicklung, type TrainingSteuerung } from "./TabEntwicklung";
import { useKarriereDaten } from "./karriere/use-karriere-daten";
import { TabKarriere } from "./TabKarriere";
import { TabBeziehungen } from "./TabBeziehungen";
import { TabCharakter } from "./TabCharakter";
import { beziehungenAnzeigeFuer, type LoreGrund } from "@/lib/beziehungen/beziehungen-anzeige";
import { BEZIEHUNG_MAX_JE_SPIELER } from "@/lib/beziehungen/spieler-beziehungen";
import { TabLeistung } from "./leistung/TabLeistung";
import { TabUeberblick } from "./TabUeberblick";
import { TabVergleich } from "./vergleich/TabVergleich";
import { TabVertrag, type VertragsAktionen } from "./TabVertrag";
import { useSpielerMerken } from "./use-spieler-merken";
import { KurzAkte } from "./KurzAkte";
import { NachfolgeZeile } from "./NachfolgeZeile";
import { verlaengernStand } from "./verlaengern-stand";
import { TrainingsplanFenster } from "./entwicklung/TrainingsplanFenster";
import { TabBericht } from "./bericht/TabBericht";
import { scoutBerichtReiterFuer } from "@/lib/scouting/scout-bericht-reiter";
import { TransferlisteKnopf, TransferlisteMarke } from "@/app/foundation/transferliste/TransferlisteMarke";
import { useMoralSicht, useSpielerprofilModell } from "./use-spielerprofil-modell";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { merkeAngesehen } from "@/lib/foundation/zuletzt-angesehen-spieler";
import { SpielerSprung } from "@/app/foundation/shared/NamenText";
import { KlubName, KlubSprung } from "./gemeinsam/KlubName";
import "./spielerprofil.css";
import "./gemeinsam/gemeinsam.css";

const REITER_SYMBOL: Record<PlayerProfileTabId, BcIconName> = {
  report: "info",
  overview: "liste",
  performance: "balken",
  development: "auf2",
  contract: "bank",
  disciplines: "blitz",
  compare: "waage",
  relations: "team",
  career: "krone",
};

export type SpielerprofilSeiteProps = {
  data: PlayerDetailDrawerData;
  activeTab: PlayerProfileTabId;
  onTabChange: (tab: PlayerProfileTabId) => void;
  onClose?: () => void;
  /** Blättern zu einem anderen Spieler (Kollegen im Kader). */
  onNavigatePlayer?: (playerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  /** Öffnet einen Reiter der Team-Seite (Depth Chart in „Rolle im Kader“); fehlt er, fehlt der Knopf. */
  onOpenTeamTab?: (teamId: string, tab: "depth") => void;
  /** Öffnet die Bestenliste der Liga (Reiter „Leistung“); fehlt er, fehlt der Knopf. */
  onOpenBestenliste?: () => void;
  training: TrainingSteuerung;
  aktionen: VertragsAktionen;
  ownerId?: string | null;
  /** Disziplin, die der Reiter „Disziplinen“ vorwählt (Sprung aus dem Überblick oder dem Kurzprofil). */
  startDisziplin?: string | null;
  onStartDisziplin?: (disziplinId: string | null) => void;
  /** Die Reiter zeichnet das umgebende Fenster selbst (großes Profil über dem Draft). */
  reiterAussen?: boolean;
};

/**
 * SPIELERPROFIL (Seite), Neubau 18.11. nach `public/mockups/spielerprofil-modern-18-11.html`. Eigene Komponente, eigenes CSS
 * (`spielerprofil.css`, Präfix `spr-`), kein Bestandteil der alten Spieler-Schublade. Sechs Reiter, je ein Bildschirm.
 * Blättern, Aktionen und Reiter stehen in einer Reiter-Zeile im Kopf der Seite. Form, Moral und Status stehen im Überblick,
 * der Weg zum Klub hängt am Klubnamen in der Namenszeile (`KlubName`).
 */
export default function SpielerprofilSeite({
  data: rohData,
  activeTab: gewaehlterReiter,
  onTabChange,
  onClose,
  onNavigatePlayer,
  onOpenTeam,
  onOpenTeamTab,
  onOpenBestenliste,
  training,
  aktionen,
  ownerId,
  startDisziplin,
  onStartDisziplin,
  reiterAussen,
}: SpielerprofilSeiteProps) {
  const data = useMoralSicht(rohData);
  const modell = useSpielerprofilModell(data);
  // „Zuletzt angesehen“ für die Auswahl im Disziplin-Netz (je Manager-Team, nur lokal im Browser).
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  // „Bericht“ gibt es nur bei fremden Spielern mit Scout-Kraft; sonst zeigt die Seite an dieser Stelle den Überblick.
  const berichtAn = scoutBerichtReiterFuer(modell.gameState, betrachterTeamId, data.playerId);
  const activeTab: PlayerProfileTabId = gewaehlterReiter === "report" && !berichtAn ? "overview" : gewaehlterReiter;
  // Sprung-Karte (02.01.): die Marke gilt nur für genau diesen Spieler und den offenen Reiter.
  const sprung = useSprungZiel();
  const marke = sprung?.art === "profil" && sprung.playerId === data.playerId && sprung.reiter === activeTab ? sprung : null;
  const wurzel = useRef<HTMLDivElement>(null);
  useSprungStelle(wurzel, marke?.stelle ?? null);
  useEffect(() => {
    merkeAngesehen(betrachterTeamId, data.playerId);
  }, [betrachterTeamId, data.playerId]);
  // Fenster „Trainingsplan ändern“ im Reiter Entwicklung; beim Spieler- oder Reiterwechsel zu.
  const [planOffen, setPlanOffen] = useState<string | null>(null);
  const [planReiter, setPlanReiter] = useState(activeTab);
  if (planReiter !== activeTab) {
    setPlanReiter(activeTab);
    setPlanOffen(null);
  }
  // Vergleichsspieler des Reiters „Vergleich“ (nur lokal, ohne Wahl schlägt der Reiter einen vor).
  const [vergleichId, setVergleichId] = useState<string | null>(null);
  const merken = useSpielerMerken(data.playerId, ownerId);
  useSeitenName("playerProfile", data.name);
  const position = modell.kaderIds.indexOf(data.playerId);
  const vorher = position > 0 ? modell.kaderIds[position - 1] : null;
  const nachher = position >= 0 && position < modell.kaderIds.length - 1 ? modell.kaderIds[position + 1] : null;

  useEffect(() => {
    function beiTaste(ereignis: KeyboardEvent) {
      const ziel = ereignis.target as HTMLElement | null;
      if (ziel && (ziel.tagName === "INPUT" || ziel.tagName === "SELECT" || ziel.tagName === "TEXTAREA" || ziel.isContentEditable)) return;
      if (ereignis.key === "ArrowUp" && vorher && onNavigatePlayer) {
        ereignis.preventDefault();
        onNavigatePlayer(vorher);
      } else if (ereignis.key === "ArrowDown" && nachher && onNavigatePlayer) {
        ereignis.preventDefault();
        onNavigatePlayer(nachher);
      }
    }
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [vorher, nachher, onNavigatePlayer]);

  // Reiter „Charakter“ bzw. „Beziehungen“ da? Dann steht die Geschichte dort (die Karriereseite führt sie nur sonst).
  const charakterReiter = Boolean(modell.charakter || modell.gameState?.seasonState.spielerBeziehungen);
  const geschichteHierZeigen = charakterReiter && modell.gameState != null;
  // Geschichte und Beziehungs-Gründe (Lore) liegen nur auf dem Server; er schickt je Akte nur die dieses Spielers.
  const vomServer = useKarriereDaten(data.playerId, activeTab === "relations" && geschichteHierZeigen);
  const gruende = vomServer.daten?.beziehungsGruende;
  const gruendeLaden = !vomServer.daten && !vomServer.fehler;
  const beziehungen = useMemo(() => {
    if (activeTab !== "relations") return null;
    const loreGrund: LoreGrund = gruendeLaden ? "laedt" : (a, b) => gruende?.[a === data.playerId ? b : a] ?? null;
    return beziehungenAnzeigeFuer(modell.gameState, data.playerId, { nebel: modell.nebel, maxJeSeite: BEZIEHUNG_MAX_JE_SPIELER, alleEingehend: true, loreGrund });
  }, [activeTab, modell.gameState, modell.nebel, data.playerId, gruende, gruendeLaden]);
  const geschichteImReiter = geschichteHierZeigen ? (vomServer.daten?.geschichte ?? data.flavorDe ?? null) : null;
  // Aktionen am eigenen Spieler (Chris 23.12.): in allen Reitern an derselben Stelle; bei fremden Spielern keine der beiden.
  const eintrag = modell.gameState?.rosters.find((r) => r.playerId === data.playerId) ?? null;
  const verlaengern = aktionen.steuerbar && modell.gameState && eintrag ? verlaengernStand(modell.gameState, eintrag, aktionen, data.morale?.contractIntent) : null;
  // Vertrag und Charakter haben keinen Seitenkopf mit Namen.
  const nameInDerLeiste = activeTab === "contract" || activeTab === "relations";
  const planErlaubt = activeTab === "development" && !modell.nebel && modell.fremdesTeam == null && data.teamId != null && training.row != null;

  // Reiter des Profils: „Bericht“ nur bei fremden Spielern mit Scout-Kraft, „Beziehungen“/„Charakter“ nur, wenn das Spiel sie führt.
  const reiter = sichtbareProfilReiter(
    Boolean(modell.gameState?.seasonState?.spielerBeziehungen),
    modell.gameState ? persoenlichkeitsRegelFuer(modell.gameState) === "neu" : false,
    berichtAn,
  );
  const blaettern = (
    <>
      {onClose ? (
        <button type="button" className="spr-zurueck" aria-label={zurueckText()} title={zurueckText()} onClick={onClose} data-testid="spielerprofil-zurueck">
          <BcIcon name="links" /> <span className="spr-zurueck__text">{zurueckText()}</span>
        </button>
      ) : null}
      <span className="spr-blaettern spr-blaettern--start" role="group" aria-label="Im Kader blättern">
        <button type="button" disabled={!vorher} onClick={() => vorher && onNavigatePlayer?.(vorher)} aria-label="Vorheriger Spieler" title="Vorheriger Spieler (↑)">
          <BcIcon name="auf" />
        </button>
        {position >= 0 ? (
          <span className="spr-blaettern__stand" title="Platz im Kader">
            <b>{position + 1}</b> von {modell.kaderIds.length}
          </span>
        ) : null}
        <button type="button" disabled={!nachher} onClick={() => nachher && onNavigatePlayer?.(nachher)} aria-label="Nächster Spieler" title="Nächster Spieler (↓)">
          <BcIcon name="ab" />
        </button>
      </span>
    </>
  );
  const knoepfe = (
    <>
      {aktionen.steuerbar ? <TransferlisteKnopf gameState={modell.gameState} playerId={data.playerId} onOeffnen={aktionen.onTransferliste} /> : null}
      {verlaengern ? (
        <button type="button" className="spr-kn" disabled={!verlaengern.geht} title={verlaengern.titel} onClick={aktionen.onVerlaengern} data-testid="spielerprofil-kopf-verlaengern">
          Vertrag verlängern
          {verlaengern.kurz ? <small className="spr-kn__grund">{verlaengern.kurz}</small> : null}
        </button>
      ) : null}
      {planErlaubt ? (
        <button type="button" className="spr-kn is-gold" aria-expanded={planOffen === data.playerId} onClick={() => setPlanOffen((alt) => (alt === data.playerId ? null : data.playerId))} data-testid="spielerprofil-trainingsplan">
          Trainingsplan ändern
        </button>
      ) : null}
      {merken.verfuegbar && !aktionen.steuerbar && !data.nachfolge?.karriereEnde ? (
        <button type="button" className="spr-kn" aria-pressed={merken.gemerkt} onClick={merken.umschalten} data-testid="spielerprofil-merken">
          {merken.gemerkt ? "Gemerkt" : "Merken"}
        </button>
      ) : null}
      {nameInDerLeiste ? (
        <>
          <h2 className="spr-kopf__name">{data.name}</h2>
          <span className="spr-kopf__klubzeile">
            <KlubName teamId={data.teamId} name={data.teamName ?? "Vertragslos"} />
          </span>
        </>
      ) : null}
      <TransferlisteMarke gameState={modell.gameState} playerId={data.playerId} />
      {data.teamId !== betrachterTeamId ? <TalentReifeHinweis gameState={modell.gameState} teamId={betrachterTeamId} playerId={data.playerId} gezeigt={modell.spannen} /> : null}
    </>
  );

  return (
    <KlubSprung.Provider value={onOpenTeam ?? null}>
      <SpielerSprung.Provider value={{ selbst: data.playerId, oeffne: onNavigatePlayer ?? null }}>
      <div ref={wurzel} className="bc spr spr--start" data-testid="spielerprofil-seite" data-spieler={data.playerId}>
        {/* Kopf (Chris, 02.01.): EINE Reiter-Zeile mit Wappen, Zurück/Blättern, Reitern und Aktionen, in allen Reitern gleich.
            Im großen Profil über dem Draft (`reiterAussen`) gehören die Reiter dem Fenster; dort bleiben Blättern und Aktionen im Band. */}
        {reiterAussen ? (
          <FoundationBandSlot>
            <div className="bc spr-slot spr-slot--start" data-testid="spielerprofil-kopf">
              {blaettern}
              {knoepfe}
            </div>
          </FoundationBandSlot>
        ) : (
          <BcReiterZeile wappen={data.teamId ? getStaticTeamLogoUrl(data.teamId) : null} wappenAlt={data.teamName ?? undefined} className="spr-reiterzeile">
            <div className="spr-slot spr-rz-links" data-testid="spielerprofil-kopf">
              {blaettern}
            </div>
            <div className="spr-rz-reiter" data-testid="spielerprofil-reiter" {...tastenReiter()}>
              {reiter.map((tab) => (
                <BcReiter key={tab.id} testId={`spielerprofil-reiter-${tab.id}`} aktiv={activeTab === tab.id} onClick={() => onTabChange(tab.id)} titel={tab.label} symbol={<BcIcon name={REITER_SYMBOL[tab.id]} />} />
              ))}
            </div>
            <div className="spr-slot spr-rz-rechts">{knoepfe}</div>
          </BcReiterZeile>
        )}
        <NachfolgeZeile nachfolge={data.nachfolge} onOpenPlayer={onNavigatePlayer} />
        {data.nachfolge?.kurzakte ? <KurzAkte data={data} /> : (<>
        {activeTab === "report" ? <TabBericht key={data.playerId} data={data} modell={modell} /> : null}
        {activeTab === "overview" ? (
          <TabUeberblick
            data={data}
            modell={modell}
            onTab={onTabChange}
            onDepthChart={onOpenTeamTab && data.teamId && !istAuslandKlubId(data.teamId) ? () => onOpenTeamTab(data.teamId!, "depth") : undefined}
            onOpenDisziplin={(id) => {
              onStartDisziplin?.(id);
              // Seine Einsätze in dieser Disziplin; ohne Einsatzliste (Ausland) bleibt es beim Reiter Disziplinen.
              if (data.ausland) onTabChange("disciplines");
              else springe({ art: "profil", playerId: data.playerId, reiter: "performance", disziplinId: id });
            }}
          />
        ) : null}
        {activeTab === "disciplines" ? <TabDisziplinen key={`${data.playerId}-${startDisziplin ?? ""}`} data={data} modell={modell} startDisziplin={marke?.disziplinId ?? startDisziplin} /> : null}
        {activeTab === "performance" ? <TabLeistung key={data.playerId} data={data} modell={modell} marke={marke} onOpenPlayer={onNavigatePlayer} onOpenBestenliste={onOpenBestenliste} /> : null}
        {activeTab === "compare" ? <TabVergleich data={data} modell={modell} gegnerId={vergleichId} onGegner={setVergleichId} ownerId={ownerId} /> : null}
        {activeTab === "development" ? <TabEntwicklung data={data} modell={modell} training={training} /> : null}
        {planErlaubt && planOffen === data.playerId ? <TrainingsplanFenster data={data} modell={modell} training={training} onZu={() => setPlanOffen(null)} /> : null}
        {activeTab === "contract" && data.nachfolge?.karriereEnde ? <p className="spr-nachfolge__leer">Die Laufbahn ist abgeschlossen, es gibt keinen Vertrag mehr.</p> : null}
        {activeTab === "contract" && !data.nachfolge?.karriereEnde ? <TabVertrag data={data} modell={modell} aktionen={aktionen} onTab={onTabChange} merken={merken} /> : null}
        {activeTab === "career" ? <TabKarriere key={data.playerId} data={data} modell={modell} charakterReiter={charakterReiter} /> : null}
        {activeTab === "relations" && modell.charakter ? <TabCharakter data={data} modell={modell} charakter={modell.charakter} betrachterTeamId={betrachterTeamId} merken={merken.verfuegbar && !aktionen.steuerbar ? merken : null} onOpenPlayer={onNavigatePlayer} geschichte={geschichteImReiter} beziehungen={beziehungen} /> : null}
        {activeTab === "relations" && !modell.charakter ? <TabBeziehungen name={data.name} anzeige={beziehungen} onOpenPlayer={onNavigatePlayer} geschichte={geschichteImReiter} /> : null}
        </>)}
      </div>
    </SpielerSprung.Provider>
    </KlubSprung.Provider>
  );
}
