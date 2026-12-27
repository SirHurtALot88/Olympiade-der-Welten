"use client";

/**
 * PLAYOFF IN DER ARENA (22.12.): ein gerechnetes Spiel eines Duells in derselben Arena wie am Spieltag (abgespielt aus den
 * gespeicherten Eingaben), danach das Ergebnisbild mit Auf- und Absteigern. Gerechnet wird hier nichts.
 */
import dynamic from "next/dynamic";
import { useMemo } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { PlayoffTeamKopf } from "@/app/foundation/season-v2/SaisonstandPlayoff";
import type { GameState, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";
import { computeLeagueMovement, findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { PLAYOFF_GLEICHSTAND_REGEL, PLAYOFF_MUEDIGKEIT_REGEL, serienStand } from "@/lib/season/playoff-serie";
import { playoffSicht } from "@/lib/season/playoff-spielstand";

const FoundationBattleArenaHost = dynamic(() => import("@/app/foundation/battle-arena/FoundationBattleArenaHost"), { ssr: false });

export function PlayoffSpiel({
  gameState,
  saveId,
  eigenesTeamId,
  duell,
  spielIndex,
  teamVon,
  disziplinName,
  onZurueck,
  onFertig,
}: {
  gameState: GameState;
  saveId: string;
  eigenesTeamId: string | null;
  duell: PlayoffArenaDuell;
  spielIndex: number;
  teamVon: (teamId: string) => PlayoffTeamKopf | null;
  disziplinName: (disziplinId: string) => string;
  onZurueck: () => void;
  /** „Weiter“ nach dem Spielende. */
  onFertig: () => void;
}) {
  const spiel = duell.spiele[spielIndex]!;
  const stand = useMemo(() => playoffSicht(gameState, spiel.replay.gebuchtAm, spiel.entwuerfe), [gameState, spiel]);
  const gebucht = useMemo(() => ({ status: "da" as const, disziplin: spiel.replay }), [spiel]);
  const name = (id: string) => teamVon(id)?.teamName ?? id;
  // Stand VOR diesem Spiel: der Kopf verrät das laufende Spiel nicht.
  const davor = serienStand(duell.liga1TeamId, duell.liga2TeamId, duell.spiele.slice(0, spielIndex));
  const eigenes = eigenesTeamId === duell.liga1TeamId || eigenesTeamId === duell.liga2TeamId ? eigenesTeamId : null;

  return createPortal(
    <div className="bc ssm-poa" data-testid="playoff-spiel">
      <FoundationBattleArenaHost
        key={`${duell.nr}-${spielIndex}`}
        gameState={stand}
        activeManagerTeamId={eigenesTeamId}
        saveId={saveId}
        spieltag={{
          disciplineId: spiel.disziplinId,
          heimTeamId: duell.liga1TeamId,
          gastTeamId: duell.liga2TeamId,
          podTeamId: eigenes ?? duell.liga1TeamId,
          podTeamIds: null,
          zuschauer: !eigenes,
          ohnePods: true,
          disziplinName: disziplinName(spiel.disziplinId),
          disziplinNr: spielIndex + 1,
          disziplinAnzahl: 3,
          gebucht,
          weiter: { label: spielIndex === duell.spiele.length - 1 && serienStand(duell.liga1TeamId, duell.liga2TeamId, duell.spiele).siegerTeamId ? "Duell entschieden" : "Duellstand", onWeiter: onFertig, gesperrt: false },
          kopf: {
            titel: <>Playoff · Spiel {spielIndex + 1} · {disziplinName(spiel.disziplinId)}</>,
            paarung: `${name(duell.liga1TeamId)} ${davor.siegeLiga1}:${davor.siegeLiga2} ${name(duell.liga2TeamId)}`,
            hinweis: `Playoff, Best of 3: ${name(duell.liga1TeamId)} kämpft gegen den Abstieg, ${name(duell.liga2TeamId)} um den Aufstieg. ${PLAYOFF_GLEICHSTAND_REGEL} ${PLAYOFF_MUEDIGKEIT_REGEL}`,
            anlass: {
              klein: "Playoff · entscheidet über die Liga",
              titel: `Best of 3 · Spiel ${spielIndex + 1}`,
              text: "Der Sieger spielt nächste Saison in Liga 1.",
            },
            zusatz: (
              <button type="button" className="ssm-poa__zurueck" onClick={onZurueck} data-testid="playoff-zurueck">
                Zum Saisonstand
              </button>
            ),
          },
        }}
      />
    </div>,
    document.body,
  );
}

export function PlayoffErgebnis({
  gameState,
  eigenesTeamId,
  duelle,
  teamVon,
  disziplinName,
  onZurueck,
  zurueckText = "Zum Saisonstand",
  onAnsehen,
}: {
  gameState: GameState;
  eigenesTeamId: string | null;
  duelle: readonly PlayoffArenaDuell[];
  teamVon: (teamId: string) => PlayoffTeamKopf | null;
  disziplinName: (disziplinId: string) => string;
  onZurueck: () => void;
  zurueckText?: string;
  /** Ein gespieltes Spiel noch einmal in der Arena ansehen. */
  onAnsehen?: (duellNr: number, spielIndex: number) => void;
}) {
  const staende = duelle.map((d) => ({ d, s: serienStand(d.liga1TeamId, d.liga2TeamId, d.spiele) }));
  // Direkte Auf-/Absteiger plus Playoff-Sieger: aus dem Protokoll, sonst aus derselben Rechnung, die der Saisonwechsel bucht.
  const log = findLeagueMovementLog(gameState, gameState.season.id);
  const bewegung = log ? null : computeLeagueMovement(gameState);
  const hinweis = log?.playoffHinweis ?? bewegung?.playoffHinweis ?? null;
  const auf = log?.promotedTeamIds ?? bewegung?.promoted.map((t) => t.teamId) ?? [];
  const ab = log?.relegatedTeamIds ?? bewegung?.relegated.map((t) => t.teamId) ?? [];
  const gerettet = staende.filter((x) => x.s.siegerTeamId === x.d.liga1TeamId).map((x) => x.d.liga1TeamId);
  const imPlayoff = new Set(duelle.flatMap((d) => [d.liga1TeamId, d.liga2TeamId]));

  const liste = (titel: string, ids: readonly string[], art: string) => (
    <section className={`ssm-poa__liste is-${art}`} data-testid={`playoff-liste-${art}`}>
      <h3>{titel}</h3>
      {ids.length === 0 ? <p className="ssm-poa__leer">niemand</p> : null}
      {ids.map((id) => {
        const team = teamVon(id);
        return (
          <p key={id} className={id === eigenesTeamId ? "is-eigen" : undefined}>
            <OptimizedMediaImage className="ssm-po__logo" src={team?.logoUrl} alt="" fallbackLabel={team?.teamCode ?? id} />
            <b>{team?.teamName ?? id}</b>
            <small>{imPlayoff.has(id) ? "Playoff" : "direkt"}</small>
          </p>
        );
      })}
    </section>
  );

  return createPortal(
    <div className="bc ssm-poa ssm-poa--ergebnis" role="dialog" aria-label="Ergebnis Auf-/Abstiegs-Playoff" data-testid="playoff-ergebnis">
      <header>
        <h2>Auf-/Abstiegs-Playoff · Ergebnis</h2>
        <button type="button" className="ssm-poa__zurueck" onClick={onZurueck} data-testid="playoff-ergebnis-zurueck">
          {zurueckText}
        </button>
      </header>
      <div className="ssm-poa__duelle">
        {staende.map(({ d, s }) => (
          <article key={d.nr}>
            {[d.liga1TeamId, d.liga2TeamId].map((id, i) => {
              const team = teamVon(id);
              return (
                <div key={id} className={`ssm-poa__seite${s.siegerTeamId === id ? " is-sieger" : ""}`} style={{ order: i * 2 }}>
                  <OptimizedMediaImage className="ssm-poa__logo" src={team?.logoUrl} alt="" fallbackLabel={team?.teamCode ?? id} />
                  <b>{team?.teamName ?? id}</b>
                  <small>Liga {i + 1} · {i === 0 ? d.liga1Rang : d.liga2Rang}. Platz</small>
                </div>
              );
            })}
            <div className="ssm-poa__mitte" style={{ order: 1 }}>
              <strong>{s.siegeLiga1}:{s.siegeLiga2}</strong>
              {d.spiele.map((sp, i) => (
                <span key={sp.disziplinId}>
                  {disziplinName(sp.disziplinId)} {sp.punkteLiga1.toLocaleString("de-DE")}:{sp.punkteLiga2.toLocaleString("de-DE")}
                  {onAnsehen ? (
                    <button type="button" className="ssm-po__ansehen" onClick={() => onAnsehen(d.nr, i)}>
                      ansehen
                    </button>
                  ) : null}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
      <div className="ssm-poa__listen">
        {liste("Aufsteiger", auf, "auf")}
        {liste("Absteiger", ab, "ab")}
        {liste("Gerettet", gerettet, "gerettet")}
      </div>
      {hinweis ? <p className="ssm-poa__regel" data-testid="playoff-hinweis">{hinweis}</p> : null}
      <p className="ssm-poa__regel">{PLAYOFF_GLEICHSTAND_REGEL}</p>
    </div>,
    document.body,
  );
}
