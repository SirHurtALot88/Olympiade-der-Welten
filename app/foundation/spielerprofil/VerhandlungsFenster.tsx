"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { ANGEBOT_STATUS_TEXT, angebotLebt, angeboteVonKaeufer, gebotText } from "@/lib/market/angebot-lesen";
import { angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { AngebotMachen, VORSTAND_SCHEITERT_TEXT } from "./AngebotMachen";
import { geld } from "./bausteine";
import type { AngebotWeg } from "./TabVertrag";
import { VerhandlungUeberblick } from "./VerhandlungUeberblick";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import "./verhandlungsfenster.css";

const ohneC = (wert: number) => geld(wert, 1).replace(/\s*C$/, "");

/**
 * VERHANDLUNGSFENSTER (21.12., Mockup `public/mockups/verhandlungsfenster-fm-21-12.html`, Doku `docs/design/verhandlungsfenster-fm-21-12.md`, Scheiben 1 und 2):
 * drei Spalten in einem Fenster, nichts scrollt die Seite. Links der Spieler im Überblick (nur lesen), in der Mitte das heutige Angebot (`AngebotMachen`,
 * unverändert, hier steht später Klub- und Spieler-Block), rechts der Verlauf der eigenen Gebote. Das Fenster öffnet vom Vertrag-Tab eines fremden Spielers
 * und gilt für das aktive Team des Betrachters (`weg.meinTeamId`).
 */
export function VerhandlungsFenster({ data, gameState, modell, weg, onZu }: { data: PlayerDetailDrawerData; gameState: GameState; modell: SpielerprofilModell; weg: AngebotWeg; onZu: () => void }) {
  const meinTeamId = weg.meinTeamId as string;
  const meinTeam = gameState.teams.find((team) => team.teamId === meinTeamId) ?? null;
  const meine = useMemo(() => angeboteVonKaeufer(gameState, meinTeamId).filter((angebot) => angebot.playerId === data.playerId), [gameState, meinTeamId, data.playerId]);

  const [vorstandScheitert, setVorstandScheitert] = useState(false);

  useEffect(() => {
    const taste = (ereignis: KeyboardEvent) => {
      if (ereignis.key === "Escape") onZu();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [onZu]);

  return createPortal(
    <div className="bc spr vf" role="dialog" aria-modal="true" aria-label={`Verhandlung um ${data.name}`} data-testid="verhandlungsfenster">
      <div className="vf-kopf">
        <span className="vf-kr">
          Transfermarkt<i>›</i>
          {data.name}
          <i>›</i>Verhandlung
        </span>
        <span className="vf-sp" />
        <span className="vf-tag">{meinTeam?.name ?? "Dein Team"}</span>
        <button type="button" className="vf-zu" onClick={onZu} data-testid="verhandlungsfenster-zu">
          Schließen
        </button>
      </div>
      <div className="vf-raster">
        <VerhandlungUeberblick data={data} modell={modell} meinTeamId={meinTeamId} />
        <section className="vf-pan vf-mitte" data-testid="verhandlung-mitte">
          <div className="vf-pk">
            <h2>Dein Angebot</h2>
            <span className="vf-sp" />
            <span className="vf-marke">an {data.teamName ?? "das Team"}</span>
          </div>
          <div className="vf-scroll">
            <div className="spr-ent">
              <AngebotMachen data={data} gameState={gameState} weg={weg} onVorstandScheitert={setVorstandScheitert} />
            </div>
          </div>
        </section>
        <section className="vf-pan" data-testid="verhandlung-rechts">
          <div className="vf-pk">
            <h2>Verlauf und Paket</h2>
          </div>
          <div className="vf-rechts">
            {meine.length === 0 ? <div className="vf-leer">Noch kein Gebot abgegeben. Das Paket aus Ablöse, Handgeld und Gehalt steht beim Angebot in der Mitte.</div> : null}
            {meine.map((angebot) => (
              <div key={angebot.id} className="vf-runde-z" data-testid="verhandlung-verlauf-zeile">
                <small>Runde {angebot.runde ?? 1}</small>
                <b className="vf-t">{gebotText(angebot, ohneC)}</b>
                <em>{ANGEBOT_STATUS_TEXT[angebot.status]}</em>
                {vorstandScheitert && angebotLebt(angebot) ? (
                  <span className="vf-warn" data-testid="verhandlung-verlauf-warnung">
                    {VORSTAND_SCHEITERT_TEXT}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Der Einstieg im Vertrag-Tab: ersetzt den kleinen Angebotskasten. Gleiche Bedingung wie `AngebotMachen` (Stempel `angebotVorgang`, fremder Spieler,
 * steuerbares Team); das Fenster selbst öffnet erst auf Knopfdruck.
 */
export function VerhandlungsStart({ data, gameState, modell, weg }: { data: PlayerDetailDrawerData; gameState: GameState; modell: SpielerprofilModell; weg: AngebotWeg }) {
  const [offen, setOffen] = useState(false);
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const aktiv = angebotVorgangFuer(gameState, matchdayId) === "neu";
  const laufend = useMemo(
    () => (weg.meinTeamId ? angeboteVonKaeufer(gameState, weg.meinTeamId).find((angebot) => angebot.playerId === data.playerId && angebotLebt(angebot)) ?? null : null),
    [gameState, weg.meinTeamId, data.playerId],
  );
  if (!aktiv || !weg.meinTeamId || weg.meinTeamId === data.teamId) return null;
  return (
    <div className="spr-vor vf-start" data-testid="spielerprofil-verhandlung-start">
      <button type="button" className="spr-kn is-gold" onClick={() => setOffen(true)} data-testid="spielerprofil-verhandlung-oeffnen">
        Verhandeln
      </button>
      <span>
        {laufend ? `Dein Gebot: ${gebotText(laufend, ohneC)}, ${ANGEBOT_STATUS_TEXT[laufend.status]}.` : `Ein Angebot an ${data.teamName ?? "das Team"}: Ablöse, Zahlweise und Paket in einem Fenster.`}
      </span>
      {offen ? <VerhandlungsFenster data={data} gameState={gameState} modell={modell} weg={weg} onZu={() => setOffen(false)} /> : null}
    </div>
  );
}
