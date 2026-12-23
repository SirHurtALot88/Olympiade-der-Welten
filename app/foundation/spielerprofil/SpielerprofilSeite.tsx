"use client";

import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { PassendText } from "@/components/foundation/PassendText";
import { altersPhase } from "@/lib/alter/lebenslauf";
import { useEffect, useMemo, useState } from "react";

import { BcFormPfeil, BcIcon, BcMoralGesicht } from "@/components/foundation/broadcast";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { FoundationBandSlot } from "@/app/foundation/shell/foundation-band-slot";
import { type PlayerProfileTabId } from "@/lib/foundation/player-profile-service";
import { formatLeagueTierShortLabel } from "@/lib/season/league-history";
import { TabDisziplinen } from "./TabDisziplinen";
import { TabEntwicklung, type TrainingSteuerung } from "./TabEntwicklung";
import { useKarriereDaten } from "./karriere/use-karriere-daten";
import { TabKarriere } from "./TabKarriere";
import { istErsteSaison } from "@/lib/foundation/spielerprofil-geschichte";
import { TabBeziehungen } from "./TabBeziehungen";
import { CharakterSchild, TabCharakter } from "./TabCharakter";
import { AlterWorteChips } from "./AlterWorte";
import { alterHinweis } from "@/lib/alter/alter-anzeige";
import { beziehungenAnzeigeFuer } from "@/lib/beziehungen/beziehungen-anzeige";
import { TabAchievements } from "./TabAchievements";
import { TabLeistung } from "./leistung/TabLeistung";
import { TabUeberblick } from "./TabUeberblick";
import { TabVergleich } from "./vergleich/TabVergleich";
import { TabVertrag, type VertragsAktionen } from "./TabVertrag";
import { useSpielerMerken } from "./use-spieler-merken";
import { TransferlisteKnopf, TransferlisteMarke } from "@/app/foundation/transferliste/TransferlisteMarke";
import { useMoralSicht, useSpielerprofilModell } from "./use-spielerprofil-modell";
import { TABS_MIT_SEITENKOPF } from "./gemeinsam/seitenkopf-tabs";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { merkeAngesehen } from "@/lib/foundation/zuletzt-angesehen-spieler";
import type { ProfilSkala } from "./start/start-felder";
import { GegnerWahl } from "./vergleich/GegnerWahl";
import "./spielerprofil.css";
import "./gemeinsam/gemeinsam.css";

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
};

/**
 * SPIELERPROFIL (Seite), Neubau 18.11. nach `public/mockups/spielerprofil-modern-18-11.html`. Eigene Komponente, eigenes CSS
 * (`spielerprofil.css`, Präfix `spr-`), kein Bestandteil der alten Spieler-Schublade. Sechs Reiter, je ein Bildschirm.
 * Name, Blättern, Reiter und Form/Moral/Status stehen im Kopf der Seite; sobald der App-Rahmen (Regieband) auf main liegt,
 * wandert genau dieser Kopf in dessen Seiten-Slot.
 */
