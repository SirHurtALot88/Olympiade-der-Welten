"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { istUnverkaeuflich, UNVERKAEUFLICH_TEXT } from "@/lib/market/unverkaeuflich";
import type { ContractShape, GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { ANGEBOT_STATUS_TEXT, angebotLebt, angeboteVonKaeufer, gebotText } from "@/lib/market/angebot-lesen";
import { angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { AngebotMachen, VORSTAND_SCHEITERT_TEXT } from "./AngebotMachen";
import { geld } from "./bausteine";
import type { AngebotWeg } from "./TabVertrag";
import { VerhandlungKosten } from "./VerhandlungKosten";
import { VerhandlungUeberblick } from "./VerhandlungUeberblick";
import type { VertragsKontext } from "./verhandlung-entwurf";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import "./verhandlungsfenster.css";

const ohneC = (wert: number) => geld(wert, 1).replace(/\s*C$/, "");

/**
 * VERHANDLUNGSFENSTER (21.12., Mockup `public/mockups/verhandlungsfenster-fm-21-12.html`, Doku `docs/design/verhandlungsfenster-fm-21-12.md`):
 * drei Spalten in einem Fenster, nichts scrollt die Seite. Links über die ganze Höhe der Spieler mit seinen Werten (nur lesen), in der Mitte das
 * Angebot (`AngebotMachen`), rechts Verlauf, darunter über Mitte und Rechts „Das kostet dein Team“ (`VerhandlungKosten`). Der Zahlungsplan steht
 * hier, damit Angebot und Gehaltsbild dieselbe Wahl zeigen. Das Fenster gilt für das aktive Team des Betrachters (`weg.meinTeamId`).
 */
export function VerhandlungsFenster({ data, gameState, modell, weg, onZu }: { data: PlayerDetailDrawerData; gameState: GameState; modell: SpielerprofilModell; weg: AngebotWeg; onZu: () => void }) {
  const meinTeamId = weg.meinTeamId as string;
  const meinTeam = gameState.teams.find((team) => team.teamId === meinTeamId) ?? null;
  const meine = useMemo(() => angeboteVonKaeufer(gameState, meinTeamId).filter((angebot) => angebot.playerId === data.playerId), [gameState, meinTeamId, data.playerId]);
  // `null` = noch nichts gewählt, dann gilt sein Wunsch.
  const [zahlungsplan, setZahlungsplan] = useState<ContractShape | null>(null);
  const [kontext, setKontext] = useState<VertragsKontext>({ entwurf: null, gehaltFrei: null, unterPflichtkader: false });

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
        <VerhandlungUeberblick data={data} modell={modell} />
        <section className="vf-pan vf-mitte" data-testid="verhandlung-mitte">
          <div className="vf-pk">
            <h2>Dein Angebot</h2>
            <span className="vf-sp" />
            <span className="vf-marke">an {data.teamName ?? "das Team"}</span>
          </div>
          <div className="vf-scroll">
            <div className="spr-ent">
              <AngebotMachen data={data} gameState={gameState} weg={weg} zahlungsplan={zahlungsplan} onZahlungsplan={setZahlungsplan} onKontext={setKontext} onVorstandScheitert={setVorstandScheitert} />
            </div>
          </div>
        </section>
        <section className="vf-pan" data-testid="verhandlung-rechts">
          <div className="vf-pk">
            <h2>Verlauf</h2>
          </div>
          <div className="vf-rechts">
            {/* Platz für Handgeld-Regler und Konkurrenten (eigene Komponenten hier hineinsetzen). */}
            <div className="vf-zusatz" data-testid="verhandlung-zusatz" />
            {meine.length === 0 ? <div className="vf-leer">{istUnverkaeuflich(gameState, data.playerId) ? "Kein Gebot möglich." : "Noch kein Gebot abgegeben."}</div> : null}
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
        <VerhandlungKosten data={data} modell={modell} meinTeamId={meinTeamId} kontext={kontext} />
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
        {istUnverkaeuflich(gameState, data.playerId) ? UNVERKAEUFLICH_TEXT : laufend ? `Dein Gebot: ${gebotText(laufend, ohneC)}, ${ANGEBOT_STATUS_TEXT[laufend.status]}.` : `Ein Angebot an ${data.teamName ?? "das Team"}: Ablöse, Zahlweise und Paket in einem Fenster.`}
      </span>
      {offen ? <VerhandlungsFenster data={data} gameState={gameState} modell={modell} weg={weg} onZu={() => setOffen(false)} /> : null}
    </div>
  );
}
