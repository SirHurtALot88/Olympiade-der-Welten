"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { createPortal } from "react-dom";

import { angebotsTischMoeglich, oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import type { ContractShape, GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { ANGEBOT_STATUS_TEXT, angebotLebt, angeboteVonKaeufer, gebotText } from "@/lib/market/angebot-lesen";
import { AngebotMachen, VORSTAND_SCHEITERT_TEXT } from "./AngebotMachen";
import { geld } from "./bausteine";
import type { AngebotWeg } from "./TabVertrag";
import { VerhandlungKosten } from "./VerhandlungKosten";
import { VerhandlungUeberblick } from "./VerhandlungUeberblick";
import type { VertragsKontext } from "./verhandlung-entwurf";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import "./verhandlungsfenster.css";
import { TeamLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

const ohneC = (wert: number) => geld(wert, 1).replace(/\s*C$/, "");

/**
 * VERHANDLUNGSFENSTER (21.12., Mockup `public/mockups/verhandlungsfenster-fm-21-12.html`, Doku `docs/design/verhandlungsfenster-fm-21-12.md`):
 * drei Spalten in einem Fenster, nichts scrollt die Seite. Links über die ganze Höhe der Spieler mit seinen Werten (nur lesen), in der Mitte das
 * Angebot (`AngebotMachen`), rechts Verlauf, darunter über Mitte und Rechts „Das kostet dein Team“ (`VerhandlungKosten`). Der Zahlungsplan steht
 * hier, damit Angebot und Gehaltsbild dieselbe Wahl zeigen. Das Fenster gilt für das aktive Team des Betrachters (`weg.meinTeamId`).
 */
export function VerhandlungsFenster({ data, gameState, modell, weg, onZu, onAnTisch }: { data: PlayerDetailDrawerData; gameState: GameState; modell: SpielerprofilModell; weg: AngebotWeg; onZu: () => void; onAnTisch?: () => void }) {
  const meinTeamId = weg.meinTeamId as string;
  const meinTeam = gameState.teams.find((team) => team.teamId === meinTeamId) ?? null;
  const meine = useMemo(() => angeboteVonKaeufer(gameState, meinTeamId).filter((angebot) => angebot.playerId === data.playerId), [gameState, meinTeamId, data.playerId]);
  // `null` = noch nichts gewählt, dann gilt sein Wunsch.
  const [zahlungsplan, setZahlungsplan] = useState<ContractShape | null>(null);
  const [kontext, setKontext] = useState<VertragsKontext>({ entwurf: null, gehaltFrei: null, unterPflichtkader: false });

  const [vorstandScheitert, setVorstandScheitert] = useState(false);

  // VERHANDLUNGSTISCH (26.12., nur neue Spiele): mit einem KI-Klub verhandelt man Runde für Runde am Tisch, mit laufendem Angebot oder neu.
  const laufend = meine.find((angebot) => angebotLebt(angebot)) ?? null;
  const tischZiel = laufend ? { angebotId: laufend.id } : { playerId: data.playerId };
  const amTisch = !istUnverkaeuflich(gameState, data.playerId) && angebotsTischMoeglich(gameState, tischZiel, meinTeamId);

  // Nach der Einigung mit dem Spieler ist hier nichts mehr zu tun: das Fenster schließt, der Abschluss steht auf der Seite dahinter.
  const zu = useRef(onZu);
  useEffect(() => {
    zu.current = onZu;
  }, [onZu]);
  useZuBeiTeamseite(onZu);
  const wegMitSchluss = useMemo<AngebotWeg>(() => {
    const spieler = weg.spieler;
    if (!spieler) return weg;
    return {
      ...weg,
      spieler: async (angebotId, aktion, daten) => {
        const antwort = await spieler(angebotId, aktion, daten);
        if (aktion !== "spieler_lesen" && (antwort.gespraech?.phase === "einig" || antwort.gespraech?.phase === "standard")) zu.current();
        return antwort;
      },
    };
  }, [weg]);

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
            <span className="vf-marke">an {data.teamName ? <TeamLink id={data.teamId} als="span">{data.teamName}</TeamLink> : "das Team"}</span>
            {amTisch ? (
              <button
                type="button"
                className="vf-zu"
                onClick={() => {
                  // Zum Tisch wird nur dieses Fenster geschlossen: „Zurück“ in der Hülle würde nach direktem Laden die Seite neu laden.
                  (onAnTisch ?? onZu)();
                  oeffneAngebotsTisch(tischZiel);
                }}
                data-testid="verhandlung-an-den-tisch"
              >
                An den Tisch
              </button>
            ) : null}
          </div>
          <div className="vf-scroll">
            <div className="spr-ent">
              <AngebotMachen data={data} gameState={gameState} weg={wegMitSchluss} zahlungsplan={zahlungsplan} onZahlungsplan={setZahlungsplan} onKontext={setKontext} onVorstandScheitert={setVorstandScheitert} />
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