export default function SpielerprofilSeite({
  data: rohData,
  activeTab,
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
}: SpielerprofilSeiteProps) {
  const data = useMoralSicht(rohData);
  const modell = useSpielerprofilModell(data);
  // „Zuletzt angesehen“ für die Auswahl im Disziplin-Netz (je Manager-Team, nur lokal im Browser).
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  useEffect(() => {
    merkeAngesehen(betrachterTeamId, data.playerId);
  }, [betrachterTeamId, data.playerId]);
  // Skala der Startseite: beim Öffnen steht sie auf relativ (Liga), nicht auf Absolut (Chris, 21.12.); der Schalter sitzt im Regieband.
  const [skala, setSkala] = useState<ProfilSkala>("liga");
  // Vergleichsspieler des Reiters „Vergleich“ (nur lokal, ohne Wahl schlägt der Reiter einen vor).
  const [vergleichId, setVergleichId] = useState<string | null>(null);
  const vergleichName = vergleichId && modell.gameState ? modell.gameState.players.find((p) => p.id === vergleichId)?.name ?? null : null;
  const merken = useSpielerMerken(data.playerId, ownerId);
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

  const beziehungen = useMemo(
    () => (activeTab === "relations" ? beziehungenAnzeigeFuer(modell.gameState, data.playerId, { nebel: modell.nebel }) : null),
    [activeTab, modell.gameState, modell.nebel, data.playerId],
  );
  // Reiter „Charakter“ bzw. „Beziehungen“ da? Dann steht ab der zweiten Saison die Geschichte dort.
  const charakterReiter = Boolean(modell.charakter || modell.gameState?.seasonState.spielerBeziehungen);
  const geschichteHierZeigen = charakterReiter && modell.gameState != null && !istErsteSaison(modell.gameState, data.playerId);
  // Der kompakte Browser-Stand führt keine Geschichten; sie kommt mit den Karrieredaten vom Server.
  const geschichteVomServer = useKarriereDaten(data.playerId, activeTab === "relations" && geschichteHierZeigen && !data.flavorDe).daten?.geschichte ?? null;
  const geschichteImReiter = geschichteHierZeigen ? (data.flavorDe ?? geschichteVomServer) : null;
  // Überblick, Karriere und Entwicklung haben ihren Kopf selbst, die Leiste darüber ist schlank.
  const schlanker = activeTab === "overview" || activeTab === "career" || activeTab === "development";
  const form = modell.form;
  const moral = form?.moral ?? data.morale?.morale ?? null;
  const liga = formatLeagueTierShortLabel(modell.raenge?.ligaName ?? null);
  const mitSeitenkopf = TABS_MIT_SEITENKOPF.includes(activeTab);

  return (
    <div className={`bc spr${schlanker || mitSeitenkopf ? " spr--start" : ""}`} data-testid="spielerprofil-seite" data-spieler={data.playerId}>
      {/* Regieband des App-Rahmens: Name, Blättern und Zustand stehen im Seiten-Slot, die Reiter im Unterreiter-Platz
          des Bands (von der Shell gezeichnet). Ohne Band (Tests) bleibt der Slot leer. */}
      <FoundationBandSlot>
        {schlanker ? (
          <div className="bc spr-slot spr-slot--start" data-testid="spielerprofil-kopf">
            {onClose ? (
              <button type="button" className="spr-zurueck" aria-label="Zurück" title="Zurück" onClick={onClose} data-testid="spielerprofil-zurueck">
                <BcIcon name="links" /> <span className="spr-zurueck__text">Zurück</span>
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
            {/* Chris 21.12.: oben steht die Wahl des Vergleichsspielers (Dropdown); die Skala der Farben bleibt dahinter. */}
            {activeTab === "overview" && modell.gameState ? (
              <span className="spr-vgl-wahl" data-testid="spielerprofil-vergleich-wahl">
                <GegnerWahl
                  gameState={modell.gameState}
                  betrachterTeamId={betrachterTeamId}
                  ausser={data.playerId}
                  gegnerId={vergleichId}
                  onWaehle={setVergleichId}
                  onLoesche={() => setVergleichId(null)}
                  beschriftung={vergleichName ?? "Vergleich"}
                />
              </span>
            ) : null}
            {activeTab !== "overview" ? null : (
            <div className="spr-seg" role="group" aria-label="Skala der Farben" data-testid="spielerprofil-skala">
              <button type="button" className={skala === "liga" ? "is-an" : undefined} aria-pressed={skala === "liga"} onClick={() => setSkala("liga")} title="Skala der Farben: Vergleich mit den besten sechs je Kader der eigenen Liga">
                {modell.liga?.name ?? "Liga"}
              </button>
              <button type="button" className={skala === "absolut" ? "is-an" : undefined} aria-pressed={skala === "absolut"} onClick={() => setSkala("absolut")} title="Skala der Farben: Vergleich mit allen Spielern im Spiel">
                Absolut
              </button>
            </div>
            )}
            {activeTab !== "overview" && modell.verletzung.verletzt ? <span className="spr-marke is-rot">Verletzt</span> : null}
            <TransferlisteMarke gameState={modell.gameState} playerId={data.playerId} />
            <TransferlisteKnopf gameState={modell.gameState} playerId={data.playerId} onOeffnen={aktionen.onTransferliste} />
            {merken.verfuegbar && !aktionen.steuerbar ? (
              <button type="button" className="spr-kn" aria-pressed={merken.gemerkt} onClick={merken.umschalten} data-testid="spielerprofil-merken">
                {merken.gemerkt ? "Gemerkt" : "Merken"}
              </button>
            ) : null}
          </div>
        ) : (
        <div className={`bc spr-slot${modell.verletzung.verletzt ? " is-verletzt" : ""}${mitSeitenkopf ? " spr-slot--mitkopf" : ""}`} data-testid="spielerprofil-kopf">
          {onClose ? (
            <button type="button" className="spr-zurueck" aria-label="Zurück" title="Zurück" onClick={onClose} data-testid="spielerprofil-zurueck">
              <BcIcon name="links" /> <span className="spr-zurueck__text">Zurück</span>
            </button>
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {data.portraitUrl ? <img className="spr-kopf__port" src={data.portraitUrl} alt="" /> : <span className="spr-kopf__port" aria-hidden="true" />}
          <div style={{ minWidth: "9em", flex: "0 1 auto" }}>
            <h2 className="spr-kopf__name" style={{ display: "flex", alignItems: "center", gap: "0.3em" }}>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{data.name}</span>
              <span className="spr-blaettern" role="group" aria-label="Im Kader blättern">
                <button type="button" disabled={!vorher} onClick={() => vorher && onNavigatePlayer?.(vorher)} aria-label="Vorheriger Spieler" title="Vorheriger Spieler (↑)">
                  <BcIcon name="auf" />
                </button>
                <button type="button" disabled={!nachher} onClick={() => nachher && onNavigatePlayer?.(nachher)} aria-label="Nächster Spieler" title="Nächster Spieler (↓)">
                  <BcIcon name="ab" />
                </button>
                {mitSeitenkopf && position >= 0 ? (
                  <span className="spr-blaettern__stand" title="Platz im Kader">
                    <b>{position + 1}</b> von {modell.kaderIds.length} im Kader
                  </span>
                ) : null}
              </span>
            </h2>
            <div className="spr-kopf__sub">
              <PassendText as="span" mindest={0.72} style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>
              {data.teamId && onOpenTeam && !istAuslandKlubId(data.teamId) ? (
                <button type="button" onClick={() => onOpenTeam(data.teamId as string)} style={{ color: "var(--bc-tinte)", fontWeight: 600 }}>
                  {data.teamName}
                </button>
              ) : (
                <b>{data.teamName ?? "Vertragslos"}</b>
              )}
              {liga ? ` · ${liga}` : ""}
              {modell.alter != null ? <span data-testid="spielerprofil-alter" title={alterHinweis(modell.alter, modell.alterWorte)}> · {modell.alter} J.</span> : null} · {[data.className, data.race].filter(Boolean).join(" · ")}
              <AlterWorteChips worte={modell.alterWorte} />
              {modell.charakter ? <> <CharakterSchild anzeige={modell.charakter} kompakt /></> : null}
              </PassendText>
            </div>
          </div>
          <span className="spr-sp" style={{ flex: 1 }} />
          <div className="spr-kopf__zustand" data-testid="spielerprofil-zustand">
            {modell.alter != null ? (
              <span className="spr-marke spr-marke--band" data-testid="spielerprofil-alter-marke" title={`Regel: 18 bis 23 Wachstum, 24 bis 29 Hochphase, ab 30 Abbau. Einzelne Spieler weichen ab.`}>
                {modell.alter} J. · {altersPhase(modell.alter)}
              </span>
            ) : null}
            {form?.formVerfuegbar ? (
              <span className="spr-zst" title={`Form: ${form.formWort}`}>
                <BcFormPfeil stufe={form.formStufe} />
                {modell.nebel ? null : <span className="spr-t">{Math.round(form.form ?? 0)}</span>}
              </span>
            ) : null}
            {moral != null ? (
              <BcMoralGesicht wert={moral} mitZahl={!modell.nebel} groesse={22} />
            ) : modell.moralVerdeckt ? (
              <span className="spr-zst is-stumm" title="Moral: die kennt nur sein Klub." data-testid="spielerprofil-kopf-moral-verdeckt">Moral ?</span>
            ) : null}
            {modell.verletzung.verletzt ? (
              <span className="spr-marke is-rot spr-marke--band" data-testid="spielerprofil-status-verletzt" title={modell.verletzung.text ?? undefined}>
                {modell.verletzung.text}
              </span>
            ) : data.teamId ? (
              <span className="spr-marke is-gruen" title={modell.verletzung.genesend ? "genesen" : "einsatzbereit"}>{modell.verletzung.genesend ? "genesen" : "fit"}</span>
            ) : (
              <span className="spr-marke is-grau">vertragslos</span>
            )}
            <TransferlisteMarke gameState={modell.gameState} playerId={data.playerId} />
            <TransferlisteKnopf gameState={modell.gameState} playerId={data.playerId} onOeffnen={aktionen.onTransferliste} />
            {merken.verfuegbar && !aktionen.steuerbar ? (
              <button type="button" className="spr-kn" aria-pressed={merken.gemerkt} onClick={merken.umschalten} data-testid="spielerprofil-merken">
                {merken.gemerkt ? "Gemerkt" : "Merken"}
              </button>
            ) : null}
          </div>
        </div>
        )}
      </FoundationBandSlot>
      {activeTab === "overview" ? (
        <TabUeberblick
          data={data}
          modell={modell}
          skala={skala}
          gegnerId={vergleichId && vergleichId !== data.playerId ? vergleichId : null}
          onTab={onTabChange}
          onDepthChart={onOpenTeamTab && data.teamId && !istAuslandKlubId(data.teamId) ? () => onOpenTeamTab(data.teamId!, "depth") : undefined}
          onOpenDisziplin={(id) => {
            onStartDisziplin?.(id);
            onTabChange("disciplines");
          }}
        />
      ) : null}
      {activeTab === "disciplines" ? <TabDisziplinen key={`${data.playerId}-${startDisziplin ?? ""}`} data={data} modell={modell} startDisziplin={startDisziplin} /> : null}
      {activeTab === "performance" ? <TabLeistung data={data} modell={modell} onOpenPlayer={onNavigatePlayer} onOpenBestenliste={onOpenBestenliste} /> : null}
      {activeTab === "compare" ? <TabVergleich data={data} modell={modell} skala={skala} gegnerId={vergleichId} onGegner={setVergleichId} ownerId={ownerId} /> : null}
      {activeTab === "development" ? <TabEntwicklung data={data} modell={modell} training={training} /> : null}
      {activeTab === "contract" ? <TabVertrag data={data} modell={modell} aktionen={aktionen} onTab={onTabChange} merken={merken} /> : null}
      {activeTab === "career" ? <TabKarriere data={data} modell={modell} charakterReiter={charakterReiter} /> : null}
      {activeTab === "achievements" ? <TabAchievements key={data.playerId} data={data} modell={modell} /> : null}
      {activeTab === "relations" && modell.charakter ? <TabCharakter data={data} modell={modell} charakter={modell.charakter} betrachterTeamId={betrachterTeamId} merken={merken.verfuegbar && !aktionen.steuerbar ? merken : null} onOpenPlayer={onNavigatePlayer} geschichte={geschichteImReiter} /> : null}
      {activeTab === "relations" && !modell.charakter ? <TabBeziehungen name={data.name} anzeige={beziehungen} onOpenPlayer={onNavigatePlayer} geschichte={geschichteImReiter} /> : null}
    </div>
  );
}
