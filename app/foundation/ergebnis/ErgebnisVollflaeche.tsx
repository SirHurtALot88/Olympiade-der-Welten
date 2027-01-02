"use client";

/**
 * ERGEBNIS IN DER ARENA (02.01.): nach der zweiten Disziplin liegt dieselbe Ergebnis-Seite wie im Menü als Vollfläche neben der
 * Navigation. Der eine Weiter-Knopf oben rechts bucht den Spieltagswechsel und führt zur Startseite; die Disziplinen lassen sich noch
 * einmal ansehen.
 */
import { zeigtDieBesten } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import { useEffect, useMemo, useRef } from "react";

import { messeNavigationsKante } from "@/app/foundation/battle-arena/ArenaVollflaecheBuehne";
import { ErgebnisSeite } from "@/app/foundation/nach-dem-spieltag/NachDemSpieltag";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildMatchdaySummary } from "@/lib/foundation/matchday-summary";
import { oeffneSpielerProfil, oeffneTeamSeite } from "@/lib/foundation/profil-ruf";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import "./ergebnis.css";

export type ErgebnisVollflaecheProps = {
  gameState: GameState;
  ownTeamId: string | null;
  matchdayId: string;
  /** Der eine Knopf oben; `null`, wenn es hier nicht weitergeht (Zuschauen, Wiederholung). */
  weiter: { onWeiter: () => void; gesperrt: boolean; laeuft: boolean; label?: string | null } | null;
  /** Zurück zum Ergebnisbild einer der beiden Disziplinen. */
  onErgebnis: (disciplineId: string) => void;
  onSchliessen: () => void;
  /** Liegt eine Karte darüber, gehören Leertaste und Esc ihr. */
  tastaturGesperrt?: boolean;
};

export default function ErgebnisVollflaeche({ gameState, ownTeamId, matchdayId, weiter, onErgebnis, onSchliessen, tastaturGesperrt = false }: ErgebnisVollflaecheProps) {
  const summary = useMemo(() => buildMatchdaySummary(gameState, { matchdayId }), [gameState, matchdayId]);
  const nr = gameState.season.matchdayIds.indexOf(matchdayId) + 1;
  const plan = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
  const disziplinen = [plan?.discipline1, plan?.discipline2].filter((d): d is NonNullable<typeof d> => d != null);

  // Die Seite liegt wie die Arena-Vollfläche neben der Navigation; dieselbe Messung wie dort.
  const wurzelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const messen = () => {
      const kante = messeNavigationsKante();
      if (kante != null) wurzelRef.current?.style.setProperty("--arena-links", `${kante > 0 ? kante + 8 : 0}px`);
    };
    messen();
    window.addEventListener("resize", messen);
    // Nach der Arena fährt die Navigation per `transform` zurück; das meldet kein ResizeObserver.
    const leiste = document.querySelector(".foundation-sidebar");
    leiste?.addEventListener("transitionend", messen);
    const spaet = window.setTimeout(messen, 450);
    return () => {
      window.removeEventListener("resize", messen);
      leiste?.removeEventListener("transitionend", messen);
      window.clearTimeout(spaet);
    };
  }, []);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      // Liegt die Arena als Vollfläche darüber, gehört die Tastatur ihr.
      if (tastaturGesperrt || document.querySelector("[data-oly-arena-voll]")) return;
      if (e.key === "Escape") return void onSchliessen();
      if (e.code !== "Space" || e.repeat) return;
      const ziel = e.target as HTMLElement | null;
      if (ziel && /^(INPUT|TEXTAREA|SELECT)$/.test(ziel.tagName)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (weiter && !weiter.gesperrt && !weiter.laeuft) weiter.onWeiter();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [weiter, onSchliessen, tastaturGesperrt]);

  return (
    <div className="erg-voll" ref={wurzelRef} data-testid="spieltagswertung">
      <header className="erg-voll__kopf">
        <h1>Ergebnis</h1>
        <small>
          Spieltag {nr > 0 ? nr : ""} von {gameState.season.matchdayIds.length}
        </small>
        {disziplinen.map((d, i) => (
          <button key={d.disciplineId} type="button" className="erg-voll__zurueck" title="Ergebnis in der Arena noch einmal ansehen" data-testid={`spieltagswertung-schritt-${i + 1}`} onClick={() => onErgebnis(d.disciplineId)}>
            {d.displayName} ansehen
          </button>
        ))}
        <span className="erg-voll__frei" />
        {weiter ? (
          <button type="button" className="erg-voll__weiter" data-testid="arena-finish-matchday" disabled={weiter.gesperrt || weiter.laeuft} title={weiter.gesperrt ? "Der Host steuert die gemeinsame Anzeige" : undefined} onClick={weiter.onWeiter}>
            {weiter.laeuft ? "schaltet weiter …" : (weiter.label ?? (zeigtDieBesten(gameState) ? "Weiter: Form und Moral" : "Weiter: Start"))}
            <kbd>Leertaste</kbd>
          </button>
        ) : (
          <button type="button" className="erg-voll__zurueck" onClick={onSchliessen}>
            Schließen
          </button>
        )}
      </header>
      <ErgebnisSeite
        gameState={gameState}
        teamId={ownTeamId}
        summary={summary}
        optionen={[]}
        reiterSchluessel="arenaErgebnis:reiter"
        onSpieltag={() => {}}
        onSpieler={oeffneSpielerProfil}
        onTeam={oeffneTeamSeite}
      />
    </div>
  );
}
