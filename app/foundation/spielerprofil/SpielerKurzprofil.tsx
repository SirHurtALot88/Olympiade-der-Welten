"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { altersPhase } from "@/lib/alter/lebenslauf";

import { BcFormPfeil, BcIcon, BcMoralGesicht } from "@/components/foundation/broadcast";
import { KI_MERKLISTE_STUFE_WORT, kiInteresseAnSpieler } from "@/lib/ai/ki-merkliste-lesen";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { useFocusTrap } from "@/lib/foundation/use-focus-trap";
import { baueKurzEntwicklung } from "@/lib/foundation/spielerprofil-kurz-entwicklung";
import type { PlayerProfileTabId } from "@/lib/foundation/player-profile-service";
import { FigurBuehne } from "./bausteine";
import {
  Kennzahlen,
  KURZ_REITER,
  PortraetRahmen,
  ReiterDisziplinen,
  ReiterEntwicklung,
  ReiterKarriere,
  ReiterLeistung,
  ReiterUeberblick,
  ReiterVertrag,
  type KurzReiterId,
} from "./SpielerKurzprofilTabs";
import type { VertragsAktionen } from "./TabVertrag";
import { useSpielerMerken } from "./use-spieler-merken";
import { LeidenMarken } from "@/components/foundation/leiden";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { useMoralSicht, useSpielerprofilModell } from "./use-spielerprofil-modell";
import { TransferlisteKnopf, TransferlisteMarke } from "@/app/foundation/transferliste/TransferlisteMarke";
import "./spielerprofil.css";
import { KlasseUndRasse } from "@/app/foundation/ClassIcon";
import { TeamLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

export type SpielerKurzprofilProps = {
  data: PlayerDetailDrawerData;
  onClose: () => void;
  /** „Ganzes Profil öffnen“, optional mit Reiter und Disziplin (Klick auf eine Kachel springt in den Reiter Disziplinen). */
  onOpenFull: (tab?: PlayerProfileTabId, disziplinId?: string) => void;
  aktionen: VertragsAktionen;
  ownerId?: string | null;
  /** Teams, die der Betrachter führt: nur deren Spieler zeigen den Trainingsplan. */
  manageableTeamIds?: readonly string[];
  /** Reiter beim Öffnen (Tests, Sprung aus Listen). */
  startReiter?: KurzReiterId;
};

/**
 * KURZPROFIL (Drawer), Neubau 18.11., Reiter 21.11. (Chris: „im Drawer fehlen noch Reiter wie Entwicklung … aus dem
 * Spielerprofil in klein, mit nur den wichtigsten Punkten“). Kopf (Porträt im OVR-Rahmen neben der Figur, Kacheln
 * OVR/MVS/PP, Status) bleibt stehen, darunter sechs Reiter wie im ganzen Profil, je mit „Voller Bericht ›“. Alle Zahlen
 * stammen aus denselben Quellen wie die Seite. Eigene Komponente, kein Teil der Seite.
 */
export default function SpielerKurzprofil({ data: rohData, onClose, onOpenFull, aktionen, ownerId, manageableTeamIds, startReiter = "ueberblick" }: SpielerKurzprofilProps) {
  const data = useMoralSicht(rohData);
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const modell = useSpielerprofilModell(data);
  const merken = useSpielerMerken(data.playerId, ownerId);
  const huelle = useRef<HTMLDivElement | null>(null);
  const [reiter, setReiter] = useState<KurzReiterId>(startReiter);
  useFocusTrap(true, huelle);
  useZuBeiTeamseite(onClose, { nurTeam: true });
  // Aus einem Vollbild-Gespraech geoeffnet (Spielerlink am Tisch): dann ueber dem Gespraech liegen, nicht unsichtbar darunter.
  const [ueberDialog] = useState(() => typeof document !== "undefined" && document.querySelector(".atisch, .bc.gz, .stt-tisch, .tl-schleier, .bc.vf, .tmk-tisch-host") != null);

  useEffect(() => {
    function beiTaste(ereignis: KeyboardEvent) {
      if (ereignis.key === "Escape") {
        ereignis.stopPropagation();
        onClose();
      }
    }
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [onClose]);

  const nebel = modell.nebel;
  const form = modell.form;
  const moral = form?.moral ?? data.morale?.morale ?? null;
  const vertragslos = !data.teamId;
  const eigener = Boolean(data.teamId && manageableTeamIds?.includes(data.teamId));
  const gameState = modell.gameState;
  // Trainingsrechnung nur, wenn der Reiter offen ist und der Spieler zum eigenen Team gehört (kein Aufwand beim Blättern).
  const entwicklung = useMemo(
    () => (reiter === "entwicklung" && eigener && !nebel && gameState ? baueKurzEntwicklung(gameState, data.playerId) : null),
    [reiter, eigener, nebel, gameState, data.playerId],
  );

  // KI-Merkliste (21.11.): nur beim eigenen Spieler, nur Team und Stufe (keine Werte), wie die Postfach-Meldung.
  const kiInteresse = useMemo(() => {
    if (!eigener || !gameState) return [];
    return kiInteresseAnSpieler(gameState, data.playerId).flatMap(({ teamId, eintrag }) => {
      const name = gameState.teams.find((team) => team.teamId === teamId)?.name;
      return name ? [{ name, wort: KI_MERKLISTE_STUFE_WORT[eintrag.stufe] }] : [];
    });
  }, [eigener, gameState, data.playerId]);

  return (
    <>
      <div className={`spr-schleier${ueberDialog ? " is-ueber-dialog" : ""}`} onClick={onClose} aria-hidden="true" data-testid="spielerkurzprofil-schleier" />
      <div
        ref={huelle}
        className={`bc spr spr-drawer${ueberDialog ? " is-ueber-dialog" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={`Kurzprofil ${data.name}`}
        data-testid="spielerkurzprofil"
        data-spieler={data.playerId}
      >
        <header className="spr-dr-kopf">
          <div style={{ minWidth: 0 }}>
            <h2>{data.name}</h2>
            <small>
              {data.teamName ? <TeamLink id={data.teamId} als="span">{data.teamName}</TeamLink> : "Vertragslos"} · <KlasseUndRasse klasse={data.className} rasse={data.race} />
              {modell.alter != null ? <span data-testid="spielerkurzprofil-alter"> · {modell.alter} Jahre</span> : null}
            </small>
          </div>
          <button type="button" className="spr-dr-zu" onClick={onClose} aria-label="Schließen" data-testid="spielerkurzprofil-zu">
            <BcIcon name="x" />
          </button>
        </header>

        <div className="spr-dr-hero">
          <PortraetRahmen data={data} modell={modell} />
          <div className="spr-dr-fig" style={{ display: "flex", flexDirection: "column" }}>
            <FigurBuehne data={data} modell={modell} kompakt ohnePortrait />
          </div>
        </div>

        <div className={`spr-dr-status${modell.verletzung.verletzt ? " is-verletzt" : ""}`} data-testid="spielerkurzprofil-status">
          {modell.verletzung.verletzt ? (
            <span>{modell.verletzung.text}</span>
          ) : (
            <span>{data.teamId ? (modell.verletzung.genesend ? "genesen" : "einsatzbereit") : "vertragslos"}</span>
          )}
          {form?.formVerfuegbar ? (
            <span className="spr-zst" title={`Form: ${form.formWort}`}>
              <BcFormPfeil stufe={form.formStufe} />
              {nebel ? null : <span className="spr-t">{Math.round(form.form ?? 0)}</span>}
            </span>
          ) : null}
          {moral != null ? <BcMoralGesicht wert={moral} mitZahl={!nebel} groesse={20} /> : null}
          <TransferlisteMarke gameState={gameState} playerId={data.playerId} />
          <LeidenMarken gameState={gameState} playerId={data.playerId} viewerTeamId={betrachterTeamId} />
          {modell.alter != null ? (
            <span className="spr-marke" data-testid="spielerkurzprofil-alter-marke" title="Regel: 18 bis 23 Wachstum, 24 bis 29 Hochphase, ab 30 Abbau. Einzelne Spieler weichen ab.">
              {modell.alter} J. · {altersPhase(modell.alter)}
            </span>
          ) : null}
        </div>

        {kiInteresse.length > 0 ? (
          <div className="spr-dr-status" data-testid="spielerkurzprofil-ki-interesse">
            <span>
              Auf der Merkliste von {kiInteresse.map((zeile) => `${zeile.name} (${zeile.wort})`).join(", ")}
            </span>
          </div>
        ) : null}

        <Kennzahlen data={data} modell={modell} />

        <div className="spr-dr-reiter" role="tablist" aria-label="Kurzprofil-Reiter" data-testid="spielerkurzprofil-reiter">
          {KURZ_REITER.map((eintrag) => (
            <button
              key={eintrag.id}
              type="button"
              role="tab"
              aria-selected={reiter === eintrag.id}
              className={reiter === eintrag.id ? "is-an" : undefined}
              onClick={() => setReiter(eintrag.id)}
              data-testid={`spielerkurzprofil-reiter-${eintrag.id}`}
            >
              {eintrag.label}
            </button>
          ))}
        </div>

        <div className="spr-dr-koerper" role="tabpanel" data-testid={`spielerkurzprofil-tab-${reiter}`}>
          {reiter === "ueberblick" ? <ReiterUeberblick data={data} modell={modell} onOpenFull={onOpenFull} /> : null}
          {reiter === "disziplinen" ? <ReiterDisziplinen data={data} modell={modell} onOpenFull={onOpenFull} /> : null}
          {reiter === "entwicklung" ? <ReiterEntwicklung data={data} modell={modell} entwicklung={entwicklung} eigener={eigener} onOpenFull={onOpenFull} /> : null}
          {reiter === "leistung" ? <ReiterLeistung data={data} modell={modell} onOpenFull={onOpenFull} /> : null}
          {reiter === "vertrag" ? <ReiterVertrag data={data} modell={modell} onOpenFull={onOpenFull} aktionen={aktionen} /> : null}
          {reiter === "karriere" ? <ReiterKarriere data={data} onOpenFull={onOpenFull} /> : null}
        </div>

        <div className="spr-dr-fuss">
          <button
            type="button"
            className={`spr-kn is-gold${!aktionen.darfHandeln || vertragslos ? " is-zu" : ""}`}
            disabled={!aktionen.darfHandeln || vertragslos}
            onClick={aktionen.onVerlaengern}
            title={aktionen.grundGesperrt ?? undefined}
          >
            Verlängern
          </button>
          <button type="button" className="spr-kn" disabled={!aktionen.darfHandeln || vertragslos} onClick={aktionen.onVerkaufen} title={aktionen.grundGesperrt ?? undefined}>
            Verkaufen
          </button>
          <TransferlisteKnopf gameState={gameState} playerId={data.playerId} onOeffnen={aktionen.onTransferliste} />
          {merken.verfuegbar && !eigener ? (
            <button type="button" className="spr-kn" aria-pressed={merken.gemerkt} onClick={merken.umschalten}>
              {merken.gemerkt ? "Gemerkt" : "Merken"}
            </button>
          ) : null}
          <button type="button" className="spr-kn" onClick={() => onOpenFull()} data-testid="spielerkurzprofil-ganzes-profil">
            Ganzes Profil öffnen
          </button>
        </div>
      </div>
    </>
  );
}
